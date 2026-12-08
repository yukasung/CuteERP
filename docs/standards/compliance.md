# Automated compliance and CI boundaries

Run the source-only checker without installing dependencies:

```sh
python3 .github/scripts/check_customization_governance.py
python3 -m unittest discover -s .github/scripts -p 'test_customization_governance.py'
```

For a local DEV core inspection add `--check-core`. For a reviewed release use
`--strict --check-core`; this also fails review findings and missing core evidence.
Use `--base <available-commit>` for changed-path checks against a review base.
The checker never alters files, executes app tests or deploys anything.

## What is enforced now

| Check | Result handling |
| --- | --- |
| Required standards/templates/skill artifacts | ERROR fails |
| Local Markdown link destinations in required artifacts | ERROR fails; external URLs/anchors are not validated |
| Skill name/description frontmatter | ERROR fails; run skill-creator validator separately for full supported metadata checks |
| Changed source outside approved app/tooling paths | ERROR fails; existing infrastructure and reference locations are retained |
| Core source tracked inside the workspace | ERROR fails |
| High-confidence private-key/GitHub/AWS signatures in app source/config | ERROR fails; values never printed |
| Permission/validation bypass, admin impersonation, guest endpoints, full overrides, obvious SQL writes | REVIEW with file/line; strict mode fails |
| Nested core working-tree status when requested | Dirty core ERROR; missing checkout UNVERIFIED |
| Tracked TailAdmin reference | REVIEW redistribution rights before publishing |

Normal CI mode succeeds only if there are no ERROR findings; REVIEW and UNVERIFIED
remain visible and do **not** constitute compliance approval. Strict mode is a
local/release preparation check and currently fails due to recorded baseline
findings. No unreviewed exception allowlist is provided. Human approval and
remediation are needed before those findings can be accepted or cleared.

The existing `Lint` workflow has an additive, read-only source-governance job.
It checks out history for comparison, uses the existing action versions and
Python runtime, runs checker tests, then the source checker. Original lint,
container-build, docs-publish and image-publish jobs are preserved. No new package
dependency, secret, deployment target, PROD action or external integration is added.
Remote CI has not run until an authorized commit/push triggers it. Branch
protection and required checks are account settings, not established by this YAML.

## Required human/live checks

Static patterns do not prove supported architecture, permission safety, ledger
integrity, absence of secrets, hook compatibility, company/site isolation,
responsiveness, accessibility or performance. Core status checks do not compare
a clean commit against a trusted upstream release; record approved commit IDs and
validate release provenance separately. A clean fork with unauthorized committed
changes can look clean. No scanner is a substitute for review.

CI usually lacks nested runtime repositories, site data and a browser. Run core,
app build/unit/integration/regression, permissions/data/isolation and responsive
checks in isolated DEV; attach evidence to feature validation. Existing linting
and Compose checks cover infrastructure, not all custom app behavior. A dedicated
secret/security scanner and full browser/app CI remain proposed work, requiring
approval for dependencies/infrastructure. Do not automatically run the existing
privileged local HTTP helper pending security review.

The required release pipeline is source validation → core verification → lint →
security review/scanning → automated tests → immutable build/release → DEV
verification → UAT deployment → formal UAT acceptance → explicit PROD approval →
PROD deployment → smoke/monitoring. Only source checks and inherited tooling are
implemented here. Live promotion gates, reviewer settings, immutable custom-app
packaging, credentials, backup/recovery and monitoring remain unconfigured or
unverified, and must be designed/reviewed before deployment is authorized.
