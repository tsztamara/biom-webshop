import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { WorkshopRegistrationPayload } from './workshops';
export interface GiftProduct { imageUrl?: string | null; id: number; title: string; amountHuf: number; validityMonths: number; }
export interface GiftDelivery { deliveryMethod?: 'email' | 'post'; shippingName?: string; shippingCountry?: string; shippingZipCode?: string; shippingCity?: string; shippingAddress?: string; }
export interface GiftStatus { deliveryMethod?: 'email' | 'post'; shippedAt?: string | null; reference: string; success: boolean; paymentStatus: string; amountHuf: number; balanceHuf: number; paymentUrl?: string; canRetry: boolean; expiresAt: string | null; emailSent: boolean; }
export interface GiftPreview { balanceHuf: number; appliedHuf: number; dueHuf: number; expiresAt: string; }
@Injectable({ providedIn: 'root' })
export class GiftCardsService {
  private readonly http = inject(HttpClient);
  private readonly url = 'https://api.biomliszt.hu/workshop-gift-cards';
  products() { return this.http.get<GiftProduct[]>(`${this.url}/products`); }
  preview(giftCardCode: string, workshopId: number) { return this.http.post<GiftPreview>(`${this.url}/preview`, { giftCardCode, workshopId }); }
  purchase(payload: WorkshopRegistrationPayload & GiftDelivery & { productId?: number; kind?: 'WORKSHOP' | 'FLOUR'; amountHuf?: number; recipientName: string; recipientEmail?: string; message: string }) { return this.http.post<GiftStatus>(`${this.url}/purchase`, payload); }
  status(reference: string, token: string) { return this.http.get<GiftStatus>(`${this.url}/payments/${encodeURIComponent(reference)}/status`, { headers: { 'X-Workshop-Token': token } }); }
  start(reference: string, token: string) { return this.http.post<GiftStatus>(`${this.url}/payments/${encodeURIComponent(reference)}/start`, { returnBaseUrl: window.location.origin }, { headers: { 'X-Workshop-Token': token } }); }
}
