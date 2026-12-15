import { Search, ShoppingCart, Truck, Phone, PackageCheck } from 'lucide-react';
import type { Language, CartItem, Category } from '../types';
import { ORDER_SUPPORT_NUMBER } from '../data';

interface HeaderProps {
  language: Language;
  setLanguage: (lang: Language) => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  cart: CartItem[];
  setIsCartOpen: (open: boolean) => void;
  categories?: Category[];
  onOpenTracking?: () => void;
}

const copy = {
 fr:{delivery:'Livraison au Maroc · Paiement à la réception',search:'Rechercher un produit...',track:'Suivre ma commande',cart:'Mon panier',all:'Tous les produits'},
 ar:{delivery:'التوصيل داخل المغرب · الدفع عند الاستلام',search:'قلب على شي منتج...',track:'تتبع طلبي',cart:'سلة التسوق',all:'جميع المنتجات'},
 en:{delivery:'Delivery in Morocco · Cash on delivery',search:'Search products...',track:'Track order',cart:'My cart',all:'All products'}
} as const;

export default function Header({language,setLanguage,searchTerm,onSearchChange,setSelectedCategory,cart,setIsCartOpen,onOpenTracking,categories=[]}:HeaderProps){
 const c=copy[language],rtl=language==='ar';
 const count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const searchInput=()=><div className="relative w-full">
    <Search size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[#bd7b3e]"/>
    <input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)}
      className="h-12 w-full rounded-2xl border border-[#e6e3de] bg-[#f7f7f5] py-2 pe-4 ps-11 text-sm text-[#202020] outline-none transition placeholder:text-[#8b978d] focus:border-[#d5a36b] focus:bg-white focus:ring-4 focus:ring-[#d5a36b]/15"/>
  </div>;
 const all=()=>{setSelectedCategory('');onSearchChange('');window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));};
 return <header className="fixed inset-x-0 top-0 z-50 border-b border-[#eee9e1] bg-white/95 shadow-[0_8px_28px_rgba(36,59,50,.07)] backdrop-blur-xl" dir={rtl?'rtl':'ltr'}>
    <div className="bg-[#f1a64a] text-[#202020]">
      <div className="flex min-h-9 w-full max-w-none items-center justify-between gap-3 px-4 text-[10px] font-semibold tracking-wide sm:px-6 sm:text-[11px] lg:px-8">
        <span className="flex items-center gap-2"><Truck size={14} className="text-[#202020]"/>{c.delivery}</span>
        <a href={'tel:'+ORDER_SUPPORT_NUMBER} className="hidden items-center gap-1.5 text-[#202020]/80 transition hover:text-[#f2c879] sm:flex"><Phone size={12}/><span dir="ltr">{ORDER_SUPPORT_NUMBER}</span></a>
      </div>
    </div>
    <div className="flex min-h-[72px] w-full max-w-none items-center gap-3 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">
      <a href="/" onClick={e=>{e.preventDefault();setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});}} aria-label="GLOBABOX — home" className="shrink-0">
        <img src="/brand/globabox-logo.svg" alt="GLOBABOX" className="h-9 w-[126px] object-contain sm:h-11 sm:w-[175px] lg:h-[52px] lg:w-[207px]"/>
      </a>
      <div className="hidden min-w-0 flex-1 md:block">{searchInput()}</div>
      <button type="button" onClick={all} className="hidden shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold text-[#242424] transition hover:bg-[#edf4ed] lg:block">{c.all}</button>
      <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
        <div role="group" aria-label="Language" className="flex rounded-xl border border-[#e8e5df] bg-white p-1">
          {(['fr','ar','en'] as Language[]).map(lang=><button type="button" key={lang} onClick={()=>setLanguage(lang)} aria-pressed={lang===language}
            className={'min-h-8 rounded-lg px-1.5 text-[10px] font-extrabold transition sm:px-2 sm:text-[11px] '+(language===lang?'bg-[#202020] text-white shadow-sm':'text-[#718077] hover:bg-white hover:text-[#242424]')}>{lang.toUpperCase()}</button>)}
        </div>
        {onOpenTracking && <button type="button" onClick={onOpenTracking} aria-label={c.track} title={c.track}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-[#e8e5df] bg-white px-2 text-xs font-bold text-[#242424] transition hover:border-[#a9c4ad] hover:bg-[#e7f0e7] sm:px-3">
          <PackageCheck size={19} className="text-[#b66b24]"/><span className="hidden lg:inline">{c.track}</span>
        </button>}
        <button type="button" onClick={()=>setIsCartOpen(true)} className="relative flex min-h-11 items-center gap-2 rounded-xl bg-[#202020] px-3 text-white shadow-[0_5px_14px_rgba(54,90,72,.2)] transition hover:-translate-y-0.5 hover:bg-[#242424] hover:shadow-lg sm:px-4" aria-label={c.cart}>
          <ShoppingCart size={19}/><span className="hidden text-xs font-bold sm:inline">{c.cart}</span>
          {count>0&&<span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f1a64a] px-1 text-[10px] font-black text-[#202020]">{count}</span>}
        </button>
      </div>
    </div>
    <nav aria-label="Store categories" className="hidden w-full items-center justify-center gap-7 border-t border-[#e9e5de] bg-white px-5 py-3 text-[12px] font-semibold text-[#34312d] lg:flex">
      <button type="button" onClick={all} className="whitespace-nowrap transition hover:text-[#b66b24]">{c.all}</button>
      {categories.slice(0,8).map(category=><button key={category.id} type="button" onClick={()=>{setSelectedCategory(category.id);window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));}} className="whitespace-nowrap transition hover:text-[#c17a35]">{category.name[language]||category.name.fr}</button>)}
    </nav>
    <div className="w-full max-w-none border-t border-[#f0ece6] px-3 pb-3 pt-2 md:hidden">{searchInput()}</div>
  </header>;
}