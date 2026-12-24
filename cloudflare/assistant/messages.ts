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
  'Returns/exchanges (published policy): if an item arrives damaged, defective or different from the order, the customer contacts customer service with the order reference and photos if needed. Requests are reviewed under the order terms and applicable law. Do not send a parcel back before receiving return instructions. No fixed return window is published.',
  'WhatsApp Business: 0714170976 (a WhatsApp conversation alone is not a registered order).',
  'Physical store location: Agadir, Morocco.',
].join('\n');

export const T: Record<string, Dict> = {
  home: {
    fr: 'C’est fait, je vous ramène à l’accueil.', en: 'Done — taking you back to the home page.',
    ar: 'واخا، رجعتك للصفحة الرئيسية.', darija_latin: 'Wakha, rje3tek l page d’accueil.',
  },
  openCart: {
    fr: 'J’ouvre votre panier.', en: 'Opening your cart.', ar: 'حليت ليك السلة.', darija_latin: 'Hellit lik lpanier.',
  },
  checkout: {
    fr: 'J’ouvre votre panier pour finaliser : vérifiez les articles puis remplissez vos coordonnées. Le prix et le stock sont revérifiés à la validation.',
    en: 'Opening your cart so you can check out: review the items, then fill in your details. Price and stock are re-checked when you confirm.',
    ar: 'حليت ليك السلة باش تكمل الطلب: راجع المنتجات وعمر المعلومات ديالك. الثمن والستوك كيتأكدو من جديد ملي كتأكد.',
    darija_latin: 'Hellit lik lpanier bach tkmel: chouf les articles w 3mmer les infos dyalk. Taman w stock kayt2akdo 3awed mlli kat2aked.',
  },
  trackingOpen: {
    fr: 'J’ouvre le suivi de commande : saisissez votre référence (GB-…) et votre téléphone. Pour votre sécurité, je n’affiche aucune information de commande dans la discussion.',
    en: 'Opening order tracking: enter your reference (GB-…) and your phone number. For your security I never show order details in the chat.',
    ar: 'حليت ليك تتبع الطلب: دخل المرجع (GB-…) ورقم التيليفون ديالك. على قبل الأمان ديالك، ما كنبينش معلومات الطلبية فالمحادثة.',
    darija_latin: 'Hellit lik suivi dyal commande: dkhel référence (GB-…) w numéro dyalk. 3la 9bel sécurité dyalk, ma kanbyench les infos dyal commande f chat.',
  },
  confirmAdd: {
    fr: 'Je peux ajouter « {name} » ({price} MAD) à votre panier. Choisissez les options puis confirmez.',
    en: 'I can add “{name}” ({price} MAD) to your cart. Choose the options, then confirm.',
    ar: 'نقدر نزيد «{name}» ({price} درهم) للسلة. ختار الاختيارات ومن بعد أكد.',
    darija_latin: 'N9der nzid « {name} » ({price} DH) l panier. Khtar options w 2akked.',
  },
  confirmRemove: {
    fr: 'Voulez-vous retirer « {name} » de votre panier ?', en: 'Do you want to remove “{name}” from your cart?',
    ar: 'واش بغيتي تحيد «{name}» من السلة؟', darija_latin: 'Wach bghiti t7ayed « {name} » mn panier?',
  },
  confirmUpdate: {
    fr: 'Passer « {name} » de {from} à {to} article(s) ?', en: 'Change “{name}” from {from} to {to} item(s)?',
    ar: 'نبدل «{name}» من {from} لـ{to}؟', darija_latin: 'Nbdel « {name} » mn {from} l {to}?',
  },
  whichProduct: {
    fr: 'Quel article souhaitez-vous ? Ouvrez-le ou choisissez-le ci-dessous.', en: 'Which item would you like? Open it or pick it below.',
    ar: 'أشمن منتج بغيتي؟ حلو ولا ختارو هنا لتحت.', darija_latin: 'Achmen article bghiti? 7ello wla khtaro hna lte7t.',
  },
  whichCartItem: {
    fr: 'Quel article du panier ? Vous avez : {items}.', en: 'Which cart item? You have: {items}.',
    ar: 'أشمن منتج فالسلة؟ عندك: {items}.', darija_latin: 'Achmen article f panier? 3ndek: {items}.',
  },
  outOfStock: {
    fr: '« {name} » n’est plus disponible pour le moment. Voici des alternatives disponibles.', en: '“{name}” is not available right now. Here are available alternatives.',
    ar: '«{name}» ما بقاش متوفر دابا. هادي بدائل متوفرة.', darija_latin: '« {name} » ma b9ach disponible daba. Hahoma alternatives.',
  },
  outfit: {
    fr: 'Pour compléter ce look, voici des articles disponibles qui s’accordent bien :', en: 'To complete this look, here are available items that go well together:',
    ar: 'باش تكمل هاد اللوك، هادي منتجات متوفرة كيمشيو معاه:', darija_latin: 'Bach tkmel had look, hahoma articles disponibles kimchiw m3ah:',
  },
  outfitNone: {
    fr: 'Ouvrez d’abord un article (ou cherchez-en un), puis je vous propose de quoi l’accorder.', en: 'Open or search for an item first, and I’ll suggest what goes with it.',
    ar: 'حل شي منتج ولا قلب عليه، ومن بعد نقترح عليك شنو يمشي معاه.', darija_latin: '7el chi article wla 9leb 3lih, w n9tare7 3lik chno kimchi m3ah.',
  },
  shown: {
    fr: 'Je l’affiche aussi dans la boutique.', en: 'I’ve also opened it in the store.', ar: 'وحليتها ليك حتى فالموقع.', darija_latin: 'W 7ellitha lik 7ta f site.',
  },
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
    fr: 'Bonjour et bienvenue chez Globabox. Je suis Globa, votre assistante personnelle. Comment puis-je vous aider aujourd’hui ?',
    en: 'Hello and welcome to Globabox. I’m Globa, your personal assistant. How can I help you today?',
    ar: 'السلام عليكم، مرحبا بيك فگلوبا بوكس. أنا گلوبا، المساعدة الذكية ديالك. كيفاش نقدر نعاونك اليوم؟',
    darija_latin: 'Salam 3alikoum, mer7ba bik f Globabox. Ana Globa, lmousa3ida dyalk. Kifach n9der n3awnk lyoum?',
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
    fr: 'Si un article arrive endommagé, défectueux ou différent de votre commande, contactez notre service client avec votre référence (et des photos si besoin). Chaque demande de retour ou d’échange est examinée selon les conditions de la commande ; n’envoyez pas le colis avant d’avoir reçu les instructions.',
    en: 'If an item arrives damaged, defective or different from your order, contact our customer service with your order reference (and photos if needed). Each return or exchange request is reviewed under the order terms; please don’t send the parcel back before receiving instructions.',
    ar: 'إلى وصلك منتج متضرر، فيه عيب ولا مختلف على الطلب، تواصل مع خدمة الزبناء بالمرجع ديال الطلبية (وصور إلى احتاجينا). كنعالجو كل طلب إرجاع ولا تبديل حسب شروط الطلب، وما ترجعش الطرد حتى توصلك التعليمات.',
    darija_latin: 'Ila wslek article mkhser, fih 3ib wla machi howa li tlebti, tsowel service client b référence dyal commande (w tsawer ila khass). Kan3aljo kol demande dyal retour wla échange 7sab conditions; ma trje3ch colis 7ta twslek les instructions.',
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
