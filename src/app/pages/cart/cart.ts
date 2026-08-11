import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CartService } from '../../services/cart';
import { CartItem } from '../../models/cart-item';
import { SeoService } from '../../services/seo';
import { AuthService } from '../../services/auth';
import { netFromGross, vatFromGross } from '../../utils/vat';

@Component({
  selector: 'app-cart',
  imports: [RouterLink],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class CartComponent {
  readonly cartService = inject(CartService);
  readonly auth = inject(AuthService);
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update('Kosár – BIOM', 'A kosárba helyezett termékek áttekintése.', {
      path: '/kosar',
      noIndex: true,
    });

    this.cartService.refreshPrices().subscribe({
      error: (error) => {
        console.error('A kosár árainak frissítése nem sikerült:', error);
      },
    });
  }

  total = computed(() =>
    this.cartService.items().reduce((sum, item) => sum + item.price * item.quantity, 0),
  );

  netFromGross = netFromGross;
  vatFromGross = vatFromGross;

  packageLabel(item: CartItem): string {
    if ((item.unit ?? 'kg') === 'db' && !this.isFlourItem(item)) {
      return 'Egy méret';
    }

    return `${item.weightKg} kg`;
  }

  private isFlourItem(item: CartItem): boolean {
    return item.productName.toLocaleLowerCase('hu-HU').includes('liszt');
  }

  removeItem(variantId: number): void {
    this.cartService.removeItem(variantId);
  }

  updateQuantity(variantId: number, quantity: number): void {
    this.cartService.updateQuantity(variantId, quantity);
  }
}
