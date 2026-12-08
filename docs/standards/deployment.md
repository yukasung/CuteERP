# DEV → UAT → PROD deployment policy

Exactly three logical deployment environments are approved: **DEV**, **UAT**,
**PROD**. Never skip UAT or deploy directly from DEV to PROD. CI test runners,
disposable test sites and build jobs are verification resources, not deployment
stages. If another actual environment exists, report it and propose a mapping or
migration; do not rename, delete or decommission it automatically.

All source development occurs in DEV. UAT validates reviewed releases and business
behavior; PROD runs only accepted releases. Never edit application source directly
in UAT/PROD, including emergency fixes. Diagnose read-only, reproduce/fix in DEV,
retest in UAT, then deploy with approval. An expedited process needs explicit approval.

| Promotion | Required evidence and authority |
| --- | --- |
| DEV → UAT | Code review; applicable automated/integration/security/regression checks; core protection; responsive evidence; deploy/migration and rollback plan; risks disclosed; release owner authorizes UAT promotion |
| UAT → PROD | Formal business UAT acceptance; critical defects resolved; approved immutable artifact; backups/recovery verified; approved deployment/rollback plan; explicit PROD deployment approval |
| PROD complete | Health/smoke results, errors/performance monitoring, deployed version and owner recorded |

Maintain separate databases, storage, configuration and credentials. UAT should
match PROD software/configuration closely with isolated integrations and secrets.
DEV/UAT cannot send production email, notifications or transactions accidentally.
Do not copy production data without authorization and masking.

## Release record and recovery

Record requirement/review links; core/app revisions and image digest; dependency
versions; target environment; approvals; migration and feature-toggle order; health
checks; downtime/communication owner; backup identifiers and restoration rehearsal;
rollback triggers, responsible owner and data reconciliation plan. Promote the
same accepted artifact to PROD without untested edits or mutable ref rebuilds.

Back up affected database, files and configuration before PROD deployment. Test
migrations in DEV/UAT; identify irreversible steps. A code revert does not reverse
data/schema changes. Restoring PROD databases requires separate explicit approval
and an assessment of transactions after the backup. Never run destructive PROD tests.

## Current implementation boundary

Only local DEV is verified. UAT/PROD resources, secret scopes, approvers, protected
GitHub environments and deployment workflows have not been established/verified.
This task adds source-compliance CI only, not live deployments or approval controls.
Before enabling releases, propose protected environments named DEV/UAT/PROD,
required reviewer gates for UAT acceptance/PROD deployment, restricted credentials,
and immutable artifact promotion. Configure them only with explicit authorization.
Existing Docker build/publish and GitHub Pages workflows are preserved; image/docs
publishing is not evidence of application deployment or accepted UAT.
