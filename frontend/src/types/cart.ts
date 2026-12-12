import { Product } from './product';

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CartSummary {
  currency?: string;
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  freeShippingRemaining: number;
}
