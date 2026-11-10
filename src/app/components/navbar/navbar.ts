import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { WORKSHOPS_ENABLED } from '../../features';
import { CartService } from '../../services/cart';
import { CartItem } from '../../models/cart-item';
import { AuthService } from '../../services/auth';
import { smoothScrollToElement } from '../../utils/smooth-scroll';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class NavbarComponent {
  readonly workshopsEnabled = WORKSHOPS_ENABLED;
  private readonly cartService = inject(CartService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly cartItems = this.cartService.items;

  cartCount = computed(() =>
    this.cartService.items().reduce((sum, item) => sum + item.quantity, 0),
  );
  cartSubtotal = computed(() =>
    this.cartService.items().reduce((sum, item) => sum + item.price * item.quantity, 0),
  );

  isMenuOpen = signal(false);
  isAccountMenuOpen = signal(false);
  isCartSummarySuppressed = signal(false);
  logoutNotification = signal(false);
  private logoutNotificationTimer?: ReturnType<typeof setTimeout>;

  toggleMenu(): void {
    this.isMenuOpen.update((value) => !value);
    this.isAccountMenuOpen.set(false);
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
    this.isAccountMenuOpen.set(false);
  }

  closeCartSummary(): void {
    this.closeMenu();
    this.isCartSummarySuppressed.set(true);
    setTimeout(() => this.isCartSummarySuppressed.set(false), 500);
  }

  toggleAccountMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isAccountMenuOpen.update((value) => !value);
  }

  @HostListener('document:click')
  closeAccountMenu(): void {
    this.isAccountMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  closeAccountMenuWithKeyboard(): void {
    this.isAccountMenuOpen.set(false);
  }

  currentUrl(): string {
    return this.router.url;
  }

  packageLabel(item: CartItem): string {
    if ((item.unit ?? 'kg') === 'db' && !this.isFlourItem(item)) {
      return 'Egy méret';
    }

    return `${item.weightKg} kg`;
  }

  private isFlourItem(item: CartItem): boolean {
    return item.productName.toLocaleLowerCase('hu-HU').includes('liszt');
  }

  async logout(): Promise<void> {
    this.closeMenu();
    try {
      await this.auth.logout();
    } catch {
      // A kliensoldali munkamenet az API hibája esetén is törlődik.
    } finally {
      clearTimeout(this.logoutNotificationTimer);
      this.logoutNotification.set(true);
      this.logoutNotificationTimer = setTimeout(() => this.dismissLogoutNotification(), 4000);
    }
  }

  dismissLogoutNotification(): void {
    clearTimeout(this.logoutNotificationTimer);
    this.logoutNotification.set(false);
  }

  async scrollToSection(sectionId: string): Promise<void> {
    this.closeMenu();

    if (this.router.url !== '/') {
      await this.router.navigate(['/']);

      setTimeout(() => {
        smoothScrollToElement(sectionId);
      }, 260);

      return;
    }

    smoothScrollToElement(sectionId);
  }
}
