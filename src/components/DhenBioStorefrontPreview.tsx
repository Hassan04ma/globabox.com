import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpLeft, ArrowUpRight, CheckCircle2, ChevronDown, Leaf, Menu, Search, ShoppingBag, ShieldCheck, Truck, X } from 'lucide-react';
import type { Language } from '../types';

type DemoProduct = {
  id: string;
  category: string;
  image: string;
  name: Record<Language, string>;
  description: Record<Language, string>;
  note: Record<Language, string>;
};

const products: DemoProduct[] = [
  {
    id: 'honey',
    category: 'honey',
    image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=900&q=85',
    name: { ar: 'عسل طبيعي مغربي', fr: 'Miel naturel marocain', en: 'Moroccan natural honey' },
    description: { ar: 'عسل بطابع مغربي أصيل، يقدم ضمن تشكيلة المنتجات الطبيعية المختارة.', fr: 'Un miel aux accents du terroir marocain, présenté dans une sélection de produits naturels.', en: 'A taste of Moroccan terroir, featured in a curated natural-products collection.' },
    note: { ar: 'مثال توضيحي — النوع والمصدر يحتاجان إلى التأكيد', fr: 'Exemple de présentation — variété et origine à confirmer', en: 'Display sample — variety and origin to be confirmed' }
  },
  {
    id: 'amlou',
    category: 'amlou',
    image: 'https://images.unsplash.com/photo-1599599810694-b5b37304c041?auto=format&fit=crop&w=900&q=85',
    name: { ar: 'أملو باللوز', fr: 'Amlou aux amandes', en: 'Almond amlou' },
    description: { ar: 'وصفة مستوحاة من المطبخ المغربي، تجمع مذاق اللوز مع لمسة تقليدية.', fr: 'Une spécialité inspirée du savoir-faire marocain, autour de la saveur des amandes.', en: 'A Moroccan-inspired specialty centered on the rich taste of almonds.' },
    note: { ar: 'مثال توضيحي — المكونات والوزن يحتاجان إلى التأكيد', fr: 'Exemple de présentation — ingrédients et poids à confirmer', en: 'Display sample — ingredients and weight to be confirmed' }
  },
  {
    id: 'argan',
    category: 'argan',
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=900&q=85',
    name: { ar: 'زيت الأركان المغربي', fr: 'Huile d’argan du Maroc', en: 'Moroccan argan oil' },
    description: { ar: 'منتج مستوحى من شجرة الأركان المغربية وتراث المنطقة.', fr: 'Un produit inspiré de l’arganier marocain et du patrimoine de sa région.', en: 'A product inspired by Morocco’s argan tree and regional heritage.' },
    note: { ar: 'مثال توضيحي — الاستعمال والجودة يحتاجان إلى التأكيد', fr: 'Exemple de présentation — usage et qualité à confirmer', en: 'Display sample — use and quality to be confirmed' }
  },
  {
    id: 'saffron',
    category: 'saffron',
    image: 'https://images.unsplash.com/photo-1615485500704-8e990f9900f2?auto=format&fit=crop&w=900&q=85',
    name: { ar: 'زعفران مغربي', fr: 'Safran marocain', en: 'Moroccan saffron' },
    description: { ar: 'لمسة من النكهة واللون المستوحاة من المطبخ المغربي الأصيل.', fr: 'Une touche de saveur et de couleur inspirée de la cuisine marocaine.', en: 'A touch of flavor and color inspired by Moroccan cuisine.' },
    note: { ar: 'مثال توضيحي — المنشأ والوزن يحتاجان إلى التأكيد', fr: 'Exemple de présentation — origine et poids à confirmer', en: 'Display sample — origin and weight to be confirmed' }
  }
];

const copy = {
  ar: {
    announcement: 'منتجات مختارة بعناية من روح التراث المغربي',
    nav: ['الرئيسية', 'منتجاتنا', 'قصتنا', 'تواصل معنا'],
    search: 'ابحث عن منتج...',
    heroEyebrow: 'أصالة المغرب في كل اختيار',
    heroTitle: 'من خيرات أرضنا، إلى تفاصيل يومك',
    heroText: 'اكتشف تشكيلة تجريبية مستوحاة من المنتجات المغربية الطبيعية، بتجربة تسوق هادئة وواضحة.',
    explore: 'اكتشف المنتجات',
    story: 'حكاية الجودة والأصالة',
    storyText: 'نحتفي في GLOBABOX بغنى المنتجات المغربية، ونقدم تجربة تجمع بين البساطة، الوضوح، والاهتمام بالتفاصيل.',
    categories: 'اكتشف مجموعاتنا',
    categoriesSub: 'اختيارات مستوحاة من خيرات المغرب',
    products: 'منتجات مختارة',
    productsSub: 'نماذج تجريبية لتصور شكل المتجر',
    view: 'تفاصيل المنتج',
    sample: 'منتج تجريبي',
    price: 'الثمن يحدد لاحقاً',
    benefits: ['اختيارات بعناية', 'معلومات واضحة', 'خدمة زبناء قريبة'],
    delivery: 'التوصيل حسب المدينة',
    cod: 'الدفع عند الاستلام',
    quality: 'تفاصيل المنتج قبل الطلب',
    footer: 'GLOBABOX — نحتفي بالاختيار المغربي',
    preview: 'نسخة معاينة فقط — المنتجات والأثمنة والصور أمثلة وليست عروضاً منشورة.',
    close: 'إغلاق',
    productInfo: 'حول هذا النموذج',
    categoriesNames: ['العسل', 'أملو', 'زيت الأركان', 'الزعفران'],
    menu: 'القائمة'
  },
  fr: {
    announcement: 'Une sélection inspirée du patrimoine marocain',
    nav: ['Accueil', 'Nos produits', 'Notre histoire', 'Contact'],
    search: 'Rechercher un produit...',
    heroEyebrow: 'L’authenticité du Maroc, à chaque choix',
    heroTitle: 'Les trésors de notre terroir, au quotidien',
    heroText: 'Découvrez une sélection de démonstration inspirée des produits naturels marocains, dans une expérience d’achat claire et élégante.',
    explore: 'Découvrir les produits',
    story: 'Une histoire de qualité et d’authenticité',
    storyText: 'GLOBABOX célèbre la richesse des produits marocains avec une expérience simple, transparente et soignée.',
    categories: 'Explorez nos univers',
    categoriesSub: 'Des inspirations venues du terroir marocain',
    products: 'Notre sélection',
    productsSub: 'Des exemples visuels pour imaginer la future boutique',
    view: 'Voir le produit',
    sample: 'Produit exemple',
    price: 'Prix à définir',
    benefits: ['Sélection soignée', 'Informations claires', 'Service client proche'],
    delivery: 'Livraison selon la ville',
    cod: 'Paiement à la réception',
    quality: 'Détails avant commande',
    footer: 'GLOBABOX — L’esprit des produits marocains',
    preview: 'Aperçu uniquement — produits, prix et photos illustratifs, non publiés.',
    close: 'Fermer',
    productInfo: 'À propos de cet exemple',
    categoriesNames: ['Miel', 'Amlou', 'Huile d’argan', 'Safran'],
    menu: 'Menu'
  },
  en: {
    announcement: 'A curated selection inspired by Moroccan heritage',
    nav: ['Home', 'Our products', 'Our story', 'Contact'],
    search: 'Search products...',
    heroEyebrow: 'Moroccan authenticity in every choice',
    heroTitle: 'From the richness of our land to your everyday',
    heroText: 'Explore a demonstration collection inspired by Moroccan natural products, presented through a calm and clear shopping experience.',
    explore: 'Explore products',
    story: 'A story of quality and authenticity',
    storyText: 'GLOBABOX celebrates the richness of Moroccan products through a simple, transparent and thoughtful experience.',
    categories: 'Explore our collections',
    categoriesSub: 'Inspired by the richness of Morocco',
    products: 'Featured selection',
    productsSub: 'Visual samples to shape the future storefront',
    view: 'View product',
    sample: 'Sample product',
    price: 'Price to be confirmed',
    benefits: ['Thoughtful selection', 'Clear information', 'Friendly support'],
    delivery: 'Delivery by destination',
    cod: 'Cash on delivery',
    quality: 'Details before ordering',
    footer: 'GLOBABOX — Inspired by Moroccan products',
    preview: 'Preview only — products, prices and photos are illustrative, not published offers.',
    close: 'Close',
    productInfo: 'About this sample',
    categoriesNames: ['Honey', 'Amlou', 'Argan oil', 'Saffron'],
    menu: 'Menu'
  }
} as const;

export default function DhenBioStorefrontPreview({ language, setLanguage }: { language: Language; setLanguage: (value: Language) => void }) {
  const [activeProduct, setActiveProduct] = useState<DemoProduct | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const t = copy[language];
  const rtl = language === 'ar';
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  const goTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#fbfaf6] text-[#25352d]">
      <div className="bg-[#185b49] px-4 py-2 text-center text-xs font-semibold tracking-wide text-white">{t.announcement}</div>
      <header className="sticky top-0 z-40 border-b border-[#e7e9e1] bg-[#fbfaf6]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <a href="/" className="flex shrink-0 items-center gap-2.5" aria-label="GLOBABOX home">
            <img src="/brand/globabox-mark.svg" alt="" className="h-10 w-10" />
            <span className="text-2xl font-black tracking-tight text-[#174f40]">GLOBA<span className="text-[#b48b42]">BOX</span></span>
          </a>
          <nav className="hidden items-center gap-8 text-sm font-semibold text-[#4e6258] md:flex">
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>{t.nav[0]}</button>
            <button onClick={() => goTo('dhenbio-preview-products')}>{t.nav[1]}</button>
            <button onClick={() => goTo('dhenbio-preview-story')}>{t.nav[2]}</button>
            <a href="mailto:globabox.contact@gmail.com">{t.nav[3]}</a>
          </nav>
          <div className="flex items-center gap-2">
            <label className="hidden items-center gap-2 rounded-full border border-[#e3e6dc] bg-white px-3 py-2 text-sm text-[#78847b] lg:flex">
              <Search size={16} /><input aria-label={t.search} placeholder={t.search} className="w-36 bg-transparent text-xs outline-none" />
            </label>
            <select aria-label="Language" value={language} onChange={e => setLanguage(e.target.value as Language)} className="rounded-full border border-[#dce4dc] bg-white px-3 py-2 text-xs font-bold text-[#245b49]">
              <option value="ar">العربية</option><option value="fr">FR</option><option value="en">EN</option>
            </select>
            <button className="rounded-full p-2 text-[#245b49] md:hidden" onClick={() => setMenuOpen(v => !v)} aria-label={t.menu}>{menuOpen ? <X size={21}/> : <Menu size={21}/>}</button>
          </div>
        </div>
        {menuOpen && <div className="grid gap-1 border-t border-[#e7e9e1] bg-white px-5 py-3 text-sm font-semibold md:hidden">
          <button className="py-2 text-start" onClick={() => window.scrollTo({top:0,behavior:'smooth'})}>{t.nav[0]}</button>
          <button className="py-2 text-start" onClick={() => goTo('dhenbio-preview-products')}>{t.nav[1]}</button>
          <button className="py-2 text-start" onClick={() => goTo('dhenbio-preview-story')}>{t.nav[2]}</button>
          <a className="py-2" href="mailto:globabox.contact@gmail.com">{t.nav[3]}</a>
        </div>}
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl gap-8 px-4 pb-14 pt-8 sm:px-6 md:pb-20 md:pt-12 lg:grid-cols-[1.02fr_.98fr] lg:items-center lg:gap-12 lg:px-8">
          <div className="relative order-2 overflow-hidden rounded-[2rem] bg-[#e8e6d9] lg:order-1">
            <img src="https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=1400&q=90" alt="" className="h-[330px] w-full object-cover sm:h-[440px] lg:h-[510px]" />
            <div className="absolute bottom-5 start-5 rounded-2xl border border-white/60 bg-white/90 px-5 py-4 shadow-lg backdrop-blur">
              <p className="text-xs font-bold text-[#8a713e]">{t.heroEyebrow}</p>
              <p className="mt-1 text-lg font-extrabold text-[#174f40]">{rtl ? 'منتجات من وحي الطبيعة' : language === 'fr' ? 'Inspiré par la nature' : 'Inspired by nature'}</p>
            </div>
          </div>
          <div className="order-1 py-5 lg:order-2">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d7e3d7] bg-[#edf3eb] px-4 py-2 text-xs font-bold text-[#28664f]"><Leaf size={15}/>{t.heroEyebrow}</p>
            <h1 className="max-w-2xl text-4xl font-black leading-[1.25] tracking-tight text-[#174f40] sm:text-5xl lg:text-6xl">{t.heroTitle}</h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-[#69776d] sm:text-lg">{t.heroText}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button onClick={() => goTo('dhenbio-preview-products')} className="inline-flex min-h-12 items-center gap-3 rounded-full bg-[#1d604b] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-[#1d604b]/15 transition hover:-translate-y-0.5 hover:bg-[#164c3b]">{t.explore}<Arrow size={17}/></button>
              <span className="text-xs font-semibold text-[#89938b]">{t.sample}</span>
            </div>
          </div>
        </section>

        <section className="border-y border-[#e9e9df] bg-[#f3f2e9] py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-[#9a7b43]">{t.categoriesSub}</p>
              <h2 className="mt-2 text-3xl font-black text-[#174f40]">{t.categories}</h2>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {products.map((p, i) => <button key={p.id} onClick={() => setActiveProduct(p)} className="group overflow-hidden rounded-2xl bg-white text-start shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                <div className="aspect-[1.35/1] overflow-hidden"><img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105"/></div>
                <div className="flex items-center justify-between px-4 py-4"><span className="font-bold text-[#315a48]">{t.categoriesNames[i]}</span><ArrowUpRight size={17} className="text-[#a48750]"/></div>
              </button>)}
            </div>
          </div>
        </section>

        <section id="dhenbio-preview-products" className="mx-auto max-w-7xl scroll-mt-28 px-4 py-14 sm:px-6 md:py-20 lg:px-8">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a1844c]">{t.productsSub}</p><h2 className="mt-2 text-3xl font-black text-[#174f40] sm:text-4xl">{t.products}</h2></div>
            <span className="rounded-full border border-[#dce6da] bg-[#f0f5ed] px-4 py-2 text-xs font-bold text-[#3d7258]">{t.sample}</span>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {products.map(p => <article key={p.id} className="group overflow-hidden rounded-2xl border border-[#e9e9df] bg-white shadow-[0_8px_30px_rgba(36,63,46,.04)] transition hover:-translate-y-1 hover:shadow-xl">
              <button onClick={() => setActiveProduct(p)} className="block w-full overflow-hidden bg-[#f2f0e8] text-start">
                <div className="aspect-square overflow-hidden"><img src={p.image} alt={p.name[language]} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105"/></div>
              </button>
              <div className="p-4 sm:p-5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#a1844c]">{t.sample}</p>
                <h3 className="mt-2 min-h-12 text-sm font-extrabold leading-6 text-[#244d3b] sm:text-base">{p.name[language]}</h3>
                <p className="mt-2 text-xs leading-6 text-[#778278]">{p.description[language]}</p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eff0e9] pt-4">
                  <span className="text-xs font-bold text-[#6c7b6f]">{t.price}</span>
                  <button onClick={() => setActiveProduct(p)} className="rounded-full bg-[#1d604b] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#164c3b]">{t.view}</button>
                </div>
              </div>
            </article>)}
          </div>
        </section>

        <section id="dhenbio-preview-story" className="bg-[#174f40] py-14 text-white sm:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-2 md:items-center lg:px-8">
            <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#d7c18f]">{rtl ? 'GLOBABOX' : 'GLOBABOX'}</p><h2 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">{t.story}</h2><p className="mt-5 max-w-xl text-sm leading-8 text-white/75 sm:text-base">{t.storyText}</p></div>
            <div className="grid gap-3 sm:grid-cols-3">
              {t.benefits.map((b, i) => <div key={b} className="rounded-2xl border border-white/15 bg-white/5 p-5"><CheckCircle2 className="mb-4 text-[#e1c98e]" size={23}/><p className="text-sm font-bold">{b}</p></div>)}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-4 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:px-8">
          {[{icon:Truck,label:t.delivery},{icon:ShieldCheck,label:t.cod},{icon:Leaf,label:t.quality}].map(({icon:Icon,label}) => <div key={label} className="flex items-center gap-4 rounded-2xl border border-[#e7e9e1] bg-white p-5"><span className="rounded-xl bg-[#edf3eb] p-3 text-[#28664f]"><Icon size={21}/></span><span className="text-sm font-bold text-[#315a48]">{label}</span></div>)}
        </section>
      </main>

      <footer className="bg-[#103d32] px-4 py-10 text-center text-white">
        <img src="/brand/globabox-mark.svg" alt="" className="mx-auto mb-3 h-11 w-11"/>
        <p className="text-xl font-black tracking-tight">GLOBA<span className="text-[#d9bf83]">BOX</span></p>
        <p className="mt-2 text-sm text-white/70">{t.footer}</p>
        <p className="mx-auto mt-5 max-w-3xl rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs leading-6 text-white/75">{t.preview}</p>
        <a href="mailto:globabox.contact@gmail.com" className="mt-5 inline-block text-xs font-semibold text-[#e5d19e]">globabox.contact@gmail.com</a>
      </footer>

      {activeProduct && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#102d24]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={activeProduct.name[language]} onClick={() => setActiveProduct(null)}>
        <div className="relative grid w-full max-w-3xl overflow-hidden rounded-3xl bg-[#fbfaf6] shadow-2xl sm:grid-cols-2" onClick={e => e.stopPropagation()}>
          <button onClick={() => setActiveProduct(null)} aria-label={t.close} className="absolute end-3 top-3 z-10 rounded-full bg-white/90 p-2 text-[#315a48] shadow"><X size={18}/></button>
          <img src={activeProduct.image} alt={activeProduct.name[language]} className="h-64 w-full object-cover sm:h-full"/>
          <div className="p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[#a1844c]">{t.productInfo}</p>
            <h3 className="mt-3 text-2xl font-black text-[#174f40]">{activeProduct.name[language]}</h3>
            <p className="mt-4 text-sm leading-7 text-[#69776d]">{activeProduct.description[language]}</p>
            <p className="mt-4 rounded-xl bg-[#f0f3eb] p-3 text-xs leading-6 text-[#617064]">{activeProduct.note[language]}</p>
            <p className="mt-5 text-sm font-bold text-[#315a48]">{t.price}</p>
            <button onClick={() => setActiveProduct(null)} className="mt-6 w-full rounded-full bg-[#1d604b] px-5 py-3 text-sm font-bold text-white">{t.close}</button>
          </div>
        </div>
      </div>}
    </div>
  );
}
