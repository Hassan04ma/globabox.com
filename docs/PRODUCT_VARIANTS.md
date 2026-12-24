# Variantes de produits

Un produit parent peut être vendu en plusieurs couleurs, tailles et options. Chaque variante a son SKU, son prix et son stock ; chaque couleur a sa propre galerie.

## Ajouter un produit

1. **Produits → Ajouter un produit**. Saisissez le nom et la catégorie, puis choisissez **Produit avec variantes**.
2. **Couleurs** : cochez seulement les couleurs vendues. Ouvrez chaque couleur et déposez ses photos. La première est la photo principale ; glissez pour réordonner.
3. **Tailles** : choisissez la famille (vêtements, pointures, sacs…) et cochez les tailles vendues, ou ajoutez une série (de 36 à 41 par pas de 1).
4. **Variantes** : cochez les combinaisons réellement disponibles, puis **Créer**. Aucune n'est cochée d'avance.
5. **Prix** et **Stock** : le prix par défaut s'applique à toutes les variantes sans prix propre. Cochez plusieurs variantes pour modifier prix, promotion ou stock d'un coup.
6. **Aperçu** : contrôlez mobile, ordinateur, FR, AR et EN. **Enregistrer le brouillon**.
7. **Informations → Visible dans la boutique**, puis **Enregistrer et publier**. La publication est refusée s'il manque un prix ou une photo pour une couleur active.

### Importer un ZIP organisé par couleur

**Produits → Importer une collection (ZIP)**. Un dossier par couleur, par exemple `1-Bordeaux/01-ensemble.jpg`. L'écran montre la couleur associée à chaque dossier avant l'envoi. `01-ensemble` devient la photo principale, puis `02-porte`, `03-portefeuille`, `04-foulard`. Pour `GLOBABOX-Collection-24.zip`, le nom, la catégorie, le genre et la taille unique sont préremplis ; prix et stock restent à saisir et le produit reste en brouillon.

### Bibliothèques

**Attributs** : couleurs (384 fournies), tailles, attributs personnalisés et guides de tailles par marque. Désactiver une valeur la retire des choix sans toucher aux produits existants. La teinte affichée est une approximation ; la photo fait foi.

## Fonctionnement

| Sujet | Règle |
| --- | --- |
| Prix | Recalculé par le serveur à la commande : promotion active, sinon prix de la variante, sinon prix du produit. |
| Stock | Réservé dans la même transaction que la commande ; la dernière pièce ne peut pas être vendue deux fois. Annulation et retour le libèrent une seule fois. |
| Commande | Photo, couleur, taille, SKU, prix, quantité et options sont copiés dans la commande. Modifier le produit ensuite ne change rien aux anciennes commandes. |
| Galerie | Les photos appartiennent à la couleur, partagées par ses tailles. Une couleur sans photo n'affiche jamais celles d'une autre. |
| Prix d'achat | Jamais envoyé à la boutique ; réservé aux droits `product_costs.view` et `product_costs.edit`. |
| Quantités | Modifiables seulement avec `inventory.adjust`. Une variante réservée ne peut pas être supprimée, seulement masquée. |
| Saisie simultanée | Si une commande arrive pendant l'édition, le serveur refuse l'ancien stock et l'éditeur recalcule la quantité. |
| Lien | `/?product=<id>&variant=<identifiant de la variante>` ; l'URL canonique reste celle du produit. |

Limites : 400 variantes et 4 options par produit. Photos : 30 Mo avant optimisation. Vidéos téléversées : nécessitent R2 ; sinon, lien HTTPS.

## Base de données

Migration `cloudflare/migrations/0003_product_variants.sql`, uniquement additive : `product_variant_config`, `product_variants`, `catalog_library`, `catalog_library_usage`. Aucune table, ligne ou colonne existante n'est modifiée. Le Worker crée aussi ces tables au premier usage. Le stock utilise `inventory_items` et `stock_movements`, avec l'identifiant de la variante.

## Sauvegarde et retour arrière

Avant la mise en production :

```bash
npx wrangler d1 export globabox-db --remote --output sauvegarde-globabox.sql
```

Le fichier contient des données de clients : gardez-le hors du dépôt.

Pour revenir en arrière, repérez la version précédente puis restaurez-la :

```bash
npx wrangler deployments list
```

```bash
npx wrangler rollback
```

Les nouvelles tables sont alors ignorées et peuvent rester. **Avant ce retour, dépubliez les produits à variantes** : l'ancienne version les afficherait comme des produits simples, sans contrôler le stock par variante. Traitez aussi les annulations de commandes à variantes après le retour à la nouvelle version. Ne restaurez la sauvegarde SQL qu'en dernier recours : elle effacerait les commandes reçues depuis.

## Tests

`tests/variantsModel.test.ts`, `tests/variantsEditor.test.ts` et `scripts/test-local-variants.sh` (Worker et D1 locaux : prix serveur, stock, survente, annulation, droits, anciennes commandes).
