(() => {
  const page = frappe.pages["cute-inventory-returns"];
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const can = (action, dt) =>
    (frappe.boot.user["can_" + action] || []).includes(dt);
  const form = (dt, name) =>
    name
      ? `<a href="${esc(frappe.utils.get_form_link(dt, name))}">${esc(
          name
        )}</a>`
      : "—";
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "รับคืนสินค้า",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-returns"></div>').appendTo(
      desk.main
    );
    const find = (s) => root.find(s);
    root.html(`<header class="cp-intro"><div><h2>รับคืนสินค้า</h2><p>ติดตามสินค้าคืนและสถานะการนำกลับเข้าสต็อก</p></div></header>
     <nav class="cp-tabs" aria-label="งานคลังสินค้า"><a class="cp-text-button" href="/desk/cute-erp/cute-inventory">ภาพรวม</a><a class="cp-text-button" href="/desk/cute-erp/cute-inventory-items">สินค้า</a><a class="cp-text-button" href="/desk/stock/query-report/Stock%20Balance">ระดับสต็อก</a><a class="cp-text-button" href="/desk/stock-entry">รับ-จ่าย-โอน</a><button aria-selected="true" aria-current="page">รับคืน</button><a class="cp-text-button" href="/desk/query-report/Stock%20Ledger">รายงานสต็อก</a></nav>
     <section class="cp-filter-card"><div class="cp-range-heading"><div><h3>รายการรับคืน</h3><p>เลือกใบขายต้นทางเพื่อตรวจรายการสินค้า จำนวนคืน และมูลค่าในใบลดหนี้</p></div><div class="cp-actions"><a class="cp-button cp-secondary" href="/desk/quality-inspection">ตรวจสอบคุณภาพ</a><button class="cp-button cp-primary" data-create hidden>รับคืนสินค้าใหม่</button></div></div><div class="cp-filters"><div data-company></div></div></section>
     <div class="return-stats">${[
       ["total", "ใบคืนทั้งหมด"],
       ["pending", "รอตรวจสอบ"],
       ["value", "มูลค่าคืนรวม"],
     ]
       .map(
         ([k, t]) =>
           `<article class="cp-panel">${t}<strong data-stat="${k}">—</strong></article>`
       )
       .join("")}</div>
     <section class="cp-list-card"><div class="cp-list-heading"><h3>ใบคืนสินค้า</h3><div class="cp-actions"><label class="cp-search">${frappe.utils.icon(
       "search",
       "sm"
     )}<input type="search" maxlength="140" aria-label="ค้นหาใบคืนสินค้า" placeholder="ค้นหาใบคืนสินค้า..."></label><button data-refresh class="cp-button cp-secondary">รีเฟรช</button></div></div>
     <div class="cp-table-scroll"><table><thead><tr>${[
       "เลขที่ใบคืน",
       "อ้างอิงบิลเดิม",
       "ที่มา",
       "ลูกค้า",
       "วันที่รับคืน",
       "มูลค่าคืน",
       "สถานะ",
     ]
       .map((t) => `<th scope="col">${t}</th>`)
       .join(
         ""
       )}</tr></thead><tbody aria-live="polite"></tbody></table></div><footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
    let number = 1,
      serial = 0,
      timer;
    const company = frappe.ui.form.make_control({
      parent: find("[data-company]"),
      render_input: true,
      df: {
        label: "บริษัท",
        fieldname: "company",
        fieldtype: "Link",
        options: "Company",
        onchange: () => {
          number = 1;
          load();
        },
      },
    });
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    const notice = (t) =>
      find("tbody").html(
        `<tr><td colspan="7" class="cp-panel-empty">${esc(t)}</td></tr>`
      );
    async function load() {
      clearTimeout(timer);
      const id = ++serial,
        selected = company.get_value();
      find("[data-stat]").text("—");
      find("[data-range]").empty();
      find("[data-prev],[data-next]").prop("disabled", true);
      find("[data-create]").prop(
        "hidden",
        !selected ||
          !can("create", "Sales Invoice") ||
          !can("read", "Sales Invoice")
      );
      if (!selected) return notice("กรุณาเลือกบริษัท");
      notice("กำลังโหลดใบคืนสินค้า…");
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.inventory.get_returns",
          args: {
            company: selected,
            page: number,
            search: find("input[type=search]").val(),
          },
        });
        if (id !== serial) return;
        number = d.page;
        for (const [k, v] of Object.entries(d.stats))
          find(`[data-stat="${k}"]`).text(
            k === "value" ? format_currency(v, d.currency) : v + " รายการ"
          );
        if (!d.rows.length) notice("ยังไม่มีใบคืนสินค้าตามเงื่อนไขที่เลือก");
        else
          find("tbody").html(
            d.rows
              .map((r) => {
                const status =
                  r.update_stock == null
                    ? "—"
                    : !r.update_stock
                    ? "เครดิต · ไม่เข้าสต็อก"
                    : r.custom_quarantine_released == null
                    ? "รับคืนเข้าสต็อก"
                    : r.custom_quarantine_released
                    ? "ปล่อยออกจากคลังพักแล้ว"
                    : "รอตรวจสอบ";
                const source = r.custom_repossession_source
                  ? "ยึดคืน"
                  : r.custom_adjustment_against
                  ? "ลดหนี้ (ปรับราคา)"
                  : "รับคืนปกติ";
                return `<tr><td>${form("Sales Invoice", r.name)}</td><td>${form(
                  "Sales Invoice",
                  r.return_against || r.custom_adjustment_against
                )}</td><td>${source}</td><td>${esc(
                  r.customer_name
                )}</td><td>${esc(
                  r.posting_date
                    ? frappe.datetime.str_to_user(r.posting_date)
                    : "—"
                )}</td><td>${esc(
                  r.base_grand_total == null
                    ? "—"
                    : format_currency(Math.abs(r.base_grand_total), d.currency)
                )}</td><td><span class="cp-badge cp-blue">${status}</span></td></tr>`;
              })
              .join("")
          );
        find("[data-range]").text(
          `แสดง ${d.total ? (number - 1) * 20 + 1 : 0}–${Math.min(
            number * 20,
            d.total
          )} จาก ${d.total} รายการ`
        );
        find("[data-prev]").prop("disabled", number === 1);
        find("[data-next]").prop("disabled", number === d.pages);
      } catch {
        if (id === serial)
          notice("โหลดรายการรับคืนไม่สำเร็จ กรุณาตรวจสอบสิทธิ์และกดรีเฟรช");
      }
    }
    root.on("click", "[data-create]", () => {
      const selected = company.get_value();
      const dialog = new frappe.ui.Dialog({
        title: "รับคืนสินค้าใหม่",
        fields: [
          {
            fieldname: "source",
            label: "ใบขายต้นทาง",
            fieldtype: "Link",
            options: "Sales Invoice",
            reqd: 1,
            get_query: () => ({
              filters: { company: selected, is_return: 0, docstatus: 1 },
            }),
          },
        ],
        primary_action_label: "สร้างร่างใบคืน",
        primary_action: ({ source }) => {
          dialog.hide();
          frappe.model.open_mapped_doc({
            method:
              "erpnext.accounts.doctype.sales_invoice.sales_invoice.make_sales_return",
            source_name: source,
          });
        },
      });
      dialog.show();
    });
    root
      .on("click", "[data-refresh]", load)
      .on("click", "[data-prev],[data-next]", function () {
        number += this.hasAttribute("data-next") ? 1 : -1;
        load();
      });
    root.on("input", "input[type=search]", () => {
      ++serial;
      number = 1;
      clearTimeout(timer);
      timer = setTimeout(load, 220);
    });
    wrapper.refresh_returns = load;
  };
  page.on_page_show = (w) => w.refresh_returns?.();
})();
