# Implementation

Six custom pages replace browser date/month inputs with Frappe Date controls. User interaction uses native onchange; presets and reset actions set the control value directly before refreshing. VAT uses the native picker in month view and queries the first day of the selected month. Shared Desk styles apply the TailAdmin calendar to Date, Datetime and DateRange inputs. The asset includes its MIT license from the free TailAdmin React template (calender-line.svg at eedfdf8175435f2118ba9c9ac3ab7ba22873dd36).

Deploy page scripts, hooks, images and styles together. Clear site cache and reload Desk. Rollback restores the preceding assets and pages; no document or schema changes.
