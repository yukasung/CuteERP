(() => {
  const page = frappe.pages["cute-suppliers"];
  const dt = "Supplier";
  const labels = {
    name: "รหัส",
    supplier_name: "ชื่อผู้ขาย",
    tax_id: "เลขประจำตัวผู้เสียภาษี",
    email_id: "อีเมล",
    mobile_no: "โทรศัพท์",
    disabled: "สถานะ",
  };
  const escape = (value) => frappe.utils.escape_html(String(value ?? "—"));
  const icon = (name) => frappe.utils.icon(name, "sm");
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "ผู้ขาย",
      single_column: true,
    });
    const root = $(
      '<div class="cute-procurement cp-suppliers"></div>'
    ).appendTo(desk.main);
    const can = (action, doctype = dt) =>
      (frappe.boot.user["can_" + action] || []).includes(doctype);
    const button = (key, label, primary = false) =>
      `<button type="button" data-${key} class="cp-button ${
        primary ? "cp-primary" : "cp-secondary"
      }">${label}</button>`;
    root.html(`<header class="cp-intro"><div><h2>ผู้ขาย</h2><p>ค้นหาและดูข้อมูลผู้ขายที่ใช้ในกระบวนการจัดซื้อ</p></div><div class="cp-actions"><span class="cp-updated"></span><button data-refresh class="cp-button cp-secondary" aria-label="รีเฟรชข้อมูลภาพรวม">${icon(
      "refresh"
    )}</button>${
      can("import") && can("create", "Data Import")
        ? button("import", "นำเข้า")
        : ""
    }${can("export") ? button("export", "ส่งออก") : ""}${
      can("create") ? button("create", "เพิ่มผู้ขาย", true) : ""
    }</div></header>
    <div class="cp-related"><span>งานที่เปิดเป็นหน้าแยก</span><nav><a class="cp-text-button" href="/desk/cute-erp/cute-sourcing">จัดหาและขอราคา</a><a class="cp-text-button" href="/desk/purchase-invoice">ใบแจ้งหนี้ซื้อ</a><a class="cp-text-button" href="/desk/payment-entry?payment_type=Pay">การจ่ายเงิน / AP</a></nav></div>
    <details open class="cp-filter-card"><summary>ตัวกรอง</summary><div class="cp-filters"><label>กรองตามคอลัมน์<select data-column><option value="">ทุกคอลัมน์</option></select></label><label>ค่าที่ต้องการกรอง<input data-value maxlength="140"></label></div><div class="cp-filter-foot">ใช้ร่วมกับช่องค้นหาได้</div></details>
    <section class="cp-list-card"><div class="cp-table-tools"><label class="cp-search">${icon(
      "search"
    )}<input data-search type="search" maxlength="140" placeholder="ค้นหาผู้ขาย..." aria-label="ค้นหาผู้ขาย"></label><div class="cp-actions"><button hidden class="cp-button cp-secondary" data-bulk></button><label>ต่อหน้า <select class="cp-view" data-size aria-label="จำนวนรายการต่อหน้า"><option>10</option><option selected>20</option><option>50</option><option>100</option></select> รายการ</label>${button(
      "refresh",
      "รีเฟรช"
    )}</div></div>
    ${
      can("delete")
        ? '<p class="supplier-hint">เลือกเพื่อลบผู้ขายหลายรายพร้อมกันได้ ระบบจะข้ามรายการที่ระบบไม่อนุญาตให้ลบ</p>'
        : ""
    }
    <div class="cp-table-scroll"><table><thead><tr></tr></thead><tbody aria-live="polite"></tbody></table></div>
    <footer class="cp-pagination"><span data-range></span><div>${button(
      "first",
      "หน้าแรก"
    )}${button("prev", "ก่อนหน้า")}<span data-page></span>${button(
      "next",
      "ถัดไป"
    )}${button("last", "หน้าสุดท้าย")}</div></footer></section>`);
    const find = (selector) => root.find(selector);
    let current = 1,
      pages = 1,
      sort = "modified",
      direction = "desc",
      serial = 0,
      timer;
    function selected() {
      return find("[data-row]:checked")
        .map((_, el) => el.dataset.row)
        .get();
    }
    function selection() {
      const count = selected().length,
        all = find("[data-row]").length;
      find("[data-all]").prop({
        checked: !!all && count === all,
        indeterminate: count > 0 && count < all,
      });
      find("[data-bulk]")
        .prop("hidden", !count)
        .text("ลบที่เลือก (" + count + ")");
    }
    function row(record, fields) {
      const id = escape(record.name),
        url = escape(frappe.utils.get_form_link(dt, record.name));
      const cells = fields
        .map((key) =>
          key === "disabled"
            ? `<td><span class="cp-badge cp-${
                record.disabled ? "gray" : "green"
              }">${record.disabled ? "ปิดใช้งาน" : "ใช้งานอยู่"}</span></td>`
            : `<td>${
                key === "name"
                  ? `<a href="${url}">${id}</a>`
                  : escape(record[key] || "—")
              }</td>`
        )
        .join("");
      return `<tr>${
        can("delete")
          ? `<td><input type="checkbox" data-row="${id}" aria-label="เลือก ${id}"></td>`
          : ""
      }${cells}<td>${
        can("create", "Purchase Order") && !record.disabled
          ? `<button class="cp-text-button" data-order="${id}">สร้าง PO</button>`
          : "—"
      }</td><td><div class="cp-actions"><a href="${url}" aria-label="เปิดรายการ">${icon(
        "external-link"
      )}</a>${
        can("write")
          ? `<a href="${url}" aria-label="แก้ไขรายการ">${icon("edit")}</a>`
          : ""
      }${
        can("delete")
          ? `<button data-delete="${id}" aria-label="ลบรายการ">${icon(
              "delete"
            )}</button>`
          : ""
      }</div></td></tr>`;
    }
    async function load() {
      clearTimeout(timer);
      const request = ++serial,
        size = Number(find("[data-size]").val());
      const notice = (msg) =>
        find("tbody").html(
          `<tr><td colspan="9" class="cp-panel-empty">${msg}</td></tr>`
        );
      notice("กำลังโหลดผู้ขาย…");
      selection();
      find("[data-first],[data-last],[data-prev],[data-next]").prop(
        "disabled",
        true
      );
      find("[data-page],[data-range]").empty();
      try {
        const { message: data } = await frappe.call({
          method: "cute_erp.api.suppliers.get_suppliers",
          args: {
            page: current,
            size,
            sort,
            direction,
            column: find("[data-column]").val(),
            value: find("[data-value]").val(),
            search: find("[data-search]").val(),
          },
          silent: true,
        });
        if (request !== serial) return;
        const column = find("[data-column]").val();
        find("[data-column]")
          .html(
            '<option value="">ทุกคอลัมน์</option>' +
              data.fields
                .map((k) => `<option value="${k}">${labels[k]}</option>`)
                .join("")
          )
          .val(column);
        find("thead tr").html(
          (can("delete")
            ? '<th><input type="checkbox" data-all aria-label="เลือกทั้งหมดในหน้านี้"></th>'
            : "") +
            data.fields
              .map(
                (k) =>
                  `<th aria-sort="${
                    k === sort
                      ? direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }"><button data-sort="${k}">${labels[k]} ${
                    k === sort ? (direction === "asc" ? "↑" : "↓") : ""
                  }</button></th>`
              )
              .join("") +
            "<th>จัดการ</th><th>จัดการ</th>"
        );
        if (data.rows.length)
          find("tbody").html(
            data.rows.map((r) => row(r, data.fields)).join("")
          );
        else notice("ไม่พบผู้ขายที่ตรงกับเงื่อนไข");
        current = data.page;
        pages = data.pages;
        find("[data-first],[data-prev]").prop("disabled", current === 1);
        find("[data-last],[data-next]").prop("disabled", current === pages);
        find("[data-page]").text(current + " / " + pages);
        find("[data-range]").text(
          `แสดง ${data.total ? (current - 1) * size + 1 : 0} - ${Math.min(
            current * size,
            data.total
          )} จาก ${data.total} รายการ`
        );
        find(".cp-updated").text(
          "อัปเดตล่าสุด: " + new Date().toLocaleString("th-TH")
        );
      } catch {
        if (request === serial)
          notice("โหลดข้อมูลผู้ขายไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
    root
      .on("click", "[data-refresh]", load)
      .on("input", "[data-value],[data-search]", () => {
        ++serial;
        current = 1;
        clearTimeout(timer);
        timer = setTimeout(load, 220);
      });
    root.on("change", "[data-size],[data-column]", () => {
      current = 1;
      load();
    });
    root.on("click", "[data-sort]", function () {
      direction =
        sort === this.dataset.sort && direction === "asc" ? "desc" : "asc";
      sort = this.dataset.sort;
      current = 1;
      load();
    });
    root.on(
      "click",
      "[data-first],[data-prev],[data-next],[data-last]",
      function () {
        current = this.hasAttribute("data-first")
          ? 1
          : this.hasAttribute("data-last")
          ? pages
          : this.hasAttribute("data-prev")
          ? current - 1
          : current + 1;
        load();
      }
    );
    root
      .on("change", "[data-all]", function () {
        find("[data-row]").prop("checked", this.checked);
        selection();
      })
      .on("change", "[data-row]", selection);
    root.on("click", "[data-delete],[data-bulk]", function () {
      const names = this.dataset.delete ? [this.dataset.delete] : selected();
      frappe.confirm(`ยืนยันการลบผู้ขาย ${names.length} รายการ?`, async () => {
        for (let i = 0; i < names.length; i += 10)
          await frappe.call({
            method: "frappe.desk.reportview.delete_items",
            args: {
              doctype: dt,
              items: JSON.stringify(names.slice(i, i + 10)),
            },
            freeze: true,
          });
        load();
      });
    });
    root.on("click", "[data-create]", () => frappe.new_doc(dt));
    root.on("click", "[data-order]", function () {
      frappe.new_doc("Purchase Order", { supplier: this.dataset.order });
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
    wrapper.refresh_suppliers = load;
  };
  page.on_page_show = (wrapper) => wrapper.refresh_suppliers?.();
})();
