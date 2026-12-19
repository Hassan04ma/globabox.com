/**
 * GLOBABOX official contact channels.
 *
 * The phone line for calls and the WhatsApp Business line are two SEPARATE settings.
 * Changing one must never change the other:
 *   - CALL_*      → used only for `tel:` links and the number displayed next to "Appeler / Call".
 *   - WHATSAPP_*  → used only for wa.me links (floating button, product pages, contact, cart, orders…).
 */

// ── Phone line for calls (unchanged) ───────────────────────────────────────────
export const CALL_PHONE_DISPLAY = '0649264408';
export const CALL_PHONE_INTERNATIONAL = '+212649264408';

// ── WhatsApp Business (the only WhatsApp number of the store) ─────────────────
export const WHATSAPP_BUSINESS_DISPLAY = '0714170976';
/** International format for wa.me: country code 212, no leading 0, no "+". */
export const WHATSAPP_BUSINESS_NUMBER = '212714170976';
export const WHATSAPP_BUSINESS_LINK = `https://wa.me/${WHATSAPP_BUSINESS_NUMBER}`;

/** Builds the official WhatsApp Business link, optionally with a pre-filled message. */
export const buildWhatsAppUrl = (message?: string) => {
  const text = (message || '').trim();
  return text ? `${WHATSAPP_BUSINESS_LINK}?text=${encodeURIComponent(text)}` : WHATSAPP_BUSINESS_LINK;
};
