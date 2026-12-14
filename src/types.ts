import { Product, Category } from './data';
import type { VariantSelection } from './shared/variants';

export type { Product, Category };

export type Language = "fr" | "ar" | "en";

export interface CartItem {
  product: Product;
  quantity: number;
  /** Selected option id per variant attribute id. */
  selectedOptions?: VariantSelection;
  /** Legacy labels (carts saved before variants); still shown for old orders. */
  selectedSize?: string;
  selectedColor?: string;
}

export interface Review {
  id: string;
  name: string;
  rating: number;
  date: string;
  comment: string;
  cityName: string;
}

export interface CheckoutForm {
  fullName: string;
  phoneNumber: string;
  city: string;
  deliveryAddress: string;
  notes?: string;
}

export interface Order {
  id: string;
  reference: string;
  fullName: string;
  phoneNumber: string;
  city: string;
  deliveryAddress: string;
  notes?: string;
  items: {
    productName: string;
    productId: string;
    price: number;
    quantity: number;
    image: string;
    selectedSize?: string;
    selectedColor?: string;
    selectedOptions?: VariantSelection;
    variantKey?: string;
    variantLabel?: string;
  }[];
  total: number;
  subtotal?: number;
  shippingCost?: number;
  finalTotal?: number;
  freeShipping?: boolean;
  date: string;
  /** Optional original creation timestamp for migrated and D1-backed records. */
  createdAt?: string;
  status: 'pending' | 'no_answer' | 'confirmed' | 'processing' | 'picked_up' | 'shipped' | 'out_for_delivery' | 'delivered' | 'returned' | 'cancelled';
  paymentMethod?: string;
  /** Manual carrier/shipping reference recorded by the merchant in D1. */
  shipping?: {
    carrier?: string;
    trackingNumber?: string;
    internalNote?: string;
    updatedAt?: string;
  };
  /** Status timeline (status + ISO date) recorded by the Worker. */
  statusHistory?: Array<{ status: Order['status']; at: string }>;
  whatsappMessage?: string;
  source?: string;
  syncStatus?: 'synced' | 'failed' | 'not-configured';
}

export interface TranslationDict {
  [key: string]: {
    fr: string;
    ar: string;
    en: string;
  };
}
