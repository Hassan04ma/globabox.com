/**
 * First-party, server-side COD quote. Values supplied by a browser are never
 * authoritative for price, availability, item names, or delivery fees.
 */
import { COLOR_ATTR, type OrderOption } from '../src/variants/types';
import { colorLabelOf, mediaFor, optionList, resolveByLabels, sizeLabelOf, variantById, variantsOf } from '../src/variants/model';

export interface CatalogProduct {
  id: string;
  name: { fr: string; ar?: string; en?: string };
  price: number;
  image: string;
  isActive?: boolean | string;
  inStock?: boolean;
  stockStatus?: string;
  /** 'variants' : le produit parent n'est jamais commandable sans variante. */
  variantMode?: string;
  sku?: string;
}

export interface PricedOrder {
  fullName: string;
  phoneNumber: string;
  city: string;
  deliveryAddress: string;
  notes: string;
  items: Array<{
    productId: string;
    productName: string;
    image: string;
    price: number;
    quantity: number;
    selectedSize?: string;
    selectedColor?: string;
    /** Copie figée au moment de la commande : une modification ultérieure du produit ne la change jamais. */
    variantId?: string;
    sku?: string;
    options?: OrderOption[];
  }>;
  subtotal: number;
  shippingCost: number;
  finalTotal: number;
  total: number;
  freeShipping: boolean;
}

export type QuoteResult =
  | { ok: true; order: PricedOrder }
  | { ok: false; status: 400 | 409; error: string; code?: string; productId?: string; variantId?: string; available?: number };

const text = (value: unknown, max: number) =>
  typeof value === 'string' && value.trim().length <= max ? value.trim() : '';

const money = (cents: number) => Math.round(cents) / 100;
const matches = (provided: unknown, expected: number) =>
  typeof provided === 'number' && Number.isFinite(provided) && Math.abs(provided - expected) < 0.011;

export function quoteOrder(data: unknown, catalog: readonly CatalogProduct[]): QuoteResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, status: 400, error: 'Invalid order payload' };
  }
  const request = data as Record<string, unknown>;
  const fullName = text(request.fullName, 120);
  const phoneNumber = text(request.phoneNumber, 32).replace(/[.\s-]/g, '');
  const city = text(request.city, 100);
  const deliveryAddress = text(request.deliveryAddress, 300);
  const notes = request.notes === undefined ? '' : text(request.notes, 1000);
  if (fullName.length < 3 || !/^(?:(?:\+|00)212|0)[5-7][0-9]{8}$/.test(phoneNumber) ||
      !city || deliveryAddress.length < 5 || (request.notes !== undefined && typeof request.notes !== 'string')) {
    return { ok: false, status: 400, error: 'Invalid customer or delivery information' };
  }
  if (!Array.isArray(request.items) || request.items.length < 1 || request.items.length > 30) {
    return { ok: false, status: 400, error: 'Invalid item count' };
  }

  const catalogById = new Map(catalog.map(product => [product.id, product]));
  const items: PricedOrder['items'] = [];
  let subtotalCents = 0;
  const perVariant = new Map<string, number>();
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
    // Variante : identifiant exact, ou couleur + taille pour un panier créé avant les variantes. Prix et stock relus côté serveur.
    const pv = variantsOf(product);
    const variant = pv ? (raw.variantId ? variantById(pv, text(raw.variantId, 60)) : resolveByLabels(pv, text(raw.selectedColor, 60), text(raw.selectedSize, 60))) : undefined;
    if ((product.variantMode === 'variants' || raw.variantId) && !variant)
      return { ok: false, status: 409, error: 'Please choose an available option.', code: 'variant_unavailable', productId: id };
    if (variant) {
      const wanted = (perVariant.get(variant.id) || 0) + quantity;
      perVariant.set(variant.id, wanted);
      if (!variant.available || wanted > variant.maxQty)
        return { ok: false, status: 409, error: 'Not enough stock for this option.', code: 'insufficient_stock', productId: id, variantId: variant.id, available: variant.maxQty };
    }
    const unitPrice = variant ? variant.price : product.price;
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 50000) return { ok: false, status: 409, error: 'Product unavailable or price changed. Refresh your cart.' };
    const unitCents = Math.round(unitPrice * 100);
    subtotalCents += unitCents * quantity;
    if (!Number.isSafeInteger(subtotalCents) || subtotalCents > 10_000_000) {
      return { ok: false, status: 400, error: 'Order exceeds allowed value' };
    }
    const options = variant ? optionList(pv!, variant.options) : undefined;
    const selectedSize = options ? sizeLabelOf(options) : text(raw.selectedSize, 60);
    const selectedColor = options ? colorLabelOf(options) : text(raw.selectedColor, 60);
    const photo = variant ? mediaFor(pv!, variant.options[COLOR_ATTR], variant).images[0]?.url || '' : product.image;
    const sku = variant?.sku || (typeof product.sku === 'string' ? product.sku.slice(0, 60) : '');
    items.push({
      productId: product.id,
      productName: product.name.fr,
      image: photo,
      price: money(unitCents),
      quantity,
      ...(selectedSize ? { selectedSize } : {}),
      ...(selectedColor ? { selectedColor } : {}),
      ...(variant ? { variantId: variant.id, options } : {}),
      ...(sku ? { sku } : {})
    });
  }
  const subtotal = money(subtotalCents);
  const shippingCost = subtotalCents >= 50000 ? 0 : 35;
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
