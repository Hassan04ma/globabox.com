import { Headphones, ShieldCheck, Truck, PackageCheck } from 'lucide-react';
import type { Language } from '../types';

const contentByLanguage = {
 fr: ['Paiement à la réception','Livraison au Maroc','Frais clairement indiqués','Service client à votre écoute'],
 ar: ['الدفع عند الاستلام','التوصيل داخل المغرب','مصاريف واضحة قبل التأكيد','خدمة الزبناء رهن إشارتك'],
 en: ['Cash on delivery','Delivery across Morocco','Clear delivery fees','Customer support']
} as const;

export default function TrustBadges({language}:{language:Language}) {
 const labels=contentByLanguage[language];
 const items=[
  {icon:Truck,label:labels[1],color:'text-[#07182b]'},
  {icon:ShieldCheck,label:labels[0],color:'text-[#b9823d]'},
  {icon:Headphones,label:labels[3],color:'text-[#07182b]'},
  {icon:PackageCheck,label:labels[2],color:'text-[#b9823d]'}
 ];
 return <section dir={language==='ar'?'rtl':'ltr'} aria-label="GLOBABOX service" className="gb-trust-strip my-7 w-full border-y border-[#e8dfd1] bg-[#fbf8f2] px-4 py-5 sm:my-9 sm:px-6">
  <div className="mx-auto grid max-w-[1500px] grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-5">
   {items.map(({icon:Icon,label,color},index)=><div key={index} className="flex min-w-0 items-center gap-3 border-e border-[#ded5c8] pe-3 last:border-0 sm:pe-5">
    <Icon size={27} strokeWidth={1.7} className={color+' shrink-0'}/>
    <span className="text-[11px] font-bold leading-5 text-[#17283b] sm:text-xs">{label}</span>
   </div>)}
  </div>
 </section>;
}
