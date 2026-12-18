import { useEffect, useMemo, useState } from 'react';
import type { Language, Category } from '../types';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
interface Props{language:Language;categories:Category[];onShopAll:()=>void;onSelectDepartment:(id:string)=>void;}
const campaigns=[
 {id:'women',eyebrow:{fr:'NOUVELLE COLLECTION',ar:'تشكيلة جديدة',en:'NEW COLLECTION'},title:{fr:'Élégance\nintemporelle',ar:'أناقة\nخالدة',en:'Timeless\nelegance'},subtitle:{fr:'Découvrez les pièces qui donnent du caractère à votre style.',ar:'اكتشفي قطعاً تضيف لمسة راقية إلى أسلوبك.',en:'Discover the pieces that bring character to your style.'},image:'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=2200&q=90',alt:'Fashion campaign with models shopping in the city'},
 {id:'men',eyebrow:{fr:'LE STYLE AU MASCULIN',ar:'أناقة الرجل',en:'THE MENSWEAR EDIT'},title:{fr:'Le style\navec assurance',ar:'أسلوب\nبثقة',en:'Style with\nconfidence'},subtitle:{fr:'Des essentiels modernes, choisis pour chaque moment.',ar:'اختيارات عصرية للرجل في كل مناسبة.',en:'Modern essentials, selected for every occasion.'},image:'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=2200&q=90',alt:'Contemporary fashion editorial'},
 {id:'sacs',eyebrow:{fr:'ACCESSOIRES SIGNATURE',ar:'إكسسوارات مميزة',en:'SIGNATURE ACCESSORIES'},title:{fr:'Le détail\nqui vous distingue',ar:'تفاصيل\nتصنع الفرق',en:'Details that\nset you apart'},subtitle:{fr:'Sacs et accessoires qui accompagnent votre allure.',ar:'حقائب وإكسسوارات تكمل إطلالتك بأناقة.',en:'Bags and accessories that complete your look.'},image:'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=2200&q=90',alt:'Elegant handbag editorial'}
];
export default function HomeBannerSlider({language,onShopAll,onSelectDepartment}:Props){
 const [active,setActive]=useState(0);
 useEffect(()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=window.setInterval(()=>setActive(index=>(index+1)%campaigns.length),6500);return()=>window.clearInterval(timer);},[]);
 const campaign=campaigns[active];
 const cta=language==='ar'?'اكتشف المجموعة':language==='en'?'Discover the collection':'Découvrir maintenant';
 const premium=language==='ar'?'أناقة مختارة':language==='en'?'PREMIUM STYLE':'STYLE PREMIUM';
 return <section className="gb-fashion-hero mx-auto w-full max-w-[1680px] px-0 sm:px-4 lg:px-6" aria-label="GLOBABOX campaign">
  <div className="gb-fashion-hero-frame relative min-h-[390px] overflow-hidden bg-[#eee8df] sm:min-h-[460px] lg:min-h-[510px]">
   {campaigns.map((item,index)=><div key={item.id} aria-hidden={active!==index} className={'absolute inset-0 transition-opacity duration-700 '+(active===index?'opacity-100':'pointer-events-none opacity-0')}>
    <img src={item.image} alt={item.alt} className={'gb-fashion-hero-image absolute inset-0 h-full w-full object-cover object-center '+(active===index?'is-active':'')} loading={index===0?'eager':'lazy'}/>
    <div className="absolute inset-0 bg-gradient-to-r from-[#f8f5ef]/95 via-[#f8f5ef]/78 to-[#f8f5ef]/5 sm:from-[#f8f5ef]/95 sm:via-[#f8f5ef]/65 sm:to-transparent"/>
    <div className="gb-fashion-hero-copy absolute inset-y-0 start-0 flex w-[76%] max-w-[620px] flex-col justify-center px-6 sm:w-[56%] sm:px-10 lg:px-16">
     <span className="mb-5 inline-flex items-center gap-3 text-[9px] font-bold tracking-[.28em] text-[#b37b36] sm:text-[11px]"><span className="h-px w-8 bg-[#c89b57]"/>{item.eyebrow[language]}</span>
     <h1 className="whitespace-pre-line font-[var(--font-display)] text-[42px] font-semibold leading-[1.02] tracking-[-.035em] text-[#07182b] sm:text-6xl lg:text-[76px]">{item.title[language]}</h1>
     <p className="mt-5 max-w-[390px] text-[12px] leading-6 text-[#26384b] sm:text-[15px] sm:leading-7">{item.subtitle[language]}</p>
     <button type="button" onClick={()=>onSelectDepartment(item.id)} className="mt-7 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#07182b] px-6 text-[11px] font-bold text-white shadow-md transition hover:bg-[#bd8b42] hover:text-[#07182b]">{cta}<ArrowRight size={16}/></button>
    </div>
    <span className="absolute end-5 top-5 hidden h-[94px] w-[94px] items-center justify-center rounded-full border-2 border-white bg-[#c99a54] text-center text-xs font-bold leading-5 text-white shadow-lg sm:flex lg:end-12 lg:top-10">{premium}</span>
   </div>)}
   <div className="absolute inset-x-4 bottom-4 flex items-center justify-between sm:inset-x-7 sm:bottom-6">
    <div className="flex gap-2">{campaigns.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={'Slide '+(index+1)} aria-current={active===index} className={'h-[4px] rounded-full transition-all '+(active===index?'w-10 bg-[#c89b57]':'w-5 bg-[#07182b]/35 hover:bg-[#07182b]/70')}/>)}</div>
    <div className="flex gap-2"><button type="button" onClick={()=>setActive(i=>(i+campaigns.length-1)%campaigns.length)} aria-label="Previous campaign" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#07182b] text-white shadow transition hover:bg-[#c89b57]"><ChevronLeft size={18}/></button><button type="button" onClick={()=>setActive(i=>(i+1)%campaigns.length)} aria-label="Next campaign" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#07182b] text-white shadow transition hover:bg-[#c89b57]"><ChevronRight size={18}/></button></div>
   </div>
  </div>
  <div className="flex items-center justify-between gap-3 border-b border-[#e9e1d5] bg-white px-4 py-3 text-[9px] font-bold uppercase tracking-[.16em] text-[#8b6a3e] sm:px-6 sm:py-4 sm:text-[10px]">
   <span className="flex items-center gap-2"><Sparkles size={14}/>{language==='ar'?'اختيارات الموسم · للنساء والرجال':language==='en'?'THE SEASON EDIT · FOR HER & HIM':'SÉLECTION DE SAISON · POUR ELLE & LUI'}</span><button type="button" onClick={onShopAll} className="shrink-0 underline decoration-[#c89b57] underline-offset-4">{language==='ar'?'تسوق الآن':language==='en'?'SHOP ALL':'TOUT VOIR'}</button>
  </div>
 </section>;
}
