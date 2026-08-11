import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { Observable } from 'rxjs';

import { CartItem } from '../models/cart-item';
import { AuthService } from './auth';

interface CreateOrderRequest {
  orderNumber: string;
  customerName: string;
  customerEmail?: string | null;
  items: {
    variantId: number;
    quantity: number;
    unitPrice: number;
  }[];
}

@Injectable({
  providedIn: 'root',
})
export class OrdersService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly apiUrl = 'https://api.biomliszt.hu/orders';

  getMyOrders(): Observable<CustomerOrder[]> {
    return this.http.get<CustomerOrder[]>(`${this.apiUrl}/my`, {
      headers: this.auth.authorizationHeaders(),
    });
  }

  createOrder(
    customerName: string,
    customerEmail: string | null | undefined,
    cartItems: CartItem[],
  ): Observable<unknown> {
    const orderNumber = `WEB-${Date.now()}`;

    const payload: CreateOrderRequest = {
      orderNumber,
      customerName,
      customerEmail,
      items: cartItems.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice: item.price,
      })),
    };

    return this.http.post(this.apiUrl, payload);
  }
}

export interface CustomerOrder {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail?: string | null;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';
  invoiceNumber?: string | null;
  referenceType?: string | null;
  createdAt: string;
  items: CustomerOrderItem[];
}

export interface CustomerOrderItem {
  id: number;
  quantity: number;
  unitPrice?: number | null;
  variant: {
    id: number;
    sku: string;
    weightKg: string | number;
    unit?: 'kg' | 'db';
    imageUrl?: string | null;
    product: {
      id: number;
      name: string;
      category?: 'BREAD_FLOUR' | 'BIO' | 'FLOUR' | 'OTHER' | null;
      description?: string | null;
    };
  };
}
