import frappe
from frappe.utils import cint


def readable(dt):
    frappe.has_permission(dt, "read", throw=True)
    return set(frappe.get_meta(dt).get_permitted_fieldnames(user=frappe.session.user)) | {"name"}


def page_of(dt, fields, filters, page, or_filters=None):
    args = dict(filters=filters, or_filters=or_filters)
    total = frappe.get_list(dt, fields=[{"COUNT": "name", "as": "total"}], **args)[0].total
    pages = max(1, (total + 19) // 20)
    page = min(max(1, cint(page)), pages)
    rows = frappe.get_list(dt, fields=fields, order_by="name asc", start=(page-1)*20, page_length=20, **args)
    return dict(rows=rows, total=total, page=page, pages=pages)


@frappe.whitelist()
def get_prices(price_list="", search="", page=1):
    allowed = readable("Price List")
    if "buying" not in allowed or not all(isinstance(v, str) and len(v) <= 140 for v in (price_list, search)):
        frappe.throw(frappe._("Invalid filter value."))
    term = "%" + search.strip() + "%"
    if price_list:
        if not frappe.get_list("Price List", filters={"name": price_list, "buying": 1}, pluck="name", page_length=1):
            frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
        permitted = readable("Item Price")
        if "price_list" not in permitted:
            frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
        fields = [f for f in ("name", "item_code", "item_name", "supplier", "uom", "price_list_rate", "currency", "valid_from", "valid_upto") if f in permitted]
        matches = [[f, "like", term] for f in fields if f in ("item_code", "item_name", "supplier", "name")]
        return page_of("Item Price", fields, {"price_list": price_list}, page, matches if search.strip() else None)

    fields = [f for f in ("name", "currency", "buying", "selling", "enabled") if f in allowed]
    parties = []
    matches = [["name", "like", term]]
    for dt, label in (("Supplier", "ผู้จำหน่าย"), ("Customer", "ลูกค้า")):
        if not frappe.has_permission(dt, "read") or "default_price_list" not in readable(dt):
            continue
        parties.append((dt, label))
        if search.strip():
            # Only distinct list names are needed even when many parties match.
            linked = frappe.get_list(dt, filters={"name": ["like", term]}, fields=["default_price_list"],
                                     distinct=True, pluck="default_price_list", page_length=0)
            if linked:
                matches.append(["name", "in", [v for v in linked if v]])
    result = page_of("Price List", fields, {"buying": 1}, page, matches if search.strip() else None)
    by_name = {r.name: r for r in result["rows"]}
    if not by_name:
        return result
    for r in by_name.values():
        r.parties = []
    if frappe.has_permission("Item Price", "read") and "price_list" in readable("Item Price"):
        counts = frappe.get_list("Item Price", filters={"price_list": ["in", list(by_name)]},
                                 fields=["price_list", {"COUNT": "name", "as": "n"}], group_by="price_list", page_length=20)
        totals = {r.price_list: r.n for r in counts}
        for r in by_name.values():
            r.price_count = totals.get(r.name, 0)
    for dt, label in parties:
        counts = frappe.get_list(dt, filters={"default_price_list": ["in", list(by_name)]},
                                 fields=["default_price_list", {"COUNT": "name", "as": "n"}],
                                 group_by="default_price_list", page_length=20)
        for row in counts:
            by_name[row.default_price_list].parties.append(f"{label} {row.n} ราย")
    return result
