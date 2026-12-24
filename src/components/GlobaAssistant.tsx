import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Minus, RotateCcw, Send, ShoppingBag, Eye, Zap, ChevronDown, Mic, Square, Volume2, Check, ArrowRight, Phone } from 'lucide-react';
import type { CartItem, Language, Product } from '../types';
import { buildWhatsAppUrl } from '../contactConfig';
import WhatsAppIcon from './WhatsAppIcon';
import GlobaCharacter, { prefersLiteCharacter, type GlobaState } from './globa/GlobaCharacter';
import { useGlobaVoice, type VoiceLang } from './globa/useGlobaVoice';
import { useVoiceRecorder, type Clip } from './globa/useVoiceRecorder';
import { useLiveCall, type CallReply } from './globa/useLiveCall';
import GlobaCall, { type CallLang } from './globa/GlobaCall';
import { RecorderBar, RetryButton, VoicePlayer } from './globa/VoicePieces';
import { VOICE_UI } from './globa/voiceCopy';
import { SttError, canRecord, transcribe, type SttLang } from './globa/audio';

/* ------------------------------------------------------------------ types */

type Loc = { fr: string; ar: string; en: string };
interface AssistantProduct {
  id: string; name: Loc; description: Loc; features: { fr: string[]; ar: string[]; en: string[] };
  category: string; subcategory?: string; tags?: string[];
  price: number; originalPrice?: number; discountPercent?: number;
  image: string; images: string[]; additionalImages: string[];
  colors?: string[]; sizes?: string[];
  inStock: boolean; stockStatus: 'in_stock' | 'limited' | 'out_of_stock';
  rating: number; reviewsCount: number; bestSeller?: boolean; newArrival?: boolean; featured?: boolean; isDemo?: boolean;
}
export type NavTarget = 'home' | 'cart' | 'checkout' | 'tracking' | 'returns' | 'category' | 'catalog' | 'new' | 'product';
export interface NavAction { type: 'navigate'; target: NavTarget; categoryId?: string; productId?: string; minPrice?: number; maxPrice?: number; auto: boolean }
type CartAddAction = { type: 'cart_add'; product: AssistantProduct; quantity: number };
type CartUpdateAction = { type: 'cart_update'; productId: string; name: Loc; selectedSize?: string; selectedColor?: string; quantity: number; previousQuantity: number };
type CartRemoveAction = { type: 'cart_remove'; productId: string; name: Loc; selectedSize?: string; selectedColor?: string; quantity: number };
type CartAction = CartAddAction | CartUpdateAction | CartRemoveAction;
type Action = NavAction | CartAction;
type ActionStatus = 'pending' | 'done' | 'cancelled';

interface ChatState { filters?: Record<string, unknown>; productIds: string[] }
interface Msg {
  id: string; role: 'user' | 'assistant'; text: string; time: number;
  products?: AssistantProduct[]; shown?: number; mode?: 'ai' | 'catalog' | 'store' | 'error' | 'welcome';
  quick?: string[]; handoff?: boolean; dir?: 'rtl' | 'ltr'; lang?: string; speech?: string;
  actions?: Action[]; actionStatus?: ActionStatus; via?: 'voice' | 'text' | 'call';
  /** Voice message: the clip itself stays in memory only (never sent to storage). */
  audio?: { url?: string; duration: number; bars: number[]; status: 'transcribing' | 'done' | 'error'; error?: string };
}
type SendOpts = { via?: 'voice' | 'text' | 'call'; speak?: boolean; userId?: string };
interface Props {
  language: Language;
  products: Product[];
  selectedProduct: Product | null;
  cart: CartItem[];
  hidden?: boolean;
  onAddToCart: (product: Product, quantity: number, selectedSize?: string, selectedColor?: string) => void;
  onInstantCheckout: (product: Product, quantity: number, selectedSize?: string, selectedColor?: string) => void;
  onOpenProduct: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number, selectedSize?: string, selectedColor?: string) => void;
  onRemoveFromCart: (productId: string, selectedSize?: string, selectedColor?: string) => void;
  onNavigate: (action: NavAction) => void;
}

/* ------------------------------------------------------------- copy (UI) */

const UI = {
  fr: {
    title: 'GLOBA AI', subtitle: 'Votre assistante shopping', open: 'Ouvrir GLOBA, votre assistante shopping', character: 'GLOBA, assistante shopping GLOBABOX',
    bubble: 'Bonjour et bienvenue chez Globabox.\nJe suis Globa, votre assistante personnelle.\nComment puis-je vous aider aujourd’hui ?', dismiss: 'Fermer le message',
    online: 'IA en ligne', catalog: 'Mode catalogue', offline: 'Hors ligne', checking: 'Connexion…',
    welcome: 'Bonjour et bienvenue chez Globabox. Je suis Globa, votre assistante personnelle. Comment puis-je vous aider aujourd’hui ? Dites-moi ce que vous cherchez — un style, une couleur, une taille ou un budget — ou demandez-moi d’ouvrir une page, votre panier ou le suivi de commande.',
    welcomeProduct: 'Bonjour, je suis Globa, votre assistante personnelle. Je vois que vous regardez « {name} ». Une question sur cet article, ou envie d’alternatives ?',
    placeholder: 'Écrivez votre message…', send: 'Envoyer', newChat: 'Nouvelle conversation', minimize: 'Réduire', close: 'Fermer',
    details: 'Détails', add: 'Ajouter', buy: 'Acheter', more: 'Voir plus', chooseSize: 'Choisissez une taille', chooseColor: 'Choisissez une couleur',
    size: 'Taille', color: 'Couleur', qty: 'Quantité', inStock: 'Disponible', limited: 'Stock limité', out: 'Indisponible',
    catalogBadge: 'Résultat de recherche catalogue — l’IA n’est pas disponible pour le moment',
    error: 'Désolé, je n’arrive pas à répondre pour le moment. Réessayez dans un instant ou contactez-nous sur WhatsApp.',
    whatsapp: 'Parler à un conseiller', whatsappMsg: 'Bonjour GLOBABOX, j’ai besoin d’un conseil.', viewing: 'Article consulté',
    quickStart: ['Sacs', 'Parfums', 'Idée cadeau', 'Nouveautés'], quickProduct: ['Infos sur cet article', 'Articles similaires', 'Avec quoi le porter ?'],
    time: 'fr-MA',
    voiceMode: 'Mode vocal', textMode: 'Mode texte', mic: 'Parler à GLOBA', micStop: 'Arrêter l’écoute', stopSpeak: 'Arrêter la voix',
    mute: 'Couper la voix', unmute: 'Activer la voix', listen: 'Écouter',
    stIdle: 'Touchez le micro pour parler', stListening: 'Je vous écoute…', stThinking: 'Je réfléchis…', stSpeaking: 'Je vous réponds…',
    micTitle: 'Activer le micro ?', micText: 'GLOBA écoute uniquement quand vous touchez le micro. La reconnaissance vocale est assurée par votre navigateur (par ex. Google pour Chrome, Apple pour Safari) ; GLOBABOX n’enregistre ni ne conserve votre voix.',
    micAllow: 'Activer le micro', cancel: 'Annuler', micDenied: 'Accès au micro refusé. Autorisez-le dans les réglages du navigateur, ou écrivez votre message.',
    micUnsupported: 'La saisie vocale n’est pas disponible sur ce navigateur (essayez Chrome, Edge ou Safari). Vous pouvez écrire votre message.',
    noSpeech: 'Je n’ai rien entendu. Touchez le micro et parlez près de l’appareil.',
    confirm: 'Confirmer', confirmAdd: 'Ajouter au panier', done: 'C’est fait.', cancelled: 'Annulé.', notInCart: 'Cet article n’est plus dans votre panier.',
    viewPage: 'Voir dans la boutique',
    nav: { home: 'Accueil', cart: 'Ouvrir le panier', checkout: 'Finaliser la commande', tracking: 'Suivre ma commande', returns: 'Politique de retours', category: 'Voir la catégorie', catalog: 'Voir les produits', new: 'Voir les nouveautés', product: 'Voir l’article' },
    yes: ['oui', 'ok', 'd accord', 'confirme', 'je confirme', 'vas y', 'yes', 'yep', 'sure', 'confirm', 'ah', 'iyeh', 'wakha', 'واخا', 'نعم', 'اه', 'ايه', 'اكيد', 'akid'],
    no: ['non', 'annule', 'annuler', 'no', 'cancel', 'la', 'لا', 'بلاش', 'blach'],
  },
  ar: {
    title: 'GLOBA AI', subtitle: 'المساعدة الذكية ديالك', open: 'حل GLOBA، المساعدة الذكية ديالك', character: 'GLOBA، المساعدة الذكية ديال GLOBABOX',
    bubble: 'السلام عليكم، مرحبا بيك فگلوبا بوكس.\nأنا گلوبا، المساعدة الذكية ديالك.\nكيفاش نقدر نعاونك اليوم؟', dismiss: 'سد الرسالة',
    online: 'متصلة', catalog: 'وضع الكتالوج', offline: 'غير متصلة', checking: 'كتتصل…',
    welcome: 'السلام عليكم، مرحبا بيك فگلوبا بوكس. أنا گلوبا، المساعدة الذكية ديالك. كيفاش نقدر نعاونك اليوم؟ قولي شنو كتقلب عليه — ستيل، لون، مقاس ولا ميزانية — ولا طلب مني نحل ليك شي صفحة، السلة ولا تتبع الطلب.',
    welcomeProduct: 'السلام عليكم، أنا گلوبا، المساعدة الذكية ديالك. كنشوف بلي كتطلع على «{name}». عندك شي سؤال على هاد المنتج ولا بغيتي بدائل؟',
    placeholder: 'كتب الرسالة ديالك…', send: 'صيفط', newChat: 'محادثة جديدة', minimize: 'صغر', close: 'سد',
    details: 'التفاصيل', add: 'زيد للسلة', buy: 'شري دابا', more: 'شوف كثر', chooseSize: 'ختار المقاس', chooseColor: 'ختار اللون',
    size: 'المقاس', color: 'اللون', qty: 'الكمية', inStock: 'متوفر', limited: 'كمية محدودة', out: 'غير متوفر',
    catalogBadge: 'نتيجة بحث فالكتالوج — الذكاء الاصطناعي ما متوفرش دابا',
    error: 'سمح لينا، ما قدرتش نجاوب دابا. عاود من بعد شوية ولا تواصل معانا فواتساب.',
    whatsapp: 'هضر مع واحد من الفريق', whatsappMsg: 'السلام GLOBABOX، محتاج نصيحة.', viewing: 'المنتج لي كتشوف',
    quickStart: ['الصاكات', 'العطور', 'فكرة هدية', 'الجديد'], quickProduct: ['معلومات على هاد المنتج', 'منتجات مشابهة', 'شنو يمشي معاه؟'],
    time: 'ar-MA',
    voiceMode: 'المحادثة بالصوت', textMode: 'المحادثة بالكتابة', mic: 'هضر مع GLOBA', micStop: 'وقف الاستماع', stopSpeak: 'وقف الصوت',
    mute: 'سكت الصوت', unmute: 'شغل الصوت', listen: 'سمع',
    stIdle: 'ورك على الميكرو باش تهضر', stListening: 'كنسمع ليك…', stThinking: 'كنفكر…', stSpeaking: 'كنجاوبك…',
    micTitle: 'نشغلو الميكرو؟', micText: 'GLOBA كتسمع غير ملي كتورك على الميكرو. التعرف على الصوت كيديرو المتصفح ديالك (بحال Google فـ Chrome ولا Apple فـ Safari)، وGLOBABOX ما كتسجلش وما كتحتافظش بالصوت ديالك.',
    micAllow: 'شغل الميكرو', cancel: 'إلغاء', micDenied: 'الميكرو مرفوض. سمح بيه فإعدادات المتصفح ولا كتب الرسالة ديالك.',
    micUnsupported: 'الكتابة بالصوت ما متوفراش فهاد المتصفح (جرب Chrome ولا Edge ولا Safari). تقدر تكتب الرسالة ديالك.',
    noSpeech: 'ما سمعت والو. ورك على الميكرو وهضر قريب من الجهاز.',
    confirm: 'أكد', confirmAdd: 'زيد للسلة', done: 'تم.', cancelled: 'تلغى.', notInCart: 'هاد المنتج ما بقاش فالسلة.',
    viewPage: 'شوف فالموقع',
    nav: { home: 'الصفحة الرئيسية', cart: 'حل السلة', checkout: 'كمل الطلب', tracking: 'تتبع الطلب', returns: 'سياسة الإرجاع', category: 'شوف القسم', catalog: 'شوف المنتجات', new: 'شوف الجديد', product: 'شوف المنتج' },
    yes: ['واخا', 'نعم', 'اه', 'ايه', 'اكيد', 'ah', 'iyeh', 'wakha', 'akid', 'oui', 'ok', 'yes', 'confirm'],
    no: ['لا', 'بلاش', 'لغي', 'la', 'blach', 'non', 'no', 'cancel'],
  },
  en: {
    title: 'GLOBA AI', subtitle: 'Your shopping assistant', open: 'Open GLOBA, your shopping assistant', character: 'GLOBA, GLOBABOX shopping assistant',
    bubble: 'Hello and welcome to Globabox.\nI’m Globa, your personal assistant.\nHow can I help you today?', dismiss: 'Dismiss message',
    online: 'AI online', catalog: 'Catalog mode', offline: 'Offline', checking: 'Connecting…',
    welcome: 'Hello and welcome to Globabox. I’m Globa, your personal assistant. How can I help you today? Tell me what you’re looking for — a style, colour, size or budget — or ask me to open a page, your cart or order tracking.',
    welcomeProduct: 'Hello, I’m Globa, your personal assistant. I see you’re looking at “{name}”. Any question about it, or would you like alternatives?',
    placeholder: 'Type your message…', send: 'Send', newChat: 'New conversation', minimize: 'Minimize', close: 'Close',
    details: 'Details', add: 'Add to cart', buy: 'Buy now', more: 'Show more', chooseSize: 'Choose a size', chooseColor: 'Choose a colour',
    size: 'Size', color: 'Colour', qty: 'Quantity', inStock: 'In stock', limited: 'Limited stock', out: 'Out of stock',
    catalogBadge: 'Catalog search result — AI is not available right now',
    error: 'Sorry, I can’t answer right now. Please try again shortly or contact us on WhatsApp.',
    whatsapp: 'Talk to an advisor', whatsappMsg: 'Hello GLOBABOX, I need some advice.', viewing: 'Viewing',
    quickStart: ['Bags', 'Perfumes', 'Gift ideas', 'New arrivals'], quickProduct: ['About this item', 'Similar items', 'What goes with it?'],
    time: 'en-GB',
    voiceMode: 'Voice mode', textMode: 'Text mode', mic: 'Talk to GLOBA', micStop: 'Stop listening', stopSpeak: 'Stop voice',
    mute: 'Mute voice', unmute: 'Unmute voice', listen: 'Listen',
    stIdle: 'Tap the microphone to talk', stListening: 'I’m listening…', stThinking: 'Thinking…', stSpeaking: 'Answering…',
    micTitle: 'Turn on the microphone?', micText: 'GLOBA only listens while you tap the microphone. Speech recognition is provided by your browser (e.g. Google for Chrome, Apple for Safari); GLOBABOX does not record or keep your voice.',
    micAllow: 'Turn on microphone', cancel: 'Cancel', micDenied: 'Microphone access was denied. Allow it in your browser settings, or type your message.',
    micUnsupported: 'Voice input isn’t available in this browser (try Chrome, Edge or Safari). You can type your message.',
    noSpeech: 'I didn’t hear anything. Tap the microphone and speak close to the device.',
    confirm: 'Confirm', confirmAdd: 'Add to cart', done: 'Done.', cancelled: 'Cancelled.', notInCart: 'This item is no longer in your cart.',
    viewPage: 'View in the store',
    nav: { home: 'Home page', cart: 'Open cart', checkout: 'Check out', tracking: 'Track my order', returns: 'Returns policy', category: 'View category', catalog: 'View products', new: 'View new arrivals', product: 'View item' },
    yes: ['yes', 'yep', 'sure', 'ok', 'confirm', 'go ahead', 'oui', 'wakha', 'واخا', 'نعم'],
    no: ['no', 'cancel', 'nope', 'non', 'la', 'لا'],
  },
} as const;

const STORAGE_KEY = 'globa_ai_session_v2';
const BUBBLE_KEY = 'globa_ai_welcome_seen';
const MIC_KEY = 'globa_mic_notice_v2';
const CALL_GREETING: Record<Language, string> = {
  fr: 'Bonjour et bienvenue chez Globabox. Je suis Globa, votre assistante personnelle. Comment puis-je vous aider aujourd’hui ?',
  ar: 'السلام عليكم، مرحبا بيك فگلوبا بوكس. أنا گلوبا، المساعدة الذكية ديالك. كيفاش نقدر نعاونك اليوم؟',
  en: 'Hello and welcome to Globabox. I’m Globa, your personal assistant. How can I help you today?',
};
const NAV_TARGETS: NavTarget[] = ['home', 'cart', 'checkout', 'tracking', 'returns', 'category', 'catalog', 'new', 'product'];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const isArabicText = (t: string) => /[\u0600-\u06FF]/.test(t);
const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064B-\u065F]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
// Darija — in Arabic script or in Latin letters — is always spoken by the Moroccan Arabic voice.
const voiceLangFor = (replyLang?: string, ui: Language = 'fr'): VoiceLang =>
  replyLang === 'ar' || replyLang === 'darija_latin' ? 'ar-MA' : replyLang === 'en' ? 'en-US' : replyLang === 'fr' ? 'fr-FR'
    : ui === 'ar' ? 'ar-MA' : ui === 'en' ? 'en-US' : 'fr-FR';

function useIsMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 639px)');
    const f = () => setM(q.matches);
    q.addEventListener?.('change', f);
    return () => q.removeEventListener?.('change', f);
  }, []);
  return m;
}

/* -------------------------------------------------------- product mapping */

function toCartProduct(p: AssistantProduct, local: Product[]): Product {
  const existing = local.find(x => x.id === p.id);
  // Live server data wins for price and stock; local fields fill the rest.
  return {
    ...(existing || {}),
    id: p.id, name: p.name, description: p.description, features: p.features, category: p.category,
    ...(p.subcategory ? { subcategory: p.subcategory } : {}),
    price: p.price, originalPrice: p.originalPrice, image: p.image, images: p.images, additionalImages: p.additionalImages,
    rating: p.rating, reviewsCount: p.reviewsCount, inStock: p.inStock, stockStatus: p.stockStatus,
    sizes: p.sizes, colors: p.colors, isActive: true, ...(p.isDemo ? { isDemo: true } : {}),
  } as Product;
}

const chipCls = (active: boolean) => `min-h-8 rounded-full border px-2.5 text-[11px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B89455] ${active ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B] hover:border-[#B89455]'}`;

/* ------------------------------------------------------------ product card */

function ProductCardMini({ p, language, onAdd, onBuy, onDetails }: {
  key?: string; p: AssistantProduct; language: Language;
  onAdd: (p: AssistantProduct, size?: string, color?: string) => void;
  onBuy: (p: AssistantProduct, size?: string, color?: string) => void;
  onDetails: (p: AssistantProduct) => void;
}) {
  const t = UI[language];
  const [size, setSize] = useState<string | undefined>(p.sizes?.length === 1 ? p.sizes[0] : undefined);
  const [color, setColor] = useState<string | undefined>(p.colors?.length === 1 ? p.colors[0] : undefined);
  const [hint, setHint] = useState('');
  const out = p.stockStatus === 'out_of_stock';
  const name = p.name[language] || p.name.fr;
  const check = () => {
    if (p.colors?.length && !color) { setHint(t.chooseColor); return false; }
    if (p.sizes?.length && !size) { setHint(t.chooseSize); return false; }
    setHint(''); return true;
  };
  return (
    <article className="rounded-2xl border border-[#eee5d8] bg-white p-2.5 shadow-[0_2px_10px_rgba(89,72,59,.06)]" aria-label={name}>
      <div className="flex gap-3">
        <button type="button" onClick={() => onDetails(p)} className="relative h-[86px] w-[86px] shrink-0 overflow-hidden rounded-xl bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]" aria-label={`${t.details} — ${name}`}>
          {p.image ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ShoppingBag className="m-auto h-6 w-6 text-[#B89455]" />}
          {p.discountPercent ? <span className="absolute start-1 top-1 rounded-full bg-[#8F6F3C] px-1.5 py-0.5 text-[10px] font-bold text-white">-{p.discountPercent}%</span> : null}
        </button>
        <div className="min-w-0 flex-1">
          <h4 className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#59483B]">{name}</h4>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-[14px] font-bold text-[#59483B]">{p.price} MAD</span>
            {p.originalPrice ? <span className="text-[11px] text-[#9a8a7c] line-through">{p.originalPrice} MAD</span> : null}
          </div>
          <span className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium ${out ? 'text-[#a0522d]' : p.stockStatus === 'limited' ? 'text-[#8F6F3C]' : 'text-[#5f7a54]'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${out ? 'bg-[#a0522d]' : p.stockStatus === 'limited' ? 'bg-[#B89455]' : 'bg-[#6f8f62]'}`} />
            {out ? t.out : p.stockStatus === 'limited' ? t.limited : t.inStock}
          </span>
        </div>
      </div>
      {!out && (p.colors?.length || p.sizes?.length) ? (
        <div className="mt-2 space-y-1.5">
          {p.colors?.length ? (
            <div role="group" aria-label={t.color} className="flex flex-wrap gap-1.5">
              {p.colors.map(c => <button key={c} type="button" aria-pressed={color === c} className={chipCls(color === c)} onClick={() => { setColor(c); setHint(''); }}>{c}</button>)}
            </div>
          ) : null}
          {p.sizes?.length ? (
            <div role="group" aria-label={t.size} className="flex flex-wrap gap-1.5">
              {p.sizes.map(s => <button key={s} type="button" aria-pressed={size === s} className={chipCls(size === s)} onClick={() => { setSize(s); setHint(''); }}>{s}</button>)}
            </div>
          ) : null}
        </div>
      ) : null}
      {hint && <p role="alert" className="mt-1.5 text-[11px] font-semibold text-[#a0522d]">{hint}</p>}
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        <button type="button" onClick={() => onDetails(p)} className="flex min-h-9 items-center justify-center gap-1 rounded-full border border-[#e8dfd1] bg-white px-2 text-[11px] font-semibold text-[#59483B] hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
          <Eye size={13} aria-hidden="true" />{t.details}
        </button>
        <button type="button" disabled={out} onClick={() => check() && onAdd(p, size, color)} className="flex min-h-9 items-center justify-center gap-1 rounded-full border border-[#B89455] bg-[#F7F3ED] px-2 text-[11px] font-semibold text-[#59483B] hover:bg-[#efe5d5] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
          <ShoppingBag size={13} aria-hidden="true" />{t.add}
        </button>
        <button type="button" disabled={out} onClick={() => check() && onBuy(p, size, color)} className="flex min-h-9 items-center justify-center gap-1 rounded-full bg-[#59483B] px-2 text-[11px] font-semibold text-white hover:bg-[#4a3c31] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#59483B]">
          <Zap size={13} aria-hidden="true" />{t.buy}
        </button>
      </div>
    </article>
  );
}

/* ----------------------------------------------- confirmation (cart edits) */

function ConfirmCard({ action, status, language, onConfirm, onCancel }: {
  key?: number; action: CartAction; status: ActionStatus; language: Language;
  onConfirm: (opts: { size?: string; color?: string; quantity: number }) => void; onCancel: () => void;
}) {
  const t = UI[language];
  const p = action.type === 'cart_add' ? action.product : null;
  const [size, setSize] = useState<string | undefined>(p?.sizes?.length === 1 ? p.sizes[0] : undefined);
  const [color, setColor] = useState<string | undefined>(p?.colors?.length === 1 ? p.colors[0] : undefined);
  const [qty, setQty] = useState(action.quantity);
  const [hint, setHint] = useState('');
  const name = p ? (p.name[language] || p.name.fr) : ((action as CartUpdateAction).name[language] || (action as CartUpdateAction).name.fr);
  const confirm = () => {
    if (p?.colors?.length && !color) return setHint(t.chooseColor);
    if (p?.sizes?.length && !size) return setHint(t.chooseSize);
    setHint(''); onConfirm({ size, color, quantity: qty });
  };
  if (status !== 'pending') {
    return <p className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#5f7a54]">{status === 'done' ? <><Check size={13} aria-hidden="true" />{t.done}</> : <span className="text-[#8a7a6c]">{t.cancelled}</span>}</p>;
  }
  return (
    <div className="mt-2 w-full rounded-2xl border border-[#e3d4bc] bg-white p-3" role="group" aria-label={name}>
      {p && (
        <div className="flex items-center gap-3">
          {p.image ? <img src={p.image} alt="" className="h-14 w-14 rounded-lg object-cover" /> : null}
          <div className="min-w-0"><p className="line-clamp-2 text-[12.5px] font-semibold text-[#59483B]">{name}</p><p className="text-[13px] font-bold text-[#59483B]">{p.price} MAD</p></div>
        </div>
      )}
      {p?.colors?.length ? <div role="group" aria-label={t.color} className="mt-2 flex flex-wrap gap-1.5">{p.colors.map(c => <button key={c} type="button" aria-pressed={color === c} className={chipCls(color === c)} onClick={() => setColor(c)}>{c}</button>)}</div> : null}
      {p?.sizes?.length ? <div role="group" aria-label={t.size} className="mt-1.5 flex flex-wrap gap-1.5">{p.sizes.map(s => <button key={s} type="button" aria-pressed={size === s} className={chipCls(size === s)} onClick={() => setSize(s)}>{s}</button>)}</div> : null}
      {action.type !== 'cart_remove' && (
        <div className="mt-2 flex items-center gap-2 text-[12px] text-[#59483B]">
          <span>{t.qty}</span>
          <button type="button" aria-label="−" onClick={() => setQty(q => Math.max(1, q - 1))} className="h-8 w-8 rounded-full border border-[#e8dfd1]">−</button>
          <span className="w-6 text-center font-bold" aria-live="polite">{qty}</span>
          <button type="button" aria-label="+" onClick={() => setQty(q => Math.min(20, q + 1))} className="h-8 w-8 rounded-full border border-[#e8dfd1]">+</button>
        </div>
      )}
      {hint && <p role="alert" className="mt-1.5 text-[11px] font-semibold text-[#a0522d]">{hint}</p>}
      <div className="mt-2.5 flex gap-2">
        <button type="button" onClick={confirm} className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#59483B] px-3 text-[12px] font-semibold text-white hover:bg-[#4a3c31] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#59483B]">
          <Check size={14} aria-hidden="true" />{action.type === 'cart_add' ? t.confirmAdd : t.confirm}
        </button>
        <button type="button" onClick={onCancel} className="min-h-9 rounded-full border border-[#e8dfd1] px-4 text-[12px] font-semibold text-[#59483B] hover:border-[#B89455]">{t.cancel}</button>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- component */

export default function GlobaAssistant({ language, products, selectedProduct, cart, hidden, onAddToCart, onInstantCheckout, onOpenProduct, onUpdateQuantity, onRemoveFromCart, onNavigate }: Props) {
  const t = UI[language];
  const isRtl = language === 'ar';
  const isMobile = useIsMobile();
  const [lite] = useState(prefersLiteCharacter);
  const vt = VOICE_UI[language];
  const voice = useGlobaVoice();
  const recorder = useVoiceRecorder();
  const [open, setOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(() => voiceLangFor(undefined, language));
  const [micNotice, setMicNotice] = useState<null | 'record' | 'call'>(null);
  const [sttOk, setSttOk] = useState(true);
  const [callOpen, setCallOpen] = useState(false);
  const [callCompact, setCallCompact] = useState(false);
  // The spoken language is detected from the customer's voice, independently of the interface language
  // (the server re-transcribes as Arabic when Whisper mis-detects Darija). The customer can still force one.
  const [callLang, setCallLang] = useState<CallLang>('auto');
  /** Language of the conversation so far: kept until the customer clearly switches. */
  const convLangRef = useRef<string | null>(null);
  const [callError, setCallError] = useState('');
  const clips = useRef(new Map<string, Clip>());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [state, setState] = useState<ChatState>({ productIds: [] });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'checking' | 'ai' | 'catalog' | 'offline'>('checking');
  const [bubble, setBubble] = useState(false);
  const [flash, setFlash] = useState<GlobaState | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [viewportH, setViewportH] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadingRef = useRef(false);
  const messagesRef = useRef<Msg[]>([]);
  const stateRef = useRef<ChatState>({ productIds: [] });
  const sendRef = useRef<(text: string, opts?: SendOpts) => Promise<CallReply | null>>(async () => null);
  const callLangRef = useRef<CallLang>('auto'); callLangRef.current = callLang;

  messagesRef.current = messages; stateRef.current = state;
  const pulse = useCallback((s: GlobaState, ms = 2600) => { setFlash(s); window.setTimeout(() => setFlash(f => (f === s ? null : f)), ms); }, []);
  const charState: GlobaState = recorder.state === 'recording' ? 'listening' : loading ? 'thinking' : voice.speaking ? 'speaking' : flash || 'idle';

  // Restore the session conversation (sessionStorage: cleared when the tab closes).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.messages)) { setMessages(saved.messages.slice(-40)); setState(saved.state || { productIds: [] }); }
    } catch { /* ignore corrupted session */ }
  }, []);
  useEffect(() => {
    // Voice clips are never persisted: only the transcript text is kept for the session.
    const plain = messages.slice(-40).map(m => (m.audio ? { ...m, audio: undefined } : m));
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages: plain, state })); } catch { /* quota */ }
  }, [messages, state]);

  // Welcome: wave + small bubble once per visit (never repeated in the same session, never audio).
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(BUBBLE_KEY) === '1' || localStorage.getItem(BUBBLE_KEY + '_off') === '1'; } catch { /* */ }
    if (seen) return;
    const show = window.setTimeout(() => { setBubble(true); pulse('welcome', 3000); try { sessionStorage.setItem(BUBBLE_KEY, '1'); } catch { /* */ } }, 1800);
    const hide = window.setTimeout(() => setBubble(false), 13000);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); };
  }, [pulse]);
  const dismissBubble = (forever = false) => { setBubble(false); if (forever) { try { localStorage.setItem(BUBBLE_KEY + '_off', '1'); } catch { /* */ } } };

  const refreshStatus = useCallback(() => {
    fetch('/api/assistant/status', { headers: { Accept: 'application/json' } })
      .then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
      .then((d: { ai?: boolean; stt?: boolean; tts?: boolean }) => { setStatus(d.ai ? 'ai' : 'catalog'); setSttOk(d.stt !== false); voice.setServerVoice(d.tts === true); })
      .catch(() => setStatus('offline'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const welcome = useCallback((): Msg => {
    const name = selectedProduct ? (selectedProduct.name[language] || selectedProduct.name.fr) : '';
    return {
      id: uid(), role: 'assistant', time: Date.now(), mode: 'welcome', dir: isRtl ? 'rtl' : 'ltr',
      text: selectedProduct ? t.welcomeProduct.replace('{name}', name) : t.welcome,
      quick: [...(selectedProduct ? t.quickProduct : t.quickStart)],
    };
  }, [selectedProduct, language, t, isRtl]);

  const openPanel = () => {
    dismissBubble();
    setOpen(true);
    refreshStatus();
    setMessages(prev => prev.length ? prev : [welcome()]);
  };
  const dropClips = useCallback(() => { clips.current.forEach(c => URL.revokeObjectURL(c.url)); clips.current.clear(); }, []);
  useEffect(() => dropClips, [dropClips]);
  const closePanel = useCallback(() => { recorder.cancel(); setMicNotice(null); setOpen(false); window.setTimeout(() => launcherRef.current?.focus(), 0); }, [recorder]);
  const newConversation = () => {
    abortRef.current?.abort(); abortRef.current = null; voice.stopSpeaking(); recorder.cancel(); dropClips();
    setLoading(false); setState({ productIds: [] }); setMessages([welcome()]); setInput('');
    inputRef.current?.focus();
  };

  useEffect(() => { if (open && !isMobile) window.setTimeout(() => inputRef.current?.focus(), 50); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closePanel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closePanel]);
  useEffect(() => {
    const el = listRef.current; if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [messages, loading, open]);
  useEffect(() => {
    if (!open || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => setViewportH(window.innerWidth < 640 ? vv.height : null);
    update(); vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, [open]);
  useEffect(() => {
    if (!open || window.innerWidth >= 640) return;
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  // Stop talking when the panel closes or the page hides it (cart drawer, admin…).
  useEffect(() => { if ((!open || hidden) && !callOpen) voice.stopSpeaking(); }, [open, hidden]); // eslint-disable-line react-hooks/exhaustive-deps
  // Never keep the microphone when the assistant is hidden behind the cart / checkout.
  useEffect(() => { if (hidden) recorder.cancel(); }, [hidden]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- actions ---------------- */

  const runNav = useCallback((a: NavAction) => {
    if (callActiveRef.current) setCallCompact(true); // let the customer see the page GLOBA opened
    if (a.target === 'product') {
      const p = products.find(x => x.id === a.productId);
      if (p) onOpenProduct(p);
      if (window.innerWidth < 1024) setOpen(false);
      return;
    }
    onNavigate(a);
    if (a.target === 'cart' || a.target === 'checkout' || a.target === 'tracking') setOpen(false);
  }, [products, onNavigate, onOpenProduct]);

  const setActionStatus = (id: string, s: ActionStatus) => setMessages(prev => prev.map(m => m.id === id ? { ...m, actionStatus: s } : m));
  const execCartAction = (m: Msg, a: CartAction, opts: { size?: string; color?: string; quantity: number }) => {
    if (a.type === 'cart_add') {
      onAddToCart(toCartProduct(a.product, products), opts.quantity, opts.size, opts.color);
      setActionStatus(m.id, 'done'); pulse('success'); setOpen(false);
      return;
    }
    const line = cart.find(i => i.product.id === a.productId && i.selectedSize === a.selectedSize && i.selectedColor === a.selectedColor);
    if (!line) { setMessages(prev => [...prev, { id: uid(), role: 'assistant', time: Date.now(), text: t.notInCart, mode: 'store' }]); setActionStatus(m.id, 'cancelled'); return; }
    if (a.type === 'cart_update') onUpdateQuantity(a.productId, opts.quantity, a.selectedSize, a.selectedColor);
    else onRemoveFromCart(a.productId, a.selectedSize, a.selectedColor);
    setActionStatus(m.id, 'done'); pulse('success');
  };

  /* ---------------- sending ---------------- */

  /** Sends a message; returns GLOBA's reply (for the live call) or null. */
  const send = async (raw: string, opts: SendOpts = {}): Promise<CallReply | null> => {
    const via = opts.via || 'text';
    const speakReply = opts.speak ?? via === 'voice';
    const text = raw.trim().slice(0, 500);
    if (!text) return null;
    if (loadingRef.current) abortRef.current?.abort();
    if (via !== 'call') voice.stopSpeaking();
    const userMsg: Msg = { id: opts.userId || uid(), role: 'user', text, time: Date.now(), dir: isArabicText(text) ? 'rtl' : 'ltr', via };
    const addUser = (prev: Msg[]) => opts.userId ? prev.map(m => m.id === opts.userId ? { ...m, text, dir: userMsg.dir } : m) : [...prev, userMsg];
    const current = messagesRef.current;
    const lastPending = [...current].reverse().find(m => m.role === 'assistant' && m.actionStatus === 'pending');

    // A spoken or typed "yes" / "no" answers a pending cart confirmation (explicit customer consent).
    if (lastPending?.actions) {
      const n = norm(text);
      const a = lastPending.actions.find(x => x.type !== 'navigate') as CartAction | undefined;
      const matchAny = (list: readonly string[]) => list.some(w => n === norm(w) || n.startsWith(norm(w) + ' '));
      const isYes = matchAny(t.yes), isNo = matchAny(t.no);
      if (a && (isYes || isNo)) {
        setMessages(prev => addUser(prev.map(m => ({ ...m, quick: undefined }))));
        setInput('');
        if (isNo) { setActionStatus(lastPending.id, 'cancelled'); return { text: t.cancelled, lang: language }; }
        const needsChoice = a.type === 'cart_add' && ((a.product.colors?.length || 0) > 1 || (a.product.sizes?.length || 0) > 1);
        if (needsChoice) {
          const reply: Msg = { id: uid(), role: 'assistant', time: Date.now(), mode: 'store', dir: isRtl ? 'rtl' : 'ltr',
            text: (a.product.sizes?.length || 0) > 1 ? t.chooseSize : t.chooseColor };
          setMessages(prev => [...prev, reply]);
          if (speakReply) voice.speak(reply.text, voiceLang);
          return { text: reply.text, lang: language };
        }
        execCartAction(lastPending, a, {
          quantity: a.quantity,
          size: a.type === 'cart_add' ? a.product.sizes?.[0] : undefined,
          color: a.type === 'cart_add' ? a.product.colors?.[0] : undefined,
        });
        return { text: t.done, lang: language };
      }
    }

    const history = current.filter(m => m.mode !== 'welcome' && m.mode !== 'error' && m.text && m.id !== opts.userId).slice(-8).map(m => ({ role: m.role, text: m.text }));
    setMessages(prev => addUser(prev.map(m => ({ ...m, quick: undefined, actionStatus: m.actionStatus === 'pending' ? 'cancelled' as const : m.actionStatus }))));
    setInput('');
    setLoading(true); loadingRef.current = true;
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const timeout = window.setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          message: text, uiLanguage: language, history, state: stateRef.current,
          ...(convLangRef.current ? { conversationLanguage: convLangRef.current } : {}),
          context: {
            productId: selectedProduct?.id,
            cart: cart.map(i => ({ productId: i.product.id, quantity: i.quantity, price: i.product.price, selectedSize: i.selectedSize, selectedColor: i.selectedColor })),
          },
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data: { mode?: string; reply?: string; language?: string; speech?: string; products?: AssistantProduct[]; quickReplies?: string[]; handoff?: boolean; state?: ChatState; actions?: Action[] } = await res.json();
      if (data.mode === 'ai') setStatus('ai'); else if (data.mode === 'catalog') setStatus('catalog');
      setState(data.state || { productIds: [] });
      // Only allowlisted action types and navigation targets are ever executed.
      const allowed: Action[] = (Array.isArray(data.actions) ? data.actions : []).filter(a =>
        !!a && (a.type === 'navigate' ? NAV_TARGETS.includes(a.target) : ['cart_add', 'cart_update', 'cart_remove'].includes(a.type)));
      const hasConfirm = allowed.some(a => a.type !== 'navigate');
      const reply: Msg = {
        id: uid(), role: 'assistant', time: Date.now(), text: String(data.reply || ''),
        mode: data.mode === 'ai' ? 'ai' : data.mode === 'store' ? 'store' : 'catalog',
        products: Array.isArray(data.products) ? data.products : [], shown: 3,
        quick: Array.isArray(data.quickReplies) ? data.quickReplies.slice(0, 3) : [], handoff: !!data.handoff,
        dir: data.language === 'ar' ? 'rtl' : 'ltr', lang: data.language, actions: allowed,
        ...(typeof data.speech === 'string' && data.speech.trim() ? { speech: data.speech.trim() } : {}), actionStatus: hasConfirm ? 'pending' : undefined,
      };
      setMessages(prev => [...prev, reply]);
      if (data.language) { convLangRef.current = data.language; setVoiceLang(voiceLangFor(data.language, language)); }
      if ((reply.products?.length || 0) > 0) pulse('recommending');
      // Navigation commands (never cart changes) run immediately through the allowlisted handlers.
      for (const a of allowed) if (a.type === 'navigate' && a.auto) runNav(a);
      if (speakReply) voice.speak(reply.speech || reply.text, voiceLangFor(data.language, language));
      return { text: reply.text, lang: data.language, speech: reply.speech };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' && abortRef.current !== ctrl) return null;
      setStatus(prev => prev === 'checking' ? 'offline' : prev);
      pulse('error', 2400);
      setMessages(prev => [...prev, { id: uid(), role: 'assistant', time: Date.now(), text: t.error, mode: 'error', handoff: true, quick: [text] }]);
      return null;
    } finally {
      window.clearTimeout(timeout);
      if (abortRef.current === ctrl) { setLoading(false); loadingRef.current = false; }
    }
  };
  sendRef.current = send;

  /* ---------------- microphone consent ---------------- */

  const micConsented = () => { try { return localStorage.getItem(MIC_KEY) === '1'; } catch { return false; } };
  const withMic = (what: 'record' | 'call', go: () => void) => { if (micConsented()) go(); else setMicNotice(what); };

  /* ---------------- voice messages (WhatsApp style) ---------------- */

  const sttLangFor = (l: CallLang): SttLang => (l === 'auto' ? undefined : l);
  const patchMsg = (id: string, patch: Partial<Msg> | ((m: Msg) => Partial<Msg>)) =>
    setMessages(prev => prev.map(m => m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m));

  const startRecording = () => {
    recorder.clearError();
    if (!canRecord()) { setMessages(prev => [...prev, { id: uid(), role: 'assistant', time: Date.now(), text: vt.err.unsupported, mode: 'store' }]); return; }
    voice.stopSpeaking();
    void recorder.start();
  };

  const transcribeAndSend = async (id: string) => {
    const clip = clips.current.get(id); if (!clip) return;
    patchMsg(id, m => ({ audio: m.audio && { ...m.audio, status: 'transcribing', error: undefined } }));
    try {
      const { text } = await transcribe(clip.blob, sttLangFor(callLangRef.current));
      if (!text) { patchMsg(id, m => ({ audio: m.audio && { ...m.audio, status: 'error', error: vt.stt.empty } })); return; }
      patchMsg(id, m => ({ audio: m.audio && { ...m.audio, status: 'done' } }));
      await sendRef.current(text, { via: 'voice', speak: true, userId: id });
    } catch (e) {
      const code = e instanceof SttError ? e.code : 'failed';
      patchMsg(id, m => ({ audio: m.audio && { ...m.audio, status: 'error', error: vt.stt[code] } }));
      if (code === 'quota' || code === 'unavailable') setSttOk(false);
    }
  };

  const sendRecording = async () => {
    // Sending while still recording = stop + send in one tap (like WhatsApp).
    const c = recorder.state === 'recording' ? await recorder.stop().then(stopped => { recorder.take(); return stopped; }) : recorder.take();
    if (!c) return;
    const id = uid();
    clips.current.set(id, c);
    setMessages(prev => [...prev.map(m => ({ ...m, quick: undefined })),
      { id, role: 'user', text: '', time: Date.now(), via: 'voice', audio: { url: c.url, duration: c.duration, bars: c.bars, status: 'transcribing' } }]);
    void transcribeAndSend(id);
  };

  useEffect(() => {
    if (!recorder.error) return;
    setMessages(prev => [...prev, { id: uid(), role: 'assistant', time: Date.now(), mode: 'store', text: vt.err[recorder.error!] || vt.err.unknown }]);
    recorder.clearError();
  }, [recorder.error]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- live voice call ---------------- */

  const call = useLiveCall({
    serverStt: sttOk,
    sttLang: () => sttLangFor(callLangRef.current),
    browserLang: () => callLangRef.current === 'ar' ? 'ar-MA' : callLangRef.current === 'en' ? 'en-US' : callLangRef.current === 'fr' ? 'fr-FR' : voiceLangFor(undefined, language),
    ask: text => sendRef.current(text, { via: 'call', speak: false }),
    speak: (text, lang) => voice.speakAsync(text, voiceLangFor(lang, language), { force: true }),
    stopSpeaking: voice.stopSpeaking,
    unlockSpeech: voice.unlock,
    greeting: () => {
      const conv = convLangRef.current;
      const fromConv: Language | null = conv === 'ar' || conv === 'darija_latin' ? 'ar' : conv === 'fr' || conv === 'en' ? conv : null;
      const l: Language = callLangRef.current === 'auto' ? (fromConv || language) : callLangRef.current;
      return { text: CALL_GREETING[l], lang: l };
    },
  });
  const callActiveRef = useRef(false); callActiveRef.current = call.active;

  const startCall = () => {
    recorder.cancel(); voice.stopSpeaking();
    setCallError(''); setCallCompact(false); setCallOpen(true);
    void call.start();
  };
  useEffect(() => {
    if (call.phase === 'ended') {
      setCallOpen(false); setCallCompact(false);
      if (call.error) setMessages(prev => [...prev, { id: uid(), role: 'assistant', time: Date.now(), mode: 'store', text: vt.err[call.error!] || vt.err.unknown }]);
      call.reset();
    }
  }, [call.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (call.error && call.error !== 'no-engine') setCallError(vt.err[call.error] || ''); }, [call.error, vt]);
  // A microphone error during a call ends it (the mic is already released).
  useEffect(() => { if (call.error && call.active) call.end(); }, [call.error]); // eslint-disable-line react-hooks/exhaustive-deps

  const acceptMic = () => {
    try { localStorage.setItem(MIC_KEY, '1'); } catch { /* */ }
    const what = micNotice; setMicNotice(null);
    if (what === 'record') startRecording(); else if (what === 'call') startCall();
  };

  /* ---------------- cards ---------------- */

  const minimizeForStore = () => { if (window.innerWidth < 1024) setOpen(false); };
  const handleAdd = (p: AssistantProduct, size?: string, color?: string) => { onAddToCart(toCartProduct(p, products), 1, size, color); pulse('success'); setOpen(false); };
  const handleBuy = (p: AssistantProduct, size?: string, color?: string) => { onInstantCheckout(toCartProduct(p, products), 1, size, color); setOpen(false); };
  const handleDetails = (p: AssistantProduct) => { onOpenProduct(toCartProduct(p, products)); minimizeForStore(); };

  const whatsappHref = useMemo(() => {
    const lastUser = [...messages].reverse().find(m => m.role === 'user')?.text;
    const ref = selectedProduct ? ` (${t.viewing}: ${selectedProduct.name[language] || selectedProduct.name.fr})` : '';
    return buildWhatsAppUrl(t.whatsappMsg + ref + (lastUser ? `\n« ${lastUser} »` : ''));
  }, [messages, selectedProduct, language, t]);

  const statusLabel = status === 'ai' ? t.online : status === 'catalog' ? t.catalog : status === 'offline' ? t.offline : t.checking;
  const statusDot = status === 'ai' ? 'bg-[#6f8f62]' : status === 'catalog' ? 'bg-[#B89455]' : status === 'offline' ? 'bg-[#a0522d]' : 'bg-[#cbbba6]';
  const fmtTime = (ms: number) => { try { return new Intl.DateTimeFormat(t.time, { hour: '2-digit', minute: '2-digit' }).format(ms); } catch { return ''; } };
  const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant');
  const launcherChar = isMobile ? 78 : 104;
  const launcherDisc = isMobile ? 62 : 82;

  const callOverlay = callOpen ? (
    <GlobaCall call={call} t={vt} rtl={isRtl} lite={lite} wordTick={voice.wordTick} level={voice.level} compact={callCompact || !!hidden} onCompact={setCallCompact}
      lang={callLang} onLang={setCallLang} errorText={callError} />
  ) : null;
  // Behind the cart / checkout / tracking only an ongoing call stays visible (as a compact bar).
  if (hidden) return callOverlay;

  const iconBtn = 'flex h-9 w-9 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]';

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="globa-ai">
      {/* Floating animated character, beside the WhatsApp button (never on top of it). */}
      {!open && (
        <div className="fixed bottom-4 end-[84px] z-[60] sm:bottom-5 sm:end-[92px]">
          {bubble && (
            <div role="status" className={`${selectedProduct ? 'max-sm:hidden ' : ''}globa-fade absolute bottom-[calc(100%+4px)] end-0 w-[min(250px,calc(100vw-110px))] rounded-2xl rounded-ee-md border border-[#eadfce] bg-white py-3 ps-3.5 pe-8 text-[12.5px] font-medium leading-relaxed text-[#59483B] shadow-[0_12px_32px_rgba(89,72,59,.16)]`}>
              <button type="button" onClick={openPanel} className="whitespace-pre-line text-start">{t.bubble}</button>
              <button type="button" onClick={() => dismissBubble(true)} aria-label={t.dismiss} className="absolute end-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-[#8a7a6c] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          )}
          <button ref={launcherRef} type="button" onClick={openPanel} aria-label={t.open} aria-haspopup="dialog" title={t.title}
            className="group relative block rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B89455]"
            style={{ width: launcherDisc, height: launcherChar }}>
            <span className="absolute inset-x-0 bottom-0 rounded-full border border-[#e3d4bc] bg-gradient-to-b from-[#fbf8f3] to-[#eee2cf] shadow-[0_10px_28px_rgba(89,72,59,.22)] transition group-hover:border-[#B89455]"
              style={{ height: launcherDisc }} />
            {/* Character pops out above the disc; its lower body is clipped to the disc's curve. */}
            <span className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ height: launcherChar, borderRadius: `0 0 ${launcherDisc / 2}px ${launcherDisc / 2}px` }}>
              <span className="absolute bottom-[-8%] left-1/2 -translate-x-1/2">
                <GlobaCharacter size={launcherChar} state={bubble ? 'welcome' : charState} lite={lite} />
              </span>
            </span>
          </button>
        </div>
      )}

      {open && (
        <section role="dialog" aria-modal="false" aria-label={`${t.title} — ${t.subtitle}`}
          style={viewportH ? { height: viewportH } : undefined}
          className="globa-panel fixed inset-x-0 bottom-0 top-auto z-[95] flex h-[100dvh] flex-col overflow-hidden bg-[#FBF8F3] sm:inset-x-auto sm:bottom-6 sm:end-6 sm:h-[min(700px,calc(100dvh-48px))] sm:w-[410px] sm:rounded-[22px] sm:border sm:border-[#eadfce] sm:shadow-[0_24px_60px_rgba(89,72,59,.22)]">
          {/* Header */}
          <header className="flex items-center gap-2 border-b border-[#eee5d8] bg-white px-3 pb-3 pt-[max(12px,env(safe-area-inset-top))]">
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-[#e3d4bc] bg-[#F7F3ED]">
              <img src="/globa/globa-avatar-112.webp" alt="" width={48} height={48} className="h-full w-full object-cover" />
              {(loading || voice.speaking) && <span className="absolute inset-0 rounded-full ring-2 ring-inset ring-[#B89455] motion-safe:animate-pulse" aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="whitespace-nowrap text-[15px] font-bold tracking-wide text-[#59483B]">{t.title}</h2>
              <p className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-[#7d6c5e]">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold" role="status">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot}`} aria-hidden="true" />{statusLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{t.subtitle}</span>
              </p>
            </div>
            <button type="button" onClick={() => withMic('call', startCall)} disabled={call.active} aria-label={vt.call} title={vt.call}
              className={`${iconBtn} text-[#8F6F3C] disabled:opacity-40`}><Phone size={17} aria-hidden="true" /></button>
            <button type="button" onClick={newConversation} aria-label={t.newChat} title={t.newChat} className={iconBtn}><RotateCcw size={17} aria-hidden="true" /></button>
            <button type="button" onClick={closePanel} aria-label={t.minimize} title={t.minimize} className={`${iconBtn} hidden sm:flex`}><Minus size={18} aria-hidden="true" /></button>
            <button type="button" onClick={closePanel} aria-label={t.minimize} title={t.minimize} className={`${iconBtn} sm:hidden`}><ChevronDown size={20} aria-hidden="true" /></button>
            <button type="button" onClick={() => { dismissBubble(); closePanel(); }} aria-label={t.close} title={t.close} className={iconBtn}><X size={18} aria-hidden="true" /></button>
          </header>

          {selectedProduct && (
            <div className="flex items-center gap-2 border-b border-[#eee5d8] bg-[#F7F3ED] px-4 py-2 text-[11.5px] text-[#59483B]">
              <span className="font-semibold text-[#8F6F3C]">{t.viewing} :</span>
              <span className="truncate">{selectedProduct.name[language] || selectedProduct.name.fr}</span>
            </div>
          )}

          {/* Microphone notice (once, before the browser's own permission prompt) */}
          {micNotice && (
            <div className="border-b border-[#eee5d8] bg-white px-4 py-3" role="alertdialog" aria-label={vt.micTitle}>
              <p className="text-[13px] font-semibold text-[#59483B]">{vt.micTitle}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#7d6c5e]">{vt.micText}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={acceptMic} className="flex min-h-9 items-center gap-1.5 rounded-full bg-[#59483B] px-4 text-[12px] font-semibold text-white hover:bg-[#4a3c31]"><Mic size={14} aria-hidden="true" />{vt.micAllow}</button>
                <button type="button" onClick={() => setMicNotice(null)} className="min-h-9 rounded-full border border-[#e8dfd1] px-4 text-[12px] font-semibold text-[#59483B]">{vt.cancel}</button>
              </div>
            </div>
          )}

          {/* Messages = written transcript of everything said */}
          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3 py-4" aria-live="polite" aria-relevant="additions">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`flex max-w-[94%] items-end gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  {m.role === 'assistant' && <img src="/globa/globa-avatar-112.webp" alt="" width={28} height={28} className="mb-0.5 h-7 w-7 shrink-0 rounded-full border border-[#eadfce] object-cover" />}
                  <div dir={m.dir || 'auto'}
                    className={`globa-fade whitespace-pre-line break-words rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${m.role === 'user'
                      ? 'rounded-ee-md bg-[#59483B] text-white'
                      : 'rounded-es-md border border-[#eee5d8] bg-white text-[#4a3c31] shadow-[0_1px_4px_rgba(89,72,59,.05)]'}`}>
                    {m.audio ? (
                      <span className="block">
                        <VoicePlayer url={m.audio.url} duration={m.audio.duration} bars={m.audio.bars} light t={vt} />
                        {m.audio.status === 'transcribing' && <span className="mt-1 block text-[11.5px] italic text-white/75" role="status">{vt.transcribing}</span>}
                        {m.text && <span dir="auto" className="mt-1.5 block border-t border-white/15 pt-1.5 text-[13px] text-white/95">{m.text}</span>}
                      </span>
                    ) : (
                      <>
                        {(m.via === 'voice' || m.via === 'call') && <Mic size={11} className="me-1 inline-block opacity-70" aria-hidden="true" />}
                        {m.text}
                      </>
                    )}
                  </div>
                </div>
                {m.audio?.status === 'error' && (
                  <div className="mt-1 flex max-w-[94%] flex-col items-end text-end">
                    <p role="alert" className="text-[11.5px] font-medium text-[#a0522d]">{m.audio.error}</p>
                    {clips.current.has(m.id) && <RetryButton onClick={() => void transcribeAndSend(m.id)} label={vt.retry} />}
                  </div>
                )}
                {m.mode === 'catalog' && <p className="ms-9 mt-1 max-w-[85%] text-[10.5px] text-[#8a7a6c]">{t.catalogBadge}</p>}
                {m.role === 'assistant' && (
                  <div className="w-full ps-9">
                    {m.actions?.filter((a): a is CartAction => a.type !== 'navigate').map((a, i) => (
                      <ConfirmCard key={i} action={a} status={m.actionStatus || 'pending'} language={language}
                        onConfirm={opts => execCartAction(m, a, opts)} onCancel={() => setActionStatus(m.id, 'cancelled')} />
                    ))}
                    {m.actions?.some(a => a.type === 'navigate') && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.actions.filter((a): a is NavAction => a.type === 'navigate').map((a, i) => (
                          <button key={i} type="button" onClick={() => runNav(a)}
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#B89455] bg-[#fbf6ee] px-3 text-[11.5px] font-semibold text-[#59483B] hover:bg-[#f3e9d8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                            {(isMobile && a.auto && ['category', 'catalog', 'new', 'home'].includes(a.target)) ? t.viewPage : t.nav[a.target]}
                            <ArrowRight size={13} className="rtl:-scale-x-100" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                    {m.products && m.products.length > 0 && (
                      <div className="mt-2 w-full space-y-2">
                        {m.products.slice(0, m.shown || 3).map(p => (
                          <ProductCardMini key={p.id} p={p} language={language} onAdd={handleAdd} onBuy={handleBuy} onDetails={handleDetails} />
                        ))}
                        {m.products.length > (m.shown || 3) && (
                          <button type="button" onClick={() => setMessages(prev => prev.map(x => x.id === m.id ? { ...x, shown: (x.shown || 3) + 3 } : x))}
                            className="w-full rounded-full border border-[#e8dfd1] bg-white py-2 text-[12px] font-semibold text-[#59483B] hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                            {t.more} ({m.products.length - (m.shown || 3)})
                          </button>
                        )}
                      </div>
                    )}
                    {m.handoff && (
                      <a href={whatsappHref} target="_blank" rel="noopener noreferrer"
                        className="mt-2 inline-flex min-h-9 items-center gap-2 rounded-full border border-[#cfe9d8] bg-white px-3.5 text-[12px] font-semibold text-[#1d7a46] hover:bg-[#f2fbf5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#25D366]">
                        <WhatsAppIcon className="h-4 w-4" />{t.whatsapp}
                      </a>
                    )}
                  </div>
                )}
                <div className={`mt-1 flex items-center gap-2 px-1 ${m.role === 'assistant' ? 'ps-9' : ''}`}>
                  <time className="text-[10px] text-[#a3968a]" dateTime={new Date(m.time).toISOString()}>{fmtTime(m.time)}</time>
                  {m.role === 'assistant' && voice.canSpeak && m.text && (
                    voice.speaking && speakingId === m.id
                      ? <button type="button" onClick={() => { voice.stopSpeaking(); setSpeakingId(null); }} title={t.stopSpeak}
                          className="inline-flex items-center gap-1 rounded-full px-1.5 text-[10.5px] font-medium text-[#8F6F3C] hover:bg-[#F7F3ED]"><Square size={10} fill="currentColor" aria-hidden="true" />{t.stopSpeak}</button>
                      : <button type="button" onClick={() => { setSpeakingId(m.id); voice.speak(m.speech || m.text, voiceLangFor(m.lang, language), { force: true }); }} title={t.listen}
                          className="inline-flex items-center gap-1 rounded-full px-1.5 text-[10.5px] font-medium text-[#8F6F3C] hover:bg-[#F7F3ED]"><Volume2 size={12} aria-hidden="true" />{t.listen}</button>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-end gap-2" role="status" aria-label={t.stThinking}>
                <img src="/globa/globa-avatar-112.webp" alt="" width={28} height={28} className="h-7 w-7 rounded-full border border-[#eadfce] object-cover" />
                <span className="flex gap-1 rounded-2xl rounded-es-md border border-[#eee5d8] bg-white px-3.5 py-3">
                  <span className="globa-dot h-1.5 w-1.5 rounded-full bg-[#B89455]" />
                  <span className="globa-dot h-1.5 w-1.5 rounded-full bg-[#B89455] [animation-delay:.15s]" />
                  <span className="globa-dot h-1.5 w-1.5 rounded-full bg-[#B89455] [animation-delay:.3s]" />
                </span>
              </div>
            )}
          </div>

          {/* Quick replies for the latest assistant message */}
          {!loading && lastAssistant?.quick && lastAssistant.quick.length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-3.5 pb-2 [scrollbar-width:none]">
              {lastAssistant.quick.map(q => (
                <button key={q} type="button" onClick={() => void send(q)} dir="auto"
                  className="shrink-0 rounded-full border border-[#e3d4bc] bg-white px-3 py-1.5 text-[12px] font-medium text-[#59483B] hover:border-[#B89455] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Composer: text, or a WhatsApp-style voice message */}
          <form onSubmit={e => { e.preventDefault(); void send(input); }} className="border-t border-[#eee5d8] bg-white px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
            {recorder.state === 'recording' || recorder.state === 'preview' || recorder.state === 'starting' ? (
              <RecorderBar state={recorder.state} elapsed={recorder.elapsed} live={recorder.live} clip={recorder.clip} maxSeconds={recorder.maxSeconds} t={vt}
                onStop={() => void recorder.stop()} onCancel={recorder.cancel} onSend={() => void sendRecording()} />
            ) : (
            <div className="flex items-end gap-2">
              <label htmlFor="globa-input" className="sr-only">{t.placeholder}</label>
              <textarea id="globa-input" ref={inputRef} value={input} rows={1} maxLength={500} dir="auto"
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input); } }}
                placeholder={t.placeholder}
                className="max-h-28 min-h-[44px] min-w-0 flex-1 resize-none rounded-2xl border border-[#e8dfd1] bg-[#FBF8F3] px-3.5 py-2.5 text-[16px] leading-snug text-[#4a3c31] placeholder:text-[#a3968a] focus:border-[#B89455] focus:outline-none focus:ring-2 focus:ring-[#B89455]/25 sm:text-[14px]" />
              {input.trim() ? (
                <button type="submit" aria-label={t.send}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#59483B] text-white transition hover:bg-[#4a3c31] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#59483B]">
                  <Send size={17} className={isRtl ? '-scale-x-100' : ''} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" onClick={() => withMic('record', startRecording)} aria-label={vt.record} title={vt.record}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#8F6F3C] text-white shadow-[0_4px_12px_rgba(143,111,60,.3)] transition hover:bg-[#7c5f33] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8F6F3C]">
                  <Mic size={18} aria-hidden="true" />
                </button>
              )}
            </div>
            )}
            <div className="mt-1.5 flex justify-center">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7d6c5e] hover:text-[#1d7a46]">
                <WhatsAppIcon className="h-3.5 w-3.5" />{t.whatsapp}
              </a>
            </div>
          </form>
        </section>
      )}
      {callOverlay}
    </div>
  );
}
