import { Search, ShoppingCart, Truck, PackageCheck, ArrowUpRight, Menu } from 'lucide-react';
import type { Language, CartItem, Category } from '../types';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';

interface HeaderProps {
 language:Language; setLanguage:(lang:Language)=>void; searchTerm:string; onSearchChange:(term:string)=>void;
 selectedCategory:string; setSelectedCategory:(cat:string)=>void; cart:CartItem[]; setIsCartOpen:(open:boolean)=>void;
 categories?:Category[]; onOpenTracking?:()=>void;
}
const copy={
 fr:{delivery:'LIVRAISON AU MAROC · PAIEMENT À LA RÉCEPTION',search:'Rechercher une pièce, un accessoire…',track:'Suivi',cart:'Panier',all:'Accueil'},
 ar:{delivery:'أناقة مختارة · التوصيل داخل المغرب والدفع عند الاستلام',search:'ابحث عن قطعة أو إكسسوار…',track:'تتبع الطلب',cart:'السلة',all:'الرئيسية'},
 en:{delivery:'CURATED STYLE · DELIVERY ACROSS MOROCCO',search:'Search pieces and accessories…',track:'Track order',cart:'Bag',all:'Home'}
} as const;
export default function Header({language,setLanguage,searchTerm,onSearchChange,setSelectedCategory,cart,setIsCartOpen,onOpenTracking}:HeaderProps){
 const c=copy[language],rtl=language==='ar',count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const all=()=>{setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});};
 return <header className="gb-fashion-header fixed inset-x-0 top-0 z-50 bg-white/95 backdrop-blur-xl" dir={rtl?'rtl':'ltr'}>
  <div className="gb-fashion-topline flex min-h-8 items-center justify-center px-3 text-center text-[9px] font-semibold tracking-[.12em] sm:text-[10px]">{c.delivery}</div>
  <div className="mx-auto grid min-h-[76px] w-full max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-7 lg:px-10">
   <div className="flex min-w-0 items-center gap-3">
    <button type="button" onClick={all} aria-label={c.all} className="flex h-10 w-10 items-center justify-center text-[#293747] transition hover:bg-[#eef2f5] md:hidden"><Menu size={20}/></button>
    <a href="/" onClick={e=>{e.preventDefault();all();}} aria-label="GLOBABOX — home" className="shrink-0">
     <img src="/brand/globabox-logo.svg" alt="GLOBABOX" className="h-9 w-[112px] object-contain sm:h-11 sm:w-[150px] lg:w-[172px]"/>
    </a>
   </div>
   <div className="hidden w-[min(42vw,470px)] md:block">
    <label className="gb-fashion-search flex h-11 items-center gap-3 border-b px-2">
     <Search size={17} className="shrink-0"/><input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#929ba5]"/>
    </label>
   </div>
   <div className="flex items-center justify-self-end gap-1.5 sm:gap-3">
    {onOpenTracking&&<button type="button" onClick={onOpenTracking} aria-label={c.track} title={c.track} className="flex h-10 items-center gap-2 px-2 text-[11px] font-semibold text-[#4b5866] transition hover:text-[#17283b] sm:px-3"><PackageCheck size={18}/><span className="hidden lg:inline">{c.track}</span></button>}
    <div role="group" aria-label="Language" className="flex items-center gap-0.5 border-e border-[#e3e8ed] pe-2 sm:pe-3">
     {(['fr','ar','en'] as Language[]).map(lang=><button type="button" key={lang} onClick={()=>setLanguage(lang)} aria-pressed={lang===language} className={'rounded-sm px-1.5 py-2 text-[9px] font-bold tracking-wide transition '+(language===lang?'bg-[#e9eef3] text-[#17283b]':'text-[#8b949e] hover:text-[#17283b]')}>{lang.toUpperCase()}</button>)}
    </div>
    <button type="button" onClick={()=>setIsCartOpen(true)} aria-label={c.cart} className="relative flex h-10 items-center gap-2 px-2 text-[#17283b] transition hover:text-[#73869a] sm:px-3"><ShoppingCart size={19} strokeWidth={1.7}/><span className="hidden text-[11px] font-semibold sm:inline">{c.cart}</span>{count>0&&<span className="absolute -end-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#17283b] px-1 text-[9px] font-bold text-white">{count}</span>}</button>
   </div>
   <div className="col-span-3 md:hidden"><label className="gb-fashion-search flex h-10 items-center gap-3 border-b px-2"><Search size={16}/><input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#929ba5]"/></label></div>
  </div>
  <nav aria-label="Store categories" className="gb-fashion-nav flex w-full items-center justify-start gap-6 overflow-x-auto border-y px-4 py-3 text-[10px] font-semibold tracking-[.08em] no-scrollbar sm:justify-center sm:gap-8 sm:px-6 sm:text-[11px]">
   <button type="button" onClick={all} className="shrink-0 whitespace-nowrap">{c.all}</button>
   {STORE_DEPARTMENTS.map(category=><button key={category.id} type="button" onClick={()=>{setSelectedCategory(category.id);window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));}} className="shrink-0 whitespace-nowrap">{category.name[language]||category.name.fr}</button>)}
  </nav>
 </header>;
}
