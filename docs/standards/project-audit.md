# Governance baseline and implementation report

Inspection date: **2026-12-08 (Asia/Bangkok)**. Scope: standards, project skill,
SDD templates and read-only compliance tooling. This report does not approve the
existing application or a release. No business feature, runtime configuration,
framework dependency, live deployment or database change is part of this task.

## 1. Detected versions — verified

Read-only `bench --site development.localhost list-apps` reported Frappe **16.62.2**
(`version-16`), ERPNext **16.62.0** (`version-16`), CuteERP **0.1.0** (`main`).
Source revisions inspected:

- Frappe: `5cd95b920cbf849abe4064a8f83b882d2f9f4ff2`.
- ERPNext: `76df2a3f07707d8741862b28f2dfa18078763580`.

These are observed commits, not approved release identities. The app's package
version/dependency metadata agrees with the runtime; its Git label does not prove
that the untracked monorepo app source has been committed or released.

## 2. Existing architecture — verified

Root is a Frappe Docker-derived monorepo with Compose configurations, image
recipes, overrides, tests and VitePress docs. Local Docker services are Frappe
Bench, MariaDB 11.8, Redis cache and Redis queue. The workspace is mounted as
`/workspace`; bench is `/workspace/development/frappe-bench`. The local site is
`development.localhost`, with ports bound locally. Development uses mutable
`frappe/bench:latest` and `redis:alpine`; release versions/digests are not pinned.

Product source is under `apps/cute_erp/`; the bench app entry is a relative symlink.
The app uses Python, Jinja, scoped CSS and a small JS enhancement. It inherits
Frappe Login rather than introducing a React frontend. The local TailAdmin Pro
reference is a separate React/TypeScript/Vite/Tailwind template, not the runtime UI.

## 3. Existing Custom Apps and customizations — verified

`cute_erp` is installed alongside Frappe and ERPNext. It provides `/login` and
forgot-password styling, CuteERP text branding/favicon, Thai as the default with
an explicit English option, translations and tests. It uses standard login/reset
endpoints. No business DocTypes or schema patches were found in this custom app.
This was a source inspection, not an exhaustive query of database-stored Client
Scripts, Custom Fields, Property Setters or manually configured site records.

## 4. Existing environments and configuration — verified / unverified

- **DEV verified:** local `development.localhost` and Docker development services.
- `.devcontainer/` and `development/frappe-bench/` are ignored by root Git;
  reproducing the exact local configuration from the remote alone is incomplete.
- Root Compose and overrides are reusable infrastructure examples, not evidence
  of an actual UAT or PROD deployment. Existing test site names in Compose tests
  identify test resources, not additional logical deployment stages.
- **UAT/PROD unverified:** no live target, accepted release, backup/restore evidence,
  approver setup or application promotion gate was established by this inspection.
- No additional actual CuteERP deployment environment was identified in the
  inspected workspace workflows/configuration. GitHub account-level environments,
  branch protections, secrets and external deployments were not queried.
- Other Docker containers exist on the machine but are outside this project's
  scope; their names are not interpreted as CuteERP environments.

## 5. Created files

- Project skill: `.agents/skills/erpnext-customization/SKILL.md` and
  `agents/openai.yaml` under that skill folder.
- `docs/standards/index.md`, the 16 requested topic standards, `compliance.md`
  and this `project-audit.md`.
- `docs/templates/requirements.md`, `plan.md`, `validation.md` and
  `docs/features/index.md` (guidance, not fabricated historical feature signoff).
- `.github/scripts/check_customization_governance.py` and its focused test module.

## 6. Updated files

`AGENTS.md` consolidates prior valid instructions, strengthens core protection,
adds approval and environment rules, and links detailed standards. Root `README.md`
and `docs/index.md` link the standards. `.github/workflows/lint.yml` gains an
additive source-governance job; original workflows and pre-commit configuration
remain intact. Existing untracked app/reference work and prior `.gitignore` edits
are preserved, not included in any commit by this task.

## 7. Established customization standards

Configuration/extension first; approved app boundaries; filtered exports;
server-enforced auth and business rules; Document lifecycle and ledger protection;
company/site isolation; documented APIs; scoped branding; minimal dependencies;
performance and upgrade assessment; proportionate SDD and evidence-based completion.
Framework capability and project policy are distinguished in the standards index.

## 8. Responsive standards

Mandatory acceptance widths: 360, 390, 414, 768, 1024, 1280, 1366, 1440 and 1920px.
Record height/orientation/browser, state, screenshot/automation evidence, touch,
keyboard and functional outcomes. Do not infer compatibility from CSS breakpoints
or HTTP render checks. Missing evidence blocks responsive signoff.

## 9. Created Codex skill

`erpnext-customization` includes requirement discovery, source/version inspection,
mechanism matrix, impact/security/data/responsive/upgrade analysis, SDD, DEV-only
implementation, tests/regression/core review, UAT preparation, deployment/rollback
and final review. It links topic standards progressively and retains normal
implicit discovery. It is project-local and portable with its repository docs;
no global skill installation or external service is required.

## 10. Architectural risks — existing, not fixed here

| Finding | Impact / proposed follow-up |
| --- | --- |
| Login inherits core template and selects internal classes/DOM | Upgrade regression and source-contract review; no compatibility guarantee from inheritance alone |
| Branding, route locale and some CSS values hardcoded | No configurable per-client branding/off switch or proven native UI fallback; design settings separately |
| Login updates request-local locale and guest cookie | Version-sensitive behavior; verify browser locale/auth/reset end to end before release |
| Custom app lives in monorepo subdirectory | Generic app-image workflow expects an app repository; production packaging/install strategy still needs approved design |
| Local setup and runtime are ignored/mutable | Review sanitized reproducible DEV setup and immutable release manifests; no config changes authorized here |
| App dependency ranges allow later v16 releases | Ranges are not a verified upgrade compatibility matrix |
| Docs base/theme/workflows still use Frappe Docker defaults | Evaluate CuteERP documentation publishing separately; do not silently replace upstream setup |
| TailAdmin reference identifies as Pro; source is untracked locally | Verify redistribution rights before any public commit/push |

## 11. Existing violations / governance gaps — not approved exceptions

- **ERPNext core is already dirty:** `islands/yarn.lock`, 241 insertions and one
  deletion relative to HEAD at task start. Frappe working tree was clean. This
  predates this governance task; attribution/intent is not inferred. Preserve it,
  investigate separately, and obtain approval before remediation or reverting.
- Local HTTP smoke helper uses `ignore_permissions=True`, Administrator context,
  commits, user creation and forced cleanup. These require explicit scoped
  security review under the new policy; the site-name guard is not proof of safe
  execution. Do not run it automatically or consider tests universally exempt.
- Test code unwraps a reset handler and mocks boundaries. It is unit evidence,
  not proof of live reset delivery or rate-limit behavior.
- Existing Login lacks full SDD records, nine-width responsive evidence,
  accessibility evidence, multi-company/site assessment and formal UAT acceptance.
  Do not retrospectively mark these passed.
- Local DEV configuration contains simple credential literals. Values are not
  reproduced here. Do not reuse it in UAT/PROD; sanitization/secrets management
  needs separate authorized work.
- Runtime sites/configuration were not exhaustively audited for security or all
  database-stored customizations. Missing checks remain unverified.

## 12. Automated compliance mechanisms

The source checker detects required documents/skill metadata/local link targets,
changed code placement, accidentally tracked core paths and some credential and
unsafe-operation signatures. Optional local core checks inspect nested Git status.
An additive CI job runs checker tests and source checks with review-base history.
See [compliance](compliance.md) for severity, strict mode and deliberate limitations.
No security certification, browser suite, live app CI, human approval automation
or deployment gate is claimed. High-risk findings need human review.

## 13. DEV → UAT → PROD policy

Only these three logical environments are approved. Develop/fix in DEV, validate
business behavior in UAT, and promote the same approved immutable artifact to PROD
only after formal UAT acceptance, explicit PROD approval and verified backup/
recovery. No direct UAT/PROD source changes or skipped stage, including hotfixes.
Actual protected environments, approvers and production workflows remain pending
separate authorization; nothing is provisioned/deployed by this task.

## 14. Verification results

| Check actually executed | Result |
| --- | --- |
| Focused governance checker tests | Passed, 8 tests |
| All existing plus new `.github/scripts/test_*.py` with DEV Python 3.14.10 | Passed, 39 tests |
| Initial all-script run on host Python 3.9.6 | Failed, 8 errors in existing timestamp parsing; rerun on the configured CI Python 3.14 runtime passed without code changes |
| Source checker, normal mode | Exit 0: zero ERROR, five REVIEW, core UNVERIFIED in this mode |
| Strict checker with local core inspection | Exit 1: existing ERPNext dirty tree and five review findings; Frappe clean |
| Official skill-creator `quick_validate.py` | Passed using existing DEV Python/PyYAML; host attempt lacked PyYAML, no package installed |
| Workflow and skill UI metadata YAML parsing | Passed using existing DEV PyYAML; original lint job retained, additive job has read-only permission and no deployment environment |
| Required document local links | Passed via source checker; external URLs/anchors not covered |
| Core pre-task/post-task Git diff and status comparison | Identical for both core repositories, including the pre-existing ERPNext lockfile change |
| `git diff --check` | Passed for tracked changes; new text artifacts additionally checked for whitespace |
| Remote GitHub CI, full pre-commit, VitePress build | Not run; no commit/push or new dependency installation authorized |

Historical seven-test Login and HTTP auth results from earlier tasks are not rerun
or reclassified as proof of governance compliance. No privileged app helper or
application build/deployment is executed for this documentation/tooling task.

## 15. Known limitations

No browser responsive/accessibility verification, live UAT/PROD assessment,
production data inspection, backup rehearsal, upgrade testing or app deployment.
Static patterns can miss violations and report benign tests. Markdown anchors
and remote URL reachability are outside the local link checker. Skill discovery
metadata validation is not a behavioral evaluation in a fresh Codex session.
No dependency was installed; full pre-commit and VitePress builds are not assumed.

## 16. Decisions/defaults without further clarification

Kept technical documents in English to match existing docs and agent instructions,
while retaining Thai user communication and the explicitly chosen Thai Login.
Used the requested document paths with an index and audit/compliance pages to
avoid repeating long rules in `AGENTS.md`. Used standard-library Python tooling
and an additive CI job; no new package, infrastructure or branching model.
Treat test sites and CI jobs as resources within DEV/UAT verification, not fourth
deployment environments. Missing approvers/infrastructure are prerequisites, not
invented people or silently provisioned resources.

## 17. Recommended next steps

Review these standards and existing findings. Authorize a separate investigation
of core lockfile drift and security remediation of the local smoke helper. Prepare
Login SDD and complete responsive/accessibility/isolation/upgrade evidence. Design
configurable branding/disable behavior and immutable monorepo app packaging. Then
authorize isolated UAT/PROD setup, protected approvals, backups/recovery and
monitoring. Request commit/push explicitly after reviewing the concrete changes;
this task does not commit or push them.
