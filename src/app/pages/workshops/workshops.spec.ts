import { GiftCardsService } from '../../services/gift-cards';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { WorkshopsService } from '../../services/workshops';
import { SeoService } from '../../services/seo';
import { WorkshopsComponent } from './workshops';

describe('Workshop registration', () => {
  beforeAll(() => {
    // jsdom has dialog elements but does not implement the browser's modal API.
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  });
  const sendMessage = vi.fn();
  let component: WorkshopsComponent;
  beforeEach(() => {
    sendMessage.mockReset();
    sessionStorage.clear();
    TestBed.configureTestingModule({ imports: [WorkshopsComponent], providers: [
      provideRouter([]),
      { provide: GiftCardsService, useValue: { products: () => of([]), preview: vi.fn() } },
      { provide: WorkshopsService, useValue: { register: sendMessage, list: () => of([]), config: () => of({ enabled: false, sandbox: true }) } },
      { provide: SeoService, useValue: { update: vi.fn() } },
    ] });
    component = TestBed.runInInjectionContext(() => new WorkshopsComponent());
    component.workshops.set([{ id: 1, title: 'Teszt workshop', startsAt: '2099-01-01T10:00:00Z', location: 'Teszt', priceHuf: 1000, description: '', registrationOpen: true }]);
  });
  function fillForm() {
    component.form.setValue({ giftCardCode: '', workshopId: '1', name: 'Teszt Elek', email: 'teszt@example.com', phoneNumber: '+36301234567', billingZipCode: '7754', billingCity: 'Bóly', billingAddress: 'Teszt utca 1.', paymentMethod: 'bank-transfer', simplePayConsent: false, consent: true });
  }
  it('cleans payment return parameters only after confirmed success is closed', () => {
    vi.spyOn(TestBed.inject(ActivatedRoute).snapshot, 'queryParamMap', 'get').mockReturnValue(convertToParamMap({ workshopPayment: 'reg-card' }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.onSuccessClosed();
    expect(navigate).not.toHaveBeenCalled();
    component.result.set({ success: true, reference: 'reg-card', paymentStatus: 'PAID', amountHuf: 1000 });
    component.onSuccessClosed();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: { workshopPayment: null, r: null, s: null }, queryParamsHandling: 'merge',
      replaceUrl: true, preserveFragment: true,
    }));
  });
  it('requires a checked gift code and sends the verified remaining amount', async () => {
    fillForm(); component.form.controls.giftCardCode.setValue('TEST-CODE');
    component.submit(); expect(sendMessage).not.toHaveBeenCalled();
    const gifts = TestBed.inject(GiftCardsService);
    vi.mocked(gifts.preview).mockReturnValue(of({ balanceHuf: 800, appliedHuf: 800, dueHuf: 200, expiresAt: '2099-01-01' }));
    await component.checkGift();
    sendMessage.mockReturnValue(of({ success: true, reference: 'test-ref', paymentStatus: 'AWAITING_TRANSFER' }));
    component.submit();
    expect(sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({ giftCardCode: 'TEST-CODE', expectedDueHuf: 200 }));
  });
  it('does not require card consent or an enabled gateway when a gift covers the fee', async () => {
    fillForm(); component.form.controls.paymentMethod.setValue('card'); component.paymentChanged();
    component.form.controls.giftCardCode.setValue('TEST-CODE');
    vi.mocked(TestBed.inject(GiftCardsService).preview).mockReturnValue(of({ balanceHuf: 2000, appliedHuf: 1000, dueHuf: 0, expiresAt: '2099-01-01' }));
    await component.checkGift();
    sendMessage.mockReturnValue(of({ success: true, reference: 'test-ref', paymentStatus: 'PAID', paymentMethod: 'gift-card' }));
    component.submit(); expect(sendMessage).toHaveBeenCalledOnce();
  });
  it('discards a late balance check if the selected workshop or code changes', async () => {
    fillForm(); component.form.controls.giftCardCode.setValue('OLD');
    const response = new Subject<any>(); vi.mocked(TestBed.inject(GiftCardsService).preview).mockReturnValue(response);
    const checking = component.checkGift(); component.form.controls.giftCardCode.setValue('NEW'); component.resetGift();
    response.next({ balanceHuf: 1000, appliedHuf: 1000, dueHuf: 0 }); response.complete(); await checking;
    expect(component.giftPreview()).toBeNull();
  });
  it('rejects invalid forms and unknown workshops', () => {
    component.submit();
    expect(sendMessage).not.toHaveBeenCalled();
    fillForm();
    component.form.controls.workshopId.setValue('unknown');
    component.submit();
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it('includes the selected workshop and prevents repeated pending submissions', () => {
    const response = new Subject<{ success: boolean }>();
    sendMessage.mockReturnValue(response);
    fillForm();
    component.submit();
    component.submit();
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage.mock.calls[0][0]).toBe(1);
    response.next({ success: true });
    response.complete();
    expect(component.success()).toBe(true);
    expect(component.submitting()).toBe(false);
  });
  it('preserves entered data on failure and allows retry', () => {
    sendMessage.mockReturnValue(throwError(() => new Error('offline')));
    fillForm();
    component.submit();
    expect(component.success()).toBe(false);
    expect(component.error()).toBeTruthy();
    expect(component.form.controls.name.value).toBe('Teszt Elek');
    sendMessage.mockReturnValue(of({ success: false }));
    component.submit();
    expect(component.success()).toBe(false);
    expect(component.submitting()).toBe(false);
  });
  it('shows the announced workshop without a registration form until opened', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    fixture.componentInstance.workshops.set([{ id: 1, title: 'Kovászos kenyérsütő workshop', startsAt: null, priceHuf: null, location: '', description: '', registrationOpen: false }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Kovászos kenyérsütő workshop');
    expect(fixture.nativeElement.textContent).toContain('Időpont hamarosan');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
  it('renders a registration form for open workshops and labels free admission', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    fixture.componentInstance.workshops.set([{ id: 1, title: 'Workshop', startsAt: '2099-01-01T10:00:00Z', priceHuf: 0, location: 'Bóly', description: '', registrationOpen: true }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Ingyenes');
  });

  it('shows separate cards and one shared dropdown form with only open workshops', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    const base = { startsAt: '2099-01-01T10:00:00Z', location: 'Bóly', priceHuf: 5000, description: 'Leírás', registrationOpen: true };
    page.workshops.set([
      { ...base, id: 11, title: 'Kenyérsütés' },
      { ...base, id: 22, title: 'Péksütemények' },
      { ...base, id: 33, title: 'Lezárt', registrationOpen: false },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.event-card').length).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('form').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.event-card form')).toBeNull();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#workshop');
    expect(Array.from(select.options).map(option => option.value)).toEqual(['', '11', '22']);
    const target = fixture.nativeElement.querySelector('#workshop-registration');
    const scroll = vi.spyOn(target, 'getBoundingClientRect');
    const animation = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    const buttons = fixture.nativeElement.querySelectorAll('.register-button');
    expect(buttons.length).toBe(2);
    buttons[1].click();
    expect(select.value).toBe('22');
    expect(scroll).toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('registration-title');
    scroll.mockRestore();
    animation.mockRestore();
    page.form.patchValue({ name: 'Teszt Elek', email: 'teszt@example.com', phoneNumber: '+36301234567', billingZipCode: '7754', billingCity: 'Bóly', billingAddress: 'Teszt utca 1.', consent: true });
    const response = new Subject<{ success: boolean }>();
    sendMessage.mockReturnValue(response);
    page.submit();
    fixture.detectChanges();
    expect(sendMessage.mock.calls[0][0]).toBe(22);
    expect(fixture.nativeElement.querySelector('fieldset').disabled).toBe(true);
    vi.spyOn(TestBed.inject(WorkshopsService), 'list').mockReturnValue(of(page.workshops()));
    response.next({ success: true });
    response.complete();
    fixture.detectChanges();
    expect(page.success()).toBe(true);
    select.value = '11';
    select.dispatchEvent(new Event('change'));
    expect(page.success()).toBe(false);
    expect(page.form.controls.workshopId.value).toBe('11');
  });
  it('shows full workshops without a registration button and excludes them from the dropdown', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    const base = component.workshops()[0];
    page.workshops.set([
      { ...base, maxParticipants: 2, registrationCount: 2 },
      { ...base, id: 2, maxParticipants: 2, registrationCount: 1 },
    ]);
    fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('.event-card');
    expect(cards[0].textContent).toContain('Betelt');
    expect(cards[0].querySelector('.register-button')).toBeNull();
    expect(cards[1].querySelector('.register-button')).not.toBeNull();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#workshop');
    expect(Array.from(select.options).map(option => option.value)).toEqual(['', '2']);
  });
  it('handles the last place being taken while the form is being completed', () => {
    fillForm();
    sendMessage.mockReturnValue(throwError(() => ({ status: 409, error: { code: 'WORKSHOP_FULL' } })));
    component.submit();
    expect(component.isFull(component.workshops()[0])).toBe(true);
    expect(component.available()).toEqual([]);
    expect(component.error()).toContain('betelt');
    expect(component.form.controls.name.value).toBe('Teszt Elek');
  });
  it('opens full details safely and selects the workshop from the dialog', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.workshops.set([{ ...component.workshops()[0], shortDescription: 'Rövid ajánló', description: 'Hosszú leírás\n\n- Liszt\n- Kovász\n\n<script>teszt</script>' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card-summary').textContent).toContain('Rövid ajánló');
    fixture.nativeElement.querySelector('.details-button').click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('.details-dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Hosszú leírás');
    expect(dialog.querySelectorAll('.full-description li').length).toBe(2);
    expect(dialog.querySelector('script')).toBeNull();
    const animation = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    dialog.querySelector('.details-actions button').click();
    expect(dialog.open).toBe(false);
    expect(page.form.controls.workshopId.value).toBe('1');
    expect(document.activeElement?.id).toBe('registration-title');
    animation.mockRestore();
  });
  it('updates an open details dialog when the workshop becomes full', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.workshops.set(component.workshops());
    page.openDetails(page.workshops()[0]);
    fixture.detectChanges();
    page.workshops.set([{ ...page.workshops()[0], isFull: true }]);
    fixture.detectChanges();
    const actions = fixture.nativeElement.querySelector('.details-actions');
    expect(actions.textContent).toContain('Betelt');
    expect(actions.querySelector('button')).toBeNull();
    page.registerFromDetails();
    expect(page.form.controls.workshopId.value).toBe('');
  });
  it('uses the card portrait beside the details and omits the image when absent', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.workshops.set([{ ...component.workshops()[0], imageUrl: '/card.png' }]);
    page.openDetails(page.workshops()[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.details-image').getAttribute('src')).toBe('/card.png');
    page.workshops.set([{ ...page.workshops()[0], detailsImageUrl: '/landscape.png' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.details-image').getAttribute('src')).toBe('/card.png');
    expect(fixture.nativeElement.querySelector('.event-image img').getAttribute('src')).toBe('/card.png');
    page.workshops.set([{ ...page.workshops()[0], imageUrl: null }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.details-image')).toBeNull();
  });
  it('requires phone number and billing address before sending', () => {
    fillForm();
    component.form.patchValue({ phoneNumber: '', billingAddress: '' });
    component.submit();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(component.form.controls.phoneNumber.invalid).toBe(true);
    expect(component.form.controls.billingAddress.invalid).toBe(true);
  });
  it('requires SimplePay consent for card payment', () => {
    fillForm();
    component.cardEnabled.set(true);
    component.form.controls.paymentMethod.setValue('card');
    component.paymentChanged();
    component.submit();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(component.form.controls.simplePayConsent.invalid).toBe(true);
  });
  it('shows a success dialog with the transfer instructions after successful registration', () => {
    const fixture = TestBed.createComponent(WorkshopsComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.workshops.set(component.workshops());
    fillForm();
    page.form.setValue(component.form.getRawValue());
    sendMessage.mockReturnValue(of({ success: true, reference: 'reg-test', paymentStatus: 'AWAITING_TRANSFER', paymentMethod: 'bank-transfer', workshop: { title: 'Teszt workshop' } }));
    page.submit();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('.success-dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Hamarosan jelentkezünk az utaláshoz szükséges adatokkal.');
    expect(sendMessage.mock.calls[0][1]).toMatchObject({ billingCity: 'Bóly', phoneNumber: '+36301234567', paymentMethod: 'bank-transfer' });
    page.closeSuccess();
    expect(dialog.open).toBe(false);
  });

  it('does not show success for an unconfirmed card payment', async () => {
    const service = TestBed.inject(WorkshopsService);
    Object.assign(service, { status: vi.fn().mockReturnValue(of({ success: false, reference: 'reg-card', paymentStatus: 'CANCELLED', canRetry: true })) });
    component.paymentReference.set('reg-card');
    await component.checkPayment();
    expect(component.success()).toBe(false);
    expect(component.retryAvailable()).toBe(true);
    expect(component.paymentMessage()).toContain('nem sikerült');
    component.ngOnDestroy();
  });

});
