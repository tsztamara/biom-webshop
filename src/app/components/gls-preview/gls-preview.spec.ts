import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { GlsPreviewComponent } from './gls-preview';
import { normalizeGlsDeliveryPoint } from '../../models/gls-shipping';
import { CheckoutService } from '../../services/checkout';

const rawPoint = {
  id: 'TEST-GLS', name: 'Tesztpont', type: 'parcel-shop',
  contact: { countryCode: 'HU', postalCode: '1111', city: 'Budapest', address: 'Teszt utca 1.' },
  location: [47.5, 19.05],
};

describe('GLS shipping picker', () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => TestBed.configureTestingModule({
    imports: [GlsPreviewComponent],
    providers: [{ provide: CheckoutService, useValue: { searchMplPoints: vi.fn() } }],
  }));
  const create = () => TestBed.createComponent(GlsPreviewComponent).componentInstance;

  it('validates official GLS point shape', () => {
    expect(normalizeGlsDeliveryPoint(rawPoint)?.id).toBe('TEST-GLS');
    expect(normalizeGlsDeliveryPoint({ ...rawPoint, type: undefined })).toBeNull();
    expect(normalizeGlsDeliveryPoint({ ...rawPoint, contact: { ...rawPoint.contact, countryCode: 'AT' } })).toBeNull();
  });

  it('offers exactly the three requested top-level delivery choices', () => {
    const component = create();
    expect(component.categories.map((item) => item.label)).toEqual(['Házhozszállítás', 'Átvételi pont', 'Személyes átvétel']);
  });

  it('emits the selected carrier and exposes the selected point details', () => {
    const component = create();
    const active = vi.fn();
    const selected = vi.fn();
    component.activeChange.subscribe(active);
    component.pointChange.subscribe(selected);
    const point = { provider: 'gls' as const, id: 'TEST-GLS', name: 'Tesztpont', type: 'parcel-shop' as const, typeLabel: 'GLS csomagpont', zipCode: '1111', city: 'Budapest', address: 'Teszt utca 1.', latitude: 47.5, longitude: 19.05 };
    component.selectPoint(point);
    expect(component.selectedPoint()?.id).toBe('TEST-GLS');
    expect(active).toHaveBeenLastCalledWith(true);
    expect(selected).toHaveBeenLastCalledWith(point);
    component.selectCategory('personal-pickup');
    expect(active).toHaveBeenLastCalledWith(false);
  });

  it('keeps MPL home delivery available with the calculated price', () => {
    const component = create();
    expect(component.formatPrice(2250)).toBe('2250 Ft');
    component.selectHomeCarrier('mpl');
    expect(component.homeCarrier()).toBe('mpl');
  });

  it('shows the distinct MPL and GLS quotes without replacing them on selection', () => {
    const fixture = TestBed.createComponent(GlsPreviewComponent);
    fixture.componentRef.setInput('mplHomePrice', 4100);
    fixture.componentRef.setInput('glsHomePrice', 3850);
    fixture.detectChanges();
    const cards = () => [...fixture.nativeElement.querySelectorAll('.carrier-card')].map((card: any) => card.textContent);
    expect(cards()[0]).toContain('4100 Ft');
    expect(cards()[1]).toContain('3850 Ft');
    fixture.componentInstance.selectHomeCarrier('gls');
    fixture.detectChanges();
    expect(cards()[0]).toContain('4100 Ft');
    expect(cards()[1]).toContain('3850 Ft');
  });

  it('uses the original MPL point prices and the separate GLS point prices', () => {
    const fixture = TestBed.createComponent(GlsPreviewComponent);
    fixture.componentRef.setInput('shippingWeightKg', 19);
    const component = fixture.componentInstance;
    for (const type of ['CS', 'PP', 'PM'] as const) expect(component.pickupPrice(type)).toBe(1500);
    expect(component.pickupPrice('parcel-locker')).toBe(2400);
    expect(component.pickupPrice('parcel-shop')).toBe(2500);
  });

  it('removes MPL automata/shop and GLS locker points from both map and list for a 25 kg retail pack', () => {
    const fixture = TestBed.createComponent(GlsPreviewComponent);
    fixture.componentRef.setInput('largestPackageWeightKg', 25);
    const component = fixture.componentInstance;
    const base = { name: 'Tesztpont', typeLabel: 'Pont', zipCode: '8200', city: 'Veszprém', address: 'Teszt utca 1.', latitude: null, longitude: null };
    component.mplPoints.set((['CS', 'PP', 'PM'] as const).map(type => ({ ...base, provider: 'mpl', type, id: type })));
    component.glsPoints.set([{ ...base, provider: 'gls', type: 'parcel-locker', id: 'GLS' }, { ...base, provider: 'gls', type: 'parcel-shop', id: 'GLS-SHOP' }]);
    expect(component.visiblePoints().map(point => point.id)).toEqual(['PM', 'GLS-SHOP']);
    expect(component.mapPoints().map(point => point.id)).toEqual(['PM', 'GLS-SHOP']);
    component.selectPoint(component.mplPoints()[0]);
    expect(component.selectedPoint()).toBeNull();
    component.selectPoint(component.glsPoints()[0]);
    expect(component.selectedPoint()).toBeNull();
    component.selectPoint(component.glsPoints()[1]);
    expect(component.selectedPoint()?.id).toBe('GLS-SHOP');
  });

  it('clears a previously selected MPL automata when a 25 kg pack enters the cart', () => {
    const fixture = TestBed.createComponent(GlsPreviewComponent);
    const component = fixture.componentInstance;
    const point = { provider: 'mpl' as const, id: 'CS', name: 'Teszt automata', type: 'CS' as const,
      typeLabel: 'Automata', zipCode: '8200', city: 'Veszprém', address: 'Teszt utca 1.', latitude: null, longitude: null };
    const selected = vi.fn();
    component.pointChange.subscribe(selected);
    component.selectPoint(point);
    expect(component.selectedPoint()?.id).toBe('CS');
    fixture.componentRef.setInput('largestPackageWeightKg', 25);
    fixture.detectChanges();
    expect(component.selectedPoint()).toBeNull();
    expect(selected).toHaveBeenLastCalledWith(null);
  });
});
