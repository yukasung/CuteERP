# Procurement overview — validation

Status: DEV implementation; not approved for UAT or PROD.
References: [requirements](requirements.md), [plan](plan.md).

## Required scenarios

- Card/table filters, no company, accessible default company, empty datasets.
- Partially/completely received orders, multiple overdue items counted once,
  future/today/missing due dates, direct shipping, precision and UOM conversion.
- Draft/submitted/on-hold/closed/cancelled/completed orders; normal/return receipts.
- Allowed/denied/Guest access, read versus create, different company access,
  no permission-bypassing aggregates, field permissions, invalid company/dates,
  unsupported views, pagination and search/injection-like input.
- Native open/create routes, loading/error/retry/empty/denied states, stale request
  cancellation, table search/view filters distinct from global filters.
- Nine required widths with browser screenshots, keyboard/touch/overflow evidence.
- Core before/after status and diffs; standard Login and document form regression.

## Results

Executed in DEV on 2026-12-08 with Frappe 16.62.2 / ERPNext 16.62.0.

| Check                                                           | Actual result                                                                                                                                                | Status                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `cute_erp.tests.test_procurement.run_checks`                    | 20 tests pass using disposable in-memory SQLite fixtures and the installed Frappe query compiler                                                             | passed                                            |
| Pending/overdue/partial/multiple-item counts                    | Correct counts, no duplicate parent count; excludes fully/over-received, rounding remainder, direct-shipping, hold/closed/cancelled/completed                | passed in query tests                             |
| Company, supplier, date, search, stable ordering and pagination | Inclusive dates, literal wildcard/injection-like search, bounded pages and out-of-range clamp checked                                                        | passed in query tests                             |
| Authorization boundaries                                        | Guest/no-read/forbidden-company cases rejected; no-read/hidden-receiving cards null; injected record permission clause retained in aggregate and row queries | passed with mocked permission boundaries          |
| Real DEV Page/Workspace/app registration                        | Page script/style loaded; Workspace shortcut and permitted app-launcher entry present                                                                        | passed, read-only metadata check                  |
| Real DEV API with invoking account                              | Accessible default company resolved; four cards return zero and rows empty in current data                                                                   | passed, read-only smoke check                     |
| Guest overview API / page metadata HTTP calls                   | Both return HTTP 403                                                                                                                                         | passed                                            |
| Existing Login HTTP call                                        | HTTP 200                                                                                                                                                     | passed, render/availability only                  |
| Page JavaScript syntax                                          | `node --check` passes                                                                                                                                        | passed                                            |
| JS/CSS/JSON formatting                                          | Formatted with the already installed Prettier; no dependency installed                                                                                       | passed                                            |
| Core before/after comparison                                    | Frappe and ERPNext Git status/diffs unchanged from pre-task baseline, including existing ERPNext lockfile drift                                              | passed for current-task preservation              |
| Local source governance and whitespace                          | Zero source ERROR findings; five pre-existing REVIEW findings remain; git diff --check passed                                                                | passed source checks; existing reviews unresolved |

The query tests execute compiled filters against synthetic data in memory, not
business documents. They do not create users, orders, receipts or ledger entries,
and do not use the older privileged HTTP smoke helper. Framework role/record
permission results are mocked: these tests are **not** real multi-user/DocShare
or production data-isolation signoff. Different UOMs are represented by PO-UOM
received quantities and distinct stock quantities, matching the installed status
updater; no actual receipt posting is performed.

## Unverified / release blockers

- Browser access tool reports `The browser access host is unavailable`; attempted
  opening the real Desk page could not complete. Visual, keyboard, touch, action
  clicks, native form navigation, stale-request behavior and console/network
  inspection remain unverified. A Page metadata load is not a browser test.
- All nine required viewport widths (360/390/414/768/1024/1280/1366/1440/1920px)
  remain unverified; responsive CSS exists but compatibility is not signed off.
- Real purchasing/stock users, custom field permissions, DocShare, multiple
  companies/sites and create permissions need authorized DEV integration tests.
- Real Save/Submit/Cancel/Amend, receipt/return posting and stock/accounting
  regression remain unverified. Forms/business logic are retained, not rebuilt.
- Performance with production-sized datasets and non-MariaDB live databases is
  unverified. No benchmark SLA is claimed from the empty-data DEV smoke check.
- Existing core lockfile drift and prior governance review findings are not
  remediated by this feature. Full pre-commit/remote CI and UAT/PROD are not run.

No UAT/PROD acceptance, release approval, commit, push or deployment is implied.

## Admin Template input refinement — 2026-12-08

User clarified that the missing input borders were the immediate issue. Matched
TailAdmin's local `InputField.tsx` appearance within the custom overview only:
1px gray border, 8px radius, 44px height, 14px text, subtle shadow and blue focus
ring. Native company/supplier/date controls retain Link/Date behavior and space
for link actions. Search container and view selector use the same border tokens;
disabled/error states and dark-theme tokens are scoped to this page.

Existing Prettier formatting and CSS parsing checks passed; the real DEV metadata
smoke check loaded the Page stylesheet. Core diffs/status were unchanged. Browser
reload/visual inspection was attempted at `http://127.0.0.1:8000/desk/cute-procurement`
but the browser host remained unavailable. Border/focus appearance and all viewport
checks therefore remain visually unverified. No API, data, sidebar, framework or
original Material Request form changes were made for this refinement.

## Purchase reference alignment — 2026-12-08

User supplied `https://cuteerp.cocofriday.com/dashboard/purchase` as the exact
visual reference. Read-only authenticated HTTP access returned 200; its served
route/shared component definitions and CSS established the blue/slate palette,
joined six-value strip, date presets, section panels and activity layout. The
reference contains invoice/payables widgets; this implementation retains the
approved purchasing/receiving scope and uses actual PO/PR counts instead.
No reference source/assets, credentials or session cookies were added to Git.

Implemented an overview/orders/receiving navigation, six joined summary cells,
status distribution, actionable follow-up queues, latest modified documents and
all/30/90/180/365-day/custom date controls. Native ERPNext sidebar/header and forms
remain. Backend additions are read-only aggregates and bounded recent-document
queries with the same permission/global-filter boundaries as the existing API.

- Backend/query suite: **24 tests passed**, including status totals, bounded recent
  documents, submitted non-return receipts, filters and retained permission clauses.
- Client-state/render suite: **6 tests passed** with Node's built-in runner. Checks
  navigation API arguments, drilldown search reset, stale company responses, date
  bounds, HTML escaping and visible retry state. These are test doubles, not a DOM
  engine or browser run, and do not prove layout, native control or focus behavior.
- Installed DEV metadata/API smoke: Page script/style, Workspace and app entry
  load; six real cards return zero, status/recent lists empty for current data.
- Node syntax/Prettier checks passed with already installed tooling. No new
  framework, package, business schema or financial operation was introduced.
- Browser attempts failed with `The browser access host is unavailable`. No actual
  screenshots, visual parity, click-through or nine-width signoff can be claimed.
  Reload/inspect `http://127.0.0.1:8000/desk/cute-procurement` when access is available.

Earlier results above describe their respective implementation snapshots. The
latest 24+6 tests replace the older 20-test-only coverage for this UI refinement.
Live multi-user/DocShare/isolation, larger-data performance, accessibility, complete
responsive evidence, UAT acceptance and PROD approval remain outstanding.

Final source checks for the reference alignment: Python/CSS parsing and whitespace
checks passed; governance reported zero source errors and the same five prior
review findings. Login remained HTTP 200 and the unauthenticated overview API
remained HTTP 403. Both nested core status/diffs were identical to the pre-task
baseline. No commit, push, external-site data modification or release occurred.

### Financial overview
DEV endpoint returned all financial series against the empty local company
dataset. The existing 24 procurement and six client checks passed. Browser host
unavailable. Populated financial totals, visual parity and responsive layouts
still require verification.
