(() => {
  const page = frappe.pages["cute-inventory-items"],
    dt = "Item";
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const columns = {
    image: "รูป",
    item_code: "รหัส",
    item_name: "ชื่อสินค้า",
    balance: "คงเหลือรวม / ตามคลัง",
    is_stock_item: "ประเภท",
    tracking: "การติดตาม",
    item_group: "กลุ่ม",
    brand: "ยี่ห้อ",
    stock_uom: "หน่วย",
    standard_rate: "ราคาขาย",
    disabled: "สถานะ",
  };
  const sortable = [
    "item_code",
    "item_name",
    "is_stock_item",
    "item_group",
    "brand",
    "standard_rate",
    "disabled",
  ];
  const can = (action, type = dt) =>
    (frappe.boot.user["can_" + action] || []).includes(type);
  const btn = (key, label, primary = false) =>
    `<button data-${key} class="cp-button ${
      primary ? "cp-primary" : "cp-secondary"
    }">${label}</button>`;
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "สินค้า",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-items"></div>').appendTo(
        desk.main
      ),
      find = (s) => root.find(s);
    root.html(`<header class="cp-intro"><div><h2>สินค้า</h2><p>ค้นหา เพิ่ม และดูข้อมูลสินค้าที่ใช้ในทุกคลัง</p></div><div class="cp-actions">${
      can("import") && can("create", "Data Import")
        ? btn("import", "นำเข้า")
        : ""
    }${can("export") ? btn("export", "ส่งออก") : ""}${
      can("create", "Stock Entry")
        ? btn("receive", "รับสินค้าเข้า/เพิ่มสต็อก")
        : ""
    }${can("create") ? btn("create", "เพิ่มสินค้า", true) : ""}</div></header>
      <details open class="cp-filter-card"><summary>ตัวกรอง</summary><div class="cp-filters"><div data-company></div><div data-group></div><div data-brand></div><label><input type="checkbox" data-none> ไม่ระบุยี่ห้อ</label></div></details>
      <section class="cp-list-card"><div class="cp-table-tools"><label class="cp-search">${frappe.utils.icon(
        "search",
        "sm"
      )}<input type="search" maxlength="140" aria-label="ค้นหาชื่อหรือรหัสสินค้า" placeholder="ค้นหาชื่อหรือรหัสสินค้า..."></label><div class="cp-actions"><button hidden data-delete class="cp-button cp-secondary"></button><label>ต่อหน้า <select data-size class="cp-view"><option>10</option><option selected>20</option><option>50</option><option>100</option></select> รายการ</label>${btn(
      "refresh",
      "รีเฟรช"
    )}</div></div>
      <div class="cp-table-scroll" data-results aria-live="polite"></div><footer class="cp-pagination"><span data-range></span><div>${btn(
        "prev",
        "ก่อนหน้า"
      )}<span data-page></span>${btn(
      "next",
      "ถัดไป"
    )}</div></footer></section>`);
    let number = 1,
      serial = 0,
      timer,
      sort = "item_code",
      direction = "asc";
    const first = () => {
      number = 1;
      load();
    };
    const linkControl = (key, label, options, placeholder) =>
      frappe.ui.form.make_control({
        parent: find("[data-" + key + "]"),
        render_input: true,
        df: {
          fieldtype: "Link",
          fieldname: key,
          options,
          label,
          placeholder,
          onchange: first,
        },
      });
    const group = linkControl("group", "กลุ่มสินค้า", "Item Group", "ทุกกลุ่ม"),
      brand = linkControl("brand", "ยี่ห้อ", "Brand", "ทุกยี่ห้อ");
    const company = linkControl("company", "บริษัทสำหรับยอดสต็อก", "Company", "เลือกบริษัท");
    company.set_input(cute_erp.company_default() || "");
    function cell(k, r, balances) {
      switch (k) {
        case "balance": {
          if (r.is_stock_item === 0) return "ไม่เก็บสต็อก";
          const balance = balances?.[r.name];
          if (!balance) return company.get_value() ? "ไม่แสดงยอดตามสิทธิ์" : "เลือกบริษัท";
          const stores = balance.warehouses.map(w =>
            `<div>${esc(w.name)} · ${esc(w.qty)}</div>`
          ).join("");
          return `<strong>${esc(balance.total)} ${esc(r.stock_uom || "")}</strong>${stores}`;
        }
        case "image": {
          if (!r.image) return "—";
          let url;
          try {
            url = new URL(r.image, location.origin);
          } catch {
            return "—";
          }
          return ["http:", "https:"].includes(url.protocol)
            ? `<img class="ii-image" src="${esc(
                url.href
              )}" alt="" loading="lazy">`
            : "—";
        }
        case "item_code":
          return `<a href="${esc(
            frappe.utils.get_form_link(dt, r.name)
          )}">${esc(r.item_code)}</a>`;
        case "is_stock_item":
          return r.is_stock_item ? "สินค้าคงคลัง" : "ไม่เก็บสต็อก";
        case "tracking":
          return r.has_batch_no
            ? r.has_expiry_date
              ? "FEFO"
              : "FIFO"
            : r.has_serial_no
            ? "Serial"
            : "—";
        case "disabled":
          return `<span class="cp-badge cp-${r.disabled ? "gray" : "green"}">${
            r.disabled ? "ปิดใช้งาน" : "ใช้งานอยู่"
          }</span>`;
        case "standard_rate":
          return r.standard_rate ? esc(format_currency(r.standard_rate)) : "—";
        default:
          return esc(r[k] || "—");
      }
    }
    const selected = () =>
      find("[data-id]:checked")
        .map((_, el) => el.dataset.id)
        .get();
    function selection() {
      const n = selected().length,
        total = find("[data-id]:enabled").length;
      find("[data-all]").prop({
        checked: n > 0 && n === total,
        indeterminate: n > 0 && n < total,
        disabled: !total,
      });
      find("[data-delete]")
        .prop("hidden", !n)
        .text("ลบที่เลือก (" + n + ")");
    }
    async function load() {
      clearTimeout(timer);
      const id = ++serial,
        size = Number(find("[data-size]").val());
      find("[data-results]").text("กำลังโหลดสินค้า…");
      find("[data-prev],[data-next]").prop("disabled", true);
      find("[data-range],[data-page]").empty();
      selection();
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.inventory.get_items",
          args: {
            company: company.get_value() || "",
            search: find("input[type=search]").val(),
            group: group.get_value() || "",
            brand: brand.get_value() || "",
            no_brand: find("[data-none]").is(":checked") ? 1 : 0,
            size,
            page: number,
            sort,
            direction,
          },
        });
        if (id !== serial) return;
        number = d.page;
        const cols = Object.keys(columns).filter((k) =>
          k === "tracking"
            ? d.fields.includes("has_batch_no") ||
              d.fields.includes("has_serial_no")
            : k === "balance" || d.fields.includes(k)
        );
        const del = can("delete") && d.fields.includes("disabled");
        const headers = cols
          .map(
            (k) =>
              `<th aria-sort="${
                sort === k
                  ? direction === "asc"
                    ? "ascending"
                    : "descending"
                  : "none"
              }">${
                sortable.includes(k)
                  ? `<button data-sort="${k}">${columns[k]} ${
                      sort === k ? (direction === "asc" ? "↑" : "↓") : ""
                    }</button>`
                  : columns[k]
              }</th>`
          )
          .join("");
        const rows = d.rows
          .map(
            (r) =>
              `<tr>${
                del
                  ? `<td><input type="checkbox" data-id="${esc(
                      r.name
                    )}" aria-label="เลือก ${esc(r.name)}" ${
                      r.disabled ? "disabled" : ""
                    }></td>`
                  : ""
              }${cols
                .map((k) => `<td data-label="${columns[k]}">${cell(k, r, d.balances)}</td>`)
                .join("")}<td><a href="${esc(
                frappe.utils.get_form_link(dt, r.name)
              )}">เปิดรายการ</a></td></tr>`
          )
          .join("");
        find("[data-results]").html(
          `<table><thead><tr>${
            del
              ? '<th><input type="checkbox" data-all aria-label="เลือกทั้งหมดในหน้านี้"></th>'
              : ""
          }${headers}<th>จัดการ</th></tr></thead><tbody>${
            rows ||
            `<tr><td colspan="${
              cols.length + (del ? 2 : 1)
            }" class="cp-panel-empty">ไม่พบสินค้า</td></tr>`
          }</tbody></table>`
        );
        selection();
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
          find("[data-results]").text(
            "โหลดรายการสินค้าไม่สำเร็จ กรุณากดรีเฟรช"
          );
      }
    }
    root
      .on("change", "[data-none]", function () {
        brand.$input.prop("disabled", this.checked);
        first();
      })
      .on("change", "[data-size]", first);
    root.on("input", "input[type=search]", () => {
      serial++;
      clearTimeout(timer);
      timer = setTimeout(first, 220);
    });
    root.on("click", "[data-sort]", function () {
      direction =
        sort === this.dataset.sort && direction === "asc" ? "desc" : "asc";
      sort = this.dataset.sort;
      first();
    });
    root
      .on("click", "[data-prev],[data-next]", function () {
        number += this.hasAttribute("data-next") ? 1 : -1;
        load();
      })
      .on("click", "[data-refresh]", load);
    root
      .on("change", "[data-all]", function () {
        find("[data-id]:enabled").prop("checked", this.checked);
        selection();
      })
      .on("change", "[data-id]", selection);
    root.on("click", "[data-delete]", () => {
      const names = selected();
      frappe.confirm(
        `ยืนยันการลบสินค้า ${names.length} รายการ? ระบบจะตรวจสอบเอกสารอ้างอิงก่อนลบ`,
        async () => {
          try {
            for (let i = 0; i < names.length; i += 10)
              await frappe.call({
                method: "frappe.desk.reportview.delete_items",
                args: {
                  doctype: dt,
                  items: JSON.stringify(names.slice(i, i + 10)),
                },
                freeze: true,
              });
          } finally {
            load();
          }
        }
      );
    });
    root
      .on("click", "[data-create]", () => {
        frappe.ui.form.make_quick_entry(dt, load, (dialog) => {
          // Sites with mandatory child tables open the full ERPNext form.
          if (!dialog.$wrapper) return;
          dialog.set_title("เพิ่มสินค้าใหม่");
          dialog.$wrapper.addClass("cute-item-quick-entry");
        });
      })
      .on("click", "[data-receive]", () =>
        frappe.new_doc("Stock Entry", { stock_entry_type: "Material Receipt", company: company.get_value() || cute_erp.company_default() })
      );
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
    wrapper.refresh_items = load;
  };
  page.on_page_show = (w) => w.refresh_items?.();
})();
