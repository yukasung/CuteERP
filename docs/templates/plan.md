# Feature plan — <feature>

Status: Draft. Requirements: <link>. Owner: <owner>. Target release: <revision>.

## Evidence and approach

Record installed core/app versions and source evidence, existing functionality,
selected supported mechanism and alternatives. List affected modules/DocTypes,
app boundaries and frontend/backend/data changes. Mark assumptions explicitly.

## Interfaces and risks

Describe APIs/I/O, data flow, permissions and company/site isolation; integrity,
transaction/retry behavior; frontend, Thai localization, responsive/accessibility
strategy; dependencies, performance, private APIs/DOM coupling and upgrade risks.
Record mitigation and required approvals before gated operations.

## Implementation and verification

Specify DEV steps, filtered fixtures/exports, schema/migration dependencies and
replay behavior; required tests and regression; evidence to collect. Link the
validation record. State how existing features remain intact.

## Release and rollback

Define DEV → UAT → PROD promotion, immutable artifact/version, approvers,
configuration/secrets and external integration isolation, backup/recovery,
rehearsal, post-deployment health checks and monitoring owner. Describe disable
and rollback steps; irreversible changes and post-backup transaction loss need
explicit review. No release is approved merely by completing this template.
