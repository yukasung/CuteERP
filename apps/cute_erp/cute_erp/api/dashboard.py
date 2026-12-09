import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import add_days, today

from cute_erp.api.inventory import visible


def has_app_access():
    return frappe.session.user == "Administrator" or "Desk User" in frappe.get_roles()


@frappe.whitelist()
def overview(company: str, days: int = 30):
    if days not in (7, 30, 90, 365):
        frappe.throw(frappe._("Invalid period"))
    if not company or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)

    end = today()
    period = ["between", [add_days(end, 1 - days), end]]
    metrics = {}
    for key, doctype, date_field in (
        ("sales", "Sales Invoice", "posting_date"),
        ("purchases", "Purchase Order", "transaction_date"),
    ):
        source = visible(doctype, ["base_net_total"], {"company": company, "docstatus": 1, date_field: period})
        if source is not None:
            metrics[key] = frappe.qb.from_(source).select(Sum(source.base_net_total)).run()[0][0] or 0

    for key, doctype in (("overdue_sales", "Sales Invoice"), ("overdue_purchases", "Purchase Invoice")):
        source = visible(doctype, [], {"company": company, "docstatus": 1, "due_date": ["<", end],
                                      "outstanding_amount": [">", 0]})
        if source is not None:
            metrics[key] = frappe.qb.from_(source).select(Count(source.name)).run()[0][0]
    return {"metrics": metrics, "currency": frappe.get_cached_value("Company", company, "default_currency")}
