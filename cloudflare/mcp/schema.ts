/** Contrôle des arguments d'un outil d'après son propre schéma publié (sous-ensemble de JSON Schema réellement utilisé). */
export interface Schema {
  type: string | string[]; description?: string; properties?: Record<string, Schema>; required?: string[]; additionalProperties?: boolean; items?: Schema;
  enum?: unknown[]; minimum?: number; maximum?: number; minLength?: number; maxLength?: number; minItems?: number; maxItems?: number; pattern?: string; minProperties?: number;
}
const typeOf = (v: unknown) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v;

/** Retourne la valeur nettoyée ; ajoute une phrase dans `errors` pour chaque champ refusé. */
export function check(s: Schema, v: any, path: string, errors: string[]): any {
  const types = [s.type].flat(), t = typeOf(v), at = path || 'arguments', bad = (m: string) => { if (errors.length < 20) errors.push(`${at} : ${m}`); };
  if (!types.includes(t) && !(t === 'integer' && types.includes('number'))) { bad(`type ${types.join(' ou ')} attendu, ${t} reçu`); return v; }
  if (v === null) return v;
  if (s.enum && !s.enum.includes(v)) bad(`valeurs possibles : ${s.enum.filter(x => x !== null).join(', ')}`);
  if (typeof v === 'string') {
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v)) bad('caractère de contrôle interdit');
    if (s.minLength && v.trim().length < s.minLength) bad('texte vide');
    if (s.maxLength && v.length > s.maxLength) bad(`${s.maxLength} caractères maximum`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) bad('format invalide');
  }
  if (typeof v === 'number') { if (s.minimum !== undefined && v < s.minimum) bad(`minimum ${s.minimum}`); if (s.maximum !== undefined && v > s.maximum) bad(`maximum ${s.maximum}`); }
  if (t === 'array') {
    if (s.minItems && v.length < s.minItems) bad(`au moins ${s.minItems} élément(s)`);
    if (s.maxItems !== undefined && v.length > s.maxItems) { bad(`${s.maxItems} éléments maximum`); return v; }
    return s.items ? v.map((x: any, i: number) => check(s.items!, x, `${path}[${i}]`, errors)) : v;
  }
  if (t === 'object') {
    const out: Record<string, any> = {}, props = s.properties || {};
    for (const [k, x] of Object.entries(v)) {
      const p = Object.hasOwn(props, k) ? props[k] : undefined, sub = path ? `${path}.${k}` : k;
      if (!p) { if (s.additionalProperties === false) { if (errors.length < 20) errors.push(`${sub.slice(0, 80)} : champ inconnu`); } continue; }
      // Beaucoup de modèles envoient null pour « non renseigné » : équivaut à un champ absent, sauf si null a un sens.
      if (x === null && ![p.type].flat().includes('null') && !s.required?.includes(k)) continue;
      out[k] = check(p, x, sub, errors);
    }
    for (const k of s.required || []) if (out[k] === undefined) bad(`champ obligatoire manquant : ${k}`);
    if (s.minProperties && Object.keys(out).length < s.minProperties) bad('aucun champ à modifier');
    return out;
  }
  return v;
}
