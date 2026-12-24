/** Familles de couleurs : séparées de la bibliothèque complète pour ne pas alourdir la boutique. */
import { normName } from './types';

export const COLOR_FAMILIES: Array<{ id: string; fr: string; ar: string; en: string; hex: string }> = [
  { id: 'noir', fr: 'Noirs', ar: 'أسود', en: 'Blacks', hex: '#000000' },
  { id: 'gris', fr: 'Gris', ar: 'رمادي', en: 'Greys', hex: '#808080' },
  { id: 'blanc', fr: 'Blancs', ar: 'أبيض', en: 'Whites', hex: '#FFFFFF' },
  { id: 'beige', fr: 'Beiges', ar: 'بيج', en: 'Beiges', hex: '#D9C3A0' },
  { id: 'marron', fr: 'Marrons', ar: 'بني', en: 'Browns', hex: '#6B4423' },
  { id: 'rouge', fr: 'Rouges', ar: 'أحمر', en: 'Reds', hex: '#B3122E' },
  { id: 'rose', fr: 'Roses', ar: 'وردي', en: 'Pinks', hex: '#F29CB7' },
  { id: 'orange', fr: 'Oranges', ar: 'برتقالي', en: 'Oranges', hex: '#F27A1A' },
  { id: 'jaune', fr: 'Jaunes', ar: 'أصفر', en: 'Yellows', hex: '#F7D117' },
  { id: 'vert', fr: 'Verts', ar: 'أخضر', en: 'Greens', hex: '#1F8A3B' },
  { id: 'bleu', fr: 'Bleus', ar: 'أزرق', en: 'Blues', hex: '#1F5FBF' },
  { id: 'violet', fr: 'Violets', ar: 'بنفسجي', en: 'Purples', hex: '#6A2C91' },
  { id: 'metal', fr: 'Métallisés', ar: 'معدني', en: 'Metallics', hex: '#C9A227' },
  { id: 'motif', fr: 'Multicolores & motifs', ar: 'متعدد الألوان ونقوش', en: 'Multicolour & patterns', hex: '#D0121B' },
];

const KEYS: Array<[string, RegExp]> = [
  ['motif', /multicolore|bicolore|tricolore|imprime|leopard|floral|zebre|python|carreaux|rayures|monogramme|degrade|multicolou?r|متعدد/],
  ['rose', /\brose\b|fuchsia|framboise|corail|saumon|nude rose|\bpink\b|وردي/], ['noir', /noir|black|اسود/], ['gris', /gris|anthracite|graphite|grey|gray|رمادي/],
  ['metal', /dore|argente|cuivre|bronze|metallise|\bor\b|gold|silver|ذهبي|فضي/], ['blanc', /blanc|ivoire|ecru|creme|white|ivory|ابيض/],
  ['beige', /beige|sable|champagne|nude|greige|taupe|\blin\b|vanille|بيج/], ['marron', /marron|chocolat|cafe|espresso|camel|cognac|caramel|noisette|cappuccino|terracotta|acajou|brown|بني/],
  ['rouge', /rouge|bordeaux|burgundy|grenat|\bred\b|احمر/], ['orange', /orange|برتقالي/], ['jaune', /jaune|moutarde|yellow|اصفر/], ['vert', /vert|olive|kaki|emeraude|menthe|green|اخضر/],
  ['bleu', /bleu|marine|turquoise|denim|blue|navy|ازرق/], ['violet', /violet|lavande|lilas|mauve|prune|purple|بنفسجي/],
];
/** Rattache une couleur saisie en texte libre (anciens produits) à une famille ; vide si inconnue. */
export const familyOfName = (name: string) => { const n = normName(name); return KEYS.find(([, re]) => re.test(n))?.[0] || ''; };
