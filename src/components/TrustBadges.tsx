import { Banknote, Headphones, PackageCheck, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import type { Language } from '../types';

const items = [
  { icon: Truck, chip: 'gb-chip-delivery', label: { fr: 'Livraison partout\nau Maroc', ar: 'التوصيل لجميع\nأنحاء المغرب', en: 'Delivery across\nMorocco' } },
  { icon: Banknote, chip: 'gb-chip-cod', label: { fr: 'Paiement\nà la livraison', ar: 'الدفع\nعند الاستلام', en: 'Cash\non delivery' } },
  { icon: RefreshCw, chip: 'gb-chip-returns', label: { fr: 'Retours\n& échanges', ar: 'الإرجاع\nوالتبديل', en: 'Returns\n& exchanges' } },
  { icon: Headphones, chip: 'gb-chip-support', label: { fr: 'Service client\nà votre écoute', ar: 'خدمة الزبناء\nرهن إشارتك', en: 'Customer\nsupport' } },
  { icon: PackageCheck, chip: 'gb-chip-gold', label: { fr: 'Suivi\nde commande', ar: 'تتبع\nالطلب', en: 'Order\ntracking' } },
  { icon: ShieldCheck, chip: 'gb-chip-secure', label: { fr: 'Commande\nsécurisée', ar: 'طلب\nآمن', en: 'Secure\nordering' } },
] as const;

export default function TrustBadges({ language }: { language: Language }) {
  return <section dir={language === 'ar' ? 'rtl' : 'ltr'} aria-label={{ fr: 'Services GLOBABOX', ar: 'خدمات GLOBABOX', en: 'GLOBABOX services' }[language]} className="gb-trust-strip w-full px-4 py-7 sm:px-7 lg:px-10">
    <ul className="mx-auto grid max-w-[1680px] grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-6">
      {items.map(({ icon: Icon, chip, label }) => <li key={label.fr} className="flex min-w-0 items-center gap-3">
        <span className={`gb-chip ${chip} h-12 w-12`}><Icon size={23} strokeWidth={1.8} aria-hidden="true" /></span>
        <span className="whitespace-pre-line text-[12px] font-semibold leading-5 text-[#59483B] sm:text-[13px]">{label[language]}</span>
      </li>)}
    </ul>
  </section>;
}
