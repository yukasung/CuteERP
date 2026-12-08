"""Read-only purchase dashboard aggregates over permission-filtered documents."""

import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import today
from pypika import Order
from pypika.functions import Extract
from pypika.enums import DatePart


def purchase_metrics(company, supplier, start, end, reports=False):
    result = {}
    if not company:
        return result
    currency = frappe.db.get_value("Company", company, "default_currency")
    result["currency"] = currency

    def source(doctype, fields, conditions):
        if not frappe.has_permission(doctype, "read"):
            return None
        allowed = frappe.get_meta(doctype).get_permitted_fieldnames(user=frappe.session.user)
        if not set(fields + list(conditions)).issubset(set(allowed) | {"name", "docstatus", "modified"}):
            return None
        return frappe.qb.get_query(
            doctype, fields=list(dict.fromkeys(["name", *fields])), filters=conditions,
            ignore_permissions=False, distinct=True,
        ).as_("documents")

    def conditions(date_field):
        values = {"company": company, "docstatus": 1}
        if supplier:
            values["supplier"] = supplier
        if start and end:
            values[date_field] = ["between", [start, end]]
        elif start or end:
            values[date_field] = [">=" if start else "<=", start or end]
        return values

    orders = source("Purchase Order", ["base_grand_total"], conditions("transaction_date"))
    if orders is not None:
        result["order_value"], result["submitted_count"] = frappe.qb.from_(orders).select(
            Sum(orders.base_grand_total), Count(orders.name)
        ).run()[0]
        result["order_value"] = result["order_value"] or 0

    if reports:
        rows = source("Purchase Order", ["supplier", "status", "transaction_date", "grand_total",
                      "currency", "base_grand_total"], conditions("transaction_date"))
        if rows is not None:
            query = frappe.qb.from_(rows)
            result["statuses"] = query.select(rows.status, Count(rows.name).as_("count")).groupby(rows.status).run(as_dict=True)
            opened = query.where(rows.status.isin(["To Receive", "To Bill", "To Receive and Bill"]))
            result["open_count"] = opened.select(Count(rows.name)).run()[0][0]
            result["open_orders"] = opened.select(rows.star).orderby(rows.transaction_date, order=Order.desc).orderby(rows.name, order=Order.desc).limit(50).run(as_dict=True)
        credits = source("Purchase Invoice", ["base_grand_total"], {**conditions("posting_date"), "is_return": 1})
        if credits is not None:
            result["credits"] = abs(frappe.qb.from_(credits).select(Sum(credits.base_grand_total)).run()[0][0] or 0)
        receipts = source("Purchase Receipt", [], {**conditions("posting_date"), "is_return": 0})
        if receipts is not None:
            result["receipts"] = frappe.qb.from_(receipts).select(Count(receipts.name)).run()[0][0]

    vendors = source("Supplier", [], {"name": supplier} if supplier else {})
    if vendors is not None:
        result["suppliers"] = frappe.qb.from_(vendors).select(Count(vendors.name)).run()[0][0]

    invoices = source("Purchase Invoice", [
        "base_grand_total", "supplier", "status", "posting_date", "modified",
        "outstanding_amount", "party_account_currency", "due_date",
    ], conditions("posting_date"))
    if invoices is None:
        return result
    query = frappe.qb.from_(invoices)
    result["invoices"], amount = query.select(Count(invoices.name), Sum(invoices.base_grand_total)).run()[0]
    result["invoice_value"] = amount or 0
    for key, field, aggregate in [
        ("invoice_status", invoices.status, Count(invoices.name)),
        ("top_suppliers", invoices.supplier, Sum(invoices.base_grand_total)),
    ]:
        grouped = query.select(field.as_("label"), aggregate.as_("value")).groupby(field).orderby(aggregate, order=Order.desc)
        if reports and key == "top_suppliers":
            grouped = grouped.select(Count(invoices.name).as_("count"))
        result[key] = (grouped.limit(10 if reports else 5) if key == "top_suppliers" else grouped).run(as_dict=True)
    year = Extract(DatePart.year, invoices.posting_date)
    month = Extract(DatePart.month, invoices.posting_date)
    result["trend"] = query.select(year.as_("year"), month.as_("month"), Sum(invoices.base_grand_total).as_("value")).groupby(year, month).orderby(year, month).run(as_dict=True)
    unpaid = query.where(invoices.outstanding_amount > 0)
    result["payable"] = unpaid.select(invoices.party_account_currency.as_("currency"), Sum(invoices.outstanding_amount).as_("value")).groupby(invoices.party_account_currency).run(as_dict=True)
    overdue = unpaid.where(invoices.due_date < today())
    result["overdue_count"] = overdue.select(Count(invoices.name)).run()[0][0]
    result["overdue"] = overdue.select(invoices.name, invoices.supplier, invoices.due_date, invoices.outstanding_amount.as_("value"), invoices.party_account_currency.as_("currency")).orderby(invoices.due_date).limit(5).run(as_dict=True)
    result["today_value"] = query.where(invoices.posting_date == today()).select(Sum(invoices.base_grand_total)).run()[0][0] or 0
    result["recent"] = query.select(invoices.name, invoices.supplier, invoices.status, invoices.modified).orderby(invoices.modified, order=Order.desc).limit(6).run(as_dict=True)
    return result
