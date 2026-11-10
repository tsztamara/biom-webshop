import { MarketingConsentComponent } from './components/marketing-consent/marketing-consent';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Footer } from './components/footer/footer';
import { NavbarComponent } from './components/navbar/navbar';
import { CartService } from './services/cart';
import { ScrollToTopComponent } from './components/scroll-to-top/scroll-to-top';
import { NotificationService } from './services/notification';
import { WorkshopPromo } from './components/workshop-promo/workshop-promo';
import { WORKSHOPS_ENABLED } from './features';

@Component({
  selector: 'app-root',
  imports: [MarketingConsentComponent, RouterOutlet, RouterLink, NavbarComponent, Footer, ScrollToTopComponent, WorkshopPromo],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  readonly cartService = inject(CartService);
  readonly notification = inject(NotificationService);
  protected readonly title = signal('biom-webshop');
  protected showWorkshopPromo(): boolean {
    // Only the initial page load may show the promo, never a return from a subpage.
    return WORKSHOPS_ENABLED && this.router.navigated && this.router.lastSuccessfulNavigation()?.id === 1 && this.router.url.split(/[?#]/)[0] === '/';
  }

  protected isCampaignPage(): boolean {
    return this.router.url.startsWith('/kenyerlelke');
  }
}
