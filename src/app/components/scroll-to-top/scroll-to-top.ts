import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { smoothScrollToTop } from '../../utils/smooth-scroll';

@Component({
  selector: 'app-scroll-to-top',
  templateUrl: './scroll-to-top.html',
  styleUrl: './scroll-to-top.scss',
})
export class ScrollToTopComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isVisible = signal(false);
  private isSupportedRoute = this.supportsRoute(this.router.url);

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        this.isSupportedRoute = this.supportsRoute(event.urlAfterRedirects);
        this.updateVisibility();
      });
  }

  @HostListener('window:scroll')
  updateVisibility(): void {
    this.isVisible.set(this.isSupportedRoute && window.scrollY > 500);
  }

  scrollToTop(): void {
    smoothScrollToTop();
  }

  private supportsRoute(url: string): boolean {
    const path = url.split('?')[0].split('#')[0];
    return path === '/' || path === '/termekek' || path.startsWith('/termekek/');
  }
}
