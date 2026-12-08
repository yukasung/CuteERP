"""Authenticated, read-only entry point for the purchasing overview."""

import frappe

from cute_erp.services.procurement import read_overview


def has_app_access():
    """App navigation visibility; the endpoint still enforces its own permissions."""
    roles = {"Purchase User", "Purchase Manager", "Stock User", "Stock Manager", "System Manager"}
    return bool(roles.intersection(frappe.get_roles())) and any(
        frappe.has_permission(doctype, "read")
        for doctype in ("Purchase Order", "Purchase Receipt")
    )


@frappe.whitelist(methods=["GET", "POST"])
def get_overview(
    company=None, supplier=None, from_date=None, to_date=None,
    kind="orders", view="pending", search=None, page=1, page_length=20, include_metrics=0,
):
    result = read_overview(
        company=company, supplier=supplier, from_date=from_date, to_date=to_date,
        kind=kind, view=view, search=search, page=page, page_length=page_length,
    )
    if frappe.utils.cint(include_metrics):
        from cute_erp.services.purchase_metrics import purchase_metrics

        result["purchase_metrics"] = purchase_metrics(result["company"], supplier, from_date, to_date)
    return result
