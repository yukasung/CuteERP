# CuteERP custom app

Frappe/ERPNext v16 customizations for CuteERP. The app includes a TailAdmin-inspired
login and forgot-password screen plus a purchasing/receiving overview, with Thai
translations.
The app uses Frappe's existing login controller, forms, and authentication script.
There is no separate React frontend or new authentication endpoint.

## Local installation

Source is tracked here, outside the ignored bench. Run the commands below inside
the development Frappe container, from `/workspace/development/frappe-bench`:

```sh
bash /workspace/apps/cute_erp/install-local.sh
bench --site development.localhost install-app cute_erp
bench build --app cute_erp
bench --site development.localhost clear-cache
bench --site development.localhost clear-website-cache
```

Restart the development Frappe service once after the first editable package
installation so running Python processes discover the new package:
`docker restart erpnextworkspace_devcontainer-frappe-1` (from the host).

For this workspace, enter the running container with
`docker exec -it erpnextworkspace_devcontainer-frappe-1 bash`.
Confirm the current container name with `docker ps` if it differs.
The existing workspace mount makes `/workspace/apps/cute_erp` available; the
soft link keeps edits in this repository rather than a separate bench copy.
The installer links and installs the Python package directly because this Bench
version's `get-app --soft-link` expects a standalone Git repository, while our
app is part of the workspace monorepo. The script is safe to repeat; do not
repeat `install-app` if the app is already installed on the site.

Open <http://development.localhost:8000/login> and `/login#forgot`.
Login defaults to Thai without changing the site's default language. Append
`?_lang=en` before the hash to explicitly view English, or `?_lang=th` for Thai.
The guest language cookie keeps subsequent authentication responses consistent.
Existing enabled providers and signup
settings remain controlled by Frappe. The password-update page reached from an
email is unchanged.

CSS and the favicon are served from `cute_erp/public/` under `/assets/cute_erp/`.
The stylesheet is only loaded by this login template, so other pages are not
restyled. Increment its URL version when changing it for a deployed release.
The UI starts in a light theme regardless of the Desk theme preference.

## Updating and deploying

Use the same source-link arrangement when the entire workspace is mounted.
Production images must install this app from the tracked `apps/cute_erp` source
as well as ERPNext, install it on the intended site, and build its assets. A stock
ERPNext image alone does not include this app. Configure production image
packaging before deploying; local installation does not deploy this repository.

For later schema changes, run `bench --site <site> migrate` after updating the
app. This initial login customization adds no DocTypes or migrations.

## Checks

Run the focused controller/template and mocked password-reset tests on a
dedicated test site with this app installed:

```sh
bench --site <test-site> run-tests --app cute_erp --module cute_erp.tests.test_login
```

Alternatively, the focused suite can run on the development site without enabling
the full test runner or writing fixture records:

```sh
bench --site development.localhost execute cute_erp.tests.test_login.run_checks
```

Check desktop (1440px), tablet (768px), and mobile (375px), keyboard navigation,
password reveal, invalid credentials, successful sign-in and redirect using a
test account. Password reset tests must mock email delivery, not send messages
to real users. Social login and 2FA require separately configured test providers.

For a real HTTP login/session/redirect check against this local development site:

```sh
bench --site development.localhost execute cute_erp.tests.check_local_http.run
```

This opt-in check creates a uniquely named disposable website user, suppresses
welcome mail, tests invalid/valid credentials, logs out, and removes the user in
`finally`. It refuses other site names. It does not test browser interaction.

## Design and license

The local TailAdmin Pro reference is `references/admin-template/` at the workspace
root. This app implements its own scoped CSS and text brand mark; it does not
bundle the commercial template source or its assets. Existing upstream license
notices apply to inherited Frappe templates and scripts. This app's source uses
the workspace's MIT license.

## Purchasing and receiving overview

Open **CuteERP → Purchasing and Receiving** from the app launcher/Workspace, or
<http://development.localhost:8000/desk/cute-procurement>. Existing users must
reload Desk to receive the updated app/workspace navigation and translations.
The page keeps the standard Desk header/sidebar and opens native PO/PR forms.

After pulling this feature on an already installed DEV app, sync only this app's
standard Page/Workspace metadata, then clear the site's cache:

```sh
bench --site development.localhost execute frappe.model.sync.sync_for --args '["cute_erp"]'
bench --site development.localhost clear-cache
```

No bundled assets or schema patches are introduced by the overview; colocated
page JS/CSS is loaded by Frappe. Do not trigger a full framework build or core
migration just to load this page. New app installs include these metadata files
normally. UAT/PROD promotion still requires the project's release gates.

Required roles for the page/Workspace are Purchase User, Purchase Manager,
Stock User, Stock Manager or System Manager. Actual data and create actions
additionally depend on the relevant document/company permissions; these roles
are not an authorization bypass. Existing custom roles can be reviewed for a
scoped Page/Workspace access change using standard Frappe controls.

The first view is an overview with six summary cells, PO status distribution,
follow-up work and recently updated PO/PR documents. It uses the accessible default
company or asks for a company. The orders tab initially shows pending orders.
Cards follow company/supplier/document-date filters. Search/view
filters affect the table only. Direct shipping and return receipts are excluded.
Amounts retain each document's currency; no mixed-currency sum is calculated.

Run focused query/service tests (in-memory fixtures, no business records written)
and read-only installed metadata/API checks:

```sh
bench --site development.localhost execute cute_erp.tests.test_procurement.run_checks
bench --site development.localhost execute cute_erp.tests.test_procurement.check_installed_page
```

From the workspace root, run client-state/render unit tests with existing Node.js:

```sh
node --test apps/cute_erp/cute_erp/tests/test_procurement_ui.cjs
```

These use lightweight test doubles and do not certify real browser behavior.
The reference is `https://cuteerp.cocofriday.com/dashboard/purchase`; financial
widgets from that page remain outside the procurement/receiving scope here.

See the requirements, implementation and verification evidence under
[`docs/features/procurement-overview`](../../docs/features/procurement-overview/validation.md).
The test suite mocks role/record-permission boundaries: live multi-user/company
security and nine-width browser checks are still required before UAT signoff.
