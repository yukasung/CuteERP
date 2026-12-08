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


@frappe.whitelist(methods=["GET", "POST"])
def get_material_requests(company=None, search="", page=1, page_length=20, status="", from_date="",
                          to_date="", sort="modified", direction="desc"):
    """List purchase requests in the selected company using the caller's read permissions."""
    doctype = "Material Request"
    frappe.has_permission(doctype, "read", throw=True)
    if not isinstance(search, str) or len(search) > 140:
        frappe.throw(frappe._("Invalid filter value."))
    page = frappe.utils.cint(page)
    page_length = frappe.utils.cint(page_length)
    if not 1 <= page <= 100000 or page_length not in (10, 20, 50):
        frappe.throw(frappe._("Invalid page number or page size."))
    company = company or frappe.defaults.get_user_default("Company")
    if not isinstance(company, str) or not company or not frappe.get_list(
        "Company", filters={"name": company}, pluck="name", limit_page_length=1
    ):
        frappe.throw(frappe._("Select a company you can access."), frappe.PermissionError)
    allowed = frappe.get_meta(doctype).get_permitted_fieldnames(user=frappe.session.user)
    if not {"company", "material_request_type"}.issubset(allowed):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    fields = ["name"] + [field for field in (
        "material_request_type", "transaction_date", "schedule_date", "status",
        "custom_purchase_approval_status",
    ) if field in allowed]
    filters = {"company": company}
    if status:
        if not isinstance(status, str) or "status" not in fields:
            frappe.throw(frappe._("Invalid filter value."))
        filters["status"] = status
    if from_date or to_date:
        if "transaction_date" not in fields:
            frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
        start = frappe.utils.getdate(from_date) if from_date else None
        end = frappe.utils.getdate(to_date) if to_date else None
        if start and end and start > end:
            frappe.throw(frappe._("From Date must be before To Date"))
        filters["transaction_date"] = (["between", [start, end]] if start and end else
                                       [">=", start] if start else ["<=", end])
    if search.strip():
        filters["name"] = ["like", "%" + search.strip() + "%"]
    if sort not in [*fields, "modified"] or direction not in ("asc", "desc"):
        frappe.throw(frappe._("Invalid sort order"))
    total = frappe.get_list(doctype, fields=[{"COUNT": "name", "as": "total"}], filters=filters)[0].total
    pages = max(1, (total + page_length - 1) // page_length)
    page = min(page, pages)
    rows = frappe.get_list(
        doctype, fields=[*fields, "docstatus"], filters=filters, order_by=f"{sort} {direction}, name desc",
        start=(page - 1) * page_length, page_length=page_length,
    )
    return {"company": company, "rows": rows, "total": total, "page": page, "pages": pages,
            "has_next": page < pages, "fields": fields,
            "can_create": bool(frappe.has_permission(doctype, "create")),
            "can_delete": bool(frappe.has_permission(doctype, "delete")),
            "can_write": bool(frappe.has_permission(doctype, "write")),
            "can_import": bool(frappe.has_permission(doctype, "import") and frappe.has_permission("Data Import", "create")),
            "can_export": bool(frappe.has_permission(doctype, "export"))}


@frappe.whitelist(methods=["POST"])
def delete_request_drafts(company, names):
    names = frappe.parse_json(names)
    if not isinstance(names, list) or not 1 <= len(names) <= 50 or not all(isinstance(n, str) for n in names):
        frappe.throw(frappe._("Invalid selection"))
    for name in sorted(set(names)):
        doc = frappe.get_doc("Material Request", name, for_update=True)
        doc.check_permission("read")
        doc.check_permission("delete")
        if doc.company != company or not doc.docstatus.is_draft():
            frappe.throw(frappe._("Only drafts in the selected company can be deleted."))
        doc.delete()


@frappe.whitelist()
def get_purchase_reports(company, from_date, to_date):
    from cute_erp.services.purchase_metrics import purchase_metrics

    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Select a company you can access."), frappe.PermissionError)
    start, end = frappe.utils.getdate(from_date), frappe.utils.getdate(to_date)
    if start > end:
        frappe.throw(frappe._("From Date must be before To Date"))
    return purchase_metrics(company, None, start, end, reports=True)
