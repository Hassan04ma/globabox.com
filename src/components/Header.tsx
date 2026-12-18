import { Search, ShoppingCart, Truck, PackageCheck, Menu, ShieldCheck, Headphones, Home, UserRound, Shirt, BriefcaseBusiness, Footprints, Sun, Gem, Wallet, Tag } from 'lucide-react';
import type { Language, CartItem, Category } from '../types';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';

interface HeaderProps {
 language:Language; setLanguage:(lang:Language)=>void; searchTerm:string; onSearchChange:(term:string)=>void;
 selectedCategory:string; setSelectedCategory:(cat:string)=>void; cart:CartItem[]; setIsCartOpen:(open:boolean)=>void;
 categories?:Category[]; onOpenTracking?:()=>void;
}
const copy={
 fr:{delivery:'LIVRAISON AU MAROC',secure:'PAIEMENT À LA RÉCEPTION',support:'SERVICE CLIENT',search:'Rechercher un produit…',track:'Suivi de commande',cart:'Panier',all:'Toutes les catégories',home:'Accueil'},
 ar:{delivery:'التوصيل داخل المغرب',secure:'الدفع عند الاستلام',support:'خدمة الزبناء',search:'ابحث عن منتج…',track:'تتبع الطلب',cart:'السلة',all:'جميع الأقسام',home:'الرئيسية'},
 en:{delivery:'DELIVERY ACROSS MOROCCO',secure:'CASH ON DELIVERY',support:'CUSTOMER SUPPORT',search:'Search for a product…',track:'Track order',cart:'Bag',all:'All categories',home:'Home'}
} as const;
const departmentIcons:Record<string,any>={women:UserRound,men:Shirt,sacs:BriefcaseBusiness,chaussures:Footprints,sandales:Footprints,echarpes:Sun,'accessoires-mode':Gem,portefeuilles:Wallet};
export default function Header({language,setLanguage,searchTerm,onSearchChange,setSelectedCategory,cart,setIsCartOpen,onOpenTracking}:HeaderProps){
 const c=copy[language],rtl=language==='ar',count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const all=()=>{setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});};
 const goCategory=(id:string)=>{setSelectedCategory(id);window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));};
 return <header className="gb-fashion-header fixed inset-x-0 top-0 z-50 bg-white" dir={rtl?'rtl':'ltr'}>
  <div className="gb-fashion-topline flex min-h-[34px] items-center justify-between gap-3 px-3 text-[9px] font-semibold sm:px-6 sm:text-[10px] lg:px-10">
   <span className="flex items-center gap-2"><Truck size={15}/>{c.delivery}</span>
   <span className="hidden items-center gap-2 sm:flex"><ShieldCheck size={15}/>{c.secure}</span>
   <span className="hidden items-center gap-2 md:flex"><Headphones size={15}/>{c.support}</span>
   <label className="flex items-center gap-1.5"><span className="sr-only">Language</span><select value={language} onChange={e=>setLanguage(e.target.value as Language)} className="cursor-pointer bg-transparent py-1 text-[10px] font-bold text-white outline-none"><option className="text-[#07182b]" value="fr">🇫🇷 Français</option><option className="text-[#07182b]" value="ar">العربية</option><option className="text-[#07182b]" value="en">🇬🇧 English</option></select></label>
  </div>
  <div className="mx-auto grid min-h-[82px] w-full max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 sm:px-6 lg:px-10">
   <div className="flex min-w-0 items-center gap-2 sm:gap-5">
    <button type="button" onClick={all} aria-label={c.home} className="flex h-10 w-9 items-center justify-center rounded-lg text-[#07182b] transition hover:bg-[#f5f0e7] md:hidden"><Menu size={21}/></button>
    {onOpenTracking&&<button type="button" onClick={onOpenTracking} className="hidden items-center gap-2 text-[11px] font-semibold text-[#17283b] transition hover:text-[#b9823d] sm:flex"><PackageCheck size={18}/><span>{c.track}</span></button>}
    <button type="button" onClick={()=>setIsCartOpen(true)} aria-label={c.cart} className="relative flex h-10 items-center gap-2 text-[#17283b] transition hover:text-[#b9823d]"><ShoppingCart size={22} strokeWidth={1.8}/><span className="hidden text-[11px] font-semibold sm:inline">{c.cart}</span>{count>0&&<span className="absolute -end-2 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#c89b57] px-1 text-[9px] font-bold text-[#07182b]">{count}</span>}</button>
   </div>
   <a href="/" onClick={e=>{e.preventDefault();all();}} aria-label="GLOBABOX — home" className="flex min-w-0 justify-center">
    <img src="/brand/globabox-logo.svg" alt="GLOBABOX — Fashion, Accessories, More" className="h-[58px] w-[190px] max-w-[42vw] object-contain sm:h-[70px] sm:w-[310px] lg:w-[370px]"/>
   </a>
   <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
    <label className="gb-fashion-search hidden h-11 w-[min(28vw,360px)] items-center gap-2 rounded-full border px-4 md:flex">
     <input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#8a929b]"/>
     <Search size={18} className="shrink-0"/>
    </label>
    <button type="button" onClick={()=>setLanguage(language==='fr'?'ar':language==='ar'?'en':'fr')} aria-label="Change language" className="hidden rounded-full border border-[#e9e1d4] px-3 py-2 text-[10px] font-bold text-[#17283b] hover:border-[#c89b57] md:block">{language.toUpperCase()}</button>
   </div>
   <div className="col-span-3 md:hidden">
    <label className="gb-fashion-search flex h-10 items-center gap-3 rounded-full border px-4">
     <Search size={16}/><input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#8a929b]"/>
    </label>
   </div>
  </div>
  <nav aria-label="Store categories" className="gb-fashion-nav flex min-h-[48px] w-full items-center gap-1 overflow-x-auto border-y px-3 py-1.5 text-[10px] font-bold sm:justify-center sm:gap-2 sm:px-5 sm:text-[11px] no-scrollbar">
   <button type="button" onClick={all} className="flex shrink-0 items-center gap-2 rounded-lg bg-[#07182b] px-3 py-2.5 text-white transition hover:bg-[#17334e]"><Menu size={15}/><span>{c.all}</span></button>
   <button type="button" onClick={all} className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2.5 text-[#17283b] transition hover:bg-[#f7f2e9] hover:text-[#a87332]"><Home size={15}/>{c.home}</button>
   {STORE_DEPARTMENTS.map(category=>{const Icon=departmentIcons[category.id]||Tag;return <button key={category.id} type="button" onClick={()=>goCategory(category.id)} className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2.5 text-[#17283b] transition hover:bg-[#f7f2e9] hover:text-[#a87332]"><Icon size={15}/><span>{category.name[language]||category.name.fr}</span></button>;})}
  </nav>
 </header>;
}
