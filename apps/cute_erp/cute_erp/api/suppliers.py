import frappe
from frappe.utils import cint


@frappe.whitelist()
def get_suppliers(search="", column="", value="", sort="modified", direction="desc", page=1, size=20):
    frappe.has_permission("Supplier", "read", throw=True)
    permitted = frappe.get_meta("Supplier").get_permitted_fieldnames(user=frappe.session.user)
    fields = ["name"] + [f for f in ("supplier_name", "tax_id", "email_id", "mobile_no", "disabled") if f in permitted]
    size, page = cint(size), cint(page)
    if (size not in (10, 20, 50, 100) or page < 1 or sort not in [*fields, "modified"]
            or direction not in ("asc", "desc") or column not in ["", *fields]
            or not all(isinstance(s, str) and len(s) <= 140 for s in (search, value))):
        frappe.throw(frappe._("Invalid filter value."))

    groups = []
    for term, columns in ((search.strip(), fields), (value.strip(), [column] if column else fields)):
        if not term:
            continue
        group = []
        for field in columns:
            if field == "disabled":
                states = [i for i, label in enumerate(("ใช้งานอยู่", "ปิดใช้งาน")) if term in label]
                condition = [field, "in", states or [-1]]
            else:
                condition = [field, "like", "%" + term + "%"]
            if group:
                group.append("or")
            group.append(condition)
        groups.append(group if len(group) > 1 else group[0])
    filters = [groups[0], "and", groups[1]] if len(groups) == 2 else groups
    total = frappe.get_list("Supplier", filters=filters, fields=[{"COUNT": "name", "as": "total"}])[0].total
    pages = max(1, (total + size - 1) // size)
    page = min(page, pages)
    rows = frappe.get_list("Supplier", fields=fields, filters=filters, order_by=f"{sort} {direction}, name asc",
                           start=(page - 1) * size, page_length=size)
    return dict(rows=rows, total=total, page=page, pages=pages, fields=fields)
