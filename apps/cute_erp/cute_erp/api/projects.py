import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import cint

from cute_erp.api.inventory import visible


@frappe.whitelist()
def overview(company: str, search: str = "", status: str = "", start: int = 0):
    """Company-wide totals and one filtered page of readable Project documents."""
    frappe.has_permission("Project", "read", throw=True)
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if status not in ("", "Open", "Completed", "Cancelled") or not isinstance(search, str) or len(search) > 140:
        frappe.throw(frappe._("Invalid filter"))

    filters = {"company": company}
    source = visible("Project", [], filters)
    if source is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    total = frappe.qb.from_(source).select(Count(source.name)).run()[0][0]
    money = ["estimated_costing", "total_billed_amount", "total_costing_amount", "gross_margin"]
    source = visible("Project", money, filters)
    finance = None
    if source is not None:
        finance = frappe.qb.from_(source).select(*(Sum(source[key]).as_(key) for key in money)).run(as_dict=True)[0]

    if status:
        filters["status"] = status
    match = ["like", f"%{search.strip()}%"]
    rows = frappe.get_list(
        "Project", fields=["name", "project_name", "customer", "expected_end_date", "percent_complete", "status"],
        filters=filters, or_filters={key: match for key in ("name", "project_name")} if search.strip() else None,
        order_by="modified desc, name asc", start=max(0, cint(start)), page_length=21,
    )
    return {"total": total, "finance": finance, "currency": frappe.get_cached_value("Company", company, "default_currency"),
            "rows": rows[:20], "more": len(rows) > 20}


@frappe.whitelist()
def finance_detail(company: str, project: str):
    """Return permitted Project totals and payment terms of its readable sales order."""
    doc = frappe.get_doc("Project", project)
    doc.check_permission("read")
    if doc.company != company or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    permitted = set(doc.meta.get_permitted_fieldnames())
    fields = (
        "project_name", "customer", "sales_order", "estimated_costing", "total_sales_amount",
        "total_billed_amount", "total_purchase_cost", "total_consumed_material_cost",
        "total_costing_amount", "gross_margin", "per_gross_margin", "actual_time",
        "custom_contract_value", "custom_billing_method", "custom_budget_approval_status",
    )
    details = {field: doc.get(field) for field in fields if field in permitted}
    details["currency"] = frappe.get_cached_value("Company", company, "default_currency")
    order_name = details.get("sales_order")
    if order_name and frappe.db.exists("Sales Order", order_name):
        order = frappe.get_doc("Sales Order", order_name)
        if order.company == company and order.docstatus == 1 and order.has_permission("read"):
            order = order.as_dict()
            allowed = frappe.get_meta("Sales Order").get_permitted_fieldnames()
            child_fields = frappe.get_meta("Payment Schedule").get_permitted_fieldnames(parenttype="Sales Order")
            if "payment_schedule" in allowed and "currency" in allowed:
                details["schedule_currency"] = order.currency
                details["schedule"] = [
                    {k: row.get(k) for k in ("payment_term", "due_date", "payment_amount") if k in child_fields}
                    for row in order.payment_schedule
                ]
    return details
