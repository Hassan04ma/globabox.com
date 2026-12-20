/**
 * GLOBA — text normalisation before speech synthesis.
 * Shared by the Worker (Azure neural voices) and the browser fallback (speechSynthesis),
 * so both voices pronounce the brand, prices and sizes the same way.
 *
 * Pronunciation rules:
 *   Arabic voice (Darija/Arabic): Globa = گلوبا, Globabox = گلوبا بوكس
 *   French / English voice:       Globa, Globabox (never upper-case, so never spelled letter by letter)
 *   URLs, domains (globabox.com…) and e-mail addresses are never read aloud.
 */

export type SpeechLang = 'ar' | 'fr' | 'en';

export const BRAND_SPOKEN: Record<SpeechLang, { assistant: string; store: string }> = {
  ar: { assistant: 'گلوبا', store: 'گلوبا بوكس' },
  fr: { assistant: 'Globa', store: 'Globabox' },
  en: { assistant: 'Globa', store: 'Globabox' },
};

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
const EMAIL_RE = /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
const BRAND_DOMAIN = /\b(?:www\.)?globa[\s-]?box\.(?:com|ma|shop|store)\b(?:\/\S*)?/gi;
const DOMAIN_RE = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|ma|net|org|fr|shop|store|io|co)\b(?:\/\S*)?/gi;
// Store before assistant: "GLOBABOX" must not become "Globa" + "BOX".
const STORE_RE = /\bglo-?ba[\s-]?box\b|[گغجك]لوبا\s?بوكس|[ڭݣ]لوبا\s?بوكس/gi;
const ASSISTANT_RE = /\bglo-?ba(?:\s+ai)?\b|[غجك]لوبا|[ڭݣ]لوبا/gi;

const AR_SIZES: Record<string, string> = {
  XXXL: 'تريبل إكس إل', '3XL': 'تريبل إكس إل', XXL: 'دوبل إكس إل', '2XL': 'دوبل إكس إل',
  XL: 'إكس إل', XS: 'إكس إس', S: 'إس', M: 'إم', L: 'إل',
};

/** Prepares a reply for a voice: no URLs, emojis or markdown; brand, prices, sizes and pauses fixed per language. */
export function normalizeForSpeech(input: string, lang: SpeechLang, maxChars = 0): string {
  const brand = BRAND_SPOKEN[lang];
  let t = String(input || '');
  t = t.replace(URL_RE, ' ').replace(EMAIL_RE, ' ')
    .replace(BRAND_DOMAIN, ' ' + brand.store + ' ')
    .replace(DOMAIN_RE, ' ')
    .replace(EMOJI, '')
    .replace(STORE_RE, brand.store)
    .replace(ASSISTANT_RE, brand.assistant);
  // Already-correct Arabic spellings stay; Latin brand in Arabic text gets the Arabic spelling above.

  // Line breaks and list bullets become short pauses instead of being lost or read aloud.
  t = t.replace(/\s*[\r\n]+\s*[•*\-–—]?\s*/g, (m, off) => {
    const prev = t.slice(0, off).trimEnd().slice(-1);
    return /[.!?؟:،,;]/.test(prev) || !prev ? ' ' : (lang === 'ar' ? '، ' : '. ');
  });
  t = t.replace(/\s[—–]\s/g, lang === 'ar' ? '، ' : ', ')
    .replace(/[•*_#`|>~[\]{}]/g, ' ')
    .replace(/\s·\s/g, lang === 'ar' ? '، ' : ', ');

  // Prices: "1 299,00 MAD" / "350DH" → "1299 dirhams" / "350 درهم".
  t = t.replace(/(\d)[.,]00\b/g, '$1')
    .replace(/(\d)[\u00A0\u202F ](\d{3})\b/g, '$1$2');
  const dirham = lang === 'ar' ? 'درهم' : 'dirhams';
  t = t.replace(/(\d)\s*(?:MAD|DHS?|Dhs?|dhs?|dirhams?)\b\.?/g, `$1 ${dirham}`)
    .replace(/\b(?:MAD|DH|DHS)\b/g, dirham);
  if (lang === 'ar') t = t.replace(/(^|[\s(])-(\d+)\s?%/g, '$1تخفيض $2 فالمية').replace(/(\d+)\s?%/g, '$1 فالمية');
  else if (lang === 'fr') t = t.replace(/(^|[\s(])-(\d+)\s?%/g, '$1moins $2 pour cent').replace(/(\d+)\s?%/g, '$1 pour cent');
  else t = t.replace(/(^|[\s(])-(\d+)\s?%/g, '$1$2 percent off').replace(/(\d+)\s?%/g, '$1 percent');

  // Arabic voice: clothing sizes in Latin letters would be read letter by letter in English.
  if (lang === 'ar') t = t.replace(/(^|[\s,،(/])(XXXL|3XL|XXL|2XL|XL|XS|S|M|L)(?=$|[\s,،)./])/g, (_, p, s) => p + AR_SIZES[s]);

  t = t.replace(/\(\s*\)/g, ' ').replace(/\s+([,.!?،؟])/g, '$1').replace(/([,،])\1+/g, '$1').replace(/\s+/g, ' ').trim();
  if (maxChars > 0 && t.length > maxChars) {
    const cut = t.slice(0, maxChars);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('؟ '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    t = end > maxChars * 0.5 ? cut.slice(0, end + 1) : cut;
  }
  return t;
}

/* ------------------------------------------------------------------ Darija in Latin letters */

// Frequent Darija words written in Latin letters → Arabic script, so the Moroccan voice reads them naturally.
const DARIJA_WORDS: Record<string, string> = {
  salam: 'سلام', ana: 'أنا', nta: 'نتا', nti: 'نتي', bghit: 'بغيت', bghiti: 'بغيتي', bghina: 'بغينا', baghi: 'باغي', baghya: 'باغية',
  chi: 'شي', wach: 'واش', wech: 'واش', chno: 'شنو', chnou: 'شنو', achno: 'أشنو', fin: 'فين', dyal: 'ديال', dial: 'ديال', dyali: 'ديالي',
  dyalk: 'ديالك', dyalek: 'ديالك', dyalkom: 'ديالكم', kayn: 'كاين', kayna: 'كاينة', kaynin: 'كاينين', makaynch: 'ماكاينش', hada: 'هادا',
  hadi: 'هادي', hadou: 'هادو', hadu: 'هادو', hahoma: 'هاهوما', hahouma: 'هاهوما', bhal: 'بحال', b7al: 'بحال', mzyan: 'مزيان',
  mzyana: 'مزيانة', zwin: 'زوين', zwina: 'زوينة', bzaf: 'بزاف', chhal: 'شحال', ch7al: 'شحال', wakha: 'واخا', safi: 'صافي', daba: 'دابا',
  bach: 'باش', '3afak': 'عافاك', afak: 'عافاك', ghir: 'غير', walakin: 'ولكن', ila: 'إلا', ta7t: 'تحت', tahat: 'تحت', '3ndna': 'عندنا',
  '3andna': 'عندنا', '3ndkom': 'عندكم', '3andkom': 'عندكم', lon: 'لون', lwan: 'لوان', alwan: 'ألوان', m3ayen: 'معين', mqas: 'مقاس',
  m9as: 'مقاس', mqasat: 'مقاسات', f: 'ف', w: 'و', b: 'ب', mn: 'من', m3a: 'مع', m3ak: 'معاك', '3la': 'على',
  n9der: 'نقدر', nqder: 'نقدر', t9der: 'تقدر', n3awnk: 'نعاونك', n3awnek: 'نعاونك', lyoum: 'ليوم', lyom: 'ليوم', akid: 'أكيد',
  mer7ba: 'مرحبا', merhba: 'مرحبا', bik: 'بيك', '3lik': 'عليك', '3lih': 'عليه', kat9leb: 'كتقلب', katqleb: 'كتقلب', nchouf: 'نشوف',
  nchof: 'نشوف', chouf: 'شوف', rkhis: 'رخيص', ghali: 'غالي', kahla: 'كحلة', k7el: 'كحل', k7al: 'كحل', byed: 'بيض', bida: 'بيضة',
  smhli: 'سمح لي', smhlia: 'سمح ليا', zid: 'زيد', nzid: 'نزيد', tzid: 'تزيد', lpanier: 'السلة', lsla: 'السلة', howa: 'هوا',
  hiya: 'هيا', huma: 'هوما', homa: 'هوما', iyeh: 'إيه', mtwfr: 'متوفر', mtwfra: 'متوفرة', batel: 'باطل', kanwslo: 'كنوصلو', mghrib: 'مغرب', lmghrib: 'المغرب', ga3: 'گاع', nsiftou: 'نصيفطو', commande: 'كوموند',
};

const ARABIZI_MULTI: Array<[RegExp, string]> = [
  [/ch/g, 'ش'], [/sh/g, 'ش'], [/kh/g, 'خ'], [/gh/g, 'غ'], [/ou/g, 'و'], [/dj/g, 'ج'], [/th/g, 'ت'], [/aa/g, 'ا'], [/ee/g, 'ي'], [/oo/g, 'و'],
];
const ARABIZI_SINGLE: Record<string, string> = {
  '2': 'ء', '3': 'ع', '5': 'خ', '7': 'ح', '8': 'ه', '9': 'ق',
  a: 'ا', b: 'ب', c: 'ك', d: 'د', e: '', f: 'ف', g: 'گ', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'ب',
  q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ڤ', w: 'و', x: 'كس', y: 'ي', z: 'ز',
};

function transliterateWord(word: string): string {
  let w = word.toLowerCase();
  for (const [re, ar] of ARABIZI_MULTI) w = w.replace(re, ar);
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    if (c in ARABIZI_SINGLE) {
      // Short vowels inside a word are usually not written in Arabic script.
      if ((c === 'a' || c === 'e') && i > 0 && i < w.length - 1) continue;
      out += ARABIZI_SINGLE[c];
    } else out += c;
  }
  return out;
}

const isDarijaToken = (w: string) => /[a-z][2379]|[2379][a-z]/i.test(w);

/**
 * Best-effort conversion of Darija written in Latin letters to Arabic script for the Moroccan voice.
 * Known Darija words and Arabizi words (with 3/7/9) are converted; French words, product names
 * and numbers stay as they are. Used only when no Arabic-script version of the reply is available.
 */
export function darijaLatinToArabic(text: string): string {
  return String(text || '').replace(/[A-Za-z0-9'’]+/g, raw => {
    const key = raw.toLowerCase().replace(/['’]/g, '');
    if (/^\d+$/.test(key)) return raw;
    if (key.startsWith('l') && key.length > 2 && DARIJA_WORDS[key.slice(1)]) return 'ل' + DARIJA_WORDS[key.slice(1)];
    if (DARIJA_WORDS[key]) return DARIJA_WORDS[key];
    if (isDarijaToken(key)) return transliterateWord(key);
    return raw;
  });
}
