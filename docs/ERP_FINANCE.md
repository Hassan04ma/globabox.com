# Finances & cash on delivery (ERP phase 3)

Admin → **Finances et COD** (permissions `finance.*`, `cod.*`; role "Comptable" has them). Verified by `scripts/test-local-erp.sh`.

## Definitions
- **Delivered revenue**: total paid by customers on orders with status *delivered*.
- **Cost of goods**: quantity × unit purchase cost, snapshotted on each order line when the order is confirmed (later price edits do not rewrite history). Lines without a purchase price are counted and flagged.
- **Delivery costs**: actual carrier deductions from recorded COD settlements; otherwise an estimate (carrier fee + COD commission %, + return fee for returns), shown separately as "estimated".
- **Gross profit** = delivered revenue − cost of goods − delivery costs. **Net profit (estimated)** = gross profit − operating expenses. Stock purchases are cash-out, shown separately, not deducted twice.
- **Outstanding COD**: delivered parcels whose cash has not been settled by the carrier.

## Features
Period reports (P&L, confirmation/delivery/return rates, ad spend by channel, ROAS, cost per delivered order, daily chart, top products, carrier costs), expenses (9 categories, soft delete), COD settlements (manual ticking or carrier CSV import with preview, all-or-nothing matching, discrepancy detection, no double settlement), CSV exports (orders, expenses, settlements, outstanding COD; formula-injection safe). Every write and export is in the activity log.
