# GLOBA AI — assistant shopping GLOBABOX

## Fonctionnement
- Widget : `src/components/GlobaAssistant.tsx` (monté dans `src/App.tsx`, utilise le panier, la fiche produit et le checkout existants — aucun second panier).
- API Worker : `POST /api/assistant` et `GET /api/assistant/status` (`cloudflare/assistant/`).
- Catalogue : chaque requête lit les produits **publiés** de D1 (même source que `GET /api/products`). Un produit ajouté, modifié, dépublié ou supprimé dans l'admin est pris en compte immédiatement, sans redéploiement. Les catégories actives créées dans l'admin sont découvertes automatiquement.
- Recherche : extraction déterministe (langue, catégorie, couleur, taille, budget, genre, occasion, cadeau, promo) en français, anglais, arabe et darija (arabe et latin), puis sélection de 12 candidats maximum. Le catalogue complet n'est jamais envoyé au modèle.
- IA : Cloudflare Workers AI (binding `AI`, modèle par défaut `@cf/meta/llama-4-scout-17b-16e-instruct`). Les IDs renvoyés par le modèle sont validés contre les candidats du catalogue live ; prix, stock et variantes affichés sur les cartes viennent toujours de D1.
- Repli : si l'IA est désactivée, indisponible, renvoie une sortie invalide ou atteint son budget quotidien, la recherche catalogue répond avec des textes fixes et le message est explicitement marqué « Résultat de recherche catalogue — l'IA n'est pas disponible ».

## Réglages (variables Worker)
| Variable | Défaut | Rôle |
|---|---|---|
| `ASSISTANT_AI_DAILY_LIMIT` | `120` | Nombre max d'appels IA par jour UTC (compteur D1 `assistant_usage`). Calibré pour rester dans l'allocation gratuite quotidienne de Workers AI. `0` = IA coupée. |
| `ASSISTANT_AI_ENABLED` | (activé) | `false` pour forcer le mode catalogue. |
| `ASSISTANT_AI_MODEL` | llama-4-scout | Autre modèle `@cf/...` si besoin. |

Changer de fournisseur (ex. Gemini via un secret serveur) = ajouter une classe `AiProvider` dans `cloudflare/assistant/provider.ts` ; aucune clé n'est exposée au navigateur.

## Sécurité
- Limitation : 10 messages/minute/IP (limiteur `CHECKOUT_RATE_LIMITER`, clé `assistant:<ip>`).
- Champs exposés : uniquement les données client publiques (pas de fournisseur, URL source ni drapeaux internes).
- Aucun ajout au panier ni commande sans clic explicite ; variantes obligatoires ; le prix et le stock sont revérifiés côté serveur au checkout (`quoteOrder`).

## Tests
`npx tsx tests/assistant.test.ts`
