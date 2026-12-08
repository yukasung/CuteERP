---
name: erpnext-customization
description: Plan, implement, or review ERPNext/Frappe customizations using approved Custom Apps, supported extensions, SDD, and DEV to UAT to PROD governance. Use for forms, pages, reports, APIs, business rules, branding, and related customization reviews; not generic Docker maintenance or unrelated frontend projects.
---

# ERPNext customization

Read the repository's `AGENTS.md` first. In this repository it is
[../../../AGENTS.md](../../../AGENTS.md); detailed standards are under
[../../../docs/standards/](../../../docs/standards/index.md). Resolve these links
relative to this skill directory, not the shell working directory. When reusing
this skill in another project, discover its root, apps and versions rather than
assuming CuteERP paths or copying audit facts as current truth.

## Workflow

1. Clarify the business requirement, acceptance, users and company/site boundary.
   Inspect the environment, current Git status and nested core repositories,
   installed versions, app list, deployment, conventions and existing customization.
2. Look for existing ERPNext functionality/configuration. Select the simplest
   adequate mechanism using the matrix below. Verify hooks against installed
   source and [official hooks docs](https://docs.frappe.io/framework/user/en/python-api/hooks).
3. Analyze architecture and impact: affected modules/DocTypes, app ordering,
   compatibility, dependencies and disable/rollback path. Do not treat core-free
   code as automatically upgrade-safe. Identify private API and selector coupling.
4. Check security/permissions, document/company/site isolation, transaction and
   ledger integrity, responsive/accessibility needs and performance. Read only
   the relevant linked standards, not the entire corpus by default.
5. For significant work prepare/update requirements, plan and validation under
   `docs/features/<feature>/`, using project templates. For small changes update
   an existing record proportionately. Obtain explicit approval for gated actions;
   do not infer approval from a completed specification.
6. Implement only in DEV, inside an approved Custom App, preserving standard
   functionality. Never edit core, install dependencies, introduce frameworks or
   make major architecture changes without explicit approval. Keep exports scoped
   and reproducible; no production data or credentials in fixtures.
7. Run applicable automated/functional/integration and regression tests, including
   denied permissions, company/site isolation, integrity and retry behavior. Use
   masked data and isolated integrations. Do not execute privileged/destructive
   test helpers unless specifically authorized and reviewed.
8. Verify responsive and accessibility behavior at required widths; record actual
   results and screenshots/automation artifacts. Missing tools mean unverified,
   not passed. Compare nested core diffs/status with the pre-task baseline.
9. Prepare UAT with tested immutable artifacts, migration and rollback instructions,
   backup/recovery needs, review evidence and disclosed limits. All defects return
   to DEV; no direct UAT/PROD source edits. Preserve DEV → UAT → PROD sequence.
10. Review final implementation against requirements and definition of done. Report
    changed files, checks actually run, risks and missing evidence. Commit/push,
    PROD deployment and restore require explicit approval. Never claim unperformed
    deployment, acceptance, responsive or security verification.

## Mechanism decision matrix

| Need | Start with | Read |
| --- | --- | --- |
| Existing feature or setting | Standard configuration | [Customization](../../../docs/standards/customization.md) |
| Fields/layout | Customize Form, Custom Fields, Property Setters | [Frontend](../../../docs/standards/frontend.md) |
| Approval/access | Workflow, Role/User Permissions | [Security](../../../docs/standards/security.md) |
| Form interaction | Client Script or app `doctype_js` | [Frontend](../../../docs/standards/frontend.md) |
| Data model / lifecycle | App DocType, `doc_events`, suitable v16 class extension | [Backend](../../../docs/standards/backend.md) |
| Analytics / unique workflow | Custom report or Desk Page | [Architecture](../../../docs/standards/architecture.md) |
| Website / branding | App templates, scoped assets, configurable settings | [UI/UX](../../../docs/standards/ui-ux.md) |
| Separate frontend / full replacement | Architectural approval first | [Customization](../../../docs/standards/customization.md) |

Supported candidates include `doc_events`, `doctype_js`, `extend_doctype_class`
(v16+), `override_doctype_class`, `override_whitelisted_methods`, `scheduler_events`,
`permission_query_conditions`, `has_permission`, fixtures and patches. Applicability
and ordering must be verified. Prefer extension to full replacement; critical
method/class overrides require explicit impact review and approval.

## Review checklists

- **Frontend:** TailAdmin is CuteERP's primary reference; use existing Frappe APIs,
  scoped styles, translations and meaningful states. Preserve mandatory fields,
  document actions and enabled auth methods. Do not copy commercial reference
  source into a public release without rights. No new framework by implication.
- **Responsive:** test 360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920px; relevant
  orientations, keyboard/touch, form/table actions, overflow and dialogs. Details:
  [responsive standard](../../../docs/standards/responsive-design.md).
- **Security/data:** server auth and document/company checks; CSRF, input/output
  safety, no routine permission/validation bypass or unrestricted guest API; no
  direct ledger/schema writes. Distinguish `get_list` from permission-bypassing
  reads. See [database](../../../docs/standards/database.md) and
  [multi-company](../../../docs/standards/multi-company.md).
- **Upgrade:** versions/revisions, documented hook support, app-order conflicts,
  DOM/private API risks, exports/migrations and regression coverage. See
  [upgrade compatibility](../../../docs/standards/upgrade-compatibility.md).
- **Release:** reviewed DEV implementation → UAT acceptance of the exact artifact
  → explicit PROD approval; isolated secrets/integrations, backups, migration and
  recovery rehearsal, smoke checks and monitoring. No extra environments or
  unapproved expedited path. See [deployment](../../../docs/standards/deployment.md).

## Prohibitions and definition of done

No core edits, silent reverts, unapproved dependencies/infrastructure, direct
UAT/PROD source edits, unsafe database operations or security workarounds.
If a supported mechanism cannot meet the need, stop the affected action and
present alternatives and risk. Existing violations are findings, not exceptions.

Ready for UAT means requirements, supported implementation, core preservation,
applicable tests, security/data/isolation, responsive/accessibility evidence and
SDD/deploy/rollback documents are satisfied. Ready for PROD additionally requires
formal UAT acceptance, approved immutable release, recovery readiness and explicit
PROD approval. Release completion needs actual post-deployment evidence.
Use [testing](../../../docs/standards/testing.md) and
[compliance](../../../docs/standards/compliance.md) to distinguish automated
source findings from human review and live verification.
