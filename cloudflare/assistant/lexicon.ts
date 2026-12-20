/**
 * Multilingual shopping vocabulary (French, English, Arabic, Moroccan Darija in
 * Arabic and Latin script). Only vocabulary lives here — never products, prices
 * or stock. Categories created later in the admin are discovered from D1.
 */
import { normalize } from './text';

const n = (list: string[]) => [...new Set(list.map(normalize).filter(Boolean))];

/** Keys are the stable storefront department ids used in D1 (src/storefrontDepartments.ts). */
export const CATEGORY_TERMS: Record<string, string[]> = {
  sacs: n(['sac', 'sacs', 'sac a main', 'sac à main', 'sacoche', 'cabas', 'pochette', 'clutch', 'tote', 'bag', 'bags', 'handbag', 'handbags', 'purse', 'backpack', 'sac a dos', 'crossbody', 'bandouliere', 'ساك', 'صاك', 'ساكات', 'صاكات', 'شنطه', 'شنط', 'حقيبه', 'حقائب', 'جزدان', 'sak', 'sakat', 'sacat', 'chanta']),
  chaussures: n(['chaussure', 'chaussures', 'basket', 'baskets', 'sneaker', 'sneakers', 'escarpin', 'escarpins', 'talon', 'talons', 'bottes', 'bottines', 'boots', 'mocassin', 'mocassins', 'sabot', 'sabots', 'clog', 'clogs', 'derby', 'shoe', 'shoes', 'heels', 'loafers', 'سباط', 'صباط', 'سبابط', 'صبابط', 'حذاء', 'احذيه', 'كوتشي', 'سبرديله', 'سبادري', 'كعب', 'sbat', 'sbabet', 'sabat', 'sbrdila', 'sebrdila', 'sabrdila', 'kotchi', 'spadri']),
  sandales: n(['sandale', 'sandales', 'sandal', 'sandals', 'mule', 'mules', 'claquette', 'claquettes', 'tong', 'tongs', 'flip flop', 'flip flops', 'slides', 'nu pieds', 'صندال', 'صنداله', 'صندل', 'صنادل', 'شلاكه', 'شلايك', 'نعاله', 'sandala', 'sandal', 'chlaka', 'chlayk', 'claquita']),
  echarpes: n(['echarpe', 'écharpe', 'echarpes', 'foulard', 'foulards', 'chale', 'châle', 'etole', 'scarf', 'scarves', 'shawl', 'hijab', 'فولار', 'شال', 'وشاح', 'اوشحه', 'كاشكول', 'حجاب', 'ايشارب', 'foulara', 'kachkol', 'icharb']),
  lunettes: n(['lunette', 'lunettes', 'lunettes de soleil', 'solaire', 'glasses', 'sunglasses', 'eyewear', 'نظاره', 'نظارات', 'نضاضر', 'نظاظر', 'ندادر', 'لوناط', 'nadadr', 'ndader', 'lunet']),
  montres: n(['montre', 'montres', 'watch', 'watches', 'ساعه', 'ساعات', 'مكانه', 'ماكانا', 'magana', 'mgana', 'montra']),
  portefeuilles: n(['portefeuille', 'portefeuilles', 'porte monnaie', 'porte cartes', 'porte carte', 'wallet', 'wallets', 'card holder', 'محفظه', 'محافظ', 'بزطام', 'بزاطم', 'bztam', 'beztam', 'portfeuille']),
  bijoux: n(['bijou', 'bijoux', 'bracelet', 'bracelets', 'collier', 'colliers', 'bague', 'bagues', 'boucles d oreilles', 'boucle', 'pendentif', 'jewelry', 'jewellery', 'necklace', 'ring', 'rings', 'earrings', 'مجوهرات', 'خاتم', 'خواتم', 'سلسله', 'سنسله', 'دبلج', 'دبالج', 'خرصه', 'خراص', 'حلق', 'bijou', 'khatem', 'snsla', 'dbalj']),
  parfums: n(['parfum', 'parfums', 'eau de parfum', 'eau de toilette', 'fragrance', 'fragrances', 'perfume', 'perfumes', 'cologne', 'عطر', 'عطور', 'ريحه', 'برفان', 'parfan', '3tr', 'l3tr', 'ri7a', 'riha']),
  'accessoires-mode': n(['accessoire', 'accessoires', 'accessory', 'accessories', 'casquette', 'chapeau', 'ceinture', 'ceintures', 'cap', 'hat', 'belt', 'belts', 'اكسسوار', 'اكسسوارات', 'سمطه', 'كاسكيط', 'smta', 'kaskita']),
};

/** Clothing words: mapped to the women/men departments depending on gender. */
export const CLOTHING_TERMS = n(['vetement', 'vêtement', 'vetements', 'robe', 'robes', 'jupe', 'blouse', 'top', 'pantalon', 'jean', 'jeans', 'chemise', 't shirt', 'tshirt', 'veste', 'manteau', 'pull', 'sweat', 'hoodie', 'ensemble', 'abaya', 'caftan', 'kaftan', 'djellaba', 'dress', 'skirt', 'shirt', 'trousers', 'pants', 'jacket', 'coat', 'sweater', 'clothes', 'outfit', 'ملابس', 'حوايج', 'كسوه', 'قفطان', 'تكشيطه', 'جلابه', 'عبايه', 'سروال', 'قميجه', 'تريكو', 'فيستا', 'جاكيط', '7wayj', 'hwayj', 'keswa', 'kaftan', 'jellaba', 'serwal', 'tricot']);

export const GENDER_TERMS: Record<'women' | 'men', string[]> = {
  women: n(['femme', 'femmes', 'feminin', 'féminin', 'dame', 'dames', 'fille', 'filles', 'madame', 'ma femme', 'epouse', 'ma copine', 'ma mere', 'ma soeur', 'women', 'woman', 'womens', 'lady', 'ladies', 'female', 'girl', 'girls', 'wife', 'girlfriend', 'mother', 'mom', 'sister', 'نساء', 'نسائي', 'نسائيه', 'للنساء', 'مرا', 'لمرا', 'مراتي', 'مرتي', 'زوجتي', 'بنات', 'لبنات', 'عيالات', 'ليالات', 'امي', 'يما', 'ختي', 'خطيبتي', 'صاحبتي', 'lmra', 'mra', 'mrati', 'bnat', 'lbnat', '3yalat', 'lyalat', 'khti', 'mma', 'yemma']),
  men: n(['homme', 'hommes', 'masculin', 'garcon', 'garçon', 'monsieur', 'mon mari', 'mon pere', 'mon frere', 'mon copain', 'men', 'man', 'mens', 'male', 'boy', 'boys', 'husband', 'boyfriend', 'father', 'dad', 'brother', 'رجال', 'رجالي', 'للرجال', 'راجل', 'راجلي', 'زوجي', 'ولاد', 'بابا', 'ابي', 'خويا', 'خطيبي', 'صاحبي', 'rajel', 'rajli', 'rjal', 'rjel', 'drari', 'khoya', 'baba', 'ouled']),
};

/** Canonical colour → synonyms. Product colour labels are normalized and matched against the same lists. */
export const COLOR_TERMS: Record<string, string[]> = {
  noir: n(['noir', 'noire', 'noirs', 'black', 'كحل', 'كحله', 'كحلين', 'اكحل', 'اسود', 'سوداء', 'سودا', 'k7al', 'k7el', 'k7la', 'khal', 'khel', 'kahla', 'ka7la', 'akhal']),
  blanc: n(['blanc', 'blanche', 'white', 'ivoire', 'ivory', 'ecru', 'cream', 'creme', 'crème', 'بيض', 'بيضه', 'ابيض', 'بيضاء', 'بيضا', 'byed', 'bida', 'bayda', 'abyad', 'abyed']),
  marron: n(['marron', 'brun', 'brown', 'chocolat', 'chocolate', 'cognac', 'tabac', 'قهوي', 'قهويه', 'بني', 'كاكاوي', 'شوكولا', 'kahwi', '9ahwi', 'qahwi', 'ka7wi', 'marron']),
  camel: n(['camel', 'caramel', 'fauve', 'tan', 'كاميل', 'كراميل']),
  beige: n(['beige', 'sable', 'taupe', 'nude', 'بيج', 'bej', 'bij']),
  rouge: n(['rouge', 'red', 'حمر', 'حمره', 'احمر', 'حمراء', '7mer', '7mar', 'hmer', 'hamra', '7amra']),
  bordeaux: n(['bordeaux', 'burgundy', 'wine', 'grenat', 'بوردو', 'خمري', 'bordo']),
  rose: n(['rose', 'pink', 'fuchsia', 'poudre', 'وردي', 'ورديه', 'روز', 'wardi', 'roz']),
  bleu: n(['bleu', 'bleue', 'blue', 'marine', 'navy', 'turquoise', 'ciel', 'زرق', 'زرقه', 'ازرق', 'زرقاء', 'zre9', 'zreq', 'zer9a', 'zar9a', 'azra9']),
  vert: n(['vert', 'verte', 'green', 'kaki', 'khaki', 'olive', 'emeraude', 'خضر', 'خضره', 'اخضر', 'خضراء', 'khder', 'khdar', 'khadra', 'akhdar']),
  gris: n(['gris', 'grise', 'grey', 'gray', 'anthracite', 'رمادي', 'رماديه', 'غري', 'rmadi', 'gri']),
  dore: n(['dore', 'doré', 'doree', 'en or', 'gold', 'golden', 'ذهبي', 'ذهبيه', 'دوري', 'dahabi', 'dhabi', 'dori']),
  argent: n(['argent', 'argente', 'argenté', 'silver', 'فضي', 'فضيه', 'نقره', 'fiddi', 'fdi', 'argenti']),
  jaune: n(['jaune', 'yellow', 'moutarde', 'mustard', 'صفر', 'اصفر', 'صفراء', 'sfer', 'sfar', 'sfra']),
  violet: n(['violet', 'mauve', 'lilas', 'purple', 'lilac', 'موف', 'بنفسجي', 'mov']),
  orange: n(['orange', 'corail', 'coral', 'برتقالي', 'ليموني', 'limouni', 'orangi']),
  multicolore: n(['multicolore', 'imprime', 'imprimé', 'multicolor', 'printed', 'pattern', 'ملون', 'mlwen']),
};

export const OCCASION_TERMS: Record<string, string[]> = {
  soiree: n(['soiree', 'soirée', 'fete', 'fête', 'party', 'evening', 'gala', 'chic', 'elegant', 'élégant', 'حفله', 'سهره', 'شيك', 'chik', 'sahra', 'hafla']),
  mariage: n(['mariage', 'wedding', 'fiancailles', 'henne', 'عرس', 'زفاف', 'خطوبه', 'حنه', '3ers', '3rs', 'khotba']),
  travail: n(['travail', 'bureau', 'professionnel', 'office', 'work', 'business', 'خدمه', 'مكتب', 'khedma', 'khdma', 'lkhedma']),
  quotidien: n(['quotidien', 'tous les jours', 'casual', 'daily', 'everyday', 'كل نهار', 'يومي', 'kol nhar', 'yawmi']),
  ete: n(['ete', 'été', 'plage', 'vacances', 'summer', 'beach', 'holiday', 'صيف', 'بحر', 'بلاج', 'عطله', 'sif', 'b7er', 'bhar', 'plaj']),
  aid: n(['aid', 'aïd', 'eid', 'ramadan', 'عيد', 'العيد', 'رمضان', 'l3id', '3id']),
};

export const GIFT_TERMS = n(['cadeau', 'cadeaux', 'offrir', 'gift', 'gifts', 'present', 'هديه', 'هدايا', 'كادو', 'hdiya', 'hadiya', 'kado', 'cado']);
export const CHEAPER_TERMS = n(['moins cher', 'moins chere', 'moins chers', 'pas cher', 'abordable', 'economique', 'petit prix', 'cheaper', 'cheap', 'less expensive', 'affordable', 'budget', 'ارخص', 'رخيص', 'رخيصه', 'بثمن مناسب', 'حسن ثمن', 'rkhis', 'rkhiss', 'rkhisa', 'arkhas', 'rkhes', 'b taman mzyan']);
export const PRICIER_TERMS = n(['plus cher', 'haut de gamme', 'premium', 'luxe', 'luxueux', 'more expensive', 'luxury', 'high end', 'اغلى', 'غالي', 'فخم', 'فاخر', 'ghali', 'ghla', 'fakher']);
export const SIMILAR_TERMS = n(['similaire', 'similaires', 'pareil', 'comme celui', 'comme celui ci', 'comme ca', 'meme style', 'même style', 'meme genre', 'similar', 'like this', 'like that', 'same style', 'alternative', 'alternatives', 'بحال هاد', 'بحال هادا', 'بحال هادي', 'بحالو', 'بحالها', 'مشابه', 'شبيه', 'بحال هاد الموديل', 'b7al hada', 'bhal hada', 'b7al hadi', 'bhal hadi', 'b7alo', 'bhalo']);
export const COMPARE_TERMS = n(['compare', 'comparer', 'comparaison', 'difference', 'différence', 'versus', 'vs', 'compare them', 'which is better', 'lequel', 'laquelle', 'قارن', 'مقارنه', 'الفرق', 'فرق', 'اشمن وحده', 'شمن واحد', 'achmen', 'chmen', 'lfar9', 'far9', 'l far9']);
export const DISCOUNT_TERMS = n(['promo', 'promos', 'promotion', 'promotions', 'solde', 'soldes', 'reduction', 'réduction', 'remise', 'discount', 'sale', 'deal', 'deals', 'offer', 'offre', 'offres', 'تخفيض', 'تخفيضات', 'برومو', 'صولد', 'عرض', 'عروض', 'tkhfid', 'sold', 'promo']);
export const NEW_TERMS = n(['nouveau', 'nouveaux', 'nouvelle', 'nouveautes', 'nouveautés', 'nouvel arrivage', 'new', 'new arrivals', 'latest', 'جديد', 'جداد', 'الجديد', 'jdid', 'jdad']);
export const BEST_TERMS = n(['meilleur', 'meilleurs', 'meilleures', 'populaire', 'best', 'best seller', 'best sellers', 'bestseller', 'popular', 'احسن', 'افضل', 'الاكثر مبيعا', 'مزيان', 'ahsan', 'a7san', 'mzyan']);
export const CART_TERMS = n(['panier', 'mon panier', 'cart', 'my cart', 'basket', 'السله', 'سله', 'السلة', 'الباني', 'lpanier', 'panie']);
export const DELIVERY_TERMS = n(['livraison', 'livrer', 'livrez', 'expedition', 'delai', 'délai', 'frais de port', 'delivery', 'deliver', 'shipping', 'ship', 'التوصيل', 'توصيل', 'كتوصلو', 'ليفريزون', 'لافريزون', 'الشحن', 'tawsil', 'twsil', 'livrizon', 'lafrizon']);
export const PAYMENT_TERMS = n(['paiement', 'payer', 'payement', 'carte bancaire', 'payment', 'pay', 'cash', 'cod', 'الدفع', 'نخلص', 'خلاص', 'الخلاص', 'nkhalas', 'khlas', 'lkhlas']);
export const RETURN_TERMS = n(['retour', 'retourner', 'echange', 'échange', 'echanger', 'rembourser', 'remboursement', 'return', 'refund', 'exchange', 'رجوع', 'ترجيع', 'تبديل', 'نبدل', 'نرجع', 'tbdil', 'nbdel', 'nrje3']);
export const HUMAN_TERMS = n(['whatsapp', 'conseiller', 'conseillere', 'humain', 'agent', 'service client', 'human', 'support', 'operator', 'advisor', 'talk to someone', 'chi wa7ed', 'chi wahed', 'nhder', 'nhdar', 'واتساب', 'واتس', 'وتساب', 'شي واحد', 'خدمه الزبناء', 'wats', 'watsap', 'watsapp']);
export const TRACKING_TERMS = n(['suivi', 'suivre', 'ma commande', 'tracking', 'track', 'my order', 'order status', 'تتبع', 'الطلبيه ديالي', 'كوموند', 'commande dyali', 'tatabo3']);
export const GREETING_TERMS = n(['bonjour', 'bonsoir', 'salut', 'coucou', 'hello', 'hi', 'hey', 'salam', 'slm', 'السلام', 'سلام', 'مرحبا', 'اهلا', 'ahlan', 'marhba', 'labas']);
export const MORE_TERMS = n(['autres', 'd autres', 'encore', 'plus d options', 'more', 'other', 'others', 'more options', 'show more', 'خرين', 'اخرين', 'اخرى', 'كثر', 'زيد', 'kter', 'ktar', 'khrin', 'akhrin', 'zid']);
export const PRODUCT_QUESTION_TERMS = n(['info', 'infos', 'information', 'informations', 'details', 'détails', 'detail', 'caracteristiques', 'matiere', 'matière', 'dimensions', 'cet article', 'ce produit', 'ce modele', 'about this', 'about it', 'this item', 'this product', 'material', 'made of', 'معلومات', 'تفاصيل', 'هاد المنتج', 'هاد الموديل', 'هاد الساك', 'المادة', 'الجلد', 'm3lomat', 'ma3lomat', 'tafasil', 'had article', 'had lmodel']);
export const SIZE_KEYWORDS = n(['taille', 'pointure', 'size', 'mesure', 'مقاس', 'المقاس', 'نمره', 'قياس', 'القياس', 'مقياس', 'mqas', 'm9as', 'qyas', '9yas', 'nemra', 'nmra']);
export const LETTER_SIZES = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl', '2xl', '3xl', '4xl'];

/** Words removed before free-text matching (stopwords + intent words). */
export const STOPWORDS = new Set(n([
  'je', 'tu', 'il', 'elle', 'nous', 'vous', 'un', 'une', 'des', 'le', 'la', 'les', 'de', 'du', 'pour', 'avec', 'sans', 'et', 'ou', 'en', 'au', 'aux', 'a', 'à', 'est', 'sont', 'cherche', 'chercher', 'recherche', 'veux', 'voudrais', 'aimerais', 'avez', 'avoir', 'montre', 'montrez', 'moi', 'mon', 'ma', 'mes', 'votre', 'vos', 'ce', 'cet', 'cette', 'quel', 'quelle', 'quels', 'quelles', 'il y a', 'y', 'pas', 'plus', 'moins', 'tres', 'très', 'bien', 'svp', 'stp', 'merci', 'chose', 'quelque', 'article', 'articles', 'produit', 'produits', 'modele', 'modèle', 'dh', 'dhs', 'mad', 'dirham', 'dirhams', 'prix', 'max', 'maximum', 'entre', 'de', 'que', 'qui', 'quoi',
  'i', 'me', 'my', 'you', 'your', 'we', 'a', 'an', 'the', 'of', 'for', 'with', 'and', 'or', 'in', 'on', 'to', 'is', 'are', 'do', 'have', 'has', 'show', 'want', 'need', 'looking', 'find', 'get', 'some', 'something', 'any', 'please', 'under', 'below', 'over', 'above', 'than', 'less', 'more', 'it', 'this', 'that', 'what', 'which', 'product', 'products', 'item', 'items', 'price', 'can', 'could', 'would', 'like', 'between',
  'بغيت', 'بغينا', 'باغي', 'باغيه', 'عندكم', 'عندك', 'كاين', 'كاينه', 'واش', 'شي', 'شنو', 'اش', 'ديال', 'ديالي', 'هاد', 'هادا', 'هادي', 'هادو', 'في', 'من', 'على', 'الى', 'او', 'و', 'ب', 'ل', 'مع', 'اقل', 'اكثر', 'تحت', 'فوق', 'درهم', 'دراهم', 'ثمن', 'بثمن', 'حاجه', 'نشوف', 'وريني', 'ممكن', 'عافاك', 'اريد', 'هل', 'لديكم', 'لدي', 'انا', 'مناسب', 'مناسبه', 'كيفاش', 'بحال', 'شحال',
  'bghit', 'bghina', 'baghi', 'chi', 'wach', 'chno', 'dyal', 'dial', 'dyali', 'kayn', 'kayna', 'hada', 'hadi', 'f', 'fi', 'mn', '3la', 'b', 'l', 'm3a', 'nchouf', 'werini', 'wrini', '3afak', 'afak', '3ndkom', 'andkom', 'taman', 'ch7al', 'chhal',
]));
