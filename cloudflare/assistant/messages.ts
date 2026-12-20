/**
 * Fixed, factual texts used by the catalog fallback (no AI). Store facts mirror
 * the published FAQ (src/components/FAQSection.tsx) and the server-side COD
 * quote (cloudflare/orderQuote.ts): 35 MAD delivery below 500 MAD, free from 500 MAD.
 */
import type { ReplyLanguage } from './text';
import type { SearchResult } from './catalog';

type Dict = Record<ReplyLanguage, string>;

export const STORE_FACTS = [
  'Payment: cash on delivery only, no online payment required.',
  'Delivery: within Morocco. Fee 35 MAD for orders under 500 MAD; free from 500 MAD. Delivery availability and estimated time are confirmed with the customer before shipping (no fixed delay is published).',
  'Order tracking: customers use "Suivre ma commande" on the website with their order reference, or contact customer service.',
  'Returns/exchanges: no public policy text is available to you — say the team confirms the conditions on WhatsApp.',
  'WhatsApp Business: 0714170976 (a WhatsApp conversation alone is not a registered order).',
  'Physical store location: Agadir, Morocco.',
].join('\n');

export const T: Record<string, Dict> = {
  results: {
    fr: 'Voici les articles du catalogue qui correspondent à votre recherche.',
    en: 'Here are the catalog items that match your search.',
    ar: 'هادو هوما المنتجات لي كتناسب طلبك من الكتالوج.',
    darija_latin: 'Hahoma les articles li kaynin f catalogue w li kaynasbo talab dyalk.',
  },
  relaxed: {
    fr: 'Je n’ai pas trouvé de correspondance exacte ({details}). Voici des alternatives disponibles.',
    en: 'I couldn’t find an exact match ({details}). Here are available alternatives.',
    ar: 'ما لقيتش منتج مطابق بالضبط ({details}). هادي بدائل متوفرة.',
    darija_latin: 'Mal9itch chi article match exact ({details}). Hahoma alternatives disponibles.',
  },
  none: {
    fr: 'Je n’ai trouvé aucun article correspondant dans le catalogue actuel. Vous pouvez reformuler ou demander conseil à notre équipe sur WhatsApp.',
    en: 'I couldn’t find any matching item in the current catalog. You can rephrase or ask our team on WhatsApp.',
    ar: 'ما لقيت حتى منتج مناسب فالكتالوج دابا. تقدر تعاود الصياغة ولا تسول الفريق ديالنا فواتساب.',
    darija_latin: 'Mal9it hta article mnasb f catalogue daba. T9der t3awd tktb b tari9a okhra wla tsowl l’équipe f WhatsApp.',
  },
  clarify: {
    fr: 'Avec plaisir ! Que recherchez-vous : sac, chaussures, parfum, montre, bijoux… ? Vous pouvez aussi préciser un budget.',
    en: 'Happy to help! What are you looking for: a bag, shoes, perfume, a watch, jewelry…? You can also give a budget.',
    ar: 'بكل فرح! شنو كتقلب عليه: ساك، صباط، عطر، ساعة، مجوهرات…؟ وتقدر تحدد الميزانية.',
    darija_latin: 'Mer7ba! Chno kat9leb 3lih: sac, sbat, parfum, montre, bijoux…? T9der tzid lbudget.',
  },
  greeting: {
    fr: 'Bonjour ! Je suis GLOBA, votre assistant shopping GLOBABOX. Que puis-je vous aider à trouver aujourd’hui ?',
    en: 'Hello! I’m GLOBA, your GLOBABOX shopping assistant. What can I help you find today?',
    ar: 'السلام! أنا GLOBA، المساعد ديالك فالتسوق مع GLOBABOX. شنو نقدر نعاونك تلقى اليوم؟',
    darija_latin: 'Salam! Ana GLOBA, l’assistant shopping dyal GLOBABOX. Chno n9der n3awnk tl9a lyoum?',
  },
  delivery: {
    fr: 'Nous livrons partout au Maroc. La livraison coûte 35 DH pour une commande inférieure à 500 DH et elle est offerte à partir de 500 DH. La disponibilité pour votre adresse et le délai estimé vous sont confirmés avant l’expédition.',
    en: 'We deliver within Morocco. Delivery costs 35 MAD for orders under 500 MAD and is free from 500 MAD. Availability for your address and the estimated time are confirmed with you before shipping.',
    ar: 'كنوصلو داخل المغرب. التوصيل بـ35 درهم للطلبات أقل من 500 درهم، ومجاني ابتداءً من 500 درهم. كنأكدو معاك التوصيل للعنوان ديالك والمدة المتوقعة قبل الإرسال.',
    darija_latin: 'Kanwslo f ga3 lmghrib. Livraison b 35 DH ila kant commande ta7t 500 DH, w batel mn 500 DH. Kan2akdo m3ak l3onwan w lmodda 9bel ma nsiftou.',
  },
  payment: {
    fr: 'Le paiement se fait en espèces à la livraison. Aucun paiement en ligne n’est nécessaire.',
    en: 'You pay in cash on delivery. No online payment is required.',
    ar: 'الدفع نقداً عند الاستلام، وما كاين حتى دفع إلكتروني ضروري.',
    darija_latin: 'Lkhlas cash mlli katwslek commande. Ma kayn hta paiement en ligne.',
  },
  returns: {
    fr: 'Pour un échange ou un retour, notre équipe vous confirme les conditions sur WhatsApp. Je vous mets en relation ?',
    en: 'For an exchange or return, our team confirms the conditions on WhatsApp. Shall I connect you?',
    ar: 'بالنسبة للتبديل ولا الرجوع، الفريق ديالنا كيأكد معاك الشروط فواتساب. نوصلك بيهم؟',
    darija_latin: 'Ila bghiti tbdel wla trje3 chi article, l’équipe kat2aked m3ak les conditions f WhatsApp. Nwslek bihom?',
  },
  tracking: {
    fr: 'Pour suivre votre commande, utilisez « Suivre ma commande » sur le site avec votre référence (GB-…) et votre téléphone, ou contactez-nous sur WhatsApp.',
    en: 'To track your order, use “Track my order” on the website with your reference (GB-…) and phone number, or contact us on WhatsApp.',
    ar: 'باش تتبع الطلبية ديالك، استعمل «تتبع الطلب» فالموقع بالمرجع (GB-…) والتيليفون، ولا تواصل معانا فواتساب.',
    darija_latin: 'Bach ttb3 commande dyalk, dkhol l « Suivre ma commande » f site b référence (GB-…) w numéro dyalk, wla tsowlna f WhatsApp.',
  },
  human: {
    fr: 'Bien sûr. Un conseiller GLOBABOX peut vous répondre sur WhatsApp.',
    en: 'Of course. A GLOBABOX advisor can help you on WhatsApp.',
    ar: 'أكيد. واحد من الفريق ديال GLOBABOX يقدر يجاوبك فواتساب.',
    darija_latin: 'Akid. Chi wa7ed mn l’équipe GLOBABOX ijawbek f WhatsApp.',
  },
  cartEmpty: {
    fr: 'Votre panier est vide pour le moment. Voulez-vous que je vous propose quelques idées ?',
    en: 'Your cart is empty for now. Would you like a few ideas?',
    ar: 'السلة ديالك خاوية دابا. بغيتي نقترح عليك شي أفكار؟',
    darija_latin: 'Panier dyalk khawi daba. Bghiti n9tare7 3lik chi idées?',
  },
  cartSummary: {
    fr: 'Votre panier contient {count} article(s) pour {subtotal} MAD. {shipping}',
    en: 'Your cart has {count} item(s) for {subtotal} MAD. {shipping}',
    ar: 'السلة ديالك فيها {count} منتج بـ{subtotal} درهم. {shipping}',
    darija_latin: 'Panier dyalk fih {count} article b {subtotal} DH. {shipping}',
  },
  shippingFree: {
    fr: 'La livraison est offerte.', en: 'Delivery is free.', ar: 'التوصيل مجاني.', darija_latin: 'Livraison batel.',
  },
  shippingPaid: {
    fr: 'Livraison : 35 DH (offerte à partir de 500 DH, il manque {missing} MAD).',
    en: 'Delivery: 35 MAD (free from 500 MAD — {missing} MAD to go).',
    ar: 'التوصيل: 35 درهم (مجاني من 500 درهم، باقي ليك {missing} درهم).',
    darija_latin: 'Livraison: 35 DH (batel mn 500 DH, b9a lik {missing} DH).',
  },
  cartChanged: {
    fr: 'Attention : {names} n’est plus disponible ou son prix a changé. Le total sera recalculé au checkout.',
    en: 'Note: {names} is no longer available or its price changed. The total will be recalculated at checkout.',
    ar: 'انتباه: {names} ما بقاش متوفر ولا الثمن ديالو تبدل. المجموع غادي يتحسب من جديد فالطلب.',
    darija_latin: 'Intibah: {names} ma b9ach disponible wla taman dyalo tbdel. Total ghadi it7seb 3awed f checkout.',
  },
  complementary: {
    fr: 'Ces articles peuvent compléter votre sélection :', en: 'These items could complete your selection:',
    ar: 'هاد المنتجات تقدر تكمل الاختيار ديالك:', darija_latin: 'Hadou ymknlhom ykemlo l’ikhtiyar dyalk:',
  },
  similar: {
    fr: 'Voici des articles similaires disponibles :', en: 'Here are similar available items:',
    ar: 'هادي منتجات مشابهة ومتوفرة:', darija_latin: 'Hahoma articles b7alo w disponibles:',
  },
  similarNone: {
    fr: 'Je n’ai pas trouvé d’article similaire disponible pour le moment.', en: 'I couldn’t find a similar available item right now.',
    ar: 'ما لقيتش منتج مشابه متوفر دابا.', darija_latin: 'Mal9itch chi article b7alo disponible daba.',
  },
  compare: {
    fr: 'Comparaison :', en: 'Comparison:', ar: 'المقارنة:', darija_latin: 'Mo9arana:',
  },
  compareNone: {
    fr: 'Ouvrez ou recherchez d’abord les articles à comparer, puis redemandez-moi.', en: 'First open or search for the items to compare, then ask me again.',
    ar: 'حل ولا قلب على المنتجات لي بغيتي تقارن، ومن بعد عاود سولني.', darija_latin: ' 7el wla 9leb 3la les articles li bghiti t9aren, w 3awed sowlni.',
  },
  productInfo: {
    fr: 'Voici les informations actuelles de cet article.', en: 'Here is the current information for this item.',
    ar: 'هادي المعلومات الحالية ديال هاد المنتج.', darija_latin: 'Hadi les infos dyal had l’article daba.',
  },
  moreNone: {
    fr: 'Je n’ai pas d’autres articles correspondants pour le moment.', en: 'I don’t have other matching items right now.',
    ar: 'ما عنديش منتجات أخرى مناسبة دابا.', darija_latin: 'Ma 3ndich articles khrin mnasbin daba.',
  },
};

const RELAX_LABELS: Record<SearchResult['relaxed'][number], Dict> = {
  size: { fr: 'taille', en: 'size', ar: 'المقاس', darija_latin: 'mqas' },
  color: { fr: 'couleur', en: 'colour', ar: 'اللون', darija_latin: 'lon' },
  budget: { fr: 'budget', en: 'budget', ar: 'الميزانية', darija_latin: 'budget' },
  gender: { fr: 'genre', en: 'gender', ar: 'النوع', darija_latin: 'naw3' },
  category: { fr: 'catégorie', en: 'category', ar: 'القسم', darija_latin: 'catégorie' },
  discount: { fr: 'promotion', en: 'promotion', ar: 'التخفيض', darija_latin: 'promo' },
  new: { fr: 'nouveauté', en: 'new arrival', ar: 'الجديد', darija_latin: 'jdid' },
};

export function relaxedDetails(relaxed: SearchResult['relaxed'], lang: ReplyLanguage): string {
  return relaxed.map(r => RELAX_LABELS[r][lang]).join(', ');
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export const QUICK: Record<string, Record<ReplyLanguage, string[]>> = {
  afterResults: {
    fr: ['Moins cher', 'Autres couleurs', 'Parler à un conseiller'],
    en: ['Something cheaper', 'Other colours', 'Talk to an advisor'],
    ar: ['شي حاجة أرخص', 'ألوان أخرى', 'نهضر مع شي واحد'],
    darija_latin: ['Chi 7aja rkhisa', 'Alwan khrin', 'Nhder m3a chi wa7ed'],
  },
  start: {
    fr: ['Sacs', 'Parfums', 'Idée cadeau', 'Promotions'],
    en: ['Bags', 'Perfumes', 'Gift ideas', 'Promotions'],
    ar: ['الصاكات', 'العطور', 'فكرة هدية', 'التخفيضات'],
    darija_latin: ['Sacat', 'Parfums', 'Idée hdiya', 'Promos'],
  },
};
