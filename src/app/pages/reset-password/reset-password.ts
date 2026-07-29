import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.scss',
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly seo = inject(SeoService);

  isSubmitting = signal(false);
  errorMessage = signal('');
  successMessage = signal('');
  token = '';

  resetForm = this.fb.nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    passwordConfirm: ['', Validators.required],
  });

  ngOnInit(): void {
    this.seo.update('Jelszó visszaállítása – BIOM', 'Adj meg új jelszót a BIOM fiókodhoz.', {
      path: '/jelszo-visszaallitas',
      noIndex: true,
    });
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';

    if (!this.token) {
      this.errorMessage.set('Hiányzik vagy érvénytelen a jelszó-visszaállító link.');
    }
  }

  async submit(): Promise<void> {
    if (!this.token) return;

    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    const value = this.resetForm.getRawValue();
    if (value.password !== value.passwordConfirm) {
      this.errorMessage.set('A két jelszó nem egyezik.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      await this.auth.resetPassword(this.token, value.password);
      this.successMessage.set('A jelszavadat sikeresen módosítottuk. Most már beléphetsz.');
      setTimeout(() => void this.router.navigate(['/fiokom']), 1800);
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error ? error.message : 'A jelszó módosítása nem sikerült.',
      );
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
