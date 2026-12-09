import frappe
from frappe.model.document import Document
from frappe.utils import add_months, get_first_day


class CuteVATRecord(Document):
    def validate(self):
        if not frappe.get_list("Company", filters={"name": self.company}, page_length=1):
            frappe.throw(frappe._("Not permitted"), frappe.PermissionError)
        purchase = self.kind == "Purchase"
        source_type = "Purchase Invoice" if purchase else "Sales Invoice"
        name = self.purchase_invoice if purchase else self.sales_invoice
        if not name or (self.sales_invoice if purchase else self.purchase_invoice):
            frappe.throw("เลือกใบแจ้งหนี้ต้นทางให้ตรงกับประเภทภาษี")
        source = frappe.get_doc(source_type, name)
        source.check_permission("read")
        if source.docstatus != 1 or source.company != self.company:
            frappe.throw("เลือกใบแจ้งหนี้ที่ยื่นแล้วของบริษัทเดียวกัน")
        self.party = source.supplier if purchase else source.customer
        self.currency = frappe.get_cached_value("Company", self.company, "default_currency")
        self.period_start = add_months(get_first_day(self.invoice_date), int(self.months_delayed or 0))
