# Implementation

The Cute ERP Desk Page uses the shared TailAdmin-inspired controls and native Company link field. The authenticated overview endpoint takes company, search, status and start. It returns company-wide totals, currency and up to 20 matching projects plus a continuation flag. The list and aggregate queries enforce Frappe permissions. Financial totals use Project's stored estimated cost, billed amount, timesheet cost and gross margin. Custom contract and budget workflows are outside this first iteration.

For DEV installation reload the cute_projects Page and cute_erp Sidebar, then clear site cache. For rollback restore the prior sidebar target and app revision and resync the sidebar. No project data migration is required.

The finance detail endpoint enforces document read permission and selected company before returning permitted fields. Payment terms require access to the linked submitted order of the same company. Actual cost combines the same three components used by ERPNext Project gross margin. Missing reference-specific contract and approval fields display a dash. Task and Timesheet tabs use the permission-aware standard list API and paginate independently of project results.
