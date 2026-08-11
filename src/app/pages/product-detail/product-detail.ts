import { Component, HostListener, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Product } from '../../models/product';
import { ProductsService } from '../../services/products';
import { QuantitySelectorComponent } from '../../components/quantity-selector/quantity-selector';
import { CartService } from '../../services/cart';
import { SeoService } from '../../services/seo';
import { AuthService } from '../../services/auth';
import { FavoritesService } from '../../services/favorites';
import { netFromGross, vatFromGross } from '../../utils/vat';

@Component({
  selector: 'app-product-detail',
  imports: [RouterLink, QuantitySelectorComponent],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss',
})
export class ProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productsService = inject(ProductsService);
  private readonly cartService = inject(CartService);
  private readonly seo = inject(SeoService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly favorites = inject(FavoritesService);

  product = signal<Product | null>(null);
  selectedImageUrl = signal<string | null>(null);
  isImageLightboxOpen = signal(false);
  netFromGross = netFromGross;
  vatFromGross = vatFromGross;

  ngOnInit(): void {
    const productId = Number(this.route.snapshot.paramMap.get('id'));

    if (!productId) return;

    this.productsService.getProductById(productId).subscribe({
      next: (product) => {
        if (this.isHiddenProduct(product)) {
          void this.router.navigate(['/termekek']);
          return;
        }

        this.product.set(product);

        const firstAvailableVariant = this.getAvailableVariants(product)[0];

        if (firstAvailableVariant) {
          this.selectedVariantId.set(firstAvailableVariant.id);
        }
        this.selectedImageUrl.set(this.getProductImages(product)[0] ?? null);
        this.seo.update(
          `${product.name} – BIOM`,
          product.description?.slice(0, 155) ??
            'Prémium minőségű liszt saját termesztésű búzából, hagyományos köves malomban őrölve.',
          {
            path: `/termekek/${product.id}`,
            image: this.getProductImages(product)[0],
            imageAlt: `${product.name} – BIOM`,
            type: 'product',
          },
        );
        this.setProductStructuredData(product);
      },
      error: (error) => {
        console.error('Hiba a termék lekérésekor:', error);
      },
    });
  }
  quantity = 1;

  selectedVariantId = signal<number | null>(null);

  get selectedVariant() {
    const product = this.product();

    if (!product) {
      return null;
    }

    return (
      this.getAvailableVariants(product).find((variant) => variant.id === this.selectedVariantId()) ??
      null
    );
  }

  selectVariant(variantId: number): void {
    this.selectedVariantId.set(variantId);
  }

  isTemporarilyOutOfStock(product: Product): boolean {
    return Boolean(product.isTemporarilyOutOfStock);
  }

  hasAvailableVariants(product: Product): boolean {
    return this.getAvailableVariants(product).length > 0;
  }

  getAvailableVariants(product: Product): Product['variants'] {
    return product.variants.filter((variant) => !variant.isDisabled);
  }

  selectImage(imageUrl: string): void {
    this.selectedImageUrl.set(imageUrl);
  }

  previousImage(product: Product): void {
    this.stepImage(product, -1);
  }

  nextImage(product: Product): void {
    this.stepImage(product, 1);
  }

  openImageLightbox(): void {
    this.isImageLightboxOpen.set(true);
  }

  closeImageLightbox(): void {
    this.isImageLightboxOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  closeImageLightboxOnEscape(): void {
    this.closeImageLightbox();
  }

  getProductImages(product: Product): string[] {
    const productImages = product.images?.map((image) => image.url) ?? [];

    if (productImages.length > 0) {
      return productImages.slice(0, 3);
    }

    return this.getAvailableVariants(product)
      .map((variant) => variant.imageUrl)
      .filter((imageUrl): imageUrl is string => Boolean(imageUrl))
      .slice(0, 3);
  }

  getMainImageUrl(product: Product): string {
    return this.selectedImageUrl() ?? this.getProductImages(product)[0] ?? '/products/placeholder.jpg';
  }

  private stepImage(product: Product, direction: -1 | 1): void {
    const images = this.getProductImages(product);

    if (images.length <= 1) return;

    const currentIndex = Math.max(0, images.indexOf(this.getMainImageUrl(product)));
    const nextIndex = (currentIndex + direction + images.length) % images.length;

    this.selectImage(images[nextIndex]);
  }

  addToCart(): void {
    const product = this.product();
    const variant = this.selectedVariant;

    if (!product || this.isTemporarilyOutOfStock(product) || !variant || variant.isDisabled) return;

    this.cartService.addItem({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      weightKg: variant.weightKg,
      unit: this.getVariantUnit(variant, product),
      quantity: this.quantity,
      price: variant.price,
      imageUrl: this.getMainImageUrl(product),
    });
  }

  async toggleFavorite(product: Product): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      await this.router.navigate(['/fiokom'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    await this.favorites.toggle(product);
  }
  getPricePerKg(variant: Product['variants'][number]): number {
    const product = this.product();

    if ((product && this.getVariantUnit(variant, product) !== 'kg') || (!product && (variant.unit ?? 'kg') !== 'kg')) {
      return 0;
    }

    if (variant.pricePerKg !== undefined) {
      return variant.pricePerKg;
    }

    if (!variant.price || !variant.weightKg) {
      return 0;
    }

    return Math.round(variant.price / Number(variant.weightKg));
  }

  getVariantPackageLabel(variant: Product['variants'][number]): string {
    const product = this.product();
    const unit = product ? this.getVariantUnit(variant, product) : variant.unit ?? 'kg';

    if (unit === 'db') {
      return 'Egy méret';
    }

    return `${variant.weightKg} ${unit}`;
  }

  getUnitPriceLabel(variant: Product['variants'][number]): string {
    const product = this.product();
    const unit = product ? this.getVariantUnit(variant, product) : variant.unit ?? 'kg';

    return `${variant.price} Ft / ${unit}`;
  }

  isOtherProduct(product: Product): boolean {
    const normalizedName = product.name.toLocaleLowerCase('hu-HU');

    return product.category === 'OTHER' && !normalizedName.includes('liszt');
  }

  shouldShowFlourDetails(product: Product): boolean {
    return !this.isOtherProduct(product);
  }

  private isHiddenProduct(product: Product): boolean {
    const searchableName = product.name.toLocaleLowerCase('hu-HU');
    return searchableName.includes('hajdina') || searchableName.includes('hajfinaliszt');
  }

  getVariantUnit(variant: Product['variants'][number], product: Product): 'kg' | 'db' {
    if (this.isOtherProduct(product)) {
      return 'db';
    }

    return 'kg';
  }

  private setProductStructuredData(product: Product): void {
    const images = this.getProductImages(product).map((imageUrl) => this.seo.toAbsoluteUrl(imageUrl));
    const lowestPrice = this.getLowestVariantPrice(product);
    const description =
      product.description?.trim() ||
      product.usageSuggestion?.trim() ||
      'Prémium minőségű liszt saját termesztésű búzából, hagyományos köves malomban őrölve.';

    this.seo.setJsonLd('product-json-ld', {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      image: images.length > 0 ? images : [this.seo.toAbsoluteUrl('/og-image-biom.jpg')],
      description,
      brand: {
        '@type': 'Brand',
        name: 'BIOM',
      },
      sku: this.getAvailableVariants(product)[0]?.sku ?? String(product.id),
      offers:
        lowestPrice > 0
          ? {
              '@type': 'Offer',
              url: `https://biomliszt.hu/termekek/${product.id}`,
              priceCurrency: 'HUF',
              price: lowestPrice,
              availability: product.isTemporarilyOutOfStock
                ? 'https://schema.org/OutOfStock'
                : 'https://schema.org/InStock',
              itemCondition: 'https://schema.org/NewCondition',
            }
          : undefined,
    });
  }

  private getLowestVariantPrice(product: Product): number {
    return this.getAvailableVariants(product)
      .map((variant) => Number(variant.price))
      .filter((price) => Number.isFinite(price) && price > 0)
      .sort((a, b) => a - b)[0] ?? 0;
  }
}
