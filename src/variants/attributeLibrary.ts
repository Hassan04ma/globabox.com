/** Attributs préinstallés. L'administrateur peut en créer d'autres sans modifier le code (Produits › Attributs). */
import { slugify, type AttributeOption, type FieldType, type L10n, type LibraryAttribute } from './types';

const t = (s: string): L10n => { const [fr, ar, en] = s.split('|'); return { fr, ar: ar || fr, en: en || fr }; };
const opts = (s: string): AttributeOption[] => s ? s.split(';').map(x => { const label = t(x.trim()); return { id: slugify(label.fr), label }; }) : [];
const BAGS = ['sacs', 'portefeuilles', 'women', 'men'], SHOES = ['chaussures', 'sandales'];
const rows: Array<[string, string, FieldType, LibraryAttribute['usage'], string[], string, string?]> = [
  ['couleur', 'Couleur|اللون|Colour', 'color', 'both', ['*'], ''],
  ['taille', 'Taille|المقاس|Size', 'buttons', 'both', ['women', 'men', 'sacs', 'accessoires-mode', 'echarpes', 'bijoux', 'montres', 'lunettes', 'portefeuilles', 'parfums'], ''],
  ['pointure', 'Pointure|مقاس الحذاء|Shoe size', 'buttons', 'both', [...SHOES, 'women', 'men'], ''],
  ['matiere', 'Matière|المادة|Material', 'select', 'both', ['*'], 'Cuir véritable|جلد طبيعي|Genuine leather;Cuir synthétique|جلد صناعي|Faux leather;Daim|شمواه|Suede;Cuir verni|جلد لامع|Patent leather;Cuir grainé|جلد محبب|Grained leather;Toile|قماش|Canvas;Coton|قطن|Cotton;Lin|كتان|Linen;Soie|حرير|Silk;Satin|ساتان|Satin;Laine|صوف|Wool;Cachemire|كشمير|Cashmere;Polyester|بوليستر|Polyester;Nylon|نايلون|Nylon;Viscose|فيسكوز|Viscose;Denim|دنيم|Denim;Velours|مخمل|Velvet;Raphia|رافيا|Raffia;Acier inoxydable|فولاذ مقاوم للصدأ|Stainless steel;Argent 925|فضة 925|925 silver;Plaqué or|مطلي بالذهب|Gold plated;Caoutchouc|مطاط|Rubber'],
  ['marque', 'Marque|العلامة التجارية|Brand', 'text', 'spec', ['*'], ''],
  ['modele', 'Modèle|الموديل|Model', 'buttons', 'both', ['*'], ''],
  ['style', 'Style|الستايل|Style', 'select', 'spec', ['*'], 'Classique|كلاسيكي|Classic;Casual|كاجوال|Casual;Élégant|أنيق|Elegant;Soirée|سهرة|Evening;Sport|رياضي|Sport;Business|عملي|Business;Vintage|عتيق|Vintage;Minimaliste|بسيط|Minimalist'],
  ['motif', 'Motif|النقشة|Pattern', 'select', 'both', ['women', 'men', 'echarpes', 'sacs'], 'Uni|سادة|Plain;Rayé|مخطط|Striped;Carreaux|مربعات|Checked;Floral|أزهار|Floral;Léopard|فهد|Leopard;Monogramme|مونوغرام|Monogram;Géométrique|هندسي|Geometric'],
  ['texture', 'Texture|الملمس|Texture', 'select', 'spec', BAGS, 'Lisse|أملس|Smooth;Grainé|محبب|Grained;Matelassé|مبطن|Quilted;Tressé|مضفر|Woven;Effet crocodile|نقشة تمساح|Crocodile effect'],
  ['finition', 'Finition|اللمسة النهائية|Finish', 'select', 'both', [...BAGS, 'bijoux', 'montres'], 'Mat|مطفي|Matte;Brillant|لامع|Glossy;Satiné|ساتاني|Satin;Verni|ورنيش|Patent;Brossé|مصقول|Brushed'],
  ['dimensions', 'Dimensions|الأبعاد|Dimensions', 'text', 'both', [...BAGS, 'echarpes', 'montres'], ''],
  ['capacite', 'Capacité|السعة|Capacity', 'select', 'both', BAGS, 'A5|A5|A5;A4|A4|A4;Ordinateur 13″|حاسوب 13 بوصة|13″ laptop;Ordinateur 15″|حاسوب 15 بوصة|15″ laptop'],
  ['contenance', 'Contenance|الحجم|Volume', 'buttons', 'both', ['parfums'], '30 ml|30 مل|30 ml;50 ml|50 مل|50 ml;75 ml|75 مل|75 ml;100 ml|100 مل|100 ml;125 ml|125 مل|125 ml;200 ml|200 مل|200 ml'],
  ['parfum', 'Parfum|العطر|Scent', 'buttons', 'both', ['parfums'], 'Boisé|خشبي|Woody;Floral|زهري|Floral;Oriental|شرقي|Oriental;Fruité|فاكهي|Fruity;Frais|منعش|Fresh;Musqué|مسكي|Musky;Vanillé|فانيليا|Vanilla;Oud|عود|Oud'],
  ['poids', 'Poids|الوزن|Weight', 'number', 'both', ['bijoux', 'sacs'], '', 'g'],
  ['longueur', 'Longueur|الطول|Length', 'number', 'both', ['bijoux', 'echarpes', 'women', 'men'], '', 'cm'],
  ['largeur', 'Largeur|العرض|Width', 'number', 'both', ['echarpes', 'accessoires-mode'], '', 'cm'],
  ['fermeture', 'Type de fermeture|نوع الإغلاق|Closure', 'select', 'spec', [...BAGS, ...SHOES], 'Zip|سحاب|Zip;Bouton magnétique|زر مغناطيسي|Magnetic snap;Rabat|غطاء|Flap;Fermoir tournant|قفل دوار|Turn lock;Boucle|إبزيم|Buckle;Lacets|رباط|Laces;Velcro|فيلكرو|Velcro;Sans fermeture|بدون إغلاق|Open'],
  ['couleur-metal', 'Couleur des accessoires métalliques|لون القطع المعدنية|Hardware colour', 'buttons', 'both', [...BAGS, 'accessoires-mode'], 'Doré|ذهبي|Gold tone;Argenté|فضي|Silver tone;Rose gold|ذهبي وردي|Rose gold;Noir|أسود|Black;Bronze|برونزي|Bronze'],
  ['poignee', 'Type de poignée|نوع المقبض|Handle type', 'select', 'spec', BAGS, 'Double poignée|مقبض مزدوج|Double handle;Poignée unique|مقبض واحد|Single handle;Chaîne|سلسلة|Chain;Sans poignée|بدون مقبض|No handle'],
  ['bandouliere', 'Bandoulière|حزام الكتف|Shoulder strap', 'select', 'both', BAGS, 'Amovible|قابل للإزالة|Removable;Fixe|ثابت|Fixed;Réglable|قابل للتعديل|Adjustable;Sans bandoulière|بدون حزام|No strap'],
  ['portefeuille', 'Portefeuille|المحفظة|Wallet', 'buttons', 'both', BAGS, 'Avec portefeuille|مع محفظة|With wallet;Sans portefeuille|بدون محفظة|Without wallet'],
  ['accessoires', 'Accessoires|الإكسسوارات|Accessories', 'buttons', 'both', ['*'], 'Avec accessoires|مع إكسسوارات|With accessories;Sans accessoires|بدون إكسسوارات|Without accessories'],
  ['pack', 'Pack|الباقة|Pack', 'buttons', 'variant', ['*'], 'À l’unité|بالقطعة|Single;Pack de 2|عبوة من 2|Pack of 2;Pack de 3|عبوة من 3|Pack of 3;Coffret|علبة هدية|Gift set'],
  ['quantite', 'Quantité par lot|الكمية في العبوة|Quantity per pack', 'number', 'both', ['*'], ''],
  ['personnalisation', 'Personnalisation|التخصيص|Personalisation', 'boolean', 'both', ['*'], 'Oui|نعم|Yes;Non|لا|No'],
  ['doublure', 'Doublure|البطانة|Lining', 'text', 'spec', BAGS, ''],
  ['semelle', 'Semelle|النعل|Sole', 'select', 'spec', SHOES, 'Caoutchouc|مطاط|Rubber;Cuir|جلد|Leather;EVA|EVA|EVA;TPU|TPU|TPU'],
  ['hauteur-talon', 'Hauteur du talon|علو الكعب|Heel height', 'number', 'both', SHOES, '', 'cm'],
  ['genre', 'Genre|الجنس|Gender', 'select', 'spec', ['*'], 'Femme|نساء|Women;Homme|رجال|Men;Mixte|للجنسين|Unisex;Enfant|أطفال|Kids'],
];
export const BUILTIN_ATTRIBUTES: LibraryAttribute[] = rows.map(([id, name, type, usage, categories, o, unit], i) => ({
  id, name: t(name), type, usage, categories, options: opts(o), ...(unit ? { unit } : {}), order: i, active: true, builtin: true, filterable: ['matiere', 'style', 'motif', 'genre', 'contenance', 'parfum'].includes(id),
}));
/** Attributs recommandés pour une catégorie (les génériques « * » viennent après les spécifiques). */
export const recommendedAttributes = (all: LibraryAttribute[], category: string) => all.filter(a => a.active && a.categories.includes(category)).concat(all.filter(a => a.active && a.categories.includes('*') && !a.categories.includes(category)));
