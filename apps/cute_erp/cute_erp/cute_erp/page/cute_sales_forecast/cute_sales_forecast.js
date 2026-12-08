(() => {
  const page = frappe.pages["cute-sales-forecast"];
  const dt = "Sales Forecast";
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent: wrapper, title: "พยากรณ์ยอดขาย", single_column: true});
    const root = $('<main class="cute-procurement cp-forecast"></main>').appendTo(desk.main);
    const find = selector => root.find(selector);
    const esc = value => frappe.utils.escape_html(String(value ?? "—"));
    root.html(`<header class="cp-intro"><div><h2>พยากรณ์ยอดขายเพื่อวางแผนผลิต</h2><p>คาดการณ์ความต้องการสินค้ารายสัปดาห์หรือรายเดือน เพื่อวางแผนกำลังผลิตก่อนรับใบสั่งขาย</p></div><div class="cp-actions"><button data-refresh class="cp-button cp-secondary">รีเฟรช</button><button data-new class="cp-button cp-primary">สร้างแผนพยากรณ์</button></div></header>
      <nav class="cp-tabs" aria-label="งานผลิต"><a class="cp-text-button" href="/desk/cute-erp/cute-manufacturing">ภาพรวมการผลิต</a><a class="cp-text-button" href="/desk/cute-erp/production-plan">แผนการผลิต</a><button aria-selected="true" aria-current="page">พยากรณ์ยอดขาย</button></nav>
      <section class="cp-filter-card"><div class="cp-filters manufacturing-company"><div class="forecast-company"></div></div></section>
      <section class="cp-panel">แผนพยากรณ์ทั้งหมด<strong class="forecast-total">—</strong></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>แผนพยากรณ์ยอดขาย</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหาเลขที่แผนพยากรณ์" placeholder="ค้นหาแผนพยากรณ์..."></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${["เลขที่","บริษัท","ความถี่","เริ่มพยากรณ์","จำนวนรอบ","สถานะ"].map(t => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button data-prev class="cp-button cp-secondary">ก่อนหน้า</button><button data-next class="cp-button cp-secondary">ถัดไป</button></div></footer></section>
      <section class="cp-panel"><div class="cp-list-heading"><div><h3>พยากรณ์จากประวัติการขาย</h3><p>ใช้ตัวเลขจากประวัติการขายประกอบการสร้างแผนพยากรณ์</p></div><a class="cp-text-button" href="/desk/query-report/Exponential%20Smoothing%20Forecasting">เปิดรายงานพยากรณ์</a></div></section>`);
    let start = 0, revision = 0, timer;
    const company = frappe.ui.form.make_control({parent:find(".forecast-company"),render_input:true,
      df:{fieldtype:"Link",options:"Company",fieldname:"company",label:"บริษัท",onchange:reset}});
    const message = text => find("tbody").html(`<tr><td class="cp-panel-empty" colspan="6">${text}</td></tr>`);
    const frequencies = {Weekly:"รายสัปดาห์",Monthly:"รายเดือน"};
    const statuses = {Planned:"วางแผนแล้ว","MPS Generated":"สร้างแผนผลิตหลักแล้ว",Cancelled:"ยกเลิก"};
    async function load() {
      const id = ++revision, selected = company.get_value();
      find("[data-prev], [data-next]").prop("disabled",true);
      find(".forecast-total").text("—");
      find("[data-range]").empty();
      if (!selected) { message("เลือกบริษัทเพื่อดูแผนพยากรณ์"); return; }
      message("กำลังโหลดแผนพยากรณ์…");
      try {
        const {message:data} = await frappe.call({method:"cute_erp.api.manufacturing.sales_forecasts",
          args:{company:selected,search:find("input[type=search]").val(),start}});
        if (id !== revision) return;
        if (!data.rows.length && start) { reset(); return; }
        find(".forecast-total").text(data.total.toLocaleString("th-TH"));
        if (!data.rows.length) message("ไม่พบแผนพยากรณ์ตามเงื่อนไขที่เลือก");
        else find("tbody").html(data.rows.map(r => `<tr><td><a href="/desk/sales-forecast/${encodeURIComponent(r.name)}">${esc(r.name)}</a></td>
          <td>${esc(r.company)}</td><td>${esc(frequencies[r.frequency] || r.frequency)}</td>
          <td>${esc(r.from_date && frappe.datetime.str_to_user(r.from_date))}</td><td>${esc(r.demand_number)}</td>
          <td>${esc(r.docstatus === 0 ? "แบบร่าง" : statuses[r.status] || r.status)}</td></tr>`).join(""));
        find("[data-range]").text(data.rows.length ? `แสดง ${start+1}–${start+data.rows.length} รายการ` : "0 รายการ");
        find("[data-prev]").prop("disabled",start === 0);
        find("[data-next]").prop("disabled",!data.more);
      } catch {
        if (id === revision) message("โหลดแผนพยากรณ์ไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
    function reset() { start = 0; return load(); }
    function openForecastDialog() {
      const selectedCompany = company.get_value();
      if (!selectedCompany) return frappe.msgprint("เลือกบริษัทก่อนสร้างแผนพยากรณ์");
      const dialog = new frappe.ui.Dialog({
        title: "สร้างแผนพยากรณ์ยอดขาย",
        size: "large",
        fields: [
          {fieldtype:"Link", fieldname:"parent_warehouse", options:"Warehouse", label:"คลังสินค้าเป้าหมาย", reqd:1,
            get_query:() => ({filters:{company:selectedCompany,is_group:1,disabled:0}})},
          {fieldtype:"Select", fieldname:"frequency", label:"ความถี่", reqd:1, default:"Monthly",
            options:[{value:"Monthly",label:"รายเดือน"},{value:"Weekly",label:"รายสัปดาห์"}]},
          {fieldtype:"Column Break"},
          {fieldtype:"Date", fieldname:"from_date", label:"เริ่มพยากรณ์จากวันที่", reqd:1, default:frappe.datetime.get_today()},
          {fieldtype:"Int", fieldname:"demand_number", label:"จำนวนรอบที่พยากรณ์", reqd:1, default:6},
          {fieldtype:"Section Break"},
          {fieldtype:"Table", fieldname:"lines", label:"สินค้าและปริมาณคาดการณ์ต่อรอบ", in_place_edit:true,
            data:[{}], fields:[
              {fieldtype:"Link", fieldname:"item_code", options:"Item", label:"สินค้า", reqd:1, in_list_view:1,
                get_query:() => ({filters:{is_stock_item:1,disabled:0}})},
              {fieldtype:"Float", fieldname:"quantity", label:"จำนวนต่อรอบ", reqd:1, in_list_view:1}
            ]}
        ],
        primary_action_label:"บันทึกแบบร่าง",
        async primary_action(values) {
          const lines = values.lines || [];
          if (!Number.isInteger(values.demand_number) || values.demand_number < 1 ||
              !lines.length || lines.some(line => !line.item_code || !(line.quantity > 0))) {
            return frappe.msgprint("ระบุจำนวนรอบ สินค้า และจำนวนต่อรอบให้มากกว่าศูนย์");
          }
          const codes = lines.map(line => line.item_code);
          if (new Set(codes).size !== codes.length) return frappe.msgprint("กรุณารวมจำนวนของสินค้าที่ซ้ำกัน");
          dialog.disable_primary_action();
          try {
            const {message:items} = await frappe.call({method:"frappe.client.get_list", args:{
              doctype:"Item", filters:{name:["in",codes],is_stock_item:1,disabled:0},
              fields:["name","item_name","stock_uom"], limit_page_length:codes.length
            }});
            if (items.length !== codes.length) return frappe.msgprint("ตรวจสอบสิทธิ์และสถานะของสินค้าที่เลือก");
            const details = new Map(items.map(item => [item.name,item]));
            const selected = codes.map(code => ({item_code:code,item_name:details.get(code).item_name,uom:details.get(code).stock_uom}));
            const demand = selected.flatMap((item,index) => Array.from({length:values.demand_number}, (_,period) => {
              const date = values.frequency === "Monthly" ? frappe.datetime.add_months(values.from_date,period)
                : frappe.datetime.add_days(values.from_date,period * 7);
              return {...item, delivery_date:date.slice(0,10), demand_qty:lines[index].quantity};
            }));
            await frappe.call({method:"frappe.client.insert", args:{doc:{
              doctype:dt, company:selectedCompany, parent_warehouse:values.parent_warehouse,
              frequency:values.frequency, from_date:values.from_date, demand_number:values.demand_number,
              selected_items:selected, items:demand
            }}});
            dialog.hide();
            find("input[type=search]").val("");
            await reset();
            frappe.show_alert({message:"บันทึกแผนพยากรณ์แบบร่างแล้ว",indicator:"green"});
          } finally {
            dialog.enable_primary_action();
          }
        }
      });
      dialog.$wrapper.addClass("cp-forecast-dialog");
      dialog.show();
    }
    find("[data-new]").prop("hidden",!frappe.model.can_create(dt)).on("click",openForecastDialog);
    find("[data-refresh]").on("click",load);
    find("[data-prev]").on("click",() => {start -= 20; load();});
    find("[data-next]").on("click",() => {start += 20; load();});
    find("input[type=search]").on("input",() => {clearTimeout(timer); ++revision; timer = setTimeout(reset,220);});
    wrapper.refresh_forecasts = load;
    const initial = frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial);
    else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_forecasts?.();
})();
