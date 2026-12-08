# Procurement overview — implementation plan

Target: DEV; Frappe 16.62.2 / ERPNext 16.62.0 / cute_erp 0.1.0.
Implement inside the approved app using a standard Desk Page (`cute-procurement`),
module-owned Workspace (`CuteERP`), colocated page JS/CSS and a read-only API.
No business DocType, ledger, schema or core change. The user's specific reference
is `https://cuteerp.cocofriday.com/dashboard/purchase`. Its authenticated route and
served layout/style assets were inspected read-only using the authorized demo
account. The remote visual comparison could not run because the browser host was
unavailable. No downloaded source, credentials, cookies or reference assets are
included in the app; implementation remains app-owned Frappe JS/CSS.
The supported `add_to_apps_screen` hook exposes CuteERP's own Workspace through
the app launcher, with both a standard role check and document-read check.

## Data and interface

`cute_erp.api.procurement.get_overview` is an authenticated read endpoint. Parameters:
company, supplier, from_date/to_date (ISO document dates), kind (orders/receipts),
view (all/draft/pending/overdue; receipts all/draft/posted), search, page (1-based),
page_length (default 20, maximum 50). Response: permissions, selected/default
company, cards (null when unreadable), rows, total, page/page_length and site today.
Additional response fields: `status_counts` (permission-filtered PO status/count
groups, null if unavailable) and `recent_documents` (at most six globally filtered
accessible PO/PR documents, carrying kind/name/supplier/status/modified). Query
each permitted DocType for at most six recent records before merging; no N+1 reads.
These summaries ignore table search/view/page, and share company/supplier/date filters.
`permissions.orders.receiving` and `view_available` distinguish unavailable child
receiving fields from empty work queues. Hidden quantities/dates cannot be inferred
through pending/overdue summary cards; draft and other readable data remain usable.
Without a selected/default permitted company return metadata and no document data.

Orders show name, supplier, transaction/due dates, status, percent received and
original-currency grand total. Receipts show name, supplier, posting date, status
and original-currency total. Sort modified descending then name descending.
Counts use global company/supplier/date filters, not table view/search/pagination.

Every parent query uses `frappe.qb.get_query(..., ignore_permissions=False)`.
Permission-aware Company reads validate selection/default. Page/Workspace access
is limited to standard purchasing/stock roles and System Manager; API separately
checks document read permission so direct calls cannot bypass authorization.

Pending means submitted, not hold/closed/delivered/completed/cancelled, with at
least one positive outstanding non-drop-shipped item. Overdue adds item required
by date before the site's today. Use a correlated EXISTS so each order counts
once, not a permission-bypassing child-table list. Compare item qty and received_qty
in PO UOM, rounded to the field's configured precision; the installed receipt
status updater applies target_conversion_factor to received_qty. Null dates do
not count as overdue. PR is_return records are excluded from this version.

## UI and failure behavior

The default overview has a joined six-cell metric strip, side-by-side status and
follow-up panels, and recent-document activity. Orders and receiving are separate
top-level in-page tabs using the existing native form links. Match the reference
palette: primary #2563eb, slate #f8fafc background, white cards, #e2e8f0 borders,
#cbd5e1 input borders and 14px panel radii; use scoped dark-theme equivalents.
Keep inputs bordered and native Link/Date controls intact. Date quick selections
set the existing filter values; they do not introduce new backend date semantics.
Do not reproduce invoice/payables/spending widgets outside the approved scope.

Use scoped page CSS and native Link/Date controls. Add cards, native form links,
actions, tabs, search, status-view selector and 20-row pagination. Escape all data,
validate all API arguments, discard out-of-order responses, clear stale company
results while loading, and show retryable errors. Do not automatically refresh
open forms or discard unsaved input. Reload the page and inspect it after edits;
if browser tools are unavailable, record visual checks as unverified.

## Install and recovery

Sync only cute_erp's standard Page/Workspace records in DEV via Frappe model sync,
then clear that site's cache. No full core migration is needed for these artifacts.
Normal future deployment uses the approved app migration process after DEV/UAT
validation. Remove the new custom Workspace/Page through an approved metadata
change to disable; preserve all PO/PR/business data. Revert app code/assets and
resync only these records for rollback. No destructive database restoration.

Known risks: version-specific query/page/workspace APIs; existing ERPNext lockfile
drift and prior governance findings remain untouched. Performance uses database
counts and bounded lists without N+1 reads. No claim of UAT readiness until required
permission, responsive, isolation, regression and review evidence is complete.

Request purchase financial metrics only on the overview tab. Aggregate distinct
permission-filtered document projections, use base currency for spend, and show
outstanding amounts separately per payable-account currency. The matching link
opens the standard order analysis report with ordered, received and billed figures.

Ship the list as the app's cute-material-requests Desk Page, sharing its scoped
TailAdmin stylesheet with the overview. Use permission-aware get_list, count visible records
for pagination, and request the optional custom approval field only if
readable. Creation and editing go through the native Material Request form.
