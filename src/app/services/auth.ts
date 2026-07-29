import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CustomerProfile } from '../models/customer-profile';

const TOKEN_KEY = 'biomCustomerAuthToken';
const LEGACY_TOKEN_KEY = 'biomAuthToken';
const LEGACY_CUSTOMERS_KEY = 'biomCustomers';
const LEGACY_SESSION_KEY = 'biomCustomerSession';

interface AuthResponse {
  token: string;
  customer: CustomerProfile;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://api.biomliszt.hu/auth';
  private readonly currentCustomerState = signal<CustomerProfile | null>(null);
  private readonly initialization: Promise<void>;

  readonly currentCustomer = this.currentCustomerState.asReadonly();
  readonly isLoggedIn = computed(() => this.currentCustomerState() !== null);

  constructor() {
    this.removeLegacyBrowserData();
    this.initialization = this.restoreSession();
  }

  whenReady(): Promise<void> {
    return this.initialization;
  }

  authorizationHeaders(): HttpHeaders {
    return this.authHeaders();
  }

  async register(data: CustomerProfile & { password: string }): Promise<void> {
    const response = await this.request<AuthResponse>('post', `${this.apiUrl}/register`, {
      name: data.name,
      email: data.email,
      phoneNumber: data.phoneNumber,
      billingZipCode: data.billingAddress.zipCode,
      billingCity: data.billingAddress.city,
      billingAddress: data.billingAddress.address,
      shippingZipCode: data.shippingAddress?.zipCode,
      shippingCity: data.shippingAddress?.city,
      shippingAddress: data.shippingAddress?.address,
      password: data.password,
    });
    this.startSession(response);
  }

  async login(email: string, password: string): Promise<void> {
    const response = await this.request<AuthResponse>('post', `${this.apiUrl}/login`, {
      email,
      password,
    });
    this.startSession(response);
  }

  async forgotPassword(email: string): Promise<void> {
    await this.request<{ success: boolean }>('post', `${this.apiUrl}/forgot-password`, { email });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    await this.request<{ success: boolean }>('post', `${this.apiUrl}/reset-password`, {
      token,
      password,
    });
  }

  async updateProfile(profile: CustomerProfile): Promise<void> {
    const customer = await this.request<CustomerProfile>('patch', `${this.apiUrl}/profile`, {
      name: profile.name,
      email: profile.email,
      phoneNumber: profile.phoneNumber,
      billingZipCode: profile.billingAddress.zipCode,
      billingCity: profile.billingAddress.city,
      billingAddress: profile.billingAddress.address,
      shippingZipCode: profile.shippingAddress?.zipCode,
      shippingCity: profile.shippingAddress?.city,
      shippingAddress: profile.shippingAddress?.address,
    });
    this.currentCustomerState.set(customer);
  }

  async logout(): Promise<void> {
    try {
      await this.request<{ success: boolean }>('post', `${this.apiUrl}/logout`, {});
    } finally {
      this.clearSession();
    }
  }

  async deleteProfile(): Promise<void> {
    try {
      await this.request<{ success: boolean }>('delete', `${this.apiUrl}/profile`);
    } finally {
      this.clearSession();
    }
  }

  private async restoreSession(): Promise<void> {
    if (typeof localStorage === 'undefined' || !localStorage.getItem(TOKEN_KEY)) return;

    try {
      const customer = await this.request<CustomerProfile>('get', `${this.apiUrl}/me`);
      this.currentCustomerState.set(customer);
    } catch {
      this.clearSession();
    }
  }

  private startSession(response: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    this.currentCustomerState.set(response.customer);
  }

  private clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    this.currentCustomerState.set(null);
  }

  private authHeaders(): HttpHeaders {
    const token = typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private async request<T>(
    method: 'get' | 'post' | 'patch' | 'delete',
    url: string,
    body?: unknown,
  ): Promise<T> {
    try {
      if (method === 'get') {
        return await firstValueFrom(this.http.get<T>(url, { headers: this.authHeaders() }));
      }

      if (method === 'patch') {
        return await firstValueFrom(this.http.patch<T>(url, body, { headers: this.authHeaders() }));
      }

      if (method === 'delete') {
        return await firstValueFrom(this.http.delete<T>(url, { headers: this.authHeaders() }));
      }

      return await firstValueFrom(this.http.post<T>(url, body, { headers: this.authHeaders() }));
    } catch (error) {
      if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
        throw new Error(error.error.message);
      }
      throw new Error('A szerver jelenleg nem érhető el. Próbáld újra később.');
    }
  }

  private removeLegacyBrowserData(): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_CUSTOMERS_KEY);
    localStorage.removeItem(LEGACY_SESSION_KEY);
  }
}
