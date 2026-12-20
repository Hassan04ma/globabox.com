import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Minus, RotateCcw, Send, ShoppingBag, Eye, Zap, ChevronDown } from 'lucide-react';
import type { CartItem, Language, Product } from '../types';
import { buildWhatsAppUrl } from '../contactConfig';
import WhatsAppIcon from './WhatsAppIcon';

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
interface ChatState { filters?: Record<string, unknown>; productIds: string[] }
interface Msg {
  id: string; role: 'user' | 'assistant'; text: string; time: number;
  products?: AssistantProduct[]; shown?: number; mode?: 'ai' | 'catalog' | 'error' | 'welcome';
  quick?: string[]; handoff?: boolean; dir?: 'rtl' | 'ltr';
}
interface Props {
  language: Language;
  products: Product[];
  selectedProduct: Product | null;
  cart: CartItem[];
  hidden?: boolean;
  onAddToCart: (product: Product, quantity: number, selectedSize?: string, selectedColor?: string) => void;
  onInstantCheckout: (product: Product, quantity: number, selectedSize?: string, selectedColor?: string) => void;
  onOpenProduct: (product: Product) => void;
}

/* ------------------------------------------------------------- copy (UI) */

const UI = {
  fr: {
    title: 'GLOBA AI', subtitle: 'Votre assistant shopping', open: 'Ouvrir GLOBA, votre assistant shopping',
    tooltip: 'Besoin d’un conseil ? Demandez à GLOBA', dismiss: 'Fermer le message',
    online: 'IA en ligne', catalog: 'Mode catalogue', offline: 'Hors ligne', checking: 'Connexion…',
    welcome: 'Bonjour, je suis GLOBA, votre assistant shopping. Dites-moi ce que vous cherchez — un style, une couleur, une taille ou un budget — et je vous propose les articles disponibles du catalogue GLOBABOX.',
    welcomeProduct: 'Bonjour, je suis GLOBA. Je vois que vous regardez « {name} ». Une question sur cet article, ou envie d’alternatives ?',
    placeholder: 'Écrivez votre message…', send: 'Envoyer', newChat: 'Nouvelle conversation', minimize: 'Réduire', close: 'Fermer',
    details: 'Détails', add: 'Ajouter', buy: 'Acheter', more: 'Voir plus', chooseSize: 'Choisissez une taille', chooseColor: 'Choisissez une couleur',
    size: 'Taille', color: 'Couleur', inStock: 'Disponible', limited: 'Stock limité', out: 'Indisponible',
    catalogBadge: 'Résultat de recherche catalogue — l’IA n’est pas disponible pour le moment',
    error: 'Désolé, je n’arrive pas à répondre pour le moment. Réessayez dans un instant ou contactez-nous sur WhatsApp.',
    whatsapp: 'Parler à un conseiller', whatsappMsg: 'Bonjour GLOBABOX, j’ai besoin d’un conseil.', viewing: 'Article consulté',
    quickStart: ['Sacs', 'Parfums', 'Idée cadeau', 'Promotions'], quickProduct: ['Infos sur cet article', 'Articles similaires', 'Livraison'],
    added: 'Ajouté au panier', time: 'fr-MA',
  },
  ar: {
    title: 'GLOBA AI', subtitle: 'المساعد ديالك فالتسوق', open: 'حل GLOBA، المساعد ديالك فالتسوق',
    tooltip: 'محتاج نصيحة؟ سول GLOBA', dismiss: 'سد الرسالة',
    online: 'متصل', catalog: 'وضع الكتالوج', offline: 'غير متصل', checking: 'كيتصل…',
    welcome: 'السلام، أنا GLOBA، المساعد ديالك فالتسوق. قولي شنو كتقلب عليه — ستيل، لون، مقاس ولا ميزانية — ونقترح عليك المنتجات المتوفرة فالكتالوج ديال GLOBABOX.',
    welcomeProduct: 'السلام، أنا GLOBA. كنشوف بلي كتطلع على «{name}». عندك شي سؤال على هاد المنتج ولا بغيتي بدائل؟',
    placeholder: 'كتب الرسالة ديالك…', send: 'صيفط', newChat: 'محادثة جديدة', minimize: 'صغر', close: 'سد',
    details: 'التفاصيل', add: 'زيد للسلة', buy: 'شري دابا', more: 'شوف كثر', chooseSize: 'ختار المقاس', chooseColor: 'ختار اللون',
    size: 'المقاس', color: 'اللون', inStock: 'متوفر', limited: 'كمية محدودة', out: 'غير متوفر',
    catalogBadge: 'نتيجة بحث فالكتالوج — الذكاء الاصطناعي ما متوفرش دابا',
    error: 'سمح لينا، ما قدرتش نجاوب دابا. عاود من بعد شوية ولا تواصل معانا فواتساب.',
    whatsapp: 'هضر مع واحد من الفريق', whatsappMsg: 'السلام GLOBABOX، محتاج نصيحة.', viewing: 'المنتج لي كتشوف',
    quickStart: ['الصاكات', 'العطور', 'فكرة هدية', 'التخفيضات'], quickProduct: ['معلومات على هاد المنتج', 'منتجات مشابهة', 'التوصيل'],
    added: 'تزاد للسلة', time: 'ar-MA',
  },
  en: {
    title: 'GLOBA AI', subtitle: 'Your shopping assistant', open: 'Open GLOBA, your shopping assistant',
    tooltip: 'Need advice? Ask GLOBA', dismiss: 'Dismiss message',
    online: 'AI online', catalog: 'Catalog mode', offline: 'Offline', checking: 'Connecting…',
    welcome: 'Hello, I’m GLOBA, your shopping assistant. Tell me what you’re looking for — a style, colour, size or budget — and I’ll suggest available items from the GLOBABOX catalog.',
    welcomeProduct: 'Hello, I’m GLOBA. I see you’re looking at “{name}”. Any question about it, or would you like alternatives?',
    placeholder: 'Type your message…', send: 'Send', newChat: 'New conversation', minimize: 'Minimize', close: 'Close',
    details: 'Details', add: 'Add to cart', buy: 'Buy now', more: 'Show more', chooseSize: 'Choose a size', chooseColor: 'Choose a colour',
    size: 'Size', color: 'Colour', inStock: 'In stock', limited: 'Limited stock', out: 'Out of stock',
    catalogBadge: 'Catalog search result — AI is not available right now',
    error: 'Sorry, I can’t answer right now. Please try again shortly or contact us on WhatsApp.',
    whatsapp: 'Talk to an advisor', whatsappMsg: 'Hello GLOBABOX, I need some advice.', viewing: 'Viewing',
    quickStart: ['Bags', 'Perfumes', 'Gift ideas', 'Promotions'], quickProduct: ['About this item', 'Similar items', 'Delivery'],
    added: 'Added to cart', time: 'en-GB',
  },
} as const;

const STORAGE_KEY = 'globa_ai_session_v1';
const TOOLTIP_KEY = 'globa_ai_tooltip_dismissed';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const isArabicText = (t: string) => /[\u0600-\u06FF]/.test(t);

/* ------------------------------------------------------------------- icon */

export function GlobaIcon({ className = 'h-7 w-7' }: { className?: string }) {
  // Original mark: a soft shopping bag whose clasp becomes a four-point sparkle.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path d="M8.2 11.5h15.6l-1.2 14.1a2.2 2.2 0 0 1-2.2 2H11.6a2.2 2.2 0 0 1-2.2-2L8.2 11.5Z" fill="#F7F3ED" stroke="#B89455" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12.3 11.5V9.8a3.7 3.7 0 0 1 7.4 0v1.7" stroke="#59483B" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 15.4c.35 1.9 1.05 2.6 2.95 2.95-1.9.35-2.6 1.05-2.95 2.95-.35-1.9-1.05-2.6-2.95-2.95 1.9-.35 2.6-1.05 2.95-2.95Z" fill="#B89455" />
      <path d="M24.6 4.2c.2 1.05.6 1.45 1.65 1.65-1.05.2-1.45.6-1.65 1.65-.2-1.05-.6-1.45-1.65-1.65 1.05-.2 1.45-.6 1.65-1.65Z" fill="#B89455" />
    </svg>
  );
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
  const chip = (active: boolean) => `min-h-8 rounded-full border px-2.5 text-[11px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B89455] ${active ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B] hover:border-[#B89455]'}`;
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
              {p.colors.map(c => <button key={c} type="button" aria-pressed={color === c} className={chip(color === c)} onClick={() => { setColor(c); setHint(''); }}>{c}</button>)}
            </div>
          ) : null}
          {p.sizes?.length ? (
            <div role="group" aria-label={t.size} className="flex flex-wrap gap-1.5">
              {p.sizes.map(s => <button key={s} type="button" aria-pressed={size === s} className={chip(size === s)} onClick={() => { setSize(s); setHint(''); }}>{s}</button>)}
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

/* --------------------------------------------------------------- component */

export default function GlobaAssistant({ language, products, selectedProduct, cart, hidden, onAddToCart, onInstantCheckout, onOpenProduct }: Props) {
  const t = UI[language];
  const isRtl = language === 'ar';
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [state, setState] = useState<ChatState>({ productIds: [] });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'checking' | 'ai' | 'catalog' | 'offline'>('checking');
  const [tooltip, setTooltip] = useState(false);
  const [viewportH, setViewportH] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Restore the session conversation (sessionStorage: cleared when the tab closes).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.messages)) { setMessages(saved.messages.slice(-40)); setState(saved.state || { productIds: [] }); }
    } catch { /* ignore corrupted session */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages: messages.slice(-40), state })); } catch { /* quota */ }
  }, [messages, state]);

  // Small, dismissible welcome tooltip — once, after a short delay, never a popup.
  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(TOOLTIP_KEY) === '1'; } catch { /* private mode */ }
    if (dismissed) return;
    const id = window.setTimeout(() => setTooltip(true), 6000);
    const hide = window.setTimeout(() => setTooltip(false), 16000);
    return () => { window.clearTimeout(id); window.clearTimeout(hide); };
  }, []);
  const dismissTooltip = () => { setTooltip(false); try { localStorage.setItem(TOOLTIP_KEY, '1'); } catch { /* */ } };

  const refreshStatus = useCallback(() => {
    fetch('/api/assistant/status', { headers: { Accept: 'application/json' } })
      .then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
      .then((d: { ai?: boolean }) => setStatus(d.ai ? 'ai' : 'catalog'))
      .catch(() => setStatus('offline'));
  }, []);

  const welcome = useCallback((): Msg => {
    const name = selectedProduct ? (selectedProduct.name[language] || selectedProduct.name.fr) : '';
    return {
      id: uid(), role: 'assistant', time: Date.now(), mode: 'welcome',
      text: selectedProduct ? t.welcomeProduct.replace('{name}', name) : t.welcome,
      quick: [...(selectedProduct ? t.quickProduct : t.quickStart)],
    };
  }, [selectedProduct, language, t]);

  const openPanel = () => {
    dismissTooltip();
    setOpen(true);
    refreshStatus();
    setMessages(prev => prev.length ? prev : [welcome()]);
  };
  const closePanel = useCallback(() => { setOpen(false); window.setTimeout(() => launcherRef.current?.focus(), 0); }, []);
  const newConversation = () => {
    abortRef.current?.abort(); abortRef.current = null;
    setLoading(false); setState({ productIds: [] }); setMessages([welcome()]); setInput('');
    inputRef.current?.focus();
  };

  // Focus, Escape to close, scroll to the latest message.
  useEffect(() => { if (open) window.setTimeout(() => inputRef.current?.focus(), 50); }, [open]);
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

  // Mobile virtual keyboard: size the sheet to the visual viewport.
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => setViewportH(window.innerWidth < 640 ? vv.height : null);
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, [open]);
  // Lock page scroll behind the full-screen mobile sheet.
  useEffect(() => {
    if (!open || window.innerWidth >= 640) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const send = async (raw: string) => {
    const text = raw.trim().slice(0, 500);
    if (!text || loading) return;
    const userMsg: Msg = { id: uid(), role: 'user', text, time: Date.now(), dir: isArabicText(text) ? 'rtl' : 'ltr' };
    const history = messages.filter(m => m.mode !== 'welcome' && m.mode !== 'error').slice(-8).map(m => ({ role: m.role, text: m.text }));
    setMessages(prev => [...prev.map(m => ({ ...m, quick: undefined })), userMsg]);
    setInput('');
    setLoading(true);
    abortRef.current?.abort();
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const timeout = window.setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          message: text, uiLanguage: language, history, state,
          context: {
            productId: selectedProduct?.id,
            cart: cart.map(i => ({ productId: i.product.id, quantity: i.quantity, price: i.product.price, selectedSize: i.selectedSize, selectedColor: i.selectedColor })),
          },
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data: { mode?: string; reply?: string; language?: string; products?: AssistantProduct[]; quickReplies?: string[]; handoff?: boolean; state?: ChatState } = await res.json();
      setStatus(data.mode === 'ai' ? 'ai' : 'catalog');
      setState(data.state || { productIds: [] });
      setMessages(prev => [...prev, {
        id: uid(), role: 'assistant', time: Date.now(), text: String(data.reply || ''), mode: data.mode === 'ai' ? 'ai' : 'catalog',
        products: Array.isArray(data.products) ? data.products : [], shown: 3,
        quick: Array.isArray(data.quickReplies) ? data.quickReplies.slice(0, 3) : [], handoff: !!data.handoff,
        dir: data.language === 'ar' ? 'rtl' : 'ltr',
      }]);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' && abortRef.current !== ctrl) return;
      setStatus(prev => prev === 'checking' ? 'offline' : prev);
      setMessages(prev => [...prev, { id: uid(), role: 'assistant', time: Date.now(), text: t.error, mode: 'error', handoff: true, quick: [text] }]);
    } finally {
      window.clearTimeout(timeout);
      if (abortRef.current === ctrl) setLoading(false);
    }
  };

  const minimizeForStore = () => { if (window.innerWidth < 1024) setOpen(false); };
  const handleAdd = (p: AssistantProduct, size?: string, color?: string) => { onAddToCart(toCartProduct(p, products), 1, size, color); setOpen(false); };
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

  if (hidden) return null;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="globa-ai">
      {/* Launcher: sits beside the WhatsApp button, never on top of it. */}
      {!open && (
        <div className="fixed bottom-5 end-[88px] z-[60] sm:bottom-6 sm:end-[96px]">
          {tooltip && (
            <div role="status" className="globa-fade absolute bottom-[64px] end-0 flex w-max max-w-[230px] items-start gap-2 rounded-2xl border border-[#eadfce] bg-white py-2.5 ps-3.5 pe-2 text-[12.5px] font-medium leading-snug text-[#59483B] shadow-[0_10px_30px_rgba(89,72,59,.14)]">
              <span>{t.tooltip}</span>
              <button type="button" onClick={dismissTooltip} aria-label={t.dismiss} className="-mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#8a7a6c] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          )}
          <button ref={launcherRef} type="button" onClick={openPanel} aria-label={t.open} aria-haspopup="dialog" title={t.title}
            className="group flex h-[54px] w-[54px] items-center justify-center rounded-full border border-[#e3d4bc] bg-white shadow-[0_8px_26px_rgba(89,72,59,.18)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B89455] hover:shadow-[0_12px_32px_rgba(184,148,85,.28)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B89455] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
            <GlobaIcon className="h-7 w-7" />
          </button>
        </div>
      )}

      {open && (
        <section role="dialog" aria-modal="false" aria-label={`${t.title} — ${t.subtitle}`}
          style={viewportH ? { height: viewportH } : undefined}
          className="globa-panel fixed inset-x-0 bottom-0 top-auto z-[95] flex h-[100dvh] flex-col overflow-hidden bg-[#FBF8F3] sm:inset-x-auto sm:bottom-6 sm:end-6 sm:h-[min(680px,calc(100dvh-48px))] sm:w-[400px] sm:rounded-[22px] sm:border sm:border-[#eadfce] sm:shadow-[0_24px_60px_rgba(89,72,59,.22)]">
          {/* Header */}
          <header className="flex items-center gap-3 border-b border-[#eee5d8] bg-white px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#eadfce] bg-[#F7F3ED]"><GlobaIcon className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-wide text-[#59483B]">
                {t.title}
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F3ED] px-2 py-0.5 text-[10.5px] font-semibold tracking-normal text-[#7d6c5e]" role="status">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot}`} aria-hidden="true" />{statusLabel}
                </span>
              </h2>
              <p className="truncate text-[11.5px] text-[#7d6c5e]">{t.subtitle}</p>
            </div>
            <button type="button" onClick={newConversation} aria-label={t.newChat} title={t.newChat} className="flex h-9 w-9 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]"><RotateCcw size={17} aria-hidden="true" /></button>
            <button type="button" onClick={closePanel} aria-label={t.minimize} title={t.minimize} className="hidden h-9 w-9 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455] sm:flex"><Minus size={18} aria-hidden="true" /></button>
            <button type="button" onClick={closePanel} aria-label={t.minimize} title={t.minimize} className="flex h-9 w-9 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455] sm:hidden"><ChevronDown size={20} aria-hidden="true" /></button>
            <button type="button" onClick={() => { setTooltip(false); closePanel(); }} aria-label={t.close} title={t.close} className="flex h-9 w-9 items-center justify-center rounded-full text-[#59483B] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]"><X size={18} aria-hidden="true" /></button>
          </header>

          {selectedProduct && (
            <div className="flex items-center gap-2 border-b border-[#eee5d8] bg-[#F7F3ED] px-4 py-2 text-[11.5px] text-[#59483B]">
              <span className="font-semibold text-[#8F6F3C]">{t.viewing} :</span>
              <span className="truncate">{selectedProduct.name[language] || selectedProduct.name.fr}</span>
            </div>
          )}

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3.5 py-4" aria-live="polite" aria-relevant="additions">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div dir={m.dir || 'auto'}
                  className={`globa-fade max-w-[88%] whitespace-pre-line break-words rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${m.role === 'user'
                    ? 'rounded-ee-md bg-[#59483B] text-white'
                    : 'rounded-es-md border border-[#eee5d8] bg-white text-[#4a3c31] shadow-[0_1px_4px_rgba(89,72,59,.05)]'}`}>
                  {m.text}
                </div>
                {m.mode === 'catalog' && <p className="mt-1 max-w-[88%] text-[10.5px] text-[#8a7a6c]">{t.catalogBadge}</p>}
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
                <time className="mt-1 px-1 text-[10px] text-[#a3968a]" dateTime={new Date(m.time).toISOString()}>{fmtTime(m.time)}</time>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2" role="status" aria-label="…">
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
                <button key={q} type="button" onClick={() => send(q)} dir="auto"
                  className="shrink-0 rounded-full border border-[#e3d4bc] bg-white px-3 py-1.5 text-[12px] font-medium text-[#59483B] hover:border-[#B89455] hover:bg-[#F7F3ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <form onSubmit={e => { e.preventDefault(); send(input); }} className="border-t border-[#eee5d8] bg-white px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
            <div className="flex items-end gap-2">
              <label htmlFor="globa-input" className="sr-only">{t.placeholder}</label>
              <textarea id="globa-input" ref={inputRef} value={input} rows={1} maxLength={500} dir="auto"
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); } }}
                placeholder={t.placeholder}
                className="max-h-28 min-h-[44px] flex-1 resize-none rounded-2xl border border-[#e8dfd1] bg-[#FBF8F3] px-3.5 py-2.5 text-[16px] leading-snug text-[#4a3c31] placeholder:text-[#a3968a] focus:border-[#B89455] focus:outline-none focus:ring-2 focus:ring-[#B89455]/25 sm:text-[14px]" />
              <button type="submit" disabled={!input.trim() || loading} aria-label={t.send}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#59483B] text-white transition hover:bg-[#4a3c31] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#59483B]">
                <Send size={17} className={isRtl ? '-scale-x-100' : ''} aria-hidden="true" />
              </button>
            </div>
            <div className="mt-1.5 flex justify-center">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7d6c5e] hover:text-[#1d7a46]">
                <WhatsAppIcon className="h-3.5 w-3.5" />{t.whatsapp}
              </a>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
