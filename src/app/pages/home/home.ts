import { Component, ElementRef, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Product } from '../../models/product';
import { ProductsService } from '../../services/products';
import { ProductCardComponent } from '../../components/product-card/product-card';
import { SeoService } from '../../services/seo';
import { ContactService } from '../../services/contact';
import { smoothScrollToElement } from '../../utils/smooth-scroll';
import { phoneNumberValidator } from '../../utils/phone-validator';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductCardComponent, ReactiveFormsModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent implements OnDestroy, OnInit {
  private productObserver?: IntersectionObserver;
  private readonly productsService = inject(ProductsService);
  private readonly seo = inject(SeoService);
  private readonly fb = inject(FormBuilder);
  private readonly contactService = inject(ContactService);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  products = signal<Product[]>([]);
  openMill = signal<'serbian' | 'astrie' | null>(null);
  openInfoSection = signal<'about' | 'material' | null>(null);
  isSendingContact = signal(false);
  contactSuccess = signal('');
  contactError = signal('');
  showOpeningModal = signal(true);

  contactForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    phoneNumber: ['', [Validators.required, Validators.maxLength(30), phoneNumberValidator]],
    message: ['', [Validators.required, Validators.maxLength(3000)]],
  });

  ngOnInit(): void {
    this.seo.update(
      'BIOM – Prémium lisztek saját termesztésű búzából',
      'Prémium minőségű lisztek saját termesztésű búzából, hagyományos köves malomban őrölve. Rendelj közvetlenül a BIOM webshopból.',
      { path: '/', image: '/og-image-biom.jpg' },
    );

    this.observeFeaturedProducts();
  }

  ngOnDestroy(): void {
    this.productObserver?.disconnect();
  }

  private observeFeaturedProducts(): void {
    if (typeof IntersectionObserver === 'undefined') {
      window.setTimeout(() => this.loadFeaturedProducts(), 3000);
      return;
    }

    const featuredSection = this.elementRef.nativeElement.querySelector('#termekek');
    if (!featuredSection) return;

    this.productObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.productObserver?.disconnect();
        this.loadFeaturedProducts();
      },
      { rootMargin: '500px 0px' },
    );

    this.productObserver.observe(featuredSection);
  }

  private loadFeaturedProducts(): void {
    this.productsService.getProducts().subscribe({
      next: (products) => {
        const featuredProducts = products.filter((product) =>
          product.variants.some((variant) => variant.isFeatured),
        );

        this.products.set(
          featuredProducts.length > 0 ? featuredProducts.slice(0, 3) : products.slice(0, 3),
        );
      },
      error: (error) => {
        console.error('Hiba a termékek lekérésekor:', error);
      },
    });
  }

  scrollToSection(sectionId: string): void {
    smoothScrollToElement(sectionId);
  }

  toggleMill(mill: 'serbian' | 'astrie'): void {
    this.openMill.update((openMill) => (openMill === mill ? null : mill));
  }

  toggleInfoSection(section: 'about' | 'material'): void {
    this.openInfoSection.update((openSection) => (openSection === section ? null : section));
  }

  closeOpeningModal(): void {
    this.showOpeningModal.set(false);
  }

  sendContactMessage(): void {
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      return;
    }

    this.isSendingContact.set(true);
    this.contactSuccess.set('');
    this.contactError.set('');
    this.contactService.sendMessage(this.contactForm.getRawValue()).subscribe({
      next: () => {
        this.contactSuccess.set('Köszönjük! Az üzenetedet sikeresen elküldtük.');
        this.contactForm.reset();
        this.isSendingContact.set(false);
      },
      error: () => {
        this.contactError.set('Az üzenetet most nem sikerült elküldeni. Próbáld újra később.');
        this.isSendingContact.set(false);
      },
    });
  }
}
