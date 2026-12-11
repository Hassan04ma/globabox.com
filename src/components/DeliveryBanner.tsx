import React from 'react';
import { Truck, ShieldCheck, CheckSquare, Clock, Phone, Send } from 'lucide-react';
import { Language } from '../types';
import { ORDER_SUPPORT_NUMBER, WA_LINK } from '../data';
import WhatsAppIcon from './WhatsAppIcon';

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
          icon: <Clock className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "Délai confirmé selon la destination",
          desc: "Le délai estimé est confirmé avec vous avant l’expédition."
        },
        {
          icon: <Truck className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "Couverture selon la destination",
          desc: "La disponibilité de la livraison est confirmée selon votre destination avant l’expédition."
        },
        {
          icon: <ShieldCheck className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "Paiement à la livraison",
          desc: "Aucun paiement en ligne requis : le règlement se fait à la réception de la commande."
        },
        {
          icon: <Send className="w-5 h-5 text-orange-500 shrink-0" />,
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
          icon: <Clock className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "مدة التوصيل حسب المدينة",
          desc: "كنحددو معاك المدة المتوقعة حسب المدينة قبل إرسال الطلب."
        },
        {
          icon: <Truck className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "التوصيل حسب المدينة",
          desc: "كنأكدو معاك إمكانية التوصيل للمدينة والعنوان ديالك قبل الإرسال."
        },
        {
          icon: <ShieldCheck className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "الدفع عند الاستلام نقداً",
          desc: "لا حاجة للدفع المسبق عبر الإنترنت؛ خلّص نقداً عند استلام الطلب."
        },
        {
          icon: <Send className="w-5 h-5 text-orange-500 shrink-0" />,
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
          icon: <Clock className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "Timing confirmed by destination",
          desc: "We confirm delivery timings before dispatch."
        },
        {
          icon: <Truck className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "Delivery options by destination",
          desc: "Delivery availability is confirmed for your destination before dispatch."
        },
        {
          icon: <ShieldCheck className="w-5 h-5 text-orange-500 shrink-0" />,
          title: "Cash on delivery (COD)",
          desc: "No online payment is required; pay in cash when your order is delivered."
        },
        {
          icon: <Send className="w-5 h-5 text-orange-500 shrink-0" />,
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
      <div className="bg-gradient-to-br from-slate-900 to-[#101D35] text-white rounded-none sm:rounded-2xl p-6 sm:p-8 md:p-10 shadow-xl border border-slate-800 relative overflow-hidden">
        
        {/* Subtle glowing backgrounds */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-orange-600/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left info */}
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-2 bg-orange-600/20 text-orange-400 text-[10px] font-black uppercase px-3 py-1 rounded-full tracking-wider border border-orange-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse"></span>
              <span>{current.tag}</span>
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight">
              {current.title}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed font-sans max-w-md">
              {current.desc}
            </p>

            {/* Support Callout Box */}
            <div className="pt-4 border-t border-slate-800/80">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{current.supportTitle}</p>
              <div className="flex flex-wrap items-center gap-4 mt-2">
                <a 
                  href={`tel:${ORDER_SUPPORT_NUMBER}`}
                  className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white px-4 py-2.5 rounded-xl border border-white/10 text-xs font-bold font-sans transition-all active:scale-95"
                >
                  <Phone size={14} className="text-orange-500" />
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
                className="bg-white/5 border border-white/10 rounded-2xl p-4 flex gap-3.5 hover:border-orange-500/30 hover:bg-white/10 transition-all duration-300 group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#09111F] border border-blue-900/40 flex items-center justify-center text-orange-500 shrink-0 group-hover:bg-orange-500/10 group-hover:text-orange-400 transition-colors">
                  {item.icon}
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-bold text-white tracking-tight group-hover:text-orange-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-normal font-sans font-medium">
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
