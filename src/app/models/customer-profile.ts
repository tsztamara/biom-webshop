export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phoneNumber: string;
  billingAddress: CustomerAddress;
  shippingAddress?: CustomerAddress;
}

export interface CustomerAddress {
  zipCode: string;
  city: string;
  address: string;
}
