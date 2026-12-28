# Genre Homme / Femme, catégories et adresses

## Où est enregistré le genre
- `products.data_json.gender` : `men` ou `women`. Absent = « Genre à vérifier ». Règles partagées : `src/gender.ts`.
- La caractéristique « Genre » (filtre de la boutique, flux Google) est tenue à jour avec lui par `cloudflare/productWrite.ts`.
- Un produit sans genre enregistré n'est classé que par une information explicite : caractéristique « Genre », rayon, sous-catégorie, ou mot homme / femme dans le nom ou les mots-clés. Jamais par la couleur ni la description. « Mixte », « Enfant » ou une contradiction restent à vérifier.
- Mettre en ligne un produit exige un genre (`publish_blocked` / `missing_gender`), dans l'administration comme par le connecteur ChatGPT. Un produit déjà en ligne sans genre reste en ligne et modifiable.

## Classer des produits existants
Administration → Produits → « Genre à vérifier », puis colonne Genre ou « Classer en Homme / Femme » pour une sélection.
`POST /api/admin/products/gender` (droit `products.edit`) :
- `{ "ids": [...], "gender": "men" }` : choix manuel ;
- `{ "auto": true, "dryRun": true }` : liste ce qui serait classé avec certitude, sans rien écrire ; sans `dryRun`, l'enregistre.

Chaque classement copie d'abord l'état précédent dans `product_gender_backup` (migration `0005`, additive). Identifiant, prix, stock, variantes, photos et visibilité ne changent pas.

## Catégories
- Rayons d'origine : `src/storefrontDepartments.ts` ; sous-catégories : `src/storefrontSubcategories.ts`.
- Une catégorie créée dans l'administration est proposée aux clients si « Afficher dans les menus » est coché (`storefront: true`). Ses sous-catégories, et celles ajoutées aux rayons d'origine, sont enregistrées avec elle (`subcategories`). Les anciennes catégories restent masquées.

## Adresses
- `/{fr|ar|en}/{homme|femme}` et `/{langue}/{genre}/{rubrique}` : sacs, portefeuilles, porte-cartes, montres, bracelets, lunettes, chaussures, sandales, foulards, ceintures, bijoux, parfums, accessoires, et les catégories du marchand (`src/navigation.ts`).
- Le Worker sert ces pages avec titre, description, `canonical`, `hreflang` et fil d'Ariane (`cloudflare/storefrontPage.ts`). Une page sans produit est `noindex` et absente des menus et du sitemap ; une rubrique inconnue répond 404.
- `/?category=…` et `/?product=…` restent valables avec les mêmes `canonical`. `/?category=women` et `men` mènent à `/fr/femme` et `/fr/homme`.

## « Vous aimerez aussi »
`src/recommendations.ts` choisit jusqu'à 20 produits publiés du même genre ; `src/components/ProductCarousel.tsx` les fait défiler sans copier de carte.

## Tests
`npx tsx tests/gender.test.ts` et `bash scripts/test-local-gender.sh`.

## Prévisualisations
L’aperçu de branche du Worker `globabox-staging` affiche, en plus des exemples, les produits publiés du site (`PREVIEW_CATALOG_ORIGIN`, lecture seule, commandes fermées). Celui de `globabox-com` ne montre que les exemples : Cloudflare interdit à un Worker de relire son propre domaine. L’administration des deux utilise la base de staging.
