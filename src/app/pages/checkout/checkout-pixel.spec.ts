import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CheckoutComponent } from './checkout';
import { CartService } from '../../services/cart';
import { CheckoutService } from '../../services/checkout';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { NewsletterService } from '../../services/newsletter';
import { MetaPixelService } from '../../services/meta-pixel';

describe('Cash-on-delivery Purchase integration', () => {
  const items = signal([{variantId: 1, productId: 1, productName: 'Liszt', weightKg: '2', quantity: 1, price: 1000}]);
  let send: ReturnType<typeof vi.fn>;
  let component: CheckoutComponent;
  let pixel: MetaPixelService;
  const win = window as any;
  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear(); delete win.fbq; delete win._fbq;
    document.getElementById('biom-meta-pixel')?.remove();
    send = vi.fn(() => of({success: true, orderNumber: 'COD-TEST'}));
    TestBed.configureTestingModule({ imports: [CheckoutComponent], providers: [
      provideRouter([]),
      {provide: CartService, useValue: {items, refreshPrices: () => of(items()), clearCart: vi.fn()}},
      {provide: CheckoutService, useValue: {sendOrderEmails: send}},
      {provide: AuthService, useValue: {isLoggedIn: () => false}},
      {provide: SeoService, useValue: {}},
      {provide: NewsletterService, useValue: {}},
    ] });
    TestBed.overrideComponent(CheckoutComponent, { set: {template: ''} });
    vi.spyOn(Router.prototype, 'navigate').mockResolvedValue(true);
    component = TestBed.createComponent(CheckoutComponent).componentInstance;
    pixel = TestBed.inject(MetaPixelService);
    component.checkoutForm.patchValue({customerName:'Teszt Elek', customerEmail:'test@example.invalid', phoneNumber:'+36301234567', zipCode:'7754', city:'Bóly', address:'Teszt 1.', acceptTerms:true, acceptPrivacy:true, paymentMethod:'cod'});
    component.selectedPaymentMethod.set('cod');
  });
  afterEach(() => {
    TestBed.resetTestingModule(); vi.restoreAllMocks();
    localStorage.clear(); sessionStorage.clear(); delete win.fbq; delete win._fbq;
    document.getElementById('biom-meta-pixel')?.remove();
  });
  it('dispatches one HUF purchase after successful COD API response', async () => {
    pixel.setConsent(true); win.fbq.callMethod = vi.fn();
    expect(component.checkoutForm.valid).toBe(true);
    await component.submit();
    expect(send).toHaveBeenCalledOnce();
    const value = send.mock.calls[0][0].total;
    expect(win.fbq.callMethod).toHaveBeenCalledWith('track', 'Purchase', {currency:'HUF', value}, {eventID:'purchase-COD-TEST'});
    expect(component.isSubmitting()).toBe(false);
  });
  it('completes COD without loading Meta when marketing is declined', async () => {
    pixel.setConsent(false);
    await component.submit();
    expect(send).toHaveBeenCalledOnce();
    expect(win.fbq).toBeUndefined();
    expect(component.isSubmitting()).toBe(false);
  });
  it('does not send Purchase when the order API fails', async () => {
    pixel.setConsent(true); win.fbq.callMethod = vi.fn();
    send.mockReturnValue(throwError(() => new Error('Order rejected')));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await component.submit();
    expect(win.fbq.callMethod.mock.calls.some((a: unknown[]) => a[1] === 'Purchase')).toBe(false);
    expect(component.isSubmitting()).toBe(false);
  });
});
