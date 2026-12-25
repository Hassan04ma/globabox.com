import { useState } from 'react';
import { Banknote, Check, Copy, PackageSearch, PhoneCall, ShoppingBag, X } from 'lucide-react';
import { lineOptions, whatsappLine } from '../variants/cart';
import { CartItem, Language, CheckoutForm } from '../types';
import { triggerWhatsAppClick } from '../utils/analytics';
import { buildWhatsAppUrl } from '../data';
import { cityLabel } from '../checkoutForm';
import { formatMoney } from './Price';
import WhatsAppIcon from './WhatsAppIcon';

interface OrderSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  orderData: {
    reference: string;
    form: CheckoutForm;
    items: CartItem[];
    subtotal?: number;
    shippingCost?: number;
    total: number;
    freeShipping?: boolean;
  } | null;
  onContinueShopping?: () => void;
  onGoHome?: () => void;
  onOpenTracking?: () => void;
}

const COPY = {
  fr: { title: 'Merci, votre commande est enregistrée', number: 'Numéro de commande', copy: 'Copier le numéro', copied: 'Copié', next: 'Prochaine étape', call: 'Nous vous contactons à ce numéro pour confirmer la livraison :', pay: 'Vous payez en espèces à la livraison, rien à régler maintenant.', delivery: 'Livraison à', products: 'Vos articles', subtotal: 'Sous-total', shipping: 'Livraison', free: 'Offerte', total: 'Total à payer à la livraison', track: 'Suivre ma commande', saved: 'Retrouvez-la à tout moment dans « Suivi de commande » sur cet appareil.', whatsapp: 'Confirmer sur WhatsApp', shop: 'Continuer mes achats', close: 'Fermer' },
  ar: { title: 'شكراً، الطلب ديالك تسجل', number: 'رقم الطلب', copy: 'نسخ رقم الطلب', copied: 'تم النسخ', next: 'الخطوة الجاية', call: 'غادي نتاصلو بيك فهاد الرقم باش نأكدو التوصيل:', pay: 'الدفع نقداً عند الاستلام، ما كاين ما تخلص دابا.', delivery: 'التوصيل إلى', products: 'المنتجات ديالك', subtotal: 'مجموع المنتجات', shipping: 'التوصيل', free: 'مجاني', total: 'المجموع عند الاستلام', track: 'تتبع الطلب', saved: 'تقدر تلقاه وقتما بغيتي فـ «تتبع الطلب» من هاد الجهاز.', whatsapp: 'تأكيد عبر واتساب', shop: 'مواصلة التسوق', close: 'إغلاق' },
  en: { title: 'Thank you, your order is registered', number: 'Order number', copy: 'Copy the number', copied: 'Copied', next: 'What happens next', call: 'We will contact you on this number to confirm delivery:', pay: 'You pay cash on delivery, nothing to pay now.', delivery: 'Delivery to', products: 'Your items', subtotal: 'Subtotal', shipping: 'Delivery', free: 'Free', total: 'Total to pay on delivery', track: 'Track my order', saved: 'Find it anytime under “Track order” on this device.', whatsapp: 'Confirm on WhatsApp', shop: 'Continue shopping', close: 'Close' },
} as const;

export default function OrderSuccessModal({ isOpen, onClose, language, orderData, onContinueShopping, onOpenTracking }: OrderSuccessModalProps) {
  const [copied, setCopied] = useState(false);
  if (!isOpen || !orderData) return null;
  const c = COPY[language];
  const { reference, form, items, total, subtotal, shippingCost, freeShipping } = orderData;
  const money = (value: number) => <bdi>{formatMoney(value, language)}</bdi>;

  // Derive display values safely to handle older orders
  const finalSubtotal = subtotal !== undefined ? subtotal : (total >= 500 ? total : Math.max(0, total - 35));
  const finalShippingCost = shippingCost !== undefined ? shippingCost : (total >= 500 ? 0 : 35);
  const isFreeDelivery = freeShipping !== undefined ? freeShipping : (total >= 500);

  const copyReference = async () => {
    try { await navigator.clipboard.writeText(reference); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* presse-papiers refusé : le numéro reste visible */ }
  };

  const handleWhatsAppConfirm = () => {
    const productBlocks = items.map((it, idx) => whatsappLine(it, idx, language)).join('\n\n');
    const deliveryStr = isFreeDelivery ? 'Livraison gratuite' : `${finalShippingCost} DH`;
    const messageText = `Bonjour Globabox, je souhaite confirmer ma commande ${reference}.

INFORMATIONS CLIENT:
Nom: ${form.fullName}
Téléphone: ${form.phoneNumber}
Ville: ${form.city}
Adresse: ${form.deliveryAddress}

PRODUITS COMMANDÉS:

${productBlocks}

LIVRAISON:
${deliveryStr}

RÉSUMÉ:
Sous-total: ${finalSubtotal} DH
Livraison: ${deliveryStr}
Total à payer: ${total} DH

PAIEMENT:
Paiement à la livraison

Merci de confirmer la disponibilité et la livraison.`;
    triggerWhatsAppClick(`Order Success Modal Confirm - Ref: ${reference}`);
    window.open(buildWhatsAppUrl(messageText), '_blank', 'noreferrer');
  };

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="fixed inset-0 z-[90] flex items-end justify-center bg-[#59483B]/45 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="gb-success-title" className="relative flex max-h-[96dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <button type="button" onClick={onClose} aria-label={c.close} className="absolute end-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#6b5a4c] hover:bg-[#F7F3ED]"><X size={20} /></button>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-6 pt-8 text-[#59483B] sm:px-8">
          <div className="text-center">
            <span className="gb-pop mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gb-green text-white"><Check size={32} strokeWidth={2.6} /></span>
            <h2 id="gb-success-title" className="mx-auto mt-4 max-w-sm text-2xl font-bold leading-snug">{c.title}</h2>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-gb-green-soft px-4 py-3.5">
            <div><p className="text-[12px] text-[#3f5a4c]">{c.number}</p><p dir="ltr" className="text-xl font-bold tracking-wide text-gb-green-dark">{reference}</p></div>
            <button type="button" onClick={copyReference} aria-label={c.copy} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-[12px] font-bold text-gb-green-dark hover:bg-[#f6fbf8]">
              {copied ? <Check size={15} /> : <Copy size={15} />}<span aria-live="polite">{copied ? c.copied : c.copy}</span>
            </button>
          </div>

          <div>
            <h3 className="text-sm font-bold">{c.next}</h3>
            <ul className="mt-3 space-y-3 text-[13px] leading-5">
              <li className="flex items-center gap-3"><span className="gb-chip gb-chip-support h-9 w-9"><PhoneCall size={17} strokeWidth={1.8} /></span><span>{c.call} <bdi dir="ltr" className="font-bold">{form.phoneNumber}</bdi></span></li>
              <li className="flex items-center gap-3"><span className="gb-chip gb-chip-cod h-9 w-9"><Banknote size={17} strokeWidth={1.8} /></span><span>{c.pay}</span></li>
            </ul>
          </div>

          <div className="border-t border-[#f1eadf] pt-4">
            <h3 className="text-sm font-bold">{c.products}</h3>
            <ul className="mt-3 space-y-3">
              {items.map((item, idx) => {
                const details = lineOptions(item, language);
                return <li key={idx} className="flex items-center gap-3 text-[13px]">
                  <img src={item.product.image} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} className="h-14 w-14 shrink-0 rounded-lg border border-[#efe8de] bg-[#F7F3ED] object-cover" />
                  <span className="min-w-0 flex-1"><span className="line-clamp-2 font-semibold leading-snug">{item.product.name[language] || item.product.name.fr}</span><span className="block text-[12px] text-[#6b5a4c]">{details && `${details} · `}× {item.quantity}</span></span>
                  <span className="shrink-0 font-semibold">{money(Math.round(item.product.price * item.quantity * 100) / 100)}</span>
                </li>;
              })}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-[#f1eadf] pt-4 text-[13px] text-[#6b5a4c]">
              <div className="flex justify-between gap-4"><dt>{c.subtotal}</dt><dd className="font-semibold text-[#59483B]">{money(finalSubtotal)}</dd></div>
              <div className="flex justify-between gap-4"><dt>{c.shipping}</dt><dd className="font-semibold text-[#59483B]">{isFreeDelivery ? c.free : money(finalShippingCost)}</dd></div>
              <div className="flex items-baseline justify-between gap-4 text-[15px] font-bold text-[#59483B]"><dt>{c.total}</dt><dd className="gb-price text-xl">{money(total)}</dd></div>
            </dl>
            <p className="mt-4 text-[13px] leading-6 text-[#6b5a4c]">{c.delivery} <strong className="text-[#59483B]">{form.fullName}</strong> — {form.deliveryAddress}, {cityLabel(form.city, language)}</p>
          </div>
        </div>

        <div className="shrink-0 space-y-2.5 border-t border-[#ebe2d5] bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-8">
          <button type="button" onClick={onOpenTracking || onClose} className="gb-btn-order min-h-[50px] w-full rounded-xl px-4 text-[14px] font-bold"><PackageSearch size={18} />{c.track}</button>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={handleWhatsAppConfirm} className="gb-btn-wa min-h-12 rounded-xl px-2 text-[12.5px] font-bold"><WhatsAppIcon className="h-5 w-5 shrink-0" />{c.whatsapp}</button>
            <button type="button" onClick={onContinueShopping || onClose} className="gb-btn-cart min-h-12 rounded-xl px-2 text-[12.5px] font-bold"><ShoppingBag size={17} strokeWidth={1.8} className="shrink-0" />{c.shop}</button>
          </div>
          <p className="text-center text-[12px] leading-5 text-[#6b5a4c]">{c.saved}</p>
        </div>
      </div>
    </div>
  );
}
