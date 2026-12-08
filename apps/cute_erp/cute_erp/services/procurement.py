"""Permission-aware purchasing reads. No writes or stock/accounting side effects."""

from datetime import date

import frappe
from frappe import _
from frappe.model.meta import get_field_precision
from frappe.query_builder.functions import Count, IfNull, Locate, Round
from frappe.utils import today
from pypika import Order
from pypika.terms import ExistsCriterion

DOCTYPES = {"orders": "Purchase Order", "receipts": "Purchase Receipt"}
VIEWS = {"orders": {"all", "draft", "pending", "overdue"}, "receipts": {"all", "draft", "posted"}}
CARD_VIEWS = {
    "total_orders": ("orders", "all"),
    "draft_orders": ("orders", "draft"),
    "pending_orders": ("orders", "pending"),
    "overdue_orders": ("orders", "overdue"),
    "draft_receipts": ("receipts", "draft"),
    "posted_receipts": ("receipts", "posted"),
}


def validate_arguments(company, supplier, from_date, to_date, kind, view, search, page, page_length):
    if not isinstance(kind, str) or not isinstance(view, str) or kind not in DOCTYPES or view not in VIEWS[kind]:
        frappe.throw(_("Invalid procurement view."))
    values = {"company": company, "supplier": supplier, "search": search}
    for key, value in values.items():
        if value is not None and (not isinstance(value, str) or len(value) > 140):
            frappe.throw(_("Invalid filter value."))
        values[key] = (value or "").strip()
    for key, value in (("from_date", from_date), ("to_date", to_date)):
        try:
            if value is not None and not isinstance(value, str):
                raise TypeError
            values[key] = date.fromisoformat(value).isoformat() if value else None
        except (TypeError, ValueError):
            frappe.throw(_("Use dates in YYYY-MM-DD format."))
    if values["from_date"] and values["to_date"] and values["from_date"] > values["to_date"]:
        frappe.throw(_("From date must not be after to date."))
    try:
        values["page"] = int(str(page))
        values["page_length"] = int(str(page_length))
    except (TypeError, ValueError):
        frappe.throw(_("Invalid page number or page size."))
    if not 1 <= values["page"] <= 100000 or not 1 <= values["page_length"] <= 50:
        frappe.throw(_("Invalid page number or page size."))
    values.update(kind=kind, view=view)
    return frappe._dict(values)


def outstanding_items(parent, overdue=False, precision=None, current_date=None):
    """Correlate to an already permission-filtered parent; never list children alone.

    PO received_qty is converted into the PO item's UOM by ERPNext's receipt
    status updater. stock_qty is in a different UOM and must not be compared here.
    """
    item = frappe.qb.DocType("Purchase Order Item")
    if precision is None:
        precision = get_field_precision(frappe.get_meta("Purchase Order Item").get_field("qty"))
    query = (
        frappe.qb.from_(item).select(item.name)
        .where(item.parent == parent.name)
        .where(item.parenttype == "Purchase Order")
        .where(item.parentfield == "items")
        .where(item.qty > 0)
        .where(IfNull(item.delivered_by_supplier, 0) == 0)
        .where(Round(item.qty - IfNull(item.received_qty, 0), precision) > 0)
    )
    if overdue:
        query = query.where(item.schedule_date < (current_date or today()))
    return ExistsCriterion(query)


def document_query(kind, filters, fields, view="all", search=""):
    doctype = DOCTYPES[kind]
    table = frappe.qb.DocType(doctype)
    date_field = "transaction_date" if kind == "orders" else "posting_date"
    conditions = {"company": filters.company}
    if filters.supplier:
        conditions["supplier"] = filters.supplier
    if kind == "receipts":
        conditions["is_return"] = 0
    if filters.from_date and filters.to_date:
        conditions[date_field] = ["between", [filters.from_date, filters.to_date]]
    elif filters.from_date:
        conditions[date_field] = [">=", filters.from_date]
    elif filters.to_date:
        conditions[date_field] = ["<=", filters.to_date]
    if view == "draft":
        conditions["docstatus"] = 0
    elif view == "posted":
        conditions["docstatus"] = 1
    elif view in {"pending", "overdue"}:
        conditions["docstatus"] = 1
        conditions["status"] = ["not in", ["On Hold", "Closed", "Delivered", "Completed", "Cancelled"]]
    query = frappe.qb.get_query(
        doctype, fields=fields, filters=conditions,
        ignore_permissions=False, user=frappe.session.user, distinct=True,
    )
    if view in {"pending", "overdue"}:
        query = query.where(outstanding_items(table, overdue=view == "overdue"))
    if search:
        # Literal, bound substring matching, including user-entered '%'/'_'.
        query = query.where(
            (Locate(search, table.name) > 0)
            | (Locate(search, IfNull(table.supplier_name, "")) > 0)
            | (Locate(search, table.supplier) > 0)
        )
    return query


def document_count(kind, filters, view="all", search=""):
    table = frappe.qb.DocType(DOCTYPES[kind])
    result = document_query(kind, filters, [Count(table.name).distinct().as_("total")], view, search).run(as_dict=True)
    return int(result[0].total) if result else 0


def can_read_receiving_details():
    """Do not infer hidden child quantities/dates through summary counts."""
    parent_meta = frappe.get_meta("Purchase Order")
    # Table fields are intentionally absent from get_permitted_fieldnames().
    parent_levels = parent_meta.get_permlevel_access(
        user=frappe.session.user, permission_type="read"
    )
    item_fields = frappe.get_meta("Purchase Order Item").get_permitted_fieldnames(
        parenttype="Purchase Order", user=frappe.session.user, permission_type="read"
    )
    items_field = parent_meta.get_field("items")
    return bool(items_field) and (items_field.permlevel or 0) in parent_levels and {
        "qty", "received_qty", "delivered_by_supplier", "schedule_date"
    }.issubset(item_fields)


def dashboard_details(filters, permissions):
    """Global-filter summaries; never derive these from a paginated/search result."""
    statuses = None
    if permissions["orders"]["read"] and "status" in frappe.get_meta("Purchase Order").get_permitted_fieldnames(
        user=frappe.session.user, permission_type="read"
    ):
        table = frappe.qb.DocType("Purchase Order")
        statuses = document_query(
            "orders", filters, [table.status, Count(table.name).distinct().as_("count")]
        ).groupby(table.status).run(as_dict=True)
        statuses = sorted(statuses, key=lambda row: (-row["count"], row.status or ""))
    recent = []
    for kind, doctype in DOCTYPES.items():
        if not permissions[kind]["read"]:
            continue
        table = frappe.qb.DocType(doctype)
        query = document_query(kind, filters, ["name", "supplier", "supplier_name", "status", "modified"])
        rows = query.orderby(table.modified, order=Order.desc).orderby(table.name, order=Order.desc).limit(6).run(as_dict=True)
        recent.extend({**row, "kind": kind} for row in rows)
    recent.sort(key=lambda row: (str(row.get("modified") or ""), row["name"], row["kind"]), reverse=True)
    return statuses, recent[:6]


def read_overview(**kwargs):
    if frappe.session.user == "Guest":
        frappe.throw(_("Please sign in to view purchasing data."), frappe.PermissionError)
    filters = validate_arguments(**kwargs)
    permissions = {
        kind: {
            "read": bool(frappe.has_permission(doctype, "read")),
            "create": bool(frappe.has_permission(doctype, "create")),
        }
        for kind, doctype in DOCTYPES.items()
    }
    if not any(value["read"] for value in permissions.values()):
        frappe.throw(_("You do not have permission to view purchasing data."), frappe.PermissionError)
    permissions["orders"]["receiving"] = permissions["orders"]["read"] and can_read_receiving_details()
    company = filters.company or frappe.defaults.get_user_default("Company")
    if company:
        allowed = frappe.get_list("Company", filters={"name": company}, fields=["name"], limit_page_length=1)
        if not allowed:
            if filters.company:
                frappe.throw(_("You do not have access to this company."), frappe.PermissionError)
            company = None
    response = {
        "company": company, "permissions": permissions, "cards": {key: None for key in CARD_VIEWS},
        "rows": [], "total": None, "page": filters.page,
        "page_length": filters.page_length, "today": today(),
        "status_counts": None, "recent_documents": [],
        "view_available": permissions[filters.kind]["read"] and (
            filters.view not in {"pending", "overdue"} or permissions["orders"]["receiving"]
        ),
    }
    if not company:
        return response
    filters.company = company
    for key, (kind, view) in CARD_VIEWS.items():
        if permissions[kind]["read"] and (view not in {"pending", "overdue"} or permissions["orders"]["receiving"]):
            response["cards"][key] = document_count(kind, filters, view)
    response["status_counts"], response["recent_documents"] = dashboard_details(filters, permissions)
    if not response["view_available"]:
        return response
    fields = ["name", "supplier", "supplier_name", "status", "grand_total", "currency", "modified"]
    fields += ["transaction_date", "schedule_date", "per_received"] if filters.kind == "orders" else ["posting_date"]
    response["total"] = document_count(filters.kind, filters, filters.view, filters.search)
    # Clamp after changes/deletions so an old page index cannot produce a false empty state.
    response["page"] = min(filters.page, max(1, (response["total"] + filters.page_length - 1) // filters.page_length))
    query = document_query(filters.kind, filters, fields, filters.view, filters.search)
    query = query.orderby(frappe.qb.DocType(DOCTYPES[filters.kind]).modified, order=Order.desc)
    query = query.orderby(frappe.qb.DocType(DOCTYPES[filters.kind]).name, order=Order.desc)
    response["rows"] = query.limit(filters.page_length).offset((response["page"] - 1) * filters.page_length).run(as_dict=True)
    return response
