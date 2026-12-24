import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight, BarChart3, ChevronRight,
  ClipboardList, Command, ExternalLink, LayoutDashboard, Users,
  LogOut, Menu, Package, Plus, Search, Store,
  Tags, Truck, Images, Star, PhoneCall, ShieldCheck, History } from 'lucide-react';
import { ERP_NAV } from './erp/nav';
import '../adminPlatform.css';

type AdminTab=string;
interface Props{
 language:'ar'|'fr'|'en';
 activeTab:AdminTab; onTabChange:(tab:AdminTab)=>void;
 onClose:()=>void;onLogout:()=>void;
 ordersCount:number;pendingOrders:number;productsCount:number;categoriesCount:number;customersCount:number;
 databaseReady:boolean|undefined; showProductAction:boolean;
 onNewProduct:()=>void; onPrepareProduct:()=>void;
 onPendingOrders:()=>void;onRefreshOrders:()=>void;isRefreshing:boolean;
 children:ReactNode;
 /** Permissions of the signed-in employee: only permitted sections are shown (the server enforces them too). */
 permissions:string[]; userName:string;
}
const navigation=[
 {id:'dashboard' as const,label:'Tableau de bord',description:'Activité et indicateurs',icon:LayoutDashboard,g:0,perm:'dashboard.view'},
 {id:'orders' as const,label:'Commandes',description:'Suivi et traitement',icon:ClipboardList,g:1,perm:'orders.view'},
 {id:'confirmation' as const,label:'Confirmation',description:'Appels et validation',icon:PhoneCall,g:1,perm:'confirmation.view'},
 {id:'customers' as const,label:'Clients',description:'Historique et fidélité',icon:Users,g:1,perm:'customers.view'},
 {id:'products' as const,label:'Produits',description:'Catalogue et inventaire',icon:Package,g:2,perm:'products.view'},
 {id:'categories' as const,label:'Catégories',description:'Rayons et catégories',icon:Tags,g:2,perm:'categories.view'},
 {id:'reviews' as const,label:'Avis clients',description:'Modération et page d’accueil',icon:Star,g:2,perm:'reviews.view'},
 {id:'storefront' as const,label:'Vitrine',description:'Slider et réseaux sociaux',icon:Images,g:3,perm:'storefront.view'},
 {id:'marketing' as const,label:'Marketing',description:'Pixels et acquisition',icon:BarChart3,g:3,perm:'marketing.view'},
 ...ERP_NAV,
 {id:'team' as const,label:'Équipe et permissions',description:'Comptes, rôles, accès',icon:ShieldCheck,g:4,perm:'staff.view'},
 {id:'activity' as const,label:'Journal d’activité',description:'Qui a fait quoi',icon:History,g:4,perm:'audit.view'}
];
const subtitles:Record<AdminTab,string>={
 confirmation:'Appelez les clients, confirmez les commandes et suivez les rappels',
 team:'Invitez l’équipe, attribuez les rôles et contrôlez les accès',
 activity:'Actions sensibles : qui, quoi, quand',
 dashboard:'Vue globale de votre activité commerciale',
 orders:'Consultez, confirmez et suivez les commandes clients',
 customers:'Retrouvez les clients à partir de leurs commandes et de leur historique',
 products:'Gérez vos fiches, vos prix et vos disponibilités',
 categories:'Organisez les rayons et la navigation de la boutique',
 reviews:'Modérez les avis clients et choisissez ceux de la page d’accueil',
 storefront:'Diapositives de la page d’accueil et liens sociaux officiels',
 marketing:'Configurez les outils de mesure et de publicité'
};
export default function AdminWorkspaceLayout({
 language,activeTab,onTabChange,onClose,onLogout,ordersCount,pendingOrders,productsCount,
 categoriesCount,customersCount,databaseReady,showProductAction,onNewProduct,onPendingOrders,children,permissions,userName
}:Props){
 const copy=language==='ar'?{
 groups:['متجرك','المبيعات','الكتالوج','النمو','الإدارة'],
 labels:{confirmation:'التأكيد',team:'الفريق والصلاحيات',activity:'سجل النشاط',dashboard:'نظرة عامة',orders:'الطلبات',customers:'العملاء',products:'المنتجات',categories:'التصنيفات',reviews:'آراء الزبناء',storefront:'واجهة المتجر',marketing:'التسويق'},
 descriptions:{confirmation:'المكالمات والتأكيد',team:'الحسابات والأدوار',activity:'شكون دار شنو',reviews:'المراجعة والصفحة الرئيسية',dashboard:'نشاط المتجر والمؤشرات',orders:'تتبع ومعالجة الطلبات',customers:'سجل العملاء والوفاء',products:'الكتالوج والمخزون',categories:'الأقسام والتصنيفات',storefront:'الشرائح والشبكات الاجتماعية',marketing:'القياس والإعلانات'},
 subtitles:{confirmation:'عيط للزبناء، أكد الطلبات وتابع إعادة الاتصال',team:'زيد أعضاء الفريق، حدد الأدوار وراقب الدخول',activity:'سجل العمليات الحساسة: الشخص، العملية، الوقت',reviews:'راجع آراء الزبناء واختار اللي غادي يبانو فالرئيسية',dashboard:'نظرة شاملة على نشاطك التجاري',orders:'راجع طلبات العملاء وأكدها وتابع توصيلها',customers:'بيانات العملاء المستخرجة من الطلبات',products:'أدر المنتجات والأسعار والتوفر',categories:'نظم أقسام المتجر وتصفحه',storefront:'شرائح الصفحة الرئيسية وروابط الشبكات الرسمية',marketing:'إعداد أدوات القياس والإعلانات'},
 store:'متجري',admin:'إدارة المتجر',quick:'بحث سريع في الأقسام…',quickTitle:'التنقل السريع',noResults:'لا توجد نتائج',db:['قاعدة البيانات متصلة','يجب التحقق من قاعدة البيانات','لم يتم التحقق من القاعدة'],view:'عرض المتجر',newProduct:'منتج جديد',toProcess:'طلبات قيد المعالجة',secure:'جلسة آمنة',administrator:'المسؤول',logout:'تسجيل الخروج',shipping:'التوصيل اليدوي',nonePending:'لا توجد طلبات تنتظر المعالجة',attention:'طلب يحتاج إلى متابعة',openOrders:'فتح الطلبات',merchant:'مساحة التاجر',menu:'فتح القائمة',closeMenu:'إغلاق القائمة'
}:language==='en'?{
 groups:['YOUR STORE','SALES','CATALOGUE','GROWTH','ADMINISTRATION'],
 labels:{confirmation:'Confirmation',team:'Team & permissions',activity:'Activity log',dashboard:'Overview',orders:'Orders',customers:'Customers',products:'Products',categories:'Collections',reviews:'Reviews',storefront:'Storefront',marketing:'Marketing'},
 descriptions:{confirmation:'Calls and validation',team:'Accounts, roles, access',activity:'Who did what',reviews:'Moderation and homepage',dashboard:'Store activity and metrics',orders:'Track and process orders',customers:'Customer history and loyalty',products:'Catalog and inventory',categories:'Store departments and navigation',storefront:'Slider and social links',marketing:'Analytics and advertising'},
 subtitles:{confirmation:'Call customers, confirm orders and follow callbacks',team:'Invite staff, assign roles and control access',activity:'Sensitive actions: who, what, when',reviews:'Moderate customer reviews and choose the homepage ones',dashboard:'A complete view of your store activity',orders:'Review, confirm and track customer orders',customers:'Customer records derived from orders',products:'Manage product listings, prices and availability',categories:'Organize your store departments',storefront:'Homepage slides and official social links',marketing:'Configure analytics and advertising tools'},
 store:'My store',admin:'STORE ADMIN',quick:'Search sections…',quickTitle:'QUICK NAVIGATION',noResults:'No results found',db:['Database connected','Database needs checking','Database not verified'],view:'View store',newProduct:'New product',toProcess:'Orders to process',secure:'Secure session',administrator:'Administrator',logout:'Log out',shipping:'Manual shipping',nonePending:'No orders need attention.',attention:'order(s) need attention.',openOrders:'Open orders',merchant:'Merchant workspace',menu:'Open menu',closeMenu:'Close menu'
}:{
 groups:['VOTRE BOUTIQUE','VENTES','CATALOGUE','CROISSANCE','ADMINISTRATION'],
 labels:{confirmation:'Confirmation',team:'Équipe et permissions',activity:'Journal d’activité',dashboard:'Tableau de bord',orders:'Commandes',customers:'Clients',products:'Produits',categories:'Catégories',reviews:'Avis clients',storefront:'Vitrine',marketing:'Marketing'},
 descriptions:{confirmation:'Appels et validation',team:'Comptes, rôles, accès',activity:'Qui a fait quoi',reviews:'Modération et page d’accueil',dashboard:'Activité et indicateurs',orders:'Suivi et traitement',customers:'Historique et fidélité',products:'Catalogue et inventaire',categories:'Rayons et catégories',storefront:'Slider et réseaux sociaux',marketing:'Pixels et acquisition'},
 subtitles:{confirmation:'Appelez les clients, confirmez les commandes et suivez les rappels',team:'Invitez l’équipe, attribuez les rôles et contrôlez les accès',activity:'Actions sensibles : qui, quoi, quand',reviews:'Modérez les avis clients et choisissez ceux de la page d’accueil',dashboard:'Vue globale de votre activité commerciale',orders:'Consultez, confirmez et suivez les commandes clients',customers:'Retrouvez les clients à partir de leurs commandes et de leur historique',products:'Gérez vos fiches, vos prix et vos disponibilités',categories:'Organisez les rayons et la navigation de la boutique',storefront:'Diapositives de la page d’accueil et liens sociaux officiels',marketing:'Configurez les outils de mesure et de publicité'},
 store:'Ma boutique',admin:'COMMERCE ADMIN',quick:'Rechercher une section…',quickTitle:'NAVIGATION RAPIDE',noResults:'Aucun résultat.',db:['Base connectée','Base à vérifier','Base non vérifiée'],view:'Voir la boutique',newProduct:'Nouveau produit',toProcess:'À traiter',secure:'Session sécurisée',administrator:'Administrateur',logout:'Déconnexion',shipping:'Expédition manuelle',nonePending:'Aucune commande à traiter.',attention:'commande(s) nécessitent votre attention.',openOrders:'Ouvrir les commandes',merchant:'Espace marchand',menu:'Ouvrir le menu',closeMenu:'Fermer le menu'
};
 const allowed=new Set(permissions);
 const localizedNavigation=navigation.filter(item=>([] as string[]).concat(item.perm as any).some(p=>allowed.has(p))).map(item=>({...item,label:(copy.labels as Record<string,string>)[item.id]||(item as any).labels?.[language]||item.label,description:(copy.descriptions as Record<string,string>)[item.id]||(item as any).descriptions?.[language]||item.description,group:copy.groups[item.g]}));
 // A section the employee may not open is never shown; fall back to the first permitted one.
 useEffect(()=>{ if(localizedNavigation.length && !localizedNavigation.some(item=>item.id===activeTab)) onTabChange(localizedNavigation[0].id); },[permissions.join(','),activeTab]); // eslint-disable-line react-hooks/exhaustive-deps
 const localizedSubtitles:Record<string,string>={...Object.fromEntries(ERP_NAV.map(n=>[n.id,n.subtitles[language]||n.subtitles.fr])),...copy.subtitles};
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
 const sidebar=<div className="flex h-full min-h-0 bg-white text-[#59483B]">
  <div className="flex w-[72px] shrink-0 flex-col items-center gap-2 border-e border-[#e8dfd1] bg-[#F7F3ED] py-4 text-[#59483B]">
   <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[#e8dfd1] bg-white text-[#59483B]"><img src="/brand/globabox-mark.svg" alt="GLOBABOX" className="h-7 w-7 object-contain"/></div>
   {localizedNavigation.map(item=>{const Icon=item.icon;const active=activeTab===item.id;return <button key={item.id} type="button" onClick={()=>select(item.id)} aria-label={item.label} title={item.label} aria-current={active?'page':undefined} className={'flex h-11 w-11 items-center justify-center rounded-xl transition '+(active?'bg-[#8f6f3c] text-white shadow-md':'text-[#59483B] hover:bg-white')}><Icon size={19}/></button>;})}
   <div className="mt-auto flex flex-col gap-2">
    <button type="button" onClick={onLogout} aria-label={copy.logout} title={copy.logout} className="flex h-11 w-11 items-center justify-center rounded-xl text-[#59483B] hover:bg-white"><LogOut size={19}/></button>
   </div>
  </div>
  <div className="flex min-w-0 flex-1 flex-col">
   <div className="border-b border-[#efe8de] px-3 py-3">
    <div className="flex items-center gap-3 rounded-lg bg-[#F7F3ED] px-3 py-3">
     <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F7F3ED] text-[#59483B]"><Store size={18}/></span>
     <span className="min-w-0"><span className="block truncate text-xs font-bold text-[#59483B]">{copy.store}</span><span className="mt-0.5 block text-[10px] text-[#7d6c5e]">GLOBABOX · Maroc</span></span>
    </div>
   </div>
   <nav aria-label={copy.quickTitle} className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
    {copy.groups.filter(group=>localizedNavigation.some(item=>item.group===group)).map(group=><section key={group} className="mb-5">
     <p className="mb-2 px-3 text-[9px] font-extrabold tracking-[.16em] text-[#9c8b7c]">{group}</p>
     <div className="space-y-1">{localizedNavigation.filter(item=>item.group===group).map(item=>{
      const Icon=item.icon,active=activeTab===item.id,n=count(item.id);
      return <button key={item.id} type="button" onClick={()=>select(item.id)} aria-current={active?'page':undefined} className={'group flex min-h-[43px] w-full items-center gap-3 rounded-lg px-3 text-start transition '+(active?'bg-[#F7F3ED] text-[#59483B] font-bold':'text-[#7d6c5e] hover:bg-[#F7F3ED] hover:text-[#59483B]')}>
       <Icon size={17}/><span className="min-w-0 flex-1 text-[12px] font-semibold">{item.label}</span>
       {n!==null&&<span className={'min-w-6 rounded-md px-1.5 py-1 text-center text-[10px] font-extrabold '+(active?'bg-[#59483B] text-white':'bg-[#efe8de] text-[#7d6c5e]')}>{n}</span>}
      </button>;
     })}</div>
    </section>)}
    <div className="mx-1 mt-5 rounded-lg border border-[#e8dfd1] bg-[#F7F3ED] p-3">
     <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#59483B]"><Truck size={15}/>{copy.shipping}</div>
     <p className="mt-2 text-[10px] leading-5 text-[#7d6c5e]">{pendingOrders===0?copy.nonePending:pendingOrders+' '+copy.attention}</p>
     <button type="button" onClick={()=>{onPendingOrders();setMobileOpen(false);}} className="mt-2 text-[10px] font-bold text-[#59483B] underline underline-offset-4">{copy.openOrders}</button>
    </div>
   </nav>
   <div className="shrink-0 border-t border-[#efe8de] p-3">
    <div className="flex items-center gap-3 rounded-lg px-2 py-1">
     <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F3ED] text-[11px] font-black text-[#59483B]">GB</span>
     <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-bold text-[#59483B]">{userName||copy.administrator}</span><span className="mt-0.5 block text-[10px] text-[#9c8b7c]">{copy.secure}</span></span>
     <button type="button" onClick={onLogout} aria-label={copy.logout} title={copy.logout} className="rounded-lg p-2 text-[#7d6c5e] hover:bg-[#F7F3ED] hover:text-[#59483B]"><LogOut size={17}/></button>
    </div>
   </div>
  </div>
 </div>;
 return <div dir={language==='ar'?'rtl':'ltr'} lang={language} className="gb-admin-platform fixed inset-0 z-[80] flex h-[100dvh] min-h-0 overflow-hidden bg-[#F7F3ED] text-[#59483B]">
  <aside className="hidden h-full w-[344px] shrink-0 lg:block">{sidebar}</aside>
  {mobileOpen&&<div className="fixed inset-0 z-[110] bg-[#2b221b]/65 backdrop-blur-[2px] lg:hidden" onMouseDown={()=>setMobileOpen(false)}>
   <aside role="dialog" aria-modal="true" aria-label="القائمة الرئيسية" className="h-full w-[min(94vw,360px)] shadow-2xl" onMouseDown={event=>event.stopPropagation()}>{sidebar}</aside>
  </div>}
  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
   <header className="z-30 flex min-h-[72px] shrink-0 items-center justify-between gap-3 border-b border-[#e4eae6] bg-white px-4 sm:px-6 xl:px-8">
    <div className="flex min-w-0 items-center gap-3">
     <button type="button" onClick={()=>setMobileOpen(true)} aria-label={copy.menu} className="rounded-xl border border-[#e1e9e3] p-2 text-[#315c4b] hover:bg-[#f0f6f1] lg:hidden"><Menu size={19}/></button>
     <div className="min-w-0"><div className="flex items-center gap-2 text-[11px] text-[#82918a]"><span className="hidden sm:inline">{copy.merchant}</span><ChevronRight size={13} className="hidden sm:inline"/><span className="truncate font-bold text-[#375b4b]">{current.label}</span></div></div>
     {isStaging&&<span className="hidden rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-black tracking-[.12em] text-amber-800 sm:inline-flex">ENVIRONNEMENT TEST</span>}
    </div>
    <div className="flex shrink-0 items-center gap-2">
     <div className="relative hidden md:block">
      <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#8a9b91]"/>
      <input ref={searchRef} type="search" value={query} onFocus={()=>setSearchOpen(true)} onBlur={()=>window.setTimeout(()=>setSearchOpen(false),120)} onChange={event=>setQuery(event.target.value)} placeholder={copy.quick} aria-label={copy.quick} className="h-10 w-[220px] rounded-xl border border-[#e5ebe6] bg-[#F7F3ED] ps-9 pe-14 text-[11px] outline-none focus:border-[#8ab89a] xl:w-[260px]"/>
      <kbd className="absolute end-2 top-1/2 -translate-y-1/2 rounded border border-[#e0e7e1] bg-white px-1.5 py-0.5 text-[9px] text-[#829187]"><Command size={10} className="inline"/> K</kbd>
      {searchOpen&&<div className="absolute end-0 top-12 z-50 w-[300px] overflow-hidden rounded-xl border border-[#e8dfd1] bg-white p-2 shadow-xl"><p className="px-3 py-2 text-[9px] font-black tracking-[.16em] text-[#91a097]">{copy.quickTitle}</p>{filtered.map(item=><button key={item.id} type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>select(item.id)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-xs font-bold text-[#59483B] hover:bg-[#eff6f0]"><item.icon size={16}/>{item.label}<ChevronRight size={13} className="ms-auto"/></button>)}{filtered.length===0&&<p className="px-3 py-4 text-xs text-[#829187]">{copy.noResults}</p>}</div>}
     </div>
     <span className={'hidden items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold lg:inline-flex '+(databaseReady===true?'bg-[#F7F3ED] text-[#26734c]':databaseReady===false?'bg-amber-50 text-amber-800':'bg-[#f0f3f1] text-[#77857d]')}><span className={'h-1.5 w-1.5 rounded-full '+(databaseReady===true?'bg-[#35a36b]':databaseReady===false?'bg-amber-500':'bg-[#a5b1aa]')}/>{databaseReady===true?copy.db[0]:databaseReady===false?copy.db[1]:copy.db[2]}</span>
     <a href="/" target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-2 rounded-xl border border-[#e2e9e4] px-3 text-[11px] font-bold text-[#59483B] hover:bg-[#f2f7f3]"><ExternalLink size={15}/><span className="hidden xl:inline">{copy.view}</span></a>
     
    </div>
   </header>
   <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <section className="flex shrink-0 flex-col justify-between gap-4 border-b border-[#e5ebe6] bg-white px-5 py-5 sm:flex-row sm:items-center sm:px-7 xl:px-9">
     <div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[.2em] text-[#729181]">GLOBABOX / {copy.admin}</p><h1 className="mt-1 text-[25px] font-black tracking-[-.04em] text-[#18372c] sm:text-[29px]">{current.label}</h1><p className="mt-1 text-[11px] text-[#84928a]">{localizedSubtitles[activeTab]}</p></div>
     <div className="flex flex-wrap items-center gap-2">
      {showProductAction&&(activeTab==='dashboard'||activeTab==='products')&&<button type="button" onClick={onNewProduct} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#59483B] px-4 text-[11px] font-extrabold text-white shadow-sm hover:bg-[#103b30]"><Plus size={16}/>{copy.newProduct}</button>}
      {activeTab==='orders'&&<button type="button" onClick={onPendingOrders} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#dce7df] bg-white px-4 text-[11px] font-bold text-[#59483B] hover:bg-[#f1f7f2]"><ClipboardList size={15}/>{copy.toProcess} {pendingOrders>0?'('+pendingOrders+')':''}</button>}
     </div>
    </section>
    <main id="gb-admin-content" tabIndex={-1} aria-label="Contenu de l’administration" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-[#F7F3ED] focus:outline-none">
     <div className="mx-auto w-full max-w-[1680px]">{children}</div>
    </main>
   </div>
  </div>
 </div>;
}
