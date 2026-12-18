import {
  ArrowUpRight, CircleHelp, FileText, House, MapPin, PackageSearch,
  Mail, PhoneCall, RotateCcw, ShieldCheck, ShoppingBag, ShoppingCart, Truck
} from 'lucide-react';
import type { Language } from '../types';
import { ORDER_SUPPORT_NUMBER, WHATSAPP_LINK } from '../data';
import WhatsAppIcon from './WhatsAppIcon';
import { CONTACT_EMAIL, CONTACT_EMAIL_LINK } from '../contactEmail';

interface StoreFooterProps {
  language: Language;
  onHome: () => void;
  onBrowse: () => void;
  onTrack: () => void;
  onCart: () => void;
  onLegal: (tab: string) => void;
}

const messages = {
  fr: {
    tagline:'Le style, dans chaque détail.',
    intro:'Une sélection de sacs, chaussures et accessoires pour elle et lui, avec une expérience d’achat simple au Maroc.',
    policy:'Informations & politiques',about:'À propos de nous',shipping:'Livraison et frais',returns:'Retours & échanges',
    terms:'Conditions de vente',privacy:'Confidentialité',contactPolicy:'Informations de contact',
    shop:'Votre boutique',home:'Accueil',browse:'Tous les produits',track:'Suivre mon colis',cart:'Mon panier',faq:'Questions fréquentes',
    contact:'Contact & assistance',whatsapp:'Écrire sur WhatsApp',call:'Nous appeler',email:'E-mail',
    zone:'Zone de livraison',morocco:'Maroc — disponibilité à confirmer selon la destination',
    notice:'Paiement à la livraison · Frais indiqués avant validation',rights:'Tous droits réservés.'
  },
  ar: {
    tagline:'الأناقة في كل تفصيل.',
    intro:'جلوبابوكس وجهتك المغربية للحقائب والأحذية والإكسسوارات النسائية والرجالية.',
    policy:'السياسات والمعلومات',about:'من نحن',shipping:'سياسة التوصيل',returns:'الإرجاع والتبديل',
    terms:'شروط البيع',privacy:'سياسة الخصوصية',contactPolicy:'معلومات التواصل',
    shop:'التسوق والخدمات',home:'الرئيسية',browse:'جميع المنتجات',track:'تتبع الطرد',cart:'سلة التسوق',faq:'الأسئلة الشائعة',
    contact:'التواصل والمساعدة',whatsapp:'مراسلتنا عبر واتساب',call:'اتصل بنا',email:'البريد الإلكتروني',
    zone:'منطقة التوصيل',morocco:'المغرب — التوصيل حسب توفر الخدمة لعنوانك',
    notice:'الدفع عند الاستلام · مصاريف التوصيل كتظهر قبل التأكيد',rights:'جميع الحقوق محفوظة.'
  },
  en: {
    tagline:'Style in every detail.',
    intro:'A Moroccan fashion destination for bags, shoes and accessories for her and him.',
    policy:'Policies & information',about:'About us',shipping:'Delivery information',returns:'Returns & exchanges',
    terms:'Terms of sale',privacy:'Privacy policy',contactPolicy:'Contact information',
    shop:'Shop & services',home:'Home',browse:'All products',track:'Track my parcel',cart:'My cart',faq:'Frequently asked questions',
    contact:'Contact & support',whatsapp:'Chat on WhatsApp',call:'Call us',email:'Email',
    zone:'Delivery area',morocco:'Morocco — service subject to destination confirmation',
    notice:'Cash on delivery · Delivery fees shown before confirmation',rights:'All rights reserved.'
  }
} as const;

export default function StoreFooter({language,onHome,onBrowse,onTrack,onCart,onLegal}:StoreFooterProps) {
  const c=messages[language];
  const linkClass='group flex w-full items-center gap-2.5 rounded-lg py-2 text-start text-[13px] text-[#5b6875] transition-colors hover:text-[#17283b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#71869a]';
  const iconClass='shrink-0 text-[#71869a] transition-colors group-hover:text-[#17283b]';
  const openFAQ=()=>document.getElementById('faq-section')?.scrollIntoView({behavior:'smooth',block:'start'});
  return (
    <footer className="border-t border-[#e2e7ec] bg-[#f7f9fb] text-[#17283b]" dir={language==='ar'?'rtl':'ltr'}>
      <div className="grid w-full max-w-none gap-10 px-5 pb-12 pt-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.2fr_1fr_1fr_1.15fr] lg:gap-8 lg:px-8">
        <section aria-label="GLOBABOX" className="max-w-sm">
          <div className="mb-4 flex items-center gap-3">
            <img src="/brand/globabox-mark.svg" alt="" className="h-12 w-12 shrink-0 rounded-xl" loading="lazy" />
            <span className="text-[23px] font-black tracking-tight text-[#17283b]">GLOBA<span className="text-[#71869a]">BOX</span></span>
          </div>
          <p className="text-sm font-bold text-[#536a80]">{c.tagline}</p>
          <p className="mt-3 text-[13px] leading-7 text-[#667482]">{c.intro}</p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-lg border border-[#e2e7ec] bg-white px-3 py-2 text-[11px] font-medium text-[#536273]">
            <ShieldCheck size={17} className="shrink-0 text-[#71869a]" />
            {c.notice}
          </div>
        </section>

        {/* Dedicated policy column directly after the brand — never a duplicate link list. */}
        <nav aria-label={c.policy}>
          <h2 className="mb-4 border-b border-[#dfe5eb] pb-3 text-sm font-extrabold text-[#17283b]">{c.policy}</h2>
          <div className="space-y-0.5">
            <button type="button" onClick={()=>onLegal('about')} className={linkClass}><CircleHelp size={17} className={iconClass}/>{c.about}</button>
            <button type="button" onClick={()=>onLegal('delivery')} className={linkClass}><Truck size={17} className={iconClass}/>{c.shipping}</button>
            <button type="button" onClick={()=>onLegal('returns')} className={linkClass}><RotateCcw size={17} className={iconClass}/>{c.returns}</button>
            <button type="button" onClick={()=>onLegal('cgv')} className={linkClass}><FileText size={17} className={iconClass}/>{c.terms}</button>
            <button type="button" onClick={()=>onLegal('privacy')} className={linkClass}><ShieldCheck size={17} className={iconClass}/>{c.privacy}</button>
            <button type="button" onClick={()=>onLegal('contact')} className={linkClass}><PhoneCall size={17} className={iconClass}/>{c.contactPolicy}</button>
          </div>
        </nav>

        <nav aria-label={c.shop}>
          <h2 className="mb-4 border-b border-[#dfe5eb] pb-3 text-sm font-extrabold text-[#17283b]">{c.shop}</h2>
          <div className="space-y-0.5">
            <button type="button" onClick={onHome} className={linkClass}><House size={17} className={iconClass}/>{c.home}</button>
            <button type="button" onClick={onBrowse} className={linkClass}><ShoppingBag size={17} className={iconClass}/>{c.browse}</button>
            <button type="button" onClick={onTrack} className={linkClass}><PackageSearch size={17} className={iconClass}/>{c.track}</button>
            <button type="button" onClick={onCart} className={linkClass}><ShoppingCart size={17} className={iconClass}/>{c.cart}</button>
            <button type="button" onClick={openFAQ} className={linkClass}><CircleHelp size={17} className={iconClass}/>{c.faq}</button>
          </div>
        </nav>

        <section aria-label={c.contact}>
          <h2 className="mb-4 border-b border-[#dfe5eb] pb-3 text-sm font-extrabold text-[#17283b]">{c.contact}</h2>
          <div className="space-y-3">
            <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer"
              className="group flex min-h-[52px] items-center gap-3 rounded-xl border border-[#e2e7ec] bg-white px-4 text-[#17283b] transition hover:border-[#25d366] hover:bg-[#f8fffa]"
              aria-label={c.whatsapp}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#25d366] text-white"><WhatsAppIcon className="h-5 w-5"/></span>
              <span className="min-w-0 flex-1 text-[13px] font-semibold">{c.whatsapp}</span><ArrowUpRight size={16} className="text-[#536273]"/>
            </a>
            <a href={'tel:'+ORDER_SUPPORT_NUMBER}
              className="group flex min-h-[52px] items-center gap-3 rounded-xl border border-[#e2e7ec] bg-white px-4 text-[#17283b] transition hover:border-[#d5e0e9] hover:bg-[#f4f7fa]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eaf2ff] text-[#2878d0]"><PhoneCall size={19}/></span>
              <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#778493]">{c.call}</span><span className="block text-sm font-bold" dir="ltr">{ORDER_SUPPORT_NUMBER}</span></span>
            </a>
            {CONTACT_EMAIL && <a href={CONTACT_EMAIL_LINK} className="group flex min-h-[52px] items-center gap-3 rounded-xl border border-[#e2e7ec] bg-white px-4 text-[#17283b] transition hover:border-[#d5e0e9] hover:bg-[#f4f7fa]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf2f7] text-[#536a80]"><Mail size={19}/></span>
              <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#778493]">{c.email}</span><span dir="ltr" className="block break-all text-[13px] font-bold">{CONTACT_EMAIL}</span></span>
            </a>}
            <div className="flex items-start gap-3 rounded-xl border border-[#e2e7ec] bg-white px-4 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf2f7] text-[#536a80]"><MapPin size={20}/></span>
              <div><p className="text-[12px] font-bold">{c.zone}</p><p className="mt-1 text-xs leading-5 text-[#667482]">{c.morocco}</p></div>
            </div>
          </div>
        </section>
      </div>
      <div className="border-t border-[#e2e7ec] bg-white">
        <div className="flex w-full max-w-none flex-col items-center justify-between gap-2 px-5 py-5 text-center text-xs text-[#778493] sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} GLOBABOX. {c.rights}</p>
          <p>{c.notice}</p>
        </div>
      </div>
    </footer>
  );
}
