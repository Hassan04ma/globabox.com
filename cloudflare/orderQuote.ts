/**
 * First-party, server-side COD quote. Values supplied by a browser are never
 * authoritative for price, availability, item names, variants or delivery fees.
 */
import { shippingFeeForCents } from '../src/shared/shipping';
import { resolveVariant, type VariantSelection } from '../src/shared/variants';

export interface CatalogProduct {
  id: string;
  name: { fr: string; ar?: string; en?: string };
  price: number;
  image: string;
  isActive?: boolean | string;
  inStock?: boolean;
  stockStatus?: string;
  variantOptions?: unknown;
  sizes?: unknown;
  colors?: unknown;
}

export interface PricedOrderItem {
  productId: string;
  productName: string;
  image: string;
  price: number;
  quantity: number;
  /** Validated option ids per attribute id (only for products with options). */
  selectedOptions?: VariantSelection;
  /** Stable variant identifier: two variants of one product are two lines. */
  variantKey?: string;
  /** French, human readable variant description stored with the order. */
  variantLabel?: string;
  /** Kept for the existing admin/WhatsApp views. */
  selectedSize?: string;
  selectedColor?: string;
}

export interface PricedOrder {
  fullName: string;
  phoneNumber: string;
  city: string;
  deliveryAddress: string;
  notes: string;
  items: PricedOrderItem[];
  subtotal: number;
  shippingCost: number;
  finalTotal: number;
  total: number;
  freeShipping: boolean;
}

export type QuoteResult =
  | { ok: true; order: PricedOrder }
  | { ok: false; status: 400 | 409; error: string };

export interface QuoteOptions {
  /**
   * Accepted delivery cities. When provided, the submitted city must match one
   * of them (case/accent-insensitive) and the canonical spelling is stored.
   */
  allowedCities?: readonly string[];
}

const text = (value: unknown, max: number) =>
  typeof value === 'string' && value.trim().length <= max ? value.trim() : '';

const money = (cents: number) => Math.round(cents) / 100;
const matches = (provided: unknown, expected: number) =>
  typeof provided === 'number' && Number.isFinite(provided) && Math.abs(provided - expected) < 0.011;
const fold = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function canonicalCity(value: string, allowed: readonly string[]): string | null {
  const wanted = fold(value);
  if (!wanted) return null;
  return allowed.find(city => fold(city) === wanted) || null;
}

export function quoteOrder(data: unknown, catalog: readonly CatalogProduct[], options: QuoteOptions = {}): QuoteResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, status: 400, error: 'Invalid order payload' };
  }
  const request = data as Record<string, unknown>;
  const fullName = text(request.fullName, 120);
  const phoneNumber = text(request.phoneNumber, 32).replace(/[.\s-]/g, '');
  let city = text(request.city, 100);
  const deliveryAddress = text(request.deliveryAddress, 300);
  const notes = request.notes === undefined ? '' : text(request.notes, 1000);
  if (fullName.length < 3 || !/^(?:(?:\+|00)212|0)[5-7][0-9]{8}$/.test(phoneNumber) ||
      !city || deliveryAddress.length < 5 || (request.notes !== undefined && typeof request.notes !== 'string')) {
    return { ok: false, status: 400, error: 'Invalid customer or delivery information' };
  }
  if (options.allowedCities) {
    const canonical = canonicalCity(city, options.allowedCities);
    if (!canonical) return { ok: false, status: 400, error: 'Please choose a delivery city from the list' };
    city = canonical;
  }
  if (!Array.isArray(request.items) || request.items.length < 1 || request.items.length > 30) {
    return { ok: false, status: 400, error: 'Invalid item count' };
  }

  const catalogById = new Map(catalog.map(product => [product.id, product]));
  const items: PricedOrderItem[] = [];
  const lineIndex = new Map<string, number>();
  let subtotalCents = 0;
  for (const item of request.items as unknown[]) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, status: 400, error: 'Invalid cart item' };
    }
    const raw = item as Record<string, unknown>;
    const id = text(raw.productId, 100);
    const quantity = raw.quantity;
    if (!id || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return { ok: false, status: 400, error: 'Invalid product or quantity' };
    }
    const product = catalogById.get(id);
    if (!product || product.isActive === false || product.isActive === 'FALSE' ||
        product.inStock === false || product.stockStatus === 'out_of_stock' ||
        !Number.isFinite(product.price) || product.price <= 0 || product.price > 50000) {
      return { ok: false, status: 409, error: 'Product unavailable or price changed. Refresh your cart.' };
    }
    const variant = resolveVariant(product, raw.selectedOptions, {
      selectedSize: raw.selectedSize, selectedColor: raw.selectedColor
    });
    if ('error' in variant) return { ok: false, status: 409, error: variant.error };
    const unitCents = Math.round(variant.unitPrice * 100);
    subtotalCents += unitCents * quantity;
    if (!Number.isSafeInteger(subtotalCents) || subtotalCents > 10_000_000) {
      return { ok: false, status: 400, error: 'Order exceeds allowed value' };
    }
    const lineKey = product.id + '|' + variant.key;
    const existing = lineIndex.get(lineKey);
    if (existing !== undefined) {
      // The same product+variant twice is merged into one line, never lost.
      const merged = items[existing].quantity + quantity;
      if (merged > 99) return { ok: false, status: 400, error: 'Invalid product or quantity' };
      items[existing].quantity = merged;
      continue;
    }
    const hasOptions = variant.parts.length > 0;
    const sizePart = variant.parts.find(p => p.attributeId === 'size');
    const colorPart = variant.parts.find(p => p.attributeId === 'color');
    lineIndex.set(lineKey, items.length);
    items.push({
      productId: product.id,
      productName: product.name.fr,
      image: product.image,
      price: money(unitCents),
      quantity,
      ...(hasOptions ? { selectedOptions: variant.selection, variantKey: variant.key, variantLabel: variant.labelFr } : {}),
      ...(sizePart ? { selectedSize: sizePart.value.fr } : {}),
      ...(colorPart ? { selectedColor: colorPart.value.fr } : {})
    });
  }
  const subtotal = money(subtotalCents);
  const shippingCost = shippingFeeForCents(subtotalCents);
  const total = money(subtotalCents + shippingCost * 100);

  // Never silently confirm one amount on screen and save another in D1.
  if (!matches(request.total, total) ||
      (request.subtotal !== undefined && !matches(request.subtotal, subtotal)) ||
      (request.shippingCost !== undefined && !matches(request.shippingCost, shippingCost))) {
    return { ok: false, status: 409, error: 'Price or shipping changed. Please reload your cart.' };
  }
  return {
    ok: true,
    order: {
      fullName, phoneNumber, city, deliveryAddress, notes, items, subtotal,
      shippingCost, total, finalTotal: total, freeShipping: shippingCost === 0
    }
  };
}
