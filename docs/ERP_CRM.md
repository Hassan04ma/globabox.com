# Clients & CRM (ERP phase 5)

Admin → **Clients** (permissions `crm.*` / `customers.*`). Vérifié par `scripts/test-local-erp.sh`.

- Fiches construites à partir des vraies commandes ; un client = un numéro normalisé (`06…`, `+2126…`, `002126…` fusionnés). Aucun profil fictif.
- Indicateurs : commandes, livrées, retours/refus, annulées, total livré, panier moyen, taux de retour, première/dernière commande.
- Segments automatiques : VIP (≥ 2 000 MAD livrés ou ≥ 4 livraisons), fidèle (≥ 2), nouveau (1 commande), à relancer (livré, rien depuis 90 j), retours fréquents (≥ 2 retours et ≥ 50 %), bloqué.
- Tags, notes internes, blocage avec motif obligatoire (journalisé). Liens appel / WhatsApp.
- `GET /api/admin/crm/lookup?phone=` : historique rapide pour les agents de confirmation (`confirmation.view`).
- Export CSV (`crm.export`), journalisé.
