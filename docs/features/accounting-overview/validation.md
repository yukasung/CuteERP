# DEV validation

The API returned THB for the test company, with no recent payment rows or sales invoice status groups. An authenticated headless Chrome session reloaded the page bypassing cache, checked its sidebar destination, rendered five metrics and changed the period. No page overflow at 360, 390, 414, 768, 1024, 1280, 1366, 1440 or 1920 CSS pixels; no uncaught runtime exceptions during these checks.

Unverified: reconciliation against nonzero and multicurrency accounting data, restricted-role and cross-site comparisons, touch operation and native document submission. No UAT or production deployment.

Invoice tab: DEV browser cache-bypassing reload displayed three purchase invoices and an empty result for an unmatched search. No document-level overflow at the nine required widths and no uncaught runtime exceptions. Creating, submitting and cancelling invoices were not exercised.

Installments: authenticated DEV cache-bypassing browser reload and empty search passed. No matching multi-installment sales invoice in the test company. No document-level horizontal overflow across all nine required widths. Real populated schedule, receiving payment, mixed currencies and restricted-role checks remain unverified.

Journal Entries: DEV query returned zero entries for Nexatech in THB. An authenticated cache-bypassing browser reload rendered the empty list, with no document overflow at all nine required widths or uncaught runtime exceptions. Populated sorting, pagination, restricted-user access and native document creation were not exercised end-to-end.

VAT register: authenticated DEV browser reload displayed supplier groups. Purchase, sales and monthly summary empty states passed. Checked viewport widths from 360 through 1920 px. Populated VAT totals, restricted roles, touch interaction, and the full submit/cancel workflow remain unverified.

VAT navigation follow-up: DEV browser changed the page size to 10, switched through both registers and the report, then reloaded the report URL with cache bypass. The report remained selected. Supplier groups showed eight records and the page width matched the viewport at all nine required sizes. Multi-page VAT data remains unverified.
