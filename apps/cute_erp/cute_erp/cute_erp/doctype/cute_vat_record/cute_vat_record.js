frappe.ui.form.on("Cute VAT Record", {
  setup(frm) {
    for (const key of ["purchase_invoice","sales_invoice"]) {
      frm.set_query(key, () => ({filters:{company:frm.doc.company,docstatus:1}}));
    }
  },
  kind(frm) { frm.set_value(frm.doc.kind === "Purchase" ? "sales_invoice" : "purchase_invoice", null); },
  company(frm) { frm.set_value({purchase_invoice:null,sales_invoice:null}); }
});
