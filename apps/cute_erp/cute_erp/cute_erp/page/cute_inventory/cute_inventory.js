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
    root.html(`<header class="cp-intro"><div><h2>สินค้าและคลังสินค้า</h2></div><div class="cp-actions"><button data-refresh class="cp-button cp-secondary">รีเฟรช</button><button data-create class="cp-button cp-primary" hidden>บันทึกการเคลื่อนไหว</button></div></header>
      <section class="cp-filter-card"><div class="cp-range-heading"><span>ช่วงข้อมูล <strong data-period></strong> <small data-status role="status"></small></span><div class="cp-date-presets">${[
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
        )}</div></div><div class="iv-dates"><div data-company></div><div data-custom hidden data-date-field="start" data-date-label="ตั้งแต่วันที่"></div><div data-custom hidden data-date-field="end" data-date-label="ถึงวันที่"></div></div></section><div data-content><div class="iv-stats"></div><div class="iv-panels"></div></div>`);
    let serial = 0;
    const today = frappe.datetime.get_today();
    const dates = cute_erp.date_fields(root, load);
    dates.end.set_input(today);
    dates.start.set_input(frappe.datetime.add_days(today, -179));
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
    company.set_input(cute_erp.company_default() || "");
    find("[data-create]").prop(
      "hidden",
      !frappe.boot.user.can_create.includes("Stock Entry")
    );
    let displayedCompany;
    const sections = new Map();
    function updateSection(title, value, metric = false) {
      let section = sections.get(title);
      if (!section) {
        const card = $(metric ? "<article>" : "<section>").addClass("cp-panel");
        card.append(metric ? document.createTextNode(title) : $("<h3>").text(title));
        section = { body: $(metric ? "<strong>" : "<div>").appendTo(card) };
        sections.set(title, section);
        card.appendTo(find(metric ? ".iv-stats" : ".iv-panels"));
      }
      if (section.value !== value) {
        if (metric) section.body.text(value);
        else section.body.html(value);
        section.value = value;
      }
    }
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
      cards.forEach(([title, value]) => updateSection(title, value, true));
      updateSection(
        "แนวโน้มการเคลื่อนไหวสต็อก",
        bars(
          d.trend,
          (r) => r.month + "/" + r.year,
          (r) => r.qty,
          num,
          "ยังไม่มีข้อมูลการเคลื่อนไหว"
        )
      );
      updateSection("สุขภาพสต็อก", risk.map(([t, v]) => row(t, num(v))).join(""));
      updateSection(
        "มูลค่าสต็อกตามคลัง",
        bars(
          d.values,
          (r) => r.warehouse,
          (r) => r.value,
          money,
          "ยังไม่มีมูลค่าสต็อกตามคลัง"
        )
      );
      updateSection(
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
      );
      updateSection(
        "สิ่งที่ต้องติดตาม",
        row("สต็อกติดลบ", num(stock.negative)) +
          '<a class="cp-text-button" href="/desk/stock-reconciliation">เปิดตรวจนับและปรับสต็อก</a>'
      );
      updateSection(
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
      );
    }
    async function load() {
      const id = ++serial,
        from = dates.start.get_value(),
        to = dates.end.get_value(),
        selected = company.get_value();
      const status = find("[data-status]");
      if (selected !== displayedCompany) {
        find("[data-content]").hide();
        find("[data-period]").empty();
      }
      if (!selected || !from || !to || from > to) {
        status.text(!selected ? "กรุณาเลือกบริษัท" : "กรุณาเลือกช่วงวันที่ให้ถูกต้อง");
        return;
      }
      status.text("กำลังอัปเดต…");
      try {
        const { message } = await frappe.call({
          method: "cute_erp.api.inventory.get_inventory",
          args: { company: selected, from_date: from, to_date: to },
        });
        if (id !== serial) return;
        render(message);
        displayedCompany = selected;
        find("[data-content]").show();
        find("[data-period]").text(
          frappe.datetime.str_to_user(from) + " – " + frappe.datetime.str_to_user(to)
        );
        status.empty();
      } catch {
        if (id === serial)
          status.text(
            "โหลดข้อมูลคลังสินค้าไม่สำเร็จ กรุณากดรีเฟรช"
          );
      }
    }
    root
      .on("click", "[data-refresh]", load);
    root.on("click", "[data-days]", function () {
      const n = Number(this.dataset.days);
      find("[data-days]").attr("aria-pressed", "false");
      $(this).attr("aria-pressed", "true");
      find("[data-custom]").prop("hidden", !!n);
      if (n) {
        dates.start.set_input(frappe.datetime.add_days(today, 1 - n));
        dates.end.set_input(today);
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
