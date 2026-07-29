import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface ContactMessage {
  name: string;
  email: string;
  phoneNumber: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://api.biomliszt.hu/contact';

  sendMessage(message: ContactMessage): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(this.apiUrl, message);
  }
}
