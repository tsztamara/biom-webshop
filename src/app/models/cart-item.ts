export interface CartItem {
  variantId: number;
  productId: number;

  productName: string;

  weightKg: string;
  unit?: 'kg' | 'db';

  quantity: number;

  price: number;

  imageUrl?: string | null;
}
