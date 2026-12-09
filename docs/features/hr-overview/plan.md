Use the existing Employee DocType and permission-filtered queries. Only aggregate counts are returned. Installed DEV apps do not include HRMS, so leave, attendance and payroll are outside this initial dashboard. Reload cute_hr Page and cute_erp Sidebar or run site migration. Restore the previous sidebar revision to roll back navigation; no business documents are modified.

Register: use the standard permission-checked employee list API with deterministic ordering and a 21-row lookahead for pages of 20. Reload cute_employees and the sidebar in DEV. Both the overview action and sidebar open the register.

Attendance uses the standard Attendance DocType when available. The API checks company visibility and document/field read permissions, excludes cancelled documents and fetches one extra row for pagination. No dependency installation or attendance writes. Reload cute_attendance and Cute ERP Sidebar in DEV. Restore the prior sidebar revision to roll back navigation.

Payroll runs: read only permitted Payroll Entry fields with permission-aware pagination, name search and period sorting. Use the native form for payroll actions. DEV lacks HRMS. Reload cute_payroll_runs and the sidebar for installation; restoring the preceding sidebar removes the entry point without modifying payroll data.

The people development page aggregates permission-filtered Employee rows by status and department. Link to supported HRMS lists if installed and readable, applying a company filter when the DocType has one. Open the selected company employee directory for attachments. Reload cute_people_development and the sidebar. Roll back by restoring sidebar navigation.
