(() => {
  const page = frappe.pages["cute-purchase-reports"];
  const reports = [
    ["วิเคราะห์การซื้อ", "Purchase Analytics"],
    ["ใบสั่งซื้อค้างรับ-ค้างวางบิล", "Purchase Order Analysis"],
    ["ประวัติซื้อรายสินค้า", "Item-wise Purchase History"],
    ["คำขอซื้อที่ยังไม่สั่ง/ยังไม่รับ", "Requested Items to Order and Receive"],
    ["รับของแล้วยังไม่ได้รับบิล (GRNI)", "Received Items To Be Billed"],
    ["ได้รับบิลแล้วยังไม่รับของ", "Billed Items To Be Received"],
    ["แนวโน้มใบสั่งซื้อ", "Purchase Order Trends"],
    ["ติดตามการจัดซื้อ", "Procurement Tracker"],
    ["สินค้าที่ควรขอซื้อ", "Items To Be Requested"],
    [
      "คำขอซื้อที่ยังไม่ขอราคา",
      "Material Requests for which Supplier Quotations are not created",
    ],
    ["แนวโน้มใบแจ้งหนี้ซื้อ", "Purchase Invoice Trends"],
    ["แนวโน้มใบรับสินค้า", "Purchase Receipt Trends"],
  ];
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const panel = (title, desc, body) =>
    `<section class="cp-panel"><h3>${title}</h3><p>${desc}</p>${body}</section>`;
  const pair = (a, b) =>
    `<div class="report-row"><span>${a}</span><strong>${b}</strong></div>`;
  const options = (label, key, entries) =>
    `<label>${label}<select data-filter="${key}">${entries
      .map(([v, t]) => `<option value="${v}">${t}</option>`)
      .join("")}</select></label>`;
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "รายงานจัดซื้อ",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-reports"></div>').appendTo(
      desk.main
    );
    const find = (s) => root.find(s);
    const today = frappe.datetime.get_today();
    root.html(`<header class="cp-intro"><div><h2>รายงานจัดซื้อ</h2><p>ภาพรวม PO รับสินค้า เจ้าหนี้ และรายงานมาตรฐาน ERPNext ของงานจัดซื้อ</p></div></header>
    <div class="cp-related"><span>งานที่เปิดเป็นหน้าแยก</span><nav><a class="cp-text-button" href="/desk/cute-erp/cute-sourcing">จัดหาและขอราคา</a><a class="cp-text-button" href="/desk/purchase-invoice">ใบแจ้งหนี้ซื้อ</a><a class="cp-text-button" href="/desk/payment-entry?payment_type=Pay">การจ่ายเงิน / AP</a></nav></div>
    <section class="cp-filter-card"><div class="cp-range-heading"><div><h3>รายงานจัดซื้อ</h3><p>PO, รับสินค้า, เจ้าหนี้ และยอดใช้จ่ายในช่วงที่เลือก</p></div><button data-refresh class="cp-button cp-secondary">รีเฟรช</button></div>
    <div class="cp-range-heading"><span>ช่วงข้อมูล <strong data-period></strong></span><div class="cp-date-presets">${[
      [30, "30 วัน"],
      [90, "90 วัน"],
      [180, "6 เดือน"],
      [365, "12 เดือน"],
      [0, "กำหนดเอง"],
    ]
      .map(
        ([v, t]) =>
          `<button data-days="${v}" aria-pressed="${v === 180}">${t}</button>`
      )
      .join("")}</div></div>
    <div class="report-controls"><div data-company></div><div data-custom hidden data-date-field="start" data-date-label="ตั้งแต่วันที่"></div><div data-custom hidden data-date-field="end" data-date-label="ถึงวันที่"></div></div></section>
    <div data-summary aria-live="polite"></div>
    ${panel(
      "รายงานมาตรฐาน",
      "รายงาน ERPNext ของงานจัดซื้อ: ค้างรับ ค้างวางบิล แนวโน้ม และคำขอซื้อ",
      `<nav class="report-catalog">${reports
        .map(
          ([t, n]) =>
            `<a class="cp-button cp-secondary" href="/desk/query-report/${encodeURIComponent(
              n
            )}">${t}</a>`
        )
        .join("")}</nav>`
    )}
    ${panel(
      "วิเคราะห์การซื้อ",
      "มูลค่าหรือจำนวนที่ซื้อ แยกตามผู้ขาย กลุ่มผู้ขาย สินค้า หรือกลุ่มสินค้า",
      `<div class="report-controls">${options("วิเคราะห์ตาม", "tree_type", [
        ["Supplier", "ผู้ขาย"],
        ["Supplier Group", "กลุ่มผู้ขาย"],
        ["Item", "สินค้า"],
        ["Item Group", "กลุ่มสินค้า"],
      ])}${options("จากเอกสาร", "doc_type", [
        ["Purchase Invoice", "ใบแจ้งหนี้ซื้อ"],
        ["Purchase Order", "คำสั่งซื้อ"],
        ["Purchase Receipt", "ใบรับสินค้า"],
      ])}${options("แสดงเป็น", "value_quantity", [
        ["Value", "มูลค่า"],
        ["Quantity", "จำนวน"],
      ])}<div data-date-field="from_date" data-date-label="ตั้งแต่วันที่"></div><div data-date-field="to_date" data-date-label="ถึงวันที่"></div>${options(
        "ช่วงเวลา",
        "range",
        [
          ["Monthly", "รายเดือน"],
          ["Weekly", "รายสัปดาห์"],
          ["Quarterly", "รายไตรมาส"],
          ["Yearly", "รายปี"],
        ]
      )}<button class="cp-button cp-primary" data-run>เรียกรายงาน</button></div>`
    )}`);
    let serial = 0;
    const company = frappe.ui.form.make_control({
      parent: find("[data-company]"),
      render_input: true,
      df: {
        fieldtype: "Link",
        fieldname: "company",
        options: "Company",
        label: "บริษัท",
        onchange: load,
      },
    });
    company.set_input(cute_erp.company_default() || "");
    const dates = cute_erp.date_fields(root, load);
    dates.start.set_input(frappe.datetime.add_days(today, -179));
    dates.end.set_input(today);
    dates.to_date.set_input(today);
    dates.from_date.set_input(frappe.datetime.add_days(today, -365));
    function render(d) {
      const money = (v, c = d.currency) =>
        v == null ? "—" : esc(format_currency(v, c));
      const list = (rows, fn) =>
        rows?.length ? rows.map(fn).join("") : rows ? "ไม่มีรายการ" : "—";
      const card = (title, value, detail) =>
        `<div class="cp-panel">${title}<strong>${value}</strong><small>${detail}</small></div>`;
      const link = (dt, r) =>
        `<a href="${esc(frappe.utils.get_form_link(dt, r.name))}">${esc(
          r.name
        )}</a>`;
      const date = (v) => esc(frappe.datetime.str_to_user(v));
      find("[data-summary]").html(`<div class="report-kpis">${card(
        "มูลค่า PO",
        money(d.order_value),
        esc(d.submitted_count) + " รายการ"
      )}${card(
        "PO รอดำเนินการ",
        esc(d.open_count),
        "รอรับ/วางบิล/ปิดงาน"
      )}${card(
        "เจ้าหนี้ค้างชำระ",
        d.payable?.length
          ? d.payable.map((r) => money(r.value, r.currency)).join(" / ")
          : money(d.payable ? 0 : null),
        esc(d.overdue_count) + " ใบเกินกำหนด"
      )}${card(
        "มูลค่าใบคืน/ลดหนี้",
        money(d.credits),
        esc(d.receipts) + " ใบรับสินค้า"
      )}</div>
      <div class="report-grid">${panel(
        "สถานะ PO",
        "จำนวนเอกสารตามสถานะ",
        list(d.statuses, (r) => pair(esc(__(r.status)), esc(r.count)))
      )}${panel(
        "ยอดซื้อแยกตามผู้ขาย",
        "เรียงจากใบแจ้งหนี้ซื้อที่ส่งแล้ว",
        list(d.top_suppliers, (r) =>
          pair(esc(r.label), esc(r.count) + " ใบ · " + money(r.value))
        )
      )}</div>
      ${panel(
        "PO ที่ยังเปิด",
        "ใช้ติดตาม backorder และงานที่ยังไม่รับ/วางบิลครบ",
        `<div class="cp-table-scroll"><table><thead><tr>${[
          "เลขที่",
          "ผู้ขาย",
          "วันที่",
          "สถานะ",
          "มูลค่า (สกุลเงินเดิม)",
          "มูลค่า (" + esc(d.currency) + ")",
        ]
          .map((t) => "<th>" + t + "</th>")
          .join("")}</tr></thead><tbody>${
          d.open_orders?.length
            ? d.open_orders
                .map(
                  (r) =>
                    `<tr><td>${link("Purchase Order", r)}</td><td>${esc(
                      r.supplier
                    )}</td><td>${date(r.transaction_date)}</td><td>${esc(
                      __(r.status)
                    )}</td><td>${money(
                      r.grand_total,
                      r.currency
                    )}</td><td>${money(r.base_grand_total)}</td></tr>`
                )
                .join("")
            : '<tr><td colspan="6">' +
              (d.open_orders ? "ไม่มีรายการ" : "—") +
              "</td></tr>"
        }</tbody></table></div>`
      )}
      ${panel(
        "เจ้าหนี้เกินกำหนด",
        "ควรตรวจ 3-Way Match และเปิดงานชำระเงินต่อ",
        list(d.overdue, (r) =>
          pair(
            link("Purchase Invoice", r) +
              " · " +
              esc(r.supplier) +
              " · ครบกำหนด " +
              date(r.due_date),
            money(r.value, r.currency)
          )
        )
      )}`);
    }
    async function load() {
      const id = ++serial,
        start = dates.start.get_value(),
        end = dates.end.get_value(),
        selected = company.get_value();
      find("[data-period]").text(
        start && end
          ? frappe.datetime.str_to_user(start) +
              " — " +
              frappe.datetime.str_to_user(end)
          : ""
      );
      if (!selected || !start || !end || start > end) {
        find("[data-summary]").text("กรุณาเลือกบริษัทและช่วงวันที่ที่ถูกต้อง");
        return;
      }
      find("[data-summary]").text("กำลังโหลดรายงาน…");
      try {
        const { message } = await frappe.call({
          method: "cute_erp.api.procurement.get_purchase_reports",
          args: { company: selected, from_date: start, to_date: end },
        });
        if (id === serial) render(message);
      } catch {
        if (id === serial)
          find("[data-summary]").text("โหลดรายงานไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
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
    root
      .on("click", "[data-refresh]", load);
    root.on("click", "[data-run]", () => {
      const filters = { company: company.get_value(), curves: "select", from_date: dates.from_date.get_value(), to_date: dates.to_date.get_value() };
      find("[data-filter]").each(function () {
        filters[this.dataset.filter] = this.value;
      });
      if (
        !filters.company ||
        !filters.from_date ||
        !filters.to_date ||
        filters.from_date > filters.to_date
      )
        return frappe.msgprint("กรุณาเลือกบริษัทและช่วงวันที่ที่ถูกต้อง");
      frappe.set_route("query-report", "Purchase Analytics", filters);
    });
    wrapper.refresh_reports = load;
  };
  page.on_page_show = (w) => w.refresh_reports?.();
})();
