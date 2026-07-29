export interface CheckoutForm {
  customerName: string;
  customerEmail: string;
  phoneNumber: string;

  zipCode: string;
  city: string;
  address: string;

  shippingMethod: 'pickup' | 'parcel-locker' | 'post-office' | 'home-delivery';

  paymentMethod: 'cod' | 'bank-transfer' | 'card';
}
