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

  it('keeps the separate post-office 30 kg limit', () => {
    component.cartItems.set([item('25,00')]);
    fixture.detectChanges();
    component.setShippingMethod('post-office');
    expect(component.packageCount()).toBe(1);
    component.cartItems.set([item('5', 7)]);
    fixture.detectChanges();
    expect(component.packageCount()).toBe(2);
  });

  it('calculates MPL automata/shop prices per 20 kg parcel and post-office prices per 30 kg parcel', () => {
    component.cartItems.set([item('5', 7)]);
    for (const type of ['CS', 'PP', 'PM'] as const) {
      component.onPickupPointChange({
        provider: 'mpl', id: `test-${type}`, name: 'Tesztpont', type,
        typeLabel: 'Tesztpont', zipCode: '7632', city: 'Pécs', address: 'Teszt utca 1.',
        latitude: 46.05, longitude: 18.23,
      });
      expect(component.packageCount()).toBe(2);
      expect(component.shippingCost()).toBe(3000);
      expect(component.packageLimitWarning()).toContain('2 csomagban');
    }
    component.cartItems.set([item('5', 6)]);
    component.onPickupPointChange({
      provider: 'gls', id: 'gls-locker', name: 'Teszt automata', type: 'parcel-locker',
      typeLabel: 'GLS automata', zipCode: '7632', city: 'Pécs', address: 'Teszt utca 1.',
      latitude: 46.05, longitude: 18.23,
    });
    expect(component.packageCount()).toBe(2);
    expect(component.shippingCost()).toBe(4800);
  });

  it.each(['cod', 'bank-transfer', 'card'] as const)('blocks a 5 + 25 kg MPL pickup order with %s before any order/payment API call', async paymentMethod => {
    component.cartItems.set([item('5'), { ...item('25'), variantId: 2 }]);
    component.onShippingSelection({ category: 'pickup-point', carrier: 'mpl' });
    component.setPaymentMethod(paymentMethod);
    await component.submit();
    expect(component.shippingRestriction()).toContain('20 kg-nál nehezebb');
    expect(component.packageLimitWarning()).toBe('');
    expect(sendOrderEmails).not.toHaveBeenCalled();
    expect(startSimplePayPayment).not.toHaveBeenCalled();
  });

  it('rechecks the restriction after canonical cart weights are refreshed', async () => {
    component.cartItems.set([item('5')]);
    component.onPickupPointChange({ provider: 'mpl', id: 'TEST', name: 'Teszt automata', type: 'CS',
      typeLabel: 'Csomagautomata', zipCode: '8200', city: 'Veszprém', address: 'Teszt utca 1.', latitude: null, longitude: null });
    component.checkoutForm.patchValue({ customerName: 'Teszt Elek', customerEmail: 'test@example.invalid',
      phoneNumber: '+36201234567', zipCode: '8200', city: 'Veszprém', address: 'Teszt utca 2.',
      acceptTerms: true, acceptPrivacy: true });
    items.set([item('5'), { ...item('25'), variantId: 2 }]);
    await component.submit();
    expect(component.submitError()).toContain('20 kg-nál nehezebb');
    expect(component.isSubmitting()).toBe(false);
    expect(sendOrderEmails).not.toHaveBeenCalled();
    expect(startSimplePayPayment).not.toHaveBeenCalled();
  });

  it('allows two MPL parcels made from 5 kg units and keeps GLS pickup separately available', () => {
    component.cartItems.set([item('5', 6)]);
    const point = { id: 'TEST', name: 'Teszt automata', typeLabel: 'Automata', zipCode: '8200',
      city: 'Veszprém', address: 'Teszt utca 1.', latitude: null, longitude: null };
    component.onPickupPointChange({ ...point, provider: 'mpl', type: 'CS' });
    expect(component.maxWeightPerPackage()).toBe(20);
    expect(component.packageCount()).toBe(2);
    expect(component.shippingCost()).toBe(3000);
    expect(component.shippingRestriction()).toBe('');
    component.cartItems.set([item('5'), { ...item('25'), variantId: 2 }]);
    component.onPickupPointChange({ ...point, provider: 'gls', type: 'parcel-shop' });
    expect(component.maxWeightPerPackage()).toBe(30);
    expect(component.packageCount()).toBe(1);
    expect(component.shippingCost()).toBe(2500);
    expect(component.shippingRestriction()).toBe('');
    component.onPickupPointChange({ ...point, provider: 'gls', type: 'parcel-locker' });
    expect(component.maxWeightPerPackage()).toBe(20);
    expect(component.shippingRestriction()).toContain('20 kg-nál nehezebb');
  });

  it.each([
    ['mpl', '2', 1950], ['gls', '2', 2800],
    ['mpl', '19', 4100], ['gls', '19', 3850],
    ['mpl', '27', 4100], ['gls', '27', 4400],
    ['mpl', '28', 4100], ['gls', '28', 8800],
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
    component.onShippingSelection({ category: 'home-delivery', carrier: 'gls' });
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

  it('restores the original MPL weight bands independently of GLS', () => {
    component.onShippingSelection({ category: 'home-delivery', carrier: 'mpl' });
    for (const [weight, expected] of [
      ['2', 1950], ['2.01', 2200], ['5', 2200], ['5.01', 2250],
      ['10', 2250], ['10.01', 2350], ['15', 2350], ['15.01', 2450],
      ['18', 2450], ['18.01', 4100], ['19', 4100], ['27', 4100], ['30', 4100],
    ] as const) {
      component.cartItems.set([item(weight)]);
      expect(component.homeDeliveryShippingCost()).toBe(expected);
    }
  });

  it('updates the summary on carrier changes and quotes each full delivery independently', () => {
    component.cartItems.set([item('28')]);
    expect(component.homeDeliveryShippingTotal('mpl')).toBe(4100);
    expect(component.homeDeliveryShippingTotal('gls')).toBe(8800);
    component.onShippingSelection({ category: 'home-delivery', carrier: 'gls' });
    expect(component.shippingCost()).toBe(8800);
    expect(component.packageCount()).toBe(2);
    component.onShippingSelection({ category: 'home-delivery', carrier: 'mpl' });
    expect(component.shippingCost()).toBe(4100);
    expect(component.packageCount()).toBe(1);
    expect(component.homeDeliveryShippingTotal('gls')).toBe(8800);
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
