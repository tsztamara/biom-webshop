import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { map, Observable } from 'rxjs';

import { Product } from '../models/product';

@Injectable({
  providedIn: 'root',
})
export class ProductsService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = 'https://api.biomliszt.hu/products';

  getProducts(): Observable<Product[]> {
    return this.http
      .get<Product[]>(this.apiUrl)
      .pipe(map((products) => products.map((product) => this.normalizeProductImageUrls(product))));
  }
  getProductById(id: number): Observable<Product> {
    return this.http
      .get<Product>(`${this.apiUrl}/${id}`)
      .pipe(map((product) => this.normalizeProductImageUrls(product)));
  }

  private normalizeProductImageUrls(product: Product): Product {
    return {
      ...product,
      images: product.images?.map((image) => ({
        ...image,
        url: this.normalizeUploadUrl(image.url),
      })),
      variants: product.variants.map((variant) => ({
        ...variant,
        imageUrl: variant.imageUrl ? this.normalizeUploadUrl(variant.imageUrl) : variant.imageUrl,
      })),
    };
  }

  private normalizeUploadUrl(url: string): string {
    return url.replace(/^http:\/\/localhost:3000\/uploads\//, 'https://api.biomliszt.hu/uploads/');
  }
}
