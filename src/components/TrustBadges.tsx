import { Headphones, ShieldCheck, Truck, PackageCheck } from 'lucide-react';
import type { Language } from '../types';

const labels={
 fr:['Livraison partout\nau Maroc','Paiement à la réception','Service client\nà votre écoute','Suivi de commande'],
 ar:['التوصيل لجميع\nأنحاء المغرب','الدفع عند الاستلام','خدمة الزبناء\nرهن إشارتك','تتبع الطلب'],
 en:['Delivery across\nMorocco','Cash on delivery','Customer support','Order tracking']
} as const;
export default function TrustBadges({language}:{language:Language}){
 const items=[
  {icon:Truck,label:labels[language][0],color:'text-[#59483B]'},
  {icon:ShieldCheck,label:labels[language][1],color:'text-[#59483B]'},
  {icon:Headphones,label:labels[language][2],color:'text-[#59483B]'},
  {icon:PackageCheck,label:labels[language][3],color:'text-[#59483B]'}
 ];
 return <section dir={language==='ar'?'rtl':'ltr'} aria-label="GLOBABOX customer services" className="gb-trust-strip w-full px-4 py-6 sm:px-7 lg:px-10">
  <div className="mx-auto grid max-w-[1680px] grid-cols-2 gap-y-5 sm:grid-cols-4 sm:gap-0">
   {items.map(({icon:Icon,label},index)=><div key={index} className="flex min-w-0 items-center gap-3 border-e border-[#b9a993]/70 px-3 last:border-0 sm:px-5">
    <Icon size={36} strokeWidth={1.8} className="shrink-0 text-[#59483B] sm:h-10 sm:w-10"/>
    <span className="whitespace-pre-line text-[11px] font-semibold leading-5 text-[#59483B] sm:text-[13px]">{label}</span>
   </div>)}
  </div>
 </section>;
}