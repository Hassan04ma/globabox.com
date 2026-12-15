import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { MessageSquare, Phone, ArrowUp, ShoppingBag, ShieldCheck, Check, ShoppingCart, Home, LayoutGrid, MapPin, Truck, RefreshCw, HelpCircle, FileText, Lock, Star, Flame, Compass, BadgeCheck } from 'lucide-react';
import { Language, CartItem, CheckoutForm, Order, Product } from './types';
import { PRODUCTS, CATEGORIES, ORDER_SUPPORT_NUMBER, WA_LINK, DISPLAY_PHONE, WHATSAPP_NUMBER, WHATSAPP_LINK } from './data';
import { TRANSLATIONS } from './translations';

// Subcomponents
import Header from './components/Header';
import HomeBannerSlider from './components/HomeBannerSlider';
import StoreInfoPage from './components/StoreInfoPage';
import CookieConsent from './components/CookieConsent';
import { STORE_SUBCATEGORIES, getStoreSubcategories, matchesSubcategory } from './storefrontSubcategories';
import { STORE_DEPARTMENTS, isPublicStoreCategory, matchesStoreDepartment } from './storefrontDepartments';

import ProductCard from './components/ProductCard';
import TrustBadges from './components/TrustBadges';
import CartDrawer from './components/CartDrawer';
import OrderSuccessModal from './components/OrderSuccessModal';
import DeliveryBanner from './components/DeliveryBanner';

import WhatsAppIcon from './components/WhatsAppIcon';
import StoreFooter from './components/StoreFooter';

// Lazy loaded modal components for performance optimization
const ProductDetailModal = lazy(() => import('./components/ProductDetailModal'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const LegalPagesModal = lazy(() => import('./components/LegalPagesModal'));
const ExitIntentModal = lazy(() => import('./components/ExitIntentModal'));
const OrderTrackingModal = lazy(() => import('./components/OrderTrackingModal'));

// Marketing tracking and pixels
import { 
  initAnalytics, 
  triggerPageView, 
  triggerViewContent, 
  triggerAddToCart, 
  triggerPurchase, 
  triggerWhatsAppClick 
} from './utils/analytics';
import { saveOrderToBackend } from './utils/orderApi';

// Conversion optimization sections
import BestSellersSection from './components/BestSellersSection';
import NewArrivalsSection from './components/NewArrivalsSection';
import PromoOffersSection from './components/PromoOffersSection';
import PromoCampSection from './components/PromoCampSection';
import EconomicPacksSection from './components/EconomicPacksSection';
import Under99Section from './components/Under99Section';
import FreeDeliverySection from './components/FreeDeliverySection';
import WhyChooseGlobabox from './components/WhyChooseGlobabox';
import CustomerReviews from './components/CustomerReviews';
import FAQSection from './components/FAQSection';
import FinalWhatsAppCTA from './components/FinalWhatsAppCTA';
import FloatingPersuasionWidget from './components/FloatingPersuasionWidget';
import ProductFilters from './components/ProductFilters';

// Helper to normalize text: lowercase, remove accents, and normalize Arabic
function normalizeText(str: string): string {
  if (!str) return '';
  // 1. Convert to lower case and decompose Unicode accents
  let normalized = String(str).toLowerCase().normalize('NFD');
  // 2. Remove combining diacritical marks
  normalized = normalized.replace(/[\u0300-\u036f]/g, '');
  // 3. Normalize Arabic characters
  normalized = normalized
    .replace(/[\u064B-\u065F]/g, '') // Remove Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')        // Normalize Alifs to bare Alif
    .replace(/ة/g, 'ه')            // Normalize Teh Marbuta to Heh
    .replace(/[ىي]/g, 'ي');         // Normalize Alef Maksura to Yeh
  
  return normalized;
}

// Helper to generate singular forms of French words to support simple plurals
function getSingularForms(word: string): string[] {
  const forms = [word];
  if (word.length > 3) {
    if (word.endsWith('s')) {
      forms.push(word.slice(0, -1));
    } else if (word.endsWith('x')) {
      forms.push(word.slice(0, -1));
      if (word.endsWith('aux')) {
        forms.push(word.slice(0, -3) + 'al');
      }
    }
  }
  return forms;
}

// Extract all multilingual fields into a unified searchable text block
function getSearchableText(product: any, categories: any[] = []): string {
  const texts: string[] = [];

  // 1. Product ID
  if (product.id) texts.push(String(product.id));

  // 2. Category
  if (product.category) {
    texts.push(String(product.category));
    // Multilingual category lookup
    if (Array.isArray(categories)) {
      const catObj = categories.find((c: any) => c && c.id === product.category);
      if (catObj) {
        if (catObj.name) {
          if (typeof catObj.name === 'object') {
            if (catObj.name.fr) texts.push(String(catObj.name.fr));
            if (catObj.name.ar) texts.push(String(catObj.name.ar));
            if (catObj.name.en) texts.push(String(catObj.name.en));
          } else {
            texts.push(String(catObj.name));
          }
        }
      }
    }
  }

  // 3. Name (nested name object & flat properties)
  if (product.name) {
    if (typeof product.name === 'object') {
      if (product.name.fr) texts.push(String(product.name.fr));
      if (product.name.ar) texts.push(String(product.name.ar));
      if (product.name.en) texts.push(String(product.name.en));
    } else {
      texts.push(String(product.name));
    }
  }
  if (product.name_fr) texts.push(String(product.name_fr));
  if (product.name_ar) texts.push(String(product.name_ar));
  if (product.name_en) texts.push(String(product.name_en));

  // 4. Title
  if (product.title) texts.push(String(product.title));

  // 5. Description (nested description object & flat properties)
  if (product.description) {
    if (typeof product.description === 'object') {
      if (product.description.fr) texts.push(String(product.description.fr));
      if (product.description.ar) texts.push(String(product.description.ar));
      if (product.description.en) texts.push(String(product.description.en));
    } else {
      texts.push(String(product.description));
    }
  }
  if (product.description_fr) texts.push(String(product.description_fr));
  if (product.description_ar) texts.push(String(product.description_ar));
  if (product.description_en) texts.push(String(product.description_en));

  // Public merchandizing labels, SKU and tags are also searchable.
  if (product.sku) texts.push(String(product.sku));
  if (product.subcategory) texts.push(String(product.subcategory));
  if (Array.isArray(product.tags)) texts.push(...product.tags.map(String));

  // 6. Features (nested features object, arrays & flat properties)
  if (product.features) {
    if (typeof product.features === 'object' && !Array.isArray(product.features)) {
      if (product.features.fr) {
        if (Array.isArray(product.features.fr)) {
          texts.push(...product.features.fr.map(String));
        } else {
          texts.push(String(product.features.fr));
        }
      }
      if (product.features.ar) {
        if (Array.isArray(product.features.ar)) {
          texts.push(...product.features.ar.map(String));
        } else {
          texts.push(String(product.features.ar));
        }
      }
      if (product.features.en) {
        if (Array.isArray(product.features.en)) {
          texts.push(...product.features.en.map(String));
        } else {
          texts.push(String(product.features.en));
        }
      }
    } else if (Array.isArray(product.features)) {
      texts.push(...product.features.map(String));
    } else {
      texts.push(String(product.features));
    }
  }

  if (product.features_fr) {
    if (Array.isArray(product.features_fr)) {
      texts.push(...product.features_fr.map(String));
    } else {
      texts.push(String(product.features_fr));
    }
  }
  if (product.features_ar) {
    if (Array.isArray(product.features_ar)) {
      texts.push(...product.features_ar.map(String));
    } else {
      texts.push(String(product.features_ar));
    }
  }
  if (product.features_en) {
    if (Array.isArray(product.features_en)) {
      texts.push(...product.features_en.map(String));
    } else {
      texts.push(String(product.features_en));
    }
  }

  return texts.join(' ');
}

export default function App() {
  // Main states
  // Restore the language selector and remember the customer's choice.
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const savedLanguage = localStorage.getItem('globabox_language');
      if (savedLanguage === 'fr' || savedLanguage === 'ar' || savedLanguage === 'en') {
        return savedLanguage;
      }
    } catch (error) {
      console.warn('[GLOBABOX LANGUAGE] Could not read saved language:', error);
    }
    return 'fr';
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState(() => new URLSearchParams(window.location.search).get('subcategory') || '');
  const [infoPage, setInfoPage] = useState<string|null>(() => new URLSearchParams(window.location.search).get('page'));
  const [filterType, setFilterType] = useState<'all' | 'bestsellers' | 'newarrivals'>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'price_low_high' | 'price_high_low'>('newest');
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');

  // Persist the selected language and keep document-level accessibility direction in sync.
  useEffect(() => {
    try {
      localStorage.setItem('globabox_language', language);
    } catch (error) {
      console.warn('[GLOBABOX LANGUAGE] Could not save language preference:', error);
    }
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  // Reset a child filter whenever the parent department is cleared (e.g. header All Products).
  useEffect(() => {
    if (!selectedCategory && selectedSubcategory) setSelectedSubcategory('');
  }, [selectedCategory, selectedSubcategory]);

  // Persistent data states
  const [products, setProducts] = useState<any[]>([]);

  // Live category metadata is served by D1; keep bundled defaults only as a network fallback.
  const [categories, setCategories] = useState<any[]>(CATEGORIES);

  useEffect(() => {
    fetch('/api/categories', {cache:'no-store'})
      .then(async response => {
        if (!response.ok) throw new Error('Categories HTTP ' + response.status);
        return response.json();
      })
      .then(data => { if (Array.isArray(data)) setCategories(data); })
      .catch(error => console.warn('[GLOBABOX CATEGORIES] Using bundled fallback:',error));
  }, []);

  // Admin-only order state: never hydrate customers' private orders from browser storage.
  const [orders, setOrders] = useState<Order[]>([]);

  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isOrdersApiConfigured, setIsOrdersApiConfigured] = useState<boolean>(false);

  // Cart & checkout states
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  // Success screen state
  const [orderSuccessData, setOrderSuccessData] = useState<{
    reference: string;
    form: CheckoutForm;
    items: CartItem[];
    total: number;
    subtotal?: number;
    shippingCost?: number;
    freeShipping?: boolean;
  } | null>(() => {
    try {
      const saved = sessionStorage.getItem('globabox_last_success_order');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Error reading from sessionStorage:', e);
    }
    return null;
  });
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(() => {
    try {
      return !!sessionStorage.getItem('globabox_last_success_order');
    } catch (e) {
      return false;
    }
  });

  // Legal modal states
  const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
  const [legalActiveTab, setLegalActiveTab] = useState('about');
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);

  // UI Utilities
  const [showScrollTop, setShowScrollTop] = useState(false);
  const catalogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Initialize marketing tracking pixel containers (Facebook, TikTok, GA4, Search Console) on mount
  useEffect(() => {
    initAnalytics();
  }, []);

  // Track page views when core SPA state coordinates route views dynamically
  useEffect(() => {
    let virtualPage = '/';
    if (isAdminOpen) {
      virtualPage = '/admin';
    } else if (selectedProduct) {
      virtualPage = `/products/${selectedProduct.id}`;
    } else if (selectedCategory) {
      virtualPage = `/categories/${selectedCategory}`;
    } else if (searchTerm) {
      virtualPage = `/search?q=${encodeURIComponent(searchTerm)}`;
    }
    triggerPageView(virtualPage);
  }, [isAdminOpen, selectedProduct?.id, selectedCategory, searchTerm]);

  // Track product views (ViewContent)
  useEffect(() => {
    if (selectedProduct) {
      triggerViewContent({
        id: selectedProduct.id,
        name: selectedProduct.name[language] || selectedProduct.name['fr'],
        price: selectedProduct.price,
        category: selectedProduct.category
      });
    }
  }, [selectedProduct?.id]);

  // Parse initial URL state once for admin access; product/category sharing waits for catalog data.
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('admin') === 'true') setIsAdminOpen(true);
  }, []);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const initialProduct = searchParams.get('product');
    const initialCategory = searchParams.get('category');
    const initialSubcategory = searchParams.get('subcategory');
    if(initialSubcategory) setSelectedSubcategory(initialSubcategory);
    if (initialProduct) {
      const found = products.find(p => p.id === initialProduct);
      if (found) setSelectedProduct(found);
    } else if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [products]);

  // Load non-sensitive storefront configuration only; order data belongs to the authenticated admin session.
  useEffect(() => {
    // Fetch config status
    fetch('/api/config')
      .then(res => {
        if (!res.ok) throw new Error('Config route not OK');
        return res.json();
      })
      .then((config: unknown) => {
        const configured = !!(config && typeof config === 'object' && 'isConfigured' in config && config.isConfigured);
        setIsOrdersApiConfigured(configured);
      })
      .catch(err => {
        console.warn('[GLOBABOX CONFIG] Failed to load server config info:', err);
      });
  }, []);

  // Load products from the server-side API (Google Sheets managed with local fallbacks)
  useEffect(() => {
    fetch('/api/products')
      .then(res => {
        if (!res.ok) throw new Error('API returned error');
        return res.json();
      })
      .then(fetchedProducts => {
        if (Array.isArray(fetchedProducts)) {
          // The server catalogue is authoritative, including an intentional empty list.
          // Do not revive obsolete products from browser localStorage.
          setProducts(fetchedProducts);
          localStorage.removeItem('globabox_products_v1');
        }
      })
      .catch(err => {
        console.warn('[GLOBABOX CATALOG SYNC] Could not load products from API, staying with initial client fallback:', err);
      });
  }, []);

  // Update dynamic clean URL route params without full page reload
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    searchParams.delete('category');
    searchParams.delete('subcategory');
    searchParams.delete('product');
    if (selectedProduct) {
      searchParams.set('product', selectedProduct.id);
    } else if (selectedCategory) {
      searchParams.set('category', selectedCategory);
      if (selectedSubcategory) searchParams.set('subcategory', selectedSubcategory);
    }
    
    const query = searchParams.toString();
    const newRelativePathQuery = window.location.pathname + (query ? `?${query}` : '');
    window.history.replaceState(null, '', newRelativePathQuery);
  }, [selectedProduct, selectedCategory, selectedSubcategory]);

  // Keep full policy pages shareable and responsive to browser back/forward.
  useEffect(() => {
    const syncLocation = () => {
      const query = new URLSearchParams(window.location.search);
      setInfoPage(query.get('page'));
      setSelectedCategory(query.get('category') || '');
      setSelectedSubcategory(query.get('subcategory') || '');
    };
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, []);

  // Log search input changes
  useEffect(() => {
    console.log(`[SEARCH INPUT] value changed: "${searchTerm}"`);
  }, [searchTerm]);

  // Handle SEO metadata (Dynamic Titles and Custom Meta descriptions per category/product)
  useEffect(() => {
    const categoryMetaDescriptions: Record<string, Record<Language, string>> = {
      camping: {
        fr: "Equipements de camping Globabox Maroc. Tentes, sacs d'expédition et matériel de bivouac professionnel au Maroc. Commandez maintenant avec paiement à la livraison.",
        ar: "مستلزمات التخييم من جلوبابوكس المغرب. خيام، حقائب نوم ومعدات كشتات احترافية بالمغرب مع خدمة الدفع عند الاستلام.",
        en: "Outdoor camping gear by Globabox Morocco. Best quality tents, sleeping bags, and survival backpacks in Morocco. Order with Cash on Delivery."
      },
      tentes: {
        fr: "Tentes imperméables haut de gamme chez Globabox Maroc. Idéal pour le camping de groupe, la randonnée en dôme et les bivouacs extrêmes.",
        ar: "أفضل خامات الخيام المقاومة للمطر والرياح بالمغرب من جلوبابوكس. مخصصة للتخييم العائلي والرحلات الطويلة.",
        en: "Premium waterproof tents at Globabox Morocco. Perfect for group camping, dome treks, and extreme night bivouacs."
      },
      sacs_de_couchage: {
        fr: "Sacs de couchage et matelas de bivouac pour des nuits au chaud de -5°C à 15°C. Produits de confiance chez Globabox Maroc.",
        ar: "أكياس نوم دافئة ومقاومة للبرد القارس من جلوبابوكس المغرب. استمتع بنوم مريح في الهواء الطلق.",
        en: "Keep warm with sleeping bags and camping mats, rated for -5°C to 15°C from Globabox Morocco."
      },
      casquettes: {
        fr: "Sélection de casquettes robustes anti-UV de style tactique ou décontracté chez Globabox Maroc. Livraison express.",
        ar: "تشكيلة قبعات متينة واقية من الشمس وأنيقة من جلوبابوكس المغرب. شحن وتوصيل سريع وعاجل.",
        en: "Shop high durability anti-UV sun caps and tactical headwear at Globabox Morocco."
      },
      chaussures: {
        fr: "Chaussures de randonnée antidérapantes, étanches et robustes pour tous vos treks. Par Globabox Maroc.",
        ar: "أحذية تسلق ومشي جبلية مانعة للانزلاق ومقاومة للماء من جلوبابوكس المغرب.",
        en: "Waterproof, slip-resistant trail hiking shoes for secure grip. Curated by Globabox Morocco."
      },
      rechauds: {
        fr: "Réchauds à gaz compacts, vaisselle de camping et ustensiles de cuisine d'extérieur chez Globabox.",
        ar: "مواقد غاز محمولة وأواني طبخ ذكية للتخييم والرحلات من جلوبابوكس المغرب.",
        en: "Compact camping stoves, portable gas cookers, and thermal outdoor cookware by Globabox."
      },
      tables_chaises: {
        fr: "Tables pliantes et chaises de camping ultra-légères en aluminium. Robustesse garantie chez Globabox Maroc.",
        ar: "طاولات قابلة للطي وكراسي تخييم خفيفة ومريحة من الألمنيوم من جلوبابوكس.",
        en: "Heavy-duty aluminum folding tables and lightweight camping chairs by Globabox Morocco."
      },
      chasse: {
        fr: "Matériel professionnel de chasse et d'observation de la nature au Maroc chez Globabox. Jumelles, sacs de camouflage.",
        ar: "معدات صيد بري احترافية وأدوات مراقبة الطبيعة بالمغرب. مناظير وألبسة تمويه من جلوبابوكس.",
        en: "Professional hunting accessories, waterproof binoculars, and camouflage items by Globabox Morocco."
      },
      peche: {
        fr: "Equipement de pêche de précision au Maroc chez Globabox. Cannes, moulinets et appâts certifiés.",
        ar: "لوازم صيد سمك دقيقة وعالية الجود بالمغرب من جلوبابوكس. قصبات ومحركات صيد معتمدة.",
        en: "High precision fishing gear in Morocco by Globabox. Rods, reels, and premium lures."
      },
      accessoires: {
        fr: "Accessoires indispensables d'outdoor, lampes torches solaires et outils multifonctions par Globabox Maroc.",
        ar: "أكسسوارات رحلات يعتمد عليها، مصابيح طاقة شمسية ومعدات حتمية متنوعة من جلوبابوكس.",
        en: "Essential multipurpose survival tools, compasses, and solar LED torches from Globabox Morocco."
      },
      maison: {
        fr: "Ameublement et luminaires d'extérieur pour équiper votre jardin ou votre terrasse au Maroc, par Globabox.",
        ar: "أثاث خارجي مريح وإضاءات مميزة للحديقة والشرفات بالمغرب من جلوبابوكس.",
        en: "Comfortable outdoor furniture, hammocks, and decor lights for your house terrace by Globabox."
      },
      sport_loisirs: {
        fr: "Equipement sportif, fitness d'extérieur et loisirs de plein air de qualité supérieure chez Globabox Maroc.",
        ar: "أجهزة رياضية وترفيهية وأدوات كشتة للأنشطة البدنية المفتوحة بالمغرب من جلوبابوكس.",
        en: "Premium active outdoor fitness sports gear and health leisure accessories by Globabox Morocco."
      }
    };

    let titleText = language === "ar" 
      ? "جلوبابوكس | متجر إلكتروني عام بالمغرب" 
      : "Globabox | Boutique en ligne multi-catégories au Maroc";
    
    let metaDesc = language === "ar"
      ? "تسوق منتجات متنوعة للمنزل والتكنولوجيا والحياة اليومية من جلوبابوكس، مع الدفع عند الاستلام بالمغرب."
      : "Découvrez des produits pour la maison, les accessoires, la technologie et le quotidien au Maroc, avec paiement à la livraison.";

    if (selectedProduct) {
      if (selectedProduct.id === "tente-dome-camping-2-3-personnes") {
        titleText = "Tente Dôme Camping 2-3 Personnes | Globabox Maroc";
        metaDesc = "Commandez la tente dôme camping 2-3 personnes chez Globabox Maroc. Montage rapide, design pratique, idéale pour camping, pêche et voyage. Prix 400 DH au lieu de 499 DH avec paiement à la livraison.";
      } else {
        const prodName = selectedProduct.name[language] || selectedProduct.name['fr'];
        titleText = `${prodName} | ${language === "ar" ? "جلوبابوكس المغرب" : "Globabox Maroc"}`;
        
        const prodDesc = selectedProduct.description[language] || selectedProduct.description['fr'];
        metaDesc = language === "ar"
          ? `${prodDesc.substring(0, 150)}... اطلب الآن على جلوبابوكس مع الدفع الآمن عند الاستلام وتأكيد فوري لطلبيتك.`
          : `${prodDesc.substring(0, 150)}... Commandez sur Globabox avec paiement à la livraison sécurisé et confirmation instantanée.`;
      }
    } else if (selectedCategory) {
      const categoryTranslations: Record<string, string> = {
        camping: language === "ar" ? "التخييم وباقاته" : language === "en" ? "Camping Essentials" : "Matériel de Camping",
        tentes: language === "ar" ? "الخيام المبرومة" : language === "en" ? "Professional Tents" : "Tentes & Abris",
        sacs_de_couchage: language === "ar" ? "أكياس نوم السفر" : language === "en" ? "Thermal Sleeping Bags" : "Sacs de Couchage",
        casquettes: language === "ar" ? "قبعات رياضية" : language === "en" ? "Outdoor Headwear" : "Casquettes & Chapeaux",
        chaussures: language === "ar" ? "أحذية الرحلات" : language === "en" ? "Trekking Shoes" : "Chaussures Outdoors",
        rechauds: language === "ar" ? "مواقد غاز السفر" : language === "en" ? "Camping Stoves" : "Réchauds & Cuisine d'extérieur",
        tables_chaises: language === "ar" ? "طاولات سفر مريحة" : language === "en" ? "Folding Furniture" : "Tables & Chaises de bivouac",
        chasse: language === "ar" ? "لوازم صيد بري" : language === "en" ? "Tactical Hunting" : "Chasse & Observation",
        peche: language === "ar" ? "لوازم صيد بحري" : language === "en" ? "Fishing Tackle" : "Equipement de Pêche",
        accessoires: language === "ar" ? "أكسسوارات الكشتة" : language === "en" ? "Survival Accessories" : "Accessoires de Survie",
        maison: language === "ar" ? "المستلزمات المنزلية" : language === "en" ? "Home Terrace Outdoor" : "Maison & Jardin",
        sport_loisirs: language === "ar" ? "الرياضات المتنوعة" : language === "en" ? "Active Leisure" : "Sport & Loisirs"
      };
      
      const catFriendlyName = categoryTranslations[selectedCategory] || selectedCategory;
      titleText = `${catFriendlyName} | ${language === "ar" ? "جلوبابوكس المغرب" : "Globabox Maroc"}`;
      
      const catMeta = categoryMetaDescriptions[selectedCategory];
      if (catMeta && catMeta[language]) {
        metaDesc = catMeta[language];
      }
    }

    // Set page title
    document.title = titleText;

    // Set page meta description
    let metaDescriptionEl = document.head.querySelector('meta[name="description"]');
    if (!metaDescriptionEl) {
      metaDescriptionEl = document.createElement('meta');
      metaDescriptionEl.setAttribute('name', 'description');
      document.head.appendChild(metaDescriptionEl);
    }
    metaDescriptionEl.setAttribute('content', metaDesc);
  }, [selectedProduct, selectedCategory, language]);

  const handleScrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCloseSuccessModal = () => {
    setIsSuccessModalOpen(false);
    sessionStorage.removeItem('globabox_last_success_order');
    setOrderSuccessData(null);
  };

  const t = (key: string) => {
    return TRANSLATIONS[key]?.[language] || key;
  };

  const isRtl = language === "ar";

  // Cart actions
  const handleAddToCart = (product: any, quantity: number = 1, selectedSize?: string, selectedColor?: string) => {
    setCart((prev) => {
      const exists = prev.find((item) => item.product.id === product.id && item.selectedSize === selectedSize && item.selectedColor === selectedColor);
      if (exists) {
        return prev.map((item) =>
          item.product.id === product.id && item.selectedSize === selectedSize && item.selectedColor === selectedColor
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity, selectedSize, selectedColor }];
    });
    
    // Trigger marketing and analytics pixel
    triggerAddToCart({
      id: product.id,
      name: product.name[language] || product.name['fr'],
      price: product.price,
      category: product.category
    }, quantity);

    // Trigger small notifier / or open drawer
    setIsCartOpen(true);
  };

  const handleRemoveFromCart = (productId: string, selectedSize?: string, selectedColor?: string) => {
    setCart((prev) => prev.filter((item) =>
      !(item.product.id === productId && item.selectedSize === selectedSize && item.selectedColor === selectedColor)
    ));
  };

  const handleUpdateQuantity = (productId: string, quantity: number, selectedSize?: string, selectedColor?: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && item.selectedSize === selectedSize && item.selectedColor === selectedColor
          ? { ...item, quantity }
          : item
      )
    );
  };

  const handleClearCart = () => {
    setCart([]);
  };

  // Instant Order Drawer Direct shortcut: Adds item to cart & instantly opens checkout drawer
  const handleInstantCheckout = (product: any, quantity: number = 1, selectedSize?: string, selectedColor?: string) => {
    setCart((prev) => {
      // Clear or preserve other items? Let's preserve but ensure this item exists in the cart with requested quantity
      const otherItems = prev.filter((item) => !(item.product.id === product.id && item.selectedSize === selectedSize && item.selectedColor === selectedColor));
      return [...otherItems, { product, quantity, selectedSize, selectedColor }];
    });

    // Trigger marketing and analytics pixel
    triggerAddToCart({
      id: product.id,
      name: product.name[language] || product.name['fr'],
      price: product.price,
      category: product.category
    }, quantity);

    setIsCartOpen(true);
  };

  // Unified WhatsApp order and lead savior backend proxy
  const handleWhatsAppOrderSubmit = async ({
    items = [],
    form = {},
    customMessage = '',
    source = 'whatsapp'
  }: {
    items?: CartItem[];
    form?: Partial<CheckoutForm>;
    customMessage?: string;
    source?: string;
  } = {}) => {
    // An empty WhatsApp enquiry is support, not a fabricated product order.
    const activeItems: CartItem[] = items;

    const finalForm: CheckoutForm = {
      fullName: form?.fullName?.trim() || "WhatsApp Customer",
      phoneNumber: form?.phoneNumber?.trim() || "",
      city: form?.city?.trim() || "",
      deliveryAddress: form?.deliveryAddress?.trim() || "",
      notes: form?.notes || ""
    };

    const subtotalVal = activeItems.reduce((acc, it) => acc + it.product.price * it.quantity, 0);
    const shippingCostVal = subtotalVal >= 500 ? 0 : 35;
    const totalVal = subtotalVal + shippingCostVal;
    const isFree = subtotalVal >= 500;
    const deliveryStr = isFree ? 'Livraison gratuite' : `${shippingCostVal} DH`;

    // Generate WhatsApp pre-filled text
    let whatsappMessage = customMessage || "";
    if (!whatsappMessage && activeItems.length === 0) {
      whatsappMessage = language === 'ar'
        ? 'سلام جلوبابوكس، بغيت نستفسر على المنتجات المتوفرة والتوصيل.'
        : language === 'en'
        ? 'Hello GLOBABOX, I would like information about your available products and delivery.'
        : 'Bonjour GLOBABOX, je souhaite des informations sur vos produits disponibles et la livraison.';
    }
    if (!whatsappMessage) {
      const productBlocks = activeItems.map((it, idx) => {
        let name = it.product.name[language] || it.product.name['fr'];
        if (it.selectedSize || it.selectedColor) {
          const parts = [];
          if (it.selectedSize) parts.push(`Taille: ${it.selectedSize}`);
          if (it.selectedColor) parts.push(`Couleur: ${it.selectedColor}`);
          name += ` (${parts.join(', ')})`;
        }
        const productTotal = it.product.price * it.quantity;
        return `${idx + 1}. ${name}\n   Quantité: ${it.quantity}\n   Prix unitaire: ${it.product.price} DH\n   Total produit: ${productTotal} DH`;
      }).join('\n\n');

      whatsappMessage = `Bonjour Globabox, je souhaite confirmer ma commande.

INFORMATIONS CLIENT:
Nom: ${finalForm.fullName}
Téléphone: ${finalForm.phoneNumber || 'Non spécifié'}
Ville: ${finalForm.city || 'Non spécifiée'}
Adresse: ${finalForm.deliveryAddress || 'Non spécifiée'}

PRODUITS COMMANDÉS:

${productBlocks}

LIVRAISON:
${deliveryStr}

RÉSUMÉ:
Sous-total: ${subtotalVal} DH
Livraison: ${deliveryStr}
Total à payer: ${totalVal} DH

PAIEMENT:
Paiement à la livraison

Merci de confirmer la disponibilité et la livraison.`;
    }

    // WhatsApp button is a lead, not a confirmed order.
    // Do not manufacture customer records or save private details to localStorage.
    const encodedMessage = encodeURIComponent(whatsappMessage);
    window.open(`https://api.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${encodedMessage}`, '_blank', 'noopener,noreferrer');
  };

  const handleOrderSuccess = async (successData: any) => {
    console.log("[ORDER SUBMIT] form valid");

    // Generate pre-filled WhatsApp text blocks
    const subtotalVal = successData.subtotal !== undefined ? successData.subtotal : successData.total;
    const shippingCostVal = successData.shippingCost !== undefined ? successData.shippingCost : 0;
    const totalVal = successData.total;
    const isFree = successData.freeShipping !== undefined ? successData.freeShipping : true;

    const productBlocks = successData.items.map((it: any, idx: number) => {
      let name = it.product.name[language] || it.product.name['fr'];
      if (it.selectedSize || it.selectedColor) {
        const parts = [];
        if (it.selectedSize) parts.push(`Taille: ${it.selectedSize}`);
        if (it.selectedColor) parts.push(`Couleur: ${it.selectedColor}`);
        name += ` (${parts.join(', ')})`;
      }
      const productTotal = it.product.price * it.quantity;
      return `${idx + 1}. ${name}\n   Quantité: ${it.quantity}\n   Prix unitaire: ${it.product.price} DH\n   Total produit: ${productTotal} DH`;
    }).join('\n\n');

    const deliveryStr = isFree ? 'Livraison gratuite' : `${shippingCostVal} DH`;

    const whatsappMessage = `Bonjour Globabox, je souhaite confirmer ma commande.

INFORMATIONS CLIENT:
Nom: ${successData.form.fullName}
Téléphone: ${successData.form.phoneNumber}
Ville: ${successData.form.city}
Adresse: ${successData.form.deliveryAddress}

PRODUITS COMMANDÉS:

${productBlocks}

LIVRAISON:
${deliveryStr}

RÉSUMÉ:
Sous-total: ${subtotalVal} DH
Livraison: ${deliveryStr}
Total à payer: ${totalVal} DH

PAIEMENT:
Paiement à la livraison

Merci de confirmer la disponibilité et la livraison.`;

    // Generate order record for persistent admin dashboard
    const newOrder: Order = {
      id: `ORD-${Date.now()}`,
      reference: successData.reference || `GB-${Math.floor(100000 + Math.random() * 900000)}`,
      fullName: successData.form.fullName,
      phoneNumber: successData.form.phoneNumber,
      city: successData.form.city,
      deliveryAddress: successData.form.deliveryAddress,
      notes: successData.form.notes || "",
      items: successData.items.map((it: any) => ({
        productName: it.product.name[language] || it.product.name['fr'],
        productId: it.product.id,
        price: it.product.price,
        quantity: it.quantity,
        image: it.product.image,
        selectedSize: it.selectedSize,
        selectedColor: it.selectedColor
      })),
      total: totalVal,
      subtotal: subtotalVal,
      shippingCost: shippingCostVal,
      finalTotal: totalVal,
      freeShipping: isFree,
      date: new Date().toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      status: 'pending',
      paymentMethod: 'Cash on delivery',
      whatsappMessage: whatsappMessage,
      source: 'website',
      syncStatus: 'not-configured'
    };

    console.log("[ORDER CREATE] order object created");

    // Do not show a success screen or clear the cart until the database confirms the write.
    const persisted = await saveOrderToBackend(newOrder);
    if (!persisted.success) {
      throw new Error(persisted.error || 'Commande non enregistrée. Veuillez réessayer.');
    }

    const confirmedOrder = persisted.savedOrder!;
    // Use the server-generated order ID, reference, item prices and delivery total.
    const confirmedSuccessData = {
      ...successData,
      reference: confirmedOrder.reference,
      subtotal: confirmedOrder.subtotal,
      shippingCost: confirmedOrder.shippingCost,
      total: confirmedOrder.total,
      freeShipping: confirmedOrder.freeShipping
    };
    // The order lives in D1; admin fetches it only after authentication.
    // Clear the cart only after building/local saving of order object is completed
    setCart([]);

    // The server confirmed persistence; now show success and store a local cache
    sessionStorage.setItem('globabox_last_success_order', JSON.stringify(confirmedSuccessData));
    setOrderSuccessData(confirmedSuccessData);
    setIsSuccessModalOpen(true);
    setIsCartOpen(false);
    console.log("[ORDER UI] success modal opened");

    // Trigger purchase events (lead and completed purchase tracking)
    triggerPurchase(
      confirmedOrder.reference, 
      confirmedOrder.items.map((it: any) => ({
        id: it.productId,
        name: it.productName,
        price: it.price,
        quantity: it.quantity
      })), 
      confirmedOrder.total
    );


  };

  // Step-by-step filter operations
  const activeProducts = products.filter(p => p.isActive !== false && p.isActive !== 'FALSE' && isPublicStoreCategory(p.category));
  const afterCategory = selectedCategory 
    ? activeProducts.filter(p => matchesStoreDepartment(p.category, selectedCategory)) 
    : activeProducts;

  // Apply search and sorting
  const filteredProducts = afterCategory.filter((product) => {
    if (selectedCategory && selectedSubcategory && !matchesSubcategory(product,selectedSubcategory)) return false;
    // 2. Search term match
    if (searchTerm.trim() !== '') {
      const normProductText = normalizeText(getSearchableText(product, categories));
      const normSearchQuery = normalizeText(searchTerm);
      const searchWords = normSearchQuery.split(/\s+/).filter(Boolean);
      
      const match = searchWords.every(word => {
        const forms = getSingularForms(word);
        return forms.some(form => normProductText.includes(form));
      });
      
      if (!match) {
        return false;
      }
    }
    // 3. Filters
    if (filterType === 'bestsellers' && !product.bestSeller) {
      return false;
    }
    if (filterType === 'newarrivals') {
      const isNew = product.createdAt 
        ? (Date.now() - new Date(product.createdAt).getTime()) / (1000 * 60 * 60 * 24) <= 7 
        : !!product.newArrival;
      if (!isNew) {
        return false;
      }
    }
    // 4. Price range filters
    if (minPrice !== '' && product.price < Number(minPrice)) {
      return false;
    }
    if (maxPrice !== '' && product.price > Number(maxPrice)) {
      return false;
    }

    return true;
  }).sort((a, b) => {
    if (sortOption === 'price_low_high') {
      return a.price - b.price;
    }
    if (sortOption === 'price_high_low') {
      return b.price - a.price;
    }
    // newest sort
    const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
    if (numA !== numB) {
      return numB - numA;
    }
    return b.id.localeCompare(a.id);
  });

  // Log search results in development
  if (process.env.NODE_ENV !== 'production' || (import.meta as any).env.DEV) {
    console.log(`[SEARCH FILTER] query: "${searchTerm}"`);
    console.log(`[SEARCH FILTER] active products: ${activeProducts.length}`);
    console.log(`[SEARCH FILTER] after category: ${afterCategory.length}`);
    console.log(`[SEARCH FILTER] final matches: ${filteredProducts.length}`);
    console.log(`[SEARCH RENDER] rendering product ids: [${filteredProducts.map(p => p.id).join(', ')}]`);
  }

  const totalCartItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  
  const activeCategoryObj = STORE_DEPARTMENTS.find(cat => cat.id === selectedCategory) || categories.find(cat => cat.id === selectedCategory);
  const activeSubcategoryObj=STORE_SUBCATEGORIES.find(sub=>sub.id===selectedSubcategory && sub.parent===selectedCategory);
  const categoryName = activeSubcategoryObj ? activeSubcategoryObj.name[language] : activeCategoryObj ? (activeCategoryObj.name[language] || activeCategoryObj.name['fr']) : (selectedCategory ? (language === 'ar' ? 'القسم' : language === 'en' ? 'Category' : 'Catégorie') : '');

  return (
    <div 
      className="min-h-screen bg-white text-[#202020] selection:bg-[#f4dfc9] selection:text-[#202020]"
      style={{ direction: isRtl ? 'rtl' : 'ltr' }}
    >
      {/* 1. Header */}
      <Header
        language={language}
        setLanguage={setLanguage}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        setSelectedSubcategory={setSelectedSubcategory}
        cart={cart}
        setIsCartOpen={setIsCartOpen}
        categories={categories}
        onOpenTracking={() => setIsTrackingOpen(true)}
      />

      {/* Header offset */}
      <div className="h-[190px] md:h-[146px]"></div>

      {infoPage ? (
        <StoreInfoPage language={language} page={infoPage}
          onSelectPage={(tab)=>{setInfoPage(tab);window.history.pushState(null,'','?page='+encodeURIComponent(tab));window.scrollTo({top:0,behavior:'smooth'});}}
          onBackToShop={()=>{setInfoPage(null);window.history.pushState(null,'','/');setSelectedCategory('');setSelectedSubcategory('');window.scrollTo({top:0,behavior:'smooth'});}}/>
      ) : (<>
        {!selectedCategory && !searchTerm && (
          <section className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8" aria-labelledby="home-categories-title">
            <div className="mb-5 flex items-end justify-between gap-3">
              <h2 id="home-categories-title" className="text-xl font-bold tracking-tight text-[#202020] sm:text-2xl">
                {language==='ar'?'اكتشف أقسامنا':language==='en'?'Explore our categories':'Que trouve-t-on ici ?'}
              </h2>
              <button type="button" onClick={handleScrollToCatalog} className="text-xs font-semibold text-[#b66b24] hover:underline">
                {language==='ar'?'عرض الكل':language==='en'?'View all':'Tout afficher'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
              {categories.slice(0,4).map(category=>(
                <button key={category.id} type="button" onClick={()=>{setSelectedCategory(category.id);window.requestAnimationFrame(handleScrollToCatalog);}}
                  className="group relative aspect-[1.18] overflow-hidden rounded-sm bg-[#f2f0ec] text-start">
                  {category.image && <img src={category.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"/>}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent"/>
                  <span className="absolute inset-x-0 bottom-0 p-3 text-sm font-semibold text-white sm:p-4">{category.name[language]||category.name.fr}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {!selectedCategory && !searchTerm && (
          <HomeBannerSlider language={language} categories={categories}
            onShopAll={handleScrollToCatalog}
            onSelectDepartment={(id)=>{setSelectedCategory(id);setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}/>
        )}

        {!selectedCategory && !searchTerm && activeProducts.some(p=>p.bestSeller) && (
          <section className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8" aria-labelledby="best-sellers-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="best-sellers-title" className="text-xl font-bold tracking-tight text-[#202020] sm:text-2xl">{language==='ar'?'الأكثر مبيعاً':language==='en'?'Best sellers':'Meilleures ventes'}</h2>
              <button type="button" onClick={handleScrollToCatalog} className="text-xs font-semibold text-[#b66b24] hover:underline">{language==='ar'?'Tout afficher':language==='en'?'View all':'Tout afficher'}</button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {activeProducts.filter(p=>p.bestSeller).slice(0,8).map(product=>(
                <ProductCard key={product.id} product={product} language={language} onViewDetails={setSelectedProduct}
                  onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
              ))}
            </div>
          </section>
        )}

        {!selectedCategory && !searchTerm && activeProducts.some(p=>p.newArrival) && (
          <section className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8" aria-labelledby="new-arrivals-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="new-arrivals-title" className="text-xl font-bold tracking-tight text-[#202020] sm:text-2xl">{language==='ar'?'وصل حديثاً':language==='en'?'New arrivals':'Nouvelle arrivée'}</h2>
              <button type="button" onClick={handleScrollToCatalog} className="text-xs font-semibold text-[#b66b24] hover:underline">{language==='ar'?'عرض الكل':language==='en'?'View all':'Tout afficher'}</button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {activeProducts.filter(p=>p.newArrival).slice(0,8).map(product=>(
                <ProductCard key={product.id} product={product} language={language} onViewDetails={setSelectedProduct}
                  onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
              ))}
            </div>
          </section>
        )}

        {!selectedCategory && !searchTerm && categories.length>4 && (
          <section className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8" aria-labelledby="collections-title">
            <h2 id="collections-title" className="mb-5 text-xl font-bold tracking-tight text-[#202020] sm:text-2xl">
              {language==='ar'?'مجموعات مختارة':language==='en'?'Everyday collections':'Collections de style quotidien'}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {categories.slice(4,8).map(category=>(
                <button key={category.id} type="button" onClick={()=>{setSelectedCategory(category.id);window.requestAnimationFrame(handleScrollToCatalog);}}
                  className="group relative aspect-[1.25] overflow-hidden bg-[#f2f0ec] text-start">
                  {category.image && <img src={category.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"/>}
                  <span className="absolute inset-0 bg-black/25 transition group-hover:bg-black/40"/>
                  <span className="absolute inset-x-0 bottom-0 p-3 text-sm font-semibold text-white sm:p-4">{category.name[language]||category.name.fr}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <main id="product-catalog" ref={catalogRef} className="mx-auto w-full max-w-[1440px] scroll-mt-32 px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#202020] sm:text-2xl">
                {selectedCategory ? categoryName : searchTerm ? (language==='ar'?'نتائج البحث':language==='en'?'Search results':'Résultats de recherche') : (language==='ar'?'جميع المنتجات':language==='en'?'All products':'Tous les produits')}
              </h2>
              <p className="mt-1 text-xs text-[#777]">{filteredProducts.length} {language==='ar'?'منتج':language==='en'?'products':'produits'}</p>
            </div>
            {selectedCategory && <button type="button" onClick={()=>{setSelectedCategory('');setSelectedSubcategory('');}} className="text-xs font-semibold text-[#b66b24] hover:underline">{language==='ar'?'إظهار الكل':language==='en'?'Show all':'Tout afficher'}</button>}
          </div>
          {selectedCategory && getStoreSubcategories(selectedCategory).length > 0 && (
            <section className="mb-7" aria-label={language==='ar'?'الأقسام الفرعية':language==='en'?'Subcategories':'Sous-catégories'}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#4b443c]">{language==='ar'?'تصفح حسب القسم الفرعي':language==='en'?'Shop by subcategory':'Explorer les sous-catégories'}</h3>
                <span className="text-[11px] text-[#8a8177]">{getStoreSubcategories(selectedCategory).length} {language==='ar'?'أقسام فرعية':language==='en'?'subcategories':'sous-catégories'}</span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar" role="group" aria-label={language==='ar'?'اختيار القسم الفرعي':language==='en'?'Choose a subcategory':'Choisir une sous-catégorie'}>
                <button type="button" onClick={()=>setSelectedSubcategory('')} aria-pressed={!selectedSubcategory}
                  className={'shrink-0 rounded-full border px-4 py-2.5 text-xs font-bold transition '+(!selectedSubcategory?'border-[#e8bd8c] bg-[#fbf1e5] text-[#8c4f1d]':'border-[#e9e5de] bg-white text-[#62594f] hover:border-[#d69a55] hover:bg-[#fffaf4]')}>
                  {language==='ar'?'جميع المنتجات':language==='en'?'All products':'Tous les produits'}
                </button>
                {getStoreSubcategories(selectedCategory).map(sub=>{
                  const selected=selectedSubcategory===sub.id;
                  return <button key={sub.id} type="button" onClick={()=>setSelectedSubcategory(sub.id)} aria-pressed={selected}
                    className={'shrink-0 rounded-full border px-4 py-2.5 text-xs font-semibold transition '+(selected?'border-[#e8bd8c] bg-[#fbf1e5] text-[#8c4f1d] shadow-sm':'border-[#e9e5de] bg-white text-[#62594f] hover:border-[#d69a55] hover:bg-[#fffaf4]')}>
                    {sub.name[language]||sub.name.fr}
                  </button>;
                })}
              </div>
            </section>
          )}
          {filteredProducts.length===0 ? (
            <div className="border-y border-[#e8e5df] py-16 text-center text-sm text-[#777]">
              {language==='ar'?'لا توجد منتجات متاحة حالياً.':language==='en'?'No products are available right now.':'Aucun produit disponible pour le moment.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map(product=>(
                <ProductCard key={product.id} product={product} language={language} onViewDetails={setSelectedProduct}
                  onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
              ))}
            </div>
          )}
        </main>

        {!selectedCategory && !searchTerm && (
          <section className="mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8" aria-labelledby="why-globabox-title">
            <div className="mb-7 text-center">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[.18em] text-[#b66b24]">GLOBABOX</p>
              <h2 id="why-globabox-title" className="text-xl font-bold tracking-tight text-[#202020] sm:text-2xl">{language==='ar'?'تجربة تسوق أسهل وأكثر وضوحاً':language==='en'?'A simpler, clearer shopping experience':'Une expérience d’achat simple et claire'}</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col items-center rounded-2xl border border-[#eee5da] bg-[#fbf8f4] px-5 py-7 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#f5e5d2] text-[#a65e20]"><Truck size={23}/></span>
                <strong className="mb-2 text-sm font-bold text-[#202020]">{language==='ar'?'التوصيل داخل المغرب':language==='en'?'Delivery across Morocco':'Livraison au Maroc'}</strong>
                <p className="max-w-xs text-xs leading-6 text-[#68635d]">{language==='ar'?'اطلب من أي مدينة مغربية، وسنوضح لك تفاصيل التوصيل عند تأكيد الطلب.':language==='en'?'Order from anywhere in Morocco; delivery details are clarified when your order is confirmed.':'Commandez depuis le Maroc ; les détails de livraison sont précisés lors de la confirmation.'}</p>
              </div>
              <div className="flex flex-col items-center rounded-2xl border border-[#eee5da] bg-[#fbf8f4] px-5 py-7 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#f5e5d2] text-[#a65e20]"><ShieldCheck size={23}/></span>
                <strong className="mb-2 text-sm font-bold text-[#202020]">{language==='ar'?'الدفع عند الاستلام':language==='en'?'Cash on delivery':'Paiement à la réception'}</strong>
                <p className="max-w-xs text-xs leading-6 text-[#68635d]">{language==='ar'?'أدِ ثمن مشترياتك عند وصول الطلب إليك.':language==='en'?'Pay for your purchase when your order is delivered.':'Réglez votre achat à la réception de votre commande.'}</p>
              </div>
              <div className="flex flex-col items-center rounded-2xl border border-[#eee5da] bg-[#fbf8f4] px-5 py-7 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#f5e5d2] text-[#a65e20]"><BadgeCheck size={23}/></span>
                <strong className="mb-2 text-sm font-bold text-[#202020]">{language==='ar'?'تتبع واضح للطلب':language==='en'?'Clear order tracking':'Suivi clair de commande'}</strong>
                <p className="max-w-xs text-xs leading-6 text-[#68635d]">{language==='ar'?'استعمل خدمة تتبع الطلب لمعرفة آخر تحديث متوفر حول طلبك.':language==='en'?'Use order tracking to check the latest available update on your purchase.':'Consultez le suivi pour connaître la dernière mise à jour disponible.'}</p>
              </div>
            </div>
          </section>
        )}
      </>)}

      {/* 6. Professional public storefront footer */}
      <StoreFooter
        language={language}
        onHome={() => { setInfoPage(null);window.history.pushState(null,'','/');setSelectedCategory('');setSelectedSubcategory('');setSearchTerm('');setFilterType('all');window.scrollTo({top: 0, behavior: 'smooth'}); }}
        onBrowse={()=>{setInfoPage(null);window.history.pushState(null,'','/');setSelectedCategory('');setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}
        onTrack={() => setIsTrackingOpen(true)}
        onCart={() => setIsCartOpen(true)}
        onLegal={(tab) => { setInfoPage(tab);window.history.pushState(null,'','?page='+encodeURIComponent(tab));window.scrollTo({top:0,behavior:'smooth'}); }}
      />

      {/* 9. Interactive sliding Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        language={language}
        cart={cart}
        onRemoveFromCart={handleRemoveFromCart}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={handleClearCart}
        onOrderSuccess={handleOrderSuccess}
        onWhatsAppOrder={handleWhatsAppOrderSubmit}
      />

      {/* 10. Product detailed specs modal */}
      <Suspense fallback={null}>
        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            language={language}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={handleAddToCart}
            onInstantCheckout={handleInstantCheckout}
            onWhatsAppOrder={handleWhatsAppOrderSubmit}
            allProducts={products}
            onSelectProduct={(relatedProduct) => {
              setSelectedProduct(relatedProduct);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </Suspense>

      {/* 11. Rich Checkout Success Screen Modal */}
      <OrderSuccessModal
        isOpen={isSuccessModalOpen}
        onClose={handleCloseSuccessModal}
        onContinueShopping={() => {
          handleCloseSuccessModal();
          handleScrollToCatalog();
        }}
        onGoHome={() => {
          handleCloseSuccessModal();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenTracking={() => {
          handleCloseSuccessModal();
          setIsTrackingOpen(true);
        }}
        language={language}
        orderData={orderSuccessData}
      />

      {/* 11.5 Order tracking modal */}
      <Suspense fallback={null}>
        {isTrackingOpen && (
          <OrderTrackingModal
            isOpen={isTrackingOpen}
            onClose={() => setIsTrackingOpen(false)}
            language={language}
          />
        )}
      </Suspense>

      {/* 12. Full-featured, Persistent Administration Panel */}
      <Suspense fallback={null}>
        {isAdminOpen && (
          <AdminPanel
            language={language}
            onClose={() => {
              setIsAdminOpen(false);
              const params = new URLSearchParams(window.location.search);
              params.delete('admin');
              const next = window.location.pathname + (params.toString() ? '?' + params.toString() : '') + window.location.hash;
              window.history.replaceState(null, '', next);
            }}
            products={products}
            setProducts={setProducts}
            categories={categories}
            setCategories={setCategories}
            orders={orders}
            setOrders={setOrders}
            isOrdersApiConfigured={isOrdersApiConfigured}
          />
        )}
      </Suspense>

      {/* 13. Legal and Trust Pages Modal */}
      <Suspense fallback={null}>
        {isLegalModalOpen && (
          <LegalPagesModal
            isOpen={isLegalModalOpen}
            onClose={() => setIsLegalModalOpen(false)}
            initialTab={legalActiveTab}
            language={language}
          />
        )}
      </Suspense>

      {!isAdminOpen && <CookieConsent language={language}/>}

      {/* Persistent WhatsApp shortcut, kept separate from the return-to-top control. */}
      {!isAdminOpen && (
        <a
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={language === 'ar' ? 'تواصل معنا عبر واتساب' : language === 'en' ? 'Contact us on WhatsApp' : 'Contacter GLOBABOX sur WhatsApp'}
          title={language === 'ar' ? 'تواصل معنا عبر واتساب' : language === 'en' ? 'Contact us on WhatsApp' : 'Contacter GLOBABOX sur WhatsApp'}
          className="fixed bottom-5 end-5 z-50 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-[#25D366] text-white shadow-[0_8px_26px_rgba(37,211,102,.38)] transition duration-200 hover:-translate-y-1 hover:bg-[#1ebe5d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#128C7E] sm:bottom-6 sm:end-6"
        >
          <WhatsAppIcon className="h-7 w-7" />
        </a>
      )}

      {/* Small, unobtrusive return-to-top action after the user scrolls down. */}
      {showScrollTop && !isCartOpen && !isTrackingOpen && !isSuccessModalOpen && !selectedProduct && !isAdminOpen && (
        <button type="button"
          onClick={() => window.scrollTo({top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'})}
          aria-label={language === 'ar' ? 'الرجوع لأعلى الصفحة' : language === 'en' ? 'Back to top' : 'Retour en haut'}
          title={language === 'ar' ? 'الرجوع للفوق' : language === 'en' ? 'Back to top' : 'Retour en haut'}
          className="fixed bottom-24 end-6 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#b9dbc7] bg-[#171717] text-white shadow-[0_6px_24px_rgba(11,48,39,.25)] transition-colors hover:bg-[#292524] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] sm:bottom-24 sm:end-7">
          <ArrowUp size={21} strokeWidth={2.5}/>
        </button>
      )}

    </div>
  );
}
