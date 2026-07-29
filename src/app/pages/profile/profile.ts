import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { CartService } from '../../services/cart';
import { NotificationService } from '../../services/notification';
import { phoneNumberValidator } from '../../utils/phone-validator';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class ProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly cartService = inject(CartService);
  private readonly notification = inject(NotificationService);
  readonly auth = inject(AuthService);

  mode = signal<'login' | 'register'>('login');
  errorMessage = signal('');
  successMessage = signal('');
  isSubmitting = signal(false);
  forgotPasswordSent = signal(false);
  forgotPasswordOpen = signal(false);
  registrationSuccessModal = signal(false);
  profileDeletionModal = signal(false);
  isDeletingProfile = signal(false);
  showLoginPassword = signal(false);
  showRegisterPassword = signal(false);
  showRegisterPasswordConfirm = signal(false);
  private returnUrl: string | null = null;

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  forgotPasswordForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  profileForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, phoneNumberValidator]],
    zipCode: ['', Validators.required],
    city: ['', Validators.required],
    address: ['', Validators.required],
    shippingSameAsBilling: [true],
    shippingZipCode: [''],
    shippingCity: [''],
    shippingAddress: [''],
    password: ['', [Validators.required, Validators.minLength(8)]],
    passwordConfirm: ['', Validators.required],
  });

  async ngOnInit(): Promise<void> {
    this.seo.update('Fiókom – BIOM', 'Belépés, regisztráció és a vásárlói adatok kezelése.', {
      path: '/fiokom',
      noIndex: true,
    });
    const requestedMode = this.route.snapshot.queryParamMap.get('mode');
    if (requestedMode === 'register') this.mode.set('register');

    const requestedReturnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (requestedReturnUrl?.startsWith('/') && !requestedReturnUrl.startsWith('//')) {
      this.returnUrl = requestedReturnUrl;
    }
    await this.auth.whenReady();
    this.loadCurrentProfile();
  }

  setMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.forgotPasswordSent.set(false);
    this.forgotPasswordOpen.set(false);
  }

  openForgotPassword(): void {
    this.forgotPasswordForm.patchValue({ email: this.loginForm.controls.email.value });
    this.forgotPasswordOpen.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  toggleLoginPasswordVisibility(): void {
    this.showLoginPassword.update((visible) => !visible);
  }

  toggleRegisterPasswordVisibility(): void {
    this.showRegisterPassword.update((visible) => !visible);
  }

  toggleRegisterPasswordConfirmVisibility(): void {
    this.showRegisterPasswordConfirm.update((visible) => !visible);
  }

  async login(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    try {
      await this.auth.login(this.loginForm.controls.email.value, this.loginForm.controls.password.value);
      this.cartService.syncReminderState();
      this.loadCurrentProfile();
      await this.returnToPreviousStep();
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'A belépés sikertelen.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async forgotPassword(): Promise<void> {
    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    try {
      await this.auth.forgotPassword(this.forgotPasswordForm.controls.email.value);
      this.forgotPasswordSent.set(true);
      this.successMessage.set(
        'Ha létezik fiók ezzel az e-mail-címmel, elküldtük a jelszó-visszaállító linket.',
      );
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error ? error.message : 'A jelszó-visszaállítás indítása sikertelen.',
      );
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async register(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const value = this.profileForm.getRawValue();
    if (value.password !== value.passwordConfirm) {
      this.errorMessage.set('A két jelszó nem egyezik.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    try {
      await this.auth.register({
        id: '',
        name: value.name,
        email: value.email,
        phoneNumber: value.phoneNumber,
        billingAddress: { zipCode: value.zipCode, city: value.city, address: value.address },
        shippingAddress: value.shippingSameAsBilling
          ? undefined
          : {
              zipCode: value.shippingZipCode,
              city: value.shippingCity,
              address: value.shippingAddress,
            },
        password: value.password,
      });
      this.cartService.syncReminderState();
      this.loadCurrentProfile();
      this.registrationSuccessModal.set(true);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'A regisztráció sikertelen.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async saveProfile(): Promise<void> {
    const customer = this.auth.currentCustomer();
    if (!customer || this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const value = this.profileForm.getRawValue();
    this.errorMessage.set('');
    try {
      await this.auth.updateProfile({
        id: customer.id,
        name: value.name,
        email: value.email,
        phoneNumber: value.phoneNumber,
        billingAddress: { zipCode: value.zipCode, city: value.city, address: value.address },
        shippingAddress: value.shippingSameAsBilling
          ? undefined
          : {
              zipCode: value.shippingZipCode,
              city: value.shippingCity,
              address: value.shippingAddress,
            },
      });
      this.successMessage.set('A profiladatokat elmentettük.');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'A mentés sikertelen.');
    }
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    this.profileForm.reset({ shippingSameAsBilling: true });
    this.successMessage.set('Sikeresen kijelentkeztél.');
  }

  async continueAfterRegistration(destination: '/' | '/termekek'): Promise<void> {
    this.registrationSuccessModal.set(false);
    await this.router.navigateByUrl(destination);
  }

  async deleteProfile(): Promise<void> {
    this.isDeletingProfile.set(true);
    this.errorMessage.set('');
    try {
      await this.auth.deleteProfile();
      this.cartService.clearCart();
      this.profileDeletionModal.set(false);
      this.notification.show('A profilodat sikeresen töröltük.');
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'A profil törlése sikertelen.');
      this.profileDeletionModal.set(false);
    } finally {
      this.isDeletingProfile.set(false);
    }
  }

  private loadCurrentProfile(): void {
    const customer = this.auth.currentCustomer();
    if (!customer) return;

    this.profileForm.patchValue({
      name: customer.name,
      email: customer.email,
      phoneNumber: customer.phoneNumber,
      zipCode: customer.billingAddress.zipCode,
      city: customer.billingAddress.city,
      address: customer.billingAddress.address,
      shippingSameAsBilling: !customer.shippingAddress,
      shippingZipCode: customer.shippingAddress?.zipCode ?? '',
      shippingCity: customer.shippingAddress?.city ?? '',
      shippingAddress: customer.shippingAddress?.address ?? '',
      password: '********',
      passwordConfirm: '********',
    });
  }

  private async returnToPreviousStep(): Promise<void> {
    if (this.returnUrl) {
      await this.router.navigateByUrl(this.returnUrl);
    }
  }
}
