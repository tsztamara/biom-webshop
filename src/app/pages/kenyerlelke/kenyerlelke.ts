import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { GiveawayService } from '../../services/giveaway';
import { SeoService } from '../../services/seo';
import { smoothScrollToElement } from '../../utils/smooth-scroll';

@Component({
  selector: 'app-kenyerlelke',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './kenyerlelke.html',
  styleUrl: './kenyerlelke.scss',
})
export class KenyerlelkeComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly giveaway = inject(GiveawayService);
  private readonly seo = inject(SeoService);

  readonly isSubmitting = signal(false);
  readonly success = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    rulesAccepted: [false, Validators.requiredTrue],
    newsletterConsent: [false, Validators.requiredTrue],
  });

  ngOnInit(): void {
    this.seo.update(
      'A nyeremény, amiből kenyér lesz – Biom Malom',
      'Nyerj több mint 10 kg Biom lisztet és további Biom meglepetéseket!',
      {
        path: '/kenyerlelke',
        image: '/kenyerlelke-og.png',
        imageAlt: 'A nyeremény, amiből kenyér lesz – Biom Malom lisztcsomag',
      },
    );
  }

  scrollToForm(): void {
    smoothScrollToElement('jelentkezes', 1500);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    this.giveaway
      .enter({ ...value, rulesAccepted: true, newsletterConsent: true })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.success.set(true);
          this.form.reset();
        },
        error: (response) => {
          this.error.set(
            response?.status === 409
              ? 'Ezzel az e-mail-címmel már regisztráltál a játékra.'
              : 'A jelentkezést most nem sikerült elküldeni. Kérjük, próbáld újra később.',
          );
        },
      });
  }
}
