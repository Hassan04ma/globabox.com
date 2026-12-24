import { Search, ShoppingCart, Truck, Menu, Banknote, Headphones, Home, UserRound, Heart, ChevronDown } from 'lucide-react';
import type { Language, CartItem, Category } from '../types';
import type { SocialLinks } from '../storefrontSettings';
import { WHATSAPP_LINK } from '../data';
import { FacebookBrandIcon, InstagramBrandIcon, TikTokBrandIcon, WhatsAppBrandIcon, YouTubeBrandIcon, SnapchatBrandIcon, PinterestBrandIcon } from './BrandIcons';

interface HeaderProps {
 language:Language; setLanguage:(lang:Language)=>void; searchTerm:string; onSearchChange:(term:string)=>void;
 selectedCategory:string; setSelectedCategory:(cat:string)=>void; cart:CartItem[]; setIsCartOpen:(open:boolean)=>void;
 categories?:Category[]; onOpenTracking?:()=>void;
 social?:SocialLinks; wishlistCount?:number; onOpenWishlist?:()=>void;
}
const copy={
 fr:{delivery:'Livraison partout au Maroc',secure:'Paiement à la livraison',support:'Service client WhatsApp',search:'Rechercher un produit…',account:'Mon compte',track:'Suivi de commande',wishlist:'Favoris',cart:'Panier',all:'Toutes les catégories',home:'Accueil',women:'Femmes',men:'Hommes',bags:'Sacs',shoes:'Chaussures',sandals:'Sandales',scarves:'Foulards',glasses:'Lunettes',watches:'Montres',jewelry:'Bijoux',perfumes:'Parfums',social:'Réseaux sociaux',language:'Langue',home_aria:'GLOBABOX — accueil'},
 ar:{delivery:'التوصيل إلى جميع أنحاء المغرب',secure:'الدفع عند الاستلام',support:'خدمة الزبناء عبر واتساب',search:'ابحث عن منتج…',account:'حسابي',track:'تتبع الطلب',wishlist:'المفضلة',cart:'السلة',all:'جميع الأقسام',home:'الرئيسية',women:'نساء',men:'رجال',bags:'حقائب',shoes:'أحذية',sandals:'صنادل',scarves:'أوشحة',glasses:'نظارات',watches:'ساعات',jewelry:'مجوهرات',perfumes:'عطور',social:'شبكات التواصل',language:'اللغة',home_aria:'GLOBABOX — الصفحة الرئيسية'},
 en:{delivery:'Delivery across Morocco',secure:'Cash on delivery',support:'WhatsApp customer service',search:'Search for a product…',account:'My account',track:'Track order',wishlist:'Wishlist',cart:'Cart',all:'All categories',home:'Home',women:'Women',men:'Men',bags:'Bags',shoes:'Shoes',sandals:'Sandals',scarves:'Scarves',glasses:'Eyewear',watches:'Watches',jewelry:'Jewelry',perfumes:'Fragrances',social:'Social media',language:'Language',home_aria:'GLOBABOX — home'}
} as const;

export default function Header({language,setLanguage,searchTerm,onSearchChange,selectedCategory,setSelectedCategory,cart,setIsCartOpen,onOpenTracking,social={},wishlistCount=0,onOpenWishlist}:HeaderProps){
 const c=copy[language],rtl=language==='ar',count=cart.reduce((sum,item)=>sum+item.quantity,0);
 const all=()=>{setSelectedCategory('');onSearchChange('');window.scrollTo({top:0,behavior:'smooth'});};
 const goCategory=(id:string)=>{setSelectedCategory(id);window.requestAnimationFrame(()=>document.getElementById('product-catalog')?.scrollIntoView({behavior:'smooth',block:'start'}));};
 const nav=[{id:'women',label:c.women},{id:'men',label:c.men},{id:'sacs',label:c.bags},{id:'chaussures',label:c.shoes},{id:'sandales',label:c.sandals},{id:'echarpes',label:c.scarves},{id:'lunettes',label:c.glasses},{id:'montres',label:c.watches},{id:'bijoux',label:c.jewelry},{id:'parfums',label:c.perfumes}];
 // Only verified links are displayed: WhatsApp is the store's official number; other networks appear once the owner saves them in the admin.
 const socials=[
  {key:'whatsapp',href:WHATSAPP_LINK,label:'WhatsApp',Icon:WhatsAppBrandIcon},
  {key:'instagram',href:social.instagram,label:'Instagram',Icon:InstagramBrandIcon},
  {key:'facebook',href:social.facebook,label:'Facebook',Icon:FacebookBrandIcon},
  {key:'tiktok',href:social.tiktok,label:'TikTok',Icon:TikTokBrandIcon},
  {key:'snapchat',href:social.snapchat,label:'Snapchat',Icon:SnapchatBrandIcon},
    {key:'pinterest',href:social.pinterest,label:'Pinterest',Icon:PinterestBrandIcon},
    {key:'youtube',href:social.youtube,label:'YouTube',Icon:YouTubeBrandIcon}
 ].filter(s=>!!s.href);
 return <header className="gb-fashion-header sticky top-0 z-50 bg-white" dir={rtl?'rtl':'ltr'}>
  <div className="gb-fashion-topline flex min-h-[38px] items-center justify-between gap-3 px-3 text-[11px] font-medium sm:px-6 sm:text-xs lg:px-10">
   <div className="flex min-w-0 items-center gap-3 sm:gap-6">
    <span className="flex items-center gap-2 whitespace-nowrap"><Truck size={16} className="text-gb-blue" aria-hidden="true"/><span>{c.delivery}</span></span>
    <span className="hidden items-center gap-2 whitespace-nowrap border-s border-[#e4d9c8] ps-5 sm:flex"><Banknote size={16} className="text-gb-green" aria-hidden="true"/>{c.secure}</span>
    <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-2 whitespace-nowrap border-s border-[#e4d9c8] ps-5 hover:text-[#8f6f3c] md:flex"><Headphones size={16} className="text-gb-violet" aria-hidden="true"/>{c.support}</a>
   </div>
   <div className="flex shrink-0 items-center gap-2 sm:gap-4">
    <nav className="hidden items-center gap-2.5 border-e border-[#e4d9c8] pe-4 sm:flex" aria-label={c.social}>
     {socials.map(({key,href,label,Icon})=><a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="rounded-full transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]"><Icon className="h-[18px] w-[18px]"/></a>)}
    </nav>
    <label className="flex items-center gap-1 font-semibold"><span className="sr-only">{c.language}</span>
     <select value={language} onChange={e=>setLanguage(e.target.value as Language)} className="max-w-[96px] cursor-pointer appearance-none bg-transparent py-1 text-[#59483B] outline-none">
      <option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option>
     </select><ChevronDown size={13} aria-hidden="true"/>
    </label>
   </div>
  </div>
  <div className="gb-fashion-middle mx-auto grid min-h-[84px] w-full max-w-[1680px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 sm:min-h-[96px] sm:px-6 lg:px-10">
   <div className="flex min-w-0 items-center gap-1 sm:gap-5">
    <button type="button" onClick={onOpenTracking} aria-label={c.account+' — '+c.track} className="flex h-10 items-center gap-2 px-1 text-[12px] font-semibold text-[#59483B] transition hover:text-[#8f6f3c]"><UserRound size={22} className="text-gb-gold-icon" aria-hidden="true"/><span className="hidden text-start leading-4 sm:block">{c.account}<small className="block text-[10px] font-normal text-[#7d6c5e]">{c.track}</small></span></button>
    <button type="button" onClick={onOpenWishlist} aria-label={c.wishlist+' ('+wishlistCount+')'} className="relative flex h-10 items-center gap-2 px-1 text-[#59483B] transition hover:text-[#8f6f3c]"><Heart size={23} strokeWidth={1.8} fill={wishlistCount>0?'currentColor':'none'} className="text-gb-rose" aria-hidden="true"/><span className="hidden text-[12px] font-semibold lg:inline">{c.wishlist}</span>{wishlistCount>0&&<span key={wishlistCount} className="gb-pop absolute -top-0.5 start-5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#b83a57] px-1 text-[10px] font-bold text-white">{wishlistCount}</span>}</button>
   </div>
   <a href="/" onClick={e=>{e.preventDefault();all();}} aria-label={c.home_aria} className="flex min-w-0 justify-center">
    <img src="/brand/globabox-logo.svg" alt="GLOBABOX" width="300" height="70" className="h-[38px] w-auto max-w-[46vw] object-contain sm:h-[52px] lg:h-[58px]"/>
   </a>
   <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-4">
    <label className="gb-fashion-search hidden h-[44px] w-[min(26vw,380px)] items-center gap-2 overflow-hidden rounded-full border ps-4 lg:flex">
     <input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#9b8b7d]"/>
     <span className="flex h-full w-12 items-center justify-center bg-[#8f6f3c] text-white" aria-hidden="true"><Search size={18}/></span>
    </label>
    <button type="button" onClick={()=>setIsCartOpen(true)} aria-label={c.cart+' ('+count+')'} className="relative flex h-10 items-center gap-2 px-1 text-[#59483B] transition hover:text-[#8f6f3c]"><ShoppingCart size={25} strokeWidth={1.8} className="text-gb-gold-icon" aria-hidden="true"/><span className="hidden text-[12px] font-semibold lg:inline">{c.cart}</span><span key={count} className="gb-pop absolute -top-0.5 start-5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gb-green px-1 text-[10px] font-bold text-white">{count}</span></button>
   </div>
   <div className="col-span-3 pb-3 lg:hidden"><label className="gb-fashion-search flex h-10 items-center gap-3 overflow-hidden rounded-full border ps-4"><Search size={16} className="text-gb-gold-icon" aria-hidden="true"/><input type="search" value={searchTerm} aria-label={c.search} placeholder={c.search} onChange={e=>onSearchChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none"/></label></div>
  </div>
  <nav aria-label={c.all} className="gb-fashion-nav no-scrollbar flex min-h-[52px] w-full items-center overflow-x-auto border-y px-3 py-1.5 text-[12px] font-semibold sm:px-6 lg:px-10 xl:text-[13px] 2xl:text-[14px]">
   {/* w-max + mx-auto: centred when it fits, scrollable from the first item when it does not. */}
   <div className="mx-auto flex w-max items-center gap-1 sm:gap-2">
   <button type="button" onClick={all} className="flex shrink-0 items-center gap-2 rounded-full border border-[#e6dccd] bg-[#F7F3ED] px-4 py-2 text-[#59483B] transition hover:border-[#B89455]"><Menu size={16} aria-hidden="true"/><span>{c.all}</span></button>
   <button type="button" onClick={all} aria-current={!selectedCategory?'page':undefined} className={'flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-2.5 transition xl:px-3 '+(!selectedCategory?'border-[#B89455] text-[#59483B]':'border-transparent text-[#6f5f52] hover:text-[#8f6f3c]')}><Home size={15} aria-hidden="true"/>{c.home}</button>
   {nav.map(({id,label})=><button key={id} type="button" onClick={()=>goCategory(id)} aria-current={selectedCategory===id?'page':undefined} className={'shrink-0 border-b-2 px-2 py-2.5 transition xl:px-3 '+(selectedCategory===id?'border-[#B89455] text-[#59483B]':'border-transparent text-[#6f5f52] hover:text-[#8f6f3c]')}>{label}</button>)}
   </div>
  </nav>
 </header>;
}
