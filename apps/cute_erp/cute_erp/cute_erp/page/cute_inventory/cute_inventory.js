(() => {
  const page = frappe.pages["cute-inventory"];
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const num = (v) =>
    v == null
      ? "—"
      : Number(v).toLocaleString("th-TH", { maximumFractionDigits: 2 });
  const row = (label, value) =>
    `<div class="iv-row"><span>${esc(label)}</span><strong>${esc(
      value
    )}</strong></div>`;
  const panel = (title, body) =>
    `<section class="cp-panel"><h3>${title}</h3>${body}</section>`;
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "สินค้าและคลังสินค้า",
      single_column: true,
    });
    const root = $(
      '<div class="cute-procurement cp-inventory"></div>'
    ).appendTo(desk.main);
    const find = (s) => root.find(s);
    const links = [
      ["สินค้า", "cute-erp/cute-inventory-items"],
      ["ระดับสต็อก", "stock/query-report/Stock%20Balance"],
      ["รับ-จ่าย-โอน", "stock-entry"],
      ["รับคืน", "cute-erp/cute-inventory-returns"],
      ["รายงานสต็อก", "query-report/Stock%20Ledger"],
    ];
    root.html(`<header class="cp-intro"><div><h2>สินค้าและคลังสินค้า</h2></div><div class="cp-actions"><button data-refresh class="cp-button cp-secondary">รีเฟรช</button><button data-create class="cp-button cp-primary" hidden>บันทึกการเคลื่อนไหว</button></div></header>
      <nav class="cp-tabs" aria-label="งานคลังสินค้า"><button aria-current="page" aria-selected="true">ภาพรวม</button>${links
        .map(([t, u]) => `<a class="cp-text-button" href="/desk/${u}">${t}</a>`)
        .join("")}</nav>
      <section class="cp-filter-card"><div class="cp-range-heading"><span>ช่วงข้อมูล <strong data-period></strong></span><div class="cp-date-presets">${[
        [30, "30 วัน"],
        [90, "90 วัน"],
        [180, "6 เดือน"],
        [365, "12 เดือน"],
        [0, "กำหนดเอง"],
      ]
        .map(
          ([n, t]) =>
            `<button data-days="${n}" aria-pressed="${n === 180}">${t}</button>`
        )
        .join(
          ""
        )}</div></div><div class="iv-dates"><div data-company></div><label data-custom hidden>ตั้งแต่วันที่<input type="date" data-start></label><label data-custom hidden>ถึงวันที่<input type="date" data-end></label></div></section><div data-content aria-live="polite"></div>`);
    let serial = 0;
    const today = frappe.datetime.get_today();
    find("[data-end]").val(today);
    find("[data-start]").val(frappe.datetime.add_days(today, -179));
    const company = frappe.ui.form.make_control({
      parent: find("[data-company]"),
      render_input: true,
      df: {
        fieldtype: "Link",
        fieldname: "company",
        label: "บริษัท",
        options: "Company",
        onchange: load,
      },
    });
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    find("[data-create]").prop(
      "hidden",
      !frappe.boot.user.can_create.includes("Stock Entry")
    );
    function render(d) {
      const stock = d.stock || {},
        money = (v) => (v == null ? "—" : format_currency(v, d.currency));
      const list = (rows, fn, empty) =>
        rows?.length
          ? rows.map(fn).join("")
          : rows
          ? esc(empty)
          : "ข้อมูลส่วนนี้ไม่พร้อมสำหรับผู้ใช้ปัจจุบัน";
      function bars(rows, label, value, format, empty) {
        const max = Math.max(
          1,
          ...(rows || []).map((r) => Math.abs(Number(value(r))))
        );
        return list(
          rows,
          (r) =>
            row(label(r), format(value(r))) +
            `<span aria-hidden="true" class="iv-bar" style="width:${Math.min(
              100,
              (Math.abs(Number(value(r))) / max) * 100
            )}%"></span>`,
          empty
        );
      }
      const risk = [
        ["สต็อกปกติ", stock.normal],
        ["สต็อกต่ำ/ไม่มีของ", stock.low],
        ["ติดลบ", stock.negative],
      ];
      const cards = [
        ["รายการสินค้าคงคลัง", num(stock.count)],
        ["มูลค่าสต็อก", money(stock.value)],
        ["คลังที่มีสต็อก", num(stock.warehouses)],
        ...risk.map(([t, v]) => [t, num(v)]),
      ];
      find("[data-content]").html(`<div class="iv-stats">${cards
        .map(
          ([t, v]) =>
            `<article class="cp-panel">${t}<strong>${esc(v)}</strong></article>`
        )
        .join("")}</div><div class="iv-panels">${panel(
        "แนวโน้มการเคลื่อนไหวสต็อก",
        bars(
          d.trend,
          (r) => r.month + "/" + r.year,
          (r) => r.qty,
          num,
          "ยังไม่มีข้อมูลการเคลื่อนไหว"
        )
      )}
      ${panel("สุขภาพสต็อก", risk.map(([t, v]) => row(t, num(v))).join(""))}
      ${panel(
        "มูลค่าสต็อกตามคลัง",
        bars(
          d.values,
          (r) => r.warehouse,
          (r) => r.value,
          money,
          "ยังไม่มีมูลค่าสต็อกตามคลัง"
        )
      )}
      ${panel(
        "รายการที่ต้องเติมสต็อก",
        list(
          d.replenish,
          (r) =>
            row(
              r.item_code + " · " + r.warehouse,
              "คาดการณ์ " + num(r.projected_qty)
            ),
          "ไม่มีรายการที่จำนวนคาดการณ์ต่ำกว่าหรือเท่ากับศูนย์"
        )
      )}
      ${panel(
        "สิ่งที่ต้องติดตาม",
        row("สต็อกติดลบ", num(stock.negative)) +
          '<a class="cp-text-button" href="/desk/stock-reconciliation">เปิดตรวจนับและปรับสต็อก</a>'
      )}
      ${panel(
        "การเคลื่อนไหวล่าสุด",
        list(
          d.recent,
          (r) =>
            row(
              r.voucher_no + " · " + r.item_code,
              frappe.datetime.str_to_user(r.posting_date) +
                " · " +
                num(r.actual_qty)
            ),
          "ยังไม่มีรายการเคลื่อนไหวในช่วงนี้"
        )
      )}</div>`);
    }
    async function load() {
      const id = ++serial,
        from = find("[data-start]").val(),
        to = find("[data-end]").val(),
        selected = company.get_value();
      find("[data-period]").text(
        from && to
          ? frappe.datetime.str_to_user(from) +
              " – " +
              frappe.datetime.str_to_user(to)
          : ""
      );
      if (!selected || !from || !to || from > to) {
        find("[data-content]").text("กรุณาเลือกบริษัทและช่วงวันที่ที่ถูกต้อง");
        return;
      }
      find("[data-content]").text("กำลังโหลดข้อมูลคลังสินค้า…");
      try {
        const { message } = await frappe.call({
          method: "cute_erp.api.inventory.get_inventory",
          args: { company: selected, from_date: from, to_date: to },
        });
        if (id === serial) render(message);
      } catch {
        if (id === serial)
          find("[data-content]").text(
            "โหลดข้อมูลคลังสินค้าไม่สำเร็จ กรุณากดรีเฟรช"
          );
      }
    }
    root
      .on("click", "[data-refresh]", load)
      .on("change", "[data-start],[data-end]", load);
    root.on("click", "[data-days]", function () {
      const n = Number(this.dataset.days);
      find("[data-days]").attr("aria-pressed", "false");
      $(this).attr("aria-pressed", "true");
      find("[data-custom]").prop("hidden", !!n);
      if (n) {
        find("[data-start]").val(frappe.datetime.add_days(today, 1 - n));
        find("[data-end]").val(today);
        load();
      }
    });
    root.on("click", "[data-create]", () =>
      frappe.new_doc("Stock Entry", { company: company.get_value() })
    );
    wrapper.refresh_inventory = load;
  };
  page.on_page_show = (w) => w.refresh_inventory?.();
})();
