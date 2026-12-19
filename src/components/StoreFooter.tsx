import {
  ArrowUpRight, CircleHelp, FileText, House, MapPin, PackageSearch,
  PhoneCall, RotateCcw, ShieldCheck, ShoppingBag, ShoppingCart, Truck
} from 'lucide-react';
import type { Language } from '../types';
import { ORDER_SUPPORT_NUMBER, WHATSAPP_LINK } from '../data';
import type { SocialLinks } from '../storefrontSettings';
import { FacebookBrandIcon, GmailBrandIcon, GoogleMapsBrandIcon, InstagramBrandIcon, TikTokBrandIcon, WhatsAppBrandIcon, YouTubeBrandIcon, SnapchatBrandIcon, PinterestBrandIcon } from './BrandIcons';
import { CONTACT_EMAIL, CONTACT_EMAIL_LINK } from '../contactEmail';

interface StoreFooterProps {
  language: Language;
  onHome: () => void;
  onBrowse: () => void;
  onTrack: () => void;
  onCart: () => void;
  onLegal: (tab: string) => void;
  social?: SocialLinks;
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
    notice:'Paiement à la livraison · Frais indiqués avant validation',rights:'Tous droits réservés.',follow:'Suivez-nous'
  },
  ar: {
    tagline:'الأناقة في كل تفصيل.',
    intro:'جلوبابوكس وجهتك المغربية للحقائب والأحذية والإكسسوارات النسائية والرجالية.',
    policy:'السياسات والمعلومات',about:'من نحن',shipping:'سياسة التوصيل',returns:'الإرجاع والتبديل',
    terms:'شروط البيع',privacy:'سياسة الخصوصية',contactPolicy:'معلومات التواصل',
    shop:'التسوق والخدمات',home:'الرئيسية',browse:'جميع المنتجات',track:'تتبع الطرد',cart:'سلة التسوق',faq:'الأسئلة الشائعة',
    contact:'التواصل والمساعدة',whatsapp:'مراسلتنا عبر واتساب',call:'اتصل بنا',email:'البريد الإلكتروني',
    zone:'منطقة التوصيل',morocco:'المغرب — التوصيل حسب توفر الخدمة لعنوانك',
    notice:'الدفع عند الاستلام · مصاريف التوصيل تظهر قبل التأكيد',rights:'جميع الحقوق محفوظة.',follow:'تابعونا'
  },
  en: {
    tagline:'Style in every detail.',
    intro:'A Moroccan fashion destination for bags, shoes and accessories for her and him.',
    policy:'Policies & information',about:'About us',shipping:'Delivery information',returns:'Returns & exchanges',
    terms:'Terms of sale',privacy:'Privacy policy',contactPolicy:'Contact information',
    shop:'Shop & services',home:'Home',browse:'All products',track:'Track my parcel',cart:'My cart',faq:'Frequently asked questions',
    contact:'Contact & support',whatsapp:'Chat on WhatsApp',call:'Call us',email:'Email',
    zone:'Delivery area',morocco:'Morocco — service subject to destination confirmation',
    notice:'Cash on delivery · Delivery fees shown before confirmation',rights:'All rights reserved.',follow:'Follow us'
  }
} as const;

export default function StoreFooter({language,onHome,onBrowse,onTrack,onCart,onLegal,social={}}:StoreFooterProps) {
  const c=messages[language];
  const linkClass='group flex w-full items-center gap-2.5 rounded-lg py-1.5 text-start text-[13px] text-[#6b5a4c] transition-colors hover:text-[#59483B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]';
  const iconClass='shrink-0 text-[#B89455]';
  const headingClass='mb-4 border-b border-[#e8dfd1] pb-3 text-[13px] font-semibold uppercase tracking-[.14em] text-[#59483B]';
  const cardClass='group flex min-h-[58px] items-center gap-3 rounded-xl border border-[#e8dfd1] bg-white px-4 py-2.5 text-[#59483B] transition hover:border-[#B89455] hover:shadow-[0_6px_18px_rgba(89,72,59,.08)]';
  const openFAQ=()=>{const el=document.getElementById('faq-section');if(el){el.scrollIntoView({behavior:'smooth',block:'start'});return;}onHome();window.setTimeout(()=>document.getElementById('faq-section')?.scrollIntoView({behavior:'smooth',block:'start'}),350);};
  const socials=[
    {key:'whatsapp',href:social.whatsapp||WHATSAPP_LINK,label:'WhatsApp',Icon:WhatsAppBrandIcon},
    {key:'instagram',href:social.instagram,label:'Instagram',Icon:InstagramBrandIcon},
    {key:'facebook',href:social.facebook,label:'Facebook',Icon:FacebookBrandIcon},
    {key:'tiktok',href:social.tiktok,label:'TikTok',Icon:TikTokBrandIcon},
    {key:'snapchat',href:social.snapchat,label:'Snapchat',Icon:SnapchatBrandIcon},
    {key:'pinterest',href:social.pinterest,label:'Pinterest',Icon:PinterestBrandIcon},
    {key:'youtube',href:social.youtube,label:'YouTube',Icon:YouTubeBrandIcon}
  ].filter(s=>!!s.href);
  return (
    <footer className="gb-store-footer mt-6 border-t border-[#e8dfd1] bg-[#F7F3ED] text-[#59483B]" dir={language==='ar'?'rtl':'ltr'}>
      <div className="mx-auto grid w-full max-w-[1680px] gap-10 px-5 pb-12 pt-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.25fr_1fr_1fr_1.25fr] lg:gap-10 lg:px-10">
        <section aria-label="GLOBABOX" className="max-w-sm">
          <img src="/brand/globabox-logo-tagline.svg" alt="GLOBABOX — Fashion · Beauty · Accessories" width="320" height="76" className="h-auto w-[250px] max-w-full" loading="lazy" />
          <p className="mt-5 font-[var(--font-display)] text-lg text-[#59483B]">{c.tagline}</p>
          <p className="mt-2 text-[13px] leading-7 text-[#6b5a4c]">{c.intro}</p>
          {socials.length>0&&<div className="mt-6">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[.16em] text-[#9c7b43]">{c.follow}</p>
            <div className="flex flex-wrap items-center gap-2.5">
              {socials.map(({key,href,label,Icon})=><a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e8dfd1] bg-white transition hover:-translate-y-0.5 hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89455]"><Icon className="h-6 w-6"/></a>)}
            </div>
          </div>}
        </section>

        <nav aria-label={c.shop}>
          <h2 className={headingClass}>{c.shop}</h2>
          <div className="space-y-0.5">
            <button type="button" onClick={onHome} className={linkClass}><House size={16} className={iconClass}/>{c.home}</button>
            <button type="button" onClick={onBrowse} className={linkClass}><ShoppingBag size={16} className={iconClass}/>{c.browse}</button>
            <button type="button" onClick={onTrack} className={linkClass}><PackageSearch size={16} className={iconClass}/>{c.track}</button>
            <button type="button" onClick={onCart} className={linkClass}><ShoppingCart size={16} className={iconClass}/>{c.cart}</button>
            <button type="button" onClick={openFAQ} className={linkClass}><CircleHelp size={16} className={iconClass}/>{c.faq}</button>
          </div>
        </nav>

        <nav aria-label={c.policy}>
          <h2 className={headingClass}>{c.policy}</h2>
          <div className="space-y-0.5">
            <button type="button" onClick={()=>onLegal('about')} className={linkClass}><CircleHelp size={16} className={iconClass}/>{c.about}</button>
            <button type="button" onClick={()=>onLegal('delivery')} className={linkClass}><Truck size={16} className={iconClass}/>{c.shipping}</button>
            <button type="button" onClick={()=>onLegal('returns')} className={linkClass}><RotateCcw size={16} className={iconClass}/>{c.returns}</button>
            <button type="button" onClick={()=>onLegal('cgv')} className={linkClass}><FileText size={16} className={iconClass}/>{c.terms}</button>
            <button type="button" onClick={()=>onLegal('privacy')} className={linkClass}><ShieldCheck size={16} className={iconClass}/>{c.privacy}</button>
            <button type="button" onClick={()=>onLegal('contact')} className={linkClass}><PhoneCall size={16} className={iconClass}/>{c.contactPolicy}</button>
          </div>
        </nav>

        <section aria-label={c.contact}>
          <h2 className={headingClass}>{c.contact}</h2>
          <div className="space-y-2.5">
            <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={cardClass}>
              <WhatsAppBrandIcon className="h-9 w-9 shrink-0"/>
              <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#7d6c5e]">WhatsApp</span><span className="block text-[13px] font-semibold">{c.whatsapp}</span></span>
              <ArrowUpRight size={16} className="shrink-0 text-[#B89455]"/>
            </a>
            <a href={'tel:'+ORDER_SUPPORT_NUMBER} className={cardClass}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1f8f4e] text-white"><PhoneCall size={18}/></span>
              <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#7d6c5e]">{c.call}</span><span className="block text-sm font-semibold" dir="ltr">{ORDER_SUPPORT_NUMBER}</span></span>
            </a>
            {CONTACT_EMAIL && <a href={CONTACT_EMAIL_LINK} className={cardClass}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#efe8de] bg-white"><GmailBrandIcon className="h-5 w-5"/></span>
              <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#7d6c5e]">{c.email}</span><span dir="ltr" className="block break-all text-[13px] font-semibold">{CONTACT_EMAIL}</span></span>
            </a>}
            {social.maps
              ? <a href={social.maps} target="_blank" rel="noopener noreferrer" className={cardClass}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#efe8de] bg-white"><GoogleMapsBrandIcon className="h-5 w-5"/></span>
                  <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#7d6c5e]">{c.zone}</span><span className="block text-[12px] leading-5">{c.morocco}</span></span>
                  <ArrowUpRight size={16} className="shrink-0 text-[#B89455]"/>
                </a>
              : <div className={cardClass}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F3ED] text-[#B89455]"><MapPin size={18}/></span>
                  <span className="min-w-0 flex-1"><span className="block text-[11px] text-[#7d6c5e]">{c.zone}</span><span className="block text-[12px] leading-5">{c.morocco}</span></span>
                </div>}
          </div>
        </section>
      </div>
      <div className="border-t border-[#e8dfd1] bg-white">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col items-center justify-between gap-2 px-5 py-5 text-center text-xs text-[#7d6c5e] sm:flex-row sm:px-6 lg:px-10">
          <p>© {new Date().getFullYear()} GLOBABOX. {c.rights}</p>
          <p className="flex items-center gap-2"><ShieldCheck size={14} className="text-[#B89455]"/>{c.notice}</p>
        </div>
      </div>
    </footer>
  );
}
