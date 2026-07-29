export interface CartItem {
  variantId: number;
  productId: number;

  productName: string;

  weightKg: string;

  quantity: number;

  price: number;

  imageUrl?: string | null;
}
