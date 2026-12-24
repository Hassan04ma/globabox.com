import { useEffect, useRef, useState } from 'react';
import { bannerSrcSet } from '../utils/responsiveImage';
import type { Language, Category } from '../types';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { DEFAULT_HOME_SLIDES, type HomeSlide } from '../storefrontSettings';

interface Props{language:Language;categories:Category[];slides?:HomeSlide[];onShopAll:()=>void;onSelectDepartment:(id:string)=>void;}

/**
 * Homepage campaign slider (slides from Admin → Vitrine, with safe defaults).
 * The product is never hidden behind the text:
 *  - phones: photo on top, text underneath;
 *  - tablets & PC: text panel beside the photo ("split"), or a full panoramic banner for very wide photos ("wide", PC only).
 * All slides share one grid cell, so the frame takes the height of the tallest slide.
 */
export default function HomeBannerSlider({language,slides,onSelectDepartment}:Props){
 const campaigns=(slides&&slides.length?slides:DEFAULT_HOME_SLIDES).filter(s=>s.active!==false);
 const [active,setActive]=useState(0);
 const [paused,setPaused]=useState(false);
 const touchX=useRef(0);
 const total=campaigns.length;
 useEffect(()=>{setActive(0);},[total]);
 useEffect(()=>{
  if(total<2||paused)return;
  const timer=window.setInterval(()=>setActive(index=>(index+1)%total),6500);
  return()=>window.clearInterval(timer);
 },[total,paused]);
 if(!total)return null;
 const rtl=language==='ar';
 const cta=language==='ar'?'اكتشف المجموعة':language==='en'?'Discover now':'Découvrir maintenant';
 const prev=()=>setActive(i=>(i+total-1)%total),next=()=>setActive(i=>(i+1)%total);
 const PrevIcon=rtl?ChevronRight:ChevronLeft, NextIcon=rtl?ChevronLeft:ChevronRight;

 const Copy=({item,index,isActive,overlay,compact}:{item:HomeSlide;index:number;isActive:boolean;overlay?:boolean;compact?:boolean})=>{
  const Heading=index===0?'h1':'h2';
  return <div className={'gb-fashion-hero-copy flex flex-col justify-center '+(overlay?'max-w-[620px]':'')}>
   {item.eyebrow[language]&&<span className="mb-3 inline-flex items-center gap-3 text-[10px] font-semibold tracking-[.3em] text-[#7f6334] sm:mb-4 sm:text-[12px]"><span className="h-px w-8 bg-[#B89455]"/>{item.eyebrow[language]}</span>}
   <Heading className={'gb-hero-title whitespace-pre-line leading-[1.04] text-[#59483B] '+(compact?'line-clamp-2 text-[30px] sm:text-[40px]':'text-[34px] sm:text-[46px] lg:text-[58px] xl:text-[66px] 2xl:text-[78px]')}>{item.title[language]}</Heading>
   {item.subtitle[language]&&<p className={'mt-3 max-w-[420px] text-[13px] leading-6 text-[#6b5a4c] sm:mt-4 sm:text-[15px] sm:leading-7 2xl:text-[17px] '+(compact?'line-clamp-2':'')}>{item.subtitle[language]}</p>}
   <button type="button" tabIndex={isActive?0:-1} onClick={()=>onSelectDepartment(item.department)} className="mt-5 inline-flex min-h-11 w-fit items-center gap-3 rounded-full bg-[#59483B] px-6 text-[12px] font-semibold tracking-wide text-white shadow-sm transition hover:bg-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455] sm:mt-6">{cta}<ArrowRight size={16} className={rtl?'rotate-180':''} aria-hidden="true"/></button>
  </div>;
 };

 const imgProps=(item:HomeSlide,index:number)=>({
  src:item.image, srcSet:bannerSrcSet(item.image), alt:item.alt, decoding:'async' as const,
  fetchPriority:(index===0?'high':'auto') as 'high'|'auto', loading:(index===0?'eager':'lazy') as 'eager'|'lazy',
 });
 const mirror=(item:HomeSlide)=>item.mirror?{scale:'-1 1'}:{};

 return <section className="gb-fashion-hero relative w-full overflow-hidden bg-[#F7F3ED]" aria-roledescription="carousel" aria-label="GLOBABOX" dir={rtl?'rtl':'ltr'}
   onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
   onTouchStart={e=>{touchX.current=e.touches[0].clientX;}}
   onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-touchX.current;if(Math.abs(dx)>45){(dx<0)!==rtl?next():prev();}}}>
  <div className="grid">
   {campaigns.map((item,index)=>{
    const isActive=active===index;
    const fit=item.fit||'cover';
    return <div key={item.id} role="group" aria-roledescription="slide" aria-label={(index+1)+' / '+total} aria-hidden={!isActive}
      className={'[grid-area:1/1] transition-opacity duration-700 '+(isActive?'z-[1] opacity-100':'pointer-events-none opacity-0')}>

     {/* Phones (and tablets for panoramic photos): photo on top, text below — nothing covers the product. */}
     <div className={'flex h-full flex-col '+(fit==='wide'?'lg:hidden':'md:hidden')}>
      {/* Same photo frame on every slide, so the slider never jumps or leaves a gap. */}
      <div className="relative h-[clamp(260px,68vw,380px)] w-full shrink-0 overflow-hidden bg-[#efe7dc] md:h-[360px]">
       <img {...imgProps(item,index)} sizes="100vw" style={{objectPosition:fit==='contain'?'center':item.position,...mirror(item)}}
        className={'gb-fashion-hero-image absolute inset-0 h-full w-full object-cover '+(isActive?'is-active':'')}/>
      </div>
      <div className="flex flex-1 items-center px-6 pb-10 pt-5 sm:px-10"><Copy item={item} index={index} isActive={isActive} compact/></div>
     </div>

     {fit==='wide'
      /* PC: panoramic banner, full width, copy on the calm side. */
      ?<div className="relative hidden h-[clamp(440px,27.5vw,600px)] overflow-hidden lg:block">
        <img {...imgProps(item,index)} sizes="100vw" style={{objectPosition:item.position,...mirror(item)}}
         className={'gb-fashion-hero-image absolute inset-0 h-full w-full object-cover '+(isActive?'is-active':'')}/>
        <div className={'gb-hero-veil absolute inset-0 '+(rtl?'is-rtl':'')}/>
        <div className="absolute inset-y-0 start-0 flex w-[46%] items-center ps-20 2xl:ps-28"><Copy item={item} index={index} isActive={isActive} overlay/></div>
       </div>
      /* Tablets & PC: text panel beside the photo. */
      :<div className="hidden h-[440px] grid-cols-[minmax(0,42fr)_minmax(0,58fr)] md:grid lg:h-[clamp(460px,30vw,640px)]">
        <div className="flex items-center bg-gradient-to-br from-[#F7F3ED] to-[#efe6d8] px-10 lg:px-16 xl:px-20 2xl:px-28"><Copy item={item} index={index} isActive={isActive}/></div>
        {fit==='contain'
         ?<div className="flex items-center justify-center overflow-hidden bg-[#efe6d8] p-6 lg:p-10">
           <img {...imgProps(item,index)} sizes="(min-width:768px) 58vw, 100vw" style={mirror(item)}
            className="h-full max-h-full w-auto max-w-full rounded-2xl object-contain shadow-[0_24px_60px_rgba(89,72,59,.18)]"/>
          </div>
         :<div className="relative overflow-hidden">
           <img {...imgProps(item,index)} sizes="(min-width:768px) 58vw, 100vw" style={{objectPosition:item.position,...mirror(item)}}
            className={'gb-fashion-hero-image absolute inset-0 h-full w-full object-cover '+(isActive?'is-active':'')}/>
          </div>}
       </div>}
    </div>;
   })}
  </div>
  {total>1&&<>
   <button type="button" onClick={prev} aria-label={language==='ar'?'الشريحة السابقة':language==='en'?'Previous slide':'Diapositive précédente'} className="absolute start-3 top-1/2 z-[2] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dccd] bg-white/90 text-[#59483B] shadow-sm transition hover:border-[#B89455] hover:text-[#B89455] md:start-5 md:flex md:h-11 md:w-11"><PrevIcon size={20}/></button>
   <button type="button" onClick={next} aria-label={language==='ar'?'الشريحة التالية':language==='en'?'Next slide':'Diapositive suivante'} className="absolute end-3 top-1/2 z-[2] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dccd] bg-white/90 text-[#59483B] shadow-sm transition hover:border-[#B89455] hover:text-[#B89455] md:end-5 md:flex md:h-11 md:w-11"><NextIcon size={20}/></button>
   <div className="absolute inset-x-0 bottom-2 z-[2] flex justify-center gap-0.5">{campaigns.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={(language==='ar'?'الشريحة ':language==='en'?'Slide ':'Diapositive ')+(index+1)} aria-current={active===index} className="group grid h-6 min-w-6 place-items-center px-1"><span className={'block h-2.5 rounded-full transition-all '+(active===index?'w-7 bg-[#B89455]':'w-2.5 bg-white ring-1 ring-[#d9cdbb] group-hover:bg-[#B89455]')}/></button>)}</div>
  </>}
 </section>;
}
