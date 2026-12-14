import React from 'react';
import { Truck, ShieldCheck, CheckSquare, Clock, Phone, Send } from 'lucide-react';
import { Language } from '../types';
import { ORDER_SUPPORT_NUMBER, WA_LINK } from '../data';
import WhatsAppIcon from './WhatsAppIcon';
import { FREE_SHIPPING_THRESHOLD_MAD, SHIPPING_FEE_MAD } from '../shared/shipping';

interface DeliveryBannerProps {
  language: Language;
}

export default function DeliveryBanner({ language }: DeliveryBannerProps) {
  const isRtl = language === "ar";

  const content = {
    fr: {
      tag: "LIVRAISON AU MAROC",
      title: "Livraison organisée avec paiement à réception",
      desc: "Les modalités et le délai estimé sont confirmés avec vous avant l’expédition.",
      items: [
        {
          icon: <Clock className="w-5 h-5 text-[#171717] shrink-0" />,
          title: "Délai confirmé selon la destination",
          desc: "Le délai estimé est confirmé avec vous avant l’expédition."
        },
        {
          icon: <Truck className="w-5 h-5 text-[#ea580c] shrink-0" />,
          title: `Livraison gratuite dès ${FREE_SHIPPING_THRESHOLD_MAD} DH`,
          desc: `${SHIPPING_FEE_MAD} DH de livraison pour toute commande inférieure à ${FREE_SHIPPING_THRESHOLD_MAD} DH.`
        },
        {
          icon: <ShieldCheck className="w-5 h-5 text-[#171717] shrink-0" />,
          title: "Paiement à la livraison",
          desc: "Aucun paiement en ligne requis : le règlement se fait à la réception de la commande."
        },
        {
          icon: <Send className="w-5 h-5 text-[#ea580c] shrink-0" />,
          title: "Confirmation par téléphone ou WhatsApp",
          desc: "Après votre commande, notre équipe vous contacte pour confirmer les informations avant expédition."
        }
      ],
      supportLabel: "Support direct par Téléphone & WhatsApp :",
      supportTitle: "CONSEILS OU COMMANDES ?"
    },
    ar: {
      tag: "التوصيل داخل المغرب",
      title: "توصيل داخل المغرب مع الدفع عند الاستلام",
      desc: "كنأكدو معاك تفاصيل التوصيل والمدة المتوقعة حسب المدينة قبل إرسال الطلب.",
      items: [
        {
          icon: <Clock className="w-5 h-5 text-[#171717] shrink-0" />,
          title: "مدة التوصيل حسب المدينة",
          desc: "كنحددو معاك المدة المتوقعة حسب المدينة قبل إرسال الطلب."
        },
        {
          icon: <Truck className="w-5 h-5 text-[#ea580c] shrink-0" />,
          title: `توصيل مجاني ابتداءً من ${FREE_SHIPPING_THRESHOLD_MAD} درهم`,
          desc: `ثمن التوصيل ${SHIPPING_FEE_MAD} درهماً للطلبات أقل من ${FREE_SHIPPING_THRESHOLD_MAD} درهم.`
        },
        {
          icon: <ShieldCheck className="w-5 h-5 text-[#171717] shrink-0" />,
          title: "الدفع عند الاستلام نقداً",
          desc: "لا حاجة للدفع المسبق عبر الإنترنت؛ خلّص نقداً عند استلام الطلب."
        },
        {
          icon: <Send className="w-5 h-5 text-[#ea580c] shrink-0" />,
          title: "تأكيد الطلب عبر الهاتف أو واتساب",
          desc: "بعد الطلب، كيتواصل معاك الفريق عبر الهاتف أو واتساب لتأكيد معلومات التوصيل."
        }
      ],
      supportLabel: "الدعم المباشر عبر الهاتف والواتساب :",
      supportTitle: "استفسار أو طلب مباشر؟"
    },
    en: {
      tag: "DELIVERY ACROSS MOROCCO",
      title: "Delivery Across Morocco, Pay on Receipt",
      desc: "Delivery options and the estimated timing are confirmed with you before dispatch.",
      items: [
        {
          icon: <Clock className="w-5 h-5 text-[#171717] shrink-0" />,
          title: "Timing confirmed by destination",
          desc: "We confirm delivery timings before dispatch."
        },
        {
          icon: <Truck className="w-5 h-5 text-[#ea580c] shrink-0" />,
          title: `Free delivery from ${FREE_SHIPPING_THRESHOLD_MAD} DH`,
          desc: `Delivery costs ${SHIPPING_FEE_MAD} DH for orders below ${FREE_SHIPPING_THRESHOLD_MAD} DH.`
        },
        {
          icon: <ShieldCheck className="w-5 h-5 text-[#171717] shrink-0" />,
          title: "Cash on delivery (COD)",
          desc: "No online payment is required; pay in cash when your order is delivered."
        },
        {
          icon: <Send className="w-5 h-5 text-[#ea580c] shrink-0" />,
          title: "Order confirmation by phone or WhatsApp",
          desc: "Our team contacts you by phone or WhatsApp to confirm order details before dispatch."
        }
      ],
      supportLabel: "Live support via Phone & WhatsApp:",
      supportTitle: "DIRECT ASSISTANCE"
    }
  };

  const current = content[language] || content.fr;

  return (
    <section 
      style={{ direction: isRtl ? 'rtl' : 'ltr' }}
      className="w-full max-w-none px-0 py-4 my-6"
    >
      <div className="bg-[#f5f5f4] text-[#171717] rounded-none sm:rounded-2xl p-6 sm:p-8 md:p-10 shadow-sm border border-[#e7e5e4] relative overflow-hidden">
        
        {/* Subtle glowing backgrounds */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#78716c]/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#78716c]/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left info */}
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-2 bg-[#e7e5e4] text-[#292524] text-[10px] font-black uppercase px-3 py-1 rounded-full tracking-wider border border-[#d6d3d1]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#78716c] animate-pulse"></span>
              <span>{current.tag}</span>
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#171717] tracking-tight leading-tight">
              {current.title}
            </h2>
            <p className="text-xs text-[#292524] leading-relaxed font-sans max-w-md">
              {current.desc}
            </p>

            {/* Support Callout Box */}
            <div className="pt-4 border-t border-[#e7e5e4]">
              <p className="text-[10px] text-[#292524] font-bold uppercase tracking-wider">{current.supportTitle}</p>
              <div className="flex flex-wrap items-center gap-4 mt-2">
                <a 
                  href={`tel:${ORDER_SUPPORT_NUMBER}`}
                  className="flex items-center gap-2 bg-white hover:bg-[#e7e5e4] text-[#171717] px-4 py-2.5 rounded-xl border border-[#e7e5e4] text-xs font-bold font-sans transition-all active:scale-95"
                >
                  <Phone size={14} className="text-[#78716c]" />
                  <span className="font-mono text-sm tracking-wide">{ORDER_SUPPORT_NUMBER}</span>
                </a>
                <a 
                  href={WA_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-emerald-600/90 hover:bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold font-sans transition-all active:scale-95 shadow-md shadow-emerald-950/20"
                >
                  <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                  <span>WhatsApp Live</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Grid of specific conditions from the checklist */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {current.items.map((item, idx) => (
              <div 
                key={idx}
                className="bg-white border border-[#e7e5e4] rounded-2xl p-4 flex gap-3.5 hover:border-[#78716c] hover:bg-[#fafaf9] transition-all duration-300 group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#f5f5f4] border border-[#e7e5e4] flex items-center justify-center text-[#171717] shrink-0 group-hover:bg-[#f5f5f4] group-hover:text-[#ea580c] transition-colors">
                  {item.icon}
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-bold text-[#171717] tracking-tight group-hover:text-[#292524] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-[#292524] leading-normal font-sans font-medium">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

        </div>

      </div>
    </section>
  );
}
