# Admin GLOBABOX — équipe, permissions, confirmation (phase 1)

## Comptes
- **Propriétaire** : le compte défini dans les secrets Cloudflare (`ADMIN_USERNAME`, `ADMIN_PASSWORD`). Non stocké en base, impossible à modifier, suspendre ou supprimer depuis l’admin ; il a toutes les permissions.
- **Employés** : créés dans *Équipe et permissions*. Un mot de passe temporaire est affiché **une seule fois** ; l’employé doit choisir le sien à la première connexion (12 caractères min., lettres + chiffres). Mots de passe en PBKDF2-SHA256 (100 000 itérations, sel aléatoire).
- **Statuts** : actif, suspendu, désactivé. Suspendre/désactiver ferme immédiatement les sessions. Les comptes ne sont jamais effacés (l’historique doit rester lisible).
- **Sécurité** : sessions aléatoires stockées hachées (révocables, 12 h), déconnexion révoquée côté serveur, verrouillage 15 min après 5 échecs, limitation de débit par IP, protection CSRF (Origin), journal d’activité.
- Les anciennes sessions propriétaire (avant cette version) restent valides jusqu’à leur expiration (12 h max).

## Rôles par défaut
| Rôle | Accès principal |
|---|---|
| Propriétaire | Tout |
| Administrateur | Tout ; seul le propriétaire crée/modifie des administrateurs |
| Gestionnaire produits | Produits, catégories, médias (sans prix d’achat) |
| Agent de confirmation | File de confirmation, ses commandes, appels, notes |
| Agent de suivi | Toutes les commandes (statuts, livraison) |
| Responsable entrepôt | Toutes les commandes, édition produits/stock |
| Service client | Commandes, clients, modération des avis |
| Comptable | Commandes, export, prix d’achat, rapports |
| Responsable marketing | Vitrine, marketing, avis, rapports |

Permissions par module : voir, voir tout, créer, modifier, supprimer, exporter, assigner, approuver. Chaque compte peut recevoir des permissions en plus ou en moins du rôle. **Personne ne peut accorder une permission qu’il n’a pas, ni modifier son propre compte.** Tout est vérifié côté serveur.

## Prix d’achat
`purchasePrice` n’est renvoyé qu’aux comptes ayant `product_costs.view` et modifiable avec `product_costs.edit` ; sinon la valeur enregistrée est conservée. Le catalogue public ne contient jamais le prix d’achat, le fournisseur ni les liens fournisseur.

## Confirmation des commandes
File (Nouvelles / Mes commandes / Rappels / Toutes), prise en charge, assignation, appel (`tel:`), WhatsApp, résultat d’appel (répondu, pas de réponse, occupé, injoignable, mauvais numéro, rappel programmé), notes, historique, détection des doublons (même téléphone, 14 jours), motif d’annulation obligatoire, statistiques. Un agent sans « voir tout » ne voit que les nouvelles commandes non assignées et les siennes.

Statuts : nouvelle (`pending`), assignée, en attente de confirmation, pas de réponse, rappel programmé, confirmée, annulée, en préparation (`processing`), prête pour enlèvement, prise en charge, expédiée, en transit, en livraison, livrée, échec de livraison, retournée, refusée, échangée. Les anciens statuts restent valides. Le client ne voit jamais les étapes internes du centre d’appel (affichées « en attente »).

## Performance
Par employé et période : assignées, clients contactés, appels, confirmées, annulées, taux de confirmation, livrées, retours/échecs, taux de livraison, délai moyen de confirmation, en attente. Calcul à partir de l’historique `order_events`. Un employé sans `reports.view` ne voit que ses propres chiffres.

## Base de données (ajouts uniquement, créés automatiquement)
`staff_users`, `staff_sessions`, `audit_log`, `order_events`. Les tables `orders` et `products` ne changent pas de structure (nouveaux champs dans `data_json` : `assignedTo`, `callAttempts`, `callbackAt`, `cancelReason`, `confirmedBy`, `purchasePrice`…).

## Tests
`bash scripts/test-local-staff.sh` (CI) : session propriétaire et ancienne session, cycle de vie des comptes, changement de mot de passe obligatoire, permissions serveur, tentatives d’élévation, CSRF, masquage des coûts, isolation des agents, workflow d’appel, doublons, performance, révocation, verrouillage, journal.

## Phases suivantes (non incluses)
2. Expéditions et intégrations transporteurs (AMEEX existe déjà en mode test ; Ozon Express, Cathedis, Amana… uniquement avec documentation officielle et identifiants), suivi client enrichi, webhooks + synchronisation planifiée.
3. Paiements COD et rapprochement des relevés transporteurs ; finances (CA confirmé / encaissé / marge estimée), exports.
4. Stocks (mouvements, réservations, alertes, ajustements audités), fournisseurs et bons de commande, retours et échanges.
5. CRM (fiches clients, notes, segments, tickets, modèles WhatsApp), centre de notifications et assignation automatique, paramètres.
