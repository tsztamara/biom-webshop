import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { Observable } from 'rxjs';

import { CartItem } from '../models/cart-item';

export interface MplPoint {
  provider?: 'mpl';
  id: string;
  name: string;
  type: 'CS' | 'PP' | 'PM';
  typeLabel: string;
  zipCode: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export type PickupPointProvider = 'mpl' | 'gls';

export interface PickupPoint {
  provider: PickupPointProvider;
  id: string;
  name: string;
  type: 'CS' | 'PP' | 'PM' | 'parcel-shop' | 'parcel-locker';
  typeLabel: string;
  zipCode: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export interface MplPointSearchResponse {
  points: MplPoint[];
  total: number;
  sourceUpdatedAt?: string;
}

export interface CheckoutEmailPayload {
  customerName: string;
  customerEmail: string;
  phoneNumber: string;
  taxNumber?: string;
  note?: string;

  shippingMethod: string;
  shippingCarrier?: PickupPointProvider;
  paymentMethod: string;
  couponCode?: string;
  discountAmount?: number;

  billingAddress: {
    zipCode: string;
    city: string;
    address: string;
  };

  shippingAddress?: {
    zipCode: string;
    city: string;
    address: string;
  };

  parcelLocker?: {
    search: string;
    selected: string;
    point?: MplPoint;
  };

  pickupPoint?: PickupPoint;

  items: CartItem[];

  subtotal: number;
  shippingCost: number;
  paymentFee?: number;
  total: number;
  simplePayReturnBaseUrl?: string;
}

export interface CouponValidationResponse {
  kind?: 'FLOUR_GIFT';
  balanceHuf?: number;
  code: string;
  discountPercent: number;
  minimumOrderAmount?: number | null;
  discountAmount: number;
  eligibleSubtotal: number;
  productId: number | null;
  productName: string | null;
  customerEmail?: string | null;
}

export interface SimplePayStartResponse {
  success: boolean;
  orderNumber: string;
  paymentUrl: string;
  transactionId?: number | string;
  sandbox: boolean;
}

export interface SimplePayPublicConfig {
  provider: string;
  enabled: boolean;
  sandbox: boolean;
  displayName: string;
}

@Injectable({
  providedIn: 'root',
})
export class CheckoutService {
  private readonly http = inject(HttpClient);

  private readonly apiBaseUrl = 'https://api.biomliszt.hu';

  private readonly apiUrl = `${this.apiBaseUrl}/checkout/send-order-emails`;

  sendOrderEmails(payload: CheckoutEmailPayload): Observable<{
    success: boolean;
    orderNumber: string;
  }> {
    return this.http.post<{ success: boolean; orderNumber: string }>(this.apiUrl, payload);
  }

  startSimplePayPayment(payload: CheckoutEmailPayload): Observable<SimplePayStartResponse> {
    return this.http.post<SimplePayStartResponse>(`${this.apiBaseUrl}/simplepay/start`, payload);
  }

  getSimplePayConfig(): Observable<SimplePayPublicConfig> {
    return this.http.get<SimplePayPublicConfig>(`${this.apiBaseUrl}/simplepay/config`);
  }

  searchMplPoints(query: string, types: string): Observable<MplPointSearchResponse> {
    return this.http.get<MplPointSearchResponse>(`${this.apiBaseUrl}/shipping/mpl-points`, {
      params: { query, types },
    });
  }

  validateCoupon(
    code: string,
    items: CartItem[],
    email?: string,
  ): Observable<CouponValidationResponse> {
    return this.http.post<CouponValidationResponse>(`${this.apiBaseUrl}/coupons/validate`, {
      code,
      customerEmail: email?.trim() || undefined,
      items: items.map((item) => ({
        variantId: item.variantId,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        price: item.price,
      })),
    });
  }
}
