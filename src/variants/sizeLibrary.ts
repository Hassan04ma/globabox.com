/** Bibliothèque de tailles GLOBABOX, par famille. Aucune conversion « universelle » entre systèmes : voir les guides des tailles par marque. */
import { slugify, type L10n, type LibrarySize } from './types';

export const SIZE_GROUPS: Array<{ id: string; name: L10n; attr: 'taille' | 'pointure'; prefix: string; suffix: string }> = [
  { id: 'alpha', name: { fr: 'Vêtements XXXS–10XL', ar: 'ملابس XXXS–10XL', en: 'Clothing XXXS–10XL' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'cloth-eu', name: { fr: 'Vêtements EU 28–80', ar: 'ملابس أوروبية 28–80', en: 'Clothing EU 28–80' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'waist', name: { fr: 'Tour de taille W', ar: 'محيط الخصر W', en: 'Waist W' }, attr: 'taille', prefix: 'W', suffix: '' },
  { id: 'length', name: { fr: 'Longueur de jambe L', ar: 'طول الساق L', en: 'Leg length L' }, attr: 'taille', prefix: 'L', suffix: '' },
  { id: 'wl', name: { fr: 'Combinaisons W/L', ar: 'تركيبات W/L', en: 'W/L combinations' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'shoes-eu', name: { fr: 'Chaussures EU', ar: 'أحذية أوروبية', en: 'Shoes EU' }, attr: 'pointure', prefix: '', suffix: '' },
  { id: 'shoes-us', name: { fr: 'Chaussures US', ar: 'أحذية أمريكية', en: 'Shoes US' }, attr: 'pointure', prefix: 'US ', suffix: '' },
  { id: 'shoes-uk', name: { fr: 'Chaussures UK', ar: 'أحذية بريطانية', en: 'Shoes UK' }, attr: 'pointure', prefix: 'UK ', suffix: '' },
  { id: 'shoes-cm', name: { fr: 'Longueur de pied (cm)', ar: 'طول القدم (سم)', en: 'Foot length (cm)' }, attr: 'pointure', prefix: '', suffix: ' cm' },
  { id: 'bags', name: { fr: 'Sacs', ar: 'حقائب', en: 'Bags' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'accessories', name: { fr: 'Accessoires', ar: 'إكسسوارات', en: 'Accessories' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'belts', name: { fr: 'Ceintures (cm)', ar: 'أحزمة (سم)', en: 'Belts (cm)' }, attr: 'taille', prefix: '', suffix: ' cm' },
  { id: 'rings', name: { fr: 'Bagues', ar: 'خواتم', en: 'Rings' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'bracelets', name: { fr: 'Bracelets (cm)', ar: 'أساور (سم)', en: 'Bracelets (cm)' }, attr: 'taille', prefix: '', suffix: ' cm' },
  { id: 'scarves', name: { fr: 'Foulards (dimensions)', ar: 'أوشحة (أبعاد)', en: 'Scarves (dimensions)' }, attr: 'taille', prefix: '', suffix: ' cm' },
  { id: 'watches', name: { fr: 'Montres (boîtier mm)', ar: 'ساعات (قطر مم)', en: 'Watches (case mm)' }, attr: 'taille', prefix: '', suffix: ' mm' },
  { id: 'kids-months', name: { fr: 'Enfants (mois)', ar: 'أطفال (أشهر)', en: 'Kids (months)' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'kids-age', name: { fr: 'Enfants (âge)', ar: 'أطفال (العمر)', en: 'Kids (age)' }, attr: 'taille', prefix: '', suffix: '' },
  { id: 'kids-cm', name: { fr: 'Enfants (stature cm)', ar: 'أطفال (القامة سم)', en: 'Kids (height cm)' }, attr: 'taille', prefix: '', suffix: ' cm' },
  { id: 'volume', name: { fr: 'Contenance (ml)', ar: 'السعة (مل)', en: 'Volume (ml)' }, attr: 'taille', prefix: '', suffix: ' ml' },
  { id: 'weight-g', name: { fr: 'Poids (g)', ar: 'الوزن (غ)', en: 'Weight (g)' }, attr: 'taille', prefix: '', suffix: ' g' },
  { id: 'weight-kg', name: { fr: 'Poids (kg)', ar: 'الوزن (كغ)', en: 'Weight (kg)' }, attr: 'taille', prefix: '', suffix: ' kg' },
  { id: 'custom', name: { fr: 'Personnalisées', ar: 'مخصصة', en: 'Custom' }, attr: 'taille', prefix: '', suffix: '' },
];

const same = (s: string): L10n => ({ fr: s, ar: s, en: s });
const numText = (n: number) => String(Math.round(n * 100) / 100);
/** Série min → max par intervalle ; utilisée par la bibliothèque et par le générateur de l'administration. */
export function sizeSeries(min: number, max: number, step: number, limit = 200): number[] {
  if (![min, max, step].every(Number.isFinite) || step <= 0 || max < min || min < 0) return [];
  const n = Math.floor((max - min) / step + 1e-9) + 1;
  return n > limit ? [] : Array.from({ length: n }, (_, i) => Math.round((min + i * step) * 100) / 100);
}
export const sizeId = (group: string, value: string) => `${group}-${slugify(value.replace(/(\d)[.,](\d)/g, '$1-$2'))}`;
export function seriesSizes(group: string, min: number, max: number, step: number): LibrarySize[] {
  const g = SIZE_GROUPS.find(x => x.id === group); if (!g) return [];
  return sizeSeries(min, max, step).map((n, i) => ({ id: sizeId(group, numText(n)), label: unitLabel(group, `${g.prefix}${numText(n)}${g.suffix}`), group, order: n || i, active: true }));
}
const UNIT_AR: Record<string, string> = { cm: 'سم', mm: 'مم', ml: 'مل', g: 'غ', kg: 'كغ' };
function unitLabel(_group: string, s: string): L10n {
  const m = s.match(/^(.*\d) (cm|mm|ml|g|kg)$/);
  return m ? { fr: s, ar: `${m[1]} ${UNIT_AR[m[2]]}`, en: s } : same(s);
}
const list = (group: string, labels: Array<string | L10n>): LibrarySize[] => labels.map((l, i) => {
  const label = typeof l === 'string' ? unitLabel(group, l) : l;
  return { id: sizeId(group, label.fr), label, group, order: i, active: true };
});
const nums = (group: string, values: number[]) => { const g = SIZE_GROUPS.find(x => x.id === group)!; return list(group, values.map(v => `${g.prefix}${numText(v)}${g.suffix}`)); };
const WL_W = [28, 29, 30, 31, 32, 33, 34, 36, 38, 40], WL_L = [30, 32, 34];

export const BUILTIN_SIZES: LibrarySize[] = [
  ...list('alpha', ['XXXS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL']),
  ...seriesSizes('cloth-eu', 28, 80, 1), ...seriesSizes('waist', 22, 60, 1), ...seriesSizes('length', 26, 40, 1),
  ...list('wl', WL_W.flatMap(w => WL_L.map(l => `W${w} L${l}`))),
  ...seriesSizes('shoes-eu', 15, 55, 0.5), ...seriesSizes('shoes-us', 1, 18, 0.5), ...seriesSizes('shoes-uk', 0.5, 17, 0.5), ...seriesSizes('shoes-cm', 9, 36, 0.5),
  ...list('bags', [same('Nano'), same('Micro'), same('Mini'), { fr: 'Small', ar: 'صغير', en: 'Small' }, { fr: 'Medium', ar: 'متوسط', en: 'Medium' }, { fr: 'Large', ar: 'كبير', en: 'Large' }, same('Maxi'), same('Oversize'), { fr: 'Taille unique', ar: 'مقاس واحد', en: 'One size' }]),
  ...list('accessories', [{ fr: 'Taille unique', ar: 'مقاس واحد', en: 'One size' }, { fr: 'Ajustable', ar: 'قابل للتعديل', en: 'Adjustable' }, { fr: 'Petit', ar: 'صغير', en: 'Small' }, { fr: 'Moyen', ar: 'متوسط', en: 'Medium' }, { fr: 'Grand', ar: 'كبير', en: 'Large' }]),
  ...seriesSizes('belts', 65, 150, 5), ...seriesSizes('rings', 44, 72, 1), ...seriesSizes('bracelets', 14, 24, 0.5),
  ...list('scarves', ['45 × 45 cm', '50 × 50 cm', '70 × 70 cm', '90 × 90 cm', '110 × 110 cm', '120 × 120 cm', '140 × 140 cm', '180 × 70 cm', '180 × 90 cm', '190 × 70 cm', '200 × 70 cm', '200 × 100 cm']),
  ...nums('watches', [22, 24, 26, 28, 30, 32, 34, 36, 38, 39, 40, 41, 42, 43, 44, 45, 46, 48, 50]),
  ...list('kids-months', [{ fr: 'Prématuré', ar: 'خديج', en: 'Premature' }, { fr: 'Naissance', ar: 'حديث الولادة', en: 'Newborn' }, ...['0-1', '1', '3', '6', '9', '12', '18', '24', '36'].map(m => ({ fr: `${m} mois`, ar: `${m} شهر`, en: `${m} months` }))]),
  ...list('kids-age', Array.from({ length: 16 }, (_, i) => ({ fr: `${i + 1} an${i ? 's' : ''}`, ar: `${i + 1} سنة`, en: `${i + 1} year${i ? 's' : ''}` }))),
  ...seriesSizes('kids-cm', 44, 176, 6),
  ...nums('volume', [1, 2, 3, 5, 7, 8, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 120, 125, 150, 175, 200, 225, 250, 300, 400, 500, 750, 1000]),
  ...nums('weight-g', [1, 2, 3, 4, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 125, 150, 200, 250, 300, 400, 500, 750]),
  ...nums('weight-kg', [1, 1.5, 2, 2.5, 3, 5, 10]),
].map(s => ({ ...s, builtin: true }));
