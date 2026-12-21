# Stock & fournisseurs (ERP phase 4)

Admin → **Stock et fournisseurs** (permissions `inventory.*`, `suppliers.*`; rôle « Magasinier » : stock complet + lecture fournisseurs). Vérifié par `scripts/test-local-erp.sh`.

- Le suivi est activé **produit par produit** ; les produits existants ne changent pas tant qu'il n'est pas activé.
- `disponible = en stock − réservé`. Commande confirmée → réservation ; remise au transporteur → sortie ; annulation → libération ; retour/refus → réintégration. Chaque étape ne s'applique qu'une fois par commande (table `order_stock`), quel que soit l'écran qui change le statut.
- Chaque variation écrit une ligne immuable `stock_movements` (type, quantité, stock après, auteur, référence).
- « Synchroniser la boutique » (optionnel) : le statut public suit le disponible (0 → rupture, ≤ seuil → limité).
- Ajustements manuels avec motif (note obligatoire pour « autre »), jamais de stock négatif.
- Bons de commande fournisseurs (`BC-AAAA-NNNN`), réception partielle ou totale ; la réception peut créer la dépense « Achat de stock » (si `finance.edit`).
- Export CSV du stock. Toutes les écritures sont dans le journal d'activité.
