import type { Order } from '../types';

/**
 * A checkout succeeds only after the first-party backend has persisted an order.
 * Do not treat an opaque "no-cors" Google Apps Script request as proof of success,
 * or transmit customer details to an unverified fallback destination.
 */
const REFUSED = {
  insufficient_stock: { fr: 'Stock insuffisant pour', ar: 'المخزون غير كافٍ لـ', en: 'Not enough stock for' },
  variant_unavailable: { fr: 'Cette option n’est plus disponible :', ar: 'هذا الاختيار لم يعد متوفراً:', en: 'This option is no longer available:' },
} as const;
const FAILED = {
  busy: { fr: 'Trop d’essais rapprochés. Patientez une minute puis confirmez à nouveau.', ar: 'محاولات كثيرة متتالية. انتظر دقيقة ثم أكد الطلب من جديد.', en: 'Too many attempts. Please wait a minute, then confirm again.' },
  closed: { fr: 'La boutique n’accepte pas de commandes pour le moment. Écrivez-nous sur WhatsApp.', ar: 'المتجر لا يستقبل الطلبات حالياً. تواصل معنا عبر واتساب.', en: 'The store is not taking orders right now. Please message us on WhatsApp.' },
  invalid: { fr: 'Vérifiez votre nom, votre téléphone, votre ville et votre adresse, puis confirmez.', ar: 'تحقق من الاسم والهاتف والمدينة والعنوان، ثم أكد الطلب.', en: 'Please check your name, phone, city and address, then confirm.' },
  unsaved: { fr: 'Votre commande n’a pas pu être confirmée. Vos informations sont conservées : appuyez à nouveau sur « Confirmer ».', ar: 'تعذر تأكيد الطلب. معلوماتك محفوظة: اضغط على «تأكيد الطلب» مرة أخرى.', en: 'Your order could not be confirmed. Your details are kept: tap “Confirm order” again.' },
  offline: { fr: 'Connexion interrompue. Vérifiez votre réseau puis confirmez à nouveau : la commande ne sera pas enregistrée deux fois.', ar: 'انقطع الاتصال. تحقق من الشبكة ثم أكد من جديد: لن يُسجَّل الطلب مرتين.', en: 'Connection lost. Check your network and confirm again: the order will not be saved twice.' },
} as const;
export async function saveOrderToBackend(order: Order & { checkoutId?: string }, language: 'fr' | 'ar' | 'en' = 'fr'): Promise<{
  success: boolean;
  error?: string;
  /** Option épuisée, retirée ou prix modifié : le panier doit être relu. */
  refresh?: boolean;
  syncStatus: 'synced' | 'failed';
  savedOrder?: Order;
}> {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout?.(25_000)
    });

    if (response.status === 409) {
      const d: any = await response.json().catch(() => null);
      const text = REFUSED[d?.code as keyof typeof REFUSED];
      const line = order.items.find(i => d?.variantId ? i.variantId === d.variantId : i.productId === d?.productId);
      const left = d?.code === 'insufficient_stock' && Number.isInteger(d.available) ? { fr: ` (reste : ${d.available})`, ar: ` (المتبقي: ${d.available})`, en: ` (${d.available} left)` }[language] : '';
      const what = line ? ` ${[line.productName, line.selectedColor, line.selectedSize].filter(Boolean).join(' · ')}` : '';
      return { success: false, syncStatus: 'failed', refresh: true, error: text ? `${text[language]}${what}${left}.` : {
        fr: 'Le prix ou la disponibilité a changé. Votre panier vient d’être mis à jour : vérifiez-le puis confirmez.', ar: 'تغير الثمن أو التوفر. تم تحديث سلتك: راجعها ثم أكد الطلب.', en: 'The price or availability changed. Your cart was updated: please check it and confirm.' }[language] };
    }
    if (!response.ok) {
      return { success: false, syncStatus: 'failed', error: FAILED[response.status === 429 ? 'busy' : response.status === 503 ? 'closed' : response.status === 400 ? 'invalid' : 'unsaved'][language] };
    }

    const data = await response.json().catch(() => null);
    if (!data || typeof data !== 'object' || !('success' in data) || data.success !== true ||
        !('order' in data) || !data.order || typeof data.order !== 'object' ||
        !('id' in data.order) || typeof data.order.id !== 'string' || !data.order.id) {
      return { success: false, syncStatus: 'failed', error: FAILED.unsaved[language] };
    }

    // The first-party database confirmed the write. A secondary Sheets export,
    // if enabled on the server, has its own independent status.
    return { success: true, syncStatus: 'synced', savedOrder: data.order as Order };
  } catch (error) {
    console.error('[GLOBABOX] Order persistence failed', error);
    return { success: false, syncStatus: 'failed', error: FAILED.offline[language] };
  }
}
