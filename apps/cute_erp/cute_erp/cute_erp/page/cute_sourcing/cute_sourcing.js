(() => {
  const page = frappe.pages["cute-sourcing"];
  const tabs = {
    requests: [
      "คำขอราคา",
      "Request for Quotation",
      [
        "เลขที่",
        "หัวข้อ",
        "วันที่",
        "ผู้ขายที่เชิญ",
        "ตอบแล้ว",
        "การจัดหา",
        "สถานะ",
      ],
    ],
    quotes: [
      "ใบเสนอราคาผู้ขาย",
      "Supplier Quotation",
      ["เลขที่", "ผู้ขาย", "วันที่", "ยืนราคาถึง", "มูลค่า", "สถานะ"],
    ],
    comparison: ["เปรียบเทียบราคา"],
    scores: [
      "ให้คะแนนผู้ขาย",
      "Supplier Scorecard",
      ["เลขที่", "ผู้ขาย", "คะแนน", "สถานะ"],
    ],
    criteria: [
      "เกณฑ์การให้คะแนน",
      "Supplier Scorecard Criteria",
      ["เลขที่", "เกณฑ์", "คะแนนเต็ม", "น้ำหนัก"],
    ],
    contracts: [
      "สัญญาซื้อระยะยาว",
      "Blanket Order",
      ["เลขที่", "ผู้ขาย", "ตั้งแต่วันที่", "ถึงวันที่", "สถานะ"],
    ],
  };
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const date = (v) => (v ? frappe.datetime.str_to_user(v) : "—");
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "จัดหาและเปรียบเทียบผู้ขาย",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-sourcing"></div>').appendTo(
      desk.main
    );
    const find = (s) => root.find(s);
    root.html(`<header class="cp-intro"><div><small>จัดซื้อ</small><h2>จัดหาและเปรียบเทียบผู้ขาย</h2></div><div class="cp-actions"><a href="/desk/cute-erp/cute-buying-prices" class="cp-button cp-secondary">รายการราคาซื้อ</a><button data-create class="cp-button cp-primary" hidden></button></div></header>
      <div class="cp-filters"><div data-company></div></div><section class="source-metrics" aria-label="ตัวเลขสำคัญ">${[
        ["open", "คำขอราคาเปิดอยู่", "ยื่นแล้ว ยังไม่เลือกผู้ขาย"],
        ["pending", "รอผู้ขายตอบ", "ผู้ขายที่เชิญแต่ยังไม่ส่งใบเสนอราคา"],
        ["awarded", "เลือกผู้ขายแล้ว", ""],
      ]
        .map(
          ([k, t, desc]) =>
            `<article class="cp-panel">${t}<strong data-metric="${k}">—</strong><small>${desc}</small></article>`
        )
        .join("")}</section>
      <nav class="cp-tabs" aria-label="งานจัดหา">${Object.entries(tabs)
        .map(
          ([k, [label]]) =>
            `<button data-tab="${k}">${label} <span></span></button>`
        )
        .join("")}</nav>
      <section class="cp-list-card"><div class="cp-list-heading"><h3></h3><label class="cp-search">${frappe.utils.icon(
        "search",
        "sm"
      )}<input data-search type="search" maxlength="140"></label></div><div data-body aria-live="polite"></div>
      <footer class="cp-pagination"><span data-range></span><div><button data-prev class="cp-button cp-secondary">ก่อนหน้า</button><button data-next class="cp-button cp-secondary">ถัดไป</button></div></footer></section>`);
    let section = "requests",
      number = 1,
      serial = 0,
      timer;
    const company = frappe.ui.form.make_control({
      parent: find("[data-company]"),
      render_input: true,
      df: {
        fieldtype: "Link",
        fieldname: "company",
        options: "Company",
        label: "บริษัท",
        onchange: () => {
          number = 1;
          load();
        },
      },
    });
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    function cells(r, metrics) {
      const status = ["ร่าง", "ยื่นแล้ว", "ยกเลิก"][r.docstatus];
      switch (section) {
        case "requests":
          return [
            r.title,
            date(r.transaction_date),
            r.invited,
            r.invited != null ? r.received + "/" + r.invited : "—",
            r.docstatus === 1 && metrics.open != null
              ? r.awarded
                ? "เลือกผู้ขายแล้ว"
                : "เปิด"
              : "—",
            status,
          ];
        case "quotes":
          return [
            r.supplier,
            date(r.transaction_date),
            date(r.valid_till),
            r.grand_total != null
              ? format_currency(r.grand_total, r.currency)
              : "—",
            __(r.status || "—"),
          ];
        case "scores":
          return [r.supplier, r.supplier_score, __(r.status || "—")];
        case "criteria":
          return [r.criteria_name, r.max_score, r.weight];
        case "contracts":
          return [r.supplier, date(r.from_date), date(r.to_date), status];
      }
    }
    function renderComparison(selected) {
      const href =
        "/desk/query-report/Supplier%20Quotation%20Comparison?company=" +
        encodeURIComponent(selected);
      find("[data-body]").html(
        `<div class="source-comparison"><div class="cp-filters" data-rfq></div><div data-quotes aria-live="polite"></div><a class="cp-text-button" href="${esc(
          href
        )}">เปิดรายงานเปรียบเทียบราคา</a></div>`
      );
      let seq = 0;
      const panel = find("[data-quotes]");
      const reset = () => panel.text("เริ่มจากเลือกคำขอราคา");
      reset();
      const field = frappe.ui.form.make_control({
        parent: find("[data-rfq]"),
        render_input: true,
        df: {
          fieldtype: "Link",
          fieldname: "rfq",
          label: "คำขอราคา",
          options: "Request for Quotation",
          placeholder: "เลือกคำขอราคาที่ต้องการเปรียบเทียบ",
          get_query: () => ({
            filters: { company: selected, docstatus: ["<", 2] },
          }),
          onchange: async () => {
            const id = ++seq,
              request = field.get_value();
            if (!request) {
              reset();
              return;
            }
            panel.text("กำลังโหลดใบเสนอราคา…");
            try {
              const { message: d } = await frappe.call({
                method: "cute_erp.api.sourcing.compare_quotes",
                args: { company: selected, request },
              });
              if (id !== seq) return;
              if (!d.quotes.length) {
                panel.text("ยังไม่มีใบเสนอราคาผู้ขายที่ผูกกับคำขอราคานี้");
                return;
              }
              const rows = d.quotes
                .map((q) => {
                  const url = frappe.utils.get_form_link(
                    "Supplier Quotation",
                    q.name
                  );
                  const lines = q.lines
                    .map(
                      (l) =>
                        `${esc(l.code)} · ${esc(l.qty)} ${esc(l.uom)} × ${esc(
                          format_currency(l.rate, q.currency)
                        )}`
                    )
                    .join("<br>");
                  return `<tr><td><a href="${esc(url)}">${esc(
                    q.supplier
                  )}</a><br>${esc(q.name)}</td><td>${
                    new Set(q.lines.map((l) => l.code)).size
                  }/${esc(d.requested)}</td><td>${lines}</td><td>${esc(
                    format_currency(q.amount, q.currency)
                  )}</td><td>${
                    q.docstatus === 1 ? "ยื่นแล้ว" : "แบบร่าง"
                  }</td></tr>`;
                })
                .join("");
              panel.html(
                `<div class="cp-table-scroll"><table><thead><tr><th>ผู้ขาย</th><th>ครอบคลุม (สินค้า)</th><th>รายการราคา</th><th>ยอดก่อนภาษี</th><th>สถานะ</th></tr></thead><tbody>${rows}</tbody></table></div>`
              );
            } catch {
              if (id === seq)
                panel.text(
                  "โหลดใบเสนอราคาไม่สำเร็จ กรุณาตรวจสอบสิทธิ์หรือเปิดรายงานเปรียบเทียบราคา"
                );
            }
          },
        },
      });
    }
    async function load() {
      clearTimeout(timer);
      const id = ++serial,
        selected = company.get_value(),
        compare = section === "comparison",
        [label, dt, headers] = tabs[section];
      find("h3").text(label);
      find("[data-tab]").each(function () {
        $(this)
          .attr("aria-selected", String(this.dataset.tab === section))
          .find("span")
          .empty();
      });
      find("[data-metric]").text("—");
      find(".cp-search,.cp-pagination").prop("hidden", compare);
      find("[data-search]").attr({
        "aria-label": "ค้นหา" + label,
        placeholder: "ค้นหา" + label + "...",
      });
      find("[data-prev],[data-next]").prop("disabled", true);
      find("[data-range]").empty();
      find("[data-create]").prop("hidden", true);
      find("[data-body]").text(selected ? "กำลังโหลด…" : "กรุณาเลือกบริษัท");
      if (!selected) return;
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.sourcing.get_sourcing",
          args: {
            company: selected,
            section: compare ? "requests" : section,
            page: number,
            search: find("[data-search]").val(),
          },
        });
        if (id !== serial) return;
        const metrics = d.metrics || {};
        Object.entries(metrics).forEach(([k, v]) =>
          find(`[data-metric="${k}"]`).text(k === "pending" ? v + " ราย" : v)
        );
        Object.entries(d.counts).forEach(([k, v]) =>
          find(`[data-tab="${k}"] span`).text(v)
        );
        if (compare) {
          renderComparison(selected);
          return;
        }
        if (!(section in d.counts)) {
          find("[data-body]").text("ไม่มีสิทธิ์ดูข้อมูลส่วนนี้");
          return;
        }
        find("[data-create]")
          .prop("hidden", !frappe.boot.user.can_create.includes(dt))
          .text((section === "requests" ? "สร้าง" : "เพิ่ม") + label);
        number = d.page;
        const rows = d.rows
          .map(
            (r) =>
              `<tr><td><a href="${esc(
                frappe.utils.get_form_link(dt, r.name)
              )}">${esc(r.name)}</a></td>${cells(r, metrics)
                .map((v) => `<td>${esc(v)}</td>`)
                .join("")}</tr>`
          )
          .join("");
        find("[data-body]").html(
          `<div class="cp-table-scroll"><table><thead><tr>${headers
            .map((t) => `<th>${t}</th>`)
            .join("")}</tr></thead><tbody>${
            rows ||
            `<tr><td class="cp-panel-empty" colspan="${headers.length}">ไม่พบรายการ</td></tr>`
          }</tbody></table></div>`
        );
        find("[data-range]").text(
          `แสดง ${d.total ? (number - 1) * 20 + 1 : 0}–${Math.min(
            number * 20,
            d.total
          )} จาก ${d.total} รายการ`
        );
        find("[data-prev]").prop("disabled", number === 1);
        find("[data-next]").prop("disabled", number >= d.pages);
      } catch {
        if (id === serial)
          find("[data-body]").html(
            '<button data-retry class="cp-button cp-secondary">โหลดไม่สำเร็จ · ลองอีกครั้ง</button>'
          );
      }
    }
    root.on("click", "[data-tab]", function () {
      section = this.dataset.tab;
      number = 1;
      find("[data-search]").val("");
      load();
    });
    root
      .on("click", "[data-retry]", load)
      .on("click", "[data-prev],[data-next]", function () {
        number += this.hasAttribute("data-next") ? 1 : -1;
        load();
      });
    root.on("input", "[data-search]", () => {
      ++serial;
      clearTimeout(timer);
      number = 1;
      timer = setTimeout(load, 220);
    });
    root.on("click", "[data-create]", () => {
      const defaults = ["requests", "quotes", "contracts"].includes(section)
        ? { company: company.get_value() }
        : {};
      if (section === "contracts") defaults.blanket_order_type = "Purchasing";
      frappe.new_doc(tabs[section][1], defaults);
    });
    wrapper.refresh_sourcing = load;
  };
  page.on_page_show = (w) => w.refresh_sourcing?.();
})();
