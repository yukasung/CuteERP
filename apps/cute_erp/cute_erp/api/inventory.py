import frappe
from frappe.query_builder.functions import Abs, Count, Sum
from frappe.utils import getdate
from pypika import Case, Order
from pypika.enums import DatePart
from pypika.functions import Extract


def visible(dt, fields, filters):
    permitted = frappe.get_meta(dt).get_permitted_fieldnames(user=frappe.session.user)
    if not frappe.has_permission(dt, "read") or not set(fields + list(filters)) <= set(permitted) | {"name", "docstatus", "modified"}:
        return None
    return frappe.qb.get_query(dt, fields=list(dict.fromkeys(["name", *fields])), filters=filters,
                               distinct=True, ignore_permissions=False).as_("visible")


@frappe.whitelist()
def get_inventory(company, from_date, to_date):
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    start, end = getdate(from_date), getdate(to_date)
    if not from_date or not to_date or start > end:
        frappe.throw(frappe._("Invalid date range"))
    result = {"currency": frappe.db.get_value("Company", company, "default_currency")}
    wh = visible("Warehouse", [], {"company": company, "is_group": 0})
    if wh is None:
        return result
    warehouses = frappe.qb.from_(wh).select(wh.name)
    b = visible("Bin", ["warehouse", "item_code", "actual_qty", "projected_qty", "stock_value"], {})
    if b is not None:
        query = frappe.qb.from_(b).where(b.warehouse.isin(warehouses))
        negative = b.actual_qty < 0
        low = (b.actual_qty >= 0) & ((b.projected_qty <= 0) | (b.actual_qty == 0))
        def tally(condition):
            return Sum(Case().when(condition, 1).else_(0))
        stats = query.select(Count(b.name).as_("count"), Sum(b.stock_value).as_("value"),
                             Count(Case().when(b.actual_qty != 0, b.warehouse)).distinct().as_("warehouses"),
                             tally(negative).as_("negative"), tally(low).as_("low")).run(as_dict=True)[0]
        result["stock"] = {key: value or 0 for key, value in stats.items()}
        result["stock"]["normal"] = stats["count"] - (stats.negative or 0) - (stats.low or 0)
        result["values"] = query.select(b.warehouse, Sum(b.stock_value).as_("value")).groupby(b.warehouse).orderby(Sum(b.stock_value), order=Order.desc).limit(8).run(as_dict=True)
        result["replenish"] = query.where(b.projected_qty <= 0).select(b.item_code, b.warehouse, b.actual_qty, b.projected_qty).orderby(b.projected_qty).orderby(b.item_code).limit(8).run(as_dict=True)
    entry = visible("Stock Ledger Entry", ["warehouse", "posting_date", "actual_qty", "voucher_no", "item_code"],
                    {"company": company, "is_cancelled": 0, "posting_date": ["between", [start, end]]})
    if entry is not None:
        query = frappe.qb.from_(entry).where(entry.warehouse.isin(warehouses))
        year, month = Extract(DatePart.year, entry.posting_date), Extract(DatePart.month, entry.posting_date)
        result["trend"] = query.select(year.as_("year"), month.as_("month"), Sum(Abs(entry.actual_qty)).as_("qty")).groupby(year, month).orderby(year, month).run(as_dict=True)
        result["recent"] = query.select(entry.posting_date, entry.item_code, entry.warehouse, entry.actual_qty, entry.voucher_no).orderby(entry.posting_date, order=Order.desc).orderby(entry.name).limit(6).run(as_dict=True)
    return result


def item_balances(company, codes):
    if not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    warehouses = visible("Warehouse", [], {"company": company, "is_group": 0})
    bins = visible("Bin", ["warehouse", "item_code", "actual_qty"], {"item_code": ["in", codes]})
    if warehouses is None or bins is None:
        return None
    result = {code: {"total": 0, "warehouses": []} for code in codes}
    allowed = frappe.qb.from_(warehouses).select(warehouses.name)
    query = (frappe.qb.from_(bins).select(bins.item_code, bins.warehouse, bins.actual_qty)
             .where(bins.warehouse.isin(allowed)).orderby(bins.warehouse))
    for row in query.run(as_dict=True):
        balance = result[row.item_code]
        balance["total"] += row.actual_qty
        balance["warehouses"].append({"name": row.warehouse, "qty": row.actual_qty})
    return result


@frappe.whitelist()
def get_items(search="", group="", brand="", no_brand=0, sort="item_code", direction="asc", page=1, size=20, company=""):
    from frappe.utils import cint

    frappe.has_permission("Item", "read", throw=True)
    allowed = frappe.get_meta("Item").get_permitted_fieldnames(user=frappe.session.user)
    fields = ["name"] + [f for f in ("item_code", "item_name", "image", "is_stock_item", "has_batch_no",
              "has_serial_no", "has_expiry_date", "item_group", "brand", "stock_uom", "standard_rate",
              "disabled") if f in allowed]
    size = cint(size)
    if (size not in (10, 20, 50, 100) or sort not in fields or direction not in ("asc", "desc")
            or not all(isinstance(v, str) and len(v) <= 140 for v in (search, group, brand))):
        frappe.throw(frappe._("Invalid filter value."))
    filters = {}
    if group:
        if "item_group" not in fields or not frappe.get_list("Item Group", filters={"name": group}, pluck="name", page_length=1):
            frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
        filters["item_group"] = ["descendants of (inclusive)", group]
    if brand or cint(no_brand):
        if "brand" not in fields:
            frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
        filters["brand"] = ["is", "not set"] if cint(no_brand) else brand
    matches = [[f, "like", "%" + search.strip() + "%"] for f in fields if f in ("name", "item_name", "item_code")] if search.strip() else None
    args = dict(filters=filters, or_filters=matches)
    total = frappe.get_list("Item", fields=[{"COUNT": "name", "as": "n"}], **args)[0].n
    pages = max(1, (total+size-1)//size)
    page = min(pages, max(1, cint(page)))
    rows = frappe.get_list("Item", fields=fields, start=(page-1)*size, page_length=size,
                           order_by=f"{sort} {direction}, name asc", **args)
    balances = item_balances(company, [r.name for r in rows]) if company and rows else None
    return dict(rows=rows, total=total, page=page, pages=pages, fields=fields, balances=balances)


@frappe.whitelist()
def get_returns(company, search="", page=1):
    """Submitted customer credit notes and physical invoice returns in the selected company."""
    from frappe.utils import cint

    dt = "Sales Invoice"
    frappe.has_permission(dt, "read", throw=True)
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if not isinstance(search, str) or len(search) > 140:
        frappe.throw(frappe._("Invalid filter value."))
    allowed = set(frappe.get_meta(dt).get_permitted_fieldnames(user=frappe.session.user))
    if not {"company", "is_return"} <= allowed:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    fields = ["name"] + [f for f in ("customer_name", "posting_date", "return_against", "update_stock",
             "base_grand_total", "custom_quarantine_released", "custom_adjustment_against",
             "custom_repossession_source") if f in allowed]
    filters = {"company": company, "is_return": 1, "docstatus": 1}
    source = visible(dt, fields, filters)
    aggregates = [Count(source.name).as_("total")]
    if "base_grand_total" in fields:
        aggregates.append(Sum(Abs(source.base_grand_total)).as_("value"))
    if {"update_stock", "custom_quarantine_released"} <= allowed:
        pending = (source.update_stock == 1) & (source.custom_quarantine_released == 0)
        aggregates.append(Sum(Case().when(pending, 1).else_(0)).as_("pending"))
    stats = frappe.qb.from_(source).select(*aggregates).run(as_dict=True)[0]
    matches = [[f, "like", "%" + search.strip() + "%"] for f in fields if f in
               ("name", "return_against", "customer_name")] if search.strip() else None
    total = frappe.get_list(dt, fields=[{"COUNT": "name", "as": "n"}], filters=filters, or_filters=matches)[0].n if matches else stats.total
    pages = max(1, (total + 19)//20)
    page = min(pages, max(1, cint(page)))
    rows = frappe.get_list(dt, fields=fields, filters=filters, or_filters=matches,
                           order_by="posting_date desc, name desc" if "posting_date" in fields else "name desc",
                           start=(page-1)*20, page_length=20)
    return dict(stats={k: v or 0 for k,v in stats.items()}, rows=rows, total=total, pages=pages, page=page,
                currency=frappe.db.get_value("Company", company, "default_currency"))
