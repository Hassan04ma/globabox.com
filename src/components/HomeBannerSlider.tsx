import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpLeft, Banknote, PackageCheck, ShoppingBag, Truck } from 'lucide-react';
import type { Language, Category } from '../types';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';

interface Props {
  language: Language;
  categories: Category[];
  onShopAll: () => void;
  onSelectDepartment: (id: string) => void;
}

type SlideCopy = { eyebrow: string; title: string; description: string; primary: string; secondary: string; collection: string };
type Slide = { id: string; categories: string[]; copy: Record<Language, SlideCopy> };

const slides: Slide[] = [
  {
    id: 'home', categories: ['maison', 'cuisine', 'eclairage', 'entretien'],
    copy: {
      fr: { eyebrow: 'GLOBABOX · LE SHOPPING EN TOUTE SIMPLICITÉ', title: 'De belles idées pour chaque espace de votre maison.', description: 'Découvrez des essentiels pour la maison, la cuisine et le quotidien. Des univers à explorer, une expérience simple et des prix affichés clairement.', primary: 'Explorer la boutique', secondary: 'Voir la maison', collection: 'L’univers maison' },
      ar: { eyebrow: 'GLOBABOX · تسوق أسهل كل يوم', title: 'أفكار جميلة لكل ركن في منزلك.', description: 'اكتشف اختيارات متنوعة للمنزل والمطبخ والحياة اليومية، مع تجربة تسوق سهلة وأثمنة واضحة.', primary: 'اكتشف المتجر', secondary: 'تسوق المنزل', collection: 'عالم المنزل' },
      en: { eyebrow: 'GLOBABOX · SHOP WITH EASE', title: 'Fresh finds for every corner of your home.', description: 'Explore useful home, kitchen and everyday essentials in a simple store experience with clear prices.', primary: 'Explore the store', secondary: 'Shop home', collection: 'The home edit' }
    }
  },
  {
    id: 'tech', categories: ['technologie', 'beaute', 'mode', 'bureau'],
    copy: {
      fr: { eyebrow: 'TECHNOLOGIE · BEAUTÉ · STYLE', title: 'Les accessoires qui font la différence.', description: 'Parcourez nos univers technologie, beauté, mode et bureau pour trouver les accessoires utiles à votre quotidien.', primary: 'Découvrir les produits', secondary: 'Explorer la technologie', collection: 'Tech & lifestyle' },
      ar: { eyebrow: 'التكنولوجيا · الجمال · الأناقة', title: 'إكسسوارات صغيرة بتأثير كبير.', description: 'تصفح أقسام التكنولوجيا والجمال والموضة والمكتب واكتشف منتجات مفيدة لحياتك اليومية.', primary: 'اكتشف المنتجات', secondary: 'قسم التكنولوجيا', collection: 'التكنولوجيا ونمط الحياة' },
      en: { eyebrow: 'TECH · BEAUTY · STYLE', title: 'Smart accessories. Everyday inspiration.', description: 'Browse technology, beauty, fashion and office essentials selected for everyday use.', primary: 'Discover products', secondary: 'Explore technology', collection: 'Tech & lifestyle' }
    }
  },
  {
    id: 'family', categories: ['automobile', 'sport_loisirs', 'enfants', 'animaux'],
    copy: {
      fr: { eyebrow: 'AUTO · SPORT · FAMILLE', title: 'Prêt pour toutes vos envies et aventures.', description: 'Des accessoires auto aux loisirs et aux essentiels de la famille, explorez les catégories qui vous ressemblent.', primary: 'Voir tous les produits', secondary: 'Explorer le sport', collection: 'Pour vos activités' },
      ar: { eyebrow: 'السيارات · الرياضة · العائلة', title: 'استعد لكل نشاط ومغامرة.', description: 'من إكسسوارات السيارات إلى الرياضة ومستلزمات العائلة، اكتشف الأقسام التي تناسب احتياجاتك.', primary: 'شاهد جميع المنتجات', secondary: 'اكتشف الرياضة', collection: 'لعالمك وأنشطتك' },
      en: { eyebrow: 'AUTO · SPORT · FAMILY', title: 'Ready for the things you love to do.', description: 'From car accessories to sports, leisure and family essentials, explore collections made for everyday life.', primary: 'Shop all products', secondary: 'Explore sports', collection: 'For your everyday' }
    }
  },
  {
    id: 'discover', categories: ['jardin', 'bureau', 'animaux', 'eclairage'],
    copy: {
      fr: { eyebrow: 'JARDIN · BUREAU · ANIMAUX', title: 'Encore plus d’univers à découvrir.', description: 'Inspirez-vous, explorez de nouvelles catégories et trouvez facilement les produits qui vous facilitent la vie.', primary: 'Parcourir la boutique', secondary: 'Explorer le jardin', collection: 'À découvrir aussi' },
      ar: { eyebrow: 'الحديقة · المكتب · الحيوانات', title: 'عوالم أخرى تستحق الاكتشاف.', description: 'اكتشف أقساماً متنوعة ومنتجات عملية تساعدك في تفاصيل الحياة اليومية.', primary: 'تصفح المتجر', secondary: 'اكتشف الحديقة', collection: 'اكتشف المزيد' },
      en: { eyebrow: 'GARDEN · OFFICE · PETS', title: 'There is always something more to discover.', description: 'Explore more categories and find practical products that make everyday moments easier.', primary: 'Browse the store', secondary: 'Explore garden', collection: 'More to explore' }
    }
  }
];

export default function HomeBannerSlider({ language, categories, onShopAll, onSelectDepartment }: Props) {
  const [active, setActive] = useState(0);
  const rtl = language === 'ar';

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setActive(index => (index + 1) % slides.length), 7000);
    return () => window.clearInterval(timer);
  }, []);

  const slide = slides[active];
  const copy = slide.copy[language] || slide.copy.fr;
  const go = (id?: string) => id ? onSelectDepartment(id) : onShopAll();
  const categoryData = slide.categories.map(id => {
    const category = categories.find(item => item.id === id) || STORE_DEPARTMENTS.find(item => item.id === id);
    return category ? { id, category } : null;
  }).filter((item): item is { id: string; category: Category } => Boolean(item));
  const previous = () => setActive(index => (index - 1 + slides.length) % slides.length);
  const next = () => setActive(index => (index + 1) % slides.length);

  return (
    <section className="w-full px-3 pb-7 pt-5 sm:px-5 lg:px-8 lg:pb-9" dir={rtl ? 'rtl' : 'ltr'} aria-label="GLOBABOX featured collections">
      <div className="relative isolate mx-auto max-w-[1760px] overflow-hidden rounded-[26px] bg-[#f3eee7] shadow-[0_24px_70px_rgba(36,59,50,.18)] sm:rounded-[34px]">
        <div className="pointer-events-none absolute -start-28 -top-32 h-96 w-96 rounded-full bg-[#d4a95d]/15 blur-3xl"/>
        <div className="pointer-events-none absolute -bottom-40 end-1/4 h-96 w-96 rounded-full bg-[#8eaf91]/25 blur-3xl"/>
        <div key={slide.id} className="relative grid min-h-[300px] grid-cols-1 items-center gap-7 px-4 py-7 sm:min-h-[340px] sm:px-8 sm:py-9 lg:min-h-[360px] lg:grid-cols-[.88fr_1.12fr] lg:gap-10 lg:px-12 lg:py-10 xl:px-16">
          <div className="relative z-10 max-w-[650px] self-center text-[#27231f] animate-globabox-enter">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#e7ded2] bg-white/70 px-4 py-2 text-[10px] font-extrabold tracking-[.13em] text-[#9a622d] shadow-sm sm:mb-6 sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-[#f2c879] shadow-[0_0_12px_rgba(242,200,121,.8)]"/>
              {copy.eyebrow}
            </div>
            <h1 className="max-w-[680px] text-[34px] font-black leading-[1.12] tracking-[-.035em] sm:text-5xl lg:text-[54px] xl:text-[62px]">{copy.title}</h1>
            <p className="mt-5 max-w-[560px] text-sm leading-7 text-[#27231f]/78 sm:mt-6 sm:text-base sm:leading-8">{copy.description}</p>
            <div className="mt-7 flex flex-wrap gap-3 sm:mt-8">
              <button type="button" onClick={onShopAll} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#d69a55] px-5 py-3 text-sm font-extrabold text-[#243b32] shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#f5cc83] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <ShoppingBag size={18}/>{copy.primary}<ArrowDownRight size={17} className={rtl ? 'rotate-90' : ''}/>
              </button>
              <button type="button" onClick={() => go(slide.categories[0])} className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/30 bg-white/8 px-5 py-3 text-sm font-bold text-[#27231f] transition hover:border-white/60 hover:bg-white/15">
                {copy.secondary}<ArrowUpLeft size={17} className={rtl ? 'rotate-180' : ''}/>
              </button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-[#27231f]/75 sm:mt-9">
              <span className="flex items-center gap-2"><Truck size={16} className="text-[#9bd1a9]"/>{rtl ? 'توصيل داخل المغرب' : language === 'en' ? 'Delivery across Morocco' : 'Livraison au Maroc'}</span>
              <span className="flex items-center gap-2"><Banknote size={16} className="text-[#f2c879]"/>{rtl ? 'الدفع عند الاستلام' : language === 'en' ? 'Cash on delivery' : 'Paiement à la livraison'}</span>
            </div>
          </div>

          <div className="relative min-w-0 self-stretch animate-globabox-enter">
            <div className="mb-3 flex items-center justify-between px-1 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#27231f]/65 sm:text-xs">
              <span>{copy.collection}</span><span>{String(active + 1).padStart(2, '0')} <span className="text-[#27231f]/35">/ {String(slides.length).padStart(2, '0')}</span></span>
            </div>
            <div className="grid h-[210px] grid-cols-2 grid-rows-3 gap-3 sm:h-[250px] sm:gap-4 lg:h-[270px] lg:min-h-0">
              {categoryData.map(({ id, category }, index) => (
                <a key={id} href={'/?category=' + encodeURIComponent(id)}
                  onClick={event => { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); go(id); }}
                  aria-label={category.name[language] || category.name.fr}
                  className={'group relative isolate min-h-0 overflow-hidden rounded-[20px] border border-[#e7ded2] bg-[#365a48] shadow-[0_12px_30px_rgba(0,0,0,.22)] transition duration-500 hover:-translate-y-1 hover:border-white/50 hover:shadow-2xl sm:rounded-[24px] ' + (index === 0 ? 'col-span-2 row-span-1 lg:col-span-1 lg:row-span-3' : 'row-span-1')}>
                  <img src={category.image} alt="" loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'auto'} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"/>
                  <span className="absolute inset-0 bg-gradient-to-t from-[#142a21]/90 via-[#142a21]/15 to-transparent"/>
                  <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 text-[#27231f] sm:p-4">
                    <span className="text-sm font-extrabold leading-snug drop-shadow sm:text-base">{category.name[language] || category.name.fr}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/15 backdrop-blur transition group-hover:bg-[#d69a55] group-hover:text-[#243b32]"><ArrowUpLeft size={16} className={rtl ? 'rotate-180' : ''}/></span>
                  </span>
                </a>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2" aria-label="Slide navigation">
                {slides.map((item,index)=><button key={item.id} type="button" onClick={()=>setActive(index)} aria-label={`Go to slide ${index+1}`} aria-current={active===index?'true':undefined}
                  className={'h-2.5 rounded-full transition-all '+(active===index?'w-8 bg-[#d69a55]':'w-2.5 bg-white/45 hover:bg-white/80')}/>)}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={previous} aria-label={language==='ar'?'الشريحة السابقة':'Previous slide'} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/70 text-[#27231f] transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ArrowLeft size={18}/></button>
                <button type="button" onClick={next} aria-label={language==='ar'?'الشريحة التالية':'Next slide'} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/70 text-[#27231f] transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ArrowRight size={18}/></button>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-white/70" aria-hidden="true"><div key={active} className="h-full w-full origin-left bg-[#d69a55] animate-globabox-progress"/></div>
      </div>
      <div className="mx-auto mt-4 grid max-w-[1760px] grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-[#e1e9df] bg-white px-4 py-3 text-xs font-bold text-[#365a48] shadow-[0_4px_18px_rgba(36,59,50,.045)]"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf3eb] text-[#4d9366]"><Truck size={19}/></span>{rtl ? 'التوصيل داخل المغرب' : language === 'en' ? 'Delivery across Morocco' : 'Livraison au Maroc'}</div>
        <div className="flex items-center gap-3 rounded-2xl border border-[#e1e9df] bg-white px-4 py-3 text-xs font-bold text-[#365a48] shadow-[0_4px_18px_rgba(36,59,50,.045)]"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fff4df] text-[#c58b2c]"><Banknote size={19}/></span>{rtl ? 'الدفع عند الاستلام' : language === 'en' ? 'Cash on delivery' : 'Paiement à la livraison'}</div>
        <div className="flex items-center gap-3 rounded-2xl border border-[#e1e9df] bg-white px-4 py-3 text-xs font-bold text-[#365a48] shadow-[0_4px_18px_rgba(36,59,50,.045)]"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf0fb] text-[#527bb7]"><PackageCheck size={19}/></span>{rtl ? 'مصاريف التوصيل واضحة' : language === 'en' ? 'Clear delivery fees' : 'Frais de livraison clairs'}</div>
      </div>
    </section>
  );
}