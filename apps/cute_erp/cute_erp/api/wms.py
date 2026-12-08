import frappe
from frappe.utils import cint


@frappe.whitelist()
def warehouses(company, search="", column="", value="", status="", sort="warehouse_name", direction="asc", page=1, size=20):
    dt = "Warehouse"
    frappe.has_permission(dt, "read", throw=True)
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    allowed = set(frappe.get_meta(dt).get_permitted_fieldnames(user=frappe.session.user)) | {"name", "modified"}
    columns = ["name", "warehouse_name", "parent_warehouse", "is_group", "disabled", "modified"]
    fields = [f for f in columns if f in allowed]
    size = cint(size)
    if ("company" not in allowed or sort not in fields or direction not in ("asc", "desc")
            or size not in (10, 20, 50, 100) or status not in ("", "0", "1")
            or (status and "disabled" not in fields) or column not in ["", *fields]
            or not all(isinstance(v, str) and len(v) <= 140 for v in (search, value))):
        frappe.throw(frappe._("Invalid filter value."))

    filters = [["company", "=", company]]
    if status:
        filters.extend(["and", ["disabled", "=", cint(status)]])
    for term, keys in [(search.strip(), ["name", "warehouse_name"]), (value.strip(), [column] if column else fields)]:
        if not term:
            continue
        terms = []
        for key in keys:
            if key not in fields:
                continue
            labels = {"is_group": ("คลังเก็บสินค้า", "กลุ่มคลัง"), "disabled": ("ใช้งานอยู่", "ปิดใช้งาน")}
            condition = ([key, "in", [i for i, label in enumerate(labels[key]) if term in label] or [-1]]
                         if key in labels else [key, "like", "%" + term + "%"])
            if terms:
                terms.append("or")
            terms.append(condition)
        filters.extend(["and", terms if len(terms) > 1 else terms[0]])

    stats = {}
    for key in ("disabled", "is_group"):
        if key in fields:
            grouped = frappe.get_list(dt, filters={"company": company}, fields=[key, {"COUNT": "name", "as": "n"}], group_by=key)
            stats[key] = {cint(r[key]): r.n for r in grouped}
    stats["total"] = frappe.get_list(dt, filters={"company": company}, fields=[{"COUNT": "name", "as": "n"}])[0].n
    total = frappe.get_list(dt, filters=filters, fields=[{"COUNT": "name", "as": "n"}])[0].n
    pages = max(1, (total+size-1)//size)
    page = min(pages, max(1, cint(page)))
    rows = frappe.get_list(dt, fields=fields, filters=filters, order_by=f"{sort} {direction}, name asc",
                           start=(page-1)*size, page_length=size)
    return dict(rows=rows, fields=fields, stats=stats, total=total, page=page, pages=pages)


@frappe.whitelist()
def delivery_notes(company, search="", customer="", status="", from_date="", to_date="",
                   sort="posting_date", direction="desc", page=1, size=20):
    from frappe.utils import getdate

    dt = "Delivery Note"
    frappe.has_permission(dt, "read", throw=True)
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    allowed = set(frappe.get_meta(dt).get_permitted_fieldnames(user=frappe.session.user)) | {"name", "docstatus"}
    fields = [f for f in ("name", "customer_name", "custom_delivery_method", "posting_date",
                          "grand_total", "currency", "status", "docstatus") if f in allowed]
    size = cint(size)
    if ("company" not in allowed or sort not in fields or direction not in ("asc", "desc")
            or size not in (10, 20, 50, 100) or not all(isinstance(v, str) and len(v) <= 140 for v in (search, customer, status))):
        frappe.throw(frappe._("Invalid filter value."))
    filters = {"company": company}
    if customer:
        filters["customer"] = customer
    if status:
        filters["status"] = status
    if from_date or to_date:
        start, end = getdate(from_date) if from_date else None, getdate(to_date) if to_date else None
        if start and end and start > end:
            frappe.throw(frappe._("From Date must be before To Date"))
        filters["posting_date"] = ["between", [start, end]] if start and end else ([">=", start] if start else ["<=", end])
    if not filters.keys() <= allowed:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    matches = [[f, "like", "%" + search.strip() + "%"] for f in fields if f in
               ("name", "customer_name", "custom_delivery_method", "status")] if search.strip() else None
    args = dict(filters=filters, or_filters=matches)
    if "status" in fields:
        groups = frappe.get_list(dt, fields=["status", {"COUNT": "name", "as": "n"}], group_by="status", **args)
        counts = {r.status: r.n for r in groups}
        total = sum(counts.values())
    else:
        counts = None
        total = frappe.get_list(dt, fields=[{"COUNT": "name", "as": "n"}], **args)[0].n
    pages = max(1, (total+size-1)//size)
    page = min(pages, max(1, cint(page)))
    rows = frappe.get_list(dt, fields=fields, order_by=f"{sort} {direction}, name desc",
                           start=(page-1)*size, page_length=size, **args)
    return dict(rows=rows, total=total, counts=counts, fields=fields, page=page, pages=pages)
