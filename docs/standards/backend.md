# Backend extensions

Verify hook behavior using the installed version and official
[hooks documentation](https://docs.frappe.io/framework/user/en/python-api/hooks).
The inspected v16 source supports the mechanisms below; they are not guarantees
for every earlier version or every use case.

| Mechanism | Appropriate use | Caution |
| --- | --- | --- |
| `doc_events` | Add lifecycle validation or reactions | Do not duplicate or bypass core events |
| `doctype_js` | Extend form interaction | Not a server security boundary |
| `extend_doctype_class` | Add class behavior via mixins on v16 | Preserve cooperative `super()` and app ordering |
| `override_doctype_class` | Exceptional full class replacement | Impact analysis and explicit approval |
| `override_whitelisted_methods` | Exceptional endpoint replacement | Preserve contract and auth; critical changes need approval |
| `scheduler_events` | Scheduled app work | Idempotency, failure/retry behavior, operational schedule |
| `permission_query_conditions` | Permission-aware list filtering | Does not replace document access checks |
| `has_permission` | Document permission extensions | Test allowed and denied users |
| `fixtures`, patches | Deployable settings and data evolution | Scope, replay and overwrite review |

Illustration of app-owned lifecycle extension:

```python
# hooks.py inside the approved app; the target module must exist before enabling.
doc_events = {"Customer": {"validate": "cute_erp.events.customer.validate"}}
```

Call existing business services and preserve the document's own validation.
Keep endpoint handling, business logic and data access separate. Log useful,
non-sensitive context and handle specific exceptions; do not swallow a validation
failure and proceed. Background jobs must tolerate retries and concurrent work
without duplicate payments, stock movements or external transactions.

Full overrides and critical business replacements need approval and compatibility
analysis. Never monkey-patch framework internals as an alternative to core edits.
