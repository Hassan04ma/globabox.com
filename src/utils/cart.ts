import type { CartItem, Language } from '../types';
import { resolveVariant, variantKey, describeSelection, getVariantAttributes, type VariantSelection } from '../shared/variants';
import { shippingFeeFor } from '../shared/shipping';

/** Identity of a cart line: same product + same variant = same line. */
export const cartLineKey = (productId: string, selection?: VariantSelection | null) =>
  productId + '|' + variantKey(selection || undefined);

export const itemLineKey = (item: CartItem) => cartLineKey(item.product.id, item.selectedOptions);

/** Unit price including variant adjustments (display only; the server re-prices). */
export function cartItemUnitPrice(item: CartItem): number {
  const resolved = resolveVariant(item.product as any, item.selectedOptions || {});
  return 'unitPrice' in resolved ? resolved.unitPrice : item.product.price;
}

export function cartItemLabel(item: CartItem, language: Language): string {
  return describeSelection(item.product as any, item.selectedOptions, language);
}

export function cartTotals(items: CartItem[]) {
  const subtotalCents = items.reduce((sum, it) => sum + Math.round(cartItemUnitPrice(it) * 100) * it.quantity, 0);
  const subtotal = subtotalCents / 100;
  const shippingCost = items.length ? shippingFeeFor(subtotal) : 0;
  return { subtotal, shippingCost, total: Math.round((subtotal + shippingCost) * 100) / 100, freeShipping: shippingCost === 0 };
}

/**
 * Carts saved before variants existed stored `selectedSize` / `selectedColor`
 * labels. Convert them to option ids so they keep working.
 */
export function upgradeLegacyCartItem(item: CartItem): CartItem {
  if (item.selectedOptions || (!item.selectedSize && !item.selectedColor)) return item;
  const selection: VariantSelection = {};
  for (const attr of getVariantAttributes(item.product as any)) {
    const label = attr.id === 'size' ? item.selectedSize : attr.id === 'color' ? item.selectedColor : undefined;
    const value = label ? attr.values.find(v => v.label.fr === label || v.id === label) : undefined;
    if (value) selection[attr.id] = value.id;
  }
  return { ...item, selectedOptions: selection };
}
