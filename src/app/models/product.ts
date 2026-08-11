export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  weightKg: string;
  unit?: 'kg' | 'db';
  price: number;
  pricePerKg?: number;
  imageUrl: string | null;
  isBio: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isDisabled?: boolean;
  currentStock: number;
  minimumStock: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  sortOrder: number;
  createdAt: string;
}

export interface Product {
  id: number;
  name: string;
  category?: 'BREAD_FLOUR' | 'BIO' | 'FLOUR' | 'OTHER' | null;
  description?: string | null;
  usageSuggestion?: string | null;
  allergens?: string | null;
  isActive?: boolean;
  isTemporarilyOutOfStock?: boolean;
  createdAt?: string;
  updatedAt?: string;
  images?: ProductImage[];
  variants: ProductVariant[];
}
