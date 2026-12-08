# Git, review and traceability

Preserve existing repository and branch conventions: root `main`, `origin` CuteERP,
`upstream` Frappe Docker. No new branching model is imposed. Keep focused changes
and review before merging. Explicit approval is required before commit/push,
force-push, history rewrites or reverting others' changes.

Before editing record root/nested status and revisions, including pre-existing
changes. After editing compare status/diffs, staged files and ignored app paths.
Root Git status alone cannot detect modifications inside ignored core repositories.
Use Git status, staged/unstaged binary diffs and file/revision checks for core.
Report an existing dirty core separately from current-task modifications.

Custom code, targeted exports, app dependencies, docs, project skills and sanitized
deployable config belong in Git. Runtime sites, secrets, uploads, backups, logs,
virtual environments and generated dependencies do not. Stage explicit paths;
never add the TailAdmin Pro reference wholesale without verified publishing rights.

Use feature requirements/plan/validation IDs to connect reviews, commits, release
versions, test artifacts and approvals. Record immutable app/core commits and
image digests; a mutable branch or `latest` image is not a release identity.

Existing untracked app/docs work must be reviewed, not silently committed by this
governance task. Existing lockfile drift is not an authorized baseline exception
for release; it requires investigation/approval outside this assignment.
