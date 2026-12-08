(() => {
  const dt = "Material Request";
  const esc = (value) => frappe.utils.escape_html(String(value ?? ""));
  const icon = (name) => frappe.utils.icon(name, "sm");
  const columns = {
    name: "เลขที่",
    material_request_type: "ประเภท",
    transaction_date: "วันที่ทำรายการ",
    schedule_date: "วันที่ต้องการ",
    status: "สถานะ",
    custom_purchase_approval_status: "อนุมัติ",
  };
  const statuses = {
    Draft: "แบบร่าง",
    Pending: "รอดำเนินการ",
    Submitted: "ยืนยันแล้ว",
    Stopped: "ระงับ",
    Cancelled: "ยกเลิก",
    Ordered: "สั่งซื้อแล้ว",
    Received: "รับแล้ว",
    "Partially Ordered": "สั่งซื้อบางส่วน",
    "Partially Received": "รับบางส่วน",
    Issued: "เบิกแล้ว",
    Transferred: "โอนแล้ว",
  };
  const date = new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const report =
    "/desk/query-report/Requested%20Items%20to%20Order%20and%20Receive";
  const links = (entries) =>
    entries
      .map(
        ([label, path]) =>
          `<a class="cp-text-button" href="/desk/${path}">${label}</a>`
      )
      .join("");
  const page = frappe.pages["cute-material-requests"];
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "คำขอซื้อ",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-requests"></div>').appendTo(
      desk.main
    );
    root.html(`<header class="cp-intro"><div><h2>คำขอซื้อ</h2><p>รวบรวมความต้องการซื้อและส่งต่อไปยังคำสั่งซื้อ</p></div>
      <div class="cp-actions"><span class="cp-updated"></span><button class="cp-button cp-secondary" data-refresh aria-label="รีเฟรชข้อมูลภาพรวม">${icon(
        "refresh"
      )}</button>
      <button class="cp-button cp-secondary" data-import disabled>นำเข้า</button><button class="cp-button cp-secondary" data-export disabled>ส่งออก</button>
      <a class="cp-button cp-secondary" data-report href="${report}">คำขอซื้อที่ยังไม่สั่ง/ยังไม่รับ</a><button class="cp-button cp-primary" data-create disabled>เพิ่มคำขอซื้อ</button></div></header>
      <nav class="cp-tabs" aria-label="เมนูภายในพื้นที่ทำงาน"><button aria-current="page" aria-selected="true">คำขอซื้อ</button>${links(
        [
          ["คำสั่งซื้อ", "purchase-order"],
          ["รับสินค้าเข้า", "purchase-receipt"],
          ["ตรวจ 3-Way Match", "query-report/Purchase%20Order%20Analysis"],
          ["ส่งคืนผู้ขาย", "purchase-receipt?is_return=1"],
        ]
      )}</nav>
      <div class="cp-related"><span>งานที่เปิดเป็นหน้าแยก</span><nav>${links([
        ["จัดหาและขอราคา", "cute-erp/cute-sourcing"],
        ["ใบแจ้งหนี้ซื้อ", "purchase-invoice"],
        ["การจ่ายเงิน / AP", "payment-entry?payment_type=Pay"],
      ])}</nav></div>
      <details open class="cp-filter-card"><summary>ตัวกรอง</summary><div class="cp-filters"><div data-company></div><label>สถานะ<select class="cp-view" data-status><option value="">ทั้งหมด</option>${Object.entries(
        statuses
      )
        .map(([key, label]) => `<option value="${key}">${label}</option>`)
        .join("")}</select></label>
      <label>ตั้งแต่วันที่<input type="date" data-from></label><label>ถึงวันที่<input type="date" data-to></label></div><button data-clear class="cp-text-button" hidden>ล้างตัวกรอง</button></details>
      <section class="cp-list-card"><div class="cp-table-tools"><label class="cp-search">${icon(
        "search"
      )}<input type="search" aria-label="ค้นหาคำขอซื้อ" maxlength="140" placeholder="ค้นหาคำขอซื้อ..."></label>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-bulk hidden></button><label>ต่อหน้า <select class="cp-view" data-size aria-label="จำนวนรายการต่อหน้า"><option>10</option><option selected>20</option><option>50</option></select> รายการ</label><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></div></div>
      <div class="cp-table-scroll"><table><thead><tr><th><input type="checkbox" data-all aria-label="เลือกทั้งหมดในหน้านี้"></th>${Object.entries(
        columns
      )
        .map(
          ([key, label]) =>
            `<th><button data-sort="${key}" aria-label="เรียงตาม ${label}">${label} <span></span></button></th>`
        )
        .join(
          ""
        )}<th>จัดการ</th></tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button data-nav="first" aria-label="ไปหน้าแรก">«</button><button data-nav="prev" aria-label="ไปหน้าก่อนหน้า">‹</button><span data-page></span><button data-nav="next" aria-label="ไปหน้าถัดไป">›</button><button data-nav="last" aria-label="ไปหน้าสุดท้าย">»</button></div></footer></section>`);
    const find = (selector) => root.find(selector);
    let number = 1,
      pages = 1,
      serial = 0,
      timer,
      sort = "modified",
      direction = "desc";
    const company = frappe.ui.form.make_control({
      parent: find("[data-company]"),
      render_input: true,
      df: {
        fieldtype: "Link",
        fieldname: "company",
        options: "Company",
        label: "บริษัท",
        onchange: firstPage,
      },
    });
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    const notice = (msg) =>
      find("tbody").html(
        `<tr><td colspan="8" class="cp-panel-empty">${msg}</td></tr>`
      );
    function selection() {
      const available = find("[data-id]:enabled"),
        selected = available.filter(":checked").length;
      find("[data-all]").prop({
        disabled: !available.length,
        checked: !!selected && selected === available.length,
        indeterminate: selected > 0 && selected < available.length,
      });
      find("[data-bulk]")
        .prop("hidden", !selected)
        .text(`ลบที่เลือก (${selected})`);
    }
    function renderRow(row, data) {
      const id = esc(row.name),
        url = esc(frappe.utils.get_form_link(dt, row.name)),
        draft = row.docstatus === 0;
      const formatDate = (v) =>
        v ? esc(date.format(new Date(v + "T00:00:00"))) : "—";
      return `<tr><td><input type="checkbox" data-id="${id}" aria-label="เลือก ${id}" ${
        draft && data.can_delete ? "" : "disabled"
      }></td><td><a href="${url}">${id}</a></td>
      <td>${esc(
        row.material_request_type === "Purchase"
          ? "จัดซื้อ"
          : __(row.material_request_type || "—")
      )}</td><td>${formatDate(row.transaction_date)}</td><td>${formatDate(
        row.schedule_date
      )}</td>
      <td><span class="cp-badge cp-${
        draft ? "gray" : row.status === "Received" ? "green" : "blue"
      }">${esc(
        statuses[row.status] || __(row.status || "—")
      )}</span></td><td>${esc(
        row.custom_purchase_approval_status
          ? __(row.custom_purchase_approval_status)
          : "—"
      )}</td>
      <td><div class="cp-actions"><a href="${url}" aria-label="เปิดรายการ">${icon(
        "external-link"
      )}</a>${
        data.can_write
          ? `<a href="${url}" aria-label="แก้ไขรายการ">${icon("edit")}</a>`
          : ""
      }${
        draft && data.can_delete
          ? `<button data-delete="${id}" aria-label="ลบรายการ">${icon(
              "delete"
            )}</button>`
          : ""
      }</div></td></tr>`;
    }
    async function load() {
      clearTimeout(timer);
      const request = ++serial,
        selected = company.get_value(),
        size = Number(find("[data-size]").val());
      const from = find("[data-from]").val(),
        to = find("[data-to]").val(),
        status = find("[data-status]").val();
      find("[data-from]").toggleClass("cp-empty-date", !from);
      find("[data-to]").toggleClass("cp-empty-date", !to);
      find("[data-clear]").prop("hidden", !(from || to || status));
      find("[data-nav],[data-create],[data-import],[data-export]").prop(
        "disabled",
        true
      );
      find("[data-page],[data-range]").empty();
      notice("กำลังโหลดคำขอซื้อ…");
      selection();
      if (!selected) return notice("เลือกบริษัทเพื่อดูคำขอซื้อ");
      if (from && to && from > to)
        return notice("วันที่สิ้นสุดต้องตรงกับหรือหลังวันที่เริ่มต้น");
      find("[data-report]").attr(
        "href",
        report + "?company=" + encodeURIComponent(selected)
      );
      try {
        const { message: data } = await frappe.call({
          method: "cute_erp.api.procurement.get_material_requests",
          args: {
            company: selected,
            search: find("[type=search]").val(),
            status,
            from_date: from,
            to_date: to,
            page: number,
            page_length: size,
            sort,
            direction,
          },
          silent: true,
        });
        if (request !== serial) return;
        number = data.page;
        pages = data.pages;
        for (const action of ["create", "import", "export"])
          find(`[data-${action}]`).prop("disabled", !data["can_" + action]);
        find("[data-sort]").each(function () {
          const key = this.dataset.sort;
          this.disabled = !data.fields.includes(key);
          $(this)
            .parent()
            .attr(
              "aria-sort",
              key !== sort
                ? "none"
                : direction === "asc"
                ? "ascending"
                : "descending"
            );
          $(this)
            .find("span")
            .text(key === sort ? (direction === "asc" ? "↑" : "↓") : "");
        });
        if (data.rows.length)
          find("tbody").html(
            data.rows.map((row) => renderRow(row, data)).join("")
          );
        else notice("ยังไม่มีคำขอซื้อ เมื่อมีข้อมูลแล้วจะแสดงที่นี่");
        selection();
        find("[data-range]").text(
          `แสดง ${data.total ? (number - 1) * size + 1 : 0} - ${Math.min(
            number * size,
            data.total
          )} จาก ${data.total} รายการ`
        );
        find("[data-page]").text(`${number} / ${pages}`);
        find("[data-nav=first],[data-nav=prev]").prop("disabled", number === 1);
        find("[data-nav=next],[data-nav=last]").prop(
          "disabled",
          number === pages
        );
        find(".cp-updated").text(
          "อัปเดตล่าสุด: " + new Date().toLocaleString("th-TH")
        );
      } catch {
        if (request === serial)
          notice("โหลดคำขอซื้อไม่สำเร็จ กรุณาตรวจสิทธิ์และกดรีเฟรช");
      }
    }
    function firstPage() {
      number = 1;
      load();
    }
    root
      .on("click", "[data-refresh]", load)
      .on(
        "change",
        "[data-size],[data-from],[data-to],[data-status]",
        firstPage
      );
    root.on("click", "[data-clear]", () => {
      find("[data-from],[data-to],[data-status]").val("");
      firstPage();
    });
    root.on("input", "[type=search]", () => {
      ++serial;
      clearTimeout(timer);
      timer = setTimeout(firstPage, 250);
    });
    root.on("click", "[data-nav]", function () {
      number = { first: 1, prev: number - 1, next: number + 1, last: pages }[
        this.dataset.nav
      ];
      load();
    });
    root.on("click", "[data-sort]", function () {
      direction =
        sort === this.dataset.sort && direction === "asc" ? "desc" : "asc";
      sort = this.dataset.sort;
      firstPage();
    });
    root
      .on("change", "[data-all]", function () {
        find("[data-id]:enabled").prop("checked", this.checked);
        selection();
      })
      .on("change", "[data-id]", selection);
    root.on("click", "[data-bulk],[data-delete]", function () {
      const names = this.dataset.delete
        ? [this.dataset.delete]
        : find("[data-id]:checked")
            .map((_, el) => el.dataset.id)
            .get();
      const selected = company.get_value();
      frappe.confirm(
        `ยืนยันการลบคำขอซื้อฉบับร่าง ${names.length} รายการ?`,
        async () => {
          await frappe.call({
            method: "cute_erp.api.procurement.delete_request_drafts",
            args: { company: selected, names },
            freeze: true,
          });
          load();
        }
      );
    });
    root.on("click", "[data-create]", () =>
      frappe.new_doc(dt, {
        company: company.get_value(),
        material_request_type: "Purchase",
      })
    );
    root.on("click", "[data-import]", () =>
      frappe.new_doc("Data Import", {
        reference_doctype: dt,
        import_type: "Insert New Records",
      })
    );
    root.on("click", "[data-export]", () => {
      frappe.route_options = { reference_doctype: dt };
      frappe.set_route("Form", "Data Export");
    });
    wrapper.refresh_requests = load;
  };
  page.on_page_show = (wrapper) => wrapper.refresh_requests?.();
})();
