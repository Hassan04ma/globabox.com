/**
 * GLOBA AI — text utilities shared by the catalog search and the AI layer.
 * Pure functions, no I/O: safe to unit-test and to run in the Worker.
 */

export type ReplyLanguage = 'fr' | 'en' | 'ar' | 'darija_latin';

/** Lowercase, strip accents/harakat, unify Arabic letter forms and digits, keep letters/digits only. */
export function normalize(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640\u0653-\u0655]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0))
    .replace(/(\d)[,.](\d)/g, '$1$2')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const AR_PREFIXES = ['وبال', 'وال', 'بال', 'فال', 'كال', 'لل', 'ال', 'ب', 'ل', 'و', 'ف', 'ك'];
const AR_SUFFIXES = ['ات', 'ين', 'ون', 'ها', 'هم', 'كم', 'نا', 'ه', 'ي', 'ك'];

/** Light stemming: Arabic clitics and Latin plurals, so "بالكحلة" matches "كحل" and "sacs" matches "sac". */
export function tokenVariants(token: string): string[] {
  const out = new Set<string>([token]);
  if (/^[\u0600-\u06FF]/.test(token)) {
    const bases = new Set<string>([token]);
    for (const p of AR_PREFIXES) if (token.startsWith(p) && token.length - p.length >= 2) bases.add(token.slice(p.length));
    for (const b of bases) {
      out.add(b);
      for (const s of AR_SUFFIXES) if (b.endsWith(s) && b.length - s.length >= 2) out.add(b.slice(0, -s.length));
    }
  } else if (/^[a-z]/.test(token) && token.length > 3) {
    if (/[sx]$/.test(token)) out.add(token.slice(0, -1));
    if (token.endsWith('es') && token.length > 4) out.add(token.slice(0, -2));
  }
  return [...out];
}

export class TermIndex {
  readonly text: string;
  readonly padded: string;
  readonly variants: Set<string>;
  readonly tokens: string[];
  constructor(raw: string) {
    this.text = normalize(raw);
    this.padded = ' ' + this.text + ' ';
    this.tokens = this.text ? this.text.split(' ') : [];
    this.variants = new Set(this.tokens.flatMap(tokenVariants));
  }
  /** Term must already be normalized. Multi-word terms match as phrases. */
  has(term: string): boolean {
    if (!term) return false;
    if (term.includes(' ')) return this.padded.includes(' ' + term + ' ');
    return this.variants.has(term);
  }
  hasAny(terms: readonly string[]): string | null {
    for (const t of terms) if (this.has(t)) return t;
    return null;
  }
}

const DARIJA_LATIN = ['bghit', 'bghina', 'baghi', 'bghiti', 'chi', 'wach', 'wech', 'chno', 'chnou', 'achno', 'fin', 'dyal', 'dial', 'dyali', 'kayn', 'kayna', 'kaynin', 'makaynch', 'hada', 'hadi', 'hadou', 'bhal', 'b7al', 'mzyan', 'mzyana', 'zwin', 'zwina', 'bzaf', 'chhal', 'ch7al', 'chal', '3ndkom', '3andkom', 'andkom', 'ndkom', 'salam', 'wakha', 'safi', 'daba', 'lmra', 'mrati', 'rajel', 'rajli', 'bach', 'hit', '3afak', 'afak', 'khoya', 'khti', 'lah', 'smhli', 'kifach', 'ghir', 'walakin', 'ila', 'mafhamtch', 'nchouf', 'nchof', 'ntaa', 'dyalkom', 'rkhis', 'rkhiss', 'ghali', 'k7al', 'k7el', 'khal', 'kahla', 'byed', 'kahwi', '9ahwi', 'hdiya', 'mqas', 'm9as', 'qyas', '9yas'];
const FRENCH = ['je', 'cherche', 'un', 'une', 'pour', 'des', 'le', 'la', 'les', 'vous', 'avez', 'bonjour', 'est', 'moins', 'avec', 'du', 'de', 'mon', 'ma', 'mes', 'quel', 'quelle', 'combien', 'merci', 'voudrais', 'veux', 'montre', 'montrez', 'autre', 'pas', 'cher', 'taille', 'couleur', 'livraison', 'salut', 'oui', 'non', 'et', 'ou', 'en', 'sur'];
const ENGLISH = ['i', 'want', 'show', 'me', 'your', 'do', 'you', 'have', 'under', 'looking', 'for', 'the', 'a', 'an', 'is', 'what', 'which', 'with', 'my', 'best', 'cheaper', 'something', 'please', 'hello', 'hi', 'thanks', 'need', 'size', 'color', 'colour', 'any', 'how', 'much', 'it', 'in', 'yes', 'no', 'and', 'or', 'can', 'delivery'];

/** Darija words that are also common French/English words: weak evidence on their own. */
const DARIJA_AMBIGUOUS = new Set(['fin', 'hit', 'ila', 'lah', 'chal']);

/**
 * Detects the customer's language from the message itself — never from the website's interface language
 * when the message gives a signal. When the message is ambiguous (a number, "ok", a product name), the
 * language already used in the conversation is kept; the interface language is only the last resort.
 * Darija markers weigh more than French words, because Moroccans mix French words into Darija
 * ("bghit un sac noir" is Darija, not French).
 */
export function detectLanguage(message: string, uiLanguage: string, previous?: ReplyLanguage | null): ReplyLanguage {
  const raw = String(message || '');
  const arabicChars = (raw.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (raw.match(/[a-zA-Z]/g) || []).length;
  if (arabicChars > 0 && arabicChars >= latinChars * 0.6) return 'ar';
  const tokens = normalize(raw).split(' ').filter(Boolean);
  let dar = 0, fr = 0, en = 0;
  for (const t of tokens) {
    if (DARIJA_LATIN.includes(t) || /[a-z][379][a-z]|^[379][a-z]{2,}/.test(t)) dar += DARIJA_AMBIGUOUS.has(t) ? 0.34 : 1;
    if (FRENCH.includes(t)) fr++;
    if (ENGLISH.includes(t)) en++;
  }
  if (dar >= 1 && dar * 3 >= Math.max(fr, en)) return 'darija_latin';
  // One or two words ("oui", "merci", "ok", a size) do not switch the conversation's language.
  if (previous && tokens.length <= 2) return previous;
  if (fr > en) return 'fr';
  if (en > fr) return 'en';
  if (fr && en) return previous === 'en' || (!previous && uiLanguage === 'en') ? 'en' : 'fr';
  // No clear signal: keep the conversation's language.
  if (previous) return previous;
  if (uiLanguage === 'ar') return arabicChars ? 'ar' : (latinChars ? 'fr' : 'ar');
  return uiLanguage === 'en' ? 'en' : 'fr';
}

const REPLY_LANGS: readonly ReplyLanguage[] = ['fr', 'en', 'ar', 'darija_latin'];
export const isReplyLanguage = (v: unknown): v is ReplyLanguage => typeof v === 'string' && (REPLY_LANGS as readonly string[]).includes(v);
