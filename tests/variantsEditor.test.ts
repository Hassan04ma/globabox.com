import assert from 'node:assert/strict';
import { addRows, addValues, comboCount, csvToRows, duplicateRow, fillSkus, keyOf, pending, rebaseStock, removeValue, rowsToCsv, type State } from '../src/variants/editor';
import { emptyConfig, buildPublicVariants } from '../src/variants/model';
import { altFor, COLLECTION_24, groupByFolder } from '../src/variants/collection';
import { BUILTIN_COLORS } from '../src/variants/colorLibrary';
import { BUILTIN_SIZES } from '../src/variants/sizeLibrary';
import { facetsOf, emptyFilters, matchProduct } from '../src/variants/filters';
import { lineKey } from '../src/variants/cart';
import { l10n, COLOR_ATTR } from '../src/variants/types';

const color = (id: string) => { const c = BUILTIN_COLORS.find(x => x.id === id)!; assert.ok(c, id); return { id, label: c.name, hex: c.hex, kind: c.kind, family: c.family }; };
const size = (n: string) => ({ id: 'shoes-eu-' + n, label: l10n(n) });
let s: State = { cfg: { ...emptyConfig(), mode: 'variants' }, rows: [] };
s = addValues(s, COLOR_ATTR, l10n('Couleur'), 'color', [color('noir'), color('beige'), color('noir')]);
assert.equal(s.cfg.axes[0].values.length, 2); assert.equal(s.cfg.colors.length, 2);
assert.equal(pending(s).length, 2);
s = { ...s, rows: addRows(s.rows, [{ couleur: 'noir' }]) }; assert.equal(s.rows[0].isDefault, true);
s.rows[0] = { ...s.rows[0], stock: 7, price: 300 };
// Nouvel axe : la variante existante garde ses données et reçoit la première taille.
s = addValues(s, 'pointure', l10n('Pointure'), 'buttons', [size('38'), size('39')]);
assert.deepEqual(s.rows[0].options, { couleur: 'noir', pointure: 'shoes-eu-38' }); assert.equal(s.rows[0].stock, 7);
assert.equal(comboCount(s.cfg), 4); assert.equal(pending(s).length, 3);
s = { ...s, rows: addRows(s.rows, [{ couleur: 'beige', pointure: 'shoes-eu-39' }]) }; assert.equal(s.rows.filter(r => r.isDefault).length, 1);
const keys = new Set(s.rows.map(keyOf)), withSku = fillSkus(s.cfg, s.rows, keys, 'GB-TEST', false);
assert.equal(new Set(withSku.map(r => r.sku)).size, 2); assert.match(withSku[0].sku, /^GB-TEST-NOIR-38$/);
s = { ...s, rows: withSku };
assert.equal(duplicateRow(s, s.rows[0], { ...s.rows[0].options }), null);
const dup = duplicateRow(s, s.rows[0], { couleur: 'noir', pointure: 'shoes-eu-39' })!; assert.equal(dup.rows[2].stock, 0); assert.equal(dup.rows[2].price, 300); assert.equal(dup.rows[2].sku, '');
// CSV : aller-retour identique, erreurs localisées, valeurs inconnues refusées.
const csv = rowsToCsv(s.cfg, s.rows, false); assert.ok(!csv.includes('prix_achat'));
const back = csvToRows(s.cfg, s.rows, csv, { stock: true, cost: false }); assert.deepEqual(back.errors, []); assert.equal(back.updated, 2); assert.deepEqual(back.rows.map(r => [r.sku, r.price, r.stock]), s.rows.map(r => [r.sku, r.price, r.stock]));
const imp = csvToRows(s.cfg, s.rows, 'Couleur;Pointure;prix;stock\nNoir;38;349,50;9\nBeige;38;320;4\nViolet;38;1;1\nBeige;39;abc;1\nNoir;38;1;1', { stock: false, cost: false });
assert.equal(imp.rows[0].price, 349.5); assert.equal(imp.rows[0].stock, 7, 'sans droit stock, la quantité ne bouge pas'); assert.equal(imp.created, 1);
assert.deepEqual(imp.errors.map(e => [e.line, e.code]), [[4, 'unknown_value'], [5, 'invalid_number'], [6, 'duplicate_line']]);
assert.deepEqual(rebaseStock([{ ...s.rows[0], id: 'v1', stock: 10, stockBefore: 7 }], [{ ...s.rows[0], id: 'v1', stock: 5 }]).map(r => [r.stock, r.stockBefore]), [[8, 5]]);
// Retrait d'une valeur, puis de l'axe entier.
let r = removeValue(s, 'pointure', 'shoes-eu-39'); assert.equal(r.rows.length, 1);
r = removeValue(r, 'pointure', 'shoes-eu-38'); assert.deepEqual(r.rows.map(x => x.options), [{ couleur: 'noir' }]); assert.equal(r.cfg.axes.length, 1);
r = removeValue(r, COLOR_ATTR, 'beige'); assert.equal(r.cfg.colors.length, 1);

// Collection 24 : six dossiers, six couleurs de la bibliothèque, quatre photos dans l'ordre.
const dirs = ['1-Bordeaux', '2-Cognac', '3-Beige', '4-Ivoire', '5-Rose-poudre', '6-Noir'], names = ['04-foulard.jpg', '02-porte.jpg', '01-ensemble.jpg', '03-portefeuille.jpg'];
const files = dirs.flatMap(d => names.map(n => ({ path: `GLOBABOX-Collection-24/${d}/${n}`, file: d + n }))).concat([{ path: '__MACOSX/1-Bordeaux/._01.jpg', file: '' }, { path: 'x/.DS_Store', file: '' }, { path: 'x/lisez-moi.txt', file: '' }]);
const g = groupByFolder(files, BUILTIN_COLORS);
assert.deepEqual(g.folders.map(f => f.colorId), ['bordeaux', 'cognac', 'beige', 'ivoire', 'rose-poudre', 'noir']);
assert.ok(g.folders.every(f => f.files.map(x => x.name[1]).join('') === '1234')); assert.equal(g.other, 1);
assert.equal(altFor(COLLECTION_24.name, color('noir').label, '03-portefeuille.jpg').fr, 'Sac à main élégant avec portefeuille assorti, Noir — détails du portefeuille');
assert.match(altFor(COLLECTION_24.name, color('noir').label, '02-porte.jpg').fr, /porté$/);
assert.ok(COLLECTION_24.test('GLOBABOX-Collection-24.zip')); assert.ok(BUILTIN_SIZES.some(x => x.id === COLLECTION_24.sizeId));

// Filtres : Noir + 39 exige une même variante disponible.
const rows = [['noir', '38', 3], ['noir', '39', 0], ['beige', '39', 4]].map(([c, p, n], i) => ({ ...s.rows[0], id: 'v' + i, sku: 'S' + i, options: { couleur: c as string, pointure: 'shoes-eu-' + p }, stock: n as number, stockBefore: 0, position: i }));
const product: any = { id: 'p', name: l10n('P'), price: 300, category: 'chaussures', inStock: true, variants: buildPublicVariants(s.cfg, rows, { price: 300 }) };
const f = facetsOf([product]), black = f.colors.find(c => c.id === 'noir')!, shoe39 = f.shoes.find(x => x.label.fr === '39')!;
assert.ok(black && shoe39);
assert.equal(matchProduct(product, { ...emptyFilters(), colors: [black.id], shoes: [shoe39.id] }), null);
assert.deepEqual(matchProduct(product, { ...emptyFilters(), colors: [black.id] })?.colorIds, ['noir']);
assert.ok(matchProduct(product, { ...emptyFilters(), shoes: [shoe39.id] }));
// Deux variantes du même produit restent deux lignes de panier distinctes.
assert.notEqual(lineKey({ product, variantId: 'v0' } as any), lineKey({ product, variantId: 'v2' } as any));
console.log('variantsEditor: OK');
