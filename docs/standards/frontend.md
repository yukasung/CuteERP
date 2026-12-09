# Frontend standards

TailAdmin in `references/admin-template/` is CuteERP's primary visual reference.
Inspect the relevant page/components, but keep production code within the custom
app. Do not ship template demo routes or publish commercial source without rights.
Its nested agent instructions and React stack apply only inside that reference.

For input, form and component implementation, follow the [component rules](ui-components.md).

Prefer native Frappe controls and Form APIs. Preserve field types, dependencies,
mandatory rules, relationships, permissions and standard Save/Submit/Cancel/Amend.
Use app `doctype_js`, Custom Fields and metadata rather than editing core forms.
Record significant original layout/property values before applying overrides.
Arbitrary structural layouts may require an approved Custom Page, not more CSS.

Scope styles to a route/component root. Centralize tokens for color, spacing,
typography and component states. Avoid global resets, undocumented DOM selectors,
large copied stylesheets and unneeded libraries. New frameworks/frontends require
approval, even if the reference happens to use React.

For configurable branding, separate logo, colors, type, icons and navigation from
business logic. Specify the setting, scope, default and disable behavior before
implementing it. When disabled, restore native appearance where feasible; prove
this with a regression check rather than assuming it.

The current Login inherits Frappe's template and uses upstream selectors; these
are explicit compatibility risks in the audit, not the preferred model for every
future screen. Its hardcoded CuteERP brand has no toggle today. Do not claim that
configurable white labeling or native-appearance fallback already exists.

Separate frontends, when approved, must use supported APIs, enforce auth on the
server, avoid direct database access, and avoid duplicating accounting or stock
rules. Keep API contracts and a maintenance plan with the feature specification.
