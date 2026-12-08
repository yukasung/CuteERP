import frappe
from frappe.utils import cint, getdate


def context(company, day):
    if not isinstance(company, str) or not frappe.get_list("Company", filters={"name": company}, pluck="name", page_length=1):
        frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
    if not day:
        frappe.throw(frappe._("Please select a date"))
    return getdate(day)


def records(dt, fields, filters, sort, page):
    if not frappe.has_permission(dt, "read"):
        return None
    allowed = set(frappe.get_meta(dt).get_permitted_fieldnames(user=frappe.session.user)) | {"name", "docstatus"}
    if not filters.keys() <= allowed:
        return None
    n = frappe.get_list(dt, fields=[{"COUNT": "name", "as": "n"}], filters=filters)[0].n
    page = min(max(1, cint(page)), max(1, (n+19)//20))
    rows = frappe.get_list(dt, fields=[f for f in fields if f in allowed], filters=filters,
                           order_by=sort, start=(page-1)*20, page_length=20)
    return dict(rows=rows, total=n, page=page, pages=max(1, (n+19)//20))


@frappe.whitelist()
def get_plan(company, day, overdue=0, orders_page=1, notes_page=1, trips_page=1):
    day = context(company, day)
    base = {"company": company, "docstatus": 1}
    orders = records("Sales Order", ["name", "customer_name", "delivery_date", "per_delivered"],
                     {**base, "delivery_date": ["<=", day] if cint(overdue) else day,
                      "per_delivered": ["<", 100], "status": ["not in", ["Closed", "On Hold"]]},
                     "delivery_date asc, name asc", orders_page)
    notes = records("Delivery Note", ["name", "customer_name", "total_net_weight", "delivery_trip"],
                    {**base, "posting_date": day, "is_return": 0, "status": ["!=", "Closed"]},
                    "name asc", notes_page)
    trips = records("Delivery Trip", ["name", "vehicle", "driver_name", "departure_time", "status"],
                    {"company": company, "departure_time": ["between", [f"{day} 00:00:00", f"{day} 23:59:59.999999"]]},
                    "departure_time asc, name asc", trips_page)
    return dict(orders=orders, notes=notes, trips=trips)


@frappe.whitelist(methods=["POST"])
def prepare_trip(company, day, notes, vehicle=None):
    """Build an unsaved trip using ERPNext's standard Delivery Note mapper."""
    from erpnext.stock.doctype.delivery_note.delivery_note import make_delivery_trip

    day = context(company, day)
    frappe.has_permission("Delivery Trip", "create", throw=True)
    notes = frappe.parse_json(notes)
    if not isinstance(notes, list) or not 1 <= len(notes) <= 100 or not all(isinstance(n, str) for n in notes) or len(set(notes)) != len(notes):
        frappe.throw(frappe._("Invalid selection"))
    visible = frappe.get_list("Delivery Note", filters={"name": ["in", notes], "company": company, "docstatus": 1,
                              "is_return": 0, "posting_date": day, "delivery_trip": ["is", "not set"],
                              "status": ["!=", "Closed"]}, pluck="name", page_length=len(notes))
    if set(visible) != set(notes):
        frappe.throw(frappe._("Some delivery notes are unavailable. Refresh and try again."))
    trip = frappe.new_doc("Delivery Trip")
    trip.company = company
    trip.departure_time = f"{day} 08:00:00"
    if vehicle:
        frappe.get_doc("Vehicle", vehicle).check_permission("read")
        trip.vehicle = vehicle
    for name in notes:
        trip = make_delivery_trip(name, trip)
    return trip.as_dict()
