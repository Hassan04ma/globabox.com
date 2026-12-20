# Shipping & carrier integrations (ERP phase 2)

Admin → **Expéditions** (permissions `shipping.*`, `integrations.*`, enforced by the API).

## What works now (verified by `scripts/test-local-erp.sh`)
- Carriers: AMEEX, Ozon Express, Cathedis, Amana seeded **disabled, test mode**; custom carriers can be added.
- Per carrier: enabled, test/production mode, delivery fee, return fee, COD commission %, pickup address, public tracking link (`https://…{tracking}`).
- API credentials: write-only, AES-GCM encrypted in D1 with a key derived from the `ADMIN_SESSION_SECRET` Cloudflare secret, never returned to the browser, never written to the audit log. Unknown fields are refused.
- Manual shipments for confirmed orders: one active shipment per order (database unique index), tracking number, fee, COD amount, estimated delivery only if entered from the carrier.
- Status updates (picked up → in transit → out for delivery → delivered / failed / returned) update the order and appear on the customer tracking page with carrier, tracking number, carrier link and parcel history.
- Printable GLOBABOX label per shipment (session required).
- All actions recorded in the activity log; connection-test failures recorded in “Erreurs d’intégration”.

## Real API status (honest)
| Carrier | API | Status |
|---|---|---|
| AMEEX | existing sandbox read call (`/customer/Delivery/Cities`) with Cloudflare secrets `AMEEX_API_ID` / `AMEEX_API_KEY_TEST` | test mode only; production API **not enabled** |
| Ozon Express, Cathedis, Amana, custom | none | manual mode; “Tester la connexion” answers *not implemented* |

No carrier endpoint was invented. To activate a real integration: provide the carrier's official API documentation and test credentials; the adapter is then implemented, tested in test mode, and only switched to production with your approval.
