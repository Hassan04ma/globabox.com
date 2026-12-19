import { useEffect, useState } from 'react';
import { bannerSrcSet } from '../utils/responsiveImage';
import type { Language, Category } from '../types';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { DEFAULT_HOME_SLIDES, type HomeSlide } from '../storefrontSettings';

interface Props{language:Language;categories:Category[];slides?:HomeSlide[];onShopAll:()=>void;onSelectDepartment:(id:string)=>void;}

/** Homepage campaign slider. Slides come from the admin ("Vitrine") via D1, with safe defaults. */
export default function HomeBannerSlider({language,slides,onSelectDepartment}:Props){
 const campaigns=(slides&&slides.length?slides:DEFAULT_HOME_SLIDES).filter(s=>s.active!==false);
 const [active,setActive]=useState(0);
 const total=campaigns.length;
 useEffect(()=>{setActive(0);},[total]);
 useEffect(()=>{
  if(total<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const timer=window.setInterval(()=>setActive(index=>(index+1)%total),7000);
  return()=>window.clearInterval(timer);
 },[total]);
 if(!total)return null;
 const rtl=language==='ar';
 const cta=language==='ar'?'اكتشف المجموعة':language==='en'?'Discover now':'Découvrir maintenant';
 const prev=()=>setActive(i=>(i+total-1)%total),next=()=>setActive(i=>(i+1)%total);
 const PrevIcon=rtl?ChevronRight:ChevronLeft, NextIcon=rtl?ChevronLeft:ChevronRight;
 return <section className="gb-fashion-hero relative w-full overflow-hidden bg-[#F7F3ED]" aria-roledescription="carousel" aria-label="GLOBABOX" dir={rtl?'rtl':'ltr'}>
  <div className="gb-fashion-hero-frame relative h-[400px] overflow-hidden sm:h-[460px] md:h-[500px] lg:h-[clamp(440px,27.5vw,600px)]">
   {campaigns.map((item,index)=>{
    const isActive=active===index;
    return <div key={item.id} role="group" aria-roledescription="slide" aria-label={(index+1)+' / '+total} aria-hidden={!isActive}
      className={'absolute inset-0 transition-opacity duration-700 '+(isActive?'opacity-100':'pointer-events-none opacity-0')}>
     <img src={item.image} srcSet={bannerSrcSet(item.image)} sizes="100vw" alt={item.alt} style={{objectPosition:item.position,...(item.mirror?{scale:'-1 1'}:{})}} decoding="async"
      fetchPriority={index===0?'high':'auto'} loading={index===0?'eager':'lazy'}
      className={'gb-fashion-hero-image absolute inset-0 h-full w-full object-cover '+(isActive?'is-active':'')}/>
     {/* Copy always sits on the left, over the calm part of the photo, in every language. */}
     <div className={'gb-hero-veil absolute inset-0 '+(rtl?'is-rtl':'')}/>
     <div className={'gb-fashion-hero-copy absolute inset-y-0 left-0 flex max-w-[600px] flex-col justify-center px-6 sm:px-12 lg:px-20 2xl:max-w-[760px] 2xl:px-28 '+(rtl?'w-[88%] md:w-[60%] lg:w-[42%]':'w-[88%] md:w-[60%] lg:w-[46%]')}>
      {item.eyebrow[language]&&<span className="mb-4 inline-flex items-center gap-3 text-[10px] font-semibold tracking-[.3em] text-[#9c7b43] sm:text-[12px]"><span className="h-px w-8 bg-[#B89455]"/>{item.eyebrow[language]}</span>}
      {index===0
       ?<h1 className="gb-hero-title whitespace-pre-line text-[38px] leading-[1.02] text-[#59483B] sm:text-[52px] lg:text-[64px] xl:text-[72px] 2xl:text-[84px]">{item.title[language]}</h1>
       :<h2 className="gb-hero-title whitespace-pre-line text-[38px] leading-[1.02] text-[#59483B] sm:text-[52px] lg:text-[64px] xl:text-[72px] 2xl:text-[84px]">{item.title[language]}</h2>}
      {item.subtitle[language]&&<p className="mt-4 max-w-[380px] text-[13px] leading-6 text-[#6b5a4c] sm:text-[15px] sm:leading-7 2xl:max-w-[460px] 2xl:text-[17px]">{item.subtitle[language]}</p>}
      <button type="button" tabIndex={isActive?0:-1} onClick={()=>onSelectDepartment(item.department)} className="mt-6 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#59483B] px-6 text-[12px] font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]">{cta}<ArrowRight size={16} className={rtl?'rotate-180':''} aria-hidden="true"/></button>
     </div>
    </div>;
   })}
   {total>1&&<>
    <button type="button" onClick={prev} aria-label={language==='ar'?'الشريحة السابقة':language==='en'?'Previous slide':'Diapositive précédente'} className="absolute start-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dccd] bg-white/90 text-[#59483B] shadow-sm transition hover:border-[#B89455] hover:text-[#B89455] sm:start-5 sm:flex sm:h-11 sm:w-11"><PrevIcon size={20}/></button>
    <button type="button" onClick={next} aria-label={language==='ar'?'الشريحة التالية':language==='en'?'Next slide':'Diapositive suivante'} className="absolute end-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dccd] bg-white/90 text-[#59483B] shadow-sm transition hover:border-[#B89455] hover:text-[#B89455] sm:end-5 sm:flex sm:h-11 sm:w-11"><NextIcon size={20}/></button>
    <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2.5">{campaigns.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={(language==='ar'?'الشريحة ':language==='en'?'Slide ':'Diapositive ')+(index+1)} aria-current={active===index} className={'h-2.5 rounded-full transition-all '+(active===index?'w-7 bg-[#B89455]':'w-2.5 bg-white ring-1 ring-[#d9cdbb] hover:bg-[#B89455]')}/>)}</div>
   </>}
  </div>
 </section>;
}
