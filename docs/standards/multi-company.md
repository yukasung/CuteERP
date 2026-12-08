# Multi-company and independent clients

A single ERPNext site may contain several companies. Independent clients needing
tenant isolation require distinct sites/databases and appropriately isolated
storage, credentials and service access. Do not treat company filtering as a
substitute for site/database isolation or claim that sites isolate shared host
infrastructure automatically.

Keep common behavior in the approved shared app; isolate per-client settings,
feature controls, branding and rules. Avoid hardcoded company identifiers or one
client's fixture overwriting another's setup. Additional client-specific apps
need a justified boundary rather than duplicated shared logic.

For reports, APIs, jobs and caches identify the active site, permitted companies,
document relationships and intended user. Do not trust company/site identifiers
supplied by the browser. Include site/company/user context in cache keys where
required; do not share scoped results accidentally.

Validation must include users allowed only company A, only company B, both, and
neither, with permitted and forbidden direct requests. Verify related documents,
exports, reports and job execution. For independent sites, test that one site's
session/credentials and identifiers cannot retrieve another site's records.
Record prerequisites and evidence; the current single-site Login tests do not
establish multi-company or multi-tenant isolation.
