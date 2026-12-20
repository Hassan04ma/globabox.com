# Avis clients — GLOBABOX

## Principe
Uniquement de vrais avis. Aucun avis, note, identité ou badge n’est créé par le site.

- **Dépôt** : (1) après livraison, depuis « Suivi de commande » (référence + téléphone) — un avis par produit et par commande ; (2) depuis la fiche produit (référence/téléphone facultatifs).
- **Achat vérifié** : posé uniquement par le serveur quand la référence et le téléphone correspondent à une commande **livrée** contenant le produit. Impossible à forcer depuis le navigateur ou l’admin.
- **Modération** : tout nouvel avis est « En attente » et invisible jusqu’à sa publication dans Admin → Avis clients (Publier / Refuser / Remettre en attente / Supprimer).
- **Note produit** : moyenne et nombre calculés sur les avis publiés uniquement.
- **Page d’accueil** : carrousel juste avant le pied de page, avec les avis publiés « Mis sur l’accueil » (20 maximum). Masqué tant qu’il y en a moins de 3.
- **Photo** : une photo facultative par avis (JPG/PNG/WebP, 750 Ko max), téléversée avec un jeton à usage unique, visible seulement après publication.
- **Confidentialité** : en public, prénom + ville uniquement (pas de téléphone, adresse, nom de famille ni référence de commande).

## Données
Table D1 `product_reviews`, complétée automatiquement au premier appel (colonnes `status`, `featured`, `featured_at`, `city`, `photo_url`, `order_reference`, `product_name`, `moderated_at`, `photo_token`, `source`). Les avis existants restent publiés (`status = approved`). Une copie de sauvegarde `product_reviews_backup_20261220` est créée avant la modification s’il existe déjà des avis.

## API
- Public : `GET /api/products/:id/reviews`, `GET /api/reviews/featured`, `POST /api/products/:id/reviews`, `POST /api/reviews` (commande livrée), `POST /api/reviews/:id/photo` (jeton). Limitation de débit par IP.
- Admin : `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id` (`status`, `featured`), `DELETE /api/admin/reviews/:id`.

## Tests
`bash scripts/test-local-reviews.sh` — Worker + D1 locaux, avis existant conservé, vérification par commande livrée, photo à jeton, modération, notes, seuil d’affichage, limite de 20, confidentialité.
