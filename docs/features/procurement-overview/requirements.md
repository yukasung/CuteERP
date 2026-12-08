# Procurement and receiving overview — requirements

Status: implementation in DEV. Audience: purchasing officers. Locale: Thai via
Frappe translation catalogs. Scope approved in conversation on 2026-12-08.

- REQ-01: Add a CuteERP Workspace and an authenticated overview inside existing
  Desk, retaining native header/sidebar. The user's specific visual reference is
  `https://cuteerp.cocofriday.com/dashboard/purchase`, refining the earlier TailAdmin direction.
- REQ-02: Six summary cells: all purchase orders, draft orders, orders awaiting
  receipt, overdue orders based on outstanding item due dates, draft non-return
  receipts and submitted non-return receipts. Keep counts permission-filtered.
- REQ-03: Company is required for document data; use an accessible user default
  if available, otherwise require selection. Supplier and inclusive document-date
  range are optional; initially all dates. Never combine company currencies.
- REQ-04: An overview plus two searchable, paginated tabs: orders and non-return receipts. Card
  clicks select the corresponding tab/view. Global filters affect counts and
  tables; search/view/page affect only the table. Start on overview; the orders tab
  starts with pending orders. Card drilldown clears table search, retaining global filters.
- REQ-05: Document and company permissions apply equally to counts and rows.
  Missing read permission is shown as unavailable, not zero. Creation buttons
  require create permission; all writes use existing ERPNext forms.
- REQ-06: Responsive at 360/390/414/768/1024/1280/1366/1440/1920px, with keyboard
  controls, loading/empty/error/denied states, Thai text and local table scrolling.
- REQ-07: Preserve standard purchase/receiving functionality and core files.
- REQ-08: Match the reference's blue/slate palette, joined six-value summary strip,
  bordered inputs, status distribution, follow-up items and recent activity panels.
  Recent activity means the six most recently modified accessible PO/PR documents,
  not a full audit log. Use permission-aware real data, not demo figures.
- REQ-09: Date presets include all dates, 30/90/180/365 inclusive days and custom
  dates. Preserve all dates as the default and use the site's date for presets.

Out of scope: replacement forms, stock/accounting logic, invoices/payments,
requisitions/quotations, returns UI, new frameworks, dependencies, UAT/PROD and
commit/push. Other procurement screens remain available through native navigation.

Acceptance includes partial/multiple deliveries, item due today versus overdue,
fully received items, duplicate overdue items in one order, direct supplier
shipping, hold/closed/cancelled orders, returns, different UOMs, role/company
access, pagination and refresh without stale results. Business UAT not yet signed off.

### Purchase overview parity
The dashboard now includes invoice and payable metrics, a monthly spend chart,
order and invoice status, supplier ranking, overdue invoices and combined recent
activity. Use local permission-filtered records, a six-month initial period and
TailAdmin controls. Shared suppliers follow Supplier master visibility.

### Purchase material requests
The purchase navigation and sidebar work queue open the Thai purchase-request list.
Scope records by accessible company and display their material request purpose. Show the request
number, type, transaction and required dates, status and approval when available.
Offer search, pagination, the outstanding-items report and standard ERPNext forms.
