(() => {
  const page = frappe.pages["cute-delivery-planning"];
  const esc = (v) => frappe.utils.escape_html(String(v ?? "—"));
  const link = (dt, name) =>
    `<a href="${esc(frappe.utils.get_form_link(dt, name))}">${esc(name)}</a>`;
  const button = (k, t) =>
    `<button class="cp-button cp-secondary" data-${k}>${t}</button>`;
  const labels = {
    orders: "ใบสั่งขาย",
    notes: "ใบส่งของ",
    trips: "รอบส่งของวันนี้",
  };
  page.on_page_load = (wrapper) => {
    const desk = frappe.ui.make_app_page({
      parent: wrapper,
      title: "จัดรถส่งของ",
      single_column: true,
    });
    const root = $('<div class="cute-procurement cp-plan"></div>').appendTo(
        desk.main
      ),
      find = (s) => root.find(s);
    const allowed = frappe.boot.user.can_create.includes("Delivery Trip");
    root.html(`<header class="cp-intro"><div><small>สินค้าและคลังสินค้า</small><h2>จัดรถส่งของ</h2></div><div class="cp-actions"><a class="cp-text-button" href="/desk/cute-erp/cute-wms">WMS</a><a class="cp-button cp-secondary" href="/desk/vehicle">จัดการรถ</a></div></header>
  <section class="cp-filter-card"><h3>วันส่ง</h3><p>ใบสั่งขายที่ครบกำหนดส่งและยังส่งไม่ครบ กับใบส่งของที่ลงวันที่นี้</p><div class="cp-filters"><div data-company></div><label>วันส่ง<input type="date" data-day></label><label><input type="checkbox" data-overdue> รวมใบสั่งขายที่เลยกำหนดส่ง</label>${button(
    "refresh",
    "รีเฟรช"
  )}</div></section>
  <div class="plan-stats">${Object.entries(labels)
    .map(
      ([k, t]) =>
        `<article class="cp-panel">${t}<strong data-stat="${k}">—</strong></article>`
    )
    .join("")}</div>
  <section class="cp-list-card"><div class="cp-list-heading"><h3>ออเดอร์ที่ต้องส่ง</h3></div><div data-orders></div><div data-notes></div></section>
  <section class="cp-filter-card"><h3>รอบส่ง</h3><p>เลือกใบส่งของและเรียงจุดส่งก่อนเปิดร่างรอบส่ง</p><div class="cp-filters"><div data-vehicle></div></div><div data-stops></div><button data-create class="cp-button cp-primary" disabled>สร้างรอบส่ง</button></section>
  <section class="cp-list-card"><div class="cp-list-heading"><h3>รอบส่งของวันนี้</h3></div><div data-trips></div></section>`);
    let seq = 0,
      stops = [],
      pages = { orders: 1, notes: 1, trips: 1 };
    const control = (key, label, options, onchange) =>
      frappe.ui.form.make_control({
        parent: find("[data-" + key + "]"),
        render_input: true,
        df: { fieldtype: "Link", fieldname: key, label, options, onchange },
      });
    const company = control("company", "บริษัท", "Company", reset),
      vehicle = control("vehicle", "รถ", "Vehicle");
    company.set_input(frappe.defaults.get_user_default("Company") || "");
    find("[data-day]").val(frappe.datetime.get_today());
    function reset() {
      stops = [];
      pages = { orders: 1, notes: 1, trips: 1 };
      load();
    }
    function selection() {
      find("[data-stops]").html(
        stops
          .map(
            (s, i) =>
              `<div class="plan-stop"><strong>${i + 1}. ${esc(
                s.customer
              )}</strong>${link(
                "Delivery Note",
                s.name
              )}<button data-up="${i}" aria-label="เลื่อนขึ้น" ${
                i === 0 ? "disabled" : ""
              }>↑</button><button data-down="${i}" aria-label="เลื่อนลง" ${
                i === stops.length - 1 ? "disabled" : ""
              }>↓</button><button data-remove="${i}">นำออก</button></div>`
          )
          .join("") || "<p>ยังไม่ได้เลือกใบส่งของ</p>"
      );
      find("[data-create]").prop("disabled", !allowed || !stops.length);
      find("[data-pick]").each(function () {
        this.checked = stops.some((s) => s.name === this.dataset.pick);
      });
    }
    function render(key, data) {
      if (!data) {
        find("[data-" + key + "]").text("ไม่มีสิทธิ์ดู" + labels[key]);
        return;
      }
      pages[key] = data.page;
      find('[data-stat="' + key + '"]').text(data.total);
      const cols =
        key === "orders"
          ? ["ใบสั่งขาย", "ลูกค้า", "กำหนดส่ง", "ส่งแล้ว (%)"]
          : key === "notes"
          ? ["เลือก", "ใบส่งของ", "ลูกค้า", "รอบส่ง"]
          : ["รอบส่ง", "รถ / คนขับ", "เวลาออก", "สถานะ"];
      const rows = data.rows
        .map((r) => {
          let cells;
          if (key === "orders")
            cells = [
              link("Sales Order", r.name),
              esc(r.customer_name),
              esc(frappe.datetime.str_to_user(r.delivery_date)),
              esc(r.per_delivered),
            ];
          else if (key === "notes")
            cells = [
              `<input type="checkbox" data-pick="${esc(
                r.name
              )}" data-customer="${esc(
                r.customer_name
              )}" aria-label="เลือก ${esc(r.name)}" ${
                !allowed || !("delivery_trip" in r) || r.delivery_trip
                  ? "disabled"
                  : ""
              }>`,
              link("Delivery Note", r.name),
              esc(r.customer_name),
              r.delivery_trip ? link("Delivery Trip", r.delivery_trip) : "—",
            ];
          else
            cells = [
              link("Delivery Trip", r.name),
              esc(
                [r.vehicle, r.driver_name].filter(Boolean).join(" / ") || "—"
              ),
              esc(frappe.datetime.str_to_user(r.departure_time)),
              esc(__(r.status || "—")),
            ];
          return (
            "<tr>" + cells.map((v) => "<td>" + v + "</td>").join("") + "</tr>"
          );
        })
        .join("");
      find("[data-" + key + "]").html(
        `<div class="cp-table-scroll"><table><thead><tr>${cols
          .map((t) => "<th>" + t + "</th>")
          .join("")}</tr></thead><tbody>${
          rows ||
          `<tr><td colspan="4" class="cp-panel-empty">ไม่มี${labels[key]}ตามเงื่อนไขที่เลือก</td></tr>`
        }</tbody></table></div>${
          data.pages > 1
            ? `<footer class="cp-pagination"><button data-list="${key}" data-page="${
                data.page - 1
              }" ${data.page === 1 ? "disabled" : ""}>ก่อนหน้า</button>${
                data.page
              } / ${data.pages}<button data-list="${key}" data-page="${
                data.page + 1
              }" ${
                data.page === data.pages ? "disabled" : ""
              }>ถัดไป</button></footer>`
            : ""
        }`
      );
    }
    async function load() {
      const id = ++seq,
        c = company.get_value(),
        day = find("[data-day]").val();
      find("[data-stat]").text("—");
      find("[data-orders],[data-notes],[data-trips]").text(
        c && day ? "กำลังโหลด…" : "เลือกบริษัทและวันส่ง"
      );
      selection();
      if (!c || !day) return;
      try {
        const { message: d } = await frappe.call({
          method: "cute_erp.api.delivery_planning.get_plan",
          args: {
            company: c,
            day,
            overdue: Number(find("[data-overdue]").is(":checked")),
            orders_page: pages.orders,
            notes_page: pages.notes,
            trips_page: pages.trips,
          },
        });
        if (id !== seq) return;
        for (const key of Object.keys(labels)) render(key, d[key]);
        selection();
      } catch {
        if (id === seq)
          find("[data-orders],[data-notes],[data-trips]").text(
            "โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรช"
          );
      }
    }
    root
      .on("change", "[data-day]", reset)
      .on("change", "[data-overdue]", () => {
        pages.orders = 1;
        load();
      })
      .on("click", "[data-refresh]", load);
    root.on("change", "[data-pick]", function () {
      if (this.checked)
        stops.push({
          name: this.dataset.pick,
          customer: this.dataset.customer,
        });
      else stops = stops.filter((s) => s.name !== this.dataset.pick);
      selection();
    });
    root.on("click", "[data-up],[data-down],[data-remove]", function () {
      const d = this.dataset;
      if ("remove" in d) stops.splice(Number(d.remove), 1);
      else {
        const i = Number(d.up ?? d.down),
          j = i + ("up" in d ? -1 : 1);
        [stops[i], stops[j]] = [stops[j], stops[i]];
      }
      selection();
    });
    root.on("click", "[data-list]", function () {
      pages[this.dataset.list] = Number(this.dataset.page);
      load();
    });
    root.on("click", "[data-create]", async () => {
      const { message: doc } = await frappe.call({
        method: "cute_erp.api.delivery_planning.prepare_trip",
        args: {
          company: company.get_value(),
          day: find("[data-day]").val(),
          notes: stops.map((s) => s.name),
          vehicle: vehicle.get_value(),
        },
        freeze: true,
      });
      const [draft] = frappe.model.sync(doc);
      frappe.set_route("Form", draft.doctype, draft.name);
    });
    wrapper.refresh_plan = load;
  };
  page.on_page_show = (w) => w.refresh_plan?.();
})();
