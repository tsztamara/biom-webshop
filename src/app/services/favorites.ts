import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Product } from '../models/product';
import { AuthService } from './auth';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = 'https://api.biomliszt.hu/favorites';
  private readonly favoriteProducts = signal<Product[]>([]);

  readonly products = this.favoriteProducts.asReadonly();
  readonly ids = computed(() => new Set(this.favoriteProducts().map((product) => product.id)));

  constructor() {
    effect(() => {
      if (this.auth.isLoggedIn()) void this.reload();
      else this.favoriteProducts.set([]);
    });
  }

  isFavorite(productId: number): boolean {
    return this.ids().has(productId);
  }

  async reload(): Promise<void> {
    await this.auth.whenReady();
    if (!this.auth.isLoggedIn()) return;
    const products = await firstValueFrom(
      this.http.get<Product[]>(this.apiUrl, { headers: this.auth.authorizationHeaders() }),
    );
    this.favoriteProducts.set(products);
  }

  async toggle(product: Product): Promise<void> {
    const isFavorite = this.isFavorite(product.id);
    const request = isFavorite
      ? this.http.delete(`${this.apiUrl}/${product.id}`, {
          headers: this.auth.authorizationHeaders(),
        })
      : this.http.post(
          `${this.apiUrl}/${product.id}`,
          {},
          { headers: this.auth.authorizationHeaders() },
        );

    await firstValueFrom(request);
    this.favoriteProducts.update((products) =>
      isFavorite ? products.filter((item) => item.id !== product.id) : [product, ...products],
    );
  }
}
