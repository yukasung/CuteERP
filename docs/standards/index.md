# CuteERP development standards

These are project rules for all developers and AI agents, not claims that Frappe
requires this particular governance process. They apply to new work; the
[baseline audit](project-audit.md) records existing debt without approving it.
The project-level [AGENTS.md](../../AGENTS.md) carries mandatory core and release
restrictions. [The reusable skill](../../.agents/skills/erpnext-customization/SKILL.md)
routes customization tasks through these standards.

## Topic map

| Need | Standard |
| --- | --- |
| Choose a mechanism | [Customization](customization.md) |
| App boundaries and evidence | [Architecture](architecture.md) |
| Pages, forms and branding | [Frontend](frontend.md) |
| Inputs, forms and shared components | [Component rules](ui-components.md) |
| Device coverage | [Responsive design](responsive-design.md) |
| Design and accessibility | [UI/UX](ui-ux.md) |
| Events and extensions | [Backend](backend.md) |
| Schema and transactions | [Database](database.md) |
| Authentication and authorization | [Security](security.md) |
| Companies versus independent clients | [Multi-company](multi-company.md) |
| Endpoint contracts | [API](api.md) |
| Code conventions | [Coding](coding-standards.md) |
| Query and asset cost | [Performance](performance.md) |
| Version and upgrade review | [Upgrade compatibility](upgrade-compatibility.md) |
| Evidence and regression | [Testing](testing.md) |
| Review, baseline and releases | [Git workflow](git-workflow.md) |
| DEV → UAT → PROD | [Deployment](deployment.md) |
| Automated checks and their limits | [Compliance](compliance.md) |

Significant features use the [requirements](../templates/requirements.md),
[plan](../templates/plan.md) and [validation](../templates/validation.md) templates.
See [feature records](../features/index.md). Existing Docker documentation remains
valid operational reference; it is not authorization for deployment.

## Official references and local verification

- [Frappe hooks](https://docs.frappe.io/framework/user/en/python-api/hooks)
- [Database API](https://docs.frappe.io/framework/user/en/api/database)
- [Controllers](https://docs.frappe.io/framework/user/en/basics/doctypes/controllers)
- [Security best practices](https://docs.frappe.io/framework-git/security/security-best-practices)

Use these together with the installed version's source. Website guidance may
change; source paths and findings in the audit identify what was actually checked.
The strict approval gates, nine viewport targets and SDD workflow are **project
policy**, not framework guarantees.
