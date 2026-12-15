import { useEffect, useState } from 'react';
import type { Language, Category } from '../types';

interface Props {
  language: Language;
  categories: Category[];
  onShopAll: () => void;
  onSelectDepartment: (id: string) => void;
}

export default function HomeBannerSlider({language,categories,onShopAll,onSelectDepartment}:Props) {
  const slides = categories.filter(category=>category.image).slice(0,4);
  const [active,setActive] = useState(0);
  useEffect(()=>{
    if(slides.length<2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer=window.setInterval(()=>setActive(index=>(index+1)%slides.length),5500);
    return ()=>window.clearInterval(timer);
  },[slides.length]);
  const slide=slides[active];
  const title=language==='ar'?'اكتشف اختيارات GLOBABOX':language==='en'?'Discover GLOBABOX picks':'L’art du quotidien commence ici.';
  const subtitle=language==='ar'?'منتجات مختارة لتسهيل تفاصيل حياتك اليومية.':language==='en'?'Useful finds for the moments that make up everyday life.':'Des idées utiles pour rendre votre quotidien plus simple.';
  return (
    <section className="mx-auto w-full max-w-[1440px] px-3 pt-3 sm:px-6 lg:px-8" aria-label="GLOBABOX">
      <div className="relative h-[176px] overflow-hidden bg-[#eeeae4] sm:h-[210px] lg:h-[245px]">
        {slides.map((item,index)=>(
          <button key={item.id} type="button" onClick={()=>onSelectDepartment(item.id)} aria-hidden={active!==index} tabIndex={active===index?0:-1}
            className={'absolute inset-0 h-full w-full text-start transition-opacity duration-700 '+(active===index?'opacity-100':'pointer-events-none opacity-0')}>
            <img src={item.image} alt="" className="absolute inset-0 h-full w-full object-cover" loading={index===0?'eager':'lazy'}/>
            <span className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-transparent"/>
            <span className="absolute inset-y-0 start-0 flex max-w-[620px] flex-col justify-center px-5 text-white sm:px-9 lg:px-14">
              <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-white/80">GLOBABOX</span>
              <span className="mt-2 text-2xl font-bold leading-tight sm:text-3xl lg:text-4xl">{item.name[language]||item.name.fr||title}</span>
              <span className="mt-2 max-w-md text-xs leading-5 text-white/90 sm:text-sm">{subtitle}</span>
              <span className="mt-4 inline-flex w-fit items-center border-b border-[#f1a64a] pb-1 text-xs font-bold">{language==='ar'?'اكتشف الآن':language==='en'?'Discover now':'Découvrir'}</span>
            </span>
          </button>
        ))}
        {!slide && <button type="button" onClick={onShopAll} className="flex h-full w-full flex-col justify-center bg-[#eeeae4] px-6 text-start"><span className="text-2xl font-bold">{title}</span><span className="mt-2 text-sm text-[#555]">{subtitle}</span></button>}
        {slides.length>1 && <div className="absolute bottom-3 end-4 flex gap-2">{slides.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={'Slide '+(index+1)} className={'h-1.5 rounded-full transition-all '+(active===index?'w-7 bg-[#f1a64a]':'w-2 bg-white/80')}/>)}</div>}
      </div>
    </section>
  );
}
