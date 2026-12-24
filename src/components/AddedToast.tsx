import { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import type { CartItem, Language } from '../types';
import { lineOptions } from '../variants/cart';
import { formatMoney } from './Price';

const copy = {
  fr: { added: 'Ajouté au panier', view: 'Voir le panier', close: 'Fermer' },
  ar: { added: 'تمت الإضافة إلى السلة', view: 'عرض السلة', close: 'إغلاق' },
  en: { added: 'Added to your cart', view: 'View cart', close: 'Close' },
} as const;

/** Confirmation d'ajout au panier : le client reste sur sa page et garde l'accès direct au panier. */
export default function AddedToast({ item, stamp, language, onView, onClose }: { item: CartItem; stamp: number; language: Language; onView: () => void; onClose: () => void }) {
  const t = copy[language];
  useEffect(() => { const id = window.setTimeout(onClose, 5000); return () => window.clearTimeout(id); }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = lineOptions(item, language);
  return (
    <div role="status" dir={language === 'ar' ? 'rtl' : 'ltr'} className="gb-toast fixed inset-x-3 top-[92px] z-[70] mx-auto max-w-[420px] rounded-2xl border border-[#cfe5d8] bg-white p-3 shadow-[0_16px_44px_rgba(89,72,59,.20)] sm:inset-x-auto sm:end-6 sm:top-[112px] sm:w-[400px]">
      <div key={stamp} className="flex items-center gap-3">
        <span className="relative h-14 w-14 shrink-0">
          {item.product.image && <img src={item.product.image} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} className="h-14 w-14 rounded-xl border border-[#efe8de] bg-[#F7F3ED] object-cover" />}
          <span className="gb-pop absolute -end-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gb-green text-white"><Check size={13} strokeWidth={3} /></span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-gb-green">{t.added}</p>
          <p className="truncate text-[12px] font-medium text-[#59483B]">{item.product.name[language] || item.product.name.fr}</p>
          <p className="truncate text-[11px] text-[#6b5a4c]">{options && `${options} · `}<bdi>{formatMoney(item.product.price, language)}</bdi></p>
        </div>
        <button type="button" onClick={onClose} aria-label={t.close} className="flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full text-[#6b5a4c] hover:bg-[#F7F3ED]"><X size={17} /></button>
      </div>
      <button type="button" onClick={onView} className="gb-btn-order mt-2.5 min-h-11 w-full rounded-xl px-4 text-[13px] font-bold">{t.view}</button>
    </div>
  );
}
