# Vidéos produit — GLOBABOX

## Fonctionnement
- **Admin** (Produits → Ajouter / Modifier → « Photos et vidéos du produit ») : jusqu’à 5 vidéos par produit, MP4 ou WebM, 50 Mo max par fichier. Téléversement direct (ordinateur, glisser-déposer, mobile : galerie ou caméra) avec barre de progression, ou lien HTTPS externe (.mp4/.webm). Miniature capturée automatiquement, couverture personnalisable, aperçu, réordonner, remplacer, supprimer. Les vidéos sont enregistrées avec le produit au clic sur « Enregistrer ».
- **Fiche produit** : les vidéos suivent les photos dans la galerie, avec couverture et icône lecture. Chargement différé, jamais de lecture automatique ; lecture au toucher, pause, son, plein écran (iOS inclus), pause automatique hors écran. Vidéos verticales, carrées et horizontales affichées en entier. Zoom des photos inchangé. FR / AR (RTL) / EN.

## Stockage
- **Fichiers vidéo** : Cloudflare R2, binding `MEDIA_BUCKET`, clés `products/videos/<uuid>.mp4|webm`, servis par `GET /api/product-video/<uuid>.<ext>` (requêtes Range pour la navigation et iPhone, cache 1 an).
- **Métadonnées** : champ `videos` du produit dans D1 (`products.data_json`) — url, type, taille, dimensions, durée, couverture. Aucune vidéo n’est stockée dans D1.
- **Registre** : table D1 `media_objects` (migration `0002_media_objects.sql`, créée aussi automatiquement au premier téléversement). Les vidéos retirées ou remplacées sont supprimées de R2 à l’enregistrement du produit.
- **Couvertures / miniatures** : bibliothèque d’images existante (`/api/admin/media`, D1, 750 Ko max).
- **API** : `POST /api/admin/videos` (admin uniquement, type + signature MP4/WebM vérifiés, 50 Mo), `GET /api/admin/video-storage` (état), validation des vidéos à chaque enregistrement de produit (HTTPS, MP4/WebM, 5 max, doublons refusés).

## Activer le téléversement direct (R2)
Sans R2, tout fonctionne avec des **liens HTTPS** ; la zone de téléversement affiche un message d’activation.
1. Cloudflare → **R2 Object Storage** → activer (offre gratuite : 10 Go stockés, sortie de données gratuite ; Cloudflare demande un moyen de paiement).
2. Créer deux buckets : `globabox-media` (production) et `globabox-media-staging`.
3. Ajouter le binding dans `wrangler.jsonc` et `wrangler.staging.jsonc` (le binding ne doit être ajouté **qu’après** la création du bucket, sinon le déploiement échoue) :
   ```jsonc
   "r2_buckets": [{ "binding": "MEDIA_BUCKET", "bucket_name": "globabox-media" }]
   ```
   (`globabox-media-staging` pour le staging). Après déploiement, `/api/admin/video-storage` renvoie `uploads: true`.

## Tests
- `npx tsx tests/productVideos.test.ts` — modèle et validation.
- `bash scripts/test-local-video.sh` — Worker local + D1 et R2 locaux, vraies vidéos MP4 et WebM (ffmpeg) : sécurité, téléversement, streaming Range, enregistrement, publication, réordonnancement, remplacement, suppression, produits existants.
