import type { Gender } from './gender';
import type { ProductVideo } from './productVideos';
import type { L10n, OrderOption, PublicVariants, ShippingInfo, SizeGuide, SpecValue, SwatchKind } from './variants/types';
import { CALL_PHONE_DISPLAY, WHATSAPP_BUSINESS_NUMBER, WHATSAPP_BUSINESS_LINK } from './contactConfig';
export interface Product {
  id: string;
  name: {
    fr: string;
    ar: string;
    en: string;
  };
  price: number; // in DH
  originalPrice?: number;
  description: {
    fr: string;
    ar: string;
    en: string;
  };
  features: {
    fr: string[];
    ar: string[];
    en: string[];
  };
  category: string;
  subcategory?: string;
  /** Homme ou Femme ; absent = genre à vérifier (voir src/gender.ts). */
  gender?: Gender;
  /** Optional merchandising and search keywords (no secrets). */
  tags?: string[];
  /** Public product reference for warehouse/inventory bookkeeping. */
  sku?: string;
  barcode?: string;
  /** Editable search appearance; crawling depends on the hosting/rendering setup. */
  seoTitle?: string;
  seoDescription?: string;
  /** For source-referenced stock: verified only after supplier confirmation. */
  needsSupplierVerification?: boolean;
  imageRightsConfirmed?: boolean;
  readyToPublish?: boolean;
  sourceUrl?: string;
  supplier?: string;
  /** Confidential purchase price (MAD). Returned only to staff with product_costs.view; never in the public catalogue. */
  purchasePrice?: number;
  image: string;
  images: string[];
  /** Textes ALT des photos d’un produit sans variantes, par adresse de photo. */
  imageAlts?: Record<string, { fr?: string; ar?: string; en?: string }>;
  fallbackImage?: string;
  fallbackImages?: string[];
  additionalImages: string[];
  /** Product videos (uploaded to R2 or external HTTPS links), max 5, shown in the gallery after the photos. */
  videos?: ProductVideo[];
  rating: number;
  reviewsCount: number;
  inStock: boolean;
  stockStatus?: 'in_stock' | 'limited' | 'out_of_stock';
  bestSeller?: boolean;
  newArrival?: boolean;
  featured?: boolean;
  isActive?: boolean;
  visibilityChanged?: boolean;
  sortOrder?: number;
  createdAt?: string;
  sizes?: string[];
  colors?: string[];
  /** 'variants' : couleurs, tailles et options gérées par variante (prix, stock, photos propres). */
  variantMode?: 'simple' | 'variants';
  variants?: PublicVariants;
  specs?: SpecValue[];
  shippingInfo?: ShippingInfo;
  sizeGuide?: SizeGuide;
  /** Administration : brouillon dont le prix n'est pas encore confirmé. */
  priceMissing?: boolean;
  variantSummary?: { count: number; active: number; stock: number; low: number; colors: Array<{ hex?: string[]; kind?: SwatchKind; image?: string; label: L10n }> };
  /** Renseignés quand le produit est vu à travers une variante (panier, commande). */
  variantId?: string;
  variantOptions?: OrderOption[];
  variantMaxQty?: number;
  /** Clearly labelled, non-orderable sample item used only in isolated preview deployments. */
  isDemo?: boolean;
}

export interface Category {
  id: string;
  name: {
    fr: string;
    ar: string;
    en: string;
  };
  image: string;
  description?: {
    fr: string;
    ar: string;
    en: string;
  };
}

export const CATEGORIES: Category[] = [
  {id:'women',name:{fr:'Mode Femme',ar:'أزياء نسائية',en:'Women'},image:'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85'},
  {id:'men',name:{fr:'Mode Homme',ar:'أزياء رجالية',en:'Men'},image:'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=900&q=85'},
  {id:'sacs',name:{fr:'Sacs & Maroquinerie',ar:'الحقائب والمنتجات الجلدية',en:'Bags & Leather'},image:'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85'},
  {id:'chaussures',name:{fr:'Chaussures',ar:'الأحذية',en:'Shoes'},image:'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=85'},
  {id:'sandales',name:{fr:'Sandales',ar:'الصنادل',en:'Sandals'},image:'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=900&q=85'},
  {id:'echarpes',name:{fr:'Écharpes & Foulards',ar:'الأوشحة والكاشكولات',en:'Scarves & Shawls'},image:'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=900&q=85'},
  {id:'accessoires-mode',name:{fr:'Accessoires',ar:'الإكسسوارات',en:'Accessories'},image:'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85'},
  {id:'portefeuilles',name:{fr:'Portefeuilles & Ceintures',ar:'المحافظ والأحزمة',en:'Wallets & Belts'},image:'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85'}
];

export const PRODUCTS: Product[] = [
  // ==================== 1. BEST SELLERS FIRST ====================
  {
    id: "tente-dome-camping-2-3-personnes",
    name: {
      fr: "Tente Dôme Camping 2-3 Personnes - Montage Rapide",
      ar: "خيمة دوم للتخييم 2-3 أشخاص سهلة التركيب",
      en: "2-3 Person Dome Camping Tent - Quick Setup"
    },
    price: 400,
    originalPrice: 499,
    description: {
      fr: "Profitez de vos sorties camping, bivouac, pêche ou voyage avec cette tente dôme pratique et confortable. Son design léger et son montage rapide la rendent idéale pour les aventures en plein air, les week-ends en nature et les sorties en famille ou entre amis. Elle offre un bon espace intérieur, une entrée large et une structure stable pour une utilisation simple et efficace.",
      ar: "استمتع برحلات التخييم والسفر والصيد مع هذه الخيمة العملية والمريحة. تصميمها الخفيف وسهولة تركيبها يجعلها مناسبة للرحلات في الطبيعة، الويكاند، والسفر مع العائلة أو الأصدقاء. توفر مساحة داخلية جيدة ومدخلًا واسعًا وهيكلًا ثابتًا للاستعمال السهل والمريح.",
      en: "Enjoy camping, bivouac, fishing trips, and outdoor adventures with this practical dome tent. Its lightweight design and quick setup make it ideal for weekends in nature, family trips, and outdoor activities. It offers comfortable interior space, a wide entrance, and a stable structure for easy use."
    },
    features: {
      fr: [
        "Convient pour 2 à 3 personnes",
        "Montage rapide et facile",
        "Entrée large et confortable",
        "Design léger et pratique",
        "Idéale pour camping, pêche, voyage et nature",
        "Facile à transporter",
        "Structure stable pour les sorties outdoor"
      ],
      ar: [
        "مناسبة لشخصين إلى 3 أشخاص",
        "سهلة وسريعة التركيب",
        "مدخل واسع ومريح",
        "تصميم خفيف وعملي",
        "مثالية للتخييم والصيد والسفر والطبيعة",
        "سهلة الحمل والتنقل",
        "هيكل ثابت ومناسب للأنشطة الخارجية"
      ],
      en: [
        "Suitable for 2 to 3 people",
        "Quick and easy setup",
        "Wide and comfortable entrance",
        "Lightweight and practical design",
        "Ideal for camping, fishing, travel, and nature trips",
        "Easy to carry",
        "Stable structure for outdoor use"
      ]
    },
    category: "tentes",
    image: "/products/tente-dome-camping-2-3-personnes/1.png",
    images: [
      "/products/tente-dome-camping-2-3-personnes/1.png",
      "/products/tente-dome-camping-2-3-personnes/2.png",
      "/products/tente-dome-camping-2-3-personnes/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1537905569824-f89f14cceb68?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1537905569824-f89f14cceb68?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&q=80&w=600"
    ],
    rating: 4.9,
    reviewsCount: 124,
    inStock: true,
    bestSeller: true,
    newArrival: true,
    sizes: ["2-3 personnes", "4 places (+150 DH)"],
    colors: ["Vert militaire", "Bleu Cobalt"]
  },
  {
    id: "tente-dome-3p",
    name: {
      fr: "Tente Dôme Imperméable 3 Personnes",
      ar: "خيمة دوم مضادة للماء لـ 3 أشخاص",
      en: "Waterproof 3-Person Dome Tent"
    },
    price: 499,
    originalPrice: 650,
    description: {
      fr: "Conçue pour vos aventures en montagne et camping, cette tente est robuste, spacieuse, imperméable et offre un montage rapide en moins de 5 minutes.",
      ar: "تم تصميم هذه الخيمة لتناسب مغامراتك في الجبال والتخييم، وهي متينة وواسعة ومقاومة للماء وسهلة التركيب في أقل من 5 دقائق.",
      en: "Designed for mountain adventures and camping, this tent is robust, spacious, waterproof and sets up in less than 5 minutes."
    },
    features: {
      fr: ["Imperméabilité Schmerber 3000mm", "Double toit pour éviter la condensation", "Arceaux en fibre de verre haute résistance", "Sac de transport inclus"],
      ar: ["مقاومة للماء 3000 ملم", "سقف مزدوج لمنع التكثيف", "أعمدة متينة للغاية من ألياف الزجاج", "حقيبة حمل مرفقة"],
      en: ["3000mm waterproof rating", "Double layout roof prevents condensation", "High strength fiberglass poles", "Carry bag included"]
    },
    category: "tentes",
    image: "/products/tente-dome-3p/1.png",
    images: [
      "/products/tente-dome-3p/1.png",
      "/products/tente-dome-3p/2.png",
      "/products/tente-dome-3p/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&q=80&w=600"
    ],
    rating: 4.8,
    reviewsCount: 42,
    inStock: true,
    bestSeller: true
  },
  {
    id: "sac-couchage-extreme",
    name: {
      fr: "Sac de Couchage Grand Froid -10°C",
      ar: "كيس نوم للطقس شديد البرودة -10 درجات",
      en: "Cold Weather -10°C Sleeping Bag"
    },
    price: 349,
    originalPrice: 450,
    description: {
      fr: "Affrontez confortablement les nuits les plus froides de l'Atlas marocain. Rembourrage thermique haute densité de type momie avec collerette anti-froid.",
      ar: "واجه بثقة الليالي الأكثر برودة في الأطلس المغربي. حشو حراري عالي الكثافة على شكل مومياء مع ياقة مانعة للبرد.",
      en: "Comfortably handle the coldest nights in the Moroccan Atlas. Mummy-style high density thermal filling with draft collar."
    },
    features: {
      fr: ["Température confort 0°C / Limite -10°C", "Tissu extérieur déperlant indéchirable", "Capuche ajustable avec cordon", "Fermeture double curseur autobloquant"],
      ar: ["حرارة الراحة 0° درجة / الحد الأقصى -10° درجات", "قماش نسيج خارجي طارد للماء ومقاوم للتمزق", "غطاء رأس قابل للتعديل برباط", "سحاب ذو اتجاهين للإغلاق التلقائي"],
      en: ["Comfort rating 0°C / Extreme limit -10°C", "Ripstop water-repellent outer shell", "Adjustable hood with drawstring", "Dual-slider auto-locking zip"]
    },
    category: "sacs_de_couchage",
    image: "/products/sac-couchage-extreme/1.png",
    images: [
      "/products/sac-couchage-extreme/1.png",
      "/products/sac-couchage-extreme/2.png",
      "/products/sac-couchage-extreme/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1515621061946-eff1c2a352bd?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.9,
    reviewsCount: 18,
    inStock: true,
    bestSeller: true
  },
  {
    id: "lanterne-led-solaire",
    name: {
      fr: "Lanterne de Camping Solaire Rechargeable USB",
      ar: "مصباح تخييم يشحن بالطاقة الشمسية و USB",
      en: "Solar & USB Rechargeable Camping Lantern"
    },
    price: 180,
    originalPrice: 250,
    description: {
      fr: "Lanterne ultra-lumineuse avec panneau solaire intégré et batterie externe pour recharger vos téléphones en plein bivouac.",
      ar: "فانوس فائق الإضاءة مزود بلوح شمسي مدمج ومخزن طاقة لشحن الهواتف in عمق المعسكر.",
      en: "Ultra-bright lantern with integrated solar panel and power bank functionality to recharge your phones at camp."
    },
    features: {
      fr: ["Puissance 800 Lumens réglable", "Batterie interne rechargeable 4400mAh", "Panneau solaire de secours pliable", "Résistance à la pluie IPX5"],
      ar: ["إضاءة 800 لومن قابلة للتعديل", "بطارية داخلية قابلة لإعادة الشحن 4400 مللي أمبير", "لوح طاقة شمسية للطوارئ", "مقاوم للمطر بمعيار IPX5"],
      en: ["Adjustable 800 Lumens brightness", "4400mAh internal rechargeable battery", "Emergency backing solar panel", "IPX5 rainproof protection"]
    },
    category: "camping",
    image: "/products/lanterne-led-solaire/1.png",
    images: [
      "/products/lanterne-led-solaire/1.png",
      "/products/lanterne-led-solaire/2.png",
      "/products/lanterne-led-solaire/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1508873696983-2df519f0397e?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.7,
    reviewsCount: 33,
    inStock: true,
    bestSeller: true
  },
  {
    id: "boots-trekk-pro",
    name: {
      fr: "Chaussures de Randonnée Trekking Pro",
      ar: "حذاء للمشي لمسافات طويلة وتريكنغ برو",
      en: "Trekking Pro Hiking Boots"
    },
    price: 550,
    originalPrice: 750,
    description: {
      fr: "Chaussures montantes imperméables avec semelle Vibram tout-terrain. Idéal pour de longues randonnées en montagne rocheuse.",
      ar: "حذاء برقبة مرتفعة مقاوم للماء مع نعل بميزة امتصاص الصدم الصدمات لكل التضاريس. خيار رائع لمسافات طويلة في الجبال الصخرية.",
      en: "High-top waterproof outdoor boots with extreme grip Vibram outer sole. Ideal for lengthy treks on jagged mountains."
    },
    features: {
      fr: ["Membrane imper-respirante double couche", "Semelle antidérapante crantée", "Protection pare-pierres intégrale"],
      ar: ["غشاء عازل ومسامي مزدوج الطبقة", "نعل خشن مانع للانزلاق", "حماية مدمجة ضد الصخور والحصى"],
      en: ["Double-layer waterproof-breathable liner", "High-traction deep-groove rubber sole", "All-around stone guard bumper"]
    },
    category: "chaussures",
    image: "/products/boots-trekk-pro/1.png",
    images: [
      "/products/boots-trekk-pro/1.png",
      "/products/boots-trekk-pro/2.png",
      "/products/boots-trekk-pro/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1520639888713-7851133b1ed0?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1461141346587-763ab02bced9?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "https://images.unsplash.com/photo-1461141346587-763ab02bced9?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&q=80&w=600"
    ],
    rating: 4.8,
    reviewsCount: 31,
    inStock: true,
    bestSeller: true,
    sizes: ["40", "41", "42", "43", "44", "45"],
    colors: ["Marron Bivouac", "Gris Anthracite"]
  },
  {
    id: "rechaud-et-popote",
    name: {
      fr: "Pack Réchaud à Gaz + Kit Cuisine complet",
      ar: "باقة موقد الغاز + طقم أواني المطبخ المتكامل",
      en: "Gas Stove + Complete Camping Kitchen Cookware"
    },
    price: 299,
    originalPrice: 399,
    description: {
      fr: "L'ensemble ultime pour cuisiner vos repas chauds n'importe où. Comprend un mini réchaud pliable piézoélectrique et des casseroles gigognes en aluminium anodisé.",
      ar: "المجموعة الأتم لطهي وجباتك الساخنة في أي مكان. تشتمل على موقد غاز صغير قابل للطي وبورسلين طهي متداخل خفيف الوزن.",
      en: "The ultimate kit to cook hot meals anywhere. Includes a piezo-ignition folding gas mini stove and nesting lightweight anodized helper pots."
    },
    features: {
      fr: ["Réchaud ultra-compact flamme réglable", "Comprend : 1 casserole, 1 poêle, 2 bols, couverts pliants et louche", "Poignées isolées thermiquement", "Poids total seulement 420g dans sa housse"],
      ar: ["موقد فائق الصغر بشعلة قابلة للضبط", "يشمل: قدر، مقلاة، وعاءين، أدوات مائدة قابلة للطي ومغرفة", "مقابض معزولة حرارياً لحماية يديك", "وزن إجمالي 420 غرام فقط في كيس الضغط"],
      en: ["Ultra-compact stove with micro control valve", "Includes: 1 pot, 1 frying pan, 2 bowls, folding cutlery and spatula", "Heat-resistant foldable handles", "Total package weight only 420g in carry pouch"]
    },
    category: "rechauds",
    image: "/products/rechaud-et-popote/1.png",
    images: [
      "/products/rechaud-et-popote/1.png",
      "/products/rechaud-et-popote/2.png",
      "/products/rechaud-et-popote/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1598048604770-5bfa37b1cc11?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.8,
    reviewsCount: 19,
    inStock: true,
    bestSeller: true
  },
  {
    id: "rechaud-gaz-camping",
    name: {
      fr: "Réchaud gaz camping avec cartouche",
      ar: "موقد غاز للتخييم مع قارورة",
      en: "Camping Gas Stove with Cartridge"
    },
    price: 289,
    originalPrice: 320,
    description: {
      fr: "Réchaud portable pratique pour cuisiner facilement pendant le camping, les sorties nature et les voyages.",
      ar: "موقد غاز محمول عملي للطبخ أثناء التخييم والرحلات والسفر.",
      en: "Portable camping gas stove for easy outdoor cooking, camping and travel."
    },
    features: {
      fr: [
        "Léger et facile à transporter",
        "Compatible avec cartouche de gaz",
        "Idéal pour camping, bivouac, pêche et randonnées",
        "Structure métallique stable",
        "Facile à installer et à utiliser"
      ],
      ar: [
        "خفيف وسهل الحمل",
        "متوافق مع قارورة الغاز",
        "مناسب للتخييم والصيد والرحلات",
        "هيكل معدني ثابت",
        "سهل التركيب والاستعمال"
      ],
      en: [
        "Lightweight and easy to carry",
        "Compatible with gas cartridge",
        "Ideal for camping, fishing and hiking",
        "Stable metal structure",
        "Easy to install and use"
      ]
    },
    category: "rechauds",
    image: "/products/rechaud-gaz-camping/1.png",
    images: [
      "/products/rechaud-gaz-camping/1.png",
      "/products/rechaud-gaz-camping/2.png",
      "/products/rechaud-gaz-camping/3.png",
      "/products/rechaud-gaz-camping/4.png",
      "/products/rechaud-gaz-camping/5.png",
      "/products/rechaud-gaz-camping/6.png",
      "/products/rechaud-gaz-camping/7.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1598048604770-5bfa37b1cc11?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1598048604770-5bfa37b1cc11?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1508873696983-2df519f0397e?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "/products/rechaud-gaz-camping/2.png",
      "/products/rechaud-gaz-camping/3.png",
      "/products/rechaud-gaz-camping/4.png",
      "/products/rechaud-gaz-camping/5.png",
      "/products/rechaud-gaz-camping/6.png",
      "/products/rechaud-gaz-camping/7.png"
    ],
    rating: 4.8,
    reviewsCount: 35,
    inStock: true,
    stockStatus: "in_stock",
    bestSeller: true,
    newArrival: true
  },
  {
    id: "lampe-frontale-rechargeable",
    name: {
      fr: "Lampe frontale rechargeable LED",
      ar: "مصباح رأس قابل للشحن LED",
      en: "Rechargeable LED Headlamp"
    },
    price: 249,
    originalPrice: 300,
    description: {
      fr: "Lampe frontale rechargeable puissante, idéale pour camping, pêche, randonnée, travaux de nuit et situations d’urgence.",
      ar: "مصباح رأس قوي قابل للشحن، مناسب للتخييم والصيد والمشي الليلي والأعمال الليلية والطوارئ.",
      en: "Powerful rechargeable headlamp, ideal for camping, fishing, hiking, night work and emergencies."
    },
    features: {
      fr: [
        "Éclairage LED puissant",
        "Rechargeable par câble USB",
        "Bandeau réglable confortable",
        "Idéale pour camping, randonnée et pêche",
        "Batterie incluse selon disponibilité du pack",
        "Pratique pour les travaux de nuit"
      ],
      ar: [
        "إضاءة LED قوية",
        "قابلة للشحن عبر USB",
        "حزام رأس قابل للتعديل ومريح",
        "مناسبة للتخييم والرحلات والصيد",
        "بطاريات مرفقة حسب توفر الباك",
        "عملية للأعمال الليلية"
      ],
      en: [
        "Powerful LED lighting",
        "USB rechargeable",
        "Comfortable adjustable head strap",
        "Ideal for camping, hiking and fishing",
        "Batteries included depending on pack availability",
        "Practical for night work"
      ]
    },
    category: "outdoor-tools",
    image: "/products/lampe-frontale-rechargeable/1.png",
    images: [
      "/products/lampe-frontale-rechargeable/1.png",
      "/products/lampe-frontale-rechargeable/2.png",
      "/products/lampe-frontale-rechargeable/3.png",
      "/products/lampe-frontale-rechargeable/4.png",
      "/products/lampe-frontale-rechargeable/5.png",
      "/products/lampe-frontale-rechargeable/6.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1508873696983-2df519f0397e?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1508873696983-2df519f0397e?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1540324155974-72413d906757?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1533630800539-7561f224b2aa?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "/products/lampe-frontale-rechargeable/2.png",
      "/products/lampe-frontale-rechargeable/3.png",
      "/products/lampe-frontale-rechargeable/4.png",
      "/products/lampe-frontale-rechargeable/5.png",
      "/products/lampe-frontale-rechargeable/6.png"
    ],
    rating: 4.8,
    reviewsCount: 42,
    inStock: true,
    stockStatus: "in_stock",
    bestSeller: true,
    newArrival: true
  },
  {
    id: "matelas-gonflable-camping",
    name: {
      fr: "Matelas gonflable camping avec oreiller",
      ar: "مرتبة تخييم قابلة للنفخ مع وسادة",
      en: "Inflatable Camping Sleeping Pad with Pillow"
    },
    price: 249,
    originalPrice: 300,
    description: {
      fr: "Matelas gonflable léger et confortable avec oreiller intégré, idéal pour le camping, les voyages, la randonnée et les nuits en plein air.",
      ar: "مرتبة تخييم خفيفة ومريحة قابلة للنفخ مع وسادة مدمجة، مناسبة للتخييم والسفر والرحلات والمبيت في الهواء الطلق.",
      en: "Lightweight and comfortable inflatable sleeping pad with integrated pillow, ideal for camping, travel, hiking and outdoor sleeping."
    },
    features: {
      fr: [
        "Matelas gonflable avec oreiller intégré",
        "Léger, compact et facile à transporter",
        "Surface alvéolée confortable",
        "Idéal pour camping, trekking et bivouac",
        "Livré avec housse de rangement",
        "Facile à gonfler et à dégonfler"
      ],
      ar: [
        "مرتبة قابلة للنفخ مع وسادة مدمجة",
        "خفيفة وسهلة الحمل",
        "سطح مريح بتصميم سداسي",
        "مناسبة للتخييم والرحلات والمبيت",
        "مرفقة بكيس للتخزين",
        "سهلة النفخ والتفريغ"
      ],
      en: [
        "Inflatable sleeping pad with integrated pillow",
        "Lightweight and easy to carry",
        "Comfortable honeycomb surface",
        "Ideal for camping, trekking and bivouac",
        "Comes with storage bag",
        "Easy to inflate and deflate"
      ]
    },
    category: "sacs_de_couchage",
    image: "/products/matelas-gonflable-camping/1.png",
    images: [
      "/products/matelas-gonflable-camping/1.png",
      "/products/matelas-gonflable-camping/2.png",
      "/products/matelas-gonflable-camping/3.png",
      "/products/matelas-gonflable-camping/4.png",
      "/products/matelas-gonflable-camping/5.png",
      "/products/matelas-gonflable-camping/6.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1515621061946-eff1c2a352bd?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1515621061946-eff1c2a352bd?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1508873696983-2df519f0397e?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "/products/matelas-gonflable-camping/2.png",
      "/products/matelas-gonflable-camping/3.png",
      "/products/matelas-gonflable-camping/4.png",
      "/products/matelas-gonflable-camping/5.png",
      "/products/matelas-gonflable-camping/6.png"
    ],
    rating: 4.8,
    reviewsCount: 29,
    inStock: true,
    stockStatus: "in_stock",
    bestSeller: true,
    newArrival: true
  },
  {
    id: "allume-feu-mag",
    name: {
      fr: "Allume-Feu de Survie Magnésium XXL",
      ar: "مفتاح إشعال النار التكتيكي مغنسيوم الحجم الكبير",
      en: "XXL Outdoor Survival Magnesium Fire Starter"
    },
    price: 65,
    originalPrice: 99,
    description: {
      fr: "Idéal pour allumer votre réchaud ou feu de camp en toutes conditions de vent, d'altitude, de pluie ou de froid.",
      ar: "مثالي لإشعال مواقد الغاز أو نار التخييم تحت كافة ظروف الرياح، الارتفاع، المطر أو حتى البرد القارس.",
      en: "Reliably strike high temperature sparks in any wind, altitude, rain or extreme chill."
    },
    features: {
      fr: ["Génère des étincelles à 3000°C", "Plus de 15 000 coups d'utilisation garantie", "Comprend sifflet de survie et micro-règle", "Cordelette paracorde tressée"],
      ar: ["يولد شرارات بدرجة حرارة 3000 مئوية", "مضمون للاستخدام لأكثر من 15,000 ضربة", "يحتوي صافرة طوارئ ومسطرة مصغرة", "حبل عسكري باراكورد مضفر"],
      en: ["Generates sparks exceeding 3000°C", "Over 15,000 strikes guaranteed durability", "Includes a loud emergency whistle and micro rule", "Paracord lanyard loop"]
    },
    category: "accessoires",
    image: "/products/allume-feu-mag/1.png",
    images: [
      "/products/allume-feu-mag/1.png",
      "/products/allume-feu-mag/2.png",
      "/products/allume-feu-mag/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1618336753974-aae8e04506aa?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.9,
    reviewsCount: 54,
    inStock: true,
    bestSeller: true
  },
  {
    id: "pack-bivouac-essentiel",
    name: {
      fr: "Pack Bivouac Essentiel (Tente + Sac + Réchaud)",
      ar: "حزمة المبيت الأساسية (خيمة + كيس نوم + موقد غاز)",
      en: "Essential Off-Grid Pack (Tent + sleeping bag + Gas Stove)"
    },
    price: 999,
    originalPrice: 1450,
    description: {
      fr: "Le pack tout-en-un idéal pour vous équiper complet à prix défiant toute concurrence. L'indispensable pour vos premières aventures au Maroc !",
      ar: "الباقة المتكاملة الكل في واحد المثالية للاستعداد للرحلات بسعر استثنائي لا يقارن بالأسواق. الخيار الفارق لمغامراتك الأولى بالمملكة !",
      en: "The full-stack perfect matching package to save on camping start gear. Absolutely necessary for beginners exploring Moroccan beauty."
    },
    features: {
      fr: ["1x Tente Dôme 3p", "1x Sac de Couchage Momie Confortable", "1x Réchaud Mini Piezo", "Livraison Express Offerte gratuite partout au Maroc"],
      ar: ["خيمة دوم تسع 3 أشخاص", "كيس نوم نومي فاخر عازل", "موقد غاز ميني بيزو صغير ومتين", "توصيل سريع مجاني بالكامل لكافة المدن بالمغرب"],
      en: ["1x 3-Person Waterproof Dome Tent", "1x Cozy Mummy Temperature Sleeping Bag", "1x Ultra-compact Piezo Ignitor Gas Stove", "Free Express Delivery Included anywhere in Morocco"]
    },
    category: "offres_packs",
    image: "/products/pack-bivouac-essentiel/1.png",
    images: [
      "/products/pack-bivouac-essentiel/1.png",
      "/products/pack-bivouac-essentiel/2.png",
      "/products/pack-bivouac-essentiel/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1533873984035-25970ab07461?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.9,
    reviewsCount: 68,
    inStock: true,
    stockStatus: 'limited',
    bestSeller: true
  },

  // ==================== 2. NEW ARRIVALS SECOND ====================
  {
    id: "tente-popup-2p",
    name: {
      fr: "Tente Pop-Up Instantanée 2 places",
      ar: "خيمة منبثقة فورية لشخصين",
      en: "Instant 2-Person Pop-Up Tent"
    },
    price: 380,
    originalPrice: 480,
    description: {
      fr: "Installez votre campement en 2 secondes chrono avec cette tente pop-up ultra-pratique. Résistante au vent et idéale pour les bivouacs d'été.",
      ar: "جهز معسكرك في ثانيتين فقط مع هذه الخيمة المنبثقة العملية لغاية. مقاومة للرياح ومثالية للمخيمات الصيفية.",
      en: "Set up your camp in just 2 seconds with this highly convenient pop-up tent. Wind-resistant and perfect for summer bivouacs."
    },
    features: {
      fr: ["Montage instantané 2 secondes", "Protection UV UPF 30+", "Moustiquaire intégrée intégrale", "Légère : seulement 2.4 kg"],
      ar: ["تركيب fouri في ثانيتين", "حماية من الأشعة فوق البنفسجية UPF 30+", "شبكة مدمجة للحماية من البعوض", "خفيفة الوزن: 2.4 كجم فقط"],
      en: ["Instant 2-second setup", "UPF 30+ UV protection", "Integrated insect mesh window", "Lightweight: only 2.4 kg"]
    },
    category: "tentes",
    image: "/products/tente-popup-2p/1.png",
    images: [
      "/products/tente-popup-2p/1.png",
      "/products/tente-popup-2p/2.png",
      "/products/tente-popup-2p/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1537225228614-56cf355be37c?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "https://images.unsplash.com/photo-1537225228614-56cf355be37c?auto=format&fit=crop&q=80&w=600"
    ],
    rating: 4.6,
    reviewsCount: 29,
    inStock: true,
    newArrival: true
  },
  {
    id: "pack-canne-peche-moulinet",
    name: {
      fr: "Canne à Pêche Télescopique + Moulinet",
      ar: "صنارة صيد تلسكوبية + بكرة دوارة مدمجة",
      en: "Telescopic Fishing Rod + Spinning Reel Kit"
    },
    price: 320,
    originalPrice: 450,
    description: {
      fr: "Canne télescopique légère fabriquée en fibre de carbone ultra-résistante avec moulinet fluide pré-rempli.",
      ar: "عصا تلسكوبية خفيفة الوزن مصنوعة من ألياف الكربون فائقة القوة مع بكرة ممتازة مجهزة بالخيط.",
      en: "Lightweight flexible telescopic rod engineered from carbon fiber and containing pre-spooled matching high-gear reel."
    },
    features: {
      fr: ["Taille compacte pliée de seulement 45cm", "Anneaux de guidage céramiques anti-friction", "Moulinet réversible gauche/droite", "Fil de pêche robuste inclus"],
      ar: ["حجم مدمج مطوي يبلغ 45 سم فقط", "حلقات توجيه سيراميك لتقليل الاحتكاك", "بكرة قابلة لتعديل يمين أو يسار", "خيط صيد قوي محمل مسبقاً"],
      en: ["Collapsed length only 45cm for ultra-portability", "Frictionless ceramic guides", "Left/right interchangeable handle reel", "Tested lines ready to fish"]
    },
    category: "peche",
    image: "/products/pack-canne-peche-moulinet/1.png",
    images: [
      "/products/pack-canne-peche-moulinet/1.png",
      "/products/pack-canne-peche-moulinet/2.png",
      "/products/pack-canne-peche-moulinet/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.6,
    reviewsCount: 16,
    inStock: true,
    newArrival: true
  },

  // ==================== 3. PACKS ÉCONOMIQUES ====================
  // (Main pack-bivouac-essentiel is in Best Sellers to give top-of-catalog prominence)

  // ==================== 4. CAMPING CATEGORIES ====================
  {
    id: "hamac-bivouac-moustiquaire",
    name: {
      fr: "Hamac Suspendu Double avec Moustiquaire",
      ar: "أرجوحة شبكية معلقة مزدوجة بمظلة ناموسية",
      en: "Double Camping Hammock with Mosquito Net"
    },
    price: 260,
    originalPrice: 350,
    description: {
      fr: "Dormez à la belle étoile protégés des insectes. Fabriqué en nylon de parachute ultra-solide, avec sangles de fixation rapides incluses.",
      ar: "نّم تحت النجوم محميًا تمامًا من الحشرات. مصنوع من نايلون المظلات القوي للغاية مع أحزمة وخطافات سريعة.",
      en: "Sleep under the stars securely protected from insects. Crafted from parachute grade heavy duty nylon with straps included."
    },
    features: {
      fr: ["Capacité maximale de charge : 250 kg", "Moustiquaire fine à fermeture éclair zip", "Tissu nylon respirant à séchage rapide", "Mousquetons en acier inoxydable inclus"],
      ar: ["حمولة قصوى: 250 كجم", "شبكة حشرات دقيقة بسحاب إغلاق", "نسيج نايلون يسمح بمرور الهواء وسريع الجفاف", "خطافات مقاومة للصدأ متضمنة"],
      en: ["Max weight load standard: 250 kg", "Micro mesh zippered insect shield", "Breathable quick-drying nylon material", "Stainless steel carabiners included"]
    },
    category: "camping",
    image: "/products/hamac-bivouac-moustiquaire/1.png",
    images: [
      "/products/hamac-bivouac-moustiquaire/1.png",
      "/products/hamac-bivouac-moustiquaire/2.png",
      "/products/hamac-bivouac-moustiquaire/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1576014131795-d440191a8e8b?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.5,
    reviewsCount: 15,
    inStock: true
  },
  {
    id: "chaise-pliant-ultra-back",
    name: {
      fr: "Chaise de Camping Pliante Ultra-Légère",
      ar: "كرسي تخييم قابل للطي ومريح للغاية",
      en: "Ultra-Light Folding Camping Chair"
    },
    price: 199,
    originalPrice: 280,
    description: {
      fr: "Confort supérieur avec son dossier haut incliné. Se plie de manière extrêmement compacte pour s'adapter à vos randonnées à pied ou à moto.",
      ar: "راحة فائقة بفضل مسند الظهر المرتفع والمنحني. يطوى بتصميم مدمج ليناسب حقائب الظهر أو ركوب الدراجات.",
      en: "Excellent body relaxation with contoured high support back. Collapses beautifully small to pack for hiking or biking trips."
    },
    features: {
      fr: ["Structure robuste en alliage d'aluminium aviation", "Tissu respirant avec empiècements en maille", "Porte-gobelet latéral intégré", "Poids supporté : jusqu'à 130 kg"],
      ar: ["هيكل متين من ألمنيوم الطيران المتطور", "نسيج ممتاز متداخل التهوية", "مكان لحمل الأكواب جانبي", "تتحمل وزن يصل إلى 130 كجم"],
      en: ["Heavy duty aviation-grade aluminum frame", "Breathable mesh panels ventilation", "Integrated side drink mesh pouch", "Comfortably weights up to 130 kg"]
    },
    category: "tables_chaises",
    image: "/products/chaise-pliant-ultra-back/1.png",
    images: [
      "/products/chaise-pliant-ultra-back/1.png",
      "/products/chaise-pliant-ultra-back/2.png",
      "/products/chaise-pliant-ultra-back/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1617103996702-96ff29b1c467?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.7,
    reviewsCount: 25,
    inStock: true
  },

  // ==================== 5. TRAVEL ====================
  {
    id: "gourde-thermos-isotherme",
    name: {
      fr: "Gourde Isotherme Acier Inox double paroi",
      ar: "قارورة مياه حافظة للحرارة ستانلس ستيل مزدوجة",
      en: "Double-Wall Stainless Steel Insulated Thermos"
    },
    price: 130,
    originalPrice: 180,
    description: {
      fr: "Conserve vos boissons glacées ou votre café chaud pendant 24h lors du camping, de randonnées ou au bureau.",
      ar: "تحفظ مشروباتك مثلجة أو قهوتك ساخنة لمدة 24 ساعة للرحلات، التخييم، أو استهلاك المكتب اليومي.",
      en: "Keeps draft beverages ice-cold or piping hot for up to 24 hours while outdoors or working."
    },
    features: {
      fr: ["Acier inoxydable 18/8 alimentaire premium", "Isolation sous vide sans condensation thermique", "Sans BPA et étanche à 100%", "Bouchon sport ergonomique interchangeable"],
      ar: ["ستانلس ستيل غذائي ممتاز فئة 18/8", "عزل تام يمنع رطوبة الزجاجة الخارجية", "خالية من المركبات الضارة ومحكمة الإغلاق", "غطاء رياضي مريح قابل للاستبدال"],
      en: ["18/8 food-grade premium stainless steel", "Vacuum insulation prevents condensation on shell", "100% leakproof and BPA-free", "Universal accessory cap included"]
    },
    category: "maison",
    image: "/products/gourde-thermos-isotherme/1.png",
    images: [
      "/products/gourde-thermos-isotherme/1.png",
      "/products/gourde-thermos-isotherme/2.png",
      "/products/gourde-thermos-isotherme/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.8,
    reviewsCount: 38,
    inStock: true
  },

  // ==================== 6. OUTDOOR TOOLS ====================
  {
    id: "jumelles-pro-hd",
    name: {
      fr: "Jumelles Professionnelles Nature HD 10x42",
      ar: "منظار احترافي عالي الدقة للطبيعة 10x42",
      en: "Nature HD 10x42 Professional Binoculars"
    },
    price: 450,
    originalPrice: 650,
    description: {
      fr: "Idéales pour observer l'Atlas, les oiseaux et la faune sauvage avec une clarté et un grossissement et contraste époustouflant.",
      ar: "ممتازة لمراقبة جبال الأطلس، والطيور والحياة البرية بوضوح مذهل ومستوى تبئير ممتاز.",
      en: "Perfect for scanning the Atlas, birdwatching and wildlife viewing with brilliant detail and deep contrast."
    },
    features: {
      fr: ["Grossissement puissant 10x avec objectif 42mm", "Prismes BAK4 multicouches haute luminosité", "Étanche à l'eau et anti-buée", "Sangle & sacoche de transport de luxe"],
      ar: ["تكبير قوي 10 مرات مع عدسة 42 مم", "منشورات BAK4 لتمرير الضوء بوضوح", "مقاوم كلي للمياه والضباب الداخلي", "حزام مريح وحقيبة حماية متميزة"],
      en: ["Powerful 10x magnification with 42mm lenses", "Multi-coated BAK4 prisms for brighter optics", "Waterproof and fog-proof gas filled body", "Premium neck strap and travel case included"]
    },
    category: "chasse",
    image: "/products/jumelles-pro-hd/1.png",
    images: [
      "/products/jumelles-pro-hd/1.png",
      "/products/jumelles-pro-hd/2.png",
      "/products/jumelles-pro-hd/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1590760432174-8b01083ccae4?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.9,
    reviewsCount: 14,
    inStock: true
  },
  {
    id: "batons-trekking-carbon",
    name: {
      fr: "Bâtons de Randonnée Télescopiques Carbone",
      ar: "عصي مشي للمسافات الطويلة قابلة للسحب كربون",
      en: "Carbon Fiber Telescopic Hiking Poles"
    },
    price: 240,
    originalPrice: 320,
    description: {
      fr: "Légers et robustes, ils répartissent la charge et préservent vos genoux en descente et montée.",
      ar: "خفيفة وقوية الوزن، تعيد توزيع الأحمال وتضمن سلامة الركبتين والمفاصل صعوداً وهبوطاً.",
      en: "Ultra-weightless carbon fiber sticks helping relieve joint fatigue during steep hikes."
    },
    features: {
      fr: ["Système de verrouillage rapide Fast-Lock", "Poignée ergonomique en liège anti-sueur", "Embouts interchangeables : asphalte, terre, neige", "Longueur ajustable de 65cm à 135cm"],
      ar: ["نظام قفل ميكانيكي سريع وسهل", "مقبض فلين مريح مانع لتعرق اليد", "رؤوس بديلة كاملة: للثلج، التراب، الأسفلت", "طول يتعدل من 65 سم إلى 135 سم"],
      en: ["Anti-slipping easy Fast-Lock system", "Sweat-wicking authentic grip cork handle", "Includes exchangeable tips: snow, trail, hard ground", "Adjustable length: 65cm to 135cm"]
    },
    category: "sport_loisirs",
    image: "/products/batons-trekking-carbon/1.png",
    images: [
      "/products/batons-trekking-carbon/1.png",
      "/products/batons-trekking-carbon/2.png",
      "/products/batons-trekking-carbon/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.7,
    reviewsCount: 20,
    inStock: true
  },

  // ==================== 7. ACCESSORIES ====================
  {
    id: "casquette-tactique-cam",
    name: {
      fr: "Casquette Tactique Camouflage Militaire",
      ar: "قبعة تكتيكية عسكرية مموهة",
      en: "Tactical Military Camouflage Cap"
    },
    price: 110,
    originalPrice: 150,
    description: {
      fr: "Casquette résistante et aérée idéale pour la chasse, la randonnée ou l'aventure dans le désert.",
      ar: "قبعة متينة ومقاومة للتمزق ومثالية للصيد، والمشي لمasfates طويلة أو المغامرات في الصحراء.",
      en: "Tear-resistant ventilated cap perfect for hunting, trekking or desert tours."
    },
    features: {
      fr: ["Tissu Ripstop anti-déchirure", "Emplacements velcro pour badges", "Sangle ajustable à l'arrière"],
      ar: ["قماش ريبستوب مقاوم للتمزق", "مواقع فيلكرو للشعارات", "حزام خلفي قابل للتعديل"],
      en: ["Anti-tear Ripstop textile", "Velcro panels for patches", "Adjustable strap closure"]
    },
    category: "casquettes",
    image: "/products/casquette-tactique-cam/1.png",
    images: [
      "/products/casquette-tactique-cam/1.png",
      "/products/casquette-tactique-cam/2.png",
      "/products/casquette-tactique-cam/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [
      "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1556306535-0f09a537f0a3?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1534215754734-18e55d13ce35?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&q=80&w=600"
    ],
    additionalImages: [
      "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1556306535-0f09a537f0a3?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1534215754734-18e55d13ce35?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&q=80&w=600"
    ],
    rating: 4.6,
    reviewsCount: 22,
    inStock: true,
    sizes: ["Taille Unique (Ajustable)"],
    colors: ["Camouflage Désert", "Vert Olive", "Noir Noir"]
  },
  {
    id: "trousse-secours-voyage",
    name: {
      fr: "Trousse de Secours Compacte de Survie",
      ar: "حقيبة إسعافات أولية لرحلات التخييم",
      en: "Compact Tactical First Aid Travel Kit"
    },
    price: 89,
    originalPrice: 120,
    description: {
      fr: "Trousse médicale zippée contenant les essentiels d'urgence indispensables lors des activités de plein air.",
      ar: "حقيبة طبية بسحاب تحتوي على الضروريات الطبية المطلوبة لضمان سلامتك عند السفر والتنزه.",
      en: "Water-resistant zipper container loaded with the core emergency medical tools you need in the woods."
    },
    features: {
      fr: ["Contenu 45 pièces (pansements, compresses, ciseaux...)", "Résistant à l'eau de pluie légère", "Passant ceinture pratique à l'arrière"],
      ar: ["تضم 45 قطعة طبية (ضمادات، كمادات، مقص، ملقط...)", "مقاومة لرش المياه الطفيفة والرطوبة", "حلقة ذكية لتعليق بالحقيبة أو الحزام"],
      en: ["Contains 45 medical utility pieces", "Water-resistant canvas nylon bag", "A belt loop and D-ring attachments"]
    },
    category: "moins_99",
    image: "/products/trousse-secours-voyage/1.png",
    images: [
      "/products/trousse-secours-voyage/1.png",
      "/products/trousse-secours-voyage/2.png",
      "/products/trousse-secours-voyage/3.png"
    ],
    fallbackImage: "https://images.unsplash.com/photo-1603398938378-e54eab446dde?auto=format&fit=crop&q=80&w=600",
    fallbackImages: [],
    additionalImages: [],
    rating: 4.7,
    reviewsCount: 46,
    inStock: false,
    stockStatus: 'out_of_stock'
  },
  // Preview-only catalogue (shown only on preview deployments, checkout disabled): the 18 real
  // references from catalog/globabox-18-mode-drafts.json with illustrative Pexels photos.
  {"id": "preview-sac-bandouliere-cuir-pu", "name": {"fr": "Sac à main femme à bandoulière en cuir PU", "ar": "حقيبة يد نسائية بحزام كتف من الجلد الصناعي", "en": "Women's PU leather shoulder handbag"}, "price": 299, "description": {"fr": "Sac à main en simili cuir avec bandoulière, pensé pour le quotidien et les sorties. Dimensions, coloris et finitions à confirmer avec le fournisseur. Photo d'illustration — aperçu uniquement.", "ar": "حقيبة يد من الجلد الصناعي مع حزام كتف، مناسبة للاستعمال اليومي والخرجات. المقاسات والألوان والتشطيبات تؤكد مع المورد. صورة توضيحية — للمعاينة فقط.", "en": "Faux-leather handbag with shoulder strap for everyday wear and outings. Size, colours and finish to be confirmed with the supplier. Illustrative photo — preview only."}, "features": {"fr": ["Simili cuir PU", "Bandoulière", "Usage quotidien"], "ar": ["جلد صناعي PU", "حزام كتف", "استعمال يومي"], "en": ["PU faux leather", "Shoulder strap", "Everyday use"]}, "category": "sacs", "subcategory": "sacs-a-main", "tags": ["preview", "sacs"], "image": "https://images.pexels.com/photos/1228624/pexels-photo-1228624.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/1228624/pexels-photo-1228624.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-sac-cuir-gaufre-fait-main", "name": {"fr": "Sac à main femme fait main en cuir gaufré", "ar": "حقيبة يد نسائية مصنوعة يدويا من الجلد المنقوش", "en": "Handmade embossed leather handbag"}, "price": 239, "description": {"fr": "Sac à main pour femme fabriqué à la main en cuir gaufré. Origine du cuir, dimensions et coloris disponibles à confirmer avant publication. Photo d'illustration — aperçu uniquement.", "ar": "حقيبة يد نسائية مصنوعة يدويا من جلد منقوش. نوع الجلد والمقاسات والألوان المتوفرة تؤكد قبل النشر. صورة توضيحية — للمعاينة فقط.", "en": "Handmade women's handbag in embossed leather. Leather origin, size and available colours to be confirmed before publishing. Illustrative photo — preview only."}, "features": {"fr": ["Fait main", "Cuir gaufré", "Style artisanal"], "ar": ["صناعة يدوية", "جلد منقوش", "طابع تقليدي"], "en": ["Handmade", "Embossed leather", "Artisan style"]}, "category": "sacs", "subcategory": "sacs-a-main", "tags": ["preview", "sacs"], "image": "https://images.pexels.com/photos/19354616/pexels-photo-19354616.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/19354616/pexels-photo-19354616.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-mocassin-daim-homme", "name": {"fr": "Mocassin homme en cuir daim", "ar": "حذاء موكاسان رجالي من جلد الشمواه", "en": "Men's suede leather loafer"}, "price": 229, "description": {"fr": "Mocassin homme en cuir daim, sans lacets, pour un style chic et décontracté. Pointures et coloris (beige, bleu, gris, noir) à confirmer selon le stock fournisseur. Photo d'illustration — aperçu uniquement.", "ar": "حذاء موكاسان رجالي من جلد الشمواه بدون خيوط، لستايل أنيق ومريح. المقاسات والألوان تؤكد حسب مخزون المورد. صورة توضيحية — للمعاينة فقط.", "en": "Men's suede leather slip-on loafer for a smart-casual look. Sizes and colours to be confirmed against supplier stock. Illustrative photo — preview only."}, "features": {"fr": ["Cuir daim", "Sans lacets", "Style smart casual"], "ar": ["جلد شمواه", "بدون خيوط", "ستايل أنيق ومريح"], "en": ["Suede leather", "Slip-on", "Smart casual"]}, "category": "chaussures", "subcategory": "mocassins", "tags": ["preview", "chaussures"], "image": "https://images.pexels.com/photos/20763458/pexels-photo-20763458.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/20763458/pexels-photo-20763458.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": ["40", "41", "42", "43", "44"], "colors": [], "isDemo": true},
  {"id": "preview-mocassin-cuir-tabac-homme", "name": {"fr": "Mocassin homme 100% cuir – Tabac", "ar": "حذاء موكاسان رجالي من الجلد 100% – لون تبغي", "en": "Men's 100% leather loafer – Tobacco"}, "price": 279, "description": {"fr": "Mocassin homme en cuir, coloris tabac, adapté au bureau comme aux sorties. Pointures disponibles et composition exacte à vérifier avec le fournisseur. Photo d'illustration — aperçu uniquement.", "ar": "حذاء موكاسان رجالي من الجلد بلون تبغي، مناسب للعمل والخرجات. المقاسات والتركيبة تؤكد مع المورد. صورة توضيحية — للمعاينة فقط.", "en": "Men's leather loafer in tobacco brown, for office and evenings out. Sizes and exact composition to be checked with the supplier. Illustrative photo — preview only."}, "features": {"fr": ["Cuir", "Coloris tabac", "Bureau & sorties"], "ar": ["جلد", "لون تبغي", "للعمل والخرجات"], "en": ["Leather", "Tobacco colour", "Office & evenings"]}, "category": "chaussures", "subcategory": "mocassins", "tags": ["preview", "chaussures"], "image": "https://images.pexels.com/photos/8193568/pexels-photo-8193568.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/8193568/pexels-photo-8193568.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": ["40", "41", "42", "43", "44"], "colors": [], "isDemo": true},
  {"id": "preview-sandale-compensee-marron", "name": {"fr": "Sandale compensée femme – Marron", "ar": "صندل نسائي بكعب مرتفع ممتلئ – بني", "en": "Women's wedge sandal – Brown"}, "price": 259, "description": {"fr": "Sandale compensée pour femme, coloris marron, confortable pour la journée. Pointures et matières à confirmer avec le fournisseur. Photo d'illustration — aperçu uniquement.", "ar": "صندل نسائي بكعب ممتلئ، لون بني، مريح طول النهار. المقاسات والمواد تؤكد مع المورد. صورة توضيحية — للمعاينة فقط.", "en": "Brown women's wedge sandal, comfortable all day. Sizes and materials to be confirmed with the supplier. Illustrative photo — preview only."}, "features": {"fr": ["Talon compensé", "Coloris marron", "Confort"], "ar": ["كعب ممتلئ", "لون بني", "راحة"], "en": ["Wedge heel", "Brown", "Comfort"]}, "category": "sandales", "subcategory": "sandales-femme", "tags": ["preview", "sandales"], "image": "https://images.pexels.com/photos/26965817/pexels-photo-26965817.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/26965817/pexels-photo-26965817.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": ["36", "37", "38", "39", "40"], "colors": [], "isDemo": true},
  {"id": "preview-sandale-talon-brides-croisees", "name": {"fr": "Sandales femme à talon haut et brides croisées", "ar": "صندل نسائي بكعب عالي وأحزمة متقاطعة", "en": "Women's high-heel cross-strap sandals"}, "price": 300, "description": {"fr": "Sandales à talon haut avec brides croisées, pour les soirées et les occasions. Hauteur du talon, pointures et coloris à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "صندل بكعب عالي وأحزمة متقاطعة، للسهرات والمناسبات. علو الكعب والمقاسات والألوان تؤكد. صورة توضيحية — للمعاينة فقط.", "en": "High-heel sandals with crossed straps for evenings and occasions. Heel height, sizes and colours to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Talon haut", "Brides croisées", "Soirées & occasions"], "ar": ["كعب عالي", "أحزمة متقاطعة", "سهرات ومناسبات"], "en": ["High heel", "Cross straps", "Evenings & occasions"]}, "category": "sandales", "subcategory": "sandales-femme", "tags": ["preview", "sandales"], "image": "https://images.pexels.com/photos/26925262/pexels-photo-26925262.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/26925262/pexels-photo-26925262.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": ["36", "37", "38", "39", "40"], "colors": [], "isDemo": true},
  {"id": "preview-foulard-satin-soie", "name": {"fr": "Foulard en satin de soie", "ar": "فولار من الساتان الحريري", "en": "Silk satin scarf"}, "price": 145, "description": {"fr": "Foulard au toucher satiné, à nouer au cou, dans les cheveux ou sur un sac. Composition exacte (soie ou satin), dimensions et motifs à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "فولار بلمسة ساتان، يربط فالعنق أو الشعر أو على الحقيبة. التركيبة والمقاسات والنقوش تؤكد. صورة توضيحية — للمعاينة فقط.", "en": "Satin-feel scarf to tie at the neck, in the hair or on a bag. Exact composition, size and prints to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Toucher satiné", "Polyvalent", "Motifs variés"], "ar": ["لمسة ساتان", "استعمالات متعددة", "نقوش متنوعة"], "en": ["Satin feel", "Versatile", "Various prints"]}, "category": "echarpes", "subcategory": "foulards", "tags": ["preview", "echarpes"], "image": "https://images.pexels.com/photos/6070105/pexels-photo-6070105.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/6070105/pexels-photo-6070105.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-chale-coton-viscose-pompons", "name": {"fr": "Foulard et châle en coton viscose à pompons – 180×82 cm", "ar": "شال وفولار من القطن والفيسكوز بالشراشيب – 180×82 سم", "en": "Cotton-viscose scarf and shawl with pompoms – 180×82 cm"}, "price": 249, "description": {"fr": "Grand foulard châle en coton et viscose, finition à pompons et dégradé floral, utilisable aussi en hijab. Coloris à confirmer avec le fournisseur. Photo d'illustration — aperçu uniquement.", "ar": "فولار وشال كبير من القطن والفيسكوز مع شراشيب ونقش ورود متدرج، يصلح حتى كحجاب. الألوان تؤكد مع المورد. صورة توضيحية — للمعاينة فقط.", "en": "Large cotton-viscose shawl with pompom trim and ombré floral print, also wearable as a hijab. Colours to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Coton & viscose", "180×82 cm", "Finition pompons"], "ar": ["قطن وفيسكوز", "180×82 سم", "شراشيب"], "en": ["Cotton & viscose", "180×82 cm", "Pompom trim"]}, "category": "echarpes", "subcategory": "foulards", "tags": ["preview", "echarpes"], "image": "https://images.pexels.com/photos/17740560/pexels-photo-17740560.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/17740560/pexels-photo-17740560.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-lunettes-polarisees-metal", "name": {"fr": "Lunettes de soleil polarisées UV400 – monture métal", "ar": "نظارات شمسية مستقطبة UV400 – إطار معدني", "en": "Polarised UV400 sunglasses – metal frame"}, "price": 349, "description": {"fr": "Lunettes de soleil à verres polarisés avec protection UV400 et monture en métal. Modèle, coloris et accessoires fournis à vérifier avant publication. Photo d'illustration — aperçu uniquement.", "ar": "نظارات شمسية بعدسات مستقطبة وحماية UV400 وإطار معدني. الموديل واللون والملحقات تؤكد قبل النشر. صورة توضيحية — للمعاينة فقط.", "en": "Sunglasses with polarised UV400 lenses and metal frame. Model, colour and included accessories to be checked. Illustrative photo — preview only."}, "features": {"fr": ["Verres polarisés", "Protection UV400", "Monture métal"], "ar": ["عدسات مستقطبة", "حماية UV400", "إطار معدني"], "en": ["Polarised lenses", "UV400", "Metal frame"]}, "category": "lunettes", "subcategory": "lunettes-soleil", "tags": ["preview", "lunettes"], "image": "https://images.pexels.com/photos/10837794/pexels-photo-10837794.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/10837794/pexels-photo-10837794.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-lunettes-homme-dore-etui", "name": {"fr": "Lunettes de soleil homme polarisées – monture dorée avec étui", "ar": "نظارات شمسية رجالية مستقطبة – إطار ذهبي مع علبة", "en": "Men's polarised sunglasses – gold frame with case"}, "price": 299, "description": {"fr": "Lunettes de soleil pour homme, verres polarisés UV400, monture métal doré, livrées avec étui. Contenu exact du coffret à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "نظارات شمسية رجالية بعدسات مستقطبة UV400 وإطار معدني ذهبي، مع علبة. محتوى العلبة يؤكد. صورة توضيحية — للمعاينة فقط.", "en": "Men's sunglasses with polarised UV400 lenses and gold metal frame, supplied with a case. Box contents to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["UV400 polarisé", "Monture dorée", "Étui inclus"], "ar": ["مستقطبة UV400", "إطار ذهبي", "مع علبة"], "en": ["Polarised UV400", "Gold frame", "Case included"]}, "category": "lunettes", "subcategory": "lunettes-soleil", "tags": ["preview", "lunettes"], "image": "https://images.pexels.com/photos/700728/pexels-photo-700728.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/700728/pexels-photo-700728.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-montre-curren-chrono-acier", "name": {"fr": "Montre homme chronographe en acier inoxydable", "ar": "ساعة رجالية كرونوغراف من الفولاذ المقاوم للصدأ", "en": "Men's stainless steel chronograph watch"}, "price": 300, "description": {"fr": "Montre homme à quartz, boîtier et bracelet en acier inoxydable, chronographe et aiguilles lumineuses, étanchéité 3 ATM selon la fiche source. Référence exacte à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "ساعة رجالية كوارتز من الفولاذ المقاوم للصدأ، كرونوغراف وعقارب مضيئة، مقاومة للماء 3 ATM حسب المصدر. المرجع يؤكد. صورة توضيحية — للمعاينة فقط.", "en": "Men's quartz watch in stainless steel with chronograph and luminous hands, 3 ATM per the source listing. Exact reference to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Acier inoxydable", "Chronographe", "Aiguilles lumineuses"], "ar": ["فولاذ مقاوم للصدأ", "كرونوغراف", "عقارب مضيئة"], "en": ["Stainless steel", "Chronograph", "Luminous hands"]}, "category": "montres", "subcategory": "montres-homme", "tags": ["preview", "montres"], "image": "https://images.pexels.com/photos/2799533/pexels-photo-2799533.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/2799533/pexels-photo-2799533.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-montre-benyar-automatique-cuir", "name": {"fr": "Montre homme automatique – acier et cuir", "ar": "ساعة رجالية أوتوماتيكية – فولاذ وجلد", "en": "Men's automatic watch – steel and leather"}, "price": 319, "description": {"fr": "Montre homme à mouvement automatique, boîtier acier et bracelet cuir noir, résistante à l'eau 3 bars selon la fiche source. Disponibilité à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "ساعة رجالية بحركة أوتوماتيكية، علبة فولاذ وحزام جلد أسود، مقاومة للماء 3 بار حسب المصدر. التوفر يؤكد. صورة توضيحية — للمعاينة فقط.", "en": "Men's automatic watch with steel case and black leather strap, 3 bar water resistance per the source. Availability to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Mouvement automatique", "Bracelet cuir", "3 bars"], "ar": ["حركة أوتوماتيكية", "حزام جلد", "3 بار"], "en": ["Automatic movement", "Leather strap", "3 bar"]}, "category": "montres", "subcategory": "montres-homme", "tags": ["preview", "montres"], "image": "https://images.pexels.com/photos/3083461/pexels-photo-3083461.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/3083461/pexels-photo-3083461.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-portefeuille-cuir-homme-cartes", "name": {"fr": "Portefeuille homme en cuir avec porte-monnaie et porte-cartes", "ar": "محفظة رجالية من الجلد مع جيب للنقود والبطاقات", "en": "Men's leather wallet with coin pocket and card slots"}, "price": 109, "description": {"fr": "Portefeuille pour homme en cuir avec compartiment monnaie et emplacements pour cartes. Type de cuir, dimensions et coloris à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "محفظة رجالية من الجلد مع جيب للنقود وأماكن للبطاقات. نوع الجلد والمقاسات والألوان تؤكد. صورة توضيحية — للمعاينة فقط.", "en": "Men's leather wallet with coin compartment and card slots. Leather type, size and colours to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Cuir", "Porte-monnaie", "Porte-cartes"], "ar": ["جلد", "جيب نقود", "أماكن بطاقات"], "en": ["Leather", "Coin pocket", "Card slots"]}, "category": "portefeuilles", "subcategory": "portefeuilles-homme", "tags": ["preview", "portefeuilles"], "image": "https://images.pexels.com/photos/15763948/pexels-photo-15763948.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/15763948/pexels-photo-15763948.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-portefeuille-femme-perles-noir", "name": {"fr": "Portefeuille femme en cuir PU avec perles – Noir", "ar": "محفظة نسائية من الجلد الصناعي مع اللؤلؤ – أسود", "en": "Women's PU leather wallet with pearls – Black"}, "price": 130, "description": {"fr": "Portefeuille pour femme en simili cuir noir orné de perles, idée cadeau. Dimensions et nombre de compartiments à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "محفظة نسائية من الجلد الصناعي الأسود مزينة باللؤلؤ، فكرة هدية. المقاسات وعدد الجيوب تؤكد. صورة توضيحية — للمعاينة فقط.", "en": "Black faux-leather women's wallet with pearl detail, a gift idea. Size and compartments to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Simili cuir PU", "Détail perles", "Idée cadeau"], "ar": ["جلد صناعي PU", "تزيين باللؤلؤ", "فكرة هدية"], "en": ["PU faux leather", "Pearl detail", "Gift idea"]}, "category": "portefeuilles", "subcategory": "portefeuilles-femme", "tags": ["preview", "portefeuilles"], "image": "https://images.pexels.com/photos/27467420/pexels-photo-27467420.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/27467420/pexels-photo-27467420.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-parure-collier-bracelet-dore", "name": {"fr": "Parure femme collier & bracelet maille tissée – finition dorée", "ar": "طقم نسائي عقد وسوار بسلسلة منسوجة – لون ذهبي", "en": "Women's woven-chain necklace & bracelet set – gold finish"}, "price": 200, "description": {"fr": "Parure composée d'un collier et d'un bracelet à maille tissée, finition dorée. Métal de base et traitement anti-ternissement à confirmer avec le fournisseur. Photo d'illustration — aperçu uniquement.", "ar": "طقم فيه عقد وسوار بسلسلة منسوجة بلون ذهبي. نوع المعدن والمعالجة ضد الاسوداد تؤكد مع المورد. صورة توضيحية — للمعاينة فقط.", "en": "Set of a woven-chain necklace and bracelet in gold finish. Base metal and anti-tarnish treatment to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Collier + bracelet", "Maille tissée", "Finition dorée"], "ar": ["عقد + سوار", "سلسلة منسوجة", "لون ذهبي"], "en": ["Necklace + bracelet", "Woven chain", "Gold finish"]}, "category": "bijoux", "subcategory": "parures", "tags": ["preview", "bijoux"], "image": "https://images.pexels.com/photos/4166450/pexels-photo-4166450.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/4166450/pexels-photo-4166450.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-ensemble-collier-boucles-plaque-or", "name": {"fr": "Ensemble collier et boucles d'oreilles en acier inoxydable plaqué or 18 carats", "ar": "طقم عقد وأقراط من الفولاذ المقاوم للصدأ مطلي بالذهب 18 قيراط", "en": "Stainless steel necklace & earrings set, 18k gold plated"}, "price": 99, "description": {"fr": "Ensemble 2 pièces : collier et boucles d'oreilles en acier inoxydable plaqué or 18 carats. Modèle exact et emballage à confirmer. Photo d'illustration — aperçu uniquement.", "ar": "طقم من قطعتين: عقد وأقراط من الفولاذ المقاوم للصدأ مطلي بذهب 18 قيراط. الموديل والتغليف يؤكدو. صورة توضيحية — للمعاينة فقط.", "en": "Two-piece set: necklace and earrings in 18k gold-plated stainless steel. Exact model and packaging to be confirmed. Illustrative photo — preview only."}, "features": {"fr": ["Acier inoxydable", "Plaqué or 18 carats", "2 pièces"], "ar": ["فولاذ مقاوم للصدأ", "مطلي ذهب 18 قيراط", "قطعتين"], "en": ["Stainless steel", "18k gold plated", "2 pieces"]}, "category": "bijoux", "subcategory": "parures", "tags": ["preview", "bijoux"], "image": "https://images.pexels.com/photos/12194264/pexels-photo-12194264.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/12194264/pexels-photo-12194264.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-lattafa-yara-elixir-100ml", "name": {"fr": "Lattafa Yara Elixir – Eau de parfum femme 100 ml", "ar": "لطافة يارا إليكسير – ماء عطر نسائي 100 مل", "en": "Lattafa Yara Elixir – Women's eau de parfum 100 ml"}, "price": 249, "description": {"fr": "Eau de parfum pour femme de la maison Lattafa, flacon 100 ml. Authenticité, lot et date de fabrication à vérifier auprès du fournisseur avant toute vente. Photo d'illustration — aperçu uniquement.", "ar": "ماء عطر نسائي من دار لطافة، 100 مل. الأصالة ورقم الدفعة وتاريخ الصنع يتأكدو مع المورد قبل البيع. صورة توضيحية — للمعاينة فقط.", "en": "Women's eau de parfum by Lattafa, 100 ml bottle. Authenticity, batch and production date to be verified with the supplier. Illustrative photo — preview only."}, "features": {"fr": ["Eau de parfum", "100 ml", "Femme"], "ar": ["ماء عطر", "100 مل", "نسائي"], "en": ["Eau de parfum", "100 ml", "Women"]}, "category": "parfums", "subcategory": "parfums-femme", "tags": ["preview", "parfums"], "image": "https://images.pexels.com/photos/14882099/pexels-photo-14882099.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/14882099/pexels-photo-14882099.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true},
  {"id": "preview-lattafa-kingdom-men-100ml", "name": {"fr": "Lattafa Kingdom Men – Eau de parfum homme 100 ml", "ar": "لطافة كينغدوم – ماء عطر رجالي 100 مل", "en": "Lattafa Kingdom Men – Men's eau de parfum 100 ml"}, "price": 399, "description": {"fr": "Eau de parfum pour homme de la maison Lattafa, flacon 100 ml. Authenticité, lot et date de fabrication à vérifier auprès du fournisseur avant toute vente. Photo d'illustration — aperçu uniquement.", "ar": "ماء عطر رجالي من دار لطافة، 100 مل. الأصالة ورقم الدفعة وتاريخ الصنع يتأكدو مع المورد قبل البيع. صورة توضيحية — للمعاينة فقط.", "en": "Men's eau de parfum by Lattafa, 100 ml bottle. Authenticity, batch and production date to be verified with the supplier. Illustrative photo — preview only."}, "features": {"fr": ["Eau de parfum", "100 ml", "Homme"], "ar": ["ماء عطر", "100 مل", "رجالي"], "en": ["Eau de parfum", "100 ml", "Men"]}, "category": "parfums", "subcategory": "parfums-homme", "tags": ["preview", "parfums"], "image": "https://images.pexels.com/photos/33711974/pexels-photo-33711974.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop", "images": ["https://images.pexels.com/photos/9202849/pexels-photo-9202849.jpeg?auto=compress&cs=tinysrgb&w=1000&h=1000&fit=crop"], "additionalImages": [], "rating": 0, "reviewsCount": 0, "inStock": true, "stockStatus": "in_stock", "isActive": true, "sizes": [], "colors": [], "isDemo": true}
];

// Contact channels live in ./contactConfig — the call line and WhatsApp Business are separate settings.
export { buildWhatsAppUrl, WHATSAPP_BUSINESS_DISPLAY } from './contactConfig';

/** Phone number for calls (tel:) — NOT used for WhatsApp. */
export const DISPLAY_PHONE = CALL_PHONE_DISPLAY;
export const ORDER_SUPPORT_NUMBER = CALL_PHONE_DISPLAY;
/** WhatsApp Business only — NOT used for calls. */
export const WHATSAPP_NUMBER = WHATSAPP_BUSINESS_NUMBER;
export const WHATSAPP_LINK = WHATSAPP_BUSINESS_LINK;
export const WA_LINK = WHATSAPP_BUSINESS_LINK;

export const MOROCCAN_CITIES = [
  "Casablanca", "Rabat", "Marrakech", "Fès", "Tanger", "Agadir", "Meknès", "Oujda", 
  "Kénitra", "Tétouan", "Safi", "Temara", "Inezgane", "Laâyoune", "Nador", "Khouribga", 
  "Béni Mellal", "El Jadida", "Mohammédia", "Taza", "Khemisset", "Ouarzazate", "Taroudant", 
  "Chefchaouen", "Dakhla", "Essaouira", "Errachidia", "Ifrane", "Al Hoceima"
];
