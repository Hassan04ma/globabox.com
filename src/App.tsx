import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { MessageSquare, Phone, ArrowUp, ShoppingBag, ShieldCheck, Check, ShoppingCart, Home, LayoutGrid, MapPin, Truck, RefreshCw, HelpCircle, FileText, Lock, Star, Flame, Compass, BadgeCheck } from 'lucide-react';
import { Language, CartItem, CheckoutForm, Order, Product } from './types';
import { CATEGORIES, WHATSAPP_LINK, buildWhatsAppUrl } from './data';
import { TRANSLATIONS } from './translations';

// Subcomponents
import Header from './components/Header';
import HomeBannerSlider from './components/HomeBannerSlider';
import StoreSidebar from './components/StoreSidebar';
import StoreInfoPage from './components/StoreInfoPage';
import CookieConsent from './components/CookieConsent';
import { STORE_SUBCATEGORIES, matchesSubcategory } from './storefrontSubcategories';
import { STORE_DEPARTMENTS, HOME_CATEGORY_IDS, CATEGORY_IMAGE_FOCUS, departmentImage, departmentLabel, isPublicStoreCategory, matchesStoreDepartment } from './storefrontDepartments';
import { DEFAULT_STOREFRONT_SETTINGS, validateStorefrontSettings, type StorefrontSettings } from './storefrontSettings';
import { useWishlist } from './utils/wishlist';

import ProductCard from './components/ProductCard';
import TrustBadges from './components/TrustBadges';
import CartDrawer from './components/CartDrawer';
import GlobaAssistant, { type NavAction } from './components/GlobaAssistant';
import OrderSuccessModal from './components/OrderSuccessModal';
import DeliveryBanner from './components/DeliveryBanner';

import WhatsAppIcon from './components/WhatsAppIcon';
import { saveMyOrder } from './utils/myOrders';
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
import CampaignFilm from './components/CampaignFilm';
import Showcase3D from './components/Showcase3D';
import CategoryMarquee from './components/CategoryMarquee';
import StoreLocation from './components/StoreLocation';
import { squareSrc, squareSrcSet } from './utils/responsiveImage';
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

  // Homepage slider and verified social links, managed from the admin ("Vitrine").
  const [storefront, setStorefront] = useState<StorefrontSettings>(DEFAULT_STOREFRONT_SETTINGS);
  useEffect(() => {
    fetch('/api/storefront-settings', {cache:'no-store'})
      .then(response => { if (!response.ok) throw new Error('Storefront HTTP ' + response.status); return response.json(); })
      .then((data: { settings?: unknown }) => { const valid = validateStorefrontSettings(data?.settings); if (valid) setStorefront(valid); })
      .catch(error => console.warn('[GLOBABOX STOREFRONT] Using bundled defaults:', error));
  }, []);

  // Per-browser wishlist (product ids only).
  const wishlist = useWishlist();
  const [showWishlist, setShowWishlist] = useState(false);
  useEffect(() => { if (selectedCategory || searchTerm) setShowWishlist(false); }, [selectedCategory, searchTerm]);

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
      ? "GLOBABOX | أزياء وحقائب وأحذية وإكسسوارات في المغرب" 
      : "GLOBABOX | Boutique de mode, sacs, chaussures & accessoires au Maroc";
    
    let metaDesc = language === "ar"
      ? "اكتشف تشكيلة مختارة من الأزياء والحقائب والأحذية والإكسسوارات للنساء والرجال مع الدفع عند الاستلام في المغرب."
      : "Découvrez une sélection de mode, sacs, chaussures et accessoires pour elle et lui. Paiement à la livraison au Maroc.";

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

  // GLOBA AI navigation: allowlisted targets only, executed with the store's own state setters.
  const handleAssistantNavigate = (action: NavAction) => {
    const resetListing = () => {
      setInfoPage(null); setShowWishlist(false); setSelectedProduct(null);
      setSelectedSubcategory(''); setSearchTerm(''); setFilterType('all'); setMinPrice(''); setMaxPrice('');
    };
    const toCatalog = () => window.requestAnimationFrame(() => window.requestAnimationFrame(handleScrollToCatalog));
    switch (action.target) {
      case 'home':
        resetListing(); setSelectedCategory(''); window.history.pushState(null, '', '/');
        window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'category':
        if (!action.categoryId || !categories.some(c => c.id === action.categoryId) && !isPublicStoreCategory(action.categoryId)) break;
        resetListing(); setSelectedCategory(action.categoryId);
        if (typeof action.minPrice === 'number') setMinPrice(action.minPrice);
        if (typeof action.maxPrice === 'number') setMaxPrice(action.maxPrice);
        toCatalog(); break;
      case 'catalog':
        resetListing(); setSelectedCategory('');
        if (typeof action.minPrice === 'number') setMinPrice(action.minPrice);
        if (typeof action.maxPrice === 'number') setMaxPrice(action.maxPrice);
        toCatalog(); break;
      case 'new':
        resetListing(); setSelectedCategory(''); setFilterType('newarrivals'); toCatalog(); break;
      case 'cart':
      case 'checkout':
        setSelectedProduct(null); setIsCartOpen(true); break;
      case 'tracking':
        setSelectedProduct(null); setIsTrackingOpen(true); break;
      case 'returns':
        setSelectedProduct(null); setInfoPage('returns'); window.history.pushState(null, '', '?page=returns');
        window.scrollTo({ top: 0, behavior: 'smooth' }); break;
    }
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
    window.open(buildWhatsAppUrl(whatsappMessage), '_blank', 'noopener,noreferrer');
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
    // Keep a copy on the customer's device so they can find and track it later ("Mes commandes").
    saveMyOrder({
      reference: confirmedOrder.reference,
      date: confirmedOrder.createdAt || confirmedOrder.date || new Date().toISOString(),
      phone: successData.form.phoneNumber || '',
      total: Number(confirmedOrder.total) || 0,
      shippingCost: Number(confirmedOrder.shippingCost) || 0,
      items: (confirmedOrder.items || []).map((it: any, i: number) => {
        const local = successData.items?.[i];
        return {
          name: it.productName || local?.product?.name?.fr || '',
          image: it.image || local?.product?.image || '',
          quantity: Number(it.quantity) || 1,
          price: Number(it.price) || 0,
          size: it.selectedSize || local?.selectedSize,
          color: it.selectedColor || local?.selectedColor
        };
      })
    });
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
  const afterCategory = showWishlist
    ? activeProducts.filter(p => wishlist.ids.includes(p.id))
    : selectedCategory
    ? activeProducts.filter(p => matchesStoreDepartment(p, selectedCategory))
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
  const isHome = !selectedCategory && !searchTerm && !showWishlist;
  // Sections marked .gb-reveal glide in softly the first time they enter the screen.
  useEffect(()=>{
    if(typeof IntersectionObserver==='undefined')return;
    const io=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-visible');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
    const scan=()=>document.querySelectorAll('.gb-reveal:not(.is-visible)').forEach(el=>io.observe(el));
    scan();
    const mo=new MutationObserver(scan);
    mo.observe(document.body,{childList:true,subtree:true});
    return()=>{io.disconnect();mo.disconnect();};
  },[]);
  useEffect(()=>{
    if(typeof window==='undefined'||!window.matchMedia?.('(hover: hover)').matches)return;
    const move=(e:PointerEvent)=>{
      const el=(e.target as HTMLElement|null)?.closest?.('.gb-tilt') as HTMLElement|null;
      if(!el)return;
      const r=el.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5;
      el.style.setProperty('--gb-ry',(x*14).toFixed(2)+'deg');
      el.style.setProperty('--gb-rx',(-y*14).toFixed(2)+'deg');
    };
    const out=(e:PointerEvent)=>{
      const el=(e.target as HTMLElement|null)?.closest?.('.gb-tilt') as HTMLElement|null;
      if(el&&!el.contains(e.relatedTarget as Node)){el.style.setProperty('--gb-ry','0deg');el.style.setProperty('--gb-rx','0deg');}
    };
    document.addEventListener('pointermove',move,{passive:true});
    document.addEventListener('pointerout',out,{passive:true});
    return()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerout',out);};
  },[]);
  
  const activeCategoryObj = STORE_DEPARTMENTS.find(cat => cat.id === selectedCategory) || categories.find(cat => cat.id === selectedCategory);
  const activeSubcategoryObj=STORE_SUBCATEGORIES.find(sub=>sub.id===selectedSubcategory && sub.parent===selectedCategory);
  const categoryName = activeSubcategoryObj ? activeSubcategoryObj.name[language] : activeCategoryObj ? departmentLabel(selectedCategory, categories.find(cat => cat.id === selectedCategory)?.name, language) : (selectedCategory ? (language === 'ar' ? 'القسم' : language === 'en' ? 'Category' : 'Catégorie') : '');

  return (
    <div 
      className="min-h-screen bg-white text-[#59483B] selection:bg-[#f4dfc9] selection:text-[#59483B]"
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
        cart={cart}
        setIsCartOpen={setIsCartOpen}
        categories={categories}
        onOpenTracking={() => setIsTrackingOpen(true)}
        social={storefront.social}
        wishlistCount={wishlist.ids.length}
        onOpenWishlist={() => { setInfoPage(null); setSelectedCategory(''); setSelectedSubcategory(''); setSearchTerm(''); setShowWishlist(true); window.requestAnimationFrame(handleScrollToCatalog); }}
      />

      {infoPage ? (
        <StoreInfoPage language={language} page={infoPage}
          onSelectPage={(tab)=>{setInfoPage(tab);window.history.pushState(null,'','?page='+encodeURIComponent(tab));window.scrollTo({top:0,behavior:'smooth'});}}
          onBackToShop={()=>{setInfoPage(null);window.history.pushState(null,'','/');setSelectedCategory('');setSelectedSubcategory('');window.scrollTo({top:0,behavior:'smooth'});}}/>
      ) : (<>
        {isHome && (
          <nav className="gb-category-strip mx-auto w-full max-w-[1680px] px-3 pb-4 pt-5 sm:px-6 lg:px-10" aria-label={language==='ar'?'تسوق حسب القسم':language==='en'?'Shop by category':'Acheter par catégorie'}>
            <CategoryMarquee ariaLabel={language==='ar'?'الأقسام':language==='en'?'Categories':'Catégories'}
              items={HOME_CATEGORY_IDS.filter(id=>categories.find(c=>c.id===id)?.isActive!==false).map(id=>{
                const live=categories.find(c=>c.id===id);
                const focus=CATEGORY_IMAGE_FOCUS[id];
                return {id,label:departmentLabel(id,live?.name,language),image:departmentImage(id,live?.image),position:focus?.position,zoom:focus?.zoom};
              })}
              onSelect={(id)=>{setShowWishlist(false);setSelectedCategory(id);setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}/>
          </nav>
        )}

        {isHome && (
          <HomeBannerSlider language={language} categories={categories} slides={storefront.slides}
            onShopAll={handleScrollToCatalog}
            onSelectDepartment={(id)=>{setShowWishlist(false);setSelectedCategory(id);setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}/>
        )}

        {isHome && (
          <Showcase3D language={language}
            items={HOME_CATEGORY_IDS.filter(id=>categories.find(c=>c.id===id)?.isActive!==false).map(id=>{
              const fallback=STORE_DEPARTMENTS.find(d=>d.id===id)!;
              const live=categories.find(c=>c.id===id);
              const focus=CATEGORY_IMAGE_FOCUS[id];
              return {id,label:departmentLabel(id,live?.name,language),image:departmentImage(id,live?.image)||fallback.image,position:focus?.position,zoom:focus?.zoom};
            })}
            onSelect={(id)=>{setShowWishlist(false);setSelectedCategory(id);setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}/>
        )}

        {isHome && activeProducts.some(p=>p.bestSeller) && (
          <section className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 py-8 lg:py-12" aria-labelledby="best-sellers-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="best-sellers-title" className="gb-fashion-section-title text-2xl text-[#59483B] sm:text-3xl">{language==='ar'?'الأكثر مبيعاً':language==='en'?'Best sellers':'Meilleures ventes'}</h2>
              <button type="button" onClick={handleScrollToCatalog} className="text-xs font-semibold text-[#8f6f3c] hover:underline">{language==='ar'?'عرض الكل':language==='en'?'View all':'Tout afficher'}</button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {activeProducts.filter(p=>p.bestSeller).slice(0,8).map(product=>(
                <ProductCard key={product.id} product={product} language={language} onViewDetails={setSelectedProduct} isFavorite={wishlist.has(product.id)} onToggleFavorite={p=>wishlist.toggle(p.id)}
                  onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
              ))}
            </div>
          </section>
        )}

        {isHome && activeProducts.some(p=>p.newArrival) && (
          <section className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 py-8 lg:py-12" aria-labelledby="new-arrivals-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="new-arrivals-title" className="gb-fashion-section-title text-2xl text-[#59483B] sm:text-3xl">{language==='ar'?'وصل حديثاً':language==='en'?'New arrivals':'Nouvelle arrivée'}</h2>
              <button type="button" onClick={handleScrollToCatalog} className="text-xs font-semibold text-[#8f6f3c] hover:underline">{language==='ar'?'عرض الكل':language==='en'?'View all':'Tout afficher'}</button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {activeProducts.filter(p=>p.newArrival).slice(0,8).map(product=>(
                <ProductCard key={product.id} product={product} language={language} onViewDetails={setSelectedProduct} isFavorite={wishlist.has(product.id)} onToggleFavorite={p=>wishlist.toggle(p.id)}
                  onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
              ))}
            </div>
          </section>
        )}



        <main id="product-catalog" ref={catalogRef} className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 scroll-mt-32 py-10 lg:py-14">
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#59483B] sm:text-2xl">
                {showWishlist ? (language==='ar'?'المفضلة':language==='en'?'My wishlist':'Mes favoris') : selectedCategory ? categoryName : searchTerm ? (language==='ar'?'نتائج البحث':language==='en'?'Search results':'Résultats de recherche') : (language==='ar'?'جميع المنتجات':language==='en'?'All products':'Tous les produits')}
              </h2>
              <p className="mt-1 text-xs text-[#777]">{filteredProducts.length} {language==='ar'?'منتج':language==='en'?'products':'produits'}</p>
            </div>
            {(selectedCategory||showWishlist) && <button type="button" onClick={()=>{setShowWishlist(false);setSelectedCategory('');setSelectedSubcategory('');}} className="text-xs font-semibold text-[#8f6f3c] hover:underline">{language==='ar'?'إظهار الكل':language==='en'?'Show all':'Tout afficher'}</button>}
          </div>
          {filteredProducts.length===0 ? (
            <div className="border-y border-[#e8e5df] py-16 text-center text-sm text-[#777]">
              {showWishlist ? (language==='ar'?'لم تضف أي منتج إلى المفضلة بعد. اضغط على ♡ في بطاقة المنتج.':language==='en'?'Your wishlist is empty. Tap ♡ on a product to save it.':'Votre liste de favoris est vide. Touchez ♡ sur un produit pour l’enregistrer.') : (language==='ar'?'لا توجد منتجات متاحة حالياً.':language==='en'?'No products are available right now.':'Aucun produit disponible pour le moment.')}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {filteredProducts.map(product=>(
                <ProductCard key={product.id} product={product} language={language} onViewDetails={setSelectedProduct} isFavorite={wishlist.has(product.id)} onToggleFavorite={p=>wishlist.toggle(p.id)}
                  onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
              ))}
            </div>
          )}
        </main>
      </>)}

      {isHome && !infoPage && <CampaignFilm language={language} onSelectDepartment={(id)=>{setShowWishlist(false);setSelectedCategory(id);setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}/>}
      {isHome && !infoPage && <TrustBadges language={language}/>}
      {isHome && !infoPage && <FAQSection language={language}/>}
      {isHome && !infoPage && <StoreLocation language={language} mapsLink={storefront.social.maps}/>}

      {/* 6. Professional public storefront footer */}
      <StoreFooter
        language={language}
        onHome={() => { setInfoPage(null);window.history.pushState(null,'','/');setSelectedCategory('');setSelectedSubcategory('');setSearchTerm('');setFilterType('all');window.scrollTo({top: 0, behavior: 'smooth'}); }}
        onBrowse={()=>{setInfoPage(null);window.history.pushState(null,'','/');setSelectedCategory('');setSelectedSubcategory('');window.requestAnimationFrame(handleScrollToCatalog);}}
        onTrack={() => setIsTrackingOpen(true)}
        onCart={() => setIsCartOpen(true)}
        social={storefront.social}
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

      {/* GLOBA AI shopping assistant (uses the existing cart, product modal and checkout). */}
      {!isAdminOpen && (
        <GlobaAssistant
          language={language}
          products={products}
          selectedProduct={selectedProduct}
          cart={cart}
          hidden={isCartOpen || isSuccessModalOpen || isTrackingOpen}
          onAddToCart={handleAddToCart}
          onInstantCheckout={handleInstantCheckout}
          onOpenProduct={(product) => setSelectedProduct(product)}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveFromCart={handleRemoveFromCart}
          onNavigate={handleAssistantNavigate}
        />
      )}

      {/* Small, unobtrusive return-to-top action after the user scrolls down. */}
      {showScrollTop && !isCartOpen && !isTrackingOpen && !isSuccessModalOpen && !selectedProduct && !isAdminOpen && (
        <button type="button"
          onClick={() => window.scrollTo({top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'})}
          aria-label={language === 'ar' ? 'الرجوع لأعلى الصفحة' : language === 'en' ? 'Back to top' : 'Retour en haut'}
          title={language === 'ar' ? 'الرجوع للفوق' : language === 'en' ? 'Back to top' : 'Retour en haut'}
          className="fixed bottom-24 end-6 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#e8dfd1] bg-[#59483B] text-white shadow-[0_6px_24px_rgba(11,48,39,.25)] transition-colors hover:bg-[#59483B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#59483B] sm:bottom-24 sm:end-7">
          <ArrowUp size={21} strokeWidth={2.5}/>
        </button>
      )}

    </div>
  );
}
