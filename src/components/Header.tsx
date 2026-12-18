import { Search, ShoppingCart, Truck, PackageCheck, Menu, ShieldCheck, Headphones, Home, UserRound, Shirt, BriefcaseBusiness, Footprints, Sun, Gem, Wallet, Tag, Instagram, Facebook, Youtube, Music2, ChevronDown, Flame } from 'lucide-react';
import type { Language, CartItem, Category } from '../types';

interface HeaderProps {
 language:Language; setLanguage:(lang:Language)=>void; searchTerm:string; onSearchChange:(term:string)=>void;
 selectedCategory:string; setSelectedCategory:(cat:string)=>void; cart:CartItem[]; setIsCartOpen:(open:boolean)=>void;
 categories?:Category[]; onOpenTracking?:()=>void;
}
const copy={
 fr:{delivery:'Livraison partout au Maroc',secure:'Paiement sécurisé',support:'Service client 24/7',search:'Rechercher un produit…',account:'Mon compte',track:'Suivi de commande',cart:'Panier',all:'Toutes les catégories',home:'Accueil',women:'Femmes',men:'Hommes',bags:'Sacs',shoes:'Chaussures',sandals:'Sandales',scarves:'Écharpes',accessories:'Accessoires',promos:'Promotions'},
 ar:{delivery:'التوصيل إلى جميع أنحاء المغرب',secure:'دفع آمن',support:'خدمة الزبناء',search:'ابحث عن منتج…',account:'حسابي',track:'تتبع الطلب',cart:'السلة',all:'جميع الأقسام',home:'الرئيسية',women:'نساء',men:'رجال',bags:'حقائب',shoes:'أحذية',sandals:'صنادل',scarves:'أوشحة',accessories:'إكسسوارات',promos:'تخفيضات'},
 en:{delivery:'Delivery across Morocco',secure:'Secure payment',support:'Customer service 24/7',search:'Search for a product…',account:'My account',track:'Track order',cart:'Bag',all:'All categories',home:'Home',women:'Women',men:'Men',bags:'Bags',shoes:'Shoes',sandals:'Sandals',scarves:'Scarves',accessories:'Accessories',promos:'Promotions'}
} as const;
export default function Header({language,setLanguage,searchTerm,onSearchChange,setSelectedCategory,cart,setIsCartOpen,onOpenTracking}:HeaderProps){
 const c=copy[language],rtl=language==='ar',count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const all=()=>{setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});};
 const goCategory=(id:string)=>{setSelectedCategory(id);window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));};
 const nav=[{id:'women',label:c.women,icon:UserRound},{id:'men',label:c.men,icon:Shirt},{id:'sacs',label:c.bags,icon:BriefcaseBusiness},{id:'chaussures',label:c.shoes,icon:Footprints},{id:'sandales',label:c.sandals,icon:Footprints},{id:'echarpes',label:c.scarves,icon:Sun},{id:'accessoires-mode',label:c.accessories,icon:Gem}];
 return <header className="gb-fashion-header fixed inset-x-0 top-0 z-50 bg-white" dir={rtl?'rtl':'ltr'}>
  <div className="gb-fashion-topline flex min-h-[42px] items-center justify-between gap-3 px-3 sm:px-6 lg:px-10">
   <div className="flex min-w-0 items-center gap-3 sm:gap-6 lg:gap-10">
    <span className="flex items-center gap-2 whitespace-nowrap"><Truck size={17}/><span>{c.delivery}</span></span>
    <span className="hidden items-center gap-2 whitespace-nowrap border-s border-white/30 ps-5 sm:flex"><ShieldCheck size={18}/>{c.secure}</span>
    <span className="hidden items-center gap-2 whitespace-nowrap border-s border-white/30 ps-5 md:flex"><Headphones size={18}/>{c.support}</span>
   </div>
   <div className="flex shrink-0 items-center gap-2 sm:gap-4">
    <div className="hidden items-center gap-3 border-e border-white/30 pe-4 text-white/95 sm:flex" aria-label="Social media"><Instagram size={17}/><Facebook size={17}/><Music2 size={17}/><Youtube size={18}/></div>
    <label className="flex items-center gap-1.5 text-[10px] font-semibold sm:text-xs"><span className="sr-only">Language</span><select value={language} onChange={e=>setLanguage(e.target.value as Language)} className="max-w-[90px] cursor-pointer bg-transparent py-1 text-white outline-none"><option className="text-[#07182b]" value="fr">🇫🇷 Français</option><option className="text-[#07182b]" value="ar">العربية</option><option className="text-[#07182b]" value="en">🇬🇧 English</option></select><ChevronDown size={13}/></label>
   </div>
  </div>
  <div className="gb-fashion-middle mx-auto grid min-h-[112px] w-full max-w-[1680px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 sm:px-6 lg:px-10">
   <div className="flex min-w-0 items-center gap-3 sm:gap-7">
    <button type="button" onClick={onOpenTracking} className="hidden items-center gap-2 text-[12px] font-semibold text-[#17283b] transition hover:text-[#b9823d] sm:flex"><UserRound size={22} className="text-[#c89b57]"/><span>{c.account}<small className="block text-[9px] font-normal text-[#697586]">{c.track}</small></span></button>
    <button type="button" onClick={()=>setIsCartOpen(true)} aria-label={c.cart} className="relative hidden h-10 items-center gap-2 text-[#17283b] transition hover:text-[#b9823d] sm:flex"><ShoppingCart size={30} strokeWidth={1.8} className="text-[#c89b57]"/><span className="hidden text-[12px] font-semibold sm:inline">{c.cart}</span><span className="absolute -end-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#07182b] px-1 text-[9px] font-bold text-white">{count}</span></button>
   </div>
   <a href="/" onClick={e=>{e.preventDefault();all();}} aria-label="GLOBABOX — home" className="flex min-w-0 justify-center">
    <img src="/brand/globabox-logo.svg" alt="GLOBABOX — Fashion, Accessories, More" className="h-[68px] w-[225px] max-w-[42vw] object-contain sm:h-[92px] sm:w-[390px] lg:w-[440px]"/>
   </a>
   <div className="flex min-w-0 items-center justify-end">
    <label className="gb-fashion-search hidden h-[46px] w-[min(28vw,380px)] items-center gap-2 overflow-hidden rounded-full border ps-4 md:flex">
     <input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#8a929b]"/>
     <span className="flex h-full w-14 items-center justify-center bg-[#07182b] text-white"><Search size={20}/></span>
    </label>
    <button type="button" onClick={()=>setIsCartOpen(true)} aria-label={c.cart} className="relative flex h-10 w-10 items-center justify-center text-[#07182b] sm:hidden"><ShoppingCart size={23}/><span className="absolute end-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c89b57] px-1 text-[9px] font-bold">{count}</span></button>
   </div>
   <div className="col-span-3 pb-3 md:hidden"><label className="gb-fashion-search flex h-10 items-center gap-3 overflow-hidden rounded-full border ps-4"><Search size={16}/><input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none"/><span className="flex h-full w-12 items-center justify-center bg-[#07182b] text-white"><Search size={17}/></span></label></div>
  </div>
  <nav aria-label="Store categories" className="gb-fashion-nav flex min-h-[58px] w-full items-center gap-1 overflow-x-auto border-y px-3 py-1.5 text-[10px] font-bold sm:justify-between sm:gap-2 sm:px-6 lg:px-10 lg:text-[12px] no-scrollbar">
   <button type="button" onClick={all} className="flex shrink-0 items-center gap-2 rounded-xl bg-[#07182b] px-3 py-3 text-white transition hover:bg-[#17334e] sm:px-4"><Menu size={17}/><span>{c.all}</span><ChevronDown size={13}/></button>
   <button type="button" onClick={all} className="flex shrink-0 items-center gap-2 rounded-lg border-b-2 border-[#c89b57] px-2.5 py-3 text-[#07182b]"><Home size={17}/>{c.home}</button>
   {nav.map(({id,label,icon:Icon})=><button key={id} type="button" onClick={()=>goCategory(id)} className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-3 text-[#17283b] transition hover:bg-[#f7f2e9] hover:text-[#a87332]"><Icon size={16}/><span>{label}</span><ChevronDown size={11}/></button>)}
   <button type="button" onClick={()=>goCategory('accessoires-mode')} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#f3e6cf] px-3 py-3 text-[#07182b] transition hover:bg-[#e7d0a7]"><Flame size={16}/>{c.promos}</button>
  </nav>
 </header>;
}