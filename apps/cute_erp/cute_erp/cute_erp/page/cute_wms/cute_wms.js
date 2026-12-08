(() => {
  const page = frappe.pages["cute-wms"],
    dt = "Warehouse";
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const labels = {
    warehouse_name: "ชื่อคลังสินค้า",
    parent_warehouse: "คลังแม่",
    is_group: "ประเภท",
    disabled: "สถานะ",
    modified: "แก้ไขล่าสุด",
  };
  const btn = (k, t) =>
    `<button data-${k} class="cp-button cp-secondary">${t}</button>`;
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "WMS",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-wms"></div>').appendTo(
        desk.main
      ),
      find = (s) => root.find(s);
    const links = [
      ["ตำแหน่งจัดเก็บ", "Tree/Warehouse"],
      ["หยิบสินค้า", "pick-list"],
      ["ติดตามการขนส่ง", "shipment"],
      ["จัดรถส่งของ", "cute-erp/cute-delivery-planning"],
      ["รับสินค้าเข้า", "purchase-receipt"],
      ["แพ็กสินค้า", "packing-slip"],
    ];
    root.html(`<header class="cp-intro"><div><small>สินค้าและคลังสินค้า</small><h2>WMS</h2></div><a class="cp-button cp-secondary" href="/desk/cute-erp/cute-delivery-notes">ใบจัดส่งสินค้า</a></header>
      <nav class="cp-tabs" aria-label="งานคลังสินค้า"><button aria-selected="true" aria-current="page">รายการคลัง</button>${links
        .map(
          ([t, url]) => `<a class="cp-text-button" href="/desk/${url}">${t}</a>`
        )
        .join("")}</nav>
      <p>ทะเบียนคลังแสดงคลังของบริษัท รวมถึงคลังที่ยังไม่มีสินค้า เลือก “ดูสต็อก” เพื่อเปิดยอดสินค้าในคลังนั้น</p>
      <div class="wms-stats">${[
        "คลังทั้งหมด",
        "กำลังใช้งาน",
        "กลุ่มคลัง",
        "ปิดใช้งาน",
      ]
        .map(
          (t, i) =>
            `<article class="cp-panel">${t}<strong data-stat="${i}">—</strong>${
              i === 2 ? "<small>ใช้รวมคลังย่อย ไม่เก็บสต็อกโดยตรง</small>" : ""
            }</article>`
        )
        .join("")}</div>
      <section class="cp-filter-card"><h3>รายการคลัง</h3><p>ทะเบียนคลังของบริษัทปัจจุบัน</p><details open><summary>ตัวกรอง</summary><div class="cp-filters"><div data-company></div><label>กรองตามคอลัมน์<select data-column><option value="">ทุกคอลัมน์</option>${Object.entries(
        labels
      )
        .map(([k, t]) => `<option value="${k}">${t}</option>`)
        .join(
          ""
        )}</select></label><label>ค่าที่ต้องการกรอง<input data-value maxlength="140" placeholder="พิมพ์เพื่อกรองข้อมูล"></label></div></details></section>
      <section class="cp-list-card"><div class="cp-table-tools"><label class="cp-search">${frappe.utils.icon(
        "search",
        "sm"
      )}<input type="search" maxlength="140" placeholder="ค้นหาชื่อคลังหรือรหัสคลัง..." aria-label="ค้นหาคลัง"></label><div class="cp-actions"><label>ต่อหน้า <select data-size class="cp-view"><option>10</option><option selected>20</option><option>50</option><option>100</option></select></label><select data-status class="cp-view" aria-label="กรองตามสถานะคลัง"><option value="">ทุกสถานะ</option><option value="0">ใช้งานอยู่</option><option value="1">ปิดใช้งาน</option></select><button data-create class="cp-button cp-primary" hidden>เพิ่มคลัง</button>${btn(
      "refresh",
      "รีเฟรช"
    )}</div></div>
      <div class="cp-table-scroll" data-body aria-live="polite"></div><footer class="cp-pagination"><span data-range></span><div>${btn(
        "prev",
        "ก่อนหน้า"
      )}<span data-page></span>${btn(
      "next",
      "ถัดไป"
    )}</div></footer></section>`);
    let number = 1,
      sort = "warehouse_name",
      direction = "asc",
      serial = 0,
      timer;
    const first = () => {
      number = 1;
      load();
    };
    const company = frappe.ui.form.make_control({
      parent: find("[data-company]"),
      render_input: true,
      df: {
        fieldtype: "Link",
        fieldname: "company",
        label: "บริษัท",
        options: "Company",
        onchange: first,
      },
    });
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    async function load() {
      clearTimeout(timer);
      const id = ++serial,
        selected = company.get_value(),
        size = Number(find("[data-size]").val());
      find("[data-stat]").text("—");
      find("[data-page],[data-range]").empty();
      find("[data-prev],[data-next]").prop("disabled", true);
      find("[data-create]").prop(
        "hidden",
        !selected || !frappe.boot.user.can_create.includes(dt)
      );
      if (!selected) {
        find("[data-body]").text("กรุณาเลือกบริษัท");
        return;
      }
      find("[data-body]").text("กำลังโหลดคลังสินค้า…");
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.wms.warehouses",
          args: {
            company: selected,
            sort,
            direction,
            size,
            page: number,
            search: find("[type=search]").val(),
            column: find("[data-column]").val(),
            value: find("[data-value]").val(),
            status: find("[data-status]").val(),
          },
        });
        if (id !== serial) return;
        const stats = d.stats;
        [
          stats.total,
          stats.disabled ? stats.disabled[0] || 0 : "—",
          stats.is_group ? stats.is_group[1] || 0 : "—",
          stats.disabled ? stats.disabled[1] || 0 : "—",
        ].forEach((v, i) => find(`[data-stat="${i}"]`).text(v));
        const cols = Object.keys(labels).filter((k) => d.fields.includes(k));
        function render(r) {
          const url = frappe.utils.get_form_link(dt, r.name);
          const stock =
            "/desk/stock/query-report/Stock%20Balance?" +
            new URLSearchParams({ company: selected, warehouse: r.name });
          const vals = {
            warehouse_name: `<a href="${esc(url)}">${esc(
              r.warehouse_name || r.name
            )}</a><small>${esc(r.name)}</small>`,
            parent_warehouse: esc(r.parent_warehouse || "ระดับบนสุด"),
            is_group: r.is_group ? "กลุ่มคลัง" : "คลังเก็บสินค้า",
            disabled: `<span class="cp-badge cp-${
              r.disabled ? "gray" : "green"
            }">${r.disabled ? "ปิดใช้งาน" : "ใช้งานอยู่"}</span>`,
            modified: esc(frappe.datetime.str_to_user(r.modified)),
          };
          return `<tr>${cols
            .map((k) => `<td>${vals[k]}</td>`)
            .join("")}<td><div class="cp-actions">${
            r.is_group === 0 ? `<a href="${esc(stock)}">ดูสต็อก</a>` : ""
          }<a href="${esc(url)}">เปิดรายการ</a></div></td></tr>`;
        }
        find("[data-body]").html(
          `<table><thead><tr>${cols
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
            .join("")}<th>จัดการ</th></tr></thead><tbody>${
            d.rows.map(render).join("") ||
            `<tr><td colspan="${
              cols.length + 1
            }" class="cp-panel-empty">ไม่พบรายการคลัง</td></tr>`
          }</tbody></table>`
        );
        number = d.page;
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
          find("[data-body]").text("โหลดรายการคลังไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
    root
      .on("change", "[data-column],[data-status],[data-size]", first)
      .on("click", "[data-refresh]", load);
    root.on("input", "[data-value],[type=search]", () => {
      ++serial;
      clearTimeout(timer);
      timer = setTimeout(first, 220);
    });
    root.on("click", "[data-sort]", function () {
      direction =
        sort === this.dataset.sort && direction === "asc" ? "desc" : "asc";
      sort = this.dataset.sort;
      first();
    });
    root.on("click", "[data-prev],[data-next]", function () {
      number += this.hasAttribute("data-next") ? 1 : -1;
      load();
    });
    root.on("click", "[data-create]", () =>
      frappe.new_doc(dt, { company: company.get_value() })
    );
    wrapper.refresh_wms = load;
  };
  page.on_page_show = (w) => w.refresh_wms?.();
})();
