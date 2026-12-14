/**
 * Single source of truth for the GLOBABOX delivery policy (owner-confirmed).
 * Used by both the storefront (display) and the Worker (authoritative quote).
 *
 *  - subtotal  < 500 DH  -> 35 DH delivery
 *  - subtotal >= 500 DH  -> free delivery
 */
export const FREE_SHIPPING_THRESHOLD_MAD = 500;
export const SHIPPING_FEE_MAD = 35;

/** Delivery fee in MAD for a subtotal expressed in MAD. */
export function shippingFeeFor(subtotalMad: number): number {
  if (!Number.isFinite(subtotalMad) || subtotalMad < 0) return SHIPPING_FEE_MAD;
  // Compare in cents to avoid floating point surprises (e.g. 499.999).
  return Math.round(subtotalMad * 100) >= FREE_SHIPPING_THRESHOLD_MAD * 100 ? 0 : SHIPPING_FEE_MAD;
}

/** Delivery fee in MAD for a subtotal expressed in cents. */
export function shippingFeeForCents(subtotalCents: number): number {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_MAD * 100 ? 0 : SHIPPING_FEE_MAD;
}

export function isFreeShipping(subtotalMad: number): boolean {
  return shippingFeeFor(subtotalMad) === 0;
}
