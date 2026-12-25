import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Banknote, CheckCircle2, LoaderCircle, MapPin, MessageSquare, Minus, PackageCheck, Plus, ShieldCheck, ShoppingBag, ShoppingCart, Trash2, Truck, X } from 'lucide-react';
import { CartItem, Language, CheckoutForm } from '../types';
import { MOROCCAN_CITIES, WHATSAPP_LINK } from '../data';
import { triggerInitiateCheckout } from '../utils/analytics';
import WhatsAppIcon from './WhatsAppIcon';
import Price, { formatMoney } from './Price';
import { cityLabel, isListedCity, latinDigits, moroccanPhone } from '../checkoutForm';
import { lineKey, lineOptions, maxQtyOf } from '../variants/cart';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  cart: CartItem[];
  onRemoveFromCart: (productId: string, selectedSize?: string, selectedColor?: string, variantId?: string) => void;
  onUpdateQuantity: (productId: string, quantity: number, selectedSize?: string, selectedColor?: string, variantId?: string) => void;
  onClearCart: () => void;
  onOrderSuccess: (orderData: { reference: string; form: CheckoutForm; items: CartItem[]; subtotal?: number; shippingCost?: number; total: number; freeShipping?: boolean }) => Promise<void> | void;
  onWhatsAppOrder?: (params: any) => void;
}

const COPY = {
  fr: {
    title: 'Votre panier', items: (n: number) => `${n} article${n > 1 ? 's' : ''}`, empty: 'Votre panier est vide',
    emptyHint: 'Explorez nos produits pour composer votre prochaine commande.', continue: 'Continuer mes achats',
    subtotal: 'Sous-total', delivery: 'Livraison', free: 'Offerte', total: 'Total à payer', order: 'Commander maintenant', confirm: 'Confirmer la commande',
    customer: 'Livraison à domicile', customerHelp: 'Sans créer de compte. Les champs marqués * sont obligatoires.',
    details: 'Récapitulatif', name: 'Nom complet', phone: 'Numéro de téléphone', city: 'Ville', otherCity: 'Autre ville…', cityName: 'Nom de votre ville',
    address: 'Adresse', notes: 'Ajouter une note pour le livreur (facultatif)',
    namePlaceholder: 'Nom et prénom', phoneHelp: 'Nous vous appelons à ce numéro pour confirmer.', addressPlaceholder: 'Rue, quartier, numéro, immeuble…',
    notesPlaceholder: 'Étage, repère, horaire préféré…', cityPlaceholder: 'Choisir une ville',
    next: 'Plus que', toFree: 'pour la livraison offerte', unlocked: 'Livraison offerte sur cette commande', quantity: 'Quantité', remove: 'Retirer',
    processing: 'Enregistrement de la commande…', whatsapp: 'Une question ? WhatsApp',
    terms: 'J’ai lu et j’accepte les', termsLink: 'conditions de vente', and: 'et la', returnsLink: 'politique de retour',
    payment: 'Vous payez en espèces à la livraison', privacy: 'Vos coordonnées servent uniquement au traitement de la commande.',
    close: 'Fermer le panier', clear: 'Vider le panier', soldOut: 'Produit épuisé : retirez-le pour commander.',
    err: { name: 'Indiquez votre nom complet (3 lettres minimum).', phone: 'Numéro invalide. Exemple : 0612345678.', city: 'Indiquez votre ville de livraison.', address: 'Indiquez votre adresse (rue, quartier, numéro).', terms: 'Acceptez les conditions de vente pour confirmer.', fallback: 'Commande non enregistrée. Réessayez.' },
  },
  ar: {
    title: 'سلة التسوق', items: (n: number) => `${n} منتج`, empty: 'سلتك فارغة',
    emptyHint: 'تصفح المنتجات وأضف اللي عجبك للسلة باش تكمل الطلب.', continue: 'مواصلة التسوق',
    subtotal: 'مجموع المنتجات', delivery: 'التوصيل', free: 'مجاني', total: 'المجموع النهائي', order: 'اطلب الآن', confirm: 'تأكيد الطلب',
    customer: 'التوصيل حتى لباب الدار', customerHelp: 'بلا ما تفتح حساب. الخانات اللي فيها * ضرورية.',
    details: 'ملخص الطلب', name: 'الاسم الكامل', phone: 'رقم الهاتف', city: 'المدينة', otherCity: 'مدينة أخرى…', cityName: 'اسم المدينة ديالك',
    address: 'العنوان', notes: 'إضافة ملاحظة للموزع (اختياري)',
    namePlaceholder: 'الاسم والنسب', phoneHelp: 'غادي نتاصلو بيك فهاد الرقم باش نأكدو الطلب.', addressPlaceholder: 'الزنقة، الحي، الرقم، العمارة…',
    notesPlaceholder: 'الطابق، علامة قريبة، الوقت المناسب…', cityPlaceholder: 'اختار المدينة',
    next: 'باقي ليك', toFree: 'باش تستافد من التوصيل المجاني', unlocked: 'التوصيل مجاني لهاد الطلب', quantity: 'الكمية', remove: 'حذف',
    processing: 'جاري تسجيل الطلب…', whatsapp: 'عندك سؤال؟ واتساب',
    terms: 'قريت ووافقت على', termsLink: 'شروط البيع', and: 'و', returnsLink: 'سياسة الإرجاع',
    payment: 'الدفع نقداً عند الاستلام', privacy: 'كنستعملو معلوماتك غير لمعالجة الطلب.',
    close: 'إغلاق السلة', clear: 'تفريغ السلة', soldOut: 'المنتج نفد: احذفه لإتمام الطلب.',
    err: { name: 'دخل الاسم الكامل ديالك (3 حروف على الأقل).', phone: 'رقم الهاتف غير صحيح. مثال: 0612345678.', city: 'اختار مدينة التوصيل.', address: 'دخل العنوان ديالك (الزنقة، الحي، الرقم).', terms: 'خاصك توافق على شروط البيع باش تأكد الطلب.', fallback: 'تعذر تسجيل الطلب. حاول مرة أخرى.' },
  },
  en: {
    title: 'Your cart', items: (n: number) => `${n} item${n === 1 ? '' : 's'}`, empty: 'Your cart is empty',
    emptyHint: 'Discover our catalog and add the products you like.', continue: 'Continue shopping',
    subtotal: 'Subtotal', delivery: 'Delivery', free: 'Free', total: 'Total to pay', order: 'Order now', confirm: 'Confirm order',
    customer: 'Home delivery', customerHelp: 'No account needed. Fields marked * are required.',
    details: 'Order summary', name: 'Full name', phone: 'Phone number', city: 'City', otherCity: 'Another city…', cityName: 'Your city',
    address: 'Address', notes: 'Add a note for the courier (optional)',
    namePlaceholder: 'First and last name', phoneHelp: 'We call this number to confirm your order.', addressPlaceholder: 'Street, neighbourhood, number, building…',
    notesPlaceholder: 'Floor, landmark, preferred time…', cityPlaceholder: 'Select a city',
    next: 'Only', toFree: 'to go for free delivery', unlocked: 'Free delivery on this order', quantity: 'Quantity', remove: 'Remove',
    processing: 'Saving your order…', whatsapp: 'A question? WhatsApp',
    terms: 'I have read and accept the', termsLink: 'terms of sale', and: 'and the', returnsLink: 'returns policy',
    payment: 'You pay cash on delivery', privacy: 'Your details are used to process your order only.',
    close: 'Close cart', clear: 'Clear cart', soldOut: 'Sold out: remove it to complete your order.',
    err: { name: 'Enter your full name (at least 3 letters).', phone: 'Invalid number. Example: 0612345678.', city: 'Enter your delivery city.', address: 'Enter your address (street, neighbourhood, number).', terms: 'Accept the terms of sale to confirm.', fallback: 'Order not saved. Please try again.' },
  },
} as const;

type Field = 'name' | 'phone' | 'city' | 'address' | 'terms';
const FIELD_ID: Record<Field, string> = { name: 'cart-fullname', phone: 'cart-phone', city: 'cart-city', address: 'cart-address', terms: 'cart-terms' };
const OTHER = '__other';
const read = (key: string) => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* navigation privée */ } };

export default function CartDrawer({ isOpen, onClose, language, cart, onRemoveFromCart, onUpdateQuantity, onClearCart, onOrderSuccess, onWhatsAppOrder }: CartDrawerProps) {
  const isRtl = language === 'ar';
  const c = COPY[language];
  const money = (value: number) => formatMoney(value, language);

  // Les coordonnées restent sur l'appareil du client : une erreur ou une page rechargée ne les efface pas.
  const [fullName, setFullName] = useState(() => read('customer_fullname'));
  const [phoneNumber, setPhoneNumber] = useState(() => read('customer_phone'));
  const [city, setCity] = useState(() => read('customer_city'));
  const [otherCity, setOtherCity] = useState(() => { const saved = read('customer_city'); return !!saved && !isListedCity(saved); });
  const [deliveryAddress, setDeliveryAddress] = useState(() => read('customer_address'));
  const [notes, setNotes] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field | 'submit', string>>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formSeen, setFormSeen] = useState(false);
  const submissionLock = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const clearError = (field: Field) => setErrors(e => (e[field] || e.submit ? { ...e, [field]: undefined, submit: undefined } : e));

  const subtotal = Math.round(cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0) * 100) / 100;
  const freeShipping = subtotal >= 500;
  const deliveryCost = freeShipping ? 0 : 35;
  const total = subtotal + deliveryCost;
  const orderCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => { if (isOpen && cart.length > 0) triggerInitiateCheckout(cart, total); }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isOpen) { setFormSeen(false); return; }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submissionLock.current) onClose(); };
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; document.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = before; document.removeEventListener('keydown', esc); };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // Le bouton devient « Confirmer » dès que le client a vu le formulaire.
  const hasItems = cart.length > 0;
  useEffect(() => {
    if (!isOpen || !hasItems || !formRef.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) setFormSeen(true); }, { rootMargin: '0px 0px -45% 0px' });
    io.observe(formRef.current);
    return () => io.disconnect();
  }, [isOpen, hasItems]);

  if (!isOpen) return null;

  const goTo = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submissionLock.current || !cart.length) return;
    const complete = fullName.trim() && phoneNumber.trim() && city.trim() && deliveryAddress.trim();
    // Premier appui avant d'avoir vu le formulaire : on y conduit le client, sans afficher d'erreurs.
    if (!formSeen && !complete) { setFormSeen(true); goTo(!fullName.trim() ? FIELD_ID.name : !phoneNumber.trim() ? FIELD_ID.phone : !city.trim() ? FIELD_ID.city : FIELD_ID.address); return; }

    const phone = moroccanPhone(phoneNumber);
    const found: Partial<Record<Field, string>> = {
      ...(fullName.trim().length < 3 ? { name: c.err.name } : {}),
      ...(!phone ? { phone: c.err.phone } : {}),
      ...(!city.trim() ? { city: c.err.city } : {}),
      ...(deliveryAddress.trim().length < 5 ? { address: c.err.address } : {}),
      ...(!acceptedTerms ? { terms: c.err.terms } : {}),
    };
    setErrors(found);
    const first = (['name', 'phone', 'city', 'address', 'terms'] as Field[]).find(f => found[f]);
    if (first || !phone) { goTo(first === 'city' && otherCity ? 'cart-city-name' : FIELD_ID[first || 'phone']); return; }

    submissionLock.current = true;
    setIsSubmitting(true);
    try {
      await onOrderSuccess({
        reference: '', // la référence officielle est attribuée par le serveur
        form: { fullName: fullName.trim(), phoneNumber: phone, city: city.trim(), deliveryAddress: deliveryAddress.trim(), notes: notes.trim() },
        items: [...cart], subtotal, shippingCost: deliveryCost, total, freeShipping,
      });
      setNotes('');
      setAcceptedTerms(false);
    } catch (err) {
      console.error('[GLOBABOX] Order completion error:', err);
      setErrors({ submit: err instanceof Error && err.message ? err.message : c.err.fallback });
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  };

  const inputClass = (field?: Field) => 'min-h-12 w-full rounded-xl border bg-white px-4 py-3 text-base text-[#4a3c31] placeholder:text-[#8a7a6c] outline-none transition focus:border-gb-green focus:ring-2 focus:ring-gb-green/15 sm:text-sm ' + (field && errors[field] ? 'border-gb-sale bg-[#fffafa]' : 'border-[#ddd1bf]');
  const labelClass = 'mb-1.5 block text-[13px] font-bold text-[#59483B]';
  const star = <span className="text-gb-sale" aria-hidden="true"> *</span>;
  const aria = (field: Field, help?: string) => ({ 'aria-invalid': !!errors[field], 'aria-describedby': errors[field] ? `cart-${field}-error` : help });
  const error = (field: Field) => errors[field] && <p id={`cart-${field}-error`} role="alert" className="mt-1.5 text-[12px] font-semibold text-gb-sale">{errors[field]}</p>;
  const cardClass = 'rounded-[20px] border border-[#ebe2d5] bg-white p-4 sm:p-5';

  return (
    <div role="presentation" className="fixed inset-0 z-[85] flex justify-end bg-[#59483B]/40 backdrop-blur-[2px]"
      onMouseDown={event => { if (event.target === event.currentTarget && !isSubmitting) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={c.title} dir={isRtl ? 'rtl' : 'ltr'}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FBF8F3] shadow-2xl sm:max-w-[540px]">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#ebe2d5] bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="gb-chip gb-chip-gold h-11 w-11"><ShoppingCart size={22} strokeWidth={1.8} /></span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-[#59483B]">{c.title}</h2>
              <p className="text-xs font-medium text-[#6b5a4c]" aria-live="polite">{c.items(orderCount)}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={isSubmitting} aria-label={c.close}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#ebe2d5] bg-white text-[#59483B] transition hover:border-[#B89455] hover:bg-[#F7F3ED] disabled:opacity-40"><X size={20} /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6">
          {!hasItems ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 text-center">
              <span className="gb-chip gb-chip-gold h-20 w-20"><ShoppingCart size={34} strokeWidth={1.6} /></span>
              <h3 className="text-xl font-bold text-[#59483B]">{c.empty}</h3>
              <p className="max-w-xs text-sm leading-7 text-[#6b5a4c]">{c.emptyHint}</p>
              <button type="button" onClick={onClose} className="gb-btn-main mt-2 min-h-12 rounded-xl px-7 text-sm font-bold">
                {c.continue}{isRtl ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={cardClass}>
                <div className="divide-y divide-[#f1eadf]">
                  {cart.map(item => {
                    const name = item.product.name[language] || item.product.name.fr, options = lineOptions(item, language);
                    return <article key={lineKey(item)} className="flex gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
                      <div className="flex h-[84px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#efe8de] bg-[#F7F3ED]">
                        {!item.product.image || failedImages[item.product.image] ? <PackageCheck className="text-[#B89455]" size={28} strokeWidth={1.6} /> : (
                          <img src={item.product.image} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedImages(prev => ({ ...prev, [item.product.image]: true }))} className="h-full w-full object-contain p-1" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13px] font-semibold leading-5 text-[#59483B]">{name}</p>
                        {options && <p className="mt-0.5 text-[12px] text-[#6b5a4c]">{options}</p>}
                        <Price price={item.product.price} original={item.product.originalPrice} language={language} size="sm" className="mt-1.5" />
                        {item.product.inStock === false && <p role="alert" className="mt-1 text-[12px] font-bold text-gb-sale">{c.soldOut}</p>}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex h-11 items-center overflow-hidden rounded-xl border border-[#ddd1bf] bg-white" role="group" aria-label={c.quantity}>
                            <button type="button" disabled={item.quantity <= 1 || isSubmitting} aria-label={c.quantity + ' −'}
                              onClick={() => onUpdateQuantity(item.product.id, Math.max(1, item.quantity - 1), item.selectedSize, item.selectedColor, item.variantId)}
                              className="flex h-11 w-11 items-center justify-center text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-30"><Minus size={15} /></button>
                            <span className="min-w-7 text-center text-sm font-bold text-[#59483B]" aria-live="polite">{item.quantity}</span>
                            <button type="button" disabled={item.quantity >= maxQtyOf(item) || isSubmitting} aria-label={c.quantity + ' +'}
                              onClick={() => onUpdateQuantity(item.product.id, Math.min(maxQtyOf(item), item.quantity + 1), item.selectedSize, item.selectedColor, item.variantId)}
                              className="flex h-11 w-11 items-center justify-center text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-30"><Plus size={15} /></button>
                          </div>
                          <button type="button" disabled={isSubmitting} onClick={() => onRemoveFromCart(item.product.id, item.selectedSize, item.selectedColor, item.variantId)} aria-label={`${c.remove} — ${name}`}
                            className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#6b5a4c] transition hover:bg-[#fdecec] hover:text-gb-sale"><Trash2 size={15} />{c.remove}</button>
                        </div>
                      </div>
                    </article>;
                  })}
                </div>
                {cart.length > 1 && <button type="button" disabled={isSubmitting} onClick={onClearCart} className="mt-3 min-h-10 text-xs font-semibold text-[#6b5a4c] underline underline-offset-4 hover:text-gb-sale">{c.clear}</button>}
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-[#d5e5f5] bg-[#f5f9fe] px-4 py-3">
                <span className="gb-chip gb-chip-delivery h-9 w-9"><Truck size={18} strokeWidth={1.8} /></span>
                {freeShipping ? <p className="text-[13px] font-semibold text-gb-green">{c.unlocked}</p> : (
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-[#59483B]">{c.next} <strong><bdi>{money(500 - subtotal)}</bdi></strong> {c.toFree}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#dfeaf6]" role="progressbar" aria-label={c.toFree} aria-valuenow={Math.min(500, subtotal)} aria-valuemin={0} aria-valuemax={500}>
                      <div className="h-full rounded-full bg-gb-green transition-all duration-500" style={{ width: Math.min(100, subtotal / 5) + '%' }} />
                    </div>
                  </div>
                )}
              </div>

              <form id="gb-checkout" ref={formRef} onSubmit={handleSubmitOrder} noValidate className={cardClass}>
                <h3 className="text-[15px] font-bold text-[#59483B]">{c.customer}</h3>
                <p className="mt-1 text-[12px] leading-5 text-[#6b5a4c]">{c.customerHelp}</p>
                <fieldset disabled={isSubmitting} className="mt-4 min-w-0 space-y-4">
                  <div>
                    <label htmlFor="cart-fullname" className={labelClass}>{c.name}{star}</label>
                    <input id="cart-fullname" name="name" type="text" autoComplete="name" autoCapitalize="words" enterKeyHint="next" maxLength={120} value={fullName} placeholder={c.namePlaceholder} required {...aria('name')}
                      onChange={e => { setFullName(e.target.value); write('customer_fullname', e.target.value); clearError('name'); }} className={inputClass('name')} />
                    {error('name')}
                  </div>
                  <div>
                    <label htmlFor="cart-phone" className={labelClass}>{c.phone}{star}</label>
                    <input id="cart-phone" name="tel" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" enterKeyHint="next" maxLength={24} value={phoneNumber} placeholder="06 12 34 56 78" required {...aria('phone', 'cart-phone-help')}
                      onChange={e => { const v = latinDigits(e.target.value); setPhoneNumber(v); write('customer_phone', v); clearError('phone'); }} className={inputClass('phone') + (isRtl ? ' text-right' : '')} />
                    {error('phone') || <p id="cart-phone-help" className="mt-1.5 text-[12px] text-[#6b5a4c]">{c.phoneHelp}</p>}
                  </div>
                  <div>
                    <label htmlFor="cart-city" className={labelClass}>{c.city}{star}</label>
                    <select id="cart-city" value={otherCity ? OTHER : city} required {...aria('city')} className={inputClass('city')}
                      onChange={e => { const other = e.target.value === OTHER, v = other ? '' : e.target.value; setOtherCity(other); setCity(v); write('customer_city', v); clearError('city'); if (other) window.setTimeout(() => document.getElementById('cart-city-name')?.focus(), 0); }}>
                      <option value="" disabled>{c.cityPlaceholder}</option>
                      {MOROCCAN_CITIES.map(name => <option key={name} value={name}>{cityLabel(name, language)}</option>)}
                      <option value={OTHER}>{c.otherCity}</option>
                    </select>
                    {otherCity && <input id="cart-city-name" type="text" autoComplete="address-level2" enterKeyHint="next" maxLength={100} value={city} placeholder={c.cityName} aria-label={c.cityName} {...aria('city')}
                      onChange={e => { setCity(e.target.value); write('customer_city', e.target.value); clearError('city'); }} className={inputClass('city') + ' mt-2'} />}
                    {error('city')}
                  </div>
                  <div>
                    <label htmlFor="cart-address" className={labelClass}>{c.address}{star}</label>
                    <textarea id="cart-address" name="street-address" rows={2} maxLength={300} autoComplete="street-address" value={deliveryAddress} placeholder={c.addressPlaceholder} required {...aria('address')}
                      onChange={e => { setDeliveryAddress(e.target.value); write('customer_address', e.target.value); clearError('address'); }} className={inputClass('address') + ' resize-none'} />
                    {error('address')}
                  </div>
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-gb-gold-text [&::-webkit-details-marker]:hidden"><MessageSquare size={16} strokeWidth={1.8} />{c.notes}</summary>
                    <textarea id="cart-notes" rows={2} maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} placeholder={c.notesPlaceholder} aria-label={c.notes} className={inputClass() + ' mt-1 resize-none'} />
                  </details>
                  <div>
                    <label htmlFor="cart-terms" className={'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-[12.5px] leading-6 text-[#59483B] ' + (errors.terms ? 'border-gb-sale bg-[#fffafa]' : 'border-[#ebe2d5] bg-[#FBF8F3]')}>
                      <input id="cart-terms" type="checkbox" checked={acceptedTerms} {...aria('terms')} onChange={e => { setAcceptedTerms(e.target.checked); clearError('terms'); }} className="mt-0.5 h-5 w-5 shrink-0 accent-gb-green" />
                      <span>{c.terms}{' '}
                        {/* Nouvel onglet : le panier et la saisie restent en place. */}
                        <a href="/?page=cgv" target="_blank" rel="noopener" className="font-bold underline underline-offset-2">{c.termsLink}</a>{' '}{c.and}{' '}
                        <a href="/?page=returns" target="_blank" rel="noopener" className="font-bold underline underline-offset-2">{c.returnsLink}</a>.
                      </span>
                    </label>
                    {error('terms')}
                  </div>
                </fieldset>
              </form>

              <div className={cardClass}>
                <h3 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-[#59483B]"><ShoppingBag size={17} strokeWidth={1.8} className="text-gb-gold-icon" />{c.details}</h3>
                <dl className="space-y-2.5 text-sm text-[#6b5a4c]">
                  <div className="flex justify-between gap-4"><dt>{c.subtotal}</dt><dd className="font-semibold text-[#59483B]"><bdi>{money(subtotal)}</bdi></dd></div>
                  <div className="flex justify-between gap-4"><dt>{c.delivery}</dt><dd className={'font-semibold ' + (freeShipping ? 'text-gb-green' : 'text-[#59483B]')}><bdi>{freeShipping ? c.free : money(deliveryCost)}</bdi></dd></div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#f1eadf] pt-3 text-base font-bold text-[#59483B]"><dt>{c.total}</dt><dd className="gb-price text-xl"><bdi>{money(total)}</bdi></dd></div>
                </dl>
                <p className="mt-3 flex items-center gap-2.5 text-[13px] font-medium text-[#59483B]"><span className="gb-chip gb-chip-cod h-8 w-8"><Banknote size={17} strokeWidth={1.8} /></span>{c.payment}</p>
              </div>

              <button type="button" onClick={() => {
                if (onWhatsAppOrder) onWhatsAppOrder({ items: cart, form: { fullName: fullName || (isRtl ? 'زبون واتساب' : 'Client WhatsApp'), phoneNumber, city, deliveryAddress, notes }, source: 'cart' });
                else window.open(WHATSAPP_LINK, '_blank', 'noopener,noreferrer');
              }} className="gb-btn-wa min-h-12 w-full rounded-xl px-4 text-sm font-bold"><WhatsAppIcon className="h-5 w-5" />{c.whatsapp}</button>
              <p className="flex items-center justify-center gap-2 pb-2 text-center text-[12px] leading-5 text-[#6b5a4c]"><ShieldCheck size={16} strokeWidth={1.8} className="shrink-0 text-gb-green" />{c.privacy}</p>
            </div>
          )}
        </div>

        {/* Total et bouton toujours visibles : frais compris, sans surprise. */}
        {hasItems && (
          <footer className="shrink-0 border-t border-[#ebe2d5] bg-white px-3 pb-[calc(.75rem+env(safe-area-inset-bottom,0px))] pt-3 shadow-[0_-8px_24px_rgba(89,72,59,.07)] sm:px-6">
            {errors.submit && <p role="alert" className="mb-2.5 rounded-xl border border-[#f5cfcf] bg-[#fdecec] px-3 py-2.5 text-[13px] font-semibold leading-5 text-[#b3261e]">{errors.submit}</p>}
            <p className="mb-2 flex items-center justify-between gap-3 text-[12px] text-[#6b5a4c]">
              <span className="flex items-center gap-1.5"><MapPin size={14} className="text-gb-blue" />{c.delivery} : <bdi>{freeShipping ? c.free : money(deliveryCost)}</bdi></span>
              <span>{c.total} <strong className="gb-price ms-1 text-base"><bdi>{money(total)}</bdi></strong></span>
            </p>
            <button type="submit" form="gb-checkout" disabled={isSubmitting} aria-busy={isSubmitting} className="gb-btn-order min-h-[54px] w-full rounded-xl px-5 text-[15px] font-bold">
              {isSubmitting ? <LoaderCircle size={19} className="animate-spin" /> : <CheckCircle2 size={19} />}{isSubmitting ? c.processing : formSeen ? c.confirm : c.order}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
