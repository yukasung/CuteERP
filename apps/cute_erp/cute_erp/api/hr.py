import frappe
from frappe.query_builder.functions import Count
from frappe.utils import add_days, today

from cute_erp.api.inventory import visible


@frappe.whitelist()
def overview(company: str, days: int = 30):
    if days not in (30, 90, 180, 365):
        frappe.throw(frappe._("Invalid period"))
    if not company or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)

    employees = visible("Employee", ["status"], {"company": company})
    if employees is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    statuses = (frappe.qb.from_(employees)
        .select(employees.status, Count(employees.name).as_("count"))
        .groupby(employees.status).run(as_dict=True))
    end = today()
    start = add_days(end, 1 - days)
    joined = visible("Employee", ["date_of_joining"], {"company": company, "date_of_joining": ["between", [start, end]]})
    hires = frappe.qb.from_(joined).select(Count(joined.name)).run()[0][0] if joined is not None else None
    return {"statuses": statuses, "hires": hires}


@frappe.whitelist()
def attendance(company: str, search: str = "", start: int = 0, ascending: int = 0):
    if not company or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if not frappe.db.exists("DocType", "Attendance"):
        return {"available": False, "rows": []}
    permitted = set(frappe.get_meta("Attendance").get_permitted_fieldnames(user=frappe.session.user))
    if not frappe.has_permission("Attendance", "read") or not {"company", "attendance_date"} <= permitted:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    fields = ["name"] + [field for field in ("employee", "employee_name", "attendance_date", "in_time",
        "out_time", "working_hours", "status") if field in permitted]
    term = search.strip()[:140]
    criteria = [[field, "like", f"%{term}%"] for field in ("name", "employee", "employee_name") if field in fields]
    rows = frappe.get_list("Attendance", fields=fields, filters={"company": company, "docstatus": ["!=", 2]},
        or_filters=criteria if term else [], order_by="attendance_date " + ("asc" if ascending else "desc") + ", name asc",
        start=max(0, start), page_length=21)
    return {"available": True, "rows": rows}


@frappe.whitelist()
def payroll_runs(company: str, search: str = "", start: int = 0, ascending: int = 0):
    if not company or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    doctype = "Payroll Entry"
    if not frappe.db.exists("DocType", doctype):
        return {"available": False, "rows": [], "can_create": False}
    permitted = set(frappe.get_meta(doctype).get_permitted_fieldnames(user=frappe.session.user))
    if not frappe.has_permission(doctype, "read") or not {"company", "start_date"} <= permitted:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    fields = ["name"] + [field for field in ("start_date", "end_date", "payroll_frequency",
        "number_of_employees", "salary_slips_created", "salary_slips_submitted", "status") if field in permitted]
    filters = {"company": company}
    if term := search.strip()[:140]:
        filters["name"] = ["like", f"%{term}%"]
    rows = frappe.get_list(doctype, fields=fields, filters=filters,
        order_by="start_date " + ("asc" if ascending else "desc") + ", name asc",
        start=max(0, start), page_length=21)
    return {"available": True, "rows": rows, "can_create": bool(frappe.has_permission(doctype, "create"))}


@frappe.whitelist()
def development(company: str):
    if not company or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    employees = visible("Employee", ["status"], {"company": company})
    if employees is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    statuses = (frappe.qb.from_(employees).select(employees.status, Count(employees.name).as_("count"))
        .groupby(employees.status).run(as_dict=True))
    active = visible("Employee", ["department"], {"company": company, "status": "Active"})
    departments = None
    if active is not None:
        departments = (frappe.qb.from_(active).select(active.department, Count(active.name).as_("count"))
            .groupby(active.department).orderby(active.department).run(as_dict=True))
    modules = {}
    for dt in ("Training Program", "Training Event", "Training Result", "Training Feedback",
               "Skill", "Employee Skill Map", "Employee Grievance"):
        if not frappe.db.exists("DocType", dt):
            modules[dt] = "missing"
        elif frappe.has_permission(dt, "read"):
            modules[dt] = "company" if frappe.get_meta(dt).has_field("company") else "list"
        else:
            modules[dt] = "denied"
    return {"statuses": statuses, "departments": departments, "modules": modules}
