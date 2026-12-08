# Performance review

Assess significant customizations against the existing workflow before and after
the change. Choose acceptance thresholds in the feature requirements using
representative data and devices; do not invent a universal SLA for every screen.
Record dataset size, environment, query counts/timing, payload and asset sizes.

Avoid N+1 and unbounded queries. Paginate lists and reports, fetch only required
fields, and batch appropriate reads. Verify that optimizations retain permissions
and company filters. Long tasks belong in suitable supported background jobs with
progress, retries and duplicate protection rather than blocking requests.

Minimize frontend dependencies, CSS/JS weight and redundant API requests. Test
slow responses, loading behavior and mobile interaction, not just initial render.

Caching needs scoped keys, invalidation, expiry and a documented stale-data model.
Do not leak one company/user/site's results to another. Evaluate complexity and
operational cost before adding caches or infrastructure; new infrastructure and
dependencies require approval. Record unmeasured impact as unverified.
