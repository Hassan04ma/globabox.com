import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ClipboardList, Clock3, Headphones, MapPin, Package, PackageCheck, PhoneCall, Search, ShieldCheck, Truck, X, XCircle } from 'lucide-react';
import type { Language } from '../types';
import { ORDER_SUPPORT_NUMBER, buildWhatsAppUrl } from '../data';
import WhatsAppIcon from './WhatsAppIcon';
import { formatMoney } from './Price';
import { latinDigits } from '../checkoutForm';
import OrderReviewForms from './OrderReviewForms';
import { listMyOrders, removeMyOrder, findMyOrder, type MyOrder } from '../utils/myOrders';

interface Props {isOpen:boolean;onClose:()=>void;language:Language;}
type Stage='pending'|'no_answer'|'confirmed'|'processing'|'picked_up'|'shipped'|'out_for_delivery'|'delivered'|'returned'|'cancelled'|'delivery_failed'|'refused'|'exchanged';
interface TrackingResult {reference:string;status:Stage;date:string|null;total:number|null;itemCount:number;source:'store';courierTrackingAvailable:boolean;carrier?:string;trackingNumber?:string;shipment?:{carrier:string;trackingNumber:string|null;status:string;trackingUrl:string|null;estimatedDelivery:string|null;events:Array<{status:string;location:string|null;at:string}>};reviewableItems?:Array<{productId:string;name:string}>;}

const stages:Stage[]=['pending','no_answer','confirmed','processing','picked_up','shipped','out_for_delivery','delivered','returned'];
const labels={
 fr:{
  title:'Suivi de commande',intro:'Retrouvez les informations de votre commande GLOBABOX.',
  secure:'Recherche sécurisée',ref:'Référence de commande',phone:'Téléphone utilisé pour la commande',
  refHint:'Exemple : GB-FEEF2AA6',phoneHint:'Exemple : 0612345678',
  explain:'Saisissez la référence et le numéro de téléphone utilisés lors de votre achat.',
  action:'Consulter ma commande',busy:'Recherche en cours…',
  invalid:'Saisissez une référence GB-… et un numéro marocain valide.',
  notFound:'Commande introuvable. Vérifiez la référence et le téléphone, puis réessayez.',
  unavailable:'Le suivi est temporairement indisponible. Réessayez ou contactez le support.',
  ready:'Votre commande',current:'Statut actuel',placed:'Date de commande',items:'Articles',total:'Total enregistré',
  noCourier:'Ce statut est mis à jour par GLOBABOX. Le suivi GPS du transporteur n’est pas disponible ici.',
  contact:'Besoin d’aide ?',whatsapp:'Nous écrire sur WhatsApp',call:'Appeler',again:'Nouvelle recherche',
  privacy:'Vos coordonnées et votre adresse ne sont pas affichées.',
  pending:'En attente',no_answer:'Client injoignable',confirmed:'Confirmée',processing:'En préparation',picked_up:'Pris en charge par le transporteur',shipped:'Expédiée',out_for_delivery:'En cours de livraison',delivered:'Livrée',returned:'Retournée',cancelled:'Annulée',delivery_failed:'Échec de livraison — nous vous recontactons',refused:'Colis refusé',exchanged:'Échangée',
  dateUnknown:'Date indisponible'
 },
 ar:{
  title:'تتبع الطلبية',intro:'شوف آخر حالة ديال الطلبية المسجلة عند GLOBABOX.',
  secure:'تتبع آمن',ref:'مرجع الطلبية',phone:'رقم الهاتف اللي طلبتي به',
  refHint:'مثال: GB-FEEF2AA6',phoneHint:'مثال: 0612345678',
  explain:'دخل مرجع الطلبية ورقم الهاتف المستعمل عند الشراء باش تشوف الحالة.',
  action:'تتبع الطلبية',busy:'جاري البحث…',
  invalid:'دخل مرجع GB-… ورقم هاتف مغربي صحيح.',
  notFound:'ما لقيناش الطلبية بهاد المرجع ورقم الهاتف. تأكد من المعلومات وعاود.',
  unavailable:'التتبع غير متوفر مؤقتاً. عاود المحاولة أو تواصل مع خدمة الزبناء.',
  ready:'طلبيتك',current:'الحالة الحالية',placed:'تاريخ الطلبية',items:'عدد المنتجات',total:'المجموع المسجل',
  noCourier:'هاد الحالة كيتحكم فيها فريق GLOBABOX، وماشي تتبع مباشر GPS ديال شركة التوصيل.',
  contact:'محتاج مساعدة؟',whatsapp:'تواصل عبر واتساب',call:'اتصل بنا',again:'بحث جديد',
  privacy:'ما كنظهروش العنوان والمعلومات الشخصية ديالك.',
  pending:'في انتظار التأكيد',no_answer:'لم يتم الرد على الهاتف',confirmed:'تم التأكيد',processing:'قيد التجهيز',picked_up:'تسلّمتها شركة الشحن',shipped:'تم الشحن',out_for_delivery:'خرجت للتوصيل',delivered:'تم التسليم',returned:'تم إرجاع الطلبية',cancelled:'ملغاة',delivery_failed:'ما قدرناش نوصلو — غادي نتاصلو بيك',refused:'الطرد مرفوض',exchanged:'تبدلات',
  dateUnknown:'التاريخ غير متوفر'
 },
 en:{
  title:'Track your order',intro:'Check the latest GLOBABOX order status.',
  secure:'Secure lookup',ref:'Order reference',phone:'Phone used at checkout',
  refHint:'Example: GB-FEEF2AA6',phoneHint:'Example: 0612345678',
  explain:'Enter both the order reference and phone number used at checkout.',
  action:'Track my order',busy:'Searching…',
  invalid:'Enter your GB-… reference and a valid Moroccan phone number.',
  notFound:'Order not found. Please double-check the reference and phone number.',
  unavailable:'Tracking is temporarily unavailable. Please retry or contact support.',
  ready:'Your order',current:'Current status',placed:'Order date',items:'Items',total:'Recorded total',
  noCourier:'This status is updated by GLOBABOX. Live courier GPS tracking is not available here.',
  contact:'Need help?',whatsapp:'Message us on WhatsApp',call:'Call support',again:'New search',
  privacy:'Your address and private contact details are not shown.',
  pending:'Pending',no_answer:'No answer by phone',confirmed:'Confirmed',processing:'Preparing',picked_up:'Received by courier',shipped:'Shipped',out_for_delivery:'Out for delivery',delivered:'Delivered',returned:'Returned',cancelled:'Cancelled',delivery_failed:'Delivery failed — we will contact you',refused:'Parcel refused',exchanged:'Exchanged',
  dateUnknown:'Date unavailable'
 }
} as const;
const icons={pending:Clock3,no_answer:PhoneCall,confirmed:CheckCircle2,processing:Package,picked_up:Truck,shipped:Truck,out_for_delivery:Truck,delivered:PackageCheck,returned:ArrowLeft};
const validPhone=(value:string)=>/^(?:(?:\+|00)212|0)[5-7][0-9]{8}$/.test(value.replace(/[.\s-]/g,''));

export default function OrderTrackingModal({isOpen,onClose,language}:Props){
 const [reference,setReference]=useState('');
 const [phone,setPhone]=useState('');
 const [result,setResult]=useState<TrackingResult|null>(null);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const [myOrders,setMyOrders]=useState<MyOrder[]>([]);
 const abort=useRef<AbortController|null>(null);
 const firstInput=useRef<HTMLInputElement|null>(null);
 const t=labels[language],rtl=language==='ar';
 useEffect(()=>{
  if(!isOpen){abort.current?.abort();setReference('');setPhone('');setResult(null);setError('');setLoading(false);return;}
  setMyOrders(listMyOrders());
  firstInput.current?.focus();
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};
  document.addEventListener('keydown',esc);
  return()=>{document.removeEventListener('keydown',esc);abort.current?.abort();};
 },[isOpen,onClose]);

 const search=async(event:FormEvent)=>{event.preventDefault();await lookup(reference,phone);};
 const lookup=async(refInput:string,phoneInput:string)=>{
  setResult(null);setError('');
  const ref=refInput.trim().toUpperCase(),number=phoneInput.trim();
  if(!/^GB-[A-Z0-9-]{6,36}$/.test(ref)||!validPhone(number)){setError(t.invalid);return;}
  abort.current?.abort();
  const controller=new AbortController();abort.current=controller;
  setLoading(true);
  try{
   const response=await fetch('/api/track-order',{method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json','Accept':'application/json'},
    body:JSON.stringify({reference:ref,phone:number}),signal:controller.signal});
   const payload=await response.json().catch(()=>null) as {success?:boolean;tracking?:TrackingResult}|null;
   if(controller.signal.aborted)return;
   if(response.ok&&payload?.success&&payload?.tracking){setResult(payload.tracking as TrackingResult);}
   else setError(response.status===404?t.notFound:t.unavailable);
  }catch(err){if(!controller.signal.aborted)setError(t.unavailable);}
  finally{if(!controller.signal.aborted)setLoading(false);}
 };
 const whatsapp=()=>{
  const msg=language==='ar'
   ? 'سلام، بغيت نستفسر على الطلبية ديالي '+reference.trim().toUpperCase()
   : 'Bonjour, je souhaite des informations sur ma commande '+reference.trim().toUpperCase();
  window.open(buildWhatsAppUrl(msg),'_blank','noopener,noreferrer');
 };
 const mine={fr:{title:'Mes commandes',hint:'Commandes passées depuis cet appareil.',track:'Suivre',remove:'Retirer de la liste',items:'Articles commandés',or:'Ou recherchez une autre commande'},
  ar:{title:'الطلبيات ديالي',hint:'الطلبيات اللي درتي من هاد الجهاز.',track:'تتبع',remove:'حيد من اللائحة',items:'المنتجات المطلوبة',or:'ولا قلب على طلبية أخرى'},
  en:{title:'My orders',hint:'Orders placed from this device.',track:'Track',remove:'Remove from list',items:'Ordered items',or:'Or look up another order'}}[language];
 const fmtDate=(d:string)=>{try{return new Date(d).toLocaleDateString(language==='ar'?'ar-MA':language==='en'?'en-GB':'fr-MA',{day:'numeric',month:'short',year:'numeric'});}catch{return '';}};
 const local=result?findMyOrder(result.reference):undefined;
 if(!isOpen)return null;
 const stage=result?.status;
 const index=stage&&stage!=='cancelled'?stages.indexOf(stage):-1;
 const issue=stage==='delivery_failed'||stage==='refused';
 return <div role="presentation" className="fixed inset-0 z-[100] flex items-center justify-center bg-[#59483B]/45 p-3 backdrop-blur-sm sm:p-6" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
   <div role="dialog" aria-modal="true" aria-label={t.title} dir={rtl?'rtl':'ltr'}
    className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[#ebe2d5] bg-white shadow-2xl">
    <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ebe2d5] bg-[#F7F3ED] px-5 py-5 sm:px-8">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e5f1e9] text-[#59483B]"><PackageCheck size={25}/></span>
        <div><p className="mb-1 text-[11px] font-bold uppercase tracking-[.14em] text-[#25766b]">GLOBABOX · {t.secure}</p>
         <h2 className="text-xl font-black text-[#59483B] sm:text-2xl">{t.title}</h2>
         <p className="mt-1 text-xs leading-6 text-[#6b5a4c]">{t.intro}</p>
        </div>
      </div>
      <button type="button" onClick={onClose} aria-label={rtl?'إغلاق':'Close'} className="rounded-xl border border-[#ebe2d5] bg-white p-2.5 text-[#6b5a4c] transition hover:bg-[#f5f5f4]"><X size={19}/></button>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      {!result&&myOrders.length>0&&<section className="mx-auto mb-7 max-w-lg" aria-label={mine.title}>
        <h3 className="text-sm font-black text-[#59483B]">{mine.title}</h3>
        <p className="mt-1 text-[11px] text-[#6b5a4c]">{mine.hint}</p>
        <ul className="mt-3 space-y-2.5">{myOrders.map(order=><li key={order.reference} className="flex items-center gap-3 rounded-2xl border border-[#e8dfd1] bg-white p-3 shadow-[0_2px_8px_rgba(89,72,59,.05)]">
          <div className="flex shrink-0 -space-x-3 rtl:space-x-reverse">{order.items.slice(0,3).map((item,i)=><img key={i} src={item.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.visibility='hidden';}} className="h-12 w-12 rounded-xl border-2 border-white bg-[#F7F3ED] object-cover"/>)}</div>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs font-black text-[#59483B]" dir="ltr">{order.reference}</p>
            <p className="mt-0.5 truncate text-[11px] text-[#6b5a4c]">{fmtDate(order.date)} · × {order.items.reduce((n,i)=>n+i.quantity,0)} · <bdi>{formatMoney(order.total,language)}</bdi></p>
          </div>
          <button type="button" disabled={loading} onClick={()=>{setReference(order.reference);setPhone(order.phone);void lookup(order.reference,order.phone);}}
            className="min-h-10 shrink-0 rounded-xl bg-[#866632] px-4 text-xs font-extrabold text-white hover:bg-[#6f5427] disabled:opacity-60">{mine.track}</button>
          <button type="button" aria-label={mine.remove} title={mine.remove} onClick={()=>{removeMyOrder(order.reference);setMyOrders(listMyOrders());}}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#ebe2d5] text-[#7d6c5e] hover:bg-[#FBF8F3] hover:text-[#6b5a4c]"><X size={15}/></button>
        </li>)}</ul>
        <p className="mt-6 border-t border-[#ebe2d5] pt-5 text-center text-[11px] font-bold uppercase tracking-[.14em] text-gb-gold-text">{mine.or}</p>
      </section>}
      {!result ? <form onSubmit={search} className="mx-auto max-w-lg space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-[#d7e9df] bg-[#f4faf6] p-4 text-xs leading-6 text-[#315448]"><ShieldCheck size={20} className="mt-1 shrink-0 text-[#59483B]"/>{t.explain}</div>
        <div><label htmlFor="gb-track-ref" className="mb-2 block text-xs font-extrabold text-[#59483B]">{t.ref}</label>
          <div className="relative"><ClipboardList size={18} className="absolute start-4 top-1/2 -translate-y-1/2 text-[#7d6c5e]"/>
            <input ref={firstInput} id="gb-track-ref" value={reference} onChange={e=>setReference(e.target.value)}
              autoComplete="off" maxLength={39} placeholder={t.refHint}
              className="h-12 w-full rounded-xl border border-[#ebe2d5] bg-white ps-11 pe-4 text-sm font-semibold text-[#59483B] outline-none focus:border-[#59483B] focus:ring-2 focus:ring-[#59483B]/10" dir="ltr"/>
          </div>
        </div>
        <div><label htmlFor="gb-track-phone" className="mb-2 block text-xs font-extrabold text-[#59483B]">{t.phone}</label>
          <div className="relative"><PhoneCall size={18} className="absolute start-4 top-1/2 -translate-y-1/2 text-[#7d6c5e]"/>
            <input id="gb-track-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} maxLength={32}
              onChange={e=>setPhone(latinDigits(e.target.value))} placeholder={t.phoneHint}
              className="h-12 w-full rounded-xl border border-[#ebe2d5] bg-white ps-11 pe-4 text-sm text-[#59483B] outline-none focus:border-[#59483B] focus:ring-2 focus:ring-[#59483B]/10" dir="ltr"/>
          </div>
        </div>
        {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-6 font-semibold text-red-700">{error}</div>}
        <button type="submit" disabled={loading} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#866632] px-5 text-sm font-extrabold text-white transition hover:bg-[#6f5427] disabled:cursor-wait disabled:opacity-70">
          <Search size={19}/>{loading?t.busy:t.action}
        </button>
        <p className="flex items-center justify-center gap-2 text-center text-[11px] leading-5 text-[#6b5a4c]"><ShieldCheck size={15}/>{t.privacy}</p>
      </form> : <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#e8dfd1] bg-[#f0f8f3] p-5">
          <div><p className="mb-1 text-xs font-semibold text-[#42675a]">{t.ready}</p>
            <h3 className="text-xl font-black text-[#59483B]" dir="ltr">{result.reference}</h3>
            <p className="mt-2 text-sm font-semibold text-[#214e42]">{t.current}: {t[result.status]}</p>
          </div>
          <span className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#59483B]">{t[result.status]}</span>
        </div>
        {stage==='cancelled'||issue?<div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700"><XCircle size={21}/>{t[stage as Stage]}</div>
        :stage==='exchanged'?<div className="flex items-center gap-3 rounded-xl border border-[#d5e5d2] bg-[#f3f8f2] p-4 text-sm font-semibold text-[#3f5a3b]"><PackageCheck size={21}/>{t.exchanged}</div>
        :<ol className="grid gap-2 sm:grid-cols-5" aria-label={t.current}>
          {stages.map((key,i)=>{
            const Icon=icons[key],completed=i<=index;
            return <li key={key} aria-current={i===index?'step':undefined} className={'flex items-center gap-2 rounded-xl border p-3 sm:flex-col sm:items-start '+(completed?'border-[#a6d0b9] bg-[#F7F3ED] text-[#59483B]':'border-[#ebe2d5] bg-white text-[#7d6c5e]')}>
              <span className={'flex h-9 w-9 shrink-0 items-center justify-center rounded-full '+(completed?'bg-[#866632] text-white':'bg-[#FBF8F3] text-[#7d6c5e]')}>{i<index?<Check size={18}/>:<Icon size={18}/>}</span>
              <span className="text-xs font-bold">{t[key]}</span>
            </li>;
          })}
         </ol>}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#ebe2d5] p-4"><p className="text-[11px] text-[#6b5a4c]">{t.placed}</p><p className="mt-2 text-sm font-bold text-[#59483B]">{result.date?new Date(result.date).toLocaleDateString(language==='ar'?'ar-MA':language==='en'?'en-GB':'fr-FR'):t.dateUnknown}</p></div>
          <div className="rounded-xl border border-[#ebe2d5] p-4"><p className="text-[11px] text-[#6b5a4c]">{t.items}</p><p className="mt-2 text-sm font-bold text-[#59483B]">{result.itemCount}</p></div>
          <div className="rounded-xl border border-[#ebe2d5] p-4"><p className="text-[11px] text-[#6b5a4c]">{t.total}</p><p className="mt-2 text-sm font-bold text-[#59483B]">{result.total!==null?formatMoney(result.total,language):'—'}</p></div>
        </div>
        {local&&local.items.length>0&&<div className="rounded-2xl border border-[#e8dfd1] bg-white p-4">
          <p className="mb-3 text-xs font-extrabold text-[#59483B]">{mine.items}</p>
          <ul className="space-y-3">{local.items.map((item,i)=><li key={i} className="flex items-center gap-3">
            <img src={item.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.visibility='hidden';}} className="h-16 w-16 shrink-0 rounded-xl border border-[#efe8de] bg-[#F7F3ED] object-cover"/>
            <div className="min-w-0 flex-1"><p className="line-clamp-2 text-xs font-bold leading-snug text-[#59483B]">{item.name}</p>
              <p className="mt-1 text-[11px] text-[#6b5a4c]">{[item.size,item.color].filter(Boolean).join(' · ')}{(item.size||item.color)?' · ':''}x{item.quantity}</p></div>
            <bdi className="gb-price shrink-0 text-[13px]">{formatMoney(item.price*item.quantity,language)}</bdi>
          </li>)}</ul>
        </div>}
        {result.status==='delivered'&&!!result.reviewableItems?.length&&<OrderReviewForms items={result.reviewableItems} reference={result.reference} phone={phone} language={language}/>}
        {result.courierTrackingAvailable&&result.carrier&&result.trackingNumber&&
          <div className="rounded-xl border border-[#e8dfd1] bg-[#f2f9f4] p-4 text-sm text-[#59483B]">
            <p className="flex items-center gap-2 font-bold"><Truck size={18} className="text-[#59483B]"/>{language==='ar'?'معلومات شركة التوصيل':language==='en'?'Delivery details':'Informations de livraison'}</p>
            <p className="mt-2 text-xs">{language==='ar'?'شركة التوصيل':language==='en'?'Carrier':'Transporteur'}: <strong>{result.carrier}</strong></p>
            <p className="mt-1 break-all font-mono text-xs">{language==='ar'?'رقم التتبع':language==='en'?'Tracking reference':'Référence du colis'}: <strong>{result.trackingNumber}</strong></p>
            {result.shipment?.estimatedDelivery&&<p className="mt-1 text-xs">{language==='ar'?'التوصيل المتوقع حسب شركة التوصيل':language==='en'?'Estimated delivery (from carrier)':'Livraison estimée (transporteur)'}: <strong>{new Date(result.shipment.estimatedDelivery).toLocaleDateString(language==='ar'?'ar-MA':language==='en'?'en-GB':'fr-FR')}</strong></p>}
            {result.shipment?.trackingUrl&&<a href={result.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[#B89455] bg-white px-3 py-2 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">{language==='ar'?'تتبع عند شركة التوصيل':language==='en'?'Track on carrier website':'Suivre sur le site du transporteur'}</a>}
            {!!result.shipment?.events?.length&&<ol className="mt-3 space-y-1.5 border-s-2 border-[#e8dfd1] ps-3 text-[11px]">{result.shipment.events.map((e,i)=><li key={i}><span className="text-[#6b5a4c]">{new Date(/Z|T/.test(e.at)?e.at:e.at.replace(' ','T')+'Z').toLocaleString(language==='ar'?'ar-MA':language==='en'?'en-GB':'fr-FR')}</span> · <strong>{(t as Record<string,string>)[({created:'processing',in_transit:'shipped'} as Record<string,string>)[e.status]||e.status]||e.status}</strong>{e.location?` · ${e.location}`:''}</li>)}</ol>}
            <p className="mt-2 text-[11px] text-[#6b8172]">{t.noCourier}</p>
          </div>}
        {!result.courierTrackingAvailable&&<div className="flex items-start gap-3 rounded-xl bg-[#F7F3ED] px-4 py-3 text-xs leading-6 text-[#6b5a4c]"><Truck size={18} className="mt-1 shrink-0 text-[#59483B]"/>{t.noCourier}</div>}
        <button type="button" onClick={()=>{setResult(null);setError('');}} className="inline-flex items-center gap-2 rounded-lg border border-[#ebe2d5] px-4 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#FBF8F3]">{rtl?<ArrowRight size={16}/>:<ArrowLeft size={16}/>} {t.again}</button>
      </div>}
      <div className="mt-7 border-t border-[#ebe2d5] pt-6">
        <p className="mb-3 text-xs font-bold text-[#59483B]">{t.contact}</p>
        <div className="grid gap-3 sm:grid-cols-2">
         <button type="button" onClick={whatsapp} className="flex min-h-12 items-center justify-center gap-3 rounded-xl border border-[#b4e3c5] bg-[#eff9f0] px-4 text-xs font-bold text-[#14613f] transition hover:bg-[#e2f6e7]"><WhatsAppIcon className="h-5 w-5"/>{t.whatsapp}</button>
         <a href={'tel:'+ORDER_SUPPORT_NUMBER} className="flex min-h-12 items-center justify-center gap-3 rounded-xl border border-[#ebe2d5] bg-white px-4 text-xs font-bold text-[#59483B] transition hover:bg-[#FBF8F3]"><PhoneCall size={18}/>{t.call}</a>
        </div>
      </div>
    </div>
  </div>
 </div>;
}
