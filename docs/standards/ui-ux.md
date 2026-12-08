# UI/UX and accessibility

Use TailAdmin as the design reference, adapted to existing ERPNext interaction
patterns. A custom screen must remain recognizable as part of the same product.
Keep a reusable set of tokens for colors, typography, spacing, grid and surfaces;
reuse controls for forms, buttons, tables, icons, dialogs and notifications.

Each interactive component needs default, hover, focus, disabled and applicable
loading/error/success states. Each data screen needs loading, empty and failure
feedback. Do not add inert controls or demo authentication providers to real flows.

Apply WCAG 2.2 AA principles where applicable: semantic labels and headings,
logical keyboard order, visible unobscured focus, usable touch targets, sufficient
text/non-text contrast and status announcements. Status must not depend on color
alone. Test validation, zoom/reflow, password visibility and keyboard-only use.
Accessibility is an acceptance activity, not a claim guaranteed by TailAdmin.

Use Frappe `_()`/`__()` and translation catalogs for interface text. Respect
configured dates, times, currency and numbers. Thai is the explicitly chosen Login
default; English remains available by query parameter. New reusable branding
must make client-specific copy and locale policy configurable.

Record component deviations and their reason in the feature plan. Avoid hiding
important information or removing standard controls to achieve a visual match.
See [responsive testing](responsive-design.md) for required viewport evidence.
