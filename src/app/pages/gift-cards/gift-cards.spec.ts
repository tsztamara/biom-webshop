import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { GiftCardsComponent } from './gift-cards';
import { GiftCardsService } from '../../services/gift-cards';
import { WorkshopsService } from '../../services/workshops';
import { SeoService } from '../../services/seo';

describe('Gift-card postal purchase', () => {
  const purchase = vi.fn();
  let component: GiftCardsComponent;
  beforeEach(() => {
    sessionStorage.clear(); purchase.mockReset();
    TestBed.configureTestingModule({ imports: [GiftCardsComponent], providers: [provideRouter([]),
      { provide: GiftCardsService, useValue: { purchase, products: () => of([{ id: 1, title: 'Ajándékkártya', amountHuf: 20000, validityMonths: 12 }]) } },
      { provide: WorkshopsService, useValue: { config: () => of({ enabled: false }) } },
      { provide: SeoService, useValue: { update: vi.fn() } },
    ] });
    component = TestBed.runInInjectionContext(() => new GiftCardsComponent());
    component.form.patchValue({ productId: '1', name: 'Teszt Elek', email: 'test@example.invalid', phoneNumber: '+36301234567', billingZipCode: '7754', billingCity: 'Bóly', billingAddress: 'Teszt 1.', consent: true });
    purchase.mockReturnValue(of({ reference: 'gift-test', success: false, paymentStatus: 'AWAITING_TRANSFER', deliveryMethod: 'post' }));
  });
  it('requires no shipping address for email-only delivery', () => {
    expect(component.form.valid).toBe(true);
  });
  it('blocks postal submission without a complete address', async () => {
    component.form.controls.deliveryMethod.setValue('post'); component.deliveryChanged();
    await component.submit(); expect(purchase).not.toHaveBeenCalled();
    expect(component.form.controls.shippingName.invalid).toBe(true);
    expect(component.form.controls.shippingAddress.invalid).toBe(true);
  });
  it('copies billing data then sends an independently editable shipping address', async () => {
    component.form.controls.deliveryMethod.setValue('post'); component.deliveryChanged(); component.copyBillingAddress();
    component.form.patchValue({ shippingName: 'Megajándékozott', shippingCity: 'Pécs', shippingZipCode: '7621' });
    await component.submit();
    expect(purchase).toHaveBeenCalledWith(expect.objectContaining({ deliveryMethod: 'post', shippingName: 'Megajándékozott', shippingCity: 'Pécs', billingCity: 'Bóly', shippingCountry: 'Magyarország', productId: 1 }));
    expect(component.info()).toContain('ingyenesen postázzuk');
  });
  it('removes postal requirements when switching back to email', () => {
    component.form.controls.deliveryMethod.setValue('post'); component.deliveryChanged(); expect(component.form.invalid).toBe(true);
    component.form.controls.deliveryMethod.setValue('email'); component.deliveryChanged(); expect(component.form.valid).toBe(true);
  });
  it('renders the postal fields and the zero delivery fee', async () => {
    const fixture = TestBed.createComponent(GiftCardsComponent); fixture.detectChanges(); await fixture.whenStable();
    fixture.nativeElement.querySelector('input[value=post]').click();
    await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#gift-shippingName')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('A postázás díja 0 Ft');
    fixture.destroy();
  });
  it('rejects an invalid recipient email', async () => {
    component.form.controls.recipientEmail.setValue('invalid');
    await component.submit(); expect(purchase).not.toHaveBeenCalled();
  });
  it('submits the recipient separately from the buyer', async () => {
    component.form.controls.recipientEmail.setValue('recipient@example.com');
    await component.submit();
    expect(purchase).toHaveBeenCalledWith(expect.objectContaining({ email: 'test@example.invalid', recipientEmail: 'recipient@example.com' }));
  });

  it('renders the uploaded product image and keeps image-free cards available', () => {
    const fixture = TestBed.createComponent(GiftCardsComponent); fixture.detectChanges();
    fixture.componentInstance.products.set([
      { id: 1, title: 'Képes kártya', amountHuf: 20000, validityMonths: 12, imageUrl: 'https://api.biomliszt.hu/uploads/gift-cards/test.png' },
      { id: 2, title: 'Kép nélküli', amountHuf: 30000, validityMonths: 12 },
    ]); fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.gift-product').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.gift-product-image').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.gift-product-image').getAttribute('src')).toContain('/uploads/gift-cards/test.png');
  });

});


describe('Flour gift purchase', () => {
  it('renders a custom amount and submits a flour card without a workshop product', async () => {
    const purchase = vi.fn(() => of({ reference: 'flour-test', success: false, paymentStatus: 'AWAITING_TRANSFER' }));
    TestBed.configureTestingModule({ imports: [GiftCardsComponent], providers: [provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { giftKind: 'FLOUR' }, queryParamMap: new Map() } } },
      { provide: GiftCardsService, useValue: { purchase } },
      { provide: WorkshopsService, useValue: { config: () => of({enabled: true}) } },
      { provide: SeoService, useValue: { update: vi.fn() } },
    ] });
    const fixture = TestBed.createComponent(GiftCardsComponent); fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('#flour-gift-amount')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#gift-product')).toBeNull();
    component.form.patchValue({ amountHuf: 12345, name: 'Teszt', email: 'test@example.invalid', phoneNumber: '+36301234567', billingZipCode: '7754', billingCity: 'Bóly', billingAddress: 'Test 1.', consent: true });
    await component.submit();
    expect(purchase).toHaveBeenCalledWith(expect.objectContaining({kind:'FLOUR',amountHuf:12345,productId:undefined}));
    fixture.destroy();
  });
});
