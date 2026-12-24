import type { Language } from '../types';

/** Montant affiché partout de la même façon : « 1 299 DH » (fr/en), « 1 299 درهم » (ar). */
export const formatMoney = (value: number, language: Language) =>
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value).replace(/\s/g, '\u00a0')}\u00a0${language === 'ar' ? 'درهم' : 'DH'}`;

/** Pourcentage d'une promotion réellement configurée ; 0 sinon (jamais de fausse remise). */
export const discountOf = (price: number, original?: number | null) =>
  original && original > price && price > 0 ? Math.max(1, Math.round(((original - price) / original) * 100)) : 0;

const SIZE = { sm: 'text-sm', md: 'text-lg sm:text-xl', lg: 'text-[26px] leading-8' } as const;

interface PriceProps {
  price: number;
  original?: number | null;
  language: Language;
  size?: keyof typeof SIZE;
  /** « Dès » : plusieurs variantes à des prix différents. */
  from?: boolean;
  showDiscount?: boolean;
  className?: string;
}

/** Prix actuel vert profond ; ancien prix rouge barré sur jaune pastel, seulement en promotion. */
export default function Price({ price, original, language, size = 'md', from = false, showDiscount = false, className = '' }: PriceProps) {
  const percent = discountOf(price, original);
  const t = {
    fr: { from: 'Dès', now: 'Prix actuel', old: 'Ancien prix' },
    ar: { from: 'ابتداءً من', now: 'الثمن الحالي', old: 'الثمن القديم' },
    en: { from: 'From', now: 'Current price', old: 'Previous price' },
  }[language];
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span className={`gb-price ${SIZE[size]}`}>
        <span className="sr-only">{t.now} : </span>
        {from && <small className="me-1 text-[11px] font-semibold">{t.from}</small>}<bdi>{formatMoney(price, language)}</bdi>
      </span>
      {percent > 0 && <span className={`gb-price-old ${size === 'lg' ? 'text-sm' : 'text-[11px]'}`}><span className="sr-only">{t.old} : </span><del><bdi>{formatMoney(original!, language)}</bdi></del></span>}
      {percent > 0 && showDiscount && <DiscountBadge percent={percent} />}
    </span>
  );
}

export function DiscountBadge({ percent, className = '' }: { percent: number; className?: string }) {
  return <span className={`gb-discount ${className}`}><bdi dir="ltr">−{percent}%</bdi></span>;
}
