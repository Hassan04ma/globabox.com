import { ArrowUpRight, Heart, ShoppingBag } from 'lucide-react';
import { Product, Language } from '../types';
import { TRANSLATIONS } from '../translations';
import ProductImage from './ProductImage';

interface ProductCardProps {
  key?: string;
  product: Product;
  language: Language;
  onViewDetails: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onInstantOrder: (product: Product) => void;
  onWhatsAppOrder?: (params: any) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (product: Product) => void;
}

export default function ProductCard({ product, language, onViewDetails, isFavorite = false, onToggleFavorite }: ProductCardProps) {
  const isRtl = language === 'ar';
  const t = (key: string) => TRANSLATIONS[key]?.[language] || key;
  const discountPercent = product.originalPrice && product.originalPrice > product.price
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  return (
    <article id={`product-card-${product.id}`} dir={isRtl ? 'rtl' : 'ltr'}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#efe8de] bg-white transition duration-300 hover:border-[#B89455] hover:shadow-[0_10px_28px_rgba(89,72,59,.10)]">
      <button type="button" onClick={() => onViewDetails(product)}
        aria-label={`${t('btnViewingProduct')}: ${product.name[language] || product.name.fr || ''}`}
        className="relative block w-full overflow-hidden bg-[#F7F3ED] text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B89455]">
        <div className="aspect-square w-full overflow-hidden p-2 sm:p-3">
          <ProductImage src={product.image} fallbackSrc={product.fallbackImage}
            alt={product.name[language] || product.name.fr || 'GLOBABOX product'} loading="lazy"
            language={language} className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-[1.045]"
            containerClassName="h-full w-full"/>
        </div>
        {product.isDemo && <span className="absolute start-3 bottom-3 rounded-full bg-[#F7F3ED] px-2.5 py-1 text-[9px] font-bold tracking-wide text-[#59483B] ring-1 ring-[#B89455]">DEMO · EXAMPLE</span>}
        {discountPercent > 0 && <span className="absolute start-3 top-3 rounded-full bg-[#b94735] px-3 py-1.5 text-[10px] font-black tracking-wide text-white shadow-sm">-{discountPercent}%</span>}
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
        <button type="button" onClick={() => onViewDetails(product)}
          className="min-h-[2.7rem] text-start text-[13px] font-semibold leading-5 text-[#59483B] line-clamp-2 transition-colors hover:text-[#8f6f3c] focus-visible:outline-none focus-visible:underline sm:text-sm">
          {product.name[language] || product.name.fr}
        </button>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-[#eeeae4] pt-3">
          <span className="text-lg font-black tracking-tight text-[#59483B] sm:text-xl">{product.price.toLocaleString('fr-MA')} <small className="text-[11px] font-bold">DH</small></span>
          {discountPercent > 0 && product.originalPrice && <del className="text-xs font-medium text-slate-400">{product.originalPrice.toLocaleString('fr-MA')} DH</del>}
        </div>
        <button type="button" onClick={() => onViewDetails(product)}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#59483B] px-3 py-2 text-xs font-bold text-white transition-all hover:bg-[#B89455] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B89455] focus-visible:ring-offset-2">
          <ShoppingBag size={15}/>{language === 'ar' ? 'اكتشف المنتج' : language === 'en' ? 'View product' : 'Voir le produit'}
        </button>
      </div>
    </article>
  );
}