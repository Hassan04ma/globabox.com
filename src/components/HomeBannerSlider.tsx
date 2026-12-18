import { useEffect, useMemo, useState } from 'react';
import type { Language, Category } from '../types';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
interface Props{language:Language;categories:Category[];onShopAll:()=>void;onSelectDepartment:(id:string)=>void;}
export default function HomeBannerSlider({language,onShopAll,onSelectDepartment}:Props){
 const slides=useMemo(()=>STORE_DEPARTMENTS.filter(category=>category.image).slice(0,6),[]);
 const [active,setActive]=useState(0);
 useEffect(()=>{if(slides.length<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=window.setInterval(()=>setActive(index=>(index+1)%slides.length),6500);return()=>window.clearInterval(timer);},[slides.length]);
 const slide=slides[active];
 const title=language==='ar'?'الأناقة تبدأ من التفاصيل':language==='en'?'An eye for every detail':'L’élégance, dans chaque détail.';
 const subtitle=language==='ar'?'قطع مختارة للنساء والرجال، بتصميم يرافق أسلوبك كل يوم.':language==='en'?'Considered pieces for her and him, made to move with your everyday style.':'Des pièces choisies pour elle et lui, pensées pour accompagner votre style.';
 const discover=language==='ar'?'اكتشف المجموعة':language==='en'?'Discover the collection':'Découvrir la collection';
 return <section className="gb-fashion-hero mx-auto w-full max-w-[1600px] px-3 pt-4 sm:px-6 lg:px-10" aria-label="GLOBABOX campaign">
  <div className="relative min-h-[330px] overflow-hidden bg-[#dce2e7] sm:min-h-[430px] lg:min-h-[560px]">
   {slides.map((item,index)=><button key={item.id} type="button" onClick={()=>onSelectDepartment(item.id)} aria-hidden={active!==index} tabIndex={active===index?0:-1} className={'absolute inset-0 h-full w-full text-start transition-opacity duration-1000 '+(active===index?'opacity-100':'pointer-events-none opacity-0')}>
    <img src={item.image} alt="" className={"gb-fashion-hero-image absolute inset-0 h-full w-full object-cover object-center "+(active===index?"is-active":"")} loading={index===0?'eager':'lazy'}/>
    <span className="absolute inset-0 bg-gradient-to-r from-[#111d2b]/65 via-[#111d2b]/20 to-transparent"/>
    <span className="gb-fashion-hero-copy absolute inset-y-0 start-0 flex max-w-[720px] flex-col justify-center px-6 text-white sm:px-12 lg:px-20">
     <span className="text-[9px] font-bold uppercase tracking-[.28em] text-white/80">GLOBABOX · THE STYLE EDIT</span>
     <span className="mt-5 font-[var(--font-display)] text-4xl font-medium leading-[1.06] tracking-[-.035em] sm:text-5xl lg:text-7xl">{item.name[language]||item.name.fr||title}</span>
     <span className="mt-5 max-w-md text-xs leading-6 text-white/90 sm:text-sm sm:leading-7">{subtitle}</span>
     <span className="mt-8 inline-flex w-fit items-center gap-3 border-b border-white/70 pb-2 text-[10px] font-bold uppercase tracking-[.17em]">{discover}<ArrowUpRight size={15}/></span>
    </span>
   </button>)}
   {!slide&&<button type="button" onClick={onShopAll} className="flex min-h-[330px] w-full flex-col justify-center px-8 text-start sm:min-h-[430px]"><span className="font-[var(--font-display)] text-4xl">{title}</span><span className="mt-3 text-sm">{subtitle}</span></button>}
   {slides.length>1&&<div className="absolute inset-x-5 bottom-5 flex items-center justify-between sm:inset-x-8 sm:bottom-8">
    <div className="flex gap-2">{slides.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={'Slide '+(index+1)} aria-current={active===index} className={'h-[3px] transition-all '+(active===index?'w-10 bg-white':'w-5 bg-white/45 hover:bg-white/80')}/>)}</div>
    <div className="flex gap-2"><button type="button" onClick={()=>setActive(i=>(i+slides.length-1)%slides.length)} aria-label="Previous campaign" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/50 text-white transition hover:bg-white hover:text-[#17283b]"><ChevronLeft size={17}/></button><button type="button" onClick={()=>setActive(i=>(i+1)%slides.length)} aria-label="Next campaign" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/50 text-white transition hover:bg-white hover:text-[#17283b]"><ChevronRight size={17}/></button></div>
   </div>}
  </div>
  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e9ed] py-4 text-[9px] font-semibold uppercase tracking-[.15em] text-[#687684] sm:py-5 sm:text-[10px]">
   <span>{language==='ar'?'اختيارات الموسم · للنساء والرجال':language==='en'?'THE SEASON EDIT · FOR HER & HIM':'SÉLECTION DE SAISON · POUR ELLE & LUI'}</span><span className="hidden sm:inline">DISCOVER · SELECT · MAKE IT YOURS</span>
  </div>
 </section>;
}
