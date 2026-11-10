import { Component, ElementRef, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { GiftCardsService, GiftProduct, GiftStatus } from '../../services/gift-cards';
import { WorkshopsService } from '../../services/workshops';
import { phoneNumberValidator } from '../../utils/phone-validator';
import { SeoService } from '../../services/seo';
@Component({ selector: 'app-gift-cards', imports: [CommonModule, ReactiveFormsModule, RouterLink], templateUrl: './gift-cards.html', styleUrl: './gift-cards.scss' })
export class GiftCardsComponent implements OnInit, OnDestroy {
  private readonly api = inject(GiftCardsService);
  private readonly workshops = inject(WorkshopsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly fb = inject(FormBuilder);
  @ViewChild('successDialog') dialog?: ElementRef<HTMLDialogElement>;
  readonly products = signal<GiftProduct[]>([]);
  readonly busy = signal(false);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly info = signal('');
  readonly reference = signal('');
  readonly cardEnabled = signal(false);
  readonly result = signal<GiftStatus | null>(null);
  private token = '';
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  readonly form = this.fb.nonNullable.group({
    deliveryMethod: ['email' as 'email' | 'post'], shippingName: ['', Validators.maxLength(100)], shippingCountry: ['Magyarország', Validators.maxLength(100)], shippingZipCode: ['', Validators.maxLength(20)], shippingCity: ['', Validators.maxLength(100)], shippingAddress: ['', Validators.maxLength(190)],

    productId: ['', Validators.required], name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]], phoneNumber: ['', [Validators.required, phoneNumberValidator, Validators.maxLength(30)]],
    billingZipCode: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(20)]], billingCity: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]], billingAddress: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(190)]],
    recipientEmail: ['', [Validators.email, Validators.maxLength(150)]], recipientName: ['', Validators.maxLength(100)], message: ['', Validators.maxLength(500)],
    paymentMethod: ['bank-transfer' as 'bank-transfer' | 'card'], simplePayConsent: [false], consent: [false, Validators.requiredTrue],
  });
  deliveryChanged() {
    const postal = this.form.controls.deliveryMethod.value === 'post';
    const limits = { shippingName: 100, shippingCountry: 100, shippingZipCode: 20, shippingCity: 100, shippingAddress: 190 } as const;
    for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
      const control = this.form.controls[key];
      control.setValidators([Validators.maxLength(limits[key]), ...(postal ? [Validators.required, Validators.pattern(/\S/)] : [])]);
      control.updateValueAndValidity();
    }
  }
  copyBillingAddress() {
    const value = this.form.getRawValue();
    this.form.patchValue({ shippingName: value.name, shippingCountry: 'Magyarország', shippingZipCode: value.billingZipCode, shippingCity: value.billingCity, shippingAddress: value.billingAddress });
  }
  ngOnInit() {
    this.seo.update('Workshop-ajándékkártya – BIOM', 'Ajándékozz közös sütést! Értékalapú ajándékkártya bármely BIOM workshopra.', { path: '/workshop-ajandekkartya' });
    this.api.products().subscribe({ next: products => { this.products.set(products); this.loading.set(false); }, error: () => { this.error.set('Az ajándékkártyákat most nem sikerült betölteni. Frissítsd az oldalt.'); this.loading.set(false); } });
    this.workshops.config().subscribe({ next: c => this.cardEnabled.set(c.enabled), error: () => {} });
    const reference = this.route.snapshot.queryParamMap.get('giftPayment');
    if (reference) {
      this.reference.set(reference); this.token = sessionStorage.getItem(`biom-gift-payment-${reference}`) ?? '';
      if (this.token) void this.check(); else this.info.set('A fizetés állapota ebben a böngészőben nem ellenőrizhető. Sikeres fizetés után e-mailben küldjük az ajándékkártyát.');
    }
  }
  ngOnDestroy() { this.destroyed = true; clearTimeout(this.timer); }
  paymentChanged() {
    this.form.controls.simplePayConsent.setValidators(this.form.controls.paymentMethod.value === 'card' ? Validators.requiredTrue : []);
    this.form.controls.simplePayConsent.updateValueAndValidity();
  }
  select(product: GiftProduct) { if (!this.reference()) { this.form.controls.productId.setValue(String(product.id)); document.getElementById('gift-purchase')?.scrollIntoView({ behavior: 'smooth' }); } }
  private show(response: GiftStatus) {
    this.result.set(response);
    this.info.set((response.success ? 'Sikeres vásárlás! Az ajándékkártyát a megadott kézbesítési e-mail-címre küldjük el.' : 'A rendelésedet elmentettük. Hamarosan jelentkezünk az utaláshoz szükséges adatokkal.') + (response.deliveryMethod === 'post' ? (response.success ? ' A nyomtatott kártyát ingyenesen postázzuk a megadott címre.' : ' A befizetés után a nyomtatott kártyát ingyenesen postázzuk is.') : ''));
    this.dialog?.nativeElement.showModal();
  }
  close() { this.dialog?.nativeElement.close(); }
  cleanUrl() {
    if (this.result()?.success) void this.router.navigate([], { relativeTo: this.route, queryParams: { giftPayment: null, r: null, s: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  private message(error: unknown) {
    const value = (error as { error?: { message?: unknown } })?.error?.message;
    return typeof value === 'string' ? value : 'A művelet nem sikerült. Az adataid megmaradtak; próbáld újra.';
  }
  async submit() {
    if (this.busy() || this.reference()) return;
    this.error.set('');
    if (this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Ellenőrizd a megadott adatokat és a kötelező hozzájárulásokat.'); return; }
    const value = this.form.getRawValue();
    if (value.paymentMethod === 'card' && !this.cardEnabled()) { this.error.set('A bankkártyás fizetés most nem elérhető.'); return; }
    // Retain a token across retries/reloads until this purchase is acknowledged.
    this.token = sessionStorage.getItem('biom-gift-request') || crypto.randomUUID();
    sessionStorage.setItem('biom-gift-request', this.token);
    this.busy.set(true);
    try {
      const response = await firstValueFrom(this.api.purchase({ ...value, productId: Number(value.productId), requestToken: this.token }));
      this.reference.set(response.reference); this.result.set(response);
      sessionStorage.setItem(`biom-gift-payment-${response.reference}`, this.token);
      sessionStorage.removeItem('biom-gift-request');
      if (response.success || response.paymentStatus === 'AWAITING_TRANSFER') this.show(response);
      else { this.busy.set(false); await this.pay(); }
    } catch (error) { this.error.set(this.message(error)); }
    finally { this.busy.set(false); }
  }
  async pay() {
    if (this.busy() || !this.token) return;
    this.busy.set(true); this.error.set('');
    try {
      const response = await firstValueFrom(this.api.start(this.reference(), this.token));
      if (response.success) this.show(response);
      else if (response.paymentUrl) window.location.assign(response.paymentUrl);
    } catch (error) { this.error.set(this.message(error)); this.info.set('A rendelésed megvan. Ellenőrizd a fizetés állapotát; ne adj le új rendelést.'); }
    finally { this.busy.set(false); }
  }
  async check(attempt = 0) {
    if (this.busy() || this.destroyed || !this.token) return;
    clearTimeout(this.timer); this.busy.set(true); this.error.set('');
    try {
      const response = await firstValueFrom(this.api.status(this.reference(), this.token));
      if (this.destroyed) return;
      this.result.set(response);
      if (response.success) this.show(response);
      else {
        this.info.set(response.canRetry ? 'A fizetés megszakadt vagy sikertelen. Újraindíthatod.' : 'A fizetés visszaigazolására várunk.');
        if (!response.canRetry && attempt < 11) this.timer = setTimeout(() => void this.check(attempt + 1), 5000);
      }
    } catch (error) { this.error.set(this.message(error)); }
    finally { this.busy.set(false); }
  }
}
