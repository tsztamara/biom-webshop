import { Injectable, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';

interface SeoOptions {
  path?: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article' | 'product';
  noIndex?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly siteUrl = 'https://biomliszt.hu';
  private readonly defaultImage = `${this.siteUrl}/og-image-biom.jpg`;

  update(title: string, description: string, options: SeoOptions = {}): void {
    const canonicalUrl = this.buildCanonicalUrl(options.path);
    const imageUrl = this.buildImageUrl(options.image);
    const imageAlt = options.imageAlt ?? 'BIOM köves bio malom prémium lisztek';
    const robots = options.noIndex ? 'noindex, nofollow' : 'index, follow';

    this.title.setTitle(title);

    this.meta.updateTag({
      name: 'description',
      content: description,
    });

    this.meta.updateTag({
      name: 'robots',
      content: robots,
    });

    this.meta.updateTag({
      property: 'og:title',
      content: title,
    });

    this.meta.updateTag({
      property: 'og:description',
      content: description,
    });

    this.meta.updateTag({
      property: 'og:type',
      content: options.type ?? 'website',
    });

    this.meta.updateTag({
      property: 'og:url',
      content: canonicalUrl,
    });

    this.meta.updateTag({
      property: 'og:image',
      content: imageUrl,
    });

    this.meta.updateTag({
      property: 'og:image:url',
      content: imageUrl,
    });

    this.meta.updateTag({
      property: 'og:image:secure_url',
      content: imageUrl,
    });

    this.meta.updateTag({
      property: 'og:image:alt',
      content: imageAlt,
    });

    this.meta.updateTag({
      name: 'twitter:card',
      content: 'summary_large_image',
    });

    this.meta.updateTag({
      name: 'twitter:title',
      content: title,
    });

    this.meta.updateTag({
      name: 'twitter:description',
      content: description,
    });

    this.meta.updateTag({
      name: 'twitter:image',
      content: imageUrl,
    });

    this.setCanonicalUrl(canonicalUrl);
    this.removeJsonLd('product-json-ld');
  }

  setJsonLd(id: string, data: unknown): void {
    this.removeJsonLd(id);

    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    script.text = JSON.stringify(data);

    this.document.head.appendChild(script);
  }

  toAbsoluteUrl(url?: string | null): string {
    return this.buildImageUrl(url ?? undefined);
  }

  private buildCanonicalUrl(path?: string): string {
    if (path) {
      return `${this.siteUrl}/${path.replace(/^\/+/, '')}`.replace(/\/$/, '') || this.siteUrl;
    }

    const pathname = this.document.location?.pathname ?? '/';

    if (pathname === '/') return this.siteUrl;

    return `${this.siteUrl}${pathname}`.replace(/\/$/, '');
  }

  private buildImageUrl(image?: string): string {
    if (!image) return this.defaultImage;

    if (image.startsWith('http://') || image.startsWith('https://')) {
      return image;
    }

    return `${this.siteUrl}/${image.replace(/^\/+/, '')}`;
  }

  private setCanonicalUrl(url: string): void {
    let canonicalLink = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');

    if (!canonicalLink) {
      canonicalLink = this.document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      this.document.head.appendChild(canonicalLink);
    }

    canonicalLink.setAttribute('href', url);
  }

  private removeJsonLd(id: string): void {
    this.document.getElementById(id)?.remove();
  }
}
