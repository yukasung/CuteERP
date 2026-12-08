# App architecture

Product source belongs inside approved Custom Apps; project docs, CI and tooling
remain at project level. `cute_erp` is the current approved shared app. Do not
create new apps solely to implement a page that fits this app.

| Concern | Location inside an app repository |
| --- | --- |
| Package metadata | `pyproject.toml` |
| Extension registration | `<package>/hooks.py` |
| DocTypes and Desk Pages | `<package>/<module>/doctype/` and `page/` |
| Business services | Focused package modules separate from endpoint handlers |
| Static UI assets | `<package>/public/` |
| Website routes/templates | `<package>/www/`, `<package>/templates/` |
| Deployable metadata | Filtered fixtures, customization exports, patches |
| Tests | App-owned test modules |

In this monorepo the app repository root is `apps/cute_erp/`, the package is its
inner `cute_erp/`. The local installer links it into the ignored bench; source
must not live only in `development/frappe-bench/`. Preserve the existing setup;
production packaging of this subdirectory remains an unresolved release task.

Keep business rules reusable and server-enforced. API handlers validate and call
services; UI presents results. Configuration is separate from business rules and
secrets. Shared behavior must not encode individual company names or client IDs.
Avoid circular app dependencies and duplicate apps for minor client variations.

Before architectural changes document alternatives, data flow, dependency and
upgrade effects, security boundaries, operational cost and disable/rollback path.
New infrastructure, frameworks, separate frontends or major changes need approval.

Verify current routing in `frappe/website/page_renderers/template_page.py` and
Jinja loading in `frappe/utils/jinja.py` before changing website overrides.
An override in a custom app still depends on app ordering and core compatibility.
