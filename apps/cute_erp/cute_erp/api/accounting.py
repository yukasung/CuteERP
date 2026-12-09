import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import add_days, getdate, nowdate
from pypika import Order
from pypika.enums import DatePart
from pypika.functions import Extract

from cute_erp.api.inventory import visible


def invoice_balances(doctype, party, company, today):
    fields = [party, "status", "due_date", "outstanding_amount", "party_account_currency"]
    source = visible(doctype, fields, {"company": company, "docstatus": 1, "posting_date": ["<=", today]})
    if source is None:
        return None
    invoices = frappe.qb.from_(source)
    unpaid = invoices.where(source.outstanding_amount > 0)
    currency = source.party_account_currency
    amount = Sum(source.outstanding_amount)
    return {
        "balances": unpaid.select(currency.as_("currency"), amount.as_("total")).groupby(currency).run(as_dict=True),
        "statuses": invoices.select(source.status, Count(source.name).as_("count")).groupby(source.status).run(as_dict=True),
        "leaders": unpaid.select(source[party].as_("party"), currency.as_("currency"), amount.as_("total"))
        .groupby(source[party], currency).orderby(currency).orderby(amount, order=Order.desc).limit(10).run(as_dict=True),
        "overdue": unpaid.where(source.due_date < today).select(source.name, source.due_date,
            source[party].as_("party"), currency.as_("currency"), source.outstanding_amount.as_("total"))
        .orderby(source.due_date).orderby(source.name).limit(5).run(as_dict=True),
    }


@frappe.whitelist()
def overview(company: str, days: int = 90):
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if str(days) not in {"30", "90", "180", "365"}:
        frappe.throw(frappe._("Invalid period"))
    today = getdate(nowdate())
    start = add_days(today, 1-int(days))
    source = visible("Payment Entry", ["posting_date", "payment_type", "party", "base_paid_amount", "base_received_amount"],
                     {"company": company, "docstatus": 1, "posting_date": ["between", [start, today]]})
    payments = None
    if source is not None:
        year = Extract(DatePart.year, source.posting_date)
        month = Extract(DatePart.month, source.posting_date)
        query = frappe.qb.from_(source)
        payments = {
            "months": query.select(year.as_("year"), month.as_("month"), source.payment_type,
                Sum(source.base_received_amount).as_("received"), Sum(source.base_paid_amount).as_("paid"))
            .groupby(year, month, source.payment_type).orderby(year, month).run(as_dict=True),
            "recent": query.select(source.name, source.posting_date, source.payment_type, source.party,
                source.base_received_amount, source.base_paid_amount)
            .orderby(source.posting_date, order=Order.desc).orderby(source.name, order=Order.desc).limit(8).run(as_dict=True),
        }
    return {"start": start, "end": today, "currency": frappe.get_cached_value("Company", company, "default_currency"),
            "ar": invoice_balances("Sales Invoice", "customer", company, today),
            "ap": invoice_balances("Purchase Invoice", "supplier", company, today), "payments": payments}


@frappe.whitelist()
def invoices(company: str, kind: str = "", status: str = "", origin: str = "", payment: str = "",
             search: str = "", from_date: str = "", to_date: str = "", start: int = 0):
    """Return one date-ordered page across the readable sales and purchase invoices."""
    from frappe.utils import cint
    from pypika.terms import ValueWrapper

    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if (kind not in ("", "sales", "purchase") or origin not in ("", "Yes", "No")
            or payment not in ("", "immediate", "credit") or not isinstance(search, str) or len(search) > 140):
        frappe.throw(frappe._("Invalid filter"))
    if from_date and to_date and getdate(from_date) > getdate(to_date):
        frappe.throw(frappe._("Invalid date range"))

    combined = None
    for key, dt, party, paid in (("sales", "Sales Invoice", "customer", "is_pos"),
                                ("purchase", "Purchase Invoice", "supplier", "is_paid")):
        if kind and kind != key:
            continue
        fields = [party, paid, "posting_date", "due_date", "status", "grand_total", "currency", "is_opening"]
        if key == "purchase":
            fields.append("bill_no")
        source = visible(dt, fields, {"company": company})
        if source is None:
            continue
        query = frappe.qb.from_(source).select(
            source.name, ValueWrapper(key).as_("kind"), source[party].as_("party"),
            source.posting_date, source.due_date, source.status, source.grand_total, source.currency,
            source[paid].as_("immediate"), source.is_opening,
            (source.bill_no if key == "purchase" else ValueWrapper("")).as_("bill_no"),
        )
        if status:
            query = query.where(source.status == status)
        if origin:
            query = query.where(source.is_opening == origin)
        if payment:
            query = query.where(source[paid] == int(payment == "immediate"))
        if from_date:
            query = query.where(source.posting_date >= getdate(from_date))
        if to_date:
            query = query.where(source.posting_date <= getdate(to_date))
        if search.strip():
            pattern = f"%{search.strip()}%"
            match = source.name.like(pattern) | source[party].like(pattern)
            if key == "purchase":
                match |= source.bill_no.like(pattern)
            query = query.where(match)
        combined = query if combined is None else combined.union_all(query)

    if combined is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    data = combined.as_("invoices")
    # Use explicit field references for both a Select and a UNION subquery.
    from pypika import Table

    cols = Table("invoices")
    query = frappe.qb.from_(data)
    counts = query.select(cols.kind, cols.status, Count(cols.name).as_("count")).groupby(cols.kind, cols.status).run(as_dict=True)
    rows = query.select(cols.star).orderby(cols.posting_date, order=Order.desc).orderby(cols.kind).orderby(cols.name, order=Order.desc).offset(max(0, cint(start))).limit(20).run(as_dict=True)
    return {"counts": counts, "rows": rows, "total": sum(r["count"] for r in counts)}


@frappe.whitelist()
def installments(company: str, state: str = "open", search: str = "", start: int = 0):
    """Submitted sales invoices with multiple scheduled installments."""
    from frappe.query_builder.functions import Max, Min
    from frappe.utils import cint
    from pypika import Case, Table

    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if state not in {"all", "open", "overdue", "paid"} or not isinstance(search, str) or len(search) > 140:
        frappe.throw(frappe._("Invalid filter"))
    permitted = frappe.get_meta("Payment Schedule").get_permitted_fieldnames(parenttype="Sales Invoice")
    if not {"due_date", "outstanding"} <= set(permitted):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    fields = ["customer", "customer_name", "payment_terms_template", "posting_date", "grand_total", "currency",
              "party_account_currency", "outstanding_amount"]
    source = visible("Sales Invoice", fields, {"company": company, "docstatus": 1, "is_return": 0})
    if source is None or frappe.get_meta("Sales Invoice").get_field("payment_schedule").permlevel not in frappe.get_meta("Sales Invoice").get_permlevel_access(permission_type="read"):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    terms = frappe.qb.DocType("Payment Schedule")
    schedules = (frappe.qb.from_(terms).join(source).on(source.name == terms.parent)
        .where((terms.parenttype == "Sales Invoice") & (terms.parentfield == "payment_schedule"))
        .select(terms.parent, Count(terms.name).as_("periods"), Max(terms.due_date).as_("last_due"),
                Sum(terms.outstanding).as_("scheduled_balance"),
                Min(Case().when(terms.outstanding > 0, terms.due_date)).as_("first_unpaid"))
        .groupby(terms.parent).having(Count(terms.name) > 1)).as_("schedule")
    base = frappe.qb.from_(source).join(schedules).on(source.name == schedules.parent)
    # The final due date remains authoritative even for unallocated collections.
    today = getdate(nowdate())
    late = (source.outstanding_amount > 0) & ((schedules.last_due < today) |
        ((source.currency == source.party_account_currency) & (source.outstanding_amount == schedules.scheduled_balance)
         & (schedules.first_unpaid < today)))
    dataset = base.select(source.star, schedules.periods, schedules.last_due,
                          Case().when(late, 1).else_(0).as_("overdue")).as_("installments")
    col = Table("installments")
    query = frappe.qb.from_(dataset)
    summary = query.select(col.party_account_currency.as_("currency"),
        Sum(Case().when(col.outstanding_amount > 0, col.outstanding_amount).else_(0)).as_("balance"),
        Sum(Case().when(col.outstanding_amount > 0, 1).else_(0)).as_("open_count"),
        Sum(col.overdue).as_("overdue_count"),
        Sum(Case().when(col.outstanding_amount <= 0, 1).else_(0)).as_("paid_count")
    ).groupby(col.party_account_currency).run(as_dict=True)
    if state == "open":
        query = query.where(col.outstanding_amount > 0)
    elif state == "paid":
        query = query.where(col.outstanding_amount <= 0)
    elif state == "overdue":
        query = query.where(col.overdue == 1)
    if search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(col.name.like(pattern) | col.customer.like(pattern) |
                            col.customer_name.like(pattern) | col.payment_terms_template.like(pattern))
    total = query.select(Count(col.name)).run()[0][0]
    rows = query.select(col.star).orderby(col.posting_date, order=Order.desc).orderby(col.name, order=Order.desc
        ).offset(max(0, cint(start))).limit(20).run(as_dict=True)
    return {"summary": summary, "rows": rows, "total": total, "today": today,
            "currency": frappe.get_cached_value("Company", company, "default_currency")}


@frappe.whitelist()
def journals(company: str, search: str = "", state: str = "", sort: str = "posting_date",
             direction: str = "desc", start: int = 0, size: int = 20):
    """Paginated Journal Entry list with company-currency debit and credit."""
    from frappe.utils import cint

    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    fields = ["name", "voucher_type", "posting_date", "total_debit", "total_credit", "docstatus"]
    if (sort not in fields or direction not in ("asc", "desc") or state not in ("", "0", "1", "2")
            or cint(size) not in (10, 20, 50) or not isinstance(search, str) or len(search) > 140):
        frappe.throw(frappe._("Invalid filter"))
    filters = {"company": company}
    if state:
        filters["docstatus"] = int(state)
    if search.strip():
        filters["name"] = ["like", f"%{search.strip()}%"]
    source = visible("Journal Entry", fields, filters)
    if source is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    query = frappe.qb.from_(source)
    total = query.select(Count(source.name)).run()[0][0]
    rows = query.select(*(source[field] for field in fields)).orderby(
        source[sort], order=Order.desc if direction == "desc" else Order.asc
    )
    if sort != "name":
        rows = rows.orderby(source.name, order=Order.desc)
    return {"rows": rows.offset(max(0, cint(start))).limit(cint(size)).run(as_dict=True), "total": total,
            "currency": frappe.get_cached_value("Company", company, "default_currency")}


@frappe.whitelist()
def vat_summary(company: str, month: str):
    from frappe.utils import get_first_day

    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    period = get_first_day(getdate(month))
    table = visible("Cute VAT Record", ["kind", "tax_base", "tax_amount"],
                    {"company": company, "docstatus": 1, "period_start": period})
    if table is None:
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    return frappe.qb.from_(table).select(table.kind, Count(table.name).as_("count"),
        Sum(table.tax_base).as_("tax_base"), Sum(table.tax_amount).as_("tax_amount")
    ).groupby(table.kind).run(as_dict=True)
