frappe.provide("cute_erp");

// Keep dates in Frappe's model format while displaying the user's configured format.
cute_erp.date_fields = function (root, onchange, options = {}) {
  const fields = {};
  root.find("[data-date-field]").each(function () {
    const {dateField: fieldname, dateLabel: label} = this.dataset;
    const field = frappe.ui.form.make_control({
      parent: $(this),
      render_input: true,
      df: {fieldtype: "Date", fieldname, label: __(label), onchange, options: options[fieldname]},
    });
    field.$input.attr({"aria-label": __(label), placeholder: ""});
    fields[fieldname] = field;
  });
  return fields;
};

// Frappe positions the popup vertically. Keep its wider TailAdmin grid inside the viewport.
$(() => {
  let observer;
  function fitCalendar() {
    const popup = document.querySelector(".datepickers-container .datepicker.active:has(.datepicker--cells)");
    if (!popup) return;
    const bounds = popup.getBoundingClientRect();
    const left = bounds.left - (parseFloat(popup.style.marginLeft) || 0);
    const rightLimit = document.documentElement.clientWidth - bounds.width - 12;
    const shift = Math.round(Math.min(Math.max(left, 12), rightLimit) - left);
    const margin = shift ? shift + "px" : "";
    if (popup.style.marginLeft !== margin) popup.style.marginLeft = margin;
  }
  $(document).on("focusin click", ".frappe-control input[data-fieldtype]", function () {
    const popup = this.closest(".frappe-control")?.fieldobj?.datepicker?.$datepicker?.[0];
    if (!popup || !popup.querySelector(".datepicker--cells")) return;
    observer?.disconnect();
    observer = new MutationObserver(fitCalendar);
    observer.observe(popup, {attributes: true, attributeFilter: ["style", "class"]});
    requestAnimationFrame(fitCalendar);
  });
  window.addEventListener("resize", fitCalendar);
});
