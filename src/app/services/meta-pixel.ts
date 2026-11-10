import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CartItem } from '../models/cart-item';

type Pixel = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Pixel;
  loaded: boolean;
  version: string;
};
type PixelWindow = Window & { fbq?: Pixel; _fbq?: Pixel };

@Injectable({ providedIn: 'root' })
export class MetaPixelService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly router = inject(Router);
  private readonly key = 'biom-marketing-consent-v1';
  private initialized = false;
  private readonly pendingKey = 'biom-meta-pending-purchases-v1';
  private readonly pending = new Map<string, { value: number; createdAt: number }>();
  private readonly dispatched = new Set<string>();
  private flushing = false;
  readonly consent = signal<'granted' | 'denied' | null>(this.readConsent());
  readonly settingsOpen = signal(this.consent() === null);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationEnd) this.track('PageView');
    });
    if (this.consent() === 'granted') {
      this.restorePurchases();
      this.initialize();
      this.flushPurchases();
    } else {
      this.clearPurchases();
    }
  }

  setConsent(granted: boolean): void {
    const previouslyGranted = this.consent() === 'granted';
    this.consent.set(granted ? 'granted' : 'denied');
    this.settingsOpen.set(false);
    try { localStorage.setItem(this.key, this.consent()!); } catch { /* Storage may be disabled. */ }
    if (granted) {
      this.initialize();
      this.pixel?.('consent', 'grant');
      if (!previouslyGranted && this.router.navigated) this.track('PageView');
    } else {
      // Discard events waiting for a still-loading script when consent is withdrawn.
      if (this.pixel && !this.pixel.callMethod) this.pixel.queue = this.pixel.queue.filter(args => args[0] !== 'track');
      this.pixel?.('consent', 'revoke');
      this.clearPurchases();
      this.removeCookies();
      try { sessionStorage.removeItem('biom-meta-pending-order'); } catch { /* Optional storage. */ }
    }
  }

  track(event: string, data: Record<string, unknown> = {}, eventId?: string): boolean {
    if (!this.browser || this.consent() !== 'granted') return false;
    this.initialize();
    try {
      this.pixel?.('track', event, data, ...(eventId ? [{ eventID: eventId }] : []));
      this.flushPurchases();
      return Boolean(this.pixel);
    } catch { return false; }
  }

  trackCart(event: 'AddToCart' | 'InitiateCheckout', items: CartItem[]): void {
    if (!items.length) return;
    this.track(event, {
      currency: 'HUF', value: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      content_type: 'product', content_ids: items.map(item => String(item.variantId)),
      contents: items.map(item => ({ id: String(item.variantId), quantity: item.quantity, item_price: item.price })),
      num_items: items.reduce((sum, item) => sum + item.quantity, 0),
    });
  }

  purchase(orderNumber: string, value: number): void {
    if (!this.browser || this.consent() !== 'granted' || !orderNumber || !Number.isFinite(value) || value < 0) return;
    if (this.wasDispatched(orderNumber)) return;
    if (!this.pending.has(orderNumber)) {
      this.pending.set(orderNumber, { value, createdAt: Date.now() });
      this.savePurchases();
    }
    this.initialize();
    this.flushPurchases();
  }

  private wasDispatched(orderNumber: string): boolean {
    if (this.dispatched.has(orderNumber)) return true;
    try { return Boolean(localStorage.getItem(`biom-meta-purchase-${orderNumber}`)); }
    catch { return false; }
  }

  private flushPurchases(): void {
    if (this.flushing || this.consent() !== 'granted' || !this.pixel?.callMethod) return;
    this.flushing = true;
    try {
      for (const [orderNumber, order] of this.pending) {
        if (Date.now() - order.createdAt > 30 * 60_000 || this.wasDispatched(orderNumber)) {
          this.pending.delete(orderNumber);
          continue;
        }
        try {
          this.pixel('track', 'Purchase', { currency: 'HUF', value: order.value }, { eventID: `purchase-${orderNumber}` });
        } catch { continue; }
        // Runtime dispatch is not an acknowledgement of receipt from Meta.
        this.dispatched.add(orderNumber);
        try { localStorage.setItem(`biom-meta-purchase-${orderNumber}`, 'dispatched'); } catch { /* Optional storage. */ }
        this.pending.delete(orderNumber);
      }
      this.savePurchases();
    } finally { this.flushing = false; }
  }

  private savePurchases(): void {
    try {
      if (this.pending.size) sessionStorage.setItem(this.pendingKey, JSON.stringify([...this.pending]));
      else sessionStorage.removeItem(this.pendingKey);
    } catch { /* In-memory retry still works when storage is unavailable. */ }
  }

  private restorePurchases(): void {
    try {
      const orders: unknown = JSON.parse(sessionStorage.getItem(this.pendingKey) ?? '[]');
      if (!Array.isArray(orders)) return;
      for (const entry of orders) {
        if (!Array.isArray(entry) || entry.length !== 2) continue;
        const [id, order] = entry;
        if (typeof id === 'string' && order && Number.isFinite(order.value) && order.value >= 0 &&
            Number.isFinite(order.createdAt) && order.createdAt <= Date.now() && Date.now() - order.createdAt <= 30 * 60_000) {
          this.pending.set(id, { value: order.value, createdAt: order.createdAt });
        }
      }
    } catch { /* Invalid pending data must never affect checkout. */ }
  }

  private clearPurchases(): void {
    this.pending.clear();
    if (this.browser) {
      try { sessionStorage.removeItem(this.pendingKey); } catch { /* Optional storage. */ }
    }
  }

  rememberCardOrder(orderNumber: string, value: number): void {
    if (this.consent() !== 'granted') return;
    try { sessionStorage.setItem('biom-meta-pending-order', JSON.stringify({ orderNumber, value })); } catch { /* Optional storage. */ }
  }

  completeCardOrder(): void {
    try {
      const raw = sessionStorage.getItem('biom-meta-pending-order');
      if (!raw) return;
      const order = JSON.parse(raw);
      if (typeof order.orderNumber === 'string' && Number.isFinite(order.value)) this.purchase(order.orderNumber, order.value);
      sessionStorage.removeItem('biom-meta-pending-order');
    } catch { /* Invalid or unavailable storage must never interrupt checkout. */ }
  }

  private get pixel(): Pixel | undefined {
    return (this.document.defaultView as PixelWindow | null)?.fbq;
  }

  private initialize(): void {
    if (!this.browser || this.initialized || this.consent() !== 'granted') return;
    const win = this.document.defaultView as PixelWindow | null;
    if (!win) return;
    if (!win.fbq) {
      const pixel = function (...args: unknown[]) {
        if (pixel.callMethod) pixel.callMethod(...args);
        else pixel.queue.push(args);
      } as Pixel;
      pixel.queue = []; pixel.push = pixel; pixel.loaded = true; pixel.version = '2.0';
      win.fbq = pixel;
      if (!win._fbq) win._fbq = pixel;
      const script = this.document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      script.id = 'biom-meta-pixel';
      script.addEventListener('load', () => this.flushPurchases());
      this.document.head.appendChild(script);
    }
    this.initialized = true;
    // Use explicit webshop events; do not infer events from form fields or buttons.
    win.fbq('set', 'autoConfig', false, '1799146397903551');
    win.fbq('init', '1799146397903551');
  }

  private readConsent(): 'granted' | 'denied' | null {
    if (!this.browser) return null;
    try {
      const value = localStorage.getItem(this.key);
      return value === 'granted' || value === 'denied' ? value : null;
    } catch { return null; }
  }

  private removeCookies(): void {
    const host = this.document.location.hostname;
    for (const name of ['_fbp', '_fbc']) {
      this.document.cookie = `${name}=; Max-Age=0; Path=/`;
      const parts = host.split('.');
      for (let i = 0; i < parts.length - 1; i++) {
        this.document.cookie = `${name}=; Max-Age=0; Path=/; Domain=.${parts.slice(i).join('.')}`;
      }
    }
  }
}
