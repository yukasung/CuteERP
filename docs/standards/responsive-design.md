# Responsive design and evidence

Desktop, laptop, tablet and mobile workflows are mandatory. Preserve native
Frappe responsiveness. Prefer Grid/Flexbox and flexible widths; avoid unnecessary
fixed containers and positioning. Framework breakpoints are implementation choices,
not the project acceptance widths below.

| Device category | Required representative widths |
| --- | --- |
| Mobile | 360, 390, 414px |
| Tablet | 768, 1024px |
| Laptop | 1280, 1366px |
| Desktop | 1440, 1920px |

For every affected screen/state, record viewport width and height, orientation,
browser/version, tested commit/artifact, test data, expected/actual result and
screenshot or automation artifact. Include portrait and landscape where applicable.

Checklist:

- No unintended page-wide horizontal overflow, overlapping or clipped controls.
- Readable headings, labels, translated Thai text, help and validation messages.
- Fields stack appropriately and retain relationships; actions remain reachable.
- Navigation, sidebars, workspaces, dashboards and custom pages remain usable.
- Child tables, reports and wide tables allow local scrolling; critical data and
  actions are not hidden. Filtering/pagination remain accessible.
- Modals, dialogs, dropdowns, notifications and charts fit and can be operated.
- Keyboard focus remains visible; touch controls and expanded/error states work.
- Complete affected workflows can be performed, not just viewed, on mobile.

Use browser automation when available; screenshots alone do not verify functional
behavior. Manual tests are valid when recorded. Mark unavailable browser/device
checks **unverified**, never passed. Document unavoidable limits and require
approval for desktop-only custom workflows. No responsive signoff until all
applicable target widths and states have evidence.
