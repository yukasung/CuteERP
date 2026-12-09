# Implementation

Use a standard Cute ERP Page and a permission-aware read-only aggregate endpoint. The endpoint accepts a readable company and 30, 90, 180 or 365 days ending on the site date. Unavailable datasets return null. Case and claim dates are opening_date and complaint_date. SLA numbers cover active agreements for Issue. Document creation uses native forms.

Deploy in DEV by reloading the cute_service Page and cute_erp Sidebar, then clearing site cache. Rollback restores the prior sidebar definition and application revision. No business data migration is needed.
