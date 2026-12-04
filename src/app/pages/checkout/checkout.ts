import { MetaPixelService } from '../../services/meta-pixel';
import { GLS_PREVIEW_ENABLED } from '../../features';
import { GlsPreviewComponent } from '../../components/gls-preview/gls-preview';
import { Component, computed, inject, OnInit, signal, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CartService } from '../../services/cart';
import { CartItem } from '../../models/cart-item';
import {
  CheckoutService,
  CouponValidationResponse,
  MplPoint,
  PickupPoint,
  PickupPointProvider,
  SimplePayStartResponse,
} from '../../services/checkout';
import { ShippingSelection } from '../../components/gls-preview/gls-preview';
import { Router, RouterLink } from '@angular/router';
import { SeoService } from '../../services/seo';
import { AuthService } from '../../services/auth';
import { netFromGross, vatFromGross } from '../../utils/vat';
import { NewsletterService } from '../../services/newsletter';
import { hungarianPhoneNumberValidator } from '../../utils/phone-validator';
import { MPL_PICKUP_MAX_KG, shippingWeightLimit } from '../../utils/shipping-limits';

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, RouterLink, GlsPreviewComponent],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class CheckoutComponent implements OnInit {
  readonly glsPreviewEnabled = GLS_PREVIEW_ENABLED;
  readonly glsPreviewActive = signal(false);
  private readonly pixel = inject(MetaPixelService);
  private readonly fb = inject(FormBuilder);
  readonly cartService = inject(CartService);
  private readonly checkoutService = inject(CheckoutService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  private readonly newsletterService = inject(NewsletterService);
  readonly auth = inject(AuthService);
  selectedShippingMethod = signal<'pickup' | 'parcel-locker' | 'post-office' | 'home-delivery'>(
    'home-delivery',
  );
  selectedPaymentMethod = signal<'cod' | 'bank-transfer' | 'card'>('bank-transfer');
  isSubmitting = signal(false);
  submitError = signal('');
  mplPoints = signal<MplPoint[]>([]);
  selectedMplPoint = signal<MplPoint | null>(null);
  selectedPickupPoint = signal<PickupPoint | null>(null);
  mplPointType = signal<'all' | 'locker' | 'point'>('all');
  isSearchingMplPoints = signal(false);
  mplSearchError = signal('');
  hasSearchedMplPoints = signal(false);
  appliedCoupon = signal<CouponValidationResponse | null>(null);
  couponMessage = signal('');
  couponError = signal('');
  isApplyingCoupon = signal(false);
  isSimplePayEnabled = signal(false);
  isLoadingSimplePayConfig = signal(true);

  private readonly cdr = inject(ChangeDetectorRef);

  cartItems = signal(this.cartService.items());
  netFromGross = netFromGross;
  vatFromGross = vatFromGross;

  async ngOnInit(): Promise<void> {
    this.seo.update('Pénztár – BIOM', 'Rendelés véglegesítése és szállítási adatok megadása.', {
      path: '/penztar',
      noIndex: true,
    });
    if (this.cartService.items().length === 0) {
      await this.router.navigate(['/kosar']);
      return;
    }
    this.pixel.trackCart('InitiateCheckout', this.cartService.items());
    try {
      const refreshedItems = await firstValueFrom(this.cartService.refreshPrices());
      this.cartItems.set([...refreshedItems]);
    } catch (error) {
      console.error('A kosár árainak frissítése nem sikerült:', error);
      this.cartItems.set([...this.cartService.items()]);
    }

    if (this.cartItems().length === 0) {
      await this.router.navigate(['/kosar']);
      return;
    }

    await this.auth.whenReady();
    this.fillFromProfile();
    this.loadSimplePayConfig();
    this.updateConditionalValidators();
    setTimeout(() => {
      this.cartItems.set([...this.cartService.items()]);
      this.cdr.detectChanges();
    });
  }

  checkoutForm = this.fb.group({
    customerName: ['', Validators.required],
    customerEmail: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, hungarianPhoneNumberValidator]],
    taxNumber: ['', [Validators.maxLength(13), Validators.pattern(/^[0-9]{8}-?[0-9]-?[0-9]{2}$/)]],

    zipCode: ['', Validators.required],
    city: ['', Validators.required],
    address: ['', Validators.required],

    shippingZipCode: [''],
    shippingCity: [''],
    shippingAddress: [''],
    note: [''],

    billingSameAsShipping: [true],

    parcelLockerSearch: [''],
    selectedParcelLocker: [''],

    shippingMethod: ['home-delivery', Validators.required],
    paymentMethod: ['bank-transfer', Validators.required],
    couponCode: [''],

    acceptTerms: [false, Validators.requiredTrue],
    acceptPrivacy: [false, Validators.requiredTrue],
    acceptShippingPayment: [false],
    acceptSimplePayDataTransfer: [false],
    subscribeNewsletter: [false],
  });

  private fillFromProfile(): void {
    const customer = this.auth.currentCustomer();
    if (!customer) return;

    this.checkoutForm.patchValue({
      customerName: customer.name,
      customerEmail: customer.email,
      phoneNumber: customer.phoneNumber,
      zipCode: customer.billingAddress.zipCode,
      city: customer.billingAddress.city,
      address: customer.billingAddress.address,
      billingSameAsShipping: !customer.shippingAddress,
      shippingZipCode: customer.shippingAddress?.zipCode ?? '',
      shippingCity: customer.shippingAddress?.city ?? '',
      shippingAddress: customer.shippingAddress?.address ?? '',
    });
  }

  async submit(): Promise<void> {
    if (this.shippingRestriction()) {
      this.submitError.set(this.shippingRestriction());
      return;
    }
    if (this.shippingSelectionMissing()) {
      this.submitError.set('A folytatáshoz válassz egy átvételi pontot a térképen.');
      return;
    }
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    let cartItems = this.cartItems();

    if (cartItems.length === 0) {
      this.submitError.set('A kosár üres. Tegyél terméket a kosárba a rendeléshez.');
      return;
    }

    this.submitError.set('');
    this.isSubmitting.set(true);

    try {
      const previousItems = [...cartItems];
      const refreshedItems = await firstValueFrom(this.cartService.refreshPrices());
      this.cartItems.set([...refreshedItems]);
      cartItems = refreshedItems;

      if (cartItems.length === 0) {
        this.isSubmitting.set(false);
        this.submitError.set(
          'A kosár tartalma időközben megváltozott, ezért frissítettük. Nézd át a kosarat, mielőtt leadod a rendelést.',
        );
        await this.router.navigate(['/kosar']);
        return;
      }

      // Prices and weights are refreshed before submission; enforce the limit again.
      if (this.shippingRestriction()) {
        this.isSubmitting.set(false);
        this.submitError.set(this.shippingRestriction());
        return;
      }

      if (this.haveCartItemsChanged(previousItems, refreshedItems)) {
        this.removeCoupon();
        this.isSubmitting.set(false);
        this.submitError.set(
          'A kosárban lévő termékek ára vagy elérhetősége időközben megváltozott. Frissítettük az összegeket, kérlek nézd át őket, majd kattints újra a rendelés leadására.',
        );
        return;
      }
    } catch (error) {
      console.error('A kosár árainak rendelés előtti frissítése nem sikerült:', error);
      this.isSubmitting.set(false);
      this.submitError.set(
        'Nem sikerült ellenőrizni az aktuális árakat. Frissítsd az oldalt, majd próbáld újra.',
      );
      return;
    }

    const formValue = this.checkoutForm.getRawValue();

    if (formValue.paymentMethod === 'card' && !this.isSimplePayEnabled()) {
      this.checkoutForm.patchValue({ paymentMethod: 'bank-transfer' });
      this.selectedPaymentMethod.set('bank-transfer');
      this.submitError.set('A bankkártyás fizetés jelenleg nem elérhető. Válassz másik fizetési módot.');
      this.isSubmitting.set(false);
      return;
    }

    const payload = {
      customerName: formValue.customerName ?? '',
      customerEmail: formValue.customerEmail ?? '',
      phoneNumber: formValue.phoneNumber ?? '',
      taxNumber: formValue.taxNumber?.trim() || undefined,
      note: formValue.note ?? '',

      shippingMethod: formValue.shippingMethod ?? '',
      paymentMethod: this.appliedCoupon()?.kind === 'FLOUR_GIFT' && this.grandTotal() === 0 ? 'gift-card' : formValue.paymentMethod ?? '',
      couponCode: this.appliedCoupon()?.code,
      discountAmount: this.couponDiscount(),

      billingAddress: {
        zipCode: formValue.zipCode ?? '',
        city: formValue.city ?? '',
        address: formValue.address ?? '',
      },

      shippingAddress:
        formValue.shippingMethod === 'home-delivery' && !formValue.billingSameAsShipping
          ? {
              zipCode: formValue.shippingZipCode ?? '',
              city: formValue.shippingCity ?? '',
              address: formValue.shippingAddress ?? '',
            }
          : undefined,

      parcelLocker:
        formValue.shippingMethod === 'parcel-locker' || formValue.shippingMethod === 'post-office'
          ? {
              search: formValue.parcelLockerSearch ?? '',
              selected: formValue.selectedParcelLocker ?? '',
              point: this.selectedMplPoint() ?? undefined,
            }
          : undefined,

      pickupPoint: this.selectedPickupPoint() ?? undefined,
      shippingCarrier: this.glsshippingCarrier(),

      items: cartItems,

      subtotal: this.total(),
      shippingCost: this.shippingCost(),
      paymentFee: this.paymentFee(),
      total: this.grandTotal(),
      simplePayReturnBaseUrl: window.location.origin,
    };

    const orderRequest =
      formValue.paymentMethod === 'card' && payload.total > 0
        ? this.checkoutService.startSimplePayPayment(payload)
        : this.checkoutService.sendOrderEmails(payload);

    orderRequest.subscribe({
      next: (response) => {
        sessionStorage.setItem('lastOrderNumber', response.orderNumber);

        if (this.isSimplePayStartResponse(response)) {
          if (response.transactionId) {
            sessionStorage.setItem('lastSimplePayTransactionId', String(response.transactionId));
          }

          this.pixel.rememberCardOrder(response.orderNumber, payload.total);
          window.location.href = response.paymentUrl;
          return;
        }

        this.pixel.purchase(response.orderNumber, payload.total);

        if (formValue.subscribeNewsletter) {
          this.subscribeToNewsletter(formValue.customerEmail ?? '');
        }

        this.cartService.clearCart();

        this.isSubmitting.set(false);

        this.router.navigate(['/rendeles-sikeres']);
      },

      error: (error) => {
        console.error(error);

        this.isSubmitting.set(false);

        this.submitError.set(this.extractSubmitErrorMessage(error));
      },
    });
  }

  private haveCartItemsChanged(
    previousItems: ReturnType<CartService['items']>,
    refreshedItems: ReturnType<CartService['items']>,
  ): boolean {
    if (previousItems.length !== refreshedItems.length) {
      return true;
    }

    return previousItems.some((previousItem, index) => {
      const refreshedItem = refreshedItems[index];

      return (
        !refreshedItem ||
        previousItem.variantId !== refreshedItem.variantId ||
        previousItem.quantity !== refreshedItem.quantity ||
        previousItem.price !== refreshedItem.price ||
        previousItem.productName !== refreshedItem.productName ||
        previousItem.weightKg !== refreshedItem.weightKg ||
        previousItem.unit !== refreshedItem.unit
      );
    });
  }

  private extractSubmitErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;

      if (Array.isArray(message) && message.length > 0) {
        return String(message[0]);
      }

      if (typeof message === 'string' && message.trim()) {
        return message;
      }
    }

    return 'A rendelés feldolgozása közben hiba történt. Próbáld újra később.';
  }

  private isSimplePayStartResponse(response: unknown): response is SimplePayStartResponse {
    return (
      Boolean(response) &&
      typeof response === 'object' &&
      typeof (response as SimplePayStartResponse).paymentUrl === 'string'
    );
  }

  private loadSimplePayConfig(): void {
    this.checkoutService.getSimplePayConfig().subscribe({
      next: (config) => {
        this.isSimplePayEnabled.set(Boolean(config.enabled));

        if (!config.enabled && this.checkoutForm.controls.paymentMethod.value === 'card') {
          this.checkoutForm.patchValue({ paymentMethod: 'bank-transfer' });
          this.selectedPaymentMethod.set('bank-transfer');
          this.updateConditionalValidators();
        }

        this.isLoadingSimplePayConfig.set(false);
      },
      error: (error) => {
        console.error('SimplePay config load failed', error);
        this.isSimplePayEnabled.set(false);

        if (this.checkoutForm.controls.paymentMethod.value === 'card') {
          this.checkoutForm.patchValue({ paymentMethod: 'bank-transfer' });
          this.selectedPaymentMethod.set('bank-transfer');
          this.updateConditionalValidators();
        }

        this.isLoadingSimplePayConfig.set(false);
      },
    });
  }

  private subscribeToNewsletter(email: string): void {
    const normalizedEmail = email.trim();
    if (!normalizedEmail) return;

    this.newsletterService
      .subscribe({
        email: normalizedEmail,
        consentAccepted: true,
        source: 'checkout',
      })
      .subscribe({
        error: (error) => {
          console.error('Newsletter subscription failed after checkout', error);
        },
      });
  }

  total = computed(() =>
    this.cartItems().reduce((sum, item) => sum + item.price * item.quantity, 0),
  );

  couponDiscount = computed(() => this.appliedCoupon()?.discountAmount ?? 0);

  baseShippingCost = computed(() => {
    switch (this.selectedShippingMethod()) {
      case 'pickup':
        return 0;

      case 'parcel-locker':
      case 'post-office':
        return this.pickupShippingCostPerPackage();

      case 'home-delivery':
        return this.homeDeliveryShippingCost();

      default:
        return 0;
    }
  });

  shippingCost = computed(() => {
    if (this.selectedShippingMethod() === 'pickup') {
      return 0;
    }

    return this.baseShippingCost() * this.packageCount();
  });

  totalProductWeight = computed(() =>
    this.cartItems().reduce((sum, item) => {
      const weight = Number(String(item.weightKg).replace(',', '.'));
      return Number.isFinite(weight) ? sum + weight * item.quantity : sum;
    }, 0),
  );

  packageLabel(item: CartItem): string {
    if ((item.unit ?? 'kg') === 'db' && !this.isFlourItem(item)) {
      return 'Egy méret';
    }

    return `${item.weightKg} kg`;
  }

  private isFlourItem(item: CartItem): boolean {
    return item.productName.toLocaleLowerCase('hu-HU').includes('liszt');
  }

  billableShippingWeight = computed(() => this.totalProductWeight());

  largestPackageWeightKg = computed(() => Math.max(0, ...this.cartItems().map(item =>
    Number(String(item.weightKg).replace(',', '.')) || 0)));

  shippingRestriction = computed(() =>
    this.selectedShippingMethod() === 'parcel-locker' && this.glsshippingCarrier() === 'mpl' &&
    this.largestPackageWeightKg() > MPL_PICKUP_MAX_KG
      ? 'A kosárban 20 kg-nál nehezebb kiszerelés van, amelyet MPL automatába vagy MPL CsomagPontra nem tudunk küldeni. Válassz másik szállítási módot.'
      : this.selectedShippingMethod() === 'parcel-locker' && this.glsshippingCarrier() === 'gls' && this.selectedPickupPoint()?.type === 'parcel-locker' && this.largestPackageWeightKg() > 20
        ? 'A kosárban 20 kg-nál nehezebb kiszerelés van, amelyet GLS automatába nem tudunk küldeni. Válassz másik szállítási módot.'
        : '');

  maxWeightPerPackage = computed(() => shippingWeightLimit(this.selectedShippingMethod(), this.glsshippingCarrier(), this.selectedPickupPoint()?.type));

  packageCount = computed(() => {
    const maxWeight = this.maxWeightPerPackage();

    if (!maxWeight || this.billableShippingWeight() <= maxWeight) {
      return 1;
    }

    return Math.ceil(this.billableShippingWeight() / maxWeight);
  });

  exceedsSinglePackageLimit = computed(() => this.packageCount() > 1);

  packageLimitWarning = computed(() => {
    if (this.shippingRestriction()) return '';
    const maxWeight = this.maxWeightPerPackage();

    if (!maxWeight || !this.exceedsSinglePackageLimit()) {
      return '';
    }

    const packageCount = this.packageCount();
    const codNotice =
      this.selectedPaymentMethod() === 'cod'
        ? ' Utánvétes fizetésnél az utánvét kezelési díjat is csomagonként kell megfizetni.'
        : '';

    return `A rendelésed össztömege kb. ${this.formatWeight(this.billableShippingWeight())} kg, ami meghaladja az egy csomagra megadott ${maxWeight} kg-os maximumot. A rendelésed várhatóan ${packageCount} csomagban fog érkezni, ezért a szállítási díjat ${packageCount} alkalommal kell megfizetni.${codNotice}`;
  });

  codPaymentFee = computed(() => {
    const packageCount = this.packageCount();
    const amountToCollect = Math.max(0, this.total() - this.couponDiscount()) + this.shippingCost();
    const amountPerPackage = amountToCollect / packageCount;

    return this.codPaymentFeeForAmount(amountPerPackage) * packageCount;
  });

  paymentFee = computed(() => {
    if (this.selectedPaymentMethod() !== 'cod' || this.selectedShippingMethod() === 'pickup') {
      return 0;
    }

    return this.codPaymentFee();
  });

  codPaymentFeeLabel = computed(() =>
    this.selectedShippingMethod() === 'pickup'
      ? 'Fizetés személyes átvételkor, kezelési díj nélkül'
      : `Fizetés átvételkor + ${this.paymentFee()} Ft kezelési díj`,
  );

  setShippingMethod(method: 'pickup' | 'parcel-locker' | 'post-office' | 'home-delivery'): void {
    this.checkoutForm.controls.shippingMethod.setValue(method);
    this.selectedShippingMethod.set(method);
    if (method !== 'parcel-locker' && method !== 'post-office') {
      this.clearSelectedMplPoint();
    } else if (this.selectedMplPoint() && !this.isMplPointAllowedForSelectedShippingMethod()) {
      this.clearSelectedMplPoint();
    }
    this.updateConditionalValidators();
  }

  setPaymentMethod(method: 'cod' | 'bank-transfer' | 'card'): void {
    this.selectedPaymentMethod.set(method);
    this.updateConditionalValidators();
  }

  glsshippingCarrier = computed<PickupPointProvider>(() => this.glsPreviewActive() ? 'gls' : 'mpl');

  readonly shippingSelectionMissing = computed(() =>
    this.glsPreviewEnabled && this.selectedShippingMethod() === 'parcel-locker' && !this.selectedPickupPoint(),
  );

  onShippingSelection(selection: ShippingSelection): void {
    if (selection.category === 'personal-pickup') {
      this.setShippingMethod('pickup');
      this.glsPreviewActive.set(false);
      return;
    }

    if (selection.category === 'home-delivery') {
      this.setShippingMethod('home-delivery');
      this.glsPreviewActive.set(selection.carrier === 'gls');
      return;
    }

    // A pickup-point category needs a concrete point before the order can be sent.
    this.setShippingMethod('parcel-locker');
    this.glsPreviewActive.set(selection.carrier === 'gls');
  }

  onPickupPointChange(point: PickupPoint | null): void {
    if (point?.provider === 'mpl' && (point.type === 'CS' || point.type === 'PP') &&
        this.largestPackageWeightKg() > MPL_PICKUP_MAX_KG) {
      this.submitError.set('A 20 kg-nál nehezebb kiszerelésekhez válassz másik szállítási módot.');
      return;
    }
    this.selectedPickupPoint.set(point);
    if (!point) {
      this.clearSelectedMplPoint();
      return;
    }

    if (point.provider === 'mpl' && (point.type === 'CS' || point.type === 'PP' || point.type === 'PM')) {
      const mplPoint: MplPoint = {
        id: point.id,
        name: point.name,
        type: point.type,
        typeLabel: point.typeLabel,
        zipCode: point.zipCode,
        city: point.city,
        address: point.address,
        latitude: point.latitude,
        longitude: point.longitude,
      };
      this.selectedMplPoint.set(mplPoint);
      this.checkoutForm.controls.selectedParcelLocker.setValue(point.id);
      this.checkoutForm.controls.selectedParcelLocker.markAsTouched();
      this.setShippingMethod(point.type === 'PM' ? 'post-office' : 'parcel-locker');
      this.glsPreviewActive.set(false);
    } else {
      this.clearSelectedMplPoint();
      this.checkoutForm.controls.selectedParcelLocker.setValue(point.id);
      this.checkoutForm.controls.selectedParcelLocker.markAsTouched();
      this.setShippingMethod('parcel-locker');
      this.glsPreviewActive.set(true);
    }
  }

  shippingMethodCost(method: 'pickup' | 'parcel-locker' | 'post-office' | 'home-delivery'): number {
    const multiplier = method === this.selectedShippingMethod() ? this.packageCount() : 1;

    switch (method) {
      case 'pickup':
        return 0;

      case 'parcel-locker':
      case 'post-office':
        return this.pickupShippingCostPerPackage() * multiplier;

      case 'home-delivery':
        return this.homeDeliveryShippingCost() * multiplier;
    }
  }

  shippingMethodCostLabel(
    method: 'pickup' | 'parcel-locker' | 'post-office' | 'home-delivery',
  ): string {
    const cost = this.shippingMethodCost(method);

    return cost === 0 ? 'Ingyenes' : `${cost} Ft`;
  }

  applyCoupon(): void {
    const code = this.checkoutForm.controls.couponCode.value?.trim() ?? '';

    if (!code) {
      this.couponError.set('Add meg a kuponkódot.');
      this.couponMessage.set('');
      this.appliedCoupon.set(null);
      return;
    }

    this.isApplyingCoupon.set(true);
    this.couponError.set('');
    this.couponMessage.set('');

    const email = this.checkoutForm.controls.customerEmail.value?.trim() ?? '';
    this.checkoutService.validateCoupon(code, this.cartItems(), email).subscribe({
      next: (coupon) => {
        this.appliedCoupon.set(coupon);
        this.checkoutForm.controls.couponCode.setValue(coupon.code);
        this.couponMessage.set(
          coupon.kind === 'FLOUR_GIFT' ? `${coupon.discountAmount} Ft ajándékkártya-egyenleget használunk fel a lisztekre. A fennmaradó egyenleg: ${(coupon.balanceHuf ?? 0) - coupon.discountAmount} Ft.` : coupon.productName
            ? `${coupon.discountPercent}% kedvezményt érvényesítettünk erre a termékre: ${coupon.productName}.`
            : `${coupon.discountPercent}% kedvezményt érvényesítettünk a kosár termékeire.`,
        );
        this.isApplyingCoupon.set(false);
      },
      error: (error) => {
        this.appliedCoupon.set(null);
        this.couponError.set(error?.error?.message ?? 'A kuponkód nem érvényes.');
        this.isApplyingCoupon.set(false);
      },
    });
  }

  removeCoupon(): void {
    this.appliedCoupon.set(null);
    this.couponMessage.set('');
    this.couponError.set('');
    this.checkoutForm.controls.couponCode.setValue('');
  }

  setMplPointType(type: 'all' | 'locker' | 'point'): void {
    this.mplPointType.set(type);
    if ((this.checkoutForm.controls.parcelLockerSearch.value?.trim().length ?? 0) >= 2) {
      this.searchMplPoints();
    }
  }

  searchMplPoints(): void {
    const query = this.checkoutForm.controls.parcelLockerSearch.value?.trim() ?? '';
    if (query.length < 2) {
      this.mplSearchError.set('Írj be legalább 2 karaktert vagy egy irányítószámot.');
      return;
    }

    const typeMap =
      this.selectedShippingMethod() === 'post-office'
        ? ({ all: 'PM', locker: 'PM', point: 'PM' } as const)
        : ({ all: 'CS,PP', locker: 'CS', point: 'PP' } as const);
    this.isSearchingMplPoints.set(true);
    this.mplSearchError.set('');
    this.hasSearchedMplPoints.set(true);

    this.checkoutService.searchMplPoints(query, typeMap[this.mplPointType()]).subscribe({
      next: (response) => {
        this.mplPoints.set(response.points);
        this.isSearchingMplPoints.set(false);
      },
      error: (error) => {
        this.mplPoints.set([]);
        this.isSearchingMplPoints.set(false);
        this.mplSearchError.set(
          error?.error?.message ?? 'Az MPL kereső jelenleg nem érhető el. Próbáld újra később.',
        );
      },
    });
  }

  selectMplPoint(point: MplPoint): void {
    if ((point.type === 'CS' || point.type === 'PP') && this.largestPackageWeightKg() > MPL_PICKUP_MAX_KG) {
      this.submitError.set('A 20 kg-nál nehezebb kiszerelésekhez válassz másik szállítási módot.');
      return;
    }
    this.selectedMplPoint.set(point);
    this.selectedPickupPoint.set({ ...point, provider: 'mpl' });
    this.checkoutForm.controls.selectedParcelLocker.setValue(point.id);
    this.checkoutForm.controls.selectedParcelLocker.markAsTouched();
  }

  private clearSelectedMplPoint(): void {
    this.selectedMplPoint.set(null);
    this.checkoutForm.controls.selectedParcelLocker.setValue('');
  }

  private isMplPointAllowedForSelectedShippingMethod(): boolean {
    const point = this.selectedMplPoint();

    if (!point) {
      return true;
    }

    if (this.selectedShippingMethod() === 'post-office') {
      return point.type === 'PM';
    }

    if (this.selectedShippingMethod() === 'parcel-locker') {
      return point.type === 'CS' || point.type === 'PP';
    }

    return false;
  }

  updateConditionalValidators(): void {
    const needsShippingAddress =
      this.selectedShippingMethod() === 'home-delivery' &&
      !this.checkoutForm.controls.billingSameAsShipping.value;

    for (const control of [
      this.checkoutForm.controls.shippingZipCode,
      this.checkoutForm.controls.shippingCity,
      this.checkoutForm.controls.shippingAddress,
    ]) {
      control.setValidators(needsShippingAddress ? Validators.required : []);
      control.updateValueAndValidity({ emitEvent: false });
    }

    const lockerControl = this.checkoutForm.controls.selectedParcelLocker;
    lockerControl.setValidators(
      this.selectedShippingMethod() === 'parcel-locker' ||
        this.selectedShippingMethod() === 'post-office'
        ? Validators.required
        : [],
    );
    lockerControl.updateValueAndValidity({ emitEvent: false });

    const simplePayDataTransferControl = this.checkoutForm.controls.acceptSimplePayDataTransfer;
    simplePayDataTransferControl.setValidators(
      this.selectedPaymentMethod() === 'card' ? Validators.requiredTrue : [],
    );
    simplePayDataTransferControl.updateValueAndValidity({ emitEvent: false });
  }
  homeDeliveryShippingCost(carrier: PickupPointProvider = this.glsshippingCarrier()): number {
    const weight = this.billableShippingWeight();

    if (carrier === 'mpl') {
      if (weight <= 2) return 1950;
      if (weight <= 5) return 2200;
      if (weight <= 10) return 2250;
      if (weight <= 15) return 2350;
      if (weight <= 18) return 2450;
      return 4100;
    }

    if (weight <= 3) {
      return 2800;
    }

    if (weight <= 9) {
      return 3300;
    }

    if (weight <= 14) {
      return 3600;
    }

    if (weight <= 19) {
      return 3850;
    }

    if (weight <= 24) {
      return 4100;
    }

    return 4400;
  }

  homeDeliveryShippingTotal(carrier: PickupPointProvider): number {
    const limit = carrier === 'mpl' ? 30 : 27;
    const packages = Math.max(1, Math.ceil(this.billableShippingWeight() / limit));
    return this.homeDeliveryShippingCost(carrier) * packages;
  }

  private pickupShippingCostPerPackage(): number {
    const carrier = this.selectedPickupPoint()?.provider ?? this.glsshippingCarrier();
    if (carrier === 'mpl') return 1500;

    const weight = this.billableShippingWeight();
    const selectedType = this.selectedPickupPoint()?.type ?? this.selectedMplPoint()?.type;
    const isLocker = selectedType === 'CS' || selectedType === 'parcel-locker';

    if (isLocker) {
      return weight <= 5 ? 1800 : 2400;
    }

    return weight <= 5 ? 1900 : 2500;
  }

  private codPaymentFeeForAmount(amount: number): number {
    if (amount <= 20000) {
      return 270;
    }

    if (amount <= 50000) {
      return 370;
    }

    return 640;
  }

  private formatWeight(weight: number): string {
    return weight.toLocaleString('hu-HU', {
      maximumFractionDigits: 2,
    });
  }

  grandTotal = computed(() =>
    Math.max(0, this.total() - this.couponDiscount()) + this.shippingCost() + this.paymentFee(),
  );
}
