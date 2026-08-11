import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth';
import { CartService } from '../../services/cart';
import { CustomerOrder, OrdersService } from '../../services/orders';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-order-history',
  imports: [DatePipe, RouterLink],
  templateUrl: './order-history.html',
  styleUrl: './order-history.scss',
})
export class OrderHistoryComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly cartService = inject(CartService);
  private readonly ordersService = inject(OrdersService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);

  orders = signal<CustomerOrder[]>([]);
  isLoading = signal(true);
  errorMessage = signal('');
  readonly returnUrl = this.router.url;

  async ngOnInit(): Promise<void> {
    this.seo.update(
      'Korábbi vásárlásaim – BIOM',
      'A leadott rendeléseid és azok állapota itt tekinthető át.',
      { path: '/rendeleseim', noIndex: true },
    );

    await this.auth.whenReady();

    if (!this.auth.isLoggedIn()) {
      this.isLoading.set(false);
      return;
    }

    this.loadOrders();
  }

  loadOrders(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.ordersService.getMyOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('A korábbi vásárlásokat most nem sikerült betölteni.');
        this.isLoading.set(false);
      },
    });
  }

  orderTotal(order: CustomerOrder): number {
    return order.items.reduce(
      (sum, item) => sum + this.itemTotal(item),
      0,
    );
  }

  itemTotal(item: CustomerOrder['items'][number]): number {
    return Number(item.unitPrice ?? 0) * item.quantity;
  }

  packageLabel(item: CustomerOrder['items'][number]): string {
    if (this.isOtherProduct(item.variant.product)) {
      return 'Egy méret';
    }

    return `${item.variant.weightKg} kg`;
  }

  reorder(order: CustomerOrder): void {
    const cartItems = order.items
      .filter((item) => Number(item.unitPrice ?? 0) > 0)
      .map((item) => ({
        variantId: item.variant.id,
        productId: item.variant.product.id,
        productName: item.variant.product.name,
        weightKg: String(item.variant.weightKg),
        unit: this.isOtherProduct(item.variant.product) ? ('db' as const) : ('kg' as const),
        quantity: item.quantity,
        price: Number(item.unitPrice ?? 0),
        imageUrl: item.variant.imageUrl,
      }));

    this.cartService.addItems(cartItems, 'A korábbi rendelés termékei a kosárba kerültek.');
  }

  statusLabel(status: CustomerOrder['status']): string {
    switch (status) {
      case 'PENDING':
      case 'PROCESSING':
        return 'Feldolgozás alatt';
      case 'SENT':
        return 'Elküldve';
      case 'DELIVERED':
      case 'COMPLETED':
        return 'Kézbesítve';
      case 'CANCELLED':
        return 'Törölve';
      default:
        return status;
    }
  }

  private isOtherProduct(product: CustomerOrder['items'][number]['variant']['product']): boolean {
    return product.category === 'OTHER' && !product.name.toLocaleLowerCase('hu-HU').includes('liszt');
  }
}
