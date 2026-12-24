import { STORE_DEPARTMENTS } from '../storefrontDepartments';
import { getStoreSubcategories } from '../storefrontSubcategories';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, ShoppingBag, ShoppingCart, Banknote, Heart, MessageSquare, Star, Compass, ChevronLeft, ChevronRight, Truck, ShieldCheck, Flame, Clock, Plus, Minus, Share2, Check } from 'lucide-react';
import { Product, Language } from '../types';
import { TRANSLATIONS } from '../translations';
import { triggerWhatsAppClick } from '../utils/analytics';
import { buildWhatsAppUrl } from '../data';
import ProductImage from './ProductImage';
import WhatsAppIcon from './WhatsAppIcon';
import Price, { formatMoney } from './Price';
import ProductVideoPlayer from './ProductVideoPlayer';
import { isVideoUrl, productVideosOf } from '../productVideos';
import ColorSwatches from './variants/ColorSwatches';
import OptionPicker from './variants/OptionPicker';
import SizeGuideModal from './variants/SizeGuideModal';
import { COLOR_ATTR, SIZE_ATTRS } from '../variants/types';
import { cardView, colorLabelOf, findVariant, initialSelection, mediaFor, productForVariant, selectValue, sizeLabelOf, valueOf, valueState, variantsOf } from '../variants/model';
import { whatsappLine } from '../variants/cart';

interface ProductDetailModalProps {
  product: Product | null;
  language: Language;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, selectedSize?: string, selectedColor?: string, variantId?: string) => boolean | void;
  onInstantCheckout: (product: Product, quantity: number, selectedSize?: string, selectedColor?: string, variantId?: string) => void;
  /** Option ouverte depuis une carte ou un lien partagé. */
  initialVariantId?: string;
  initialColorId?: string;
  onVariantChange?: (choice: { variantId?: string; colorId?: string }) => void;
  /** Aperçu dans l'administration : ni avis, ni commande, ni plein écran. */
  preview?: boolean;
  onWhatsAppOrder?: (params: any) => void;
  cartCount?: number;
  onOpenCart?: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  allProducts?: Product[];
  onSelectProduct?: (product: Product) => void;
}

export default function ProductDetailModal({
  product: baseProduct,
  language,
  onClose,
  onAddToCart,
  onInstantCheckout,
  onWhatsAppOrder,
  cartCount = 0,
  onOpenCart,
  isFavorite = false,
  onToggleFavorite,
  allProducts = [],
  onSelectProduct,
  initialVariantId,
  initialColorId,
  onVariantChange,
  preview = false,
}: ProductDetailModalProps) {
  if (!baseProduct) return null;

  // Produit à variantes : la fiche entière (photos, vidéos, prix, stock, SKU) est vue à travers le choix du client.
  const pv = variantsOf(baseProduct);
  const [selection, setSelection] = useState<Record<string, string | undefined>>(() => pv ? initialSelection(pv, { variantId: initialVariantId, colorId: initialColorId }) : {});
  const [missing, setMissing] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [shared, setShared] = useState(false);
  const variant = pv ? findVariant(pv, selection) : undefined;
  const colorId = selection[COLOR_ATTR];
  const card = pv && !variant ? cardView(baseProduct, colorId) : null;
  const media = useMemo(() => pv ? mediaFor(pv, colorId, variant) : null, [pv, colorId, variant?.id]);
  const product = useMemo<Product>(() => {
    if (!pv || !media) return baseProduct;
    const seen: Product = variant ? productForVariant(baseProduct, variant.id) : { ...baseProduct, price: card!.price, originalPrice: card!.originalPrice, inStock: card!.available, stockStatus: card!.available ? 'in_stock' : 'out_of_stock' };
    if (!media.colorScoped && !media.images.length) return { ...seen, sizes: undefined, colors: undefined };
    const images = media.images.map(i => i.url);
    return { ...seen, image: images[0] || '', images, additionalImages: images.slice(1), fallbackImage: undefined, fallbackImages: undefined, videos: media.videos as Product['videos'], sizes: undefined, colors: undefined };
  }, [baseProduct, pv, media, variant, card?.price, card?.available]); // eslint-disable-line react-hooks/exhaustive-deps
  const altOf = (url: string) => { const a = media?.images.find(i => i.url === url)?.alt || baseProduct.imageAlts?.[url]; return a?.[language] || a?.fr; };
  useEffect(() => { if (pv) onVariantChange?.({ variantId: variant?.id, colorId }); }, [variant?.id, colorId]); // eslint-disable-line react-hooks/exhaustive-deps

  const [activeTab, setActiveTab] = useState<'info' | 'specs' | 'guarantees'>('info');
  const [selectedImage, setSelectedImage] = useState<string>(product.image);
  const [quantity, setQuantity] = useState<number>(1);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [zoomOpen, setZoomOpen] = useState(false);
  const [mobileIndex, setMobileIndex] = useState(0);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const mobileScrollerRef = useRef<HTMLDivElement>(null);

  // Barre d'achat mobile : visible seulement quand les boutons d'achat de la fiche sont hors de l'écran.
  const actionsRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(addedTimer.current), []);
  const buyable = !preview && !(product.inStock === false || product.stockStatus === 'out_of_stock');
  useEffect(() => {
    const root = document.documentElement, el = actionsRef.current;
    if (!buyable || !el || typeof IntersectionObserver === 'undefined') { setShowBar(false); return; }
    const io = new IntersectionObserver(([entry]) => { setShowBar(!entry.isIntersecting); root.dataset.buy = entry.isIntersecting ? 'inline' : 'bar'; }, { rootMargin: '-56px 0px 0px 0px' });
    io.observe(el);
    return () => { io.disconnect(); delete root.dataset.buy; };
  }, [buyable, baseProduct.id]);

  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes && product.sizes.length > 0 ? product.sizes[0] : null);
      setSelectedColor(product.colors && product.colors.length > 0 ? product.colors[0] : null);
      setSelectedImage(product.image);
      setQuantity(1);
      setMobileIndex(0);
      setDescriptionOpen(false);
      setOpenSection(null);
      mobileScrollerRef.current?.scrollTo({ left: 0 });
    }
  }, [baseProduct]);
  // Changement de couleur : la galerie entière est remplacée et repart de la photo principale de cette couleur.
  useEffect(() => {
    if (!pv) return;
    setSelectedImage(product.image); setMobileIndex(0); setFailedImages({});
    mobileScrollerRef.current?.scrollTo({ left: 0 });
  }, [colorId, product.image]); // eslint-disable-line react-hooks/exhaustive-deps
  const maxQty = variant ? Math.max(1, variant.maxQty) : 20;
  useEffect(() => { if (pv && quantity > maxQty) setQuantity(maxQty); }, [maxQty]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (attr: string, id: string) => { if (pv) { setSelection(s => selectValue(pv, s, attr, id)); setMissing(null); } };
  /** Précharge uniquement la photo principale de la couleur survolée. */
  const preload = (id: string) => { const url = pv?.colors.find(c => c.id === id)?.images[0]?.url; if (url) { const img = new Image(); img.src = url; } };
  /** Vérifie que toutes les options sont choisies ; sinon indique laquelle manque. */
  const ready = () => {
    if (!pv) return true;
    const axis = pv.axes.find(a => !selection[a.attr]);
    if (axis) { setMissing(axis.attr); document.getElementById(`gb-axis-${axis.attr}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
    return !!variant?.available;
  };
  const chosenSize = () => variant ? sizeLabelOf((product as Product).variantOptions) : selectedSize || undefined;
  const chosenColor = () => variant ? colorLabelOf((product as Product).variantOptions) : selectedColor || undefined;
  const orderNow = () => {
    if (!ready() || preview) return;
    onInstantCheckout(baseProduct, quantity, chosenSize(), chosenColor(), variant?.id);
    onClose();
  };
  const addToCart = () => {
    if (!ready() || preview) return;
    if (onAddToCart(baseProduct, quantity, chosenSize(), chosenColor(), variant?.id) === false) return;
    setAdded(true); window.clearTimeout(addedTimer.current); addedTimer.current = window.setTimeout(() => setAdded(false), 2000);
  };
  const share = async () => {
    const url = new URL(window.location.origin + '/'); url.searchParams.set('product', baseProduct.id);
    if (variant) url.searchParams.set('variant', variant.id); else if (colorId) url.searchParams.set('color', colorId);
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) await navigator.share({ title: product.name[language] || product.name.fr, url: url.toString() });
      else { await navigator.clipboard.writeText(url.toString()); setShared(true); window.setTimeout(() => setShared(false), 2200); }
    } catch { /* partage annulé */ }
  };

  const isRtl = language === "ar";
  const t = (key: string) => {
    return TRANSLATIONS[key]?.[language] || key;
  };

  const isOutOfStock = product.inStock === false || product.stockStatus === 'out_of_stock';
  const isLimited = !isOutOfStock && product.stockStatus === 'limited';

  // Product videos (and legacy video links that were stored among the photos) come after the photos.
  const productVideos = productVideosOf(product);
  const videoByUrl = new Map(productVideos.map(v => [v.url, v]));
  const isVideoMedia = (url: string) => videoByUrl.has(url) || isVideoUrl(url);

  // Compile image list safely, including automatic image folder detection
  const rawImageGallery = media?.colorScoped || (product.images && product.images.length > 0)
    ? product.images
    : (product.additionalImages && product.additionalImages.length > 0)
      ? [product.image, ...product.additionalImages].filter(Boolean)
      : [
          product.image,
          `/products/${product.id}/1.png`,
          `/products/${product.id}/2.png`,
          `/products/${product.id}/3.png`
        ].filter(Boolean);
  const imageGallery = rawImageGallery.filter(url => !isVideoMedia(url));

  const getFallbackForImage = (imgUrl: string) => {
    if (!imgUrl) return undefined;
    if (imgUrl.startsWith('http://') || imgUrl.startsWith('https://')) {
      return undefined;
    }
    const idx = imageGallery.indexOf(imgUrl);
    if (idx !== -1 && product.fallbackImages && product.fallbackImages[idx]) {
      return product.fallbackImages[idx];
    }
    return product.fallbackImage;
  };

  const visibleGallery = [
    ...imageGallery.filter((img) => (img && img === product.image) || !failedImages[img]),
    ...productVideos.map(v => v.url).filter(url => !failedImages[url]),
  ];
  const currentImageIdx = visibleGallery.indexOf(selectedImage);

  const handlePrevImage = () => {
    if (visibleGallery.length <= 1) return;
    const newIdx = (currentImageIdx - 1 + visibleGallery.length) % visibleGallery.length;
    setSelectedImage(visibleGallery[newIdx]);
  };

  const handleNextImage = () => {
    if (visibleGallery.length <= 1) return;
    const newIdx = (currentImageIdx + 1) % visibleGallery.length;
    setSelectedImage(visibleGallery[newIdx]);
  };

  // WhatsApp order builder
  const handleWhatsAppDirectOrder = () => {
    if (preview || !ready()) return;
    const savedCity = localStorage.getItem('customer_city') || '';
    const subtotalVal = product.price * quantity;
    const shippingCostVal = subtotalVal >= 500 ? 0 : 35;
    const totalVal = subtotalVal + shippingCostVal;
    const isFree = subtotalVal >= 500;
    const deliveryStr = isFree ? 'Livraison gratuite' : `${shippingCostVal} DH`;

    const line = { product, quantity, selectedSize: chosenSize(), selectedColor: chosenColor(), variantId: variant?.id };

    const messageText = `Bonjour Globabox, je souhaite confirmer ma commande.

INFORMATIONS CLIENT:
Nom: WhatsApp Customer
Téléphone: 
Ville: ${savedCity}
Adresse: 

PRODUITS COMMANDÉS:

${whatsappLine(line, 0, language)}

LIVRAISON:
${deliveryStr}

RÉSUMÉ:
Sous-total: ${subtotalVal} DH
Livraison: ${deliveryStr}
Total à payer: ${totalVal} DH

PAIEMENT:
Paiement à la livraison

Merci de confirmer la disponibilité et la livraison.`;

    triggerWhatsAppClick(`Product Detail Modal Fast Order WA - Product: ${product.id}`);

    if (onWhatsAppOrder) {
      onWhatsAppOrder({
        items: [line],
        customMessage: messageText,
        source: 'product_detail_whatsapp'
      });
    } else {
      const url = buildWhatsAppUrl(messageText);
      window.open(url, '_blank', 'noreferrer');
    }
  };

  // UI translation helpers for the new items
  const localTxt = {
    deliveryTitleByLang: {
      fr: "Livraison : 35 DH sous 500 DH, gratuite dès 500 DH",
      ar: "التوصيل: 35 درهم لأقل من 500، ومجاني ابتداءً من 500 درهم",
      en: "Delivery: 35 DH below 500 DH, free from 500 DH"
    },
    deliveryDescByLang: {
      fr: "• 35 DH de livraison sous 500 DH d'achat ; gratuite dès 500 DH.\n• Délais et disponibilité à confirmer avant l'expédition.\n• Paiement à la livraison après confirmation.",
      ar: "• التوصيل 35 درهم للطلبات أقل من 500 درهم، ومجاني ابتداءً من 500 درهم.\n• يتم تأكيد الآجال والتوفر قبل الإرسال.\n• الدفع عند الاستلام بعد تأكيد الطلب.",
      en: "• Delivery costs 35 DH below 500 DH, and is free from 500 DH.\n• Timing and availability confirmed before dispatch.\n• Cash on delivery after order confirmation."
    },
    specificationsTitle: {
      fr: "Caractéristiques & Fiche Technique",
      ar: "المواصفات التقنية والخصائص",
      en: "Technical Specifications"
    }
  };

  const getLocalText = (obj: Record<string, string>) => {
    return obj[language] || obj['fr'];
  };

  const productName = product.name[language] || product.name.fr;
  const L = (fr: string, ar: string, en: string) => (language === 'ar' ? ar : language === 'en' ? en : fr);
  const categoryLabel = STORE_DEPARTMENTS.find(d => d.id === product.category)?.name[language] || product.category.replace(/[_-]+/g, ' ');
  const descriptionText = product.description?.[language] || product.description?.fr || '';
  const longDescription = descriptionText.length > 320;
  const features = product.features?.[language] || [];

  /** Keep the mobile gallery's counter in step with the photo being swiped. */
  const handleMobileScroll = () => {
    const el = mobileScrollerRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
    if (idx !== mobileIndex) setMobileIndex(Math.min(idx, Math.max(visibleGallery.length - 1, 0)));
  };
  const goToMobileSlide = (idx: number) => {
    const el = mobileScrollerRef.current;
    if (!el) return;
    el.scrollTo({ left: (isRtl ? -1 : 1) * idx * el.clientWidth, behavior: 'smooth' });
  };
  const openZoom = (src: string) => { setSelectedImage(src); setZoomOpen(true); };

  /** One square 800×800 frame per photo or video. */
  const renderMedia = (src: string, idx: number, eager: boolean) => (
    videoByUrl.has(src) ? (
      <ProductVideoPlayer video={videoByUrl.get(src)!} language={language} label={productName} eager={eager} />
    ) : (
      <ProductImage
        src={src}
        fallbackSrc={getFallbackForImage(src)}
        alt={altOf(src) || [productName, colorId && pv ? valueOf(pv, COLOR_ATTR, colorId)?.label[language] : '', idx + 1].filter(Boolean).join(' — ')}
        loading={eager ? 'eager' : 'lazy'}
        language={language}
        className="h-full w-full cursor-zoom-in select-none object-contain"
        containerClassName="h-full w-full bg-white"
        onClick={() => openZoom(src)}
        onError={() => setFailedImages((prev) => ({ ...prev, [src]: true }))}
      />
    )
  );

  const guide = pv?.sizeGuide || baseProduct.sizeGuide;
  const noPhoto = (
    <div role="status" className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#F7F3ED] px-6 text-center text-[#59483B]">
      <img src="/brand/globabox-mark.svg" alt="" aria-hidden="true" className="h-12 w-12 opacity-80" />
      <span className="text-[13px] font-medium">{pv && colorId ? L('Photos de cette couleur bientôt disponibles', 'صور هذا اللون ستتوفر قريباً', 'Photos of this colour coming soon') : L('Image bientôt disponible', 'الصورة ستتوفر قريباً', 'Image available soon')}</span>
    </div>
  );
  // Caractéristiques et dimensions confirmées (celles de la variante priment sur celles du produit).
  const dims = { ...(baseProduct.shippingInfo || {}), ...(variant?.dims || {}) } as Record<string, any>;
  const unit = (k: string, u: string) => typeof dims[k] === 'number' && dims[k] > 0 ? `${dims[k]} ${u}` : '';
  const details: Array<[string, string]> = ([
    ...(baseProduct.specs || []).map(s => [s.name[language] || s.name.fr, s.value[language] || s.value.fr]),
    [L('Longueur', 'الطول', 'Length'), unit('lengthCm', 'cm')], [L('Largeur', 'العرض', 'Width'), unit('widthCm', 'cm')], [L('Hauteur', 'الارتفاع', 'Height'), unit('heightCm', 'cm')], [L('Profondeur', 'العمق', 'Depth'), unit('depthCm', 'cm')],
    [L('Bandoulière', 'حزام الكتف', 'Shoulder strap'), unit('strapCm', 'cm')], [L('Poids', 'الوزن', 'Weight'), unit('weightG', 'g')], [L('Référence', 'المرجع', 'Reference'), variant?.sku || ''],
  ] as Array<[string, string]>).filter(([, v]) => v);

  const Accordion = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => {
    const open = openSection === id;
    return (
      <div className="border-b border-[#e9e1d6]">
        <button
          type="button"
          onClick={() => setOpenSection(open ? null : id)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-4 py-4 text-start text-[12px] font-semibold uppercase tracking-[.16em] text-[#59483B] hover:text-[#B89455]"
        >
          <span>{title}</span>
          {open ? <Minus size={15} strokeWidth={1.6} /> : <Plus size={15} strokeWidth={1.6} />}
        </button>
        {open && <div className="pb-5 text-[13px] leading-6 text-[#6b5a4c]">{children}</div>}
      </div>
    );
  };

  return (
    <div
      style={{ direction: isRtl ? 'rtl' : 'ltr' }}
      className={preview ? 'relative bg-white' : 'fixed inset-0 z-50 overflow-y-auto bg-white'}
      role={preview ? 'region' : 'dialog'}
      aria-modal={preview ? undefined : true}
      aria-label={productName}
    >
      <div className="relative mx-auto flex min-h-screen w-full max-w-[1440px] flex-col bg-white">
        {/* Minimal header */}
        <div className="sticky top-0 z-30 grid h-14 shrink-0 grid-cols-[48px_1fr_48px] items-center border-b border-[#efe8de] bg-white/95 px-2 backdrop-blur sm:px-4">
          <button
            type="button"
            onClick={onClose}
            aria-label={L('Fermer', 'إغلاق', 'Close')}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#59483B] transition hover:bg-[#F7F3ED]"
          >
            {isRtl ? <ChevronRight size={22} strokeWidth={1.6} /> : <ChevronLeft size={22} strokeWidth={1.6} />}
          </button>
          <span className="truncate text-center text-[13px] font-semibold tracking-[.32em] text-[#59483B]">GLOBABOX</span>
          {onOpenCart && !preview && (
            <button type="button" onClick={onOpenCart} aria-label={`${L('Panier', 'السلة', 'Cart')} (${cartCount})`} className="relative flex h-11 w-11 items-center justify-center justify-self-end rounded-full transition hover:bg-[#F7F3ED]">
              <ShoppingCart size={23} strokeWidth={1.8} className="text-gb-gold-icon" />
              <span key={cartCount} className="gb-pop absolute end-0 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gb-green px-1 text-[10px] font-bold text-white">{cartCount}</span>
            </button>
          )}
        </div>

        {product.isDemo && <div className="mx-4 mt-3 border border-[#B89455] bg-[#f7f2e9] px-4 py-3 text-sm font-semibold text-[#6f5838] sm:mx-6 lg:mx-8">{L('Produit de démonstration uniquement. Prix, tailles et disponibilité indicatifs ; commande désactivée sur cette prévisualisation.', 'هذا منتج تجريبي للمعاينة فقط. الثمن والمقاسات والتوفر افتراضية، والطلب معطل في نسخة التجربة.', 'Preview sample only. Price, sizes and availability are illustrative; checkout is disabled in this preview.')}</div>}

        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12 lg:px-8 lg:pt-8 xl:gap-16">

          {/* ===== Gallery ===== */}
          <div className="min-w-0">
            {/* Phones & tablets: swipeable full-width square frames (800×800) */}
            <div className="relative lg:hidden">
              <div
                ref={mobileScrollerRef}
                key={`m-${colorId || ''}`}
                onScroll={handleMobileScroll}
                className="gb-fade no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-white"
              >
                {!visibleGallery.length && <div className="aspect-square w-full shrink-0">{noPhoto}</div>}
                {visibleGallery.map((src, idx) => (
                  <div key={`${src}-${idx}`} className="relative aspect-square w-full shrink-0 snap-center overflow-hidden bg-white">
                    {renderMedia(src, idx, idx === 0)}
                  </div>
                ))}
              </div>
              {visibleGallery.length > 1 && (
                <>
                  <div dir="ltr" className="pointer-events-none absolute bottom-3 end-3 bg-white/85 px-2.5 py-1 text-[11px] font-medium tracking-wider text-[#59483B]">
                    {mobileIndex + 1} / {visibleGallery.length}
                  </div>
                  <div className="flex justify-center gap-1.5 pb-1 pt-3">
                    {visibleGallery.map((src, idx) => (
                      <button
                        key={`dot-${src}-${idx}`}
                        type="button"
                        onClick={() => goToMobileSlide(idx)}
                        aria-label={`${videoByUrl.has(src) ? L('Vidéo', 'فيديو', 'Video') : L('Photo', 'صورة', 'Photo')} ${idx + 1}`}
                        aria-current={mobileIndex === idx}
                        className={'h-[3px] transition-all ' + (mobileIndex === idx ? 'w-6 bg-[#866632]' : 'w-3 bg-[#d9cdbb]')}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Desktop: editorial grid of square frames (800×800) */}
            <div key={`d-${colorId || ''}`} className={'gb-fade hidden gap-1 lg:grid ' + (visibleGallery.length > 1 ? 'grid-cols-2' : 'mx-auto max-w-[800px] grid-cols-1')}>
              {!visibleGallery.length && <div className="aspect-square">{noPhoto}</div>}
              {visibleGallery.map((src, idx) => (
                <div
                  key={`${src}-${idx}`}
                  className="relative aspect-square overflow-hidden bg-white"
                >
                  {renderMedia(src, idx, idx < 2)}
                </div>
              ))}
            </div>
          </div>

          {/* ===== Product information ===== */}
          <div className="min-w-0 px-5 pb-10 pt-6 sm:px-8 lg:px-0 lg:pt-0">
            <div className="lg:sticky lg:top-[88px] lg:max-w-[460px]">
              <p className="text-[10px] font-semibold uppercase tracking-[.28em] text-[#7f6334]">
                {categoryLabel}{product.subcategory ? ` · ${getStoreSubcategories(product.category).find(x => x.id === product.subcategory)?.name[language] || product.subcategory.replace(/[_-]+/g, ' ')}` : ''}
              </p>
              <div className="mt-3 flex items-start justify-between gap-3">
                <h1 className="text-[19px] font-medium uppercase leading-snug tracking-[.06em] text-[#59483B] sm:text-[22px]">
                  {productName}
                </h1>
                {onToggleFavorite && !preview && (
                  <button type="button" onClick={onToggleFavorite} aria-pressed={isFavorite} aria-label={isFavorite ? L('Retirer des favoris', 'إزالة من المفضلة', 'Remove from wishlist') : L('Ajouter aux favoris', 'إضافة إلى المفضلة', 'Add to wishlist')}
                    className="-mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#f1dbe0] text-gb-rose transition hover:bg-[#fdf3f5]">
                    <Heart key={String(isFavorite)} size={19} strokeWidth={1.8} fill={isFavorite ? 'currentColor' : 'none'} className={isFavorite ? 'gb-pop' : ''} />
                  </button>
                )}
              </div>

              <div className="mt-4" aria-live="polite">
                <Price price={product.price} original={product.originalPrice} from={card?.from} language={language} size="lg" showDiscount />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] uppercase tracking-[.14em]">
                <span className="inline-flex items-center gap-2 text-[#6b5a4c]">
                  <span className={'h-1.5 w-1.5 rounded-full ' + (isOutOfStock ? 'bg-[#b94735]' : isLimited ? 'bg-amber-500' : 'bg-[#4f8a5b]')} />
                  {isOutOfStock ? t('stock_out_of_stock') : isLimited ? t('stock_limited') : t('stock_in_stock')}
                </span>
                {product.bestSeller && <span className="text-[#7f6334]">{t('filterBestSellers')}</span>}
                {variant?.promoUntil && <span className="normal-case tracking-normal text-[#b94735]">{L('Promotion jusqu’au ', 'العرض حتى ', 'Offer until ')}{new Date(variant.promoUntil).toLocaleDateString(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR')}</span>}
                {pv && <button type="button" onClick={() => void share()} className="inline-flex items-center gap-1 text-[#7f6334] underline-offset-4 hover:underline">
                  {shared ? <Check size={12} /> : <Share2 size={12} />}{shared ? L('Lien copié', 'تم نسخ الرابط', 'Link copied') : L('Partager', 'مشاركة', 'Share')}
                </button>}
                <button
                  type="button"
                  onClick={() => document.getElementById('product-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  className="inline-flex items-center gap-1 text-[#7f6334] underline-offset-4 hover:underline"
                >
                  <Star size={12} className="fill-current" />
                  {L('Avis clients', 'آراء الزبناء', 'Reviews')}
                </button>
              </div>

              {/* Description, shown straight away */}
              {descriptionText && (
                <div className="mt-6">
                  <p className={'whitespace-pre-line text-[13.5px] leading-6 text-[#59483B] ' + (longDescription && !descriptionOpen ? 'line-clamp-6' : '')}>
                    {descriptionText}
                  </p>
                  {longDescription && (
                    <button
                      type="button"
                      onClick={() => setDescriptionOpen(v => !v)}
                      className="mt-2 text-[11px] font-semibold uppercase tracking-[.18em] text-[#7f6334] underline underline-offset-4 hover:text-[#59483B]"
                    >
                      {descriptionOpen ? L('Voir moins', 'عرض أقل', 'Show less') : L('Lire la suite', 'اقرأ المزيد', 'Read more')}
                    </button>
                  )}
                </div>
              )}

              {/* Options : couleur, taille, attributs — mises à jour sans rechargement */}
              {pv && (
                <div className="mt-7 space-y-6 border-t border-[#e9e1d6] pt-6">
                  {pv.axes.map(axis => axis.attr === COLOR_ATTR ? (
                    <ColorSwatches key={axis.attr} values={axis.values} value={selection[axis.attr]} onSelect={id => choose(axis.attr, id)} state={id => valueState(pv, selection, axis.attr, id)}
                      label={axis.name[language] || axis.name.fr} language={language} onPreload={preload} />
                  ) : (
                    <OptionPicker key={axis.attr} axis={axis} value={selection[axis.attr]} onSelect={id => choose(axis.attr, id)} state={id => valueState(pv, selection, axis.attr, id)}
                      language={language} missing={missing === axis.attr} onGuide={guide && SIZE_ATTRS.includes(axis.attr) ? () => setGuideOpen(true) : undefined} />
                  ))}
                </div>
              )}
              {!pv && !isOutOfStock && (product.colors?.length || product.sizes?.length) ? (
                <div className="mt-7 space-y-6 border-t border-[#e9e1d6] pt-6">
                  {product.colors && product.colors.length > 0 && (
                    <div>
                      <p className="mb-3 text-[11px] uppercase tracking-[.18em] text-[#6b5a4c]">
                        {L('Couleur', 'اللون', 'Colour')} : <span className="font-semibold text-[#59483B]">{selectedColor}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {product.colors.map((color) => {
                          const isHex = color.startsWith('#');
                          const active = selectedColor === color;
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => setSelectedColor(color)}
                              aria-pressed={active}
                              title={color}
                              className={'inline-flex min-h-10 items-center gap-2 border px-3 text-[12px] transition ' + (active ? 'border-[#59483B] text-[#59483B]' : 'border-[#e2d9cc] text-[#6b5a4c] hover:border-[#B89455]')}
                            >
                              {isHex && <span className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: color }} />}
                              {!isHex && color}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {product.sizes && product.sizes.length > 0 && (
                    <div>
                      <p className="mb-3 text-[11px] uppercase tracking-[.18em] text-[#6b5a4c]">
                        {L('Taille', 'المقاس', 'Size')} : <span className="font-semibold text-[#59483B]">{selectedSize}</span>
                      </p>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                        {product.sizes.map((size) => {
                          const active = selectedSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              onClick={() => setSelectedSize(size)}
                              aria-pressed={active}
                              className={'min-h-11 border px-2 text-[12px] transition ' + (active ? 'border-[#59483B] bg-[#866632] font-semibold text-white' : 'border-[#e2d9cc] bg-white text-[#59483B] hover:border-[#59483B]')}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Actions */}
              <div ref={actionsRef} className="mt-7 space-y-3">
                {isOutOfStock ? (
                  <div className="flex flex-col items-center gap-1.5 border border-[#e2d9cc] bg-[#F7F3ED] px-4 py-5 text-center">
                    <Clock className="h-5 w-5 text-[#7f6334]" />
                    <span className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#59483B]">{t('stock_soon_available')}</span>
                    <p className="text-[12px] leading-relaxed text-[#6b5a4c]">
                      {pv ? L('Cette option est épuisée. Choisissez une autre couleur ou une autre taille.', 'هذا الاختيار نفد من المخزون. اختر لوناً أو مقاساً آخر.', 'This option is sold out. Please choose another colour or size.') : L('Cet article est temporairement en rupture de stock. Revenez bientôt.', 'هذا المنتج غير متوفر حالياً في المخزن، وسيتم توفيره قريباً.', 'This item is temporarily out of stock. Please check back soon.')}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between border-y border-[#e9e1d6] py-2">
                      <span className="text-[11px] uppercase tracking-[.18em] text-[#6b5a4c]">{t('qtyLabel')}</span>
                      <div className="flex items-center">
                        <button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} className="flex h-10 w-10 items-center justify-center text-[#59483B] hover:bg-[#F7F3ED]" aria-label={L('Diminuer la quantité', 'إنقاص الكمية', 'Decrease quantity')}>
                          <Minus size={14} strokeWidth={1.8} />
                        </button>
                        <span className="w-8 text-center text-[14px] font-semibold text-[#59483B]">{quantity}</span>
                        <button type="button" onClick={() => setQuantity(Math.min(pv ? maxQty : 99, quantity + 1))} disabled={!!pv && quantity >= maxQty} className="flex h-10 w-10 items-center justify-center text-[#59483B] hover:bg-[#F7F3ED] disabled:opacity-30" aria-label={L('Augmenter la quantité', 'زيادة الكمية', 'Increase quantity')}>
                          <Plus size={14} strokeWidth={1.8} />
                        </button>
                      </div>
                    </div>

                    <button type="button" onClick={orderNow} className="gb-btn-order min-h-[54px] w-full rounded-xl px-4 text-[15px] font-bold">
                      {t('btnOrderNow')} · <bdi>{formatMoney(product.price * quantity, language)}</bdi>
                    </button>
                    <button type="button" onClick={addToCart} className={'gb-btn-cart min-h-[50px] w-full rounded-xl px-3 text-[14px] font-bold ' + (added ? 'is-done' : '')}>
                      {added ? <Check key="ok" size={18} className="gb-pop" /> : <ShoppingBag size={18} strokeWidth={1.8} />}
                      {added ? L('Ajouté au panier', 'تمت الإضافة إلى السلة', 'Added to your cart') : L('Ajouter au panier', 'أضف إلى السلة', 'Add to cart')}
                    </button>
                    <button type="button" onClick={handleWhatsAppDirectOrder} className="gb-btn-wa min-h-12 w-full rounded-xl px-3 text-[13px] font-bold">
                      <WhatsAppIcon className="h-5 w-5 shrink-0" />{L('Commander sur WhatsApp', 'اطلب عبر واتساب', 'Order on WhatsApp')}
                    </button>
                  </>
                )}

                <ul className="space-y-2.5 pt-2 text-[12.5px] leading-5 text-[#59483B]">
                  <li className="flex items-center gap-3"><span className="gb-chip gb-chip-delivery h-9 w-9"><Truck size={18} strokeWidth={1.8} /></span>{getLocalText(localTxt.deliveryTitleByLang)}</li>
                  <li className="flex items-center gap-3"><span className="gb-chip gb-chip-cod h-9 w-9"><Banknote size={18} strokeWidth={1.8} /></span>{L('Paiement en espèces à la livraison', 'الدفع نقداً عند الاستلام', 'Cash on delivery')}</li>
                </ul>
              </div>

              {/* Details on demand, like the big fashion houses */}
              <div className="mt-8 border-t border-[#e9e1d6]">
                {details.length > 0 && (
                  <Accordion id="details" title={L('Caractéristiques', 'المميزات', 'Details')}>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
                      {details.map(([k, v]) => <React.Fragment key={k}><dt className="text-[#7f6334]">{k}</dt><dd className="text-[#59483B]">{v}</dd></React.Fragment>)}
                    </dl>
                  </Accordion>
                )}
                {features.length > 0 && (
                  <Accordion id="specs" title={getLocalText(localTxt.specificationsTitle)}>
                    <ul className="space-y-1.5">
                      {features.map((feat, i) => (
                        <li key={i} className="flex gap-2"><span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-[#B89455]" />{feat}</li>
                      ))}
                    </ul>
                  </Accordion>
                )}
                <Accordion id="delivery" title={L('Livraison, paiement et retours', 'التوصيل والدفع والإرجاع', 'Delivery, payment & returns')}>
                  <p className="whitespace-pre-line">{getLocalText(localTxt.deliveryDescByLang)}</p>
                  <p className="mt-3">{t('safetyNoticeDelivery')}</p>
                </Accordion>
                <Accordion id="guarantees" title={t('productSafetyTab')}>
                  <ul className="space-y-2">
                    <li className="flex gap-2"><Banknote size={15} className="mt-1 shrink-0 text-gb-green" /><span><strong className="font-semibold text-[#59483B]">{t('trust_cod_title')}</strong> — {t('trust_cod_desc')}</span></li>
                    <li className="flex gap-2"><Compass size={15} className="mt-1 shrink-0 text-gb-blue" /><span><strong className="font-semibold text-[#59483B]">{t('trust_morocco_delivery_title')}</strong> — {t('trust_morocco_delivery_desc')}</span></li>
                    <li className="flex gap-2"><Truck size={15} className="mt-1 shrink-0 text-gb-blue" /><span><strong className="font-semibold text-[#59483B]">{t('trust_free_delivery_title')}</strong> — {t('trust_free_delivery_desc')}</span></li>
                    <li className="flex gap-2"><MessageSquare size={15} className="mt-1 shrink-0 text-gb-violet" /><span><strong className="font-semibold text-[#59483B]">{t('trust_whatsapp_title')}</strong> — {t('trust_whatsapp_desc')}</span></li>
                  </ul>
                </Accordion>
              </div>

              {/* Live customer reviews: ratings are stored per product in D1. */}
              {!preview && <ProductReviews productId={baseProduct.id} product={baseProduct} language={language} />}
            </div>
          </div>
        </div>
        {(() => {
          const candidates = (preview ? [] : allProducts).filter(candidate => {
            if (candidate.id === product.id || candidate.isActive === false || candidate.inStock === false || candidate.stockStatus === 'out_of_stock') return false;
            const sameCategory = candidate.category === product.category;
            const sameSubcategory = !!product.subcategory && candidate.subcategory === product.subcategory;
            const productTags = new Set((product.tags || []).map(tag => tag.toLowerCase()));
            const sharedTag = (candidate.tags || []).some(tag => productTags.has(tag.toLowerCase()));
            return sameCategory || sameSubcategory || sharedTag;
          }).sort((a, b) => {
            const score = (candidate: Product) => (candidate.subcategory && candidate.subcategory === product.subcategory ? 5 : 0) + (candidate.category === product.category ? 3 : 0) + (candidate.tags || []).filter(tag => (product.tags || []).some(current => current.toLowerCase() === tag.toLowerCase())).length;
            return score(b) - score(a);
          }).slice(0, 6);
          if (!candidates.length) return null;
          return (
            <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14" aria-label={language === 'ar' ? 'منتجات مشابهة' : language === 'en' ? 'You may also like' : 'Produits similaires'}>
              <div className="mb-5 flex items-end justify-between gap-3 border-t border-[#ebe2d5] pt-7">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#7f6334]">{language === 'ar' ? 'اختيارات مناسبة لك' : language === 'en' ? 'Picked for you' : 'Sélection pour vous'}</p>
                  <h3 className="mt-1 text-[18px] font-medium uppercase tracking-[.08em] text-[#59483B] sm:text-[20px]">{language === 'ar' ? 'منتجات قد تعجبك' : language === 'en' ? 'You may also like' : 'Vous aimerez aussi'}</h3>
                </div>
                <span className="text-xs font-semibold text-[#7d6c5e]">{candidates.length}</span>
              </div>
              <div className="no-scrollbar flex w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-4 sm:gap-4">
                {candidates.map(relatedProduct => (
                  <button key={relatedProduct.id} type="button" onClick={() => onSelectProduct?.(relatedProduct)} className="group w-[47%] min-w-[47%] snap-start overflow-hidden border border-[#efe8de] bg-white text-start transition hover:-translate-y-0.5 hover:border-[#B89455]/50 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455] sm:w-[31%] sm:min-w-[31%] lg:w-[16%] lg:min-w-[16%]">
                    <div className="aspect-square overflow-hidden bg-[#FBF8F3]">
                      <ProductImage src={relatedProduct.image} fallbackSrc={relatedProduct.fallbackImage} alt={relatedProduct.name[language] || relatedProduct.name.fr} loading="lazy" language={language} className="h-full w-full object-contain bg-white transition duration-300 group-hover:scale-[1.03]" containerClassName="h-full w-full" />
                    </div>
                    <div className="p-2.5 sm:p-3">
                      <p className="line-clamp-2 min-h-[2.5rem] text-[11px] font-bold leading-snug text-[#59483B]">{relatedProduct.name[language] || relatedProduct.name.fr}</p>
                      <Price price={relatedProduct.price} original={relatedProduct.originalPrice} language={language} size="sm" className="mt-2" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          );
        })()}
      </div>
      {showBar && buyable && (
        <div className="gb-buybar fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-[#ebe2d5] bg-white px-3 pt-3 shadow-[0_-8px_24px_rgba(89,72,59,.10)] lg:hidden">
          <div className="min-w-0 shrink leading-tight">
            <Price price={product.price} from={card?.from} language={language} size="sm" className="text-base" />
            <p className="max-w-[92px] truncate text-[11px] text-[#6b5a4c]">{[chosenColor(), chosenSize()].filter(Boolean).join(' · ') || productName}</p>
          </div>
          <button type="button" onClick={addToCart} aria-label={L('Ajouter au panier', 'أضف إلى السلة', 'Add to cart')} className={'gb-btn-cart h-[50px] w-[50px] shrink-0 rounded-xl ' + (added ? 'is-done' : '')}>
            {added ? <Check size={20} className="gb-pop" /> : <ShoppingBag size={20} strokeWidth={1.8} />}
          </button>
          <button type="button" onClick={orderNow} className="gb-btn-order min-h-[50px] min-w-0 flex-1 rounded-xl px-3 text-[14px] font-bold">{t('btnOrderNow')}</button>
        </div>
      )}
      {guideOpen && guide && <SizeGuideModal guide={guide} language={language} onClose={() => setGuideOpen(false)} />}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-white p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={L('Zoom sur le produit', 'تكبير صورة المنتج', 'Product image zoom')}
          onClick={() => setZoomOpen(false)}
        >
          <button type="button" onClick={() => setZoomOpen(false)} className="absolute end-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED]" aria-label={L('Fermer', 'إغلاق', 'Close')}><X size={24} strokeWidth={1.6}/></button>
          {visibleGallery.length > 1 && (
            <>
              <button type="button" onClick={(event) => { event.stopPropagation(); handlePrevImage(); }} className="absolute start-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dccd] bg-white text-[#59483B] hover:border-[#B89455]" aria-label={L('Photo précédente', 'الصورة السابقة', 'Previous image')}>{isRtl ? <ChevronRight size={22}/> : <ChevronLeft size={22}/>}</button>
              <button type="button" onClick={(event) => { event.stopPropagation(); handleNextImage(); }} className="absolute end-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6dccd] bg-white text-[#59483B] hover:border-[#B89455]" aria-label={L('Photo suivante', 'الصورة التالية', 'Next image')}>{isRtl ? <ChevronLeft size={22}/> : <ChevronRight size={22}/>}</button>
            </>
          )}
          {videoByUrl.has(selectedImage)
            ? <video src={selectedImage} poster={videoByUrl.get(selectedImage)?.poster} onClick={(event) => event.stopPropagation()} className="max-h-[92vh] max-w-[92vw] object-contain" playsInline controls />
            : <img src={selectedImage} alt={productName} onClick={(event) => event.stopPropagation()} className="max-h-[92vh] max-w-[92vw] select-none object-contain" />}
          {visibleGallery.length > 1 && <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[11px] tracking-[.2em] text-[#59483B]">{currentImageIdx + 1} / {visibleGallery.length}</p>}
        </div>
      )}
    </div>
  );
}

/** Hors du composant parent : sinon les avis seraient rechargés à chaque clic sur une couleur. */
function ProductReviews({ productId, product, language }: { productId: string; product: Product; language: Language }) {
  const [reviews, setReviews] = useState<Array<{id:string; name:string; rating:number; comment:string; createdAt:string; verified:boolean}>>([]);
  const [rating, setRating] = useState(5);
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [orderReference, setOrderReference] = useState('');
  const [phone, setPhone] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadReviews = () => {
    fetch(`/api/products/${encodeURIComponent(productId)}/reviews`)
      .then(r => r.ok ? r.json() : Promise.reject(new Error('reviews load failed')))
      .then((data: any) => { if (Array.isArray(data?.reviews)) setReviews(data.reviews); })
      .catch(() => setReviews([]));
  };

  useEffect(() => { loadReviews(); }, [productId]);

  const submitReview = async () => {
    if (!comment.trim()) {
      setMessage(language === 'ar' ? 'كتب تعليقك أولاً.' : language === 'en' ? 'Please write a comment first.' : 'Écrivez votre commentaire.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(productId)}/reviews`, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({rating,name:name.trim(),comment:comment.trim(),orderReference:orderReference.trim(),phone:phone.trim()})
      });
      const data: any = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'Review submission failed');
      setMessage(data?.verified
        ? (language === 'ar' ? 'شكراً! الرأي ديالك (شراء مؤكد) غادي يتنشر من بعد المراجعة.' : language === 'en' ? 'Thank you! Your verified review will be published after it is checked.' : 'Merci ! Votre avis (achat vérifié) sera publié après vérification.')
        : (language === 'ar' ? 'شكراً! الرأي ديالك غادي يتنشر من بعد المراجعة.' : language === 'en' ? 'Thank you! Your review will be published after it is checked.' : 'Merci ! Votre avis sera publié après vérification.'));
      setComment('');
      setOrderReference('');
      setPhone('');
      setShowForm(false);
      loadReviews();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Review submission failed');
    } finally {
      setSaving(false);
    }
  };

  // Never fall back to seeded catalogue ratings: only persisted customer reviews count.
  const avg = reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : 0;
  const count = reviews.length;

  return (
    <section id="product-reviews" className="mt-8 border-t border-[#e9e1d6] bg-white pt-6" aria-label={language === 'ar' ? 'آراء العملاء' : language === 'en' ? 'Customer reviews' : 'Avis clients'}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#6b5a4c]">
            {language === 'ar' ? 'آراء العملاء' : language === 'en' ? 'Customer reviews' : 'Avis clients'}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-lg font-black text-[#59483B]">{count ? avg.toFixed(1) : '—'}</span>
            <div role="img" className="flex items-center gap-0.5" aria-label={count ? `Rating ${avg.toFixed(1)} out of 5` : (language === 'ar' ? 'لا توجد تقييمات بعد' : language === 'en' ? 'No reviews yet' : 'Aucun avis pour le moment')}>
              {[1,2,3,4,5].map(star => (
                <Star key={star} size={14} className={star <= Math.round(avg) ? 'fill-[#B89455] text-[#B89455]' : 'text-slate-300'} />
              ))}
            </div>
            <span className="text-[11px] font-semibold text-[#6b5a4c]">({count})</span>
          </div>
        </div>
        <button type="button" onClick={() => setShowForm(v => !v)} className="rounded-full bg-[#f5f5f4] px-3 py-1.5 text-[10px] font-bold text-[#59483B] hover:bg-[#e8dfd1]">
          {language === 'ar' ? 'قيّم المنتج' : language === 'en' ? 'Rate this product' : 'Évaluer le produit'}
        </button>
      </div>

      {showForm && (
        <div className="mt-3 rounded-xl border border-[#ebe2d5] bg-[#FBF8F3] p-3 space-y-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b5a4c] mb-1">{language === 'ar' ? 'النجوم' : language === 'en' ? 'Stars' : 'Étoiles'}</p>
            <div className="flex items-center gap-1">
              {[1,2,3,4,5].map(star => (
                <button key={star} type="button" onClick={() => setRating(star)} aria-label={`${star} out of 5`} className="p-1">
                  <Star size={21} className={star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
                </button>
              ))}
            </div>
          </div>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder={language === 'ar' ? 'الاسم (اختياري)' : language === 'en' ? 'Name (optional)' : 'Nom (optionnel)'} className="w-full rounded-lg border border-[#ebe2d5] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#B89455]/20" />
          <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} rows={3} placeholder={language === 'ar' ? 'اكتب رأيك في المنتوج...' : language === 'en' ? 'Write your review...' : 'Écrivez votre avis...'} className="w-full rounded-lg border border-[#ebe2d5] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#B89455]/20" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input value={orderReference} onChange={e => setOrderReference(e.target.value)} maxLength={50} placeholder={language === 'ar' ? 'مرجع الطلب للتأكيد (اختياري)' : language === 'en' ? 'Order reference for verification (optional)' : 'Référence de commande (optionnel)'} className="w-full rounded-lg border border-[#ebe2d5] bg-white px-3 py-2 text-xs outline-none" />
            <input value={phone} onChange={e => setPhone(e.target.value)} maxLength={20} inputMode="tel" placeholder={language === 'ar' ? 'الهاتف للتأكيد (اختياري)' : language === 'en' ? 'Phone for verification (optional)' : 'Téléphone pour vérification (optionnel)'} className="w-full rounded-lg border border-[#ebe2d5] bg-white px-3 py-2 text-xs outline-none" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#6b5a4c]">{language === 'ar' ? 'شارة «شراء مؤكد» كتعطى ملي الطلبية موصولة.' : language === 'en' ? '“Verified purchase” requires a delivered order.' : '« Achat vérifié » : commande livrée requise.'}</span>
            <button type="button" disabled={saving} onClick={submitReview} className="rounded-lg bg-[#866632] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60">
              {saving ? (language === 'ar' ? 'جاري الإرسال...' : language === 'en' ? 'Sending...' : 'Envoi...') : (language === 'ar' ? 'إرسال التقييم' : language === 'en' ? 'Submit review' : 'Envoyer l’avis')}
            </button>
          </div>
        </div>
      )}

      {message && <p role="status" className="mt-3 rounded-lg bg-[#F7F3ED] px-3 py-2 text-xs text-[#59483B]">{message}</p>}
      <div className="mt-3 space-y-2">
        {reviews.length ? reviews.slice(0, 5).map(review => (
          <div key={review.id} className="rounded-xl border border-[#ebe2d5] bg-[#FBF8F3] px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#59483B]">{review.name || (language === 'ar' ? 'زبون' : 'Customer')}</span>
                {review.verified && <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[9px] font-bold text-[#59483B]">{language === 'ar' ? 'مشتري مؤكد' : language === 'en' ? 'Verified purchase' : 'Achat vérifié'}</span>}
              </div>
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map(star => <Star key={star} size={12} className={star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}
              </div>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6b5a4c]">{review.comment}</p>
          </div>
        )) : (
          <div className="rounded-xl border border-dashed border-[#ebe2d5] bg-[#FBF8F3] px-3 py-3 text-xs leading-relaxed text-[#6b5a4c]">
            {language === 'ar' ? 'لا توجد تقييمات بعد. كن أول من يقيّم هذا المنتج.' : language === 'en' ? 'No reviews yet. Be the first to review this product.' : 'Aucun avis pour le moment. Soyez le premier à évaluer ce produit.'}
          </div>
        )}
      </div>
    </section>
  );
}
