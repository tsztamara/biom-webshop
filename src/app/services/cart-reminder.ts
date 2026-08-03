import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CartItem } from '../models/cart-item';
import { AuthService } from './auth';

@Injectable({
  providedIn: 'root',
})
export class CartReminderService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = 'https://api.biomliszt.hu/cart-reminders';

  async syncCart(items: CartItem[]): Promise<void> {
    await this.auth.whenReady();

    if (!this.auth.isLoggedIn()) {
      return;
    }

    if (items.length === 0) {
      await firstValueFrom(
        this.http.delete<{ success: boolean }>(this.apiUrl, {
          headers: this.auth.authorizationHeaders(),
        }),
      );
      return;
    }

    await firstValueFrom(
      this.http.post<{ success: boolean }>(
        this.apiUrl,
        {
          items: items.map((item) => ({
            variantId: item.variantId,
            productId: item.productId,
            productName: item.productName,
            weightKg: item.weightKg,
            unit: item.unit ?? 'kg',
            quantity: item.quantity,
            price: item.price,
            imageUrl: item.imageUrl ?? null,
          })),
        },
        {
          headers: this.auth.authorizationHeaders(),
        },
      ),
    );
  }
}
