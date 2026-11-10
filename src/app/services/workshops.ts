import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Workshop } from '../pages/workshops/workshops.data';

export interface WorkshopRegistrationPayload {
  giftCardCode?: string;
  expectedDueHuf?: number;
  name: string;
  email: string;
  phoneNumber: string;
  billingZipCode: string;
  billingCity: string;
  billingAddress: string;
  paymentMethod: 'bank-transfer' | 'card';
  simplePayConsent: boolean;
  consent: boolean;
  requestToken: string;
}
export interface WorkshopRegistrationResult {
  success: boolean;
  reference: string;
  paymentStatus: string;
  paymentMethod?: string;
  amountHuf?: number;
  giftCardAmountHuf?: number;
  paymentUrl?: string;
  canRetry?: boolean;
  workshop?: { title: string; startsAt: string; location: string; priceHuf: number };
}
@Injectable({ providedIn: 'root' })
export class WorkshopsService {
  private readonly http = inject(HttpClient);
  private readonly url = 'https://api.biomliszt.hu/workshops';
  list() { return this.http.get<Workshop[]>(this.url); }
  config() { return this.http.get<{ enabled: boolean; sandbox: boolean }>(`${this.url}/payments/config`); }
  register(id: number, payload: WorkshopRegistrationPayload) {
    return this.http.post<WorkshopRegistrationResult>(`${this.url}/${id}/registrations`, payload);
  }
  startPayment(reference: string, token: string) {
    return this.http.post<WorkshopRegistrationResult>(`${this.url}/payments/${encodeURIComponent(reference)}/start`,
      { returnBaseUrl: window.location.origin }, { headers: { 'X-Workshop-Token': token } });
  }
  status(reference: string, token: string) {
    return this.http.get<WorkshopRegistrationResult>(`${this.url}/payments/${encodeURIComponent(reference)}/status`,
      { headers: { 'X-Workshop-Token': token } });
  }
}
