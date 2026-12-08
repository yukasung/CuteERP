(() => {
  const page = frappe.pages["cute-work-orders"];
  const dt = "Work Order";
  const labels = {
    Draft: "แบบร่าง", Submitted: "ยื่นแล้ว", "Not Started": "ยังไม่เริ่ม",
    "In Process": "กำลังผลิต", "Stock Reserved": "จองสต็อกแล้ว",
    "Stock Partially Reserved": "จองสต็อกบางส่วน", Completed: "เสร็จสิ้น",
    Stopped: "หยุดผลิต", Closed: "ปิดแล้ว", Cancelled: "ยกเลิก"
  };
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent: wrapper, title: "คำสั่งผลิต", single_column: true});
    const root = $('<main class="cute-procurement cp-work-orders"></main>').appendTo(desk.main);
    const find = selector => root.find(selector);
    const headings = ["เลขที่คำสั่งผลิต","สินค้า","สูตรการผลิต","จำนวนตามแผน","ผลิตแล้ว","ความคืบหน้า","วันส่งมอบ","สถานะ"];
    root.html(`<header class="cp-intro"><div><h2>คำสั่งผลิต</h2><p>ติดตามคำสั่งผลิต ความคืบหน้า จำนวนตามแผน และวันส่งมอบ</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-new>สร้างคำสั่งผลิต</button></div></header>
      <nav class="cp-tabs" aria-label="งานผลิต"><a class="cp-text-button" href="/desk/cute-erp/cute-manufacturing">ภาพรวมการผลิต</a><button aria-selected="true" aria-current="page">คำสั่งผลิต</button></nav>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><label class="cp-select-field">สถานะ<select class="cp-view" data-status><option value="">ทั้งหมด</option>${Object.entries(labels).map(([key,t]) => `<option value="${key}">${t}</option>`).join("")}</select></label><div data-from></div><div data-to></div></div></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการคำสั่งผลิต</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหาเลขที่คำสั่งผลิตหรือสินค้า" placeholder="ค้นหาคำสั่งผลิตหรือสินค้า..."></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${headings.map(t => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
    let offset = 0, version = 0, timer;
    function control(key, type, label, options) {
      return frappe.ui.form.make_control({parent:find(`[data-${key}]`),render_input:true,
        df:{fieldname:key,fieldtype:type,label,options,onchange:reset}});
    }
    const company = control("company","Link","บริษัท","Company");
    const from = control("from","Date","วันส่งมอบ ตั้งแต่");
    const to = control("to","Date","วันส่งมอบ ถึง");
    const esc = v => frappe.utils.escape_html(String(v ?? "—"));
    const message = t => find("tbody").html(`<tr><td colspan="${headings.length}" class="cp-panel-empty">${t}</td></tr>`);
    const qty = n => n == null ? "—" : Number(n).toLocaleString("th-TH",{maximumFractionDigits:6});
    function row(r) {
      const percent = r.qty > 0 && r.produced_qty != null ? 100 * r.produced_qty / r.qty : null;
      const state = r.docstatus === 0 ? "Draft" : r.docstatus === 2 ? "Cancelled" : r.status;
      return `<tr><td><a href="/desk/work-order/${encodeURIComponent(r.name)}">${esc(r.name)}</a></td>
        <td>${esc(r.production_item)}${r.item_name && r.item_name !== r.production_item ? `<br>${esc(r.item_name)}` : ""}</td>
        <td>${esc(r.bom_no)}</td><td>${qty(r.qty)}</td><td>${qty(r.produced_qty)}</td>
        <td>${percent == null ? "—" : `<progress aria-label="ความคืบหน้า" max="100" value="${Math.min(100,percent)}"></progress> ${Math.round(percent)}%`}</td>
        <td>${esc(r.expected_delivery_date && frappe.datetime.str_to_user(r.expected_delivery_date))}</td><td>${esc(labels[state] || state)}</td></tr>`;
    }
    async function load() {
      const id = ++version, selected = company.get_value(), a = from.get_value(), b = to.get_value();
      find("[data-prev],[data-next]").prop("disabled",true);
      find("[data-range]").empty();
      if (!selected) return message("เลือกบริษัทเพื่อดูคำสั่งผลิต");
      if (a && b && a > b) return message("วันสิ้นสุดต้องตรงกับหรืออยู่หลังวันเริ่มต้น");
      const filters = [["company","=",selected]], status = find("[data-status]").val();
      if (status) {
        filters.push(["docstatus","=",status === "Draft" ? 0 : status === "Cancelled" ? 2 : 1]);
        if (!["Draft","Cancelled"].includes(status)) filters.push(["status","=",status]);
      }
      if (a) filters.push(["expected_delivery_date",">=",a]);
      if (b) filters.push(["expected_delivery_date","<=",b]);
      const term = find("input[type=search]").val().trim();
      message("กำลังโหลดคำสั่งผลิต…");
      try {
        const {message:rows} = await frappe.call({method:"frappe.client.get_list",args:{
          doctype:dt, fields:["name","production_item","item_name","qty","produced_qty","bom_no","expected_delivery_date","status","docstatus"],
          filters, or_filters:term ? ["name","production_item","item_name"].map(field => [field,"like",`%${term}%`]) : [],
          order_by:"modified desc, name desc",limit_start:offset,limit_page_length:21
        }});
        if (id !== version) return;
        if (!rows.length && offset) return reset();
        const visible = rows.slice(0,20);
        if (visible.length) find("tbody").html(visible.map(row).join(""));
        else message("ไม่มีคำสั่งผลิตที่ตรงกับตัวกรอง");
        find("[data-range]").text(visible.length ? `แสดง ${offset+1}–${offset+visible.length} รายการ` : "0 รายการ");
        find("[data-prev]").prop("disabled",!offset);
        find("[data-next]").prop("disabled",rows.length <= 20);
      } catch {
        if (id === version) message("โหลดรายการไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
    function reset() { offset = 0; return load(); }
    find("[data-new]").prop("hidden",!frappe.model.can_create(dt)).on("click",() => frappe.new_doc(dt,{company:company.get_value()}));
    find("[data-refresh]").on("click",load);
    find("[data-status]").on("change",reset);
    find("input[type=search]").on("input",() => { ++version; clearTimeout(timer); timer = setTimeout(reset,220); });
    find("[data-prev]").on("click",() => { offset -= 20; load(); });
    find("[data-next]").on("click",() => { offset += 20; load(); });
    wrapper.refresh_orders = load;
    const initial = frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial);
    else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_orders?.();
})();
