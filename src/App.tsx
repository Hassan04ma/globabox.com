import { useState, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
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
import { matchesSubcategory } from './storefrontSubcategories';
import { resolveGender, type Gender } from './gender';
import { buildMenu, crumbsOf, parsePath, pathOf, publishedProducts, targetLabel, type Target } from './navigation';
import Breadcrumbs, { plainClick } from './components/Breadcrumbs';
import { STORE_DEPARTMENTS, HOME_CATEGORY_IDS, CATEGORY_IMAGE_FOCUS, departmentImage, departmentLabel, isPublicStoreCategory, matchesStoreDepartment, publicDepartments, registerCategories } from './storefrontDepartments';
import { DEFAULT_STOREFRONT_SETTINGS, validateStorefrontSettings, type StorefrontSettings } from './storefrontSettings';
import { useWishlist } from './utils/wishlist';
import { applyPageMeta, buildPageMeta } from './seo';

import ProductCard from './components/ProductCard';
import TrustBadges from './components/TrustBadges';
import CartDrawer from './components/CartDrawer';
import GlobaAssistant, { type NavAction } from './components/GlobaAssistant';
import OrderSuccessModal from './components/OrderSuccessModal';

import WhatsAppIcon from './components/WhatsAppIcon';
import AddedToast from './components/AddedToast';
import { checkoutAttemptId, endCheckoutAttempt } from './checkoutForm';
import { saveMyOrder } from './utils/myOrders';
import StoreFooter from './components/StoreFooter';
import HomeReviewsCarousel from './components/HomeReviewsCarousel';

// Lazy loaded modal components for performance optimization
const ProductDetailModal = lazy(() => import('./components/ProductDetailModal'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const LegalPagesModal = lazy(() => import('./components/LegalPagesModal'));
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
import CustomerReviews from './components/CustomerReviews';
import FAQSection from './components/FAQSection';
import CampaignFilm from './components/CampaignFilm';
import Showcase3D from './components/Showcase3D';
import CategoryMarquee from './components/CategoryMarquee';
import StoreLocation from './components/StoreLocation';
import { squareSrc, squareSrcSet } from './utils/responsiveImage';
import CatalogFilters from './components/CatalogFilters';
import { emptyFilters, matchProduct, type CatalogFilterState } from './variants/filters';
import { colorLabelOf, expandCards, productForVariant, resolveByLabels, sizeLabelOf, variantById, variantsOf } from './variants/model';
import { lineKey, maxQtyOf, refreshLine, whatsappLine } from './variants/cart';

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
    // Une adresse /ar/femme/sacs impose sa langue.
    const fromPath = parsePath(window.location.pathname)?.language;
    if (fromPath) return fromPath;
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
  // Search analytics use the term once typing pauses: one page view per search, not one per keystroke.
  const [searchedTerm, setSearchedTerm] = useState('');
  useEffect(() => { const t = window.setTimeout(() => setSearchedTerm(searchTerm.trim()), 900); return () => window.clearTimeout(t); }, [searchTerm]);
  /** Homme / Femme ; toujours séparé du rayon (Mode Femme et Mode Homme = genre sans rayon). */
  const [selectedGender, setSelectedGender] = useState<Gender | undefined>(() => parsePath(window.location.pathname)?.gender);
  const [selectedCategory, pickCategory] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState(() => new URLSearchParams(window.location.search).get('subcategory') || '');
  const [infoPage, setInfoPage] = useState<string|null>(() => new URLSearchParams(window.location.search).get('page'));
  const [filterType, setFilterType] = useState<'all' | 'bestsellers' | 'newarrivals'>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'price_low_high' | 'price_high_low'>('newest');
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [filters, setFilters] = useState<CatalogFilterState>(emptyFilters);
  // Un filtre de pointure n'a pas de sens dans un autre rayon : on repart à zéro au changement de rayon.
  useEffect(() => { setFilters(emptyFilters()); }, [selectedCategory, selectedGender]);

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
  const productsRef = useRef<any[]>([]); productsRef.current = products;
  const [productsLoaded, setProductsLoaded] = useState(false);

  // Live category metadata is served by D1; keep bundled defaults only as a network fallback.
  const [categories, setCategories] = useState<any[]>(CATEGORIES);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/categories', {cache:'no-store'})
      .then(async response => {
        if (!response.ok) throw new Error('Categories HTTP ' + response.status);
        return response.json();
      })
      .then(data => { if (Array.isArray(data)) { registerCategories(data); setCategories(data); } })
      .catch(error => console.warn('[GLOBABOX CATEGORIES] Using bundled fallback:',error))
      .finally(() => setCategoriesLoaded(true));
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
  useEffect(() => { if (selectedCategory || selectedGender || searchTerm) setShowWishlist(false); }, [selectedCategory, selectedGender, searchTerm]);

  // Admin-only order state: never hydrate customers' private orders from browser storage.
  const [orders, setOrders] = useState<Order[]>([]);

  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isOrdersApiConfigured, setIsOrdersApiConfigured] = useState<boolean>(false);

  // Cart & checkout states
  // Le panier survit à une page rechargée ou à un retour depuis Instagram/WhatsApp ; prix et stock sont relus au chargement du catalogue.
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('gb_cart_v1') || '[]');
      return Array.isArray(saved) ? saved.filter(i => i?.product?.id && i.product.name && Number.isFinite(i.product.price) && Number.isInteger(i.quantity) && i.quantity > 0).slice(0, 30) : [];
    } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem('gb_cart_v1', JSON.stringify(cart)); } catch { /* stockage indisponible : panier en mémoire */ } }, [cart]);
  const [justAdded, setJustAdded] = useState<{ item: CartItem; stamp: number } | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProductState] = useState<any>(null);
  // Option affichée sur la fiche ouverte (couleur choisie sur la carte, lien partagé, clic du client).
  const [choice, setChoice] = useState<{ variantId?: string; colorId?: string }>({});
  const initialLinkHandled = useRef(false);
  const openProduct = (product: any, start: { variantId?: string; colorId?: string } = {}) => {
    // Une entrée d'historique par fiche : « Retour » referme la fiche et retrouve la liste.
    if (product && initialLinkHandled.current && product.id !== selectedProduct?.id) window.history.pushState(null, '', window.location.href);
    setChoice(start); setSelectedProductState(product ? products.find(p => p.id === product.id) || product : null);
  };
  const setSelectedProduct = (product: any) => openProduct(product);
  /** Ouvre un rayon, un genre ou une sous-catégorie avec sa propre adresse (partage, retour du navigateur). */
  const browse = (to: Target, toCatalog = true) => {
    const gender = to.category === 'women' || to.category === 'men' ? to.category : to.gender, category = to.category === gender ? '' : to.category || '', next = pathOf(to, language);
    setInfoPage(null); setShowWishlist(false); setSelectedProductState(null); setChoice({});
    setSelectedGender(gender); pickCategory(category); setSelectedSubcategory(to.subcategory || '');
    if (next !== window.location.pathname + window.location.search) window.history.pushState(null, '', next);
    if (toCatalog && (gender || category)) window.requestAnimationFrame(() => window.requestAnimationFrame(() => catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  };
  const seenProduct = selectedProduct && choice.variantId ? productForVariant(selectedProduct as Product, choice.variantId) : selectedProduct;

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
    } else if (selectedGender) {
      virtualPage = pathOf({ gender: selectedGender, category: selectedCategory || undefined, subcategory: selectedSubcategory || undefined }, language);
    } else if (selectedCategory) {
      virtualPage = `/categories/${selectedCategory}`;
    } else if (searchedTerm) {
      virtualPage = `/search?q=${encodeURIComponent(searchedTerm)}`;
    }
    triggerPageView(virtualPage);
  }, [isAdminOpen, selectedProduct?.id, selectedGender, selectedCategory, searchedTerm]);

  // Track product views (ViewContent), then each option the customer looks at.
  const trackedOf = (p: Product) => ({ id: p.id, name: p.name[language] || p.name['fr'], price: p.price, category: p.category, ...(p.variantId ? { variantId: p.variantId, variantLabel: p.variantOptions?.map(o => o.value.fr).join(' / ') } : {}) });
  useEffect(() => {
    if (selectedProduct) {
      triggerViewContent({
        ...trackedOf(seenProduct),
        group: !!variantsOf(selectedProduct)
      });
    }
  }, [selectedProduct?.id, choice.variantId]);

  // Parse initial URL state once for admin access; product/category sharing waits for catalog data.
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('admin') === 'true') setIsAdminOpen(true);
  }, []);

  /** Sélection décrite par l'adresse : /fr/homme/montres ou l'ancienne forme ?category=montres. */
  const readLocation = () => {
    const query = new URLSearchParams(window.location.search), route = parsePath(window.location.pathname);
    const category = route?.category || query.get('category') || '', gender = category === 'women' || category === 'men' ? category : route?.gender;
    return { gender, category: category === gender ? '' : category, subcategory: query.get('subcategory') || route?.subcategory || '' };
  };

  // Shared links (?product=, ?category=) are applied once, as soon as the catalogue is loaded.
  // Until then the URL is left untouched, otherwise the product id would be lost before it can be opened.
  const [initialLinkReady, setInitialLinkReady] = useState(false);
  useEffect(() => {
    if (initialLinkHandled.current || !productsLoaded || !categoriesLoaded) return;
    initialLinkHandled.current = true;
    const searchParams = new URLSearchParams(window.location.search);
    const initialProduct = searchParams.get('product');
    const start = readLocation(), initialCategory = start.category;
    const showCategory = () => { setSelectedGender(start.gender); pickCategory(start.category); setSelectedSubcategory(start.subcategory); };
    if (initialProduct) {
      const found = products.find(p => p.id === initialProduct);
      if (found) openProduct(found, { variantId: searchParams.get('variant') || undefined, colorId: searchParams.get('color') || undefined });
      else if (initialCategory || start.gender) showCategory();
    } else if (initialCategory || start.gender) {
      showCategory();
    }
    setInitialLinkReady(true);
  }, [products, productsLoaded, categoriesLoaded]);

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
          setCart(prev => prev.length ? prev.map(line => refreshLine(line, fetchedProducts)) : prev);
          localStorage.removeItem('globabox_products_v1');
        }
      })
      .catch(err => {
        console.warn('[GLOBABOX CATALOG SYNC] Could not load products from API, staying with initial client fallback:', err);
      })
      .finally(() => setProductsLoaded(true));
  }, []);

  // Update dynamic clean URL route params without full page reload
  useEffect(() => {
    if (!initialLinkReady) return;
    const searchParams = new URLSearchParams(window.location.search);
    searchParams.delete('category');
    searchParams.delete('subcategory');
    searchParams.delete('product');
    searchParams.delete('variant');
    searchParams.delete('color');
    if (selectedProduct) {
      searchParams.set('product', selectedProduct.id);
      if (choice.variantId) searchParams.set('variant', choice.variantId);
      else if (choice.colorId) searchParams.set('color', choice.colorId);
    }
    // Une fiche produit et une page d'information gardent leur adresse historique (/?product=…, /?page=…).
    const base = new URL(selectedProduct || infoPage ? '/' : pathOf({ gender: selectedGender, category: selectedCategory || undefined, subcategory: selectedSubcategory || undefined }, language), window.location.origin);
    searchParams.forEach((value, key) => base.searchParams.set(key, value));
    window.history.replaceState(null, '', base.pathname + base.search);
  }, [selectedProduct, choice, selectedGender, selectedCategory, selectedSubcategory, infoPage, language, initialLinkReady]);

  // Keep full policy pages shareable and responsive to browser back/forward.
  useEffect(() => {
    const syncLocation = () => {
      const query = new URLSearchParams(window.location.search), at = readLocation(), found = productsRef.current.find(p => p.id === query.get('product'));
      const route = parsePath(window.location.pathname); if (route) setLanguage(route.language);
      setInfoPage(query.get('page')); setSelectedGender(at.gender); pickCategory(at.category); setSelectedSubcategory(at.subcategory);
      setChoice({ variantId: query.get('variant') || undefined, colorId: query.get('color') || undefined }); setSelectedProductState(found || null);
    };
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, []);


  // SEO metadata per page (title, description, canonical, Open Graph, product structured data) from real catalogue data.
  useEffect(() => {
    const target = { gender: selectedGender, category: selectedCategory || undefined, subcategory: selectedSubcategory || undefined };
    const dep = publicDepartments().find(d => d.id === (selectedProduct?.category || selectedCategory));
    const empty = productsLoaded && !!selectedGender && !products.some(p => p.isActive !== false && resolveGender(p) === selectedGender && (!selectedCategory || matchesStoreDepartment(p, selectedCategory)) && (!selectedSubcategory || matchesSubcategory(p, selectedSubcategory)));
    applyPageMeta(buildPageMeta({ language, product: selectedProduct, variantId: choice.variantId, ...target, categoryName: dep ? departmentLabel(dep.id, undefined, language) : undefined, categories, empty }), language);
  }, [selectedProduct, choice.variantId, selectedGender, selectedCategory, selectedSubcategory, language, categories, products, productsLoaded]);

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
  /**
   * Ligne de panier prête à commander. Pour un produit à variantes, l'option exacte est obligatoire :
   * sans choix clair (ex. pointure manquante), la fiche s'ouvre au lieu de deviner.
   */
  const toCartLine = (product: any, quantity: number, selectedSize?: string, selectedColor?: string, variantId?: string): CartItem | null => {
    const source = products.find(p => p.id === product.id) || product, pv = variantsOf(source);
    if (!pv) return { product, quantity, selectedSize, selectedColor };
    const variant = variantById(pv, variantId) || resolveByLabels(pv, selectedColor, selectedSize);
    if (!variant?.available) {
      const color = selectedColor && pv.axes.find(a => a.attr === 'couleur')?.values.find(v => [v.label.fr, v.label.ar, v.label.en].includes(selectedColor))?.id;
      openProduct(source, { variantId: variant?.id, colorId: color || undefined });
      return null;
    }
    const { variants: _heavy, ...seen } = productForVariant(source as Product, variant.id);
    return { product: seen as Product, quantity: Math.min(quantity, variant.maxQty), selectedSize: sizeLabelOf(seen.variantOptions), selectedColor: colorLabelOf(seen.variantOptions), variantId: variant.id };
  };
  const handleAddToCart = (product: any, quantity: number = 1, selectedSize?: string, selectedColor?: string, variantId?: string): boolean => {
    const line = toCartLine(product, quantity, selectedSize, selectedColor, variantId);
    if (!line) return false;
    setCart((prev) => prev.some(item => lineKey(item) === lineKey(line))
      ? prev.map(item => lineKey(item) === lineKey(line) ? { ...item, ...line, quantity: Math.min(maxQtyOf(line), item.quantity + line.quantity) } : item)
      : [...prev, line]);

    // Trigger marketing and analytics pixel
    triggerAddToCart(trackedOf(line.product), line.quantity);

    // Confirmation discrète : le client continue ses achats, le panier reste à un geste.
    setJustAdded({ item: line, stamp: Date.now() });
    return true;
  };

  const isLine = (item: CartItem, productId: string, selectedSize?: string, selectedColor?: string, variantId?: string) =>
    item.product.id === productId && (variantId ? item.variantId === variantId : item.selectedSize === selectedSize && item.selectedColor === selectedColor);
  const handleRemoveFromCart = (productId: string, selectedSize?: string, selectedColor?: string, variantId?: string) => {
    setCart((prev) => prev.filter((item) => !isLine(item, productId, selectedSize, selectedColor, variantId)));
  };

  const handleUpdateQuantity = (productId: string, quantity: number, selectedSize?: string, selectedColor?: string, variantId?: string) => {
    setCart((prev) => prev.map((item) => isLine(item, productId, selectedSize, selectedColor, variantId) ? { ...item, quantity: Math.min(quantity, maxQtyOf(item)) } : item));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  // Instant Order Drawer Direct shortcut: Adds item to cart & instantly opens checkout drawer
  const handleInstantCheckout = (product: any, quantity: number = 1, selectedSize?: string, selectedColor?: string, variantId?: string) => {
    const line = toCartLine(product, quantity, selectedSize, selectedColor, variantId);
    if (!line) return;
    // Other items stay in the cart; this one is set to the requested quantity.
    setCart((prev) => [...prev.filter((item) => lineKey(item) !== lineKey(line)), line]);

    // Trigger marketing and analytics pixel
    triggerAddToCart(trackedOf(line.product), line.quantity);

    setIsCartOpen(true);
  };

  // GLOBA AI navigation: allowlisted targets only, executed with the store's own state setters.
  const handleAssistantNavigate = (action: NavAction) => {
    const resetListing = () => {
      setInfoPage(null); setShowWishlist(false); setSelectedProduct(null);
      setSelectedSubcategory(''); setSearchTerm(''); setFilterType('all'); setMinPrice(''); setMaxPrice(''); setFilters(emptyFilters());
    };
    const toCatalog = () => window.requestAnimationFrame(() => window.requestAnimationFrame(handleScrollToCatalog));
    switch (action.target) {
      case 'home':
        resetListing(); browse({}, false);
        window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'category':
        if (!action.categoryId || !categories.some(c => c.id === action.categoryId) && !isPublicStoreCategory(action.categoryId)) break;
        resetListing(); browse({ category: action.categoryId }, false);
        if (typeof action.minPrice === 'number') setMinPrice(action.minPrice);
        if (typeof action.maxPrice === 'number') setMaxPrice(action.maxPrice);
        toCatalog(); break;
      case 'catalog':
        resetListing(); browse({}, false);
        if (typeof action.minPrice === 'number') setMinPrice(action.minPrice);
        if (typeof action.maxPrice === 'number') setMaxPrice(action.maxPrice);
        toCatalog(); break;
      case 'new':
        resetListing(); browse({}, false); setFilterType('newarrivals'); toCatalog(); break;
      case 'cart':
      case 'checkout':
        setSelectedProduct(null); setIsCartOpen(true); break;
      case 'tracking':
        setSelectedProduct(null); setIsTrackingOpen(true); break;
      case 'returns':
        setSelectedProduct(null); setInfoPage('returns'); window.history.pushState(null, '', '/?page=returns');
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
      const productBlocks = activeItems.map((it, idx) => whatsappLine(it, idx, language)).join('\n\n');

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


    // Generate pre-filled WhatsApp text blocks
    const subtotalVal = successData.subtotal !== undefined ? successData.subtotal : successData.total;
    const shippingCostVal = successData.shippingCost !== undefined ? successData.shippingCost : 0;
    const totalVal = successData.total;
    const isFree = successData.freeShipping !== undefined ? successData.freeShipping : true;

    const productBlocks = successData.items.map((it: CartItem, idx: number) => whatsappLine(it, idx, language)).join('\n\n');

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
        selectedColor: it.selectedColor,
        ...(it.variantId ? { variantId: it.variantId, sku: it.product.sku } : {})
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


    // Do not show a success screen or clear the cart until the database confirms the write.
    const checkoutId = checkoutAttemptId([successData.form, newOrder.items.map(i => [i.variantId || i.productId, i.selectedSize, i.selectedColor, i.quantity, i.price])]);
    const persisted = await saveOrderToBackend({ ...newOrder, checkoutId }, language);
    if (!persisted.success) {
      // Stock ou prix modifié entre-temps : relire le catalogue pour que le client voie la situation réelle.
      if (persisted.refresh) {
        const fresh = await fetch('/api/products').then(r => r.ok ? r.json() : null).catch(() => null);
        if (Array.isArray(fresh)) { setProducts(fresh); setCart(prev => prev.map(line => refreshLine(line, fresh))); }
      }
      throw new Error(persisted.error || 'Commande non enregistrée. Veuillez réessayer.');
    }

    endCheckoutAttempt();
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


    // Trigger purchase events (lead and completed purchase tracking)
    triggerPurchase(
      confirmedOrder.reference, 
      confirmedOrder.items.map((it: any) => ({
        id: it.variantId || it.productId,
        name: it.productName,
        price: it.price,
        quantity: it.quantity
      })), 
      confirmedOrder.total
    );


  };

  // Step-by-step filter operations
  const activeProducts = publishedProducts(products);
  const inGender = selectedGender ? activeProducts.filter(p => resolveGender(p) === selectedGender) : activeProducts;
  const afterCategory = showWishlist
    ? activeProducts.filter(p => wishlist.ids.includes(p.id))
    : selectedCategory
    ? inGender.filter(p => matchesStoreDepartment(p, selectedCategory))
    : inGender;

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
    // 4. Couleur, taille, prix, stock et attributs : évalués ensemble sur une même variante
    if (!matchProduct(product, filters, minPrice, maxPrice)) return false;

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

  // Avant les filtres du panneau : sert à proposer uniquement les valeurs réellement présentes dans la liste.
  const facetProducts = afterCategory.filter(p => !(selectedCategory && selectedSubcategory && !matchesSubcategory(p, selectedSubcategory)));
  const filteringColor = filters.colors.length > 0 || filters.sizes.length > 0 || filters.shoes.length > 0 || filters.promo;
  /** Cartes d'une liste : une par produit, ou une par couleur si l'administrateur l'a choisi (toujours le même produit parent). */
  const renderCards = (list: Product[], limit?: number) => expandCards(list)
    .map(card => ({ card, colorIds: filteringColor ? matchProduct(card, filters, minPrice, maxPrice)?.colorIds || [] : [] }))
    .filter(({ card, colorIds }) => !card.cardColor || !colorIds.length || colorIds.includes(card.cardColor))
    .slice(0, limit)
    .map(({ card, colorIds }) => (
      <ProductCard key={card.id + (card.cardColor || '')} product={card} preferredColor={colorIds[0]} language={language} onViewDetails={openProduct} isFavorite={wishlist.has(card.id)} onToggleFavorite={p=>wishlist.toggle(p.id)}
        onAddToCart={prod=>handleAddToCart(prod,1)} onInstantOrder={prod=>handleInstantCheckout(prod,1)} onWhatsAppOrder={handleWhatsAppOrderSubmit}/>
    ));

  // Log search results in development
  if (process.env.NODE_ENV !== 'production' || (import.meta as any).env.DEV) {
    console.log(`[SEARCH FILTER] query: "${searchTerm}"`);
    console.log(`[SEARCH FILTER] active products: ${activeProducts.length}`);
    console.log(`[SEARCH FILTER] after category: ${afterCategory.length}`);
    console.log(`[SEARCH FILTER] final matches: ${filteredProducts.length}`);
    console.log(`[SEARCH RENDER] rendering product ids: [${filteredProducts.map(p => p.id).join(', ')}]`);
  }

  const totalCartItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  const isHome = !selectedCategory && !selectedGender && !searchTerm && !showWishlist;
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
  
  const currentTarget: Target = { gender: selectedGender, category: selectedCategory || undefined, subcategory: selectedSubcategory || undefined };
  const hasSelection = !!selectedCategory || !!selectedGender;
  const categoryName = targetLabel(currentTarget, language, categories);
  const menu = useMemo(() => buildMenu(products, categories, language), [products, categories, language]);
  // Raccourcis de la page : rubriques du genre ouvert, ou choix Femme / Homme dans un rayon. Jamais de lien vers une page vide.
  const shortcuts = !hasSelection ? [] : selectedCategory
    ? (menu.categories.find(e => e.target.category === selectedCategory)?.children || [])
    : (menu.genders.find(e => e.target.gender === selectedGender)?.children || []);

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
        menu={menu}
        current={showWishlist ? {} : currentTarget}
        onNavigate={browse}
        cart={cart}
        setIsCartOpen={setIsCartOpen}
        onOpenTracking={() => setIsTrackingOpen(true)}
        social={storefront.social}
        wishlistCount={wishlist.ids.length}
        onOpenWishlist={() => { browse({}, false); setSearchTerm(''); setShowWishlist(true); window.requestAnimationFrame(handleScrollToCatalog); }}
      />

      {infoPage ? (
        <StoreInfoPage language={language} page={infoPage}
          onSelectPage={(tab)=>{setInfoPage(tab);window.history.pushState(null,'','/?page='+encodeURIComponent(tab));window.scrollTo({top:0,behavior:'smooth'});}}
          onBackToShop={()=>{browse({},false);window.scrollTo({top:0,behavior:'smooth'});}}/>
      ) : (<>
        {isHome && (
          <nav className="gb-category-strip mx-auto w-full max-w-[1680px] px-3 pb-4 pt-5 sm:px-6 lg:px-10" aria-label={language==='ar'?'تسوق حسب القسم':language==='en'?'Shop by category':'Acheter par catégorie'}>
            <CategoryMarquee ariaLabel={language==='ar'?'الأقسام':language==='en'?'Categories':'Catégories'}
              items={HOME_CATEGORY_IDS.filter(id=>categories.find(c=>c.id===id)?.isActive!==false).map(id=>{
                const live=categories.find(c=>c.id===id);
                const focus=CATEGORY_IMAGE_FOCUS[id];
                return {id,label:departmentLabel(id,live?.name,language),image:departmentImage(id,live?.image),position:focus?.position,zoom:focus?.zoom};
              })}
              onSelect={(id)=>{browse({category:id});}}/>
          </nav>
        )}

        {isHome && (
          <HomeBannerSlider language={language} categories={categories} slides={storefront.slides}
            onShopAll={handleScrollToCatalog}
            onSelectDepartment={(id)=>{browse({category:id});}}/>
        )}

        {isHome && (
          <Showcase3D language={language}
            items={HOME_CATEGORY_IDS.filter(id=>categories.find(c=>c.id===id)?.isActive!==false).map(id=>{
              const fallback=STORE_DEPARTMENTS.find(d=>d.id===id)!;
              const live=categories.find(c=>c.id===id);
              const focus=CATEGORY_IMAGE_FOCUS[id];
              return {id,label:departmentLabel(id,live?.name,language),image:departmentImage(id,live?.image)||fallback.image,position:focus?.position,zoom:focus?.zoom};
            })}
            onSelect={(id)=>{browse({category:id});}}/>
        )}

        {isHome && activeProducts.some(p=>p.bestSeller) && (
          <section className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 py-8 lg:py-12" aria-labelledby="best-sellers-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="best-sellers-title" className="gb-fashion-section-title text-2xl text-[#59483B] sm:text-3xl">{language==='ar'?'الأكثر مبيعاً':language==='en'?'Best sellers':'Meilleures ventes'}</h2>
              <button type="button" onClick={handleScrollToCatalog} className="text-xs font-semibold text-[#8f6f3c] hover:underline">{language==='ar'?'عرض الكل':language==='en'?'View all':'Tout afficher'}</button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {renderCards(activeProducts.filter(p=>p.bestSeller),8)}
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
              {renderCards(activeProducts.filter(p=>p.newArrival),8)}
            </div>
          </section>
        )}



        <main id="product-catalog" ref={catalogRef} className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 scroll-mt-32 py-10 lg:py-14">
          {hasSelection && !showWishlist && <div className="mb-4"><Breadcrumbs language={language} items={crumbsOf(currentTarget, language, categories)} onNavigate={browse}/></div>}
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#59483B] sm:text-2xl">
                {showWishlist ? (language==='ar'?'المفضلة':language==='en'?'My wishlist':'Mes favoris') : hasSelection ? categoryName : searchTerm ? (language==='ar'?'نتائج البحث':language==='en'?'Search results':'Résultats de recherche') : (language==='ar'?'جميع المنتجات':language==='en'?'All products':'Tous les produits')}
              </h2>
              <p className="mt-1 text-xs text-[#666]">{filteredProducts.length} {language==='ar'?'منتج':language==='en'?'products':'produits'}</p>
            </div>
            {(hasSelection||showWishlist) && <button type="button" onClick={()=>{browse({},false);}} className="text-xs font-semibold text-[#8f6f3c] hover:underline">{language==='ar'?'إظهار الكل':language==='en'?'Show all':'Tout afficher'}</button>}
          </div>
          {!showWishlist && shortcuts.length > 1 && <nav data-shortcuts aria-label={language==='ar'?'روابط سريعة':language==='en'?'Quick links':'Accès rapides'} className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {shortcuts.map(x=>{const on=(x.target.gender||'')===(selectedGender||'')&&(x.target.category||'')===selectedCategory&&(x.target.subcategory||'')===selectedSubcategory;return (
              <a key={x.key+x.label} href={x.href} aria-current={on?'page':undefined} onClick={e=>{if(plainClick(e)){e.preventDefault();browse(x.target,false);}}} className={'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[12px] font-semibold transition '+(on?'border-[#59483B] bg-[#59483B] text-white':'border-[#e6dccd] bg-[#F8F5EF] text-[#59483B] hover:border-[#B89455]')}>{x.label}</a>);})}
          </nav>}
          <CatalogFilters language={language} products={facetProducts} count={filteredProducts.length} filters={filters} onChange={setFilters}
            minPrice={minPrice} maxPrice={maxPrice} onPrice={(a,b)=>{setMinPrice(a);setMaxPrice(b);}} sort={sortOption} onSort={setSortOption}
            category={selectedCategory||selectedGender||''} onCategory={id=>browse(id==='women'||id==='men'?{gender:id}:{gender:selectedGender,category:id},false)}
            categories={publicDepartments().filter(d=>categories.find(c=>c.id===d.id)?.isActive!==false).map(d=>({id:d.id,label:departmentLabel(d.id,categories.find(c=>c.id===d.id)?.name,language)}))}/>
          {filteredProducts.length===0 ? (
            <div className="border-y border-[#e8e5df] py-16 text-center text-sm text-[#777]">
              {showWishlist ? (language==='ar'?'لم تضف أي منتج إلى المفضلة بعد. اضغط على ♡ في بطاقة المنتج.':language==='en'?'Your wishlist is empty. Tap ♡ on a product to save it.':'Votre liste de favoris est vide. Touchez ♡ sur un produit pour l’enregistrer.') : (language==='ar'?'لا توجد منتجات متاحة حالياً.':language==='en'?'No products are available right now.':'Aucun produit disponible pour le moment.')}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {renderCards(filteredProducts)}
            </div>
          )}
        </main>
      </>)}

      {isHome && !infoPage && <CampaignFilm language={language} onSelectDepartment={(id)=>{browse({category:id});}}/>}
      {isHome && !infoPage && <TrustBadges language={language}/>}
      {isHome && !infoPage && <FAQSection language={language}/>}
      {isHome && !infoPage && <StoreLocation language={language} mapsLink={storefront.social.maps}/>}
      {/* Genuine, admin-approved customer reviews — hidden until enough are featured. */}
      {isHome && !infoPage && <HomeReviewsCarousel language={language}/>}

      {/* 6. Professional public storefront footer */}
      <StoreFooter
        language={language}
        onHome={() => { browse({},false);setSearchTerm('');setFilterType('all');window.scrollTo({top: 0, behavior: 'smooth'}); }}
        onBrowse={()=>{browse({},false);window.requestAnimationFrame(handleScrollToCatalog);}}
        onTrack={() => setIsTrackingOpen(true)}
        onCart={() => setIsCartOpen(true)}
        social={storefront.social}
        onLegal={(tab) => { setInfoPage(tab);window.history.pushState(null,'','/?page='+encodeURIComponent(tab));window.scrollTo({top:0,behavior:'smooth'}); }}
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
            key={selectedProduct.id}
            product={selectedProduct}
            initialVariantId={choice.variantId}
            initialColorId={choice.colorId}
            onVariantChange={setChoice}
            language={language}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={handleAddToCart}
            cartCount={totalCartItems}
            onOpenCart={() => setIsCartOpen(true)}
            isFavorite={wishlist.has(selectedProduct.id)}
            onToggleFavorite={() => wishlist.toggle(selectedProduct.id)}
            onInstantCheckout={handleInstantCheckout}
            onWhatsAppOrder={handleWhatsAppOrderSubmit}
            allProducts={products}
            onSelectProduct={openProduct}
            favorites={wishlist.ids}
            onToggleRelatedFavorite={wishlist.toggle}
            categories={categories}
            onNavigate={browse}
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

      {justAdded && !isCartOpen && !isAdminOpen && <AddedToast item={justAdded.item} stamp={justAdded.stamp} language={language} onClose={() => setJustAdded(null)} onView={() => { setJustAdded(null); setIsCartOpen(true); }}/>}

      {!isAdminOpen && <CookieConsent language={language}/>}

      {/* Persistent WhatsApp shortcut, kept separate from the return-to-top control. */}
      {!isAdminOpen && (
        <a
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={language === 'ar' ? 'تواصل معنا عبر واتساب' : language === 'en' ? 'Contact us on WhatsApp' : 'Contacter GLOBABOX sur WhatsApp'}
          title={language === 'ar' ? 'تواصل معنا عبر واتساب' : language === 'en' ? 'Contact us on WhatsApp' : 'Contacter GLOBABOX sur WhatsApp'}
          className="gb-dock fixed bottom-5 end-5 z-50 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-[#25D366] text-white shadow-[0_8px_26px_rgba(37,211,102,.38)] transition duration-200 hover:-translate-y-1 hover:bg-[#1ebe5d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#128C7E] sm:bottom-6 sm:end-6"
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
          onAddToCart={(...line) => { if (handleAddToCart(...line)) setIsCartOpen(true); }}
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
          className="fixed bottom-24 end-6 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#B89455] bg-white text-gb-gold-text shadow-[0_6px_20px_rgba(89,72,59,.16)] transition-colors hover:bg-gb-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#59483B] sm:bottom-24 sm:end-7">
          <ArrowUp size={21} strokeWidth={2.5}/>
        </button>
      )}

    </div>
  );
}
