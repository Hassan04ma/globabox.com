# Statistiques et rapports (ERP phase 6)

Admin → **Statistiques** (`reports.view`, exports `reports.export`). Vérifié par `scripts/test-local-erp.sh`.

Calculé à partir des commandes, de l'historique des commandes et des expéditions réelles, jour par jour à l'heure du Maroc, avec comparaison à la période précédente de même durée :
- KPI : commandes, CA livré, panier moyen, taux de confirmation, taux de livraison, retours, valeur en cours.
- Entonnoir reçues → confirmées → expédiées → livrées ; graphique journalier ; carte jour × heure.
- Répartition par produit, catégorie et ville (commandes, unités, livrées, taux de livraison, CA).
- Équipe de confirmation (appels, sans réponse, confirmées, annulées, taux) et transporteurs (colis, livrés, retours, délai moyen).
- Motifs d'annulation. Exports CSV journalisés. Les doublons annulés sont exclus des taux.
