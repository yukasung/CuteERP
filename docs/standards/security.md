# Security and permissions

Keep Frappe authentication, sessions, CSRF and authorization intact. Validate
inputs and document/company access on the server for every relevant action.
Frontend visibility and validation are not authorization. Use least privilege.

For each feature check:

- Guest, allowed role, denied role, document ownership and User Permissions.
- Cross-company and cross-site requests, including direct API calls.
- Injection, output escaping, unsafe HTML and untrusted file input where relevant.
- CSRF and session behavior, rate limits and generic authentication/reset messages.
- Pagination, error disclosure and appropriate handling of duplicate writes.
- Logs and error responses do not contain secrets, personal data or credentials.
- DEV/UAT mail, webhooks, payment and notification channels cannot hit production
  recipients or external transactions unintentionally.

Do not routinely use `ignore_permissions=True`, `ignore_validate=True`, direct
updates bypassing events, unrestricted guest APIs, hardcoded admin credentials,
client-only access checks, or disabled CSRF. Exceptions require explicit approval,
security review and narrow scope, even in a development helper. Record existing
occurrences as findings; do not silently change or retroactively approve them.

Keep credentials outside Git, fixtures and diagnostics; use sanitized examples.
Mask authorized production data before use in DEV/UAT. Define secure handling and
retention for test artifacts containing sensitive data.

Review [Frappe security guidance](https://docs.frappe.io/framework-git/security/security-best-practices)
and the installed API implementations. Automated pattern checks are review aids,
not evidence that a feature is secure or company-isolated.
