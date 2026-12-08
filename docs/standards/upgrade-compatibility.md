# Upgrade compatibility

Unmodified core is necessary but does not guarantee compatibility. Record the
Frappe/ERPNext/custom-app version tuple, immutable revisions, hooks, templates,
selectors, API contracts and dependencies for every release.

Review checklist:

- Confirm mechanisms in installed source and current official docs.
- Identify deprecated/private APIs, DOM/CSS coupling and full override conflicts.
- Review app order and class-extension method resolution with multiple apps.
- Re-render templates and verify retained authentication/permission behavior.
- Test migrations/fixture overwrite scope, translations, assets and disable paths.
- Run affected document/workflow, accounting/stock and integration regressions.
- Repeat responsive/accessibility and company/site isolation checks where affected.
- Prepare backup/recovery; test the candidate version in DEV then UAT before PROD.

Framework/dependency upgrades require explicit approval, a compatibility plan and
rollback/recovery assessment. Never change version ranges silently to suppress a
failed install. Promote the same approved artifact to PROD.

Verified baseline versions and existing risks are in [the audit](project-audit.md).
The app currently permits a v16 version range; it is not a proven compatibility
matrix and does not pin deployable release revisions.
