# Testing and definition of done

Select tests by business impact: unit, integration, system, functional, API,
regression, permissions/security, data integrity, multi-company/site isolation,
responsive, accessibility, performance, smoke and business acceptance as applicable.
Write evidence to the feature validation record, using **passed**, **failed**,
**skipped** or **unverified** with date, command/tool, artifact and actual result.

DEV performs technical checks. UAT performs business/functional acceptance,
regression, permissions/data/isolation checks and release/migration rehearsal.
PROD uses only approved non-destructive smoke, health and monitoring checks.
UAT acceptance must be formal and recorded before PROD approval.

When affected, regress document create/edit/Save/Submit/Cancel/Amend, workflow and
approvals, Role/User/Company Permissions, accounting, stock, reports and integrations.
Use the [responsive matrix](responsive-design.md); HTTP render success does not
prove layout, keyboard behavior or touch usability.

Use disposable masked data and suppress external delivery in DEV/UAT. Mocked
email tests prove only the exercised handler behavior, not real mail deliverability.
Tests involving bypasses/destructive cleanup require the same explicit review as
other exceptional operations. Do not run the existing local user-creation smoke
helper automatically: it is an audit finding pending approval/remediation.

## Ready for UAT

Requirements and acceptance criteria implemented; core baseline preserved; code
in the approved app; supported mechanisms; applicable tests and regression pass;
UI/responsive/accessibility, authorization/isolation, integrity, performance and
upgrade risks evaluated; SDD and reproducible deploy/rollback steps updated.
Known limitations are disclosed. Required unverified checks mean not ready.

## Ready for PROD and release completion

All implementation criteria plus formally accepted UAT, resolved critical defects,
identified immutable release, tested backups/recovery and explicit PROD approval.
Completion requires deployment and post-deployment verification evidence. Neither
this documentation nor source-only CI is a release approval.
