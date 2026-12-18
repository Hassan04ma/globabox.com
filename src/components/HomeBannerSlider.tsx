import { useEffect, useState } from 'react';
import type { Language, Category } from '../types';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
interface Props{language:Language;categories:Category[];onShopAll:()=>void;onSelectDepartment:(id:string)=>void;}
const campaigns=[
 {id:'women',eyebrow:{fr:'NEW COLLECTION',ar:'تشكيلة جديدة',en:'NEW COLLECTION'},title:{fr:'Élégance\nIntemporelle',ar:'أناقة\nخالدة',en:'Timeless\nElegance'},subtitle:{fr:'Découvrez notre nouvelle collection de mode et d’accessoires.',ar:'اكتشفي تشكيلتنا الجديدة من الأزياء والإكسسوارات.',en:'Discover our new collection of fashion and accessories.'},image:'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=2200&q=90',position:'center 34%',alt:'Luxury women fashion editorial'},
 {id:'men',eyebrow:{fr:'COLLECTION HOMME',ar:'تشكيلة الرجال',en:'MENSWEAR COLLECTION'},title:{fr:'Le Style\nAvec Assurance',ar:'أسلوب\nبثقة',en:'Style With\nConfidence'},subtitle:{fr:'Des essentiels modernes pour affirmer votre allure.',ar:'قطع عصرية تبرز أناقتك في كل مناسبة.',en:'Modern essentials to define your personal style.'},image:'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=2200&q=90',position:'center 32%',alt:'Modern menswear editorial'},
 {id:'sacs',eyebrow:{fr:'ACCESSOIRES SIGNATURE',ar:'إكسسوارات مميزة',en:'SIGNATURE ACCESSORIES'},title:{fr:'Le Détail\nQui Vous Distingue',ar:'تفاصيل\nتصنع الفرق',en:'Details That\nSet You Apart'},subtitle:{fr:'Sacs et accessoires choisis pour sublimer chaque silhouette.',ar:'حقائب وإكسسوارات مختارة لتكمل إطلالتك.',en:'Bags and accessories selected to elevate every look.'},image:'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=2200&q=90',position:'center 45%',alt:'Elegant designer handbag'}
];
export default function HomeBannerSlider({language,onShopAll,onSelectDepartment}:Props){
 const [active,setActive]=useState(0);
 useEffect(()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=window.setInterval(()=>setActive(index=>(index+1)%campaigns.length),6500);return()=>window.clearInterval(timer);},[]);
 const c=campaigns[active],rtl=language==='ar';
 const cta=language==='ar'?'اكتشف المجموعة':language==='en'?'Discover now':'Découvrir maintenant';
 const premium=language==='ar'?'أناقة راقية':language==='en'?'PREMIUM STYLE':'Style Premium';
 const prev=()=>setActive(i=>(i+campaigns.length-1)%campaigns.length),next=()=>setActive(i=>(i+1)%campaigns.length);
 return <section className="gb-fashion-hero relative w-full overflow-hidden" aria-label="GLOBABOX campaign" dir={rtl?'rtl':'ltr'}>
  <div className="gb-fashion-hero-frame relative h-[350px] overflow-hidden bg-[#eee8df] sm:h-[390px] lg:h-[400px]">
   {campaigns.map((item,index)=><div key={item.id} aria-hidden={active!==index} className={'absolute inset-0 transition-opacity duration-700 '+(active===index?'opacity-100':'pointer-events-none opacity-0')}>
    <img src={item.image} alt={item.alt} style={{objectPosition:item.position}} className={'gb-fashion-hero-image absolute inset-0 h-full w-full object-cover '+(active===index?'is-active':'')} loading={index===0?'eager':'lazy'}/>
    <div className="absolute inset-0 bg-gradient-to-r from-[#f8f5ef]/98 via-[#f8f5ef]/86 to-[#f8f5ef]/0 sm:from-[#f8f5ef]/96 sm:via-[#f8f5ef]/68 sm:to-transparent"/>
    <div className="gb-fashion-hero-copy absolute inset-y-0 start-0 flex w-[78%] max-w-[560px] flex-col justify-center px-6 sm:w-[50%] sm:px-10 lg:px-16">
     <span className="mb-4 inline-flex items-center gap-3 text-[9px] font-bold tracking-[.28em] text-[#bd8b42] sm:text-[12px]"><span className="h-px w-9 bg-[#c89b57]"/>{item.eyebrow[language]}<span className="h-px w-9 bg-[#c89b57]"/></span>
     <h1 className="whitespace-pre-line font-[var(--font-display)] text-[42px] font-semibold leading-[.98] tracking-[-.035em] text-[#07182b] sm:text-[58px] lg:text-[72px]">{item.title[language]}</h1>
     <p className="mt-5 max-w-[360px] text-[12px] leading-6 text-[#182a3c] sm:text-[15px] sm:leading-7">{item.subtitle[language]}</p>
     <button type="button" onClick={()=>onSelectDepartment(item.id)} className="mt-6 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#07182b] px-6 text-[11px] font-bold text-white shadow-md transition hover:bg-[#bd8b42] hover:text-[#07182b]">{cta}<ArrowRight size={16}/></button>
    </div>
    <span className="absolute end-[4.5%] top-[15%] hidden h-[94px] w-[94px] items-center justify-center rounded-full border-2 border-white bg-[#c99a54] text-center text-xs font-bold leading-5 text-white shadow-lg sm:flex">{premium}</span>
   </div>)}
   <button type="button" onClick={prev} aria-label="Previous campaign" className="absolute start-5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#07182b]/95 text-white shadow-lg transition hover:bg-[#c89b57]"><ChevronLeft size={22}/></button>
   <button type="button" onClick={next} aria-label="Next campaign" className="absolute end-5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#07182b]/95 text-white shadow-lg transition hover:bg-[#c89b57]"><ChevronRight size={22}/></button>
   <div className="absolute inset-x-0 bottom-4 flex justify-center gap-3">{campaigns.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={'Slide '+(index+1)} aria-current={active===index} className={'h-3 w-3 rounded-full border-2 border-white shadow transition '+(active===index?'bg-[#c89b57]':'bg-white/80 hover:bg-[#c89b57]')}/>)}</div>
  </div>
 </section>;
}