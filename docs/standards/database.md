# Database and data integrity

Use DocTypes, Custom Fields and supported migrations for schema changes. Never
alter standard schema through ad hoc SQL. Use Document operations for business
writes so lifecycle and validation run; do not directly modify General Ledger,
Stock Ledger, valuations, taxation, receivables/payables or financial reporting data.
Preserve Draft/Submit/Cancel/Amend and workflow behavior.

The [Database API](https://docs.frappe.io/framework/user/en/api/database) distinguishes
permission-aware queries from low-level operations. `frappe.get_list` applies
session permissions; `get_all` bypasses them. Direct database setters bypass
Document validation/events. ORM usage alone is not proof of authorization.

For custom endpoints, validate document and company access before returning data.
Parameterized SQL can be considered for justified complex read queries, with
explicit permission filters and review. Never interpolate user input into SQL.
Avoid N+1 queries and unbounded lists; document complex query purpose and limits.

Preserve transaction boundaries and relationships. Avoid manual commits in request
business logic; define idempotency, concurrent updates and retry behavior for
transaction-sensitive actions. Exceptions to normal validation require approval.

Migrations must specify prerequisite versions, dependencies, impact, replay safety,
backup, validation and rollback/recovery. Review filtered fixtures for overwriting
client settings. Destructive or irreversible operations need explicit approval.
Code rollback does not reverse schema/data migrations; assess transaction loss
before any restore. Never run destructive tests against PROD.
