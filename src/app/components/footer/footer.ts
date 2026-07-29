import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { NewsletterService } from '../../services/newsletter';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  private readonly fb = inject(FormBuilder);
  private readonly newsletterService = inject(NewsletterService);

  isNewsletterLoading = signal(false);
  newsletterSuccess = signal('');
  newsletterError = signal('');

  newsletterForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    consentAccepted: [false, Validators.requiredTrue],
  });

  subscribeToNewsletter(): void {
    if (this.newsletterForm.invalid) {
      this.newsletterForm.markAllAsTouched();
      return;
    }

    this.isNewsletterLoading.set(true);
    this.newsletterSuccess.set('');
    this.newsletterError.set('');

    this.newsletterService
      .subscribe({
        email: this.newsletterForm.controls.email.value,
        consentAccepted: true,
        source: 'footer',
      })
      .subscribe({
        next: () => {
          this.newsletterSuccess.set('Köszönjük, feliratkoztál a hírlevelünkre.');
          this.newsletterForm.reset();
          this.isNewsletterLoading.set(false);
        },
        error: () => {
          this.newsletterError.set('A feliratkozás most nem sikerült. Próbáld újra később.');
          this.isNewsletterLoading.set(false);
        },
      });
  }
}
