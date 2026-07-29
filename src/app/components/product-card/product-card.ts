import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Product } from '../../models/product';
import { CartService } from '../../services/cart';
import { AuthService } from '../../services/auth';
import { FavoritesService } from '../../services/favorites';
import { QuantitySelectorComponent } from '../quantity-selector/quantity-selector';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, QuantitySelectorComponent],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCardComponent {
  private readonly cartService = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly favorites = inject(FavoritesService);
  product = input.required<Product>();
  quantity = 1;

  get firstVariant() {
    return this.product().variants?.find((variant) => !variant.isDisabled);
  }

  get primaryImageUrl(): string | null {
    return this.product().images?.[0]?.url ?? this.firstVariant?.imageUrl ?? null;
  }

  get pricePerKg(): number {
    const variant = this.firstVariant;

    if (!variant || !variant.weightKg || !variant.price) {
      return 0;
    }

    return variant.pricePerKg ?? Math.round(variant.price / Number(variant.weightKg));
  }

  get isTemporarilyOutOfStock(): boolean {
    return Boolean(this.product().isTemporarilyOutOfStock);
  }

  addToCart(): void {
    const product = this.product();
    const variant = this.firstVariant;
    if (this.isTemporarilyOutOfStock || !variant || variant.price <= 0) return;

    this.cartService.addItem({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      weightKg: variant.weightKg,
      quantity: this.quantity,
      price: variant.price,
      imageUrl: this.primaryImageUrl,
    });
  }

  async toggleFavorite(): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      await this.router.navigate(['/fiokom'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    await this.favorites.toggle(this.product());
  }
}
