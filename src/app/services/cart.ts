import { MetaPixelService } from './meta-pixel';
import { Injectable, inject, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';

import { CartItem } from '../models/cart-item';
import { CartReminderService } from './cart-reminder';
import { ProductsService } from './products';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private readonly pixel = inject(MetaPixelService);
  private readonly cartReminder = inject(CartReminderService);
  private readonly productsService = inject(ProductsService);
  private readonly storageKey = 'biom-cart';
  private notificationTimer?: ReturnType<typeof setTimeout>;

  items = signal<CartItem[]>(this.loadFromStorage());
  notification = signal('');

  constructor() {
    this.syncReminderState();
  }

  addItem(item: CartItem): void {
    this.items.update((items) => this.mergeItem(items, item));

    this.saveToStorage();
    this.syncReminderState();
    this.pixel.trackCart('AddToCart', [item]);
    this.showNotification(`${item.productName} a kosárba került.`);
  }

  addItems(itemsToAdd: CartItem[], notificationMessage = 'A termékek a kosárba kerültek.'): void {
    if (itemsToAdd.length === 0) return;

    this.items.update((items) =>
      itemsToAdd.reduce((currentItems, item) => this.mergeItem(currentItems, item), items),
    );

    this.saveToStorage();
    this.syncReminderState();
    this.pixel.trackCart('AddToCart', itemsToAdd);
    this.showNotification(notificationMessage);
  }

  refreshPrices(): Observable<CartItem[]> {
    return this.productsService.getProducts().pipe(
      map((products) => {
        const variants = new Map(
          products.flatMap((product) =>
            product.variants.map((variant) => [
              variant.id,
              {
                product,
                variant,
              },
            ]),
          ),
        );

        const updatedItems: CartItem[] = [];

        for (const item of this.items()) {
          const currentVariant = variants.get(item.variantId);

          if (
            !currentVariant ||
            currentVariant.product.isTemporarilyOutOfStock ||
            currentVariant.variant.isDisabled
          ) {
            continue;
          }

          const imageUrl =
            currentVariant.product.images?.[0]?.url ??
            currentVariant.variant.imageUrl ??
            item.imageUrl ??
            null;

          updatedItems.push({
            ...item,
            productId: currentVariant.product.id,
            productName: currentVariant.product.name,
            weightKg: currentVariant.variant.weightKg,
            unit: this.isOtherProduct(currentVariant.product) ? 'db' : 'kg',
            price: currentVariant.variant.price,
            imageUrl,
          });
        }

        return updatedItems;
      }),
      tap((updatedItems) => {
        const previousItems = this.items();

        if (JSON.stringify(previousItems) === JSON.stringify(updatedItems)) {
          return;
        }

        this.items.set(updatedItems);
        this.saveToStorage();
        this.syncReminderState();
      }),
    );
  }

  private mergeItem(items: CartItem[], item: CartItem): CartItem[] {
    const existingItem = items.find((cartItem) => cartItem.variantId === item.variantId);

    if (existingItem) {
      return items.map((cartItem) =>
        cartItem.variantId === item.variantId
          ? {
              ...cartItem,
              quantity: cartItem.quantity + item.quantity,
            }
          : cartItem,
      );
    }

    return [...items, item];
  }

  private isOtherProduct(product: { category?: string | null; name: string }): boolean {
    return product.category === 'OTHER' && !product.name.toLocaleLowerCase('hu-HU').includes('liszt');
  }

  removeItem(variantId: number): void {
    this.items.update((items) => items.filter((item) => item.variantId !== variantId));

    this.saveToStorage();
    this.syncReminderState();
  }

  clearCart(): void {
    this.items.set([]);
    this.saveToStorage();
    this.syncReminderState();
  }

  private saveToStorage(): void {
    localStorage.setItem(this.storageKey, JSON.stringify(this.items()));
  }

  private loadFromStorage(): CartItem[] {
    const savedCart = localStorage.getItem(this.storageKey);

    if (!savedCart) {
      return [];
    }

    return JSON.parse(savedCart) as CartItem[];
  }
  updateQuantity(variantId: number, quantity: number): void {
    if (quantity < 1) {
      this.removeItem(variantId);
      return;
    }

    this.items.update((items) =>
      items.map((item) =>
        item.variantId === variantId
          ? {
              ...item,
              quantity,
            }
          : item,
      ),
    );

    this.saveToStorage();
    this.syncReminderState();
  }

  syncReminderState(): void {
    void this.cartReminder.syncCart(this.items()).catch((error) => {
      console.error('Cart reminder sync failed', error);
    });
  }

  dismissNotification(): void {
    this.notification.set('');
  }

  private showNotification(message: string): void {
    clearTimeout(this.notificationTimer);
    this.notification.set(message);
    this.notificationTimer = setTimeout(() => this.notification.set(''), 4500);
  }
}
