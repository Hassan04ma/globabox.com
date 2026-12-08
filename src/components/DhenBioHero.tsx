import { ArrowUpLeft, ArrowUpRight, Leaf, ShoppingBag, Truck, Banknote } from 'lucide-react';
import type { Category, Language } from '../types';

interface Props {
  language: Language;
  categories: Category[];
  onShopAll: () => void;
}

const copy = {
  ar: {
    eyebrow: 'GLOBABOX · تسوق أسهل كل يوم',
    title: 'اختيارات عملية، وتجربة تسوق بسيطة.',
    body: 'اكتشف منتجات متنوعة للمنزل والحياة اليومية، وتصفح الأقسام بسهولة قبل إتمام طلبك.',
    cta: 'اكتشف المنتجات',
    secondary: 'تصفح الأقسام',
    delivery: 'التوصيل داخل المغرب',
    payment: 'الدفع عند الاستلام',
    imageLabel: 'اكتشف اختياراتنا'
  },
  fr: {
    eyebrow: 'GLOBABOX · LE SHOPPING EN TOUTE SIMPLICITÉ',
    title: 'De belles trouvailles, une expérience simple.',
    body: 'Découvrez une sélection de produits pour la maison et le quotidien. Parcourez les catégories et commandez en toute simplicité.',
    cta: 'Découvrir les produits',
    secondary: 'Explorer les catégories',
    delivery: 'Livraison au Maroc',
    payment: 'Paiement à la réception',
    imageLabel: 'Nos sélections'
  },
  en: {
    eyebrow: 'GLOBABOX · SHOP WITH EASE',
    title: 'Useful finds. A simpler way to shop.',
    body: 'Explore a selection of products for your home and everyday life. Browse collections and place your order with ease.',
    cta: 'Discover products',
    secondary: 'Explore categories',
    delivery: 'Delivery in Morocco',
    payment: 'Cash on delivery',
    imageLabel: 'Our selection'
  }
} as const;

export default function DhenBioHero({ language, categories, onShopAll }: Props) {
  const c = copy[language];
  const rtl = language === 'ar';
  const imageCategory = categories.find(item => Boolean(item.image));
  return (
    <section dir={rtl ? 'rtl' : 'ltr'} className="bg-[#f5f3e9] px-4 pb-10 pt-7 sm:px-6 sm:pb-14 sm:pt-10 lg:px-8">
      <div className="mx-auto grid max-w-[1440px] overflow-hidden rounded-[28px] bg-[#e8eadc] shadow-[0_18px_55px_rgba(30,67,50,.08)] lg:grid-cols-2">
        <div className="flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-14 lg:px-14 xl:px-20">
          <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-[#d5dfcf] bg-white/70 px-4 py-2 text-[11px] font-extrabold tracking-wide text-[#38735b]">
            <Leaf size={15}/>{c.eyebrow}
          </div>
          <h1 className="max-w-2xl text-4xl font-black leading-[1.22] tracking-tight text-[#194b3c] sm:text-5xl xl:text-[58px]">{c.title}</h1>
          <p className="mt-6 max-w-xl text-sm leading-8 text-[#65766a] sm:text-base">{c.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={onShopAll} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#26735a] px-7 py-3 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#1d5d49]">
              <ShoppingBag size={17}/>{c.cta}{rtl ? <ArrowUpLeft size={17}/> : <ArrowUpRight size={17}/>}
            </button>
            <button type="button" onClick={onShopAll} className="min-h-12 rounded-full border border-[#b9cbb9] bg-white/65 px-6 py-3 text-sm font-bold text-[#315d4b] transition hover:bg-white">{c.secondary}</button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs font-bold text-[#547061]">
            <span className="inline-flex items-center gap-2"><Truck size={16}/>{c.delivery}</span>
            <span className="inline-flex items-center gap-2"><Banknote size={16}/>{c.payment}</span>
          </div>
        </div>
        <div className="relative min-h-[290px] overflow-hidden bg-[#d8dfd0] sm:min-h-[390px] lg:min-h-[570px]">
          {imageCategory?.image ? <img src={imageCategory.image} alt={imageCategory.name[language] || imageCategory.name.fr || c.imageLabel} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high"/> : <div className="absolute inset-0 bg-gradient-to-br from-[#b7cbb5] via-[#e3e3cf] to-[#8da991]"/>}
          <div className="absolute inset-0 bg-gradient-to-t from-[#163e31]/45 via-transparent to-transparent"/>
          <div className="absolute bottom-5 start-5 rounded-2xl border border-white/60 bg-white/85 px-5 py-3 shadow-lg backdrop-blur">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8b7748]">GLOBABOX</p>
            <p className="mt-1 text-sm font-extrabold text-[#194b3c]">{c.imageLabel}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
