import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface GiveawayEntryRequest {
  firstName: string;
  email: string;
  rulesAccepted: true;
  newsletterConsent: true;
}

@Injectable({ providedIn: 'root' })
export class GiveawayService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://api.biomliszt.hu/giveaways/kenyerlelke/entries';

  enter(payload: GiveawayEntryRequest): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(this.apiUrl, payload);
  }
}
