import { GiftCardsService, GiftPreview } from '../../services/gift-cards';
import { Component, computed, inject, OnInit, OnDestroy, signal, ElementRef, ViewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, finalize } from 'rxjs';
import { WorkshopRegistrationResult, WorkshopsService } from '../../services/workshops';
import { SeoService } from '../../services/seo';
import { Workshop } from './workshops.data';
import { phoneNumberValidator } from '../../utils/phone-validator';
import { smoothScrollToElement } from '../../utils/smooth-scroll';

@Component({
  selector: 'app-workshops',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './workshops.html',
  styleUrl: './workshops.scss',
})
export class WorkshopsComponent implements OnInit, OnDestroy {
  private readonly gifts = inject(GiftCardsService);
  readonly hasGiftProducts = signal(false);
  readonly giftPreview = signal<GiftPreview | null>(null);
  readonly checkingGift = signal(false);
  private checkedGiftCode = '';
  async checkGift(): Promise<void> {
    if (this.checkingGift() || this.submitting()) return;
    this.error.set('');
    const workshopId = Number(this.form.controls.workshopId.value);
    const code = this.form.controls.giftCardCode.value.trim();
    if (!workshopId || !code) { this.error.set('Előbb válassz workshopot, és add meg az ajándékkártyakódot.'); return; }
    this.checkingGift.set(true);
    try {
      const preview = await firstValueFrom(this.gifts.preview(code, workshopId));
      if (code !== this.form.controls.giftCardCode.value.trim() || workshopId !== Number(this.form.controls.workshopId.value)) return;
      this.checkedGiftCode = code; this.giftPreview.set(preview); this.paymentChanged();
    } catch (error) {
      this.resetGift();
      this.error.set((error as { error?: { message?: string } })?.error?.message || 'Az ajándékkártyát nem sikerült ellenőrizni.');
    } finally { this.checkingGift.set(false); }
  }
  resetGift(): void { this.checkedGiftCode = ''; this.giftPreview.set(null); this.paymentChanged(); }
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  @ViewChild('successDialog') successDialog?: ElementRef<HTMLDialogElement>;
  @ViewChild('detailsDialog') detailsDialog?: ElementRef<HTMLDialogElement>;
  private readonly detailsId = signal<number | null>(null);
  readonly detailsWorkshop = computed(() => this.workshops().find(item => item.id === this.detailsId()) ?? null);
  readonly descriptionBlocks = computed(() => {
    const blocks: { list: boolean; lines: string[] }[] = [];
    for (const line of (this.detailsWorkshop()?.description ?? '').split(/\r?\n/)) {
      if (!line.trim()) { blocks.push({ list: false, lines: [] }); continue; }
      const list = /^\s*[-*•]\s+/.test(line);
      const text = list ? line.replace(/^\s*[-*•]\s+/, '') : line;
      const last = blocks[blocks.length - 1];
      if (last?.lines.length && last.list === list) last.lines.push(text);
      else blocks.push({ list, lines: [text] });
    }
    return blocks.filter(block => block.lines.length);
  });
  openDetails(workshop: Workshop): void {
    this.detailsId.set(workshop.id);
    this.detailsDialog?.nativeElement.showModal();
  }
  closeDetails(): void { this.detailsDialog?.nativeElement.close(); }
  registerFromDetails(): void {
    const workshop = this.detailsWorkshop();
    if (!workshop || !this.isOpen(workshop) || this.submitting()) return;
    this.closeDetails();
    this.selectWorkshop(workshop);
  }
  private pollTimer?: ReturnType<typeof setTimeout>;
  private destroyed = false;
  private deadlineTimer?: ReturnType<typeof setInterval>;
  private capacityTimer?: ReturnType<typeof setInterval>;
  private readonly now = signal(Date.now());
  private activeRequestToken = '';
  readonly cardEnabled = signal(false);
  readonly selectedPayment = signal('bank-transfer');
  readonly paymentReference = signal('');
  readonly paymentMessage = signal('');
  readonly checkingPayment = signal(false);
  readonly retryAvailable = signal(false);
  readonly result = signal<WorkshopRegistrationResult | null>(null);
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(WorkshopsService);
  private readonly seo = inject(SeoService);
  readonly workshops = signal<Workshop[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly available = computed(() => this.workshops().filter(item => this.isOpen(item)));
  selectWorkshop(workshop: Workshop): void {
    if (this.submitting() || !this.isOpen(workshop)) return;
    this.form.controls.workshopId.setValue(String(workshop.id));
    this.onWorkshopChange();
    document.getElementById('registration-title')?.focus({ preventScroll: true });
    smoothScrollToElement('workshop-registration');
  }

  onWorkshopChange(): void {
    this.resetGift();
    this.error.set('');
    this.success.set(false);
  }
  isOpen(item: Workshop): boolean {
    const now = Math.max(this.now(), Date.now());
    return !this.isFull(item) && item.registrationOpen && !!item.startsAt && new Date(item.startsAt).getTime() > now &&
      (!item.registrationDeadline || new Date(item.registrationDeadline).getTime() > now);
  }
  isFull(item: Workshop): boolean {
    return item.isFull === true || (item.maxParticipants != null && (item.registrationCount ?? 0) >= item.maxParticipants);
  }
  private refreshCapacity(): void {
    this.service.list().subscribe({ next: items => { if (!this.destroyed) this.workshops.set(items); }, error: () => {} });
  }
  deadlineLabel(item: Workshop): string {
    const deadline = item.registrationDeadline || item.startsAt;
    return deadline ? new Date(deadline).toLocaleString('hu-HU', { timeZone: 'Europe/Budapest', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Hamarosan';
  }
  dateLabel(item: Workshop): string {
    return item.startsAt ? new Date(item.startsAt).toLocaleString('hu-HU', { timeZone: 'Europe/Budapest', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Időpont hamarosan';
  }
  priceLabel(item: Workshop): string {
    return item.priceHuf === null ? 'Hamarosan' : item.priceHuf === 0 ? 'Ingyenes' : `${item.priceHuf.toLocaleString('hu-HU')} Ft / fő`;
  }
  load(): void {
    this.loading.set(true); this.loadError.set(false);
    this.service.list().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: items => this.workshops.set(items),
      error: () => this.loadError.set(true),
    });
  }
  readonly submitting = signal(false);
  readonly success = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    workshopId: ['', Validators.required],
    giftCardCode: ['', Validators.maxLength(80)],
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    phoneNumber: ['', [Validators.required, phoneNumberValidator, Validators.maxLength(30)]],
    billingZipCode: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(20)]],
    billingCity: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    billingAddress: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(190)]],
    paymentMethod: ['bank-transfer' as 'bank-transfer' | 'card', Validators.required],
    simplePayConsent: [false],
    consent: [false, Validators.requiredTrue],
  });

  ngOnInit(): void {
    this.gifts.products().subscribe({ next: items => this.hasGiftProducts.set(items.length > 0), error: () => {} });
    this.capacityTimer = setInterval(() => { if (!this.submitting()) this.refreshCapacity(); }, 30000);
    this.deadlineTimer = setInterval(() => this.now.set(Date.now()), 1000);
    this.seo.update('Workshopok – BIOM', 'Fedezd fel a BIOM workshopjait, és jelentkezz a következő alkalomra.', { path: '/workshopok' });
    this.load();
    this.service.config().subscribe({ next: config => this.cardEnabled.set(config.enabled), error: () => this.cardEnabled.set(false) });
    const reference = this.route.snapshot.queryParamMap.get('workshopPayment');
    if (reference) {
      this.paymentReference.set(reference);
      this.activeRequestToken = sessionStorage.getItem(`biom-workshop-payment-${reference}`) ?? '';
      if (this.activeRequestToken) void this.checkPayment(0);
      else this.paymentMessage.set('A fizetés állapotát ebben a böngészőben nem tudjuk ellenőrizni. A sikeres fizetésről e-mailben értesítünk.');
    }
  }
  ngOnDestroy(): void { this.destroyed = true; clearTimeout(this.pollTimer); clearInterval(this.deadlineTimer); clearInterval(this.capacityTimer); }
  paymentChanged(): void {
    const card = this.form.controls.paymentMethod.value === 'card' && this.giftPreview()?.dueHuf !== 0;
    this.selectedPayment.set(card ? 'card' : 'bank-transfer');
    this.form.controls.simplePayConsent.setValidators(card ? Validators.requiredTrue : []);
    this.form.controls.simplePayConsent.updateValueAndValidity();
  }
  closeSuccess(): void { this.successDialog?.nativeElement.close(); }
  onSuccessClosed(): void {
    if (!this.result()?.success || !this.route.snapshot.queryParamMap.has('workshopPayment')) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { workshopPayment: null, r: null, s: null },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl: true,
    });
  }
  private showSuccess(response: WorkshopRegistrationResult): void {
    this.result.set(response);
    this.success.set(true);
    this.paymentMessage.set('');
    this.form.reset();
    this.resetGift();
    this.successDialog?.nativeElement.showModal();
  }
  private requestToken(workshopId: number, email: string): string {
    const key = `biom-workshop-request-${workshopId}-${email.trim().toLowerCase()}`;
    let token = sessionStorage.getItem(key);
    if (!token) { token = crypto.randomUUID(); sessionStorage.setItem(key, token); }
    return token;
  }
  async continuePayment(): Promise<void> {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    try {
      const response = await firstValueFrom(this.service.startPayment(this.paymentReference(), this.activeRequestToken));
      if (response.success) this.showSuccess(response);
      else if (response.paymentUrl) window.location.assign(response.paymentUrl);
      else this.paymentMessage.set('A fizetés ellenőrzése folyamatban van.');
    } catch {
      const message = 'A bankkártyás fizetést nem sikerült elindítani vagy még ellenőrzés alatt áll. A jelentkezési adataid megvannak. Az oldal tetején ellenőrizheted a fizetés állapotát; ne adj le új jelentkezést.';
      this.paymentMessage.set(message);
      this.error.set(message);
    } finally { this.submitting.set(false); }
  }
  async checkPayment(attempt = 0): Promise<void> {
    if (this.checkingPayment() || this.destroyed) return;
    clearTimeout(this.pollTimer);
    this.checkingPayment.set(true);
    try {
      const response = await firstValueFrom(this.service.status(this.paymentReference(), this.activeRequestToken));
      if (this.destroyed) return;
      this.retryAvailable.set(Boolean(response.canRetry));
      if (response.success) { this.showSuccess(response); return; }
      this.paymentMessage.set(response.canRetry ? 'A fizetés nem sikerült vagy megszakadt. Újraindíthatod a bankkártyás fizetést.' : 'A fizetés visszaigazolására várunk. A sikeres fizetésről e-mailt is küldünk.');
      if (!response.canRetry && attempt < 11) this.pollTimer = setTimeout(() => void this.checkPayment(attempt + 1), 5000);
    } catch {
      this.paymentMessage.set('A fizetés állapota most nem ellenőrizhető. Próbáld újra az állapotellenőrzést; ne adj le új jelentkezést.');
    } finally { this.checkingPayment.set(false); }
  }

  submit(): void {
    if (this.submitting()) return;
    this.error.set('');
    this.success.set(false);
    const value = this.form.getRawValue();
    const workshop = this.workshops().find(item => String(item.id) === value.workshopId && this.isOpen(item));
    if (this.form.invalid || !workshop) {
      this.form.markAllAsTouched();
      return;
    }
    if (value.giftCardCode.trim() && (!this.giftPreview() || this.checkedGiftCode !== value.giftCardCode.trim())) {
      this.error.set('A jelentkezés előtt ellenőrizd az ajándékkártyát.'); return;
    }
    if (value.paymentMethod === 'card' && this.giftPreview()?.dueHuf !== 0 && !this.cardEnabled()) {
      this.error.set('A bankkártyás fizetés jelenleg nem elérhető. Válassz átutalást.');
      return;
    }
    this.activeRequestToken = this.requestToken(workshop.id, value.email);
    this.submitting.set(true);
    this.service.register(workshop.id, {
      ...(value.giftCardCode.trim() ? { giftCardCode: value.giftCardCode.trim(), expectedDueHuf: this.giftPreview()!.dueHuf } : {}),
      name: value.name.trim(), email: value.email.trim(), phoneNumber: value.phoneNumber.trim(),
      billingZipCode: value.billingZipCode.trim(), billingCity: value.billingCity.trim(), billingAddress: value.billingAddress.trim(),
      paymentMethod: value.paymentMethod, simplePayConsent: value.simplePayConsent,
      consent: value.consent, requestToken: this.activeRequestToken,
    }).subscribe({
      next: response => {
        this.refreshCapacity();
        this.submitting.set(false);
        if (response.reference) {
          this.paymentReference.set(response.reference);
          sessionStorage.setItem(`biom-workshop-payment-${response.reference}`, this.activeRequestToken);
        }
        if (response.success) this.showSuccess(response);
        else if (response.reference) {
          this.submitting.set(false);
          void this.continuePayment();
        } else this.error.set('A jelentkezést nem sikerült elküldeni. Kérjük, próbáld újra.');
      },
      error: response => {
        this.submitting.set(false);
        if (response?.error?.code === 'WORKSHOP_FULL') {
          this.workshops.update(items => items.map(item => item.id === workshop.id ? { ...item, isFull: true } : item));
          this.error.set('Ez a workshop időközben betelt. Kérjük, válassz másik alkalmat.');
          return;
        }
        if (value.giftCardCode.trim()) { this.resetGift(); this.error.set(typeof response?.error?.message === 'string' ? response.error.message : 'Az ajándékkártyás jelentkezés nem sikerült. Ellenőrizd újra a kódot.'); return; }
        this.error.set(response?.status === 409 ? 'Ezzel az e-mail-címmel már jelentkeztél erre az alkalomra. Kérdés esetén írj a webshop@biomliszt.hu címre.' : response?.status === 400 ? 'Ellenőrizd a megadott adatokat és az alkalom elérhetőségét.' : 'A jelentkezést nem sikerült elküldeni. Az adataid megmaradtak; próbáld újra később.');
      },
    });
  }
}
