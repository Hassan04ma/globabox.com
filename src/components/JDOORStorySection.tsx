import { ClipboardCheck, Leaf, MapPin } from 'lucide-react';
import type { Language } from '../types';

const copy = {
 ar:{
  eyebrow:'GLOBABOX · خيرات من أرض المغرب',
  title:'قريبين من خيرات بلادنا',
  intro:'مساحة لاكتشاف المنتجات المجالية المغربية، من الزيوت والعسل إلى التوابل والحبوب والصناعة التقليدية.',
  cards:[
   {title:'تنوع الجهات',body:'تعرّف على منتجات مرتبطة بمناطق وتقاليد مغربية مختلفة.',icon:MapPin},
   {title:'معلومات واضحة',body:'نعرض تفاصيل كل منتج حسب المعلومات المتوفرة: المكونات، الوزن، المصدر والثمن.',icon:ClipboardCheck},
   {title:'تجربة شراء سهلة',body:'تصفح المنتجات، أضف اختياراتك للسلة، وراجع تفاصيل التوصيل قبل تأكيد الطلب.',icon:Leaf}
  ]
 },
 fr:{
  eyebrow:'GLOBABOX · LES TRÉSORS DU MAROC',
  title:'Au plus près des richesses de nos régions',
  intro:'Un espace pour découvrir les produits du terroir marocain : huiles, miel, épices, céréales et savoir-faire artisanal.',
  cards:[
   {title:'La diversité des régions',body:'Découvrez des produits liés aux terroirs et aux traditions des différentes régions du Maroc.',icon:MapPin},
   {title:'Des informations claires',body:'Chaque fiche présente les informations disponibles : composition, poids, origine et prix.',icon:ClipboardCheck},
   {title:'Un achat simple',body:'Parcourez les produits, ajoutez vos choix au panier et consultez les modalités de livraison avant validation.',icon:Leaf}
  ]
 },
 en:{
  eyebrow:'GLOBABOX · ROOTED IN MOROCCO',
  title:'Closer to the richness of our regions',
  intro:'A place to discover Moroccan regional products, from oils and honey to spices, grains and traditional crafts.',
  cards:[
   {title:'Regional diversity',body:'Explore products connected to the landscapes and traditions of Morocco’s regions.',icon:MapPin},
   {title:'Clear product details',body:'Each listing shares the available information: ingredients, weight, origin and price.',icon:ClipboardCheck},
   {title:'A simple way to shop',body:'Browse products, add your choices to the cart and review delivery details before confirming.',icon:Leaf}
  ]
 }
} as const;

export default function GLOBABOXStorySection({language}:{language:Language}){
 const c=copy[language];
 return <section dir={language==='ar'?'rtl':'ltr'} className="bg-[#f7f3e8] px-4 py-14 sm:px-6 lg:px-8">
  <div className="mx-auto max-w-[1280px]">
   <div className="mx-auto mb-9 max-w-3xl text-center">
    <span className="inline-flex rounded-full border border-[#d8d1bb] bg-white/70 px-4 py-2 text-[10px] font-extrabold tracking-[.18em] text-[#667a43]">{c.eyebrow}</span>
    <h2 className="mt-4 text-3xl font-black leading-tight text-[#294b35] sm:text-4xl">{c.title}</h2>
    <p className="mx-auto mt-4 max-w-2xl text-sm leading-8 text-[#69735e] sm:text-base">{c.intro}</p>
   </div>
   <div className="grid gap-4 md:grid-cols-3">
    {c.cards.map((card,index)=>{const Icon=card.icon;return <article key={index} className="rounded-[22px] border border-[#e5dfce] bg-[#fffdf7] p-6 shadow-[0_5px_20px_rgba(41,75,53,.04)]">
     <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e9eddf] text-[#536b3f]"><Icon size={22}/></span>
     <h3 className="mt-5 text-lg font-extrabold text-[#294b35]">{card.title}</h3>
     <p className="mt-2 text-sm leading-7 text-[#69735e]">{card.body}</p>
    </article>})}
   </div>
  </div>
 </section>;
}
