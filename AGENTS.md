# CuteERP — mandatory development instructions

## Purpose and references

Develop ERPNext custom forms and pages using **TailAdmin in
`references/admin-template/` as the primary UI design reference**. Communicate
with the user in Thai. Keep product code in approved Custom Apps.

Read [standards](docs/standards/index.md) and use the project skill
[erpnext-customization](.agents/skills/erpnext-customization/SKILL.md) for ERPNext
customization work. Read only the relevant topic documents. Follow the user's
current scope; documentation/governance work does not authorize feature changes.

## Core protection — mandatory

- NEVER edit, delete, rename, move, or overwrite Frappe/ERPNext core files,
  standard DocTypes, templates, scripts, styles, or business logic.
- NEVER fork, patch, replace core components, or change framework internals
  without explicit approval. A core edit requires explicit approval; explaining
  the need does not constitute approval. Prefer a supported alternative.
- If no supported extension meets the requirement, stop the affected work and
  report limitations, alternatives, impact, risks, and rollback before approval.
- Capture nested Git status before/after changes. Preserve pre-existing developer
  changes; never automatically revert them. See the [baseline audit](docs/standards/project-audit.md).

## Architecture and customization strategy

- Inspect actual app versions, deployment, existing functionality, hooks, and
  neighboring code first. Never infer versions or environments from folder names.
- Prefer configuration, Customize Form, Custom Fields, Property Setters,
  workflows and permissions, then supported scripts, DocTypes, hooks, reports,
  and pages. Choose the simplest adequate mechanism; this is not a rigid sequence.
- Approved app: `apps/cute_erp/`. Its source is outside the ignored bench and
  linked to `development/frappe-bench/apps/cute_erp/`. Use its documented local
  installer; do not unignore the bench or initialize a nested app Git repository.
- Separate UI, business rules, data access, and configuration. Reuse standard
  validation and document lifecycle; isolate client-specific settings.
- Export targeted fixtures/customizations and app-owned DocTypes to Git-eligible
  files. Inspect export scope and migration behavior; never export site data or secrets.
- Use `doc_events`, `doctype_js`, permission hooks, and applicable v16 extensions;
  prefer `extend_doctype_class` to full replacement when suitable. Check actual
  framework behavior and app ordering. Document every override's compatibility risk.

## Frontend, UI/UX, and responsive design

- Inspect relevant TailAdmin reference pages/components before implementation.
  Keep the reference intact; production assets belong inside the custom app.
  Read its nested `AGENTS.md` when working there; its React rules are subtree-only.
- Use existing Frappe Form APIs and components. Preserve validation, permissions,
  Save/Submit/Cancel/Amend, navigation, and existing enabled authentication methods.
- Scope CSS; centralize reusable design tokens and configurable branding. Avoid
  global resets, fragile DOM selectors, unnecessary dependencies and `!important`.
- New frontend frameworks or separate frontends require explicit approval.
- Support Thai and translation helpers, configured formats, clear loading/empty/
  success/error states, accessible labels, keyboard navigation, visible focus,
  sufficient contrast, and applicable WCAG 2.2 AA criteria.
- The current Login defaults to Thai by user request; do not silently reverse
  that decision. Other interfaces respect configured locale. Record branding and
  locale hardcoding as debt when reusable client configuration is required.
- Test affected screens at **360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920px**,
  including relevant orientations, touch, overflow, labels, tables and actions.
  Preserve essential mobile workflows; desktop-only workflows need approval.
  Never claim responsive support without evidence; record unavailable checks.
- Do not publish TailAdmin Pro source/assets without established redistribution
  rights. Preserve upstream licenses and attribution.

- For UI work in every module, read and follow the
  [input, form and component rules](docs/standards/ui-components.md). Update that
  document when reusable component rules change.

## Reload and verify after UI edits

- After each UI change, the agent must reload the affected browser page itself
  and inspect the result before reporting success. Do not routinely hand this
  step to the user. Use a separate test tab if the user's page has
  unsaved input; do not discard user work to refresh it.
- For CSS/JavaScript changes, bypass browser cache when reloading or use the
  project's versioned asset URL. Wait for a successful asset rebuild if required.
- For Python changes, wait for the DEV server to reload before checking the page.
  Restart only the affected DEV service if automatic reload fails.
- Automatic Desk live reload does not verify a feature. Check the edited screen,
  relevant states and browser errors. Login/static assets still need page refresh.
- If browser tools are unavailable, report that visual/interaction verification
  is unverified. HTTP checks do not substitute for a browser reload and inspection.
- DEV process configuration is tracked in `resources/Procfile.dev` and referenced
  by the local Compose command. Do not enable development reload in UAT or PROD.

## Backend, API, data integrity, and security

- Enforce authentication and document/company authorization on the server.
  Frontend checks do not grant access. Preserve CSRF and standard auth controls.
- Use supported ORM/Document operations for business writes. Do not directly
  change standard schema, accounting/stock ledgers, or bypass document events.
  `get_all` and low-level database APIs do not imply permission enforcement.
- Validate inputs, parameterize necessary SQL, escape output, paginate results,
  document API contracts, and handle duplicate/retried transactional requests.
- Do not routinely use `ignore_permissions`, `ignore_validate`, unrestricted guest
  APIs, direct SQL writes, or disabled security controls. Exceptions require
  explicit approval, justification, narrow scope, and security review, including
  test helpers; existing occurrences are findings, not blanket exemptions.
- Distinguish companies within one site from independent clients on separate
  sites/databases. Test allowed and denied company access and cross-site isolation.
- Never hardcode or log credentials, tokens, personal data, or production secrets.
  Production data needs authorization and masking before use in DEV or UAT.

## Coding, performance, upgrades, testing, and documentation

- Follow existing Python/JS/CSS conventions and formatting tools; keep focused
  functions, useful type hints, narrow exception handling, and minimal changes.
- Avoid N+1 queries, unbounded lists, large unnecessary assets, and blocking jobs.
  Evaluate caching invalidation and infrastructure costs before adding complexity.
- Record version dependencies and verify supported hooks against official docs
  and installed source. Core-free code still needs upgrade regression testing.
- Significant features use `docs/features/<feature>/requirements.md`, `plan.md`,
  and `validation.md`; start with [templates](docs/templates/requirements.md).
  Small low-risk changes can update one existing document proportionately.
- Run applicable unit/integration/functional/regression, permission, security,
  data-integrity, isolation, responsive, accessibility and performance checks.
  Preserve accounting, stock, workflows and integrations when affected.
- Classify evidence as passed, failed, skipped, or unverified. Documentation-only
  changes need document/link/skill checks, not a live application deployment.

## Git and local operations

- `origin` is `yukasung/CuteERP`; `upstream` is `frappe/frappe_docker`.
  Root `compose.yaml`, `overrides/`, `images/`, `resources/` are infrastructure.
- Inspect root/nested Git status. Stage explicit paths; retain existing user work.
  Do not commit/push, force-push, rewrite history, or revert changes without approval.
- Keep custom app source, filtered fixtures, docs, skill and deployable config
  version-controlled. Verify actual tracked source before claiming a commit/push.
- Exclude `.env`, site secrets/data, uploads, backups, databases, logs, environments,
  dependencies, generated output and `.DS_Store`; retain sanitized examples.
- Current DEV uses `.devcontainer/docker-compose.yml` (ignored), service `frappe`,
  workspace `/workspace`, bench `/workspace/development/frappe-bench`, and site
  `development.localhost`. Recheck running Compose project/container names first.
  See [app setup](apps/cute_erp/README.md); never print secret configuration values.

## DEV → UAT → PROD — mandatory

- Exactly three approved logical deployment environments: **DEV, UAT, PROD**.
  CI runners, test sites and build jobs are not additional deployment stages.
- Develop source only in DEV. Promote **DEV → UAT → PROD**, never directly to PROD.
  Fix UAT/PROD defects in DEV, retest, then promote through UAT again.
- Do not edit source in UAT/PROD, modify their configurations without approval,
  create extra environments, or silently rename/decommission existing ones.
- UAT requires reviewed code, applicable passing tests, core protection, responsive
  evidence, migration/rollback instructions and disclosed limitations.
- PROD requires formal UAT acceptance, the same approved immutable artifact,
  explicit deployment approval, verified backups/recovery, approved migrations,
  post-deployment smoke checks and monitoring. No destructive PROD testing.
- Reverting code does not undo migrations. Restoring PROD databases requires
  explicit approval and a documented assessment of post-backup transaction loss.

## Approval requirements and definition of done

Before gated actions, provide the reason, alternatives, expected impact, risks and
rollback, then obtain explicit approval unless that specific action is already
explicitly authorized. Gates cover: core changes; new frameworks/frontends;
major architecture/infrastructure changes; extra environments; critical overrides;
security/permission exceptions; destructive data changes or irreversible migrations;
new dependencies; framework upgrades; UAT/PROD config changes; PROD deployment or
restore; deleting/replacing apps or business functionality; commits and pushes.

Implementation is ready for UAT only when requirements, relevant tests, core/data/
permission/isolation checks, responsive/accessibility evidence, upgrade/performance
review, SDD and deployment/rollback documentation are satisfied. Report gaps rather
than marking them done. PROD readiness additionally requires accepted UAT and
release approvals; release completion requires post-deployment evidence.
