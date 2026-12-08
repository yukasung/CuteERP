# Custom API contracts

Use supported Frappe APIs and whitelisted handlers inside the custom app; do not
add an endpoint when an existing supported method satisfies the requirement.
Whitelisting a method does not itself enforce document/company authorization.

For each endpoint document:

- Route/method, purpose, authentication and permitted roles/companies.
- Inputs, field types, required fields and validation, with sanitized examples.
- Output and error contracts, pagination and backward compatibility.
- Business service called, transaction boundary and permissions applied.
- Rate limit and idempotency/retry requirements for consequential operations.
- Tests for guest, allowed/denied access, cross-company requests and invalid input.

Preserve standard endpoint semantics when extending or exceptionally overriding
an API. Critical overrides need impact analysis and explicit approval. Use normal
framework error handling and avoid exposing internals, secrets or personal data.
An error must not lead to a partially committed business operation.

Do not let a separate frontend connect to the database or reimplement financial,
stock or tax logic. Guest endpoints require a specific need and security review;
unrestricted guest APIs are not an authentication workaround.

No new product API is introduced by this governance change. Current Login uses
Frappe's existing authentication and password-reset APIs.
