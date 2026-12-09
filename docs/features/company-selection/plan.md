# Implementation

The custom app boot_session hook checks Company read access and fetches up to two permission-filtered names. Only a unique name becomes the automatic company. Custom pages use this Desk context for initialization; scoped styles hide the filter and company-only cards. The receipt action carries the selected company to Stock Entry.

Native Desk document forms, Frappe dialogs and query reports use a matching primary Company Link control. Set blank required fields through the native setter for new forms, dialogs and reports. Preserve historical values. Recheck form-refresh, dialog shown and asynchronous query report filter setup after framework upgrades. Server-side authorization remains the responsibility of each underlying operation.

Deploy app code and clear site cache; reload Desk to rebuild boot context after changes to company access. Roll back the page initialization, boot hook and assets together. No schema or business-data migration is required.
