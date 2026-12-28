import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Heart, ShoppingBag } from 'lucide-react';
import { Product, Language } from '../types';
import { TRANSLATIONS } from '../translations';
import ProductImage from './ProductImage';
import Price, { DiscountBadge, discountOf } from './Price';
import { Swatch } from './variants/ColorSwatches';
import { cardView, colorAxis, mediaFor, valueState, variantsOf, type CardProduct } from '../variants/model';

interface ProductCardProps {
  key?: string;
  product: CardProduct;
  language: Language;
  /** La couleur choisie sur la carte est conservée à l'ouverture de la fiche. */
  onViewDetails: (product: Product, choice?: { colorId?: string }) => void;
  /** Renvoie false si une option reste à choisir (la fiche s'ouvre alors). */
  onAddToCart: (product: Product) => boolean;
  onInstantOrder: (product: Product) => void;
  onWhatsAppOrder?: (params: any) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (product: Product) => void;
  /** Couleur à montrer en premier (filtre « Noir » actif → photos noires). */
  preferredColor?: string;
}
const MAX_SWATCHES = 4;

export default function ProductCard({ product, language, onViewDetails, onAddToCart, isFavorite = false, onToggleFavorite, preferredColor }: ProductCardProps) {
  const isRtl = language === 'ar';
  const t = (key: string) => TRANSLATIONS[key]?.[language] || key;
  const pv = variantsOf(product), axis = colorAxis(pv);
  const start = product.cardColor || preferredColor;
  const [color, setColor] = useState<string | undefined>(start);
  useEffect(() => setColor(start), [start, product.id]);
  const view = cardView(product, color);
  const colorName = view.label ? view.label[language] || view.label.fr : '';
  const name = product.name[language] || product.name.fr || '';
  const discountPercent = discountOf(view.price, view.originalPrice);
  const open = () => onViewDetails(product, { colorId: view.colorId });
  const preload = (id: string) => { const url = pv && mediaFor(pv, id).images[0]?.url; if (url) { const img = new Image(); img.src = url; } };
  // La couleur affichée reste visible même si elle fait partie des « +N ».
  const values = axis?.values || [], first = values.slice(0, MAX_SWATCHES);
  const shown = values.length > MAX_SWATCHES && view.colorId && !first.some(v => v.id === view.colorId) ? [...first.slice(0, MAX_SWATCHES - 1), values.find(v => v.id === view.colorId)!] : first;
  const more = values.length - shown.length;
  // Ajout direct seulement quand il n'y a rien à choisir ; sinon la fiche s'ouvre pour sélectionner taille et couleur.
  const available = pv ? view.available : product.inStock !== false && product.stockStatus !== 'out_of_stock';
  const needsChoice = !!pv || (product.sizes?.length || 0) > 0 || (product.colors?.length || 0) > 0;
  const [added, setAdded] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const act = () => {
    if (!available || needsChoice) return open();
    if (!onAddToCart(product)) return;
    setAdded(true); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setAdded(false), 1800);
  };
  const action = !available ? { fr: 'Voir le produit', ar: 'اكتشف المنتج', en: 'View product' } : needsChoice ? { fr: 'Choisir', ar: 'اختر', en: 'Choose' } : added ? { fr: 'Ajouté', ar: 'تمت الإضافة', en: 'Added' } : { fr: 'Ajouter', ar: 'أضف للسلة', en: 'Add to cart' };
  const actionLong = available && needsChoice ? { fr: 'Choisir les options', ar: 'اختر المقاس أو اللون', en: 'Choose options' } : available && !added ? { fr: 'Ajouter au panier', ar: 'أضف إلى السلة', en: 'Add to cart' } : action;
  const soldOut = { fr: 'Épuisé', ar: 'نفد المخزون', en: 'Sold out' }[language];

  return (
    <article id={`product-card-${product.id}${product.cardColor ? '-' + product.cardColor : ''}`} dir={isRtl ? 'rtl' : 'ltr'}
      className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#efe8de] bg-white transition duration-300 hover:border-[#B89455] hover:shadow-[0_10px_28px_rgba(89,72,59,.10)]">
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
        {discountPercent > 0 && <DiscountBadge percent={discountPercent} className="absolute start-3 top-3 shadow-sm"/>}
        {!available && <span className="absolute bottom-3 start-3 rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-bold tracking-wide text-[#59483B] ring-1 ring-[#e2d9cc]">{soldOut}</span>}
        <span className="absolute bottom-3 end-3 flex h-9 w-9 translate-y-2 items-center justify-center rounded-full bg-white/95 text-[#59483B] opacity-0 shadow-lg transition duration-300 group-hover:translate-y-0 group-hover:opacity-100"><ArrowUpRight size={17}/></span>
      </button>
      {onToggleFavorite && (
        <button type="button" onClick={() => onToggleFavorite(product)} aria-pressed={isFavorite}
          aria-label={isFavorite ? (language === 'ar' ? 'إزالة من المفضلة' : language === 'en' ? 'Remove from wishlist' : 'Retirer des favoris') : (language === 'ar' ? 'إضافة إلى المفضلة' : language === 'en' ? 'Add to wishlist' : 'Ajouter aux favoris')}
          className={'absolute end-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border bg-white/95 shadow-sm transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B89455] ' + (isFavorite ? 'border-[#f3cdd6] text-gb-rose' : 'border-[#ece4d8] text-gb-rose hover:border-[#f3cdd6]')}>
          <Heart key={String(isFavorite)} className={isFavorite ? 'gb-pop' : ''} size={17} fill={isFavorite ? 'currentColor' : 'none'} strokeWidth={1.9}/>
        </button>
      )}

      <div className="flex flex-1 flex-col gap-2.5 p-2.5 sm:p-4">
        {values.length > 1 && pv && (
          <div role="group" aria-label={{ fr: 'Couleurs', ar: 'الألوان', en: 'Colours' }[language]} className="-mx-1 -mb-1.5 -mt-1 flex flex-wrap items-center [--gb-swatch:22px] md:[--gb-swatch:26px]">
            {shown.map(v => {
              const label = v.label[language] || v.label.fr, out = valueState(pv, {}, axis!.attr, v.id) !== 'ok';
              return <button key={v.id} type="button" onClick={() => setColor(v.id)} onPointerEnter={() => preload(v.id)} aria-pressed={v.id === view.colorId} title={label}
                aria-label={out ? `${label} (${soldOut})` : label}
                className="flex h-9 w-[31px] items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455] motion-reduce:transition-none md:h-10 md:w-[37px]">
                <Swatch value={v} size="var(--gb-swatch)" selected={v.id === view.colorId} out={out}/>
              </button>;
            })}
            {more > 0 && <button type="button" onClick={open} className="min-h-9 px-1 text-[11px] font-semibold text-[#7f6334] hover:underline" aria-label={{ fr: `${more} autres couleurs`, ar: `${more} ألوان أخرى`, en: `${more} more colours` }[language]}>+{more}</button>}
          </div>
        )}
        <button type="button" onClick={open}
          className="min-h-[2.7rem] text-start text-[13px] font-semibold leading-5 text-[#59483B] line-clamp-2 transition-colors hover:text-[#8f6f3c] focus-visible:outline-none focus-visible:underline sm:text-sm">
          {name}{product.cardColor && colorName ? ` — ${colorName}` : ''}
        </button>
        <div className="mt-auto border-t border-[#eeeae4] pt-3">
          <Price price={view.price} original={view.originalPrice} from={view.from} language={language}/>
        </div>
        <button type="button" onClick={act} aria-label={`${actionLong[language]} — ${name}`}
          className={'gb-btn-cart min-h-11 w-full rounded-lg px-2 py-2 text-xs font-bold ' + (added ? 'is-done' : '')}>
          {added ? <Check key="ok" size={16} className="gb-pop"/> : <ShoppingBag size={16} strokeWidth={1.8}/>}
          <span className="sm:hidden">{action[language]}</span><span className="hidden sm:inline">{actionLong[language]}</span>
        </button>
      </div>
    </article>
  );
}
