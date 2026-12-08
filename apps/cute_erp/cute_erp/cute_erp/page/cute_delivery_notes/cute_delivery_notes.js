(() => {
  const page = frappe.pages["cute-delivery-notes"],
    dt = "Delivery Note";
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const statuses = {
    Draft: "แบบร่าง",
    "To Bill": "รอวางบิล",
    Completed: "เสร็จสิ้น",
    Cancelled: "ยกเลิก",
    Closed: "ปิดแล้ว",
    "Return Issued": "ออกใบคืนแล้ว",
    Return: "ใบคืน",
  };
  const columns = {
    name: "เลขที่",
    customer_name: "ลูกค้า",
    custom_delivery_method: "รูปแบบการจัดส่ง",
    posting_date: "วันที่",
    grand_total: "ยอดรวม",
    status: "สถานะ",
  };
  const can = (action, type = dt) =>
    (frappe.boot.user["can_" + action] || []).includes(type);
  const button = (key, text) =>
    `<button class="cp-button cp-secondary" data-${key}>${text}</button>`;
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "ใบส่งของ",
      single_column: true,
    });
    const root = $(
        '<div class="cute-procurement cp-deliveries"></div>'
      ).appendTo(desk.main),
      find = (s) => root.find(s);
    root.html(`<header class="cp-intro"><div><small>สินค้าและคลังสินค้า</small><h2>ใบส่งของ</h2></div><div class="cp-actions"><a class="cp-text-button" href="/desk/cute-erp/cute-wms">WMS</a>${
      can("import") && can("create", "Data Import")
        ? button("import", "นำเข้า")
        : ""
    }${can("export") ? button("export", "ส่งออก") : ""}${
      can("create")
        ? '<button data-create class="cp-button cp-primary">สร้างใบส่งของ</button>'
        : ""
    }</div></header>
   <div class="dn-stats">${[
     ["ใบส่งของทั้งหมด", "ตามตัวกรอง"],
     ["รอส่ง", "ร่างที่ยังไม่ยืนยันการจัดส่ง"],
     ["จัดส่งแล้ว รอออกใบแจ้งหนี้", "ออกใบแจ้งหนี้ขายต่อ"],
     ["เสร็จสิ้น", "จัดส่งและออกใบแจ้งหนี้แล้ว"],
   ]
     .map(
       ([t, sub], i) =>
         `<article class="cp-panel">${t}<strong data-stat="${i}">—</strong><small>${sub}</small></article>`
     )
     .join("")}</div>
   <section class="cp-filter-card"><div class="cp-range-heading"><div><h3>ใบส่งของ</h3><p>จัดการและติดตามใบส่งของของลูกค้า</p></div>${button(
     "refresh",
     "รีเฟรช"
   )}</div><div class="cp-filters"><div data-company></div><div data-customer></div><label>ตั้งแต่วันที่<input type="date" data-from></label><label>ถึงวันที่<input type="date" data-to></label></div><button data-clear class="cp-text-button" hidden>ล้างตัวกรอง</button></section>
   <section class="cp-list-card"><div class="cp-table-tools"><label class="cp-search">${frappe.utils.icon(
     "search",
     "sm"
   )}<input type="search" maxlength="140" aria-label="ค้นหาใบจัดส่งสินค้า" placeholder="ค้นหาใบจัดส่งสินค้า..."></label><div class="cp-actions"><select data-status class="cp-view" aria-label="สถานะ"><option value="">ทุกสถานะ</option>${Object.entries(
      statuses
    )
      .map(([v, t]) => `<option value="${v}">${t}</option>`)
      .join(
        ""
      )}</select><label>ต่อหน้า <select data-size class="cp-view"><option>10</option><option selected>20</option><option>50</option><option>100</option></select></label></div></div><div data-body class="cp-table-scroll" aria-live="polite"></div><footer class="cp-pagination"><span data-range></span><div>${button(
      "prev",
      "ก่อนหน้า"
    )}<span data-page></span>${button(
      "next",
      "ถัดไป"
    )}</div></footer></section>`);
    let number = 1,
      serial = 0,
      timer,
      sort = "posting_date",
      direction = "desc";
    const first = () => {
      number = 1;
      load();
    };
    const control = (key, label, options) =>
      frappe.ui.form.make_control({
        parent: find("[data-" + key + "]"),
        render_input: true,
        df: {
          fieldtype: "Link",
          fieldname: key,
          label,
          options,
          onchange: first,
        },
      });
    const company = control("company", "บริษัท", "Company"),
      customer = control("customer", "ลูกค้า", "Customer");
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    async function load() {
      clearTimeout(timer);
      const id = ++serial,
        selected = company.get_value(),
        size = Number(find("[data-size]").val()),
        from = find("[data-from]").val(),
        to = find("[data-to]").val(),
        status = find("[data-status]").val(),
        search = find("[type=search]").val();
      const filtered = !!(
        from ||
        to ||
        status ||
        search ||
        customer.get_value()
      );
      find("[data-from]").toggleClass("has-date", !!from);
      find("[data-to]").toggleClass("has-date", !!to);
      find("[data-clear]").prop("hidden", !filtered);
      find("[data-create]").prop("disabled", !selected);
      find("[data-prev],[data-next]").prop("disabled", true);
      find("[data-stat]").text("—");
      find("[data-range],[data-page]").empty();
      if (!selected || (from && to && from > to)) {
        find("[data-body]").text("กรุณาเลือกบริษัทและช่วงวันที่ที่ถูกต้อง");
        return;
      }
      find("[data-body]").text("กำลังโหลดใบส่งของ…");
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.wms.delivery_notes",
          args: {
            company: selected,
            customer: customer.get_value() || "",
            from_date: from,
            to_date: to,
            status,
            search,
            size,
            page: number,
            sort,
            direction,
          },
        });
        if (id !== serial) return;
        number = d.page;
        [
          d.total,
          ...["Draft", "To Bill", "Completed"].map((k) =>
            d.counts ? d.counts[k] || 0 : "—"
          ),
        ].forEach((v, i) => find(`[data-stat="${i}"]`).text(v));
        const headers = Object.entries(columns)
          .map(
            ([k, t]) =>
              `<th aria-sort="${
                sort === k
                  ? direction === "asc"
                    ? "ascending"
                    : "descending"
                  : "none"
              }"><button data-sort="${k}" ${
                d.fields.includes(k) ? "" : "disabled"
              }>${t} ${
                sort === k ? (direction === "asc" ? "↑" : "↓") : ""
              }</button></th>`
          )
          .join("");
        const rows = d.rows
          .map((r) => {
            const url = esc(frappe.utils.get_form_link(dt, r.name));
            return `<tr><td><a href="${url}">${esc(r.name)}</a></td><td>${esc(
              r.customer_name
            )}</td><td>${esc(r.custom_delivery_method || "—")}</td><td>${esc(
              r.posting_date ? frappe.datetime.str_to_user(r.posting_date) : "—"
            )}</td><td>${esc(
              r.grand_total != null && r.currency
                ? format_currency(r.grand_total, r.currency)
                : "—"
            )}</td><td><span class="cp-badge cp-${
              r.docstatus === 0 ? "gray" : r.docstatus === 2 ? "red" : "blue"
            }">${esc(
              statuses[r.status] || __(r.status || "—")
            )}</span></td><td><div class="cp-actions"><a href="${url}">เปิดรายการ</a>${
              can("print") && r.docstatus === 1
                ? `<a href="/desk/print/Delivery%20Note/${encodeURIComponent(
                    r.name
                  )}">พิมพ์</a>`
                : ""
            }${
              can("delete") && r.docstatus === 0
                ? `<button class="cp-text-button" data-delete="${esc(
                    r.name
                  )}">ลบร่าง</button>`
                : ""
            }</div></td></tr>`;
          })
          .join("");
        find("[data-body]").html(
          `<table><thead><tr>${headers}<th>จัดการ</th></tr></thead><tbody>${
            rows ||
            `<tr><td colspan="7" class="cp-panel-empty">${
              filtered
                ? "ไม่พบใบจัดส่งสินค้าที่ตรงกับตัวกรอง"
                : "ยังไม่มีใบจัดส่งสินค้า"
            }</td></tr>`
          }</tbody></table>`
        );
        find("[data-range]").text(
          `แสดง ${d.total ? (number - 1) * size + 1 : 0}–${Math.min(
            number * size,
            d.total
          )} จาก ${d.total} รายการ`
        );
        find("[data-page]").text(number + " / " + d.pages);
        find("[data-prev]").prop("disabled", number === 1);
        find("[data-next]").prop("disabled", number === d.pages);
      } catch {
        if (id === serial)
          find("[data-body]").text(
            "โหลดใบส่งของไม่สำเร็จ กรุณาตรวจสิทธิ์และกดรีเฟรช"
          );
      }
    }
    root.on("click", "[data-create]", () => {
      const selected = company.get_value();
      if (!can("read", "Sales Order"))
        return frappe.new_doc(dt, { company: selected });
      const dialog = new frappe.ui.Dialog({
        title: "สร้างใบส่งของ",
        fields: [
          {
            fieldtype: "Link",
            fieldname: "order",
            label: "ใบสั่งขาย",
            options: "Sales Order",
            description:
              "เลือกใบสั่งขายเพื่อดึงรายการค้างส่ง หรือเว้นว่างเพื่อสร้างร่างใหม่",
            get_query: () => ({
              filters: {
                company: selected,
                docstatus: 1,
                status: ["not in", ["Closed", "On Hold", "Cancelled"]],
                per_delivered: ["<", 100],
              },
            }),
          },
        ],
        primary_action_label: "สร้างร่างใบส่งของ",
        primary_action: ({ order }) => {
          dialog.hide();
          if (order)
            frappe.model.open_mapped_doc({
              method:
                "erpnext.selling.doctype.sales_order.sales_order.make_delivery_note",
              source_name: order,
            });
          else frappe.new_doc(dt, { company: selected });
        },
      });
      dialog.show();
    });
    root.on("click", "[data-delete]", function () {
      const name = this.dataset.delete;
      frappe.confirm(
        "ยืนยันลบใบส่งของฉบับร่าง " + esc(name) + "?",
        async () => {
          try {
            await frappe.call({
              method: "frappe.client.delete",
              args: { doctype: dt, name },
              freeze: true,
            });
          } finally {
            load();
          }
        }
      );
    });
    root
      .on("change", "[data-size],[data-status],[data-from],[data-to]", first)
      .on("click", "[data-refresh]", load);
    root.on("click", "[data-clear]", () => {
      customer.set_input("");
      find("[data-from],[data-to],[data-status],[type=search]").val("");
      first();
    });
    root.on("click", "[data-sort]", function () {
      direction =
        sort === this.dataset.sort && direction === "asc" ? "desc" : "asc";
      sort = this.dataset.sort;
      first();
    });
    root.on("input", "[type=search]", () => {
      ++serial;
      clearTimeout(timer);
      timer = setTimeout(first, 220);
    });
    root.on("click", "[data-prev],[data-next]", function () {
      number += this.hasAttribute("data-next") ? 1 : -1;
      load();
    });
    root.on("click", "[data-import]", () =>
      frappe.new_doc("Data Import", {
        reference_doctype: dt,
        import_type: "Insert New Records",
      })
    );
    root.on("click", "[data-export]", () =>
      frappe.require(
        "data_import_tools.bundle.js",
        () =>
          new frappe.data_import.DataExporter(
            dt,
            "Insert New Records",
            "CSV",
            true
          )
      )
    );
    wrapper.refresh_deliveries = load;
  };
  page.on_page_show = (w) => w.refresh_deliveries?.();
})();
