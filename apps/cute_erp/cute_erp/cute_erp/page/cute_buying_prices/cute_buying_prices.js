(() => {
  const page = frappe.pages["cute-buying-prices"];
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "รายการราคาซื้อ",
      single_column: true,
    });
    const root = $(
      '<div class="cute-procurement cp-buying-prices"></div>'
    ).appendTo(desk.main);
    const find = (selector) => root.find(selector);
    root.html(`<header class="cp-intro"><div><small>จัดซื้อ</small><h2>รายการราคาซื้อ</h2><p>ราคาซื้อจากผู้จำหน่าย แยกตามหน่วย (ชิ้น / ลัง) และช่วงวันที่ ใบสั่งซื้อดึงราคาจากรายการราคาของผู้จำหน่าย</p></div><a class="cp-button cp-secondary" href="/desk/price-list?buying=1">เพิ่ม / แก้ไขหัวรายการราคา</a></header>
      <section class="cp-list-card"><div class="cp-list-heading"><div><h3>รายการราคา</h3><span data-total></span></div><div class="cp-actions"><button data-back hidden class="cp-button cp-secondary">กลับรายการราคา</button><button data-add hidden class="cp-button cp-primary">เพิ่มราคาสินค้า</button></div></div>
      <div class="cp-table-tools"><label class="cp-search">${frappe.utils.icon(
        "search",
        "sm"
      )}<input type="search" maxlength="140"></label></div>
      <div data-results class="cp-table-scroll" aria-live="polite"></div><footer class="cp-pagination"><span data-range></span><div><button data-prev class="cp-button cp-secondary">ก่อนหน้า</button><button data-next class="cp-button cp-secondary">ถัดไป</button></div></footer></section>`);
    let list = "",
      pageNo = 1,
      serial = 0,
      timer;
    function summary(r) {
      const enabled =
        r.enabled == null ? "—" : r.enabled ? "ใช้งาน" : "ปิดใช้งาน";
      return `<tr><td>${esc(r.name)}<small>${esc(r.currency)}</small></td><td>${
        r.selling ? "ซื้อ / ขาย" : "ซื้อ"
      }</td><td>${esc(r.price_count)}</td><td>${esc(
        r.parties.join(" · ") || "ไม่พบลูกค้าหรือผู้จำหน่ายที่ใช้รายการนี้"
      )}</td><td><span class="cp-badge cp-${
        r.enabled ? "green" : "gray"
      }">${enabled}</span></td><td><button class="cp-text-button" data-manage="${esc(
        r.name
      )}">จัดการราคา</button></td></tr>`;
    }
    function detail(r) {
      const url = esc(frappe.utils.get_form_link("Item Price", r.name));
      return `<tr><td><a href="${url}">${esc(r.item_code)}</a><small>${esc(
        r.item_name
      )}</small></td><td>${esc(r.supplier || "—")}</td><td>${esc(
        r.uom
      )}</td><td>${
        r.price_list_rate == null
          ? "—"
          : esc(format_currency(r.price_list_rate, r.currency))
      }</td><td>${esc(
        r.valid_from ? frappe.datetime.str_to_user(r.valid_from) : "—"
      )}</td><td>${esc(
        r.valid_upto ? frappe.datetime.str_to_user(r.valid_upto) : "—"
      )}</td><td><a class="cp-text-button" href="${url}">เปิดรายการ</a></td></tr>`;
    }
    async function load() {
      clearTimeout(timer);
      const id = ++serial;
      const headers = list
        ? [
            "สินค้า",
            "ผู้จำหน่าย",
            "หน่วย",
            "ราคาซื้อ",
            "ตั้งแต่วันที่",
            "ถึงวันที่",
            "จัดการ",
          ]
        : ["รายการราคา", "ใช้สำหรับ", "จำนวนราคา", "ใช้กับ", "สถานะ", "จัดการ"];
      const prompt = list
        ? "ค้นหาสินค้าหรือผู้จำหน่าย"
        : "ค้นหารายการราคา ลูกค้า หรือผู้จำหน่าย";
      find("h3").text(list || "รายการราคา");
      find("input").attr({ placeholder: prompt, "aria-label": prompt });
      find("[data-back]").prop("hidden", !list);
      find("[data-add]").prop(
        "hidden",
        !list || !frappe.boot.user.can_create.includes("Item Price")
      );
      find("[data-prev],[data-next]").prop("disabled", true);
      find("[data-total],[data-range]").empty();
      find("[data-results]").text("กำลังโหลดรายการราคา…");
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.buying_prices.get_prices",
          args: { price_list: list, search: find("input").val(), page: pageNo },
        });
        if (id !== serial) return;
        pageNo = d.page;
        find("[data-results]").html(
          `<table><thead><tr>${headers
            .map((h) => `<th scope="col">${h}</th>`)
            .join("")}</tr></thead><tbody>${
            d.rows.map(list ? detail : summary).join("") ||
            `<tr><td colspan="${headers.length}" class="cp-panel-empty">ไม่พบรายการราคา</td></tr>`
          }</tbody></table>`
        );
        find("[data-total]").text(d.total + " รายการ");
        find("[data-range]").text(
          `แสดง ${d.total ? (pageNo - 1) * 20 + 1 : 0}–${Math.min(
            pageNo * 20,
            d.total
          )} จาก ${d.total} รายการ`
        );
        find("[data-prev]").prop("disabled", pageNo === 1);
        find("[data-next]").prop("disabled", pageNo === d.pages);
      } catch {
        if (id === serial)
          find("[data-results]").html(
            '<button class="cp-button cp-secondary" data-retry>โหลดรายการราคาไม่สำเร็จ · ลองอีกครั้ง</button>'
          );
      }
    }
    root.on("click", "[data-manage],[data-back]", function () {
      list = this.dataset.manage || "";
      pageNo = 1;
      find("input").val("");
      load();
    });
    root.on("click", "[data-prev],[data-next]", function () {
      pageNo += this.hasAttribute("data-next") ? 1 : -1;
      load();
    });
    root.on("input", "input", () => {
      serial++;
      pageNo = 1;
      clearTimeout(timer);
      timer = setTimeout(load, 220);
    });
    root
      .on("click", "[data-retry]", load)
      .on("click", "[data-add]", () =>
        frappe.new_doc("Item Price", { price_list: list })
      );
    wrapper.refresh_buying_prices = load;
  };
  page.on_page_show = (w) => w.refresh_buying_prices?.();
})();
