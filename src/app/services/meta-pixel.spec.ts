import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { MetaPixelService } from './meta-pixel';

describe('MetaPixelService', () => {
  let events: Subject<unknown>;
  const win = window as any;
  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear();
    delete win.fbq; delete win._fbq;
    document.getElementById('biom-meta-pixel')?.remove();
    events = new Subject();
    TestBed.configureTestingModule({ providers: [
      { provide: Router, useValue: { events, navigated: true } },
    ] });
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    document.getElementById('biom-meta-pixel')?.remove();
    delete win.fbq; delete win._fbq;
    localStorage.clear(); sessionStorage.clear();
  });
  it('does not load Meta or queue events before consent or after rejection', () => {
    const service = TestBed.inject(MetaPixelService);
    service.track('Purchase');
    events.next(new NavigationEnd(1, '/', '/'));
    expect(win.fbq).toBeUndefined();
    service.setConsent(false);
    expect(service.track('PageView')).toBe(false);
    expect(document.getElementById('biom-meta-pixel')).toBeNull();
  });
  it('initializes once and tracks accepted page navigations', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    events.next(new NavigationEnd(2, '/kosar', '/kosar'));
    expect(win.fbq.queue.filter((a: unknown[]) => a[0] === 'init')).toEqual([['init', '1799146397903551']]);
    expect(win.fbq.queue.filter((a: unknown[]) => a[1] === 'PageView')).toHaveLength(2);
    expect(document.querySelectorAll('#biom-meta-pixel')).toHaveLength(1);
  });
  it('keeps a single script across repeated navigation and consent changes', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    const originalPixel = win.fbq;
    const originalScript = document.getElementById('biom-meta-pixel');
    for (const [index, path] of ['/', '/termekek', '/termekek/1', '/kosar', '/penztar'].entries()) {
      events.next(new NavigationEnd(index + 1, path, path));
    }
    service.setConsent(false);
    service.setConsent(true);
    expect(win.fbq).toBe(originalPixel);
    expect(document.getElementById('biom-meta-pixel')).toBe(originalScript);
    expect(document.querySelectorAll('script[src="https://connect.facebook.net/en_US/fbevents.js"]')).toHaveLength(1);
    expect(win.fbq.queue.filter((a: unknown[]) => a[0] === 'init')).toHaveLength(1);
  });
  it('preserves existing Meta, Google Analytics and other tracker globals', () => {
    const originalPixel = (..._args: unknown[]) => {};
    const originalAlias = (..._args: unknown[]) => {};
    const analytics = (..._args: unknown[]) => {};
    const dataLayer = [{ event: 'existing-event' }];
    const tracker = { enabled: true };
    const previous = { gtag: win.gtag, dataLayer: win.dataLayer, otherTracker: win.otherTracker };
    win.fbq = originalPixel;
    win._fbq = originalAlias;
    win.gtag = analytics;
    win.dataLayer = dataLayer;
    win.otherTracker = tracker;
    try {
      const service = TestBed.inject(MetaPixelService);
      service.setConsent(true);
      events.next(new NavigationEnd(1, '/termekek', '/termekek'));
      expect(win.fbq).toBe(originalPixel);
      expect(win._fbq).toBe(originalAlias);
      expect(document.getElementById('biom-meta-pixel')).toBeNull();
      expect(win.gtag).toBe(analytics);
      expect(win.dataLayer).toBe(dataLayer);
      expect(dataLayer).toEqual([{ event: 'existing-event' }]);
      expect(win.otherTracker).toBe(tracker);
    } finally {
      Object.assign(win, previous);
    }
  });
  it('stops events after withdrawal and retains initialization for reacceptance', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    service.setConsent(false);
    expect(win.fbq.queue.some((a: unknown[]) => a[0] === 'track')).toBe(false);
    expect(service.track('Purchase')).toBe(false);
    service.setConsent(true);
    expect(win.fbq.queue.filter((a: unknown[]) => a[0] === 'init')).toHaveLength(1);
    expect(win.fbq.queue.at(-1)[1]).toBe('PageView');
  });
  it('does not mark a purchase sent while Meta is still loading', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    service.purchase('WAITING-ORDER', 2500);
    expect(localStorage.getItem('biom-meta-purchase-WAITING-ORDER')).toBeNull();
  });
  it('dispatches a pending purchase once when Meta finishes loading', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    service.purchase('DELAYED', 3000);
    service.purchase('DELAYED', 3000);
    expect(win.fbq.queue.some((a: unknown[]) => a[1] === 'Purchase')).toBe(false);
    expect(sessionStorage.getItem('biom-meta-pending-purchases-v1')).toContain('DELAYED');
    win.fbq.callMethod = vi.fn();
    document.getElementById('biom-meta-pixel')!.dispatchEvent(new Event('load'));
    service.purchase('DELAYED', 3000);
    expect(win.fbq.callMethod.mock.calls.filter((a: unknown[]) => a[1] === 'Purchase')).toHaveLength(1);
    expect(localStorage.getItem('biom-meta-purchase-DELAYED')).toBe('dispatched');
    expect(sessionStorage.getItem('biom-meta-pending-purchases-v1')).toBeNull();
  });
  it('restores a consented pending purchase after a page reload', () => {
    localStorage.setItem('biom-marketing-consent-v1', 'granted');
    sessionStorage.setItem('biom-meta-pending-purchases-v1', JSON.stringify([['RELOAD', {value: 2000, createdAt: Date.now()}]]));
    TestBed.inject(MetaPixelService);
    win.fbq.callMethod = vi.fn();
    document.getElementById('biom-meta-pixel')!.dispatchEvent(new Event('load'));
    expect(win.fbq.callMethod).toHaveBeenCalledWith('track', 'Purchase', {currency: 'HUF', value: 2000}, {eventID: 'purchase-RELOAD'});
  });
  it('discards expired purchases and clears pending purchases on withdrawal', () => {
    localStorage.setItem('biom-marketing-consent-v1', 'granted');
    sessionStorage.setItem('biom-meta-pending-purchases-v1', JSON.stringify([['EXPIRED', {value: 2000, createdAt: Date.now() - 31 * 60_000}]]));
    const service = TestBed.inject(MetaPixelService);
    service.purchase('WITHDRAWN', 1000);
    service.setConsent(false);
    expect(sessionStorage.getItem('biom-meta-pending-purchases-v1')).toBeNull();
    win.fbq.callMethod = vi.fn();
    document.getElementById('biom-meta-pixel')!.dispatchEvent(new Event('load'));
    expect(win.fbq.callMethod).not.toHaveBeenCalled();
  });
  it('never retains or sends a purchase without prior marketing consent', () => {
    const service = TestBed.inject(MetaPixelService);
    service.purchase('NO-CONSENT', 1000);
    expect(sessionStorage.getItem('biom-meta-pending-purchases-v1')).toBeNull();
    service.setConsent(true);
    win.fbq.callMethod = vi.fn();
    document.getElementById('biom-meta-pixel')!.dispatchEvent(new Event('load'));
    expect(win.fbq.callMethod).not.toHaveBeenCalled();
  });
  it('keeps failed runtime dispatch pending instead of breaking the order', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    win.fbq.callMethod = vi.fn(() => { throw new Error('Meta unavailable'); });
    expect(() => service.purchase('RETRY', 500)).not.toThrow();
    expect(localStorage.getItem('biom-meta-purchase-RETRY')).toBeNull();
    win.fbq.callMethod = vi.fn();
    service.track('PageView');
    expect(win.fbq.callMethod).toHaveBeenCalledWith('track', 'Purchase', {currency: 'HUF', value: 500}, {eventID: 'purchase-RETRY'});
  });
  it('deduplicates purchases and only completes explicitly confirmed card orders', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    win.fbq.callMethod = vi.fn();
    service.rememberCardOrder('ORDER-1', 1234);
    expect(win.fbq.queue.filter((a: unknown[]) => a[1] === 'Purchase')).toHaveLength(0);
    service.completeCardOrder();
    service.completeCardOrder();
    service.purchase('ORDER-1', 1234);
    expect(win.fbq.callMethod.mock.calls.filter((a: unknown[]) => a[1] === 'Purchase')).toEqual([
      ['track', 'Purchase', {currency: 'HUF', value: 1234}, {eventID: 'purchase-ORDER-1'}],
    ]);
  });
  it('sends item quantities and HUF totals without customer data', () => {
    const service = TestBed.inject(MetaPixelService);
    service.setConsent(true);
    service.trackCart('AddToCart', [{variantId: 7, productId: 1, productName: 'Liszt', weightKg: '1', quantity: 2, price: 990}]);
    expect(win.fbq.queue.at(-1)[2]).toEqual({currency: 'HUF', value: 1980, content_type: 'product', content_ids: ['7'], contents: [{id: '7', quantity: 2, item_price: 990}], num_items: 2});
  });
});
