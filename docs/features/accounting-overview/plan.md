# Implementation

The read-only endpoint accepts a company and a 30, 90, 180 or 365 day period. Apply document and field permissions before aggregating submitted documents. Present unavailable data separately from zero. Outstanding balances reflect current invoices, not historical aging or net party balances after credits. Cash metrics measure posted Payment Entries in company currency; internal transfers are excluded from net cash movement. VAT account mapping is outside this iteration.

Reload the cute_accounting Page and cute_erp Sidebar in DEV and clear site cache. Roll back the sidebar link to Accounting and restore the prior app revision. No ledger or schema migration is required.

Reload cute_invoices and resync the Cute ERP sidebar to expose the invoice page. The invoices endpoint merges authorized source queries before applying stable ordering and pagination. Counts reflect the filters. Immediate payment uses Sales Invoice is_pos or Purchase Invoice is_paid; invoice totals retain document currency.

Reload the cute_installments Page and Cute ERP Sidebar. Join payment terms to permission-filtered invoices with parent type and field constraints. Report outstanding balances in party account currency; display schedules in invoice currency. An invoice with an outstanding balance past its final due date is overdue. Earlier unpaid terms qualify when their currency and summed schedule outstanding reconcile with the invoice. Unallocated collections are not assigned to installments by inference. Restore the prior sidebar destination and app version for rollback.

Reload cute_journals and the Cute ERP sidebar. The journals endpoint checks company access, uses a permission-filtered Journal Entry query, validates sorting and page sizes and returns currency, count and the requested page. Restore the previous Journal Entry list link to roll back.

Install the app-owned Cute VAT Record DocType with the normal site migration and load the VAT Desk page and sidebar. To withdraw the feature, remove its navigation and preserve existing register documents and backups.
