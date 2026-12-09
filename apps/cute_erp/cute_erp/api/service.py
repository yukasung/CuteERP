import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import add_days, getdate, nowdate
from pypika.enums import DatePart
from pypika.functions import Extract

from cute_erp.api.inventory import visible


@frappe.whitelist()
def overview(company: str, days: int = 90):
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if str(days) not in {"30", "90", "180", "365"}:
        frappe.throw(frappe._("Invalid period"))
    end = getdate(nowdate())
    start = add_days(end, 1 - int(days))
    result = {"start": start, "end": end}
    for key, doctype, date_field in [
        ("issues", "Issue", "opening_date"), ("claims", "Warranty Claim", "complaint_date")
    ]:
        rows = visible(doctype, ["status", date_field], {"company": company, date_field: ["between", [start, end]]})
        result[key] = None
        if rows is not None:
            year = Extract(DatePart.year, rows[date_field])
            month = Extract(DatePart.month, rows[date_field])
            result[key] = frappe.qb.from_(rows).select(
                year.as_("year"), month.as_("month"), rows.status, Count(rows.name).as_("count")
            ).groupby(year, month, rows.status).orderby(year, month).run(as_dict=True)
    sla = visible("Service Level Agreement", ["default_service_level_agreement"], {"enabled": 1, "document_type": "Issue"})
    result["sla"] = None if sla is None else frappe.qb.from_(sla).select(
        Count(sla.name).as_("enabled"), Sum(sla.default_service_level_agreement).as_("defaults")
    ).run(as_dict=True)[0]
    return result
