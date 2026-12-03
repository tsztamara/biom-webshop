import { RouterLink } from '@angular/router';
import { GiftCardsService, GiftProduct } from '../../services/gift-cards';
import { WORKSHOPS_ENABLED } from '../../features';
import { Component, computed, inject, OnInit, signal } from '@angular/core';

import { ProductCardComponent } from '../../components/product-card/product-card';
import { Product } from '../../models/product';
import { ProductsService } from '../../services/products';
import { SeoService } from '../../services/seo';
import { smoothScrollToElement } from '../../utils/smooth-scroll';

@Component({
  selector: 'app-products',
  imports: [ProductCardComponent, RouterLink],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class ProductsComponent implements OnInit {
  private readonly productsService = inject(ProductsService);
  private readonly seo = inject(SeoService);

  private readonly gifts = inject(GiftCardsService);
  readonly giftProducts = signal<GiftProduct[]>([]);
  readonly giftLoadError = signal(false);
  readonly workshopsEnabled = WORKSHOPS_ENABLED;
  products = signal<Product[]>([]);
  categories = computed(() => {
    const groups = {
      bread: [] as Product[],
      bio: [] as Product[],
      flour: [] as Product[],
      other: [] as Product[],
    };

    for (const product of this.products()) {
      groups[this.getCategory(product)].push(product);
    }

    return [
      {
        id: 'kenyerlisztek',
        eyebrow: 'Mindennapi sütéshez',
        title: 'Kenyérlisztek',
        description: 'Gondosan őrölt lisztek karakteres, ízletes kenyerekhez és péksüteményekhez.',
        products: groups.bread,
      },
      {
        id: 'bio-termekek',
        eyebrow: 'Ökológiai gazdálkodásból',
        title: 'BIO termékek',
        description: 'Minősített bio alapanyagokból készült, természetes termékeink.',
        products: groups.bio,
      },
      {
        id: 'lisztek',
        eyebrow: 'Sütéshez és főzéshez',
        title: 'További lisztjeink',
        description: 'Nem kenyérliszt kategóriájú lisztek, például pizzaliszt és más különleges lisztek.',
        products: groups.flour,
      },
      {
        id: 'egyeb',
        eyebrow: 'Még több a malomból',
        title: 'Egyéb',
        description: 'Kiegészítő termékek, ajándéktárgyak és nem liszt alapú termékek.',
        products: groups.other,
      },
    ];
  });

  ngOnInit(): void {
    if (this.workshopsEnabled) this.gifts.products().subscribe({
      next: products => this.giftProducts.set(products),
      error: () => this.giftLoadError.set(true),
    });
    this.seo.update(
      'Kenyérlisztek, BIO termékek és malomtermékek – BIOM',
      'Válogass prémium kenyérlisztjeink, BIO termékeink és további malomtermékeink között. Saját termesztésű búzából, gondosan őrölve.',
      { path: '/termekek' },
    );
    this.productsService.getProducts().subscribe({
      next: (products) => {
        this.products.set(products.filter((product) => !this.isHiddenProduct(product)));
      },
      error: (error) => {
        console.error('Hiba a termékek lekérésekor:', error);
      },
    });
  }

  scrollToCategory(sectionId: string): void {
    smoothScrollToElement(sectionId);
  }

  private getCategory(product: Product): 'bread' | 'bio' | 'flour' | 'other' {
    if (product.category === 'BIO' || product.variants.some((variant) => variant.isBio)) {
      return 'bio';
    }

    if (product.category === 'BREAD_FLOUR') {
      return 'bread';
    }

    if (product.category === 'FLOUR') {
      return 'flour';
    }

    if (this.isAdditionalFlourProduct(product)) {
      return 'flour';
    }

    return 'other';
  }

  private isAdditionalFlourProduct(product: Product): boolean {
    const searchableName = product.name.toLocaleLowerCase('hu-HU');
    return searchableName.includes('pizzaliszt') || searchableName.includes('pizza liszt');
  }

  private isHiddenProduct(product: Product): boolean {
    const searchableName = product.name.toLocaleLowerCase('hu-HU');
    return searchableName.includes('hajdina') || searchableName.includes('hajfinaliszt');
  }
}
