import { useEffect, useState } from 'react';
import { ArrowUpRight, Heart, ShoppingBag } from 'lucide-react';
import { Product, Language } from '../types';
import { TRANSLATIONS } from '../translations';
import ProductImage from './ProductImage';
import { Swatch } from './variants/ColorSwatches';
import { cardView, colorAxis, mediaFor, valueState, variantsOf, type CardProduct } from '../variants/model';

interface ProductCardProps {
  key?: string;
  product: CardProduct;
  language: Language;
  /** La couleur choisie sur la carte est conservée à l'ouverture de la fiche. */
  onViewDetails: (product: Product, choice?: { colorId?: string }) => void;
  onAddToCart: (product: Product) => void;
  onInstantOrder: (product: Product) => void;
  onWhatsAppOrder?: (params: any) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (product: Product) => void;
  /** Couleur à montrer en premier (filtre « Noir » actif → photos noires). */
  preferredColor?: string;
}
const MAX_SWATCHES = 4;

export default function ProductCard({ product, language, onViewDetails, isFavorite = false, onToggleFavorite, preferredColor }: ProductCardProps) {
  const isRtl = language === 'ar';
  const t = (key: string) => TRANSLATIONS[key]?.[language] || key;
  const pv = variantsOf(product), axis = colorAxis(pv);
  const start = product.cardColor || preferredColor;
  const [color, setColor] = useState<string | undefined>(start);
  useEffect(() => setColor(start), [start, product.id]);
  const view = cardView(product, color);
  const colorName = view.label ? view.label[language] || view.label.fr : '';
  const name = product.name[language] || product.name.fr || '';
  const discountPercent = view.originalPrice && view.originalPrice > view.price ? Math.round(((view.originalPrice - view.price) / view.originalPrice) * 100) : 0;
  const open = () => onViewDetails(product, { colorId: view.colorId });
  const preload = (id: string) => { const url = pv && mediaFor(pv, id).images[0]?.url; if (url) { const img = new Image(); img.src = url; } };
  // La couleur affichée reste visible même si elle fait partie des « +N ».
  const values = axis?.values || [], first = values.slice(0, MAX_SWATCHES);
  const shown = values.length > MAX_SWATCHES && view.colorId && !first.some(v => v.id === view.colorId) ? [...first.slice(0, MAX_SWATCHES - 1), values.find(v => v.id === view.colorId)!] : first;
  const more = values.length - shown.length;
  const soldOut = { fr: 'Épuisé', ar: 'نفد المخزون', en: 'Sold out' }[language];

  return (
    <article id={`product-card-${product.id}${product.cardColor ? '-' + product.cardColor : ''}`} dir={isRtl ? 'rtl' : 'ltr'}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#efe8de] bg-white transition duration-300 hover:border-[#B89455] hover:shadow-[0_10px_28px_rgba(89,72,59,.10)]">
      <button type="button" onClick={open}
        aria-label={`${t('btnViewingProduct')}: ${name}${colorName ? ` — ${colorName}` : ''}`}
        className="relative block w-full overflow-hidden bg-[#F7F3ED] text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B89455]">
        <div key={view.colorId} className={'aspect-square w-full overflow-hidden p-2 sm:p-3 ' + (pv ? 'gb-fade' : '')}>
          <ProductImage src={view.image} fallbackSrc={pv ? undefined : product.fallbackImage}
            alt={[name || 'GLOBABOX product', colorName].filter(Boolean).join(' — ')} loading="lazy"
            language={language} className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-[1.045]"
            containerClassName="h-full w-full"/>
        </div>
        {product.isDemo && <span className="absolute start-3 bottom-3 rounded-full bg-[#F7F3ED] px-2.5 py-1 text-[9px] font-bold tracking-wide text-[#59483B] ring-1 ring-[#B89455]">DEMO · EXAMPLE</span>}
        {discountPercent > 0 && <span className="absolute start-3 top-3 rounded-full bg-[#b94735] px-3 py-1.5 text-[10px] font-black tracking-wide text-white shadow-sm">-{discountPercent}%</span>}
        {pv && !view.available && <span className="absolute bottom-3 start-3 rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-bold tracking-wide text-[#59483B] ring-1 ring-[#e2d9cc]">{soldOut}</span>}
        <span className="absolute bottom-3 end-3 flex h-9 w-9 translate-y-2 items-center justify-center rounded-full bg-white/95 text-[#59483B] opacity-0 shadow-lg transition duration-300 group-hover:translate-y-0 group-hover:opacity-100"><ArrowUpRight size={17}/></span>
      </button>
      {onToggleFavorite && (
        <button type="button" onClick={() => onToggleFavorite(product)} aria-pressed={isFavorite}
          aria-label={isFavorite ? (language === 'ar' ? 'إزالة من المفضلة' : language === 'en' ? 'Remove from wishlist' : 'Retirer des favoris') : (language === 'ar' ? 'إضافة إلى المفضلة' : language === 'en' ? 'Add to wishlist' : 'Ajouter aux favoris')}
          className={'absolute end-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border bg-white/95 shadow-sm transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B89455] ' + (isFavorite ? 'border-[#e8c7c7] text-[#c2413b]' : 'border-[#ece4d8] text-[#59483B] hover:text-[#c2413b]')}>
          <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} strokeWidth={1.9}/>
        </button>
      )}

      <div className="flex flex-1 flex-col gap-2.5 p-3 sm:p-4">
        {values.length > 1 && pv && (
          <div role="group" aria-label={{ fr: 'Couleurs', ar: 'الألوان', en: 'Colours' }[language]} className="-mx-1.5 -mb-1.5 -mt-1 flex items-center">
            {shown.map(v => {
              const label = v.label[language] || v.label.fr, out = valueState(pv, {}, axis!.attr, v.id) !== 'ok';
              return <button key={v.id} type="button" onClick={() => setColor(v.id)} onPointerEnter={() => preload(v.id)} aria-pressed={v.id === view.colorId} title={label}
                aria-label={out ? `${label} (${soldOut})` : label}
                className="flex h-9 w-[33px] items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                <Swatch value={v} size={19} selected={v.id === view.colorId} out={out}/>
              </button>;
            })}
            {more > 0 && <button type="button" onClick={open} className="min-h-9 px-1 text-[11px] font-semibold text-[#7f6334] hover:underline" aria-label={{ fr: `${more} autres couleurs`, ar: `${more} ألوان أخرى`, en: `${more} more colours` }[language]}>+{more}</button>}
          </div>
        )}
        <button type="button" onClick={open}
          className="min-h-[2.7rem] text-start text-[13px] font-semibold leading-5 text-[#59483B] line-clamp-2 transition-colors hover:text-[#8f6f3c] focus-visible:outline-none focus-visible:underline sm:text-sm">
          {name}{product.cardColor && colorName ? ` — ${colorName}` : ''}
        </button>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-[#eeeae4] pt-3">
          <span className="text-lg font-black tracking-tight text-[#59483B] sm:text-xl">{view.from && <small className="text-[11px] font-semibold">{{ fr: 'Dès ', ar: 'ابتداءً من ', en: 'From ' }[language]}</small>}{view.price.toLocaleString('fr-MA')} <small className="text-[11px] font-bold">DH</small></span>
          {discountPercent > 0 && view.originalPrice && <del className="text-xs font-medium text-[#776757]">{view.originalPrice.toLocaleString('fr-MA')} DH</del>}
        </div>
        <button type="button" onClick={open}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#59483B] px-3 py-2 text-xs font-bold text-white transition-all hover:bg-[#B89455] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B89455] focus-visible:ring-offset-2">
          <ShoppingBag size={15}/>{language === 'ar' ? 'اكتشف المنتج' : language === 'en' ? 'View product' : 'Voir le produit'}
        </button>
      </div>
    </article>
  );
}
