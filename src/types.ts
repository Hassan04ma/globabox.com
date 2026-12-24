import { Product, Category } from './data';
import type { OrderOption } from './variants/types';

export type { Product, Category };

export type Language = "fr" | "ar" | "en";

export interface CartItem {
  product: Product;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  /** Variante exacte ; `product` porte alors son prix, sa photo et son SKU. */
  variantId?: string;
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
    /** Copie figée au moment de la commande : une modification du produit ne la change jamais. */
    variantId?: string;
    options?: OrderOption[];
    sku?: string;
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
