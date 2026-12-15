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
  setSelectedSubcategory: (subcat: string) => void;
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

export default function Header({language,setLanguage,searchTerm,onSearchChange,setSelectedCategory,setSelectedSubcategory,cart,setIsCartOpen,onOpenTracking,categories=[]}:HeaderProps){
 const c=copy[language],rtl=language==='ar';
 const count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const searchInput=()=><div className="relative w-full">
    <Search size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[#b66b24]"/>
    <input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)}
      className="h-11 w-full rounded-full border border-[#e9e2d8] bg-[#faf8f5] py-2 pe-4 ps-11 text-sm text-[#202020] outline-none transition placeholder:text-[#999187] focus:border-[#d69a55] focus:bg-white focus:ring-4 focus:ring-[#d69a55]/15"/>
  </div>;
 const all=()=>{setSelectedCategory('');setSelectedSubcategory('');onSearchChange('');window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));};
 return <header className="fixed inset-x-0 top-0 z-50 border-b border-[#eee9e1] bg-white shadow-[0_3px_14px_rgba(0,0,0,.045)]" dir={rtl?'rtl':'ltr'}>
    <div className="bg-[#f5e7d6] text-[#5b422b]">
      <div className="flex min-h-9 w-full items-center justify-center gap-3 px-4 text-[10px] font-semibold tracking-wide sm:text-[11px]">
        <span className="inline-flex items-center justify-center gap-2 text-center"><Truck size={14} className="shrink-0 text-[#a65e20]"/>{c.delivery}</span>
        <a href={'tel:'+ORDER_SUPPORT_NUMBER} className="hidden items-center gap-1.5 border-s border-[#dfcbb4] ps-3 text-[#76563a] transition hover:text-[#a65e20] sm:inline-flex"><Phone size={12}/><span dir="ltr">{ORDER_SUPPORT_NUMBER}</span></a>
      </div>
    </div>
    <div className="mx-auto grid min-h-[68px] w-full max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-3 px-3 py-3 sm:gap-5 sm:px-6 lg:px-8">
      <a href="/" onClick={e=>{e.preventDefault();setSelectedCategory('');setSelectedSubcategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});}} aria-label="GLOBABOX — home" className="shrink-0">
        <img src="/brand/globabox-logo.svg" alt="GLOBABOX" className="h-9 w-[116px] object-contain sm:h-11 sm:w-[165px] lg:h-[48px] lg:w-[190px]"/>
      </a>
      <div className="hidden min-w-0 max-w-[620px] justify-self-center md:block md:w-full">{searchInput()}</div>
      <div className="flex shrink-0 items-center justify-self-end gap-1.5 sm:gap-2.5">
        <div role="group" aria-label="Language" className="flex rounded-full border border-[#e9e2d8] bg-white p-1">
          {(['fr','ar','en'] as Language[]).map(lang=><button type="button" key={lang} onClick={()=>setLanguage(lang)} aria-pressed={lang===language}
            className={'min-h-8 rounded-full px-1.5 text-[10px] font-extrabold transition sm:px-2 sm:text-[11px] '+(language===lang?'bg-[#f1a64a] text-[#392a1c]':'text-[#77736d] hover:bg-[#faf5ee] hover:text-[#242424]')}>{lang.toUpperCase()}</button>)}
        </div>
        {onOpenTracking && <button type="button" onClick={onOpenTracking} aria-label={c.track} title={c.track}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-[#e9e2d8] bg-white px-2.5 text-xs font-bold text-[#5d5145] transition hover:border-[#d69a55] hover:bg-[#fbf5ed] sm:px-3">
          <PackageCheck size={18} className="text-[#a65e20]"/><span className="hidden lg:inline">{c.track}</span>
        </button>}
        <button type="button" onClick={()=>setIsCartOpen(true)} className="relative flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#e9b979] bg-[#f1a64a] px-3 text-[#392a1c] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#e99a38] hover:shadow-md sm:px-4" aria-label={c.cart}>
          <ShoppingCart size={18}/><span className="hidden text-xs font-bold sm:inline">{c.cart}</span>
          {count>0&&<span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#202020] px-1 text-[10px] font-black text-white">{count}</span>}
        </button>
      </div>
      <div className="col-span-3 md:hidden">{searchInput()}</div>
    </div>
    <nav aria-label="Store categories" className="flex w-full items-center justify-start gap-5 overflow-x-auto border-t border-[#f0ece6] bg-[#fffdfa] px-4 py-2.5 text-[11px] font-semibold text-[#51483e] no-scrollbar sm:justify-center sm:gap-7 sm:px-5 sm:text-xs">
      <button type="button" onClick={all} className="whitespace-nowrap text-[#a65e20] transition hover:text-[#202020]">{c.all}</button>
      {categories.slice(0,8).map(category=><button key={category.id} type="button" onClick={()=>{setSelectedCategory(category.id);setSelectedSubcategory('');window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));}} className="whitespace-nowrap transition hover:text-[#a65e20]">{category.name[language]||category.name.fr}</button>)}
    </nav>
  </header>;
}
