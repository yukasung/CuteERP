import frappe
from frappe.query_builder.functions import Count
from frappe.utils import cint

SECTIONS = {
    "requests": ("Request for Quotation", ["name", "title", "transaction_date", "docstatus"]),
    "quotes": ("Supplier Quotation", ["name", "supplier", "transaction_date", "valid_till", "grand_total", "currency", "status"]),
    "scores": ("Supplier Scorecard", ["name", "supplier", "supplier_score", "status"]),
    "criteria": ("Supplier Scorecard Criteria", ["name", "criteria_name", "max_score", "weight"]),
    "contracts": ("Blanket Order", ["name", "supplier", "from_date", "to_date", "docstatus"]),
}


def fields_for(dt, parent=None):
    meta = frappe.get_meta(dt)
    fields = set(meta.get_permitted_fieldnames(parenttype=parent, user=frappe.session.user))
    if not parent:
        levels = meta.get_permlevel_access(permission_type="read", user=frappe.session.user)
        fields.update(df.fieldname for df in meta.get_table_fields() if df.permlevel in levels)
    return fields | {"name", "docstatus"}


def count(dt, filters, or_filters=None):
    return frappe.get_list(dt, filters=filters, or_filters=or_filters, fields=[{"COUNT": "name", "as": "n"}])[0].n


def rfq_details(company, names):
    dt = "Request for Quotation"
    parents = frappe.qb.get_query(dt, fields=["name"], filters={"company": company, "docstatus": 1},
                                  ignore_permissions=False, distinct=True)
    result = {}
    detail = {}
    if "suppliers" in fields_for(dt):
        children = frappe.qb.DocType("Request for Quotation Supplier")
        base = frappe.qb.from_(children).where((children.parenttype == dt) & (children.parentfield == "suppliers"))
        if "quote_status" in fields_for("Request for Quotation Supplier", dt):
            result["pending"] = base.where(children.parent.isin(parents) & (children.quote_status == "Pending")).select(Count(children.name)).run()[0][0]
            if names:
                for parent, status, n in base.where(children.parent.isin(names)).select(children.parent, children.quote_status, Count(children.name)).groupby(children.parent, children.quote_status).run():
                    row = detail.setdefault(parent, {"invited": 0, "received": 0})
                    row["invited"] += n
                    if status == "Received":
                        row["received"] += n
    quote = "Supplier Quotation"
    if frappe.has_permission(quote, "read") and {"company", "items", "status"} <= fields_for(quote) and "request_for_quotation" in fields_for("Supplier Quotation Item", quote):
        ordered = frappe.qb.get_query(quote, fields=["name"], filters={"company": company, "docstatus": 1, "status": ["in", ["Ordered", "Partially Ordered"]]}, ignore_permissions=False)
        item = frappe.qb.DocType("Supplier Quotation Item")
        awarded = frappe.qb.from_(item).where(item.parent.isin(ordered) & (item.parenttype == quote) & (item.parentfield == "items") & item.request_for_quotation.isin(parents))
        result["awarded"] = awarded.select(Count(item.request_for_quotation).distinct()).run()[0][0]
        result["open"] = count(dt, {"company": company, "docstatus": 1}) - result["awarded"]
        if names:
            for (name,) in awarded.where(item.request_for_quotation.isin(names)).select(item.request_for_quotation).distinct().run():
                detail.setdefault(name, {})["awarded"] = True
    return result, detail


@frappe.whitelist()
def get_sourcing(company, section="requests", search="", page=1):
    if section not in SECTIONS or not isinstance(search, str) or len(search) > 140:
        frappe.throw(frappe._("Invalid filter value."))
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Select a company you can access."), frappe.PermissionError)
    result = {"counts": {}, "rows": [], "total": 0, "page": 1, "pages": 1}
    for key, (dt, columns) in SECTIONS.items():
        if not frappe.has_permission(dt, "read"):
            continue
        allowed = fields_for(dt)
        filters = {} if key in ("scores", "criteria") else {"company": company}
        if key == "contracts":
            filters["blanket_order_type"] = "Purchasing"
        if not filters.keys() <= allowed:
            continue
        result["counts"][key] = count(dt, filters)
        if key != section:
            continue
        fields = [f for f in columns if f in allowed]
        matches = [[f, "like", "%" + search.strip() + "%"] for f in fields if f in ("name", "title", "supplier", "criteria_name")] if search.strip() else None
        total = count(dt, filters, matches) if matches else result["counts"][key]
        pages = max(1, (total + 19) // 20)
        page = min(pages, max(1, cint(page)))
        result.update(total=total, pages=pages, page=page, rows=frappe.get_list(dt, fields=fields, filters=filters, or_filters=matches,
                      order_by="modified desc, name desc", start=(page-1)*20, page_length=20))
    if "requests" in result["counts"]:
        names = [r.name for r in result["rows"]] if section == "requests" else []
        result["metrics"], details = rfq_details(company, names)
        if names:
            for row in result["rows"]:
                row.update(details.get(row.name, {}))
    return result


@frappe.whitelist()
def compare_quotes(company, request):
    """Compare visible quotation lines belonging to one RFQ, in their quoted currencies."""
    rfq = frappe.get_doc("Request for Quotation", request)
    rfq.check_permission("read")
    rfq.apply_fieldlevel_read_permissions()
    if rfq.company != company or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    dt = "Supplier Quotation"
    frappe.has_permission(dt, "read", throw=True)
    parent = fields_for(dt)
    child = fields_for("Supplier Quotation Item", dt)
    if not {"items", "company", "supplier", "currency"} <= parent or not {"request_for_quotation", "item_code", "rate", "uom", "qty", "amount"} <= child:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    rows = frappe.get_list(dt, filters={"company": company, "docstatus": ["<", 2], "items.request_for_quotation": request},
                           fields=["name", "supplier", "currency", "docstatus", "items.item_code as code",
                                   "items.rate as rate", "items.qty as qty", "items.uom as uom",
                                   "items.amount as amount"], order_by="name desc, items.idx asc", page_length=1001)
    if len(rows) > 1000:
        frappe.throw(frappe._("Too many quotation lines. Please use the Supplier Quotation Comparison report."))
    quotes = {}
    for row in rows:
        quote = quotes.setdefault(row.name, dict(name=row.name, supplier=row.supplier, currency=row.currency,
                                                docstatus=row.docstatus, lines=[], amount=0))
        quote["amount"] += row.amount or 0
        quote["lines"].append(dict(code=row.code, qty=row.qty, uom=row.uom, rate=row.rate))
    return {"requested": len({r.item_code for r in rfq.get("items") or []}), "quotes": list(quotes.values())}
