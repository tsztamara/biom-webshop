import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Footer } from './components/footer/footer';
import { NavbarComponent } from './components/navbar/navbar';
import { CartService } from './services/cart';
import { ScrollToTopComponent } from './components/scroll-to-top/scroll-to-top';
import { NotificationService } from './services/notification';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, NavbarComponent, Footer, ScrollToTopComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly cartService = inject(CartService);
  readonly notification = inject(NotificationService);
  protected readonly title = signal('biom-webshop');
}
