# Customization strategy

Choose configuration first, then the least invasive supported extension that
satisfies requirements. Assess existing ERPNext capability before adding code.
The order below guides decisions; it is not a requirement to implement every row.

| Requirement | Preferred approach | Review focus |
| --- | --- | --- |
| Existing setting or process | ERPNext configuration | Avoid rebuilding behavior |
| Field/layout change | Customize Form, Custom Fields, Property Setters | Export scope; mandatory fields |
| Approval/access rule | Workflow, Role/User Permissions | Server enforcement; lifecycle |
| UI convenience | Client Script or app `doctype_js` | Rules also enforced server-side |
| Additional data model | App-owned DocType | Relationships; permissions; migrations |
| Lifecycle logic | `doc_events`, then suitable class extension | Existing hooks and `super()` behavior |
| Shared visual changes | Scoped app CSS/JS and configurable tokens | Blast radius; accessibility |
| Analytics | Supported custom report | Permissions; company; pagination |
| Distinct authenticated workflow | Custom Desk Page | Reuse standard document operations |
| Website or portal flow | App `www/`, templates, Web Form | Guest exposure; auth and routing |
| Separate frontend | Only with explicit architectural approval | APIs, auth, maintenance |
| Core change | Prohibited without explicit approval | Stop and offer supported alternatives |

For each significant choice record: objective, affected modules/DocTypes, rejected
standard options, chosen hook/API and version evidence, security and upgrade risks,
reproducible artifacts, disable mechanism and rollback in the feature plan.

Use filtered fixtures or Export Customizations; review JSON diffs before syncing.
For example `fixtures = [{"dt": "Custom Field", "filters": [["name", "in", ["Customer-custom_example"]]]}]`
is a scope illustration, not a requirement to create that field. Verify that the
field exists and belongs to the feature before exporting. Never export all users,
companies or site data as a shortcut. Fixtures can overwrite existing records.

[Hooks reference](https://docs.frappe.io/framework/user/en/python-api/hooks).
