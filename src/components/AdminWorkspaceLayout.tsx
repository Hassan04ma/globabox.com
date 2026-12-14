import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight, BarChart3, ChevronRight,
  ClipboardList, Command, ExternalLink, LayoutDashboard, Users,
  LogOut, Menu, Package, Plus, Search, Store,
  Tags, Truck, MessageSquareText
} from 'lucide-react';
import '../adminPlatform.css';

type AdminTab='dashboard'|'orders'|'customers'|'products'|'categories'|'reviews'|'marketing';
interface Props{
 language:'ar'|'fr'|'en';
 activeTab:AdminTab; onTabChange:(tab:AdminTab)=>void;
 onClose:()=>void;onLogout:()=>void;
 ordersCount:number;pendingOrders:number;productsCount:number;categoriesCount:number;customersCount:number;
 databaseReady:boolean|undefined; showProductAction:boolean;
 onNewProduct:()=>void; onPrepareProduct:()=>void;
 onPendingOrders:()=>void;onRefreshOrders:()=>void;isRefreshing:boolean;
 children:ReactNode;
}
const navigation=[
 {id:'dashboard' as const,label:'Vue d’ensemble',description:'Activité et indicateurs',icon:LayoutDashboard,group:'VOTRE BOUTIQUE'},
 {id:'orders' as const,label:'Commandes',description:'Suivi et traitement',icon:ClipboardList,group:'VENTES'},
 {id:'customers' as const,label:'Clients',description:'Historique et fidélité',icon:Users,group:'VENTES'},
 {id:'products' as const,label:'Produits',description:'Catalogue et inventaire',icon:Package,group:'VENTES'},
 {id:'categories' as const,label:'Collections',description:'Rayons et catégories',icon:Tags,group:'VENTES'},
 {id:'reviews' as const,label:'Avis clients',description:'Modération avant publication',icon:MessageSquareText,group:'VENTES'},
 {id:'marketing' as const,label:'Marketing',description:'Pixels et acquisition',icon:BarChart3,group:'CROISSANCE'}
];
const subtitles:Record<AdminTab,string>={
 dashboard:'Vue globale de votre activité commerciale',
 orders:'Consultez, confirmez et suivez les commandes clients',
 customers:'Retrouvez les clients à partir de leurs commandes et de leur historique',
 products:'Gérez vos fiches, vos prix et vos disponibilités',
 categories:'Organisez les rayons et la navigation de la boutique',
 reviews:'Approuvez ou refusez les avis avant leur publication',
 marketing:'Configurez les outils de mesure et de publicité'
};
export default function AdminWorkspaceLayout({
 language,activeTab,onTabChange,onClose,onLogout,ordersCount,pendingOrders,productsCount,
 categoriesCount,customersCount,databaseReady,showProductAction,onNewProduct,onPendingOrders,children
}:Props){
 const copy=language==='ar'?{
 groups:['متجرك','المبيعات','النمو'],
 labels:{reviews:'آراء العملاء',dashboard:'نظرة عامة',orders:'الطلبات',customers:'العملاء',products:'المنتجات',categories:'التصنيفات',marketing:'التسويق'},
 descriptions:{reviews:'المراجعة قبل النشر',dashboard:'نشاط المتجر والمؤشرات',orders:'تتبع ومعالجة الطلبات',customers:'سجل العملاء والوفاء',products:'الكتالوج والمخزون',categories:'الأقسام والتصنيفات',marketing:'القياس والإعلانات'},
 subtitles:{reviews:'وافق على الآراء أو ارفضها قبل نشرها',dashboard:'نظرة شاملة على نشاطك التجاري',orders:'راجع طلبات العملاء وأكدها وتابع توصيلها',customers:'بيانات العملاء المستخرجة من الطلبات',products:'أدر المنتجات والأسعار والتوفر',categories:'نظم أقسام المتجر وتصفحه',marketing:'إعداد أدوات القياس والإعلانات'},
 store:'متجري',admin:'إدارة المتجر',quick:'بحث سريع في الأقسام…',quickTitle:'التنقل السريع',noResults:'لا توجد نتائج',db:['قاعدة البيانات متصلة','يجب التحقق من قاعدة البيانات','لم يتم التحقق من القاعدة'],view:'عرض المتجر',newProduct:'منتج جديد',toProcess:'طلبات قيد المعالجة',secure:'جلسة آمنة',administrator:'المسؤول',logout:'تسجيل الخروج',shipping:'التوصيل اليدوي',nonePending:'لا توجد طلبات تنتظر المعالجة',attention:'طلب يحتاج إلى متابعة',openOrders:'فتح الطلبات',merchant:'مساحة التاجر',menu:'فتح القائمة',closeMenu:'إغلاق القائمة'
}:language==='en'?{
 groups:['YOUR STORE','SALES','GROWTH'],
 labels:{reviews:'Reviews',dashboard:'Overview',orders:'Orders',customers:'Customers',products:'Products',categories:'Collections',marketing:'Marketing'},
 descriptions:{reviews:'Moderate before publishing',dashboard:'Store activity and metrics',orders:'Track and process orders',customers:'Customer history and loyalty',products:'Catalog and inventory',categories:'Store departments and navigation',marketing:'Analytics and advertising'},
 subtitles:{reviews:'Approve or reject reviews before they are published',dashboard:'A complete view of your store activity',orders:'Review, confirm and track customer orders',customers:'Customer records derived from orders',products:'Manage product listings, prices and availability',categories:'Organize your store departments',marketing:'Configure analytics and advertising tools'},
 store:'My store',admin:'STORE ADMIN',quick:'Search sections…',quickTitle:'QUICK NAVIGATION',noResults:'No results found',db:['Database connected','Database needs checking','Database not verified'],view:'View store',newProduct:'New product',toProcess:'Orders to process',secure:'Secure session',administrator:'Administrator',logout:'Log out',shipping:'Manual shipping',nonePending:'No orders need attention.',attention:'order(s) need attention.',openOrders:'Open orders',merchant:'Merchant workspace',menu:'Open menu',closeMenu:'Close menu'
}:{
 groups:['VOTRE BOUTIQUE','VENTES','CROISSANCE'],
 labels:{reviews:'Avis clients',dashboard:'Vue d’ensemble',orders:'Commandes',customers:'Clients',products:'Produits',categories:'Collections',marketing:'Marketing'},
 descriptions:{reviews:'Modération avant publication',dashboard:'Activité et indicateurs',orders:'Suivi et traitement',customers:'Historique et fidélité',products:'Catalogue et inventaire',categories:'Rayons et catégories',marketing:'Pixels et acquisition'},
 subtitles:{reviews:'Approuvez ou refusez les avis avant leur publication',dashboard:'Vue globale de votre activité commerciale',orders:'Consultez, confirmez et suivez les commandes clients',customers:'Retrouvez les clients à partir de leurs commandes et de leur historique',products:'Gérez vos fiches, vos prix et vos disponibilités',categories:'Organisez les rayons et la navigation de la boutique',marketing:'Configurez les outils de mesure et de publicité'},
 store:'Ma boutique',admin:'COMMERCE ADMIN',quick:'Rechercher une section…',quickTitle:'NAVIGATION RAPIDE',noResults:'Aucun résultat.',db:['Base connectée','Base à vérifier','Base non vérifiée'],view:'Voir la boutique',newProduct:'Nouveau produit',toProcess:'À traiter',secure:'Session sécurisée',administrator:'Administrateur',logout:'Déconnexion',shipping:'Expédition manuelle',nonePending:'Aucune commande à traiter.',attention:'commande(s) nécessitent votre attention.',openOrders:'Ouvrir les commandes',merchant:'Espace marchand',menu:'Ouvrir le menu',closeMenu:'Fermer le menu'
};
 const localizedNavigation=navigation.map(item=>({...item,label:copy.labels[item.id],description:copy.descriptions[item.id],group:item.group===navigation[0].group?copy.groups[0]:item.group===navigation[1].group?copy.groups[1]:copy.groups[2]}));
 const localizedSubtitles=copy.subtitles;
 const [mobileOpen,setMobileOpen]=useState(false);
 const [query,setQuery]=useState('');
 const [searchOpen,setSearchOpen]=useState(false);
 const searchRef=useRef<HTMLInputElement>(null);
 const isStaging=typeof window!=='undefined'&&
  (window.location.hostname.startsWith('test.')||window.location.hostname.includes('staging')||window.location.hostname.includes('admin-rebuild'));
 const current=localizedNavigation.find(item=>item.id===activeTab)||localizedNavigation[0];
 const filtered=useMemo(()=>localizedNavigation.filter(item=>(item.label+' '+item.description+' '+item.group).toLowerCase().includes(query.toLowerCase())),[query,language]);
 const count=(id:AdminTab)=>id==='orders'?ordersCount:id==='customers'?customersCount:id==='products'?productsCount:id==='categories'?categoriesCount:null;
 const select=(id:AdminTab)=>{onTabChange(id);setMobileOpen(false);setSearchOpen(false);setQuery('');};
 useEffect(()=>{
  const content=document.getElementById('gb-admin-content');
  if(content)content.scrollTo({top:0,left:0,behavior:'auto'});
  requestAnimationFrame(()=>content?.focus({preventScroll:true}));
 },[activeTab]);
 useEffect(()=>{
  const listener=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchRef.current?.focus();setSearchOpen(true);}
   if(event.key==='Escape'){setMobileOpen(false);setSearchOpen(false);}
  };
  window.addEventListener('keydown',listener);
  return()=>window.removeEventListener('keydown',listener);
 },[]);
 const sidebar=<div className="flex h-full min-h-0 bg-white text-[#30445a]">
  <div className="flex w-[72px] shrink-0 flex-col items-center gap-2 border-e border-[#e7e5e4] bg-white py-4 text-[#171717] shadow-[inset_3px_0_0_#f97316]">
   <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[#e7e5e4] bg-white text-[#171717]"><img src="/brand/globabox-mark.svg" alt="GLOBABOX" className="h-7 w-7 object-contain"/></div>
   {localizedNavigation.map(item=>{const Icon=item.icon;const active=activeTab===item.id;return <button key={item.id} type="button" onClick={()=>select(item.id)} aria-label={item.label} title={item.label} aria-current={active?'page':undefined} className={'flex h-11 w-11 items-center justify-center rounded-xl transition '+(active?'bg-[#fff7ed] text-[#ea580c] ring-1 ring-[#fdba74]':'text-[#57534e] hover:bg-[#f5f5f4] hover:text-[#171717]')}><Icon size={19}/></button>;})}
   <div className="mt-auto flex flex-col gap-2">
    <button type="button" onClick={onLogout} aria-label={copy.logout} title={copy.logout} className="flex h-11 w-11 items-center justify-center rounded-xl text-[#57534e] hover:bg-[#f5f5f4] hover:text-[#171717]"><LogOut size={19}/></button>
   </div>
  </div>
  <div className="flex min-w-0 flex-1 flex-col">
   <div className="border-b border-[#e9edf2] px-3 py-3">
    <div className="flex items-center gap-3 rounded-lg bg-[#f7f8fa] px-3 py-3">
     <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f5f5f4] text-[#171717]"><Store size={18}/></span>
     <span className="min-w-0"><span className="block truncate text-xs font-bold text-[#263b52]">{copy.store}</span><span className="mt-0.5 block text-[10px] text-[#8291a2]">GLOBABOX · Maroc</span></span>
    </div>
   </div>
   <nav aria-label={copy.quickTitle} className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
    {copy.groups.map(group=><section key={group} className="mb-5">
     <p className="mb-2 px-3 text-[9px] font-extrabold tracking-[.16em] text-[#9aa7b5]">{group}</p>
     <div className="space-y-1">{localizedNavigation.filter(item=>item.group===group).map(item=>{
      const Icon=item.icon,active=activeTab===item.id,n=count(item.id);
      return <button key={item.id} type="button" onClick={()=>select(item.id)} aria-current={active?'page':undefined} className={'group flex min-h-[43px] w-full items-center gap-3 rounded-lg px-3 text-start transition '+(active?'bg-[#fff7ed] text-[#171717] font-bold shadow-[inset_3px_0_0_#f97316]':'text-[#57534e] hover:bg-[#fafaf9] hover:text-[#171717]')}>
       <Icon size={17}/><span className="min-w-0 flex-1 text-[12px] font-semibold">{item.label}</span>
       {n!==null&&<span className={'min-w-6 rounded-md px-1.5 py-1 text-center text-[10px] font-extrabold '+(active?'bg-[#f97316] text-[#171717]':'bg-[#f5f5f4] text-[#57534e]')}>{n}</span>}
      </button>;
     })}</div>
    </section>)}
    <div className="mx-1 mt-5 rounded-lg border border-[#e7e5e4] bg-[#f5f5f4] p-3">
     <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#171717]"><Truck size={15}/>{copy.shipping}</div>
     <p className="mt-2 text-[10px] leading-5 text-[#7d8794]">{pendingOrders===0?copy.nonePending:pendingOrders+' '+copy.attention}</p>
     <button type="button" onClick={()=>{onPendingOrders();setMobileOpen(false);}} className="mt-2 text-[10px] font-bold text-[#171717] underline underline-offset-4">{copy.openOrders}</button>
    </div>
   </nav>
   <div className="shrink-0 border-t border-[#e9edf2] p-3">
    <div className="flex items-center gap-3 rounded-lg px-2 py-1">
     <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f5f5f4] text-[11px] font-black text-[#171717]">GB</span>
     <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-[#34465b]">{copy.administrator}</span><span className="mt-0.5 block text-[10px] text-[#93a0ae]">{copy.secure}</span></span>
     <button type="button" onClick={onLogout} aria-label={copy.logout} title={copy.logout} className="rounded-lg p-2 text-[#8190a0] hover:bg-[#f5f5f4] hover:text-[#171717]"><LogOut size={17}/></button>
    </div>
   </div>
  </div>
 </div>;
 return <div dir={language==='ar'?'rtl':'ltr'} lang={language} className="gb-admin-platform fixed inset-0 z-[80] flex h-[100dvh] min-h-0 overflow-hidden bg-[#f3f5f8] text-[#263b52]">
  <aside className="hidden h-full w-[344px] shrink-0 lg:block">{sidebar}</aside>
  {mobileOpen&&<div className="fixed inset-0 z-[110] bg-[#171717]/65 backdrop-blur-[2px] lg:hidden" onMouseDown={()=>setMobileOpen(false)}>
   <aside role="dialog" aria-modal="true" aria-label="القائمة الرئيسية" className="h-full w-[min(94vw,360px)] shadow-2xl" onMouseDown={event=>event.stopPropagation()}>{sidebar}</aside>
  </div>}
  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
   <header className="z-30 flex min-h-[72px] shrink-0 items-center justify-between gap-3 border-b border-[#e7e5e4] bg-white px-4 sm:px-6 xl:px-8">
    <div className="flex min-w-0 items-center gap-3">
     <button type="button" onClick={()=>setMobileOpen(true)} aria-label={copy.menu} className="rounded-xl border border-[#e7e5e4] p-2 text-[#171717] hover:bg-[#f5f5f4] lg:hidden"><Menu size={19}/></button>
     <div className="min-w-0"><div className="flex items-center gap-2 text-[11px] text-[#78716c]"><span className="hidden sm:inline">{copy.merchant}</span><ChevronRight size={13} className="hidden sm:inline"/><span className="truncate font-bold text-[#171717]">{current.label}</span></div></div>
     {isStaging&&<span className="hidden rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-black tracking-[.12em] text-amber-800 sm:inline-flex">ENVIRONNEMENT TEST</span>}
    </div>
    <div className="flex shrink-0 items-center gap-2">
     <div className="relative hidden md:block">
      <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#78716c]"/>
      <input ref={searchRef} type="search" value={query} onFocus={()=>setSearchOpen(true)} onBlur={()=>window.setTimeout(()=>setSearchOpen(false),120)} onChange={event=>setQuery(event.target.value)} placeholder={copy.quick} aria-label={copy.quick} className="h-10 w-[220px] rounded-xl border border-[#e7e5e4] bg-[#fafaf9] ps-9 pe-14 text-[11px] outline-none focus:border-[#78716c] xl:w-[260px]"/>
      <kbd className="absolute end-2 top-1/2 -translate-y-1/2 rounded border border-[#e7e5e4] bg-white px-1.5 py-0.5 text-[9px] text-[#78716c]"><Command size={10} className="inline"/> K</kbd>
      {searchOpen&&<div className="absolute end-0 top-12 z-50 w-[300px] overflow-hidden rounded-xl border border-[#e7e5e4] bg-white p-2 shadow-xl"><p className="px-3 py-2 text-[9px] font-black tracking-[.16em] text-[#78716c]">{copy.quickTitle}</p>{filtered.map(item=><button key={item.id} type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>select(item.id)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-xs font-bold text-[#171717] hover:bg-[#f5f5f4]"><item.icon size={16}/>{item.label}<ChevronRight size={13} className="ms-auto"/></button>)}{filtered.length===0&&<p className="px-3 py-4 text-xs text-[#78716c]">{copy.noResults}</p>}</div>}
     </div>
     <span className={'hidden items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold lg:inline-flex '+(databaseReady===true?'bg-[#f5f5f4] text-[#26734c]':databaseReady===false?'bg-amber-50 text-amber-800':'bg-[#f5f5f4] text-[#77857d]')}><span className={'h-1.5 w-1.5 rounded-full '+(databaseReady===true?'bg-[#35a36b]':databaseReady===false?'bg-amber-500':'bg-[#78716c]')}/>{databaseReady===true?copy.db[0]:databaseReady===false?copy.db[1]:copy.db[2]}</span>
     <a href="/" target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-2 rounded-xl border border-[#e7e5e4] px-3 text-[11px] font-bold text-[#171717] hover:bg-[#f5f5f4]"><ExternalLink size={15}/><span className="hidden xl:inline">{copy.view}</span></a>
     
    </div>
   </header>
   <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <section className="flex shrink-0 flex-col justify-between gap-4 border-b border-[#e7e5e4] bg-white px-5 py-5 sm:flex-row sm:items-center sm:px-7 xl:px-9">
     <div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[.2em] text-[#78716c]">GLOBABOX / {copy.admin}</p><h1 className="mt-1 text-[25px] font-black tracking-[-.04em] text-[#171717] sm:text-[29px]">{current.label}</h1><p className="mt-1 text-[11px] text-[#78716c]">{localizedSubtitles[activeTab]}</p></div>
     <div className="flex flex-wrap items-center gap-2">
      {showProductAction&&(activeTab==='dashboard'||activeTab==='products')&&<button type="button" onClick={onNewProduct} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#171717] px-4 text-[11px] font-extrabold text-white shadow-sm hover:bg-[#171717]"><Plus size={16}/>{copy.newProduct}</button>}
      {activeTab==='orders'&&<button type="button" onClick={onPendingOrders} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#e7e5e4] bg-white px-4 text-[11px] font-bold text-[#171717] hover:bg-[#f5f5f4]"><ClipboardList size={15}/>{copy.toProcess} {pendingOrders>0?'('+pendingOrders+')':''}</button>}
     </div>
    </section>
    <main id="gb-admin-content" tabIndex={-1} aria-label="Contenu de l’administration" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-[#f5f5f4] focus:outline-none">
     <div className="mx-auto w-full max-w-[1680px]">{children}</div>
    </main>
   </div>
  </div>
 </div>;
}
