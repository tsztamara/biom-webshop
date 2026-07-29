import { Component, computed, inject, OnInit, signal } from '@angular/core';

import { ProductCardComponent } from '../../components/product-card/product-card';
import { Product } from '../../models/product';
import { ProductsService } from '../../services/products';
import { SeoService } from '../../services/seo';
import { smoothScrollToElement } from '../../utils/smooth-scroll';

@Component({
  selector: 'app-products',
  imports: [ProductCardComponent],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class ProductsComponent implements OnInit {
  private readonly productsService = inject(ProductsService);
  private readonly seo = inject(SeoService);

  products = signal<Product[]>([]);
  categories = computed(() => {
    const groups = {
      bread: [] as Product[],
      bio: [] as Product[],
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
        id: 'egyeb',
        eyebrow: 'Még több a malomból',
        title: 'Egyéb',
        description: 'Kiegészítő termékek a tudatos, házi sütéshez és főzéshez.',
        products: groups.other,
      },
    ];
  });

  ngOnInit(): void {
    this.seo.update(
      'Kenyérlisztek, BIO termékek és malomtermékek – BIOM',
      'Válogass prémium kenyérlisztjeink, BIO termékeink és további malomtermékeink között. Saját termesztésű búzából, gondosan őrölve.',
      { path: '/termekek' },
    );
    this.productsService.getProducts().subscribe({
      next: (products) => {
        this.products.set(products);
      },
      error: (error) => {
        console.error('Hiba a termékek lekérésekor:', error);
      },
    });
  }

  scrollToCategory(sectionId: string): void {
    smoothScrollToElement(sectionId);
  }

  private getCategory(product: Product): 'bread' | 'bio' | 'other' {
    if (product.category === 'BIO' || product.variants.some((variant) => variant.isBio)) {
      return 'bio';
    }

    if (product.category === 'BREAD_FLOUR') {
      return 'bread';
    }

    if (product.category === 'OTHER') {
      return 'other';
    }

    const searchableName = product.name.toLocaleLowerCase('hu-HU');
    const isFlour = searchableName.includes('liszt') || /(^|\s)bl\s*\d+/i.test(product.name);

    return isFlour ? 'bread' : 'other';
  }
}
