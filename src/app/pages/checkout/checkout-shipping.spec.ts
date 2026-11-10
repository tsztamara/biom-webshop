import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { CheckoutComponent } from './checkout';
import { CartService } from '../../services/cart';
import { CheckoutService } from '../../services/checkout';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { NewsletterService } from '../../services/newsletter';
import { CartItem } from '../../models/cart-item';

const item = (weightKg: string, quantity = 1): CartItem => ({
  variantId: 1, productId: 1, productName: 'Liszt', weightKg, quantity, price: 1000,
});

describe('Checkout shipping restrictions', () => {
  const items = signal<CartItem[]>([]);
  const sendOrderEmails = vi.fn();
  const startSimplePayPayment = vi.fn();
  let fixture: ReturnType<typeof TestBed.createComponent<CheckoutComponent>>;
  let component: CheckoutComponent;

  beforeEach(() => {
    items.set([item('2')]);
    sendOrderEmails.mockReset();
    startSimplePayPayment.mockReset();
    TestBed.configureTestingModule({ imports: [CheckoutComponent], providers: [
      provideRouter([]),
      { provide: CartService, useValue: { items, refreshPrices: () => of(items()), clearCart: vi.fn() } },
      { provide: CheckoutService, useValue: { sendOrderEmails, startSimplePayPayment } },
      { provide: AuthService, useValue: { isLoggedIn: () => false } },
      { provide: SeoService, useValue: {} },
      { provide: NewsletterService, useValue: {} },
    ] });
    vi.spyOn(CheckoutComponent.prototype, 'ngOnInit').mockResolvedValue(undefined);
    fixture = TestBed.createComponent(CheckoutComponent);
    component = fixture.componentInstance;
  });

  it('requires a concrete pickup point before contacting checkout or payment APIs', async () => {
    component.onShippingSelection({ category: 'pickup-point', carrier: 'gls' });
    await component.submit();
    expect(sendOrderEmails).not.toHaveBeenCalled();
    expect(startSimplePayPayment).not.toHaveBeenCalled();
    expect(component.submitError()).toContain('átvételi pontot');
  });

  it('allows 25 kg packages and applies the 30 kg pickup-point limit', () => {
    component.cartItems.set([item('25,00')]);
    fixture.detectChanges();
    component.setShippingMethod('post-office');
    expect(component.packageCount()).toBe(1);
    component.cartItems.set([item('5', 7)]);
    fixture.detectChanges();
    expect(component.packageCount()).toBe(2);
  });

  it('calculates pickup-point prices per 30 kg parcel', () => {
    component.cartItems.set([item('5', 7)]);
    for (const type of ['CS', 'PP', 'PM'] as const) {
      component.onPickupPointChange({
        provider: 'mpl', id: `test-${type}`, name: 'Tesztpont', type,
        typeLabel: 'Tesztpont', zipCode: '7632', city: 'Pécs', address: 'Teszt utca 1.',
        latitude: 46.05, longitude: 18.23,
      });
      expect(component.packageCount()).toBe(2);
      expect(component.shippingCost()).toBe(type === 'CS' ? 4800 : 5000);
      expect(component.packageLimitWarning()).toContain('2 csomagban');
    }
    component.cartItems.set([item('5', 6)]);
    component.onPickupPointChange({
      provider: 'gls', id: 'gls-locker', name: 'Teszt automata', type: 'parcel-locker',
      typeLabel: 'GLS automata', zipCode: '7632', city: 'Pécs', address: 'Teszt utca 1.',
      latitude: 46.05, longitude: 18.23,
    });
    expect(component.packageCount()).toBe(1);
    expect(component.shippingCost()).toBe(2400);
  });

  it.each([
    ['mpl', '2', 2800], ['gls', '2', 2800],
    ['mpl', '27', 4400], ['gls', '27', 4400],
  ] as const)('passes the displayed %s home-delivery price at %s kg to SimplePay', async (carrier, weight, expected) => {
    items.set([item(weight)]);
    component.cartItems.set(items());
    component.onShippingSelection({ category: 'home-delivery', carrier });
    component.checkoutForm.patchValue({
      customerName: 'Teszt Elek', customerEmail: 'test@example.invalid', phoneNumber: '+36301234567',
      zipCode: '7632', city: 'Pécs', address: 'Teszt utca 1.',
      acceptTerms: true, acceptPrivacy: true, acceptSimplePayDataTransfer: true, paymentMethod: 'card',
    });
    component.isSimplePayEnabled.set(true);
    component.setPaymentMethod('card');
    startSimplePayPayment.mockReturnValue(new Subject());
    const displayedTotal = component.grandTotal();
    await component.submit();
    expect(startSimplePayPayment).toHaveBeenCalledWith(expect.objectContaining({
      shippingMethod: 'home-delivery', shippingCarrier: carrier, shippingCost: expected,
      paymentFee: 0, total: displayedTotal,
    }));
    expect(sendOrderEmails).not.toHaveBeenCalled();
  });

  it('uses the supplied home-delivery weight bands', () => {
    component.setShippingMethod('home-delivery');
    for (const [weight, expected] of [
      ['3', 2800],
      ['9', 3300],
      ['14', 3600],
      ['19', 3850],
      ['24', 4100],
      ['27', 4400],
    ] as const) {
      component.cartItems.set([item(weight)]);
      expect(component.homeDeliveryShippingCost()).toBe(expected);
    }
  });

  it('keeps a postal selection when a 25 kg package appears', () => {
    component.setShippingMethod('post-office');
    component.checkoutForm.controls.selectedParcelLocker.setValue('old-point');
    fixture.detectChanges();
    component.cartItems.set([item('25')]);
    fixture.detectChanges();
    expect(component.selectedShippingMethod()).toBe('post-office');
    expect(component.checkoutForm.controls.shippingMethod.value).toBe('post-office');
    expect(component.checkoutForm.controls.selectedParcelLocker.value).toBe('old-point');
    expect(component.packageCount()).toBe(1);
    component.setShippingMethod('pickup');
    expect(component.shippingCost()).toBe(0);
  });

});
