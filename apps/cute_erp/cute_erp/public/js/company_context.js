frappe.provide("cute_erp");

cute_erp.company_default = function (preferred) {
  return frappe.boot.cute_single_company || preferred || frappe.defaults.get_user_default("Company");
};

$(function () {
  document.documentElement.classList.toggle("cute-single-company", Boolean(frappe.boot.cute_single_company));
});

// Keep the native control, its stored value, and the normal change/validation path.
async function resolveCompanyControl(field, getValue, setValue, canFill) {
  const single = frappe.boot.cute_single_company;
  if (!single || field?.df.fieldtype !== "Link" || field.df.options !== "Company") return;
  if (canFill && field.df.reqd && !getValue()) await setValue(single);
  field.$wrapper.toggleClass("cute-resolved-company", getValue() === single);
}

$(document).on("form-refresh", (_event, frm) => {
  resolveCompanyControl(frm.fields_dict.company, () => frm.doc.company,
    value => frm.set_value("company", value), frm.is_new());
});

$(document).on("frappe.ui.Dialog:shown", () => {
  const field = window.cur_dialog?.fields_dict?.company;
  resolveCompanyControl(field, () => field.get_value(), value => field.set_value(value), true);
});

// Report scripts build their controls asynchronously after a Desk route change.
let companyFilterFrame;
function syncCompanyFilter() {
  if (!frappe.boot?.cute_single_company || frappe.get_route()?.[0] !== "query-report") return;
  cancelAnimationFrame(companyFilterFrame);
  companyFilterFrame = requestAnimationFrame(() => {
    const field = frappe.query_report?.get_filter?.("company", false);
    resolveCompanyControl(field, () => field.get_value(), value => field.set_value(value), true);
  });
}
$(document).on("page-change ajaxComplete", syncCompanyFilter);
