import { Search, ShoppingCart, Truck, Phone, PackageCheck, ChevronLeft, ChevronRight } from 'lucide-react';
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

export default function Header({language,setLanguage,searchTerm,onSearchChange,selectedCategory,setSelectedCategory,cart,setIsCartOpen,categories=[],onOpenTracking}:HeaderProps){
 const c=copy[language],rtl=language==='ar';
 const count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const visibleCategories=categories.filter(item=>item && item.id).slice(0,10);
 const searchInput=()=><div className="relative w-full">
    <Search size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[#829187]"/>
    <input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)}
      className="h-11 w-full rounded-full border border-[#e4e3d7] bg-[#f8f4ea] py-2 pe-5 ps-11 text-sm text-[#344b36] outline-none transition placeholder:text-[#9aa59b] focus:border-[#8eaa91] focus:bg-white focus:ring-4 focus:ring-[#536b3f]/[.07]"/>
  </div>;
 const selectAll=()=>{setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});};
 const selectCategory=(id:string)=>{setSelectedCategory(id);window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));};
 return <header className="fixed inset-x-0 top-0 z-50 border-b border-[#e5e0d3] bg-[#fffdf7]/95 shadow-[0_4px_20px_rgba(27,64,45,.045)] backdrop-blur-xl" dir={rtl?'rtl':'ltr'}>
    <div className="bg-[#294b35] text-white">
      <div className="flex min-h-8 w-full items-center justify-between gap-3 px-4 text-[10px] font-semibold tracking-wide sm:px-6 lg:px-8 sm:text-[11px]">
        <span className="flex items-center gap-2"><Truck size={13} className="text-[#e5d39d]"/>{c.delivery}</span>
        <a href={'tel:'+ORDER_SUPPORT_NUMBER} className="hidden items-center gap-1.5 text-white/85 transition hover:text-[#f1dfaa] sm:flex"><Phone size={12}/><span dir="ltr">{ORDER_SUPPORT_NUMBER}</span></a>
      </div>
    </div>
    <div className="mx-auto flex h-[68px] w-full items-center gap-3 px-4 sm:h-[76px] sm:gap-5 sm:px-6 lg:px-8">
      <a href="/" onClick={e=>{e.preventDefault();setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});}} aria-label="GLOBABOX — home" className="shrink-0">
        <span className="text-2xl font-black tracking-tight text-[#294b35] sm:text-3xl">GLOBA<span className="text-[#a66a42]">BOX</span></span>
      </a>
      <div className="hidden min-w-0 max-w-2xl flex-1 md:block">{searchInput()}</div>
      <div className="ms-auto flex shrink-0 items-center gap-2 sm:gap-3">
        <div role="group" aria-label="Language" className="flex rounded-full border border-[#e4e3d7] bg-[#f6f2e8] p-1">
          {(['fr','ar','en'] as Language[]).map(lang=><button type="button" key={lang} onClick={()=>setLanguage(lang)} aria-pressed={lang===language}
            className={'min-h-7 rounded-full px-2 text-[10px] font-extrabold transition '+(language===lang?'bg-[#536b3f] text-white shadow-sm':'text-[#718176] hover:bg-white hover:text-[#294b35]')}>{lang.toUpperCase()}</button>)}
        </div>
        {onOpenTracking && <button type="button" onClick={onOpenTracking} aria-label={c.track} title={c.track}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-[#e4e9df] bg-white px-2.5 text-xs font-bold text-[#425a3a] transition hover:border-[#b8cdb9] hover:bg-[#f2f5ed] sm:px-3">
          <PackageCheck size={18}/><span className="hidden xl:inline">{c.track}</span>
        </button>}
        <button type="button" onClick={()=>setIsCartOpen(true)} className="relative flex min-h-10 items-center gap-2 rounded-full bg-[#536b3f] px-3 text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#3d5730] sm:px-4" aria-label={c.cart}>
          <ShoppingCart size={18}/><span className="hidden text-xs font-bold sm:inline">{c.cart}</span>
          {count>0&&<span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d8b88b] px-1 text-[10px] font-black text-[#33472e]">{count}</span>}
        </button>
      </div>
    </div>
    <div className="border-t border-[#eee9dc] bg-[#fffdf7] px-4 pb-2 pt-2 md:hidden">{searchInput()}</div>
    <nav aria-label="Store categories" className="hidden border-t border-[#eee9dc] bg-[#fffdf7] px-4 md:block sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button type="button" onClick={selectAll} className={'shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition '+(!selectedCategory?'bg-[#edf0e3] text-[#294b35]':'text-[#69735e] hover:bg-[#f0eee4]')}>{c.all}</button>
        {visibleCategories.map(cat=><button type="button" key={cat.id} onClick={()=>selectCategory(cat.id)} aria-pressed={selectedCategory===cat.id}
          className={'shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition '+(selectedCategory===cat.id?'bg-[#536b3f] text-white':'text-[#69735e] hover:bg-[#f0eee4] hover:text-[#294b35]')}>{cat.name[language]||cat.name.fr}</button>)}
      </div>
    </nav>
  </header>;
}
