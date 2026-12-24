# Gérer les produits GLOBABOX depuis ChatGPT

ChatGPT reçoit vos photos, prépare la fiche en français, arabe et anglais, puis l'enregistre en **brouillon** dans l'administration. Rien n'est publié sans votre accord sur globabox.com.

## Paramètres de connexion

| Paramètre | Valeur |
| --- | --- |
| URL du serveur MCP | `https://globabox.com/mcp` |
| Transport | Streamable HTTP, sans session |
| Authentification | OAuth, découverte automatique |
| Identifiant et secret client | Aucun à saisir (CIMD, sinon enregistrement dynamique) |
| Autorisations | `products.read`, `products.write`, `products.publish` |
| Compte à utiliser | Compte **propriétaire** de l'administration |

## Connecter ChatGPT

1. Sur ordinateur, ouvrez ChatGPT et activez le mode développeur dans les paramètres.
2. Ouvrez **Plugins**, puis **+**, puis **Add custom MCP server**.
3. Nom : `GLOBABOX`. URL : `https://globabox.com/mcp`. Authentification : **OAuth**.
4. Acceptez l'avertissement et créez la connexion.
5. Une page globabox.com s'ouvre : vérifiez l'adresse, saisissez vos identifiants, cliquez sur **Autoriser ChatGPT**.
6. Dans une nouvelle conversation, tapez `@` et choisissez GLOBABOX.

Les intitulés de ChatGPT changent souvent. L'écriture par un serveur MCP personnalisé est documentée pour Business, Enterprise et Edu ; à vérifier sur votre compte pour les autres formules.

## Exemple

Joignez les photos et écrivez :

> @GLOBABOX Crée cette fiche. Baskets en toile, noir et beige, pointures 39 à 41, 299 DH au lieu de 399 DH, 4 paires par taille et par couleur. Marque Atlas.

ChatGPT cherche les doublons, envoie les photos, crée le brouillon puis donne un lien d'aperçu. Appel envoyé à `create_product` :

```json
{
  "name": { "fr": "Baskets Atlas en toile", "ar": "حذاء رياضي أطلس من القماش", "en": "Atlas Canvas Sneakers" },
  "description": { "fr": "Baskets légères en toile.", "ar": "حذاء خفيف من القماش.", "en": "Light canvas sneakers." },
  "category": "chaussures", "brand": "Atlas", "price": 299, "compare_at_price": 399, "sku": "ATL-01",
  "variants": [
    { "color": "noir", "size": "39", "stock": 4 },
    { "color": "beige", "size": "39", "stock": 4 }
  ],
  "colors": [
    { "color": "noir", "images": [{ "url": "https://globabox.com/api/product-media/…", "alt": { "fr": "Baskets noires vues de profil" } }] },
    { "color": "beige", "images": [{ "url": "https://globabox.com/api/product-media/…", "alt": { "fr": "Baskets beiges vues de profil" } }] }
  ],
  "seo": { "slug": "baskets-atlas-toile", "title": "Baskets Atlas en toile", "description": "Baskets Atlas légères, livrées partout au Maroc." }
}
```

Ouvrez le lien d'aperçu, vérifiez, puis cliquez sur **Publier maintenant** : la fiche est en ligne aussitôt. Vous pouvez aussi donner seulement votre accord et écrire « Publie » dans ChatGPT.

## Outils

| Outil | Effet |
| --- | --- |
| `list_categories` | Catégories et sous-catégories |
| `list_attributes` | Couleurs, tailles, marques, caractéristiques |
| `search_products` | Recherche par nom, SKU, code-barres (brouillons compris) |
| `get_product` | Fiche complète et ce qui manque pour publier |
| `upload_product_images` | Jusqu'à 10 photos : carré blanc, WebP, 750 Ko au plus |
| `create_product` | Crée un brouillon |
| `update_product` | Modifie un brouillon ; sur un produit en ligne, prépare une version en attente |
| `preview_product` | Lien privé, valable 24 h, avec le bouton d'accord |
| `publish_product` | Publie la version exacte que vous avez approuvée |

Il n'y a volontairement aucun outil de suppression ou de dépublication. Le slug est fixé à la création.

## Règles de sécurité

- Seul le compte propriétaire peut connecter ChatGPT et donner un accord. L'accord vaut une heure, une fois, pour une version ; toute modification l'annule.
- Aucun accès aux commandes, clients, paiements, employés ni prix d'achat.
- Accès d'une heure renouvelé automatiquement ; jetons stockés hachés. La réutilisation d'un ancien jeton coupe la connexion.
- Photos acceptées depuis ChatGPT uniquement. Si OpenAI change d'hébergeur, l'erreur `file_host_refused` donne son nom : ajoutez son origine dans la variable `MCP_FILE_ORIGINS`.
- 120 appels par minute et par connexion. Écritures et refus sont dans le journal d'activité (actions `mcp.*`).

**Couper l'accès :** `https://globabox.com/api/oauth/connections`.

## Technique

Code : `cloudflare/mcp/`. L'enregistrement passe par `cloudflare/productWrite.ts`, partagé avec l'éditeur. Tables : migration `0004_mcp_connector.sql`, additive et créée aussi au premier usage. Liaisons : `IMAGES` et `MCP_RATE_LIMITER`.

Tests : `npx tsx tests/mcp.test.ts` et `bash scripts/test-local-mcp.sh`.

Retour arrière : revenir au déploiement précédent dans Cloudflare. Les tables `mcp_*` peuvent rester ; aucune autre table n'est modifiée.
