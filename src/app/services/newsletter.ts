import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface NewsletterSubscribeRequest {
  email: string;
  consentAccepted: true;
  source?: string;
}

@Injectable({ providedIn: 'root' })
export class NewsletterService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://api.biomliszt.hu/newsletter/subscribe';

  subscribe(payload: NewsletterSubscribeRequest): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(this.apiUrl, payload);
  }
}
