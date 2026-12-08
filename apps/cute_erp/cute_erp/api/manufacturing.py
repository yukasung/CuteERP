import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import add_days, getdate, nowdate
from pypika import Order
from pypika.enums import DatePart
from pypika.functions import Extract

from cute_erp.api.inventory import visible


@frappe.whitelist()
def overview(company, days=90):
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if str(days) not in {"30", "90", "180", "365"}:
        frappe.throw(frappe._("Invalid period"))
    today = getdate(nowdate())
    start = add_days(today, 1 - int(days))

    def scoped(dt, fields, date_field=None):
        filters = {"company": company, "docstatus": ["<", 2]}
        if date_field:
            filters[date_field] = ["between", [start, today]]
        return visible(dt, fields, filters)

    orders = scoped("Work Order", ["status", "planned_start_date", "qty", "produced_qty", "docstatus", "modified"], "planned_start_date")
    jobs = scoped("Job Card", ["status", "modified"], "posting_date")
    plans = scoped("Production Plan", ["status"], "posting_date")
    bom = scoped("BOM", ["is_active", "docstatus"])
    data = {"recent": [], "actions": None}
    for key, source in (("orders", orders), ("jobs", jobs), ("plans", plans)):
        data[key] = None if source is None else frappe.qb.from_(source).select(
            source.status, Count(source.name).as_("count")
        ).groupby(source.status).run(as_dict=True)
    if orders is not None:
        year = Extract(DatePart.year, orders.planned_start_date)
        month = Extract(DatePart.month, orders.planned_start_date)
        data["trend"] = frappe.qb.from_(orders).where(orders.docstatus == 1).select(
            year.as_("year"), month.as_("month"), Sum(orders.qty).as_("planned"),
            Sum(orders.produced_qty).as_("produced")
        ).groupby(year, month).orderby(year, month).run(as_dict=True)
        data["actions"] = frappe.qb.from_(orders).select(orders.name, orders.status).where(
            (orders.docstatus == 1) & orders.status.notin(["Completed", "Stopped", "Closed"])
        ).orderby(orders.planned_start_date).limit(5).run(as_dict=True)
    if bom is not None:
        data["boms"] = frappe.qb.from_(bom).where((bom.is_active == 1) & (bom.docstatus == 1)).select(Count(bom.name)).run()[0][0]
    for dt, source in (("Work Order", orders), ("Job Card", jobs)):
        if source is not None:
            for row in frappe.qb.from_(source).select(source.name, source.status, source.modified).orderby(
                source.modified, order=Order.desc
            ).limit(5).run(as_dict=True):
                data["recent"].append(dict(row, doctype=dt))
    data["recent"] = sorted(data["recent"], key=lambda r: r["modified"], reverse=True)[:5]
    employees = scoped("Employee", [])
    downtime = visible("Downtime Entry", ["operator", "stop_reason", "downtime"], {"from_time": ["between", [start, today]]})
    if employees is not None and downtime is not None:
        data["downtime"] = frappe.qb.from_(downtime).where(
            downtime.operator.isin(frappe.qb.from_(employees).select(employees.name))
        ).select(downtime.stop_reason, Sum(downtime.downtime).as_("minutes")).groupby(downtime.stop_reason).run(as_dict=True)
    return data


@frappe.whitelist()
def sales_forecasts(company, search="", start=0):
    from frappe.utils import cint

    frappe.has_permission("Sales Forecast", "read", throw=True)
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if not isinstance(search, str) or len(search) > 140:
        frappe.throw(frappe._("Invalid search"))
    filters = {"company": company}
    source = visible("Sales Forecast", [], filters)
    if source is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    total = frappe.qb.from_(source).select(Count(source.name)).run()[0][0]
    if search.strip():
        filters["name"] = ["like", f"%{search.strip()}%"]
    rows = frappe.get_list("Sales Forecast", fields=[
        "name", "company", "frequency", "from_date", "demand_number", "status", "docstatus"
    ], filters=filters, order_by="modified desc, name desc", start=max(0, cint(start)), page_length=21)
    return {"total": total, "rows": rows[:20], "more": len(rows) > 20}
