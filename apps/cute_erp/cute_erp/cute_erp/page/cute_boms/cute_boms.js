(() => {
  const page = frappe.pages["cute-boms"];
  const dt = "BOM";
  const labels = { Draft: "แบบร่าง", Submitted: "ยื่นแล้ว", Archived: "เก็บถาวร", Cancelled: "ยกเลิก" };
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent: wrapper, title: "สูตรการผลิต", single_column: true});
    const root = $('<main class="cute-procurement cp-boms"></main>').appendTo(desk.main);
    const find = selector => root.find(selector);
    const headings = ["เลขที่","สินค้า","จำนวน","สถานะ"];
    root.html(`<header class="cp-intro"><div><h2>สูตรการผลิต</h2><p>จัดการสูตรวัตถุดิบ ต้นทุน และ BOM ที่พร้อมใช้งาน</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-new>สร้าง BOM ใหม่</button></div></header>
      <nav class="cp-tabs" aria-label="งานผลิต"><a class="cp-text-button" href="/desk/cute-erp/cute-manufacturing">ภาพรวมการผลิต</a><button aria-selected="true" aria-current="page">สูตรการผลิต</button></nav>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><label class="cp-select-field">สถานะ<select class="cp-view" data-status><option value="">ทั้งหมด</option>${Object.entries(labels).map(([key,t]) => `<option value="${key}">${t}</option>`).join("")}</select></label><div data-item></div><button type="button" class="cp-text-button" data-clear>ล้างตัวกรอง</button></div></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการสูตรการผลิต</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหาเลขที่สูตรการผลิตหรือสินค้า" placeholder="ค้นหาสูตรการผลิตหรือสินค้า..."></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${headings.map(t => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
    let offset = 0, version = 0, timer;
    function control(key, type, label, options) {
      return frappe.ui.form.make_control({parent:find(`[data-${key}]`),render_input:true,
        df:{fieldname:key,fieldtype:type,label,options,onchange:reset}});
    }
    const company = control("company","Link","บริษัท","Company");
    const item = control("item","Link","สินค้า","Item");
    const esc = v => frappe.utils.escape_html(String(v ?? "—"));
    const message = t => find("tbody").html(`<tr><td colspan="${headings.length}" class="cp-panel-empty">${t}</td></tr>`);
    const qty = n => n == null ? "—" : Number(n).toLocaleString("th-TH",{maximumFractionDigits:6});
    function row(r) {
      const state = r.docstatus === 0 ? "Draft" : r.docstatus === 2 ? "Cancelled" : r.is_active ? "Submitted" : "Archived";
      return `<tr><td><a href="/desk/bom/${encodeURIComponent(r.name)}">${esc(r.name)}</a></td>
        <td>${esc(r.item_name || r.item)}${r.item_name && r.item_name !== r.item ? `<br>${esc(r.item)}` : ""}</td>
        <td>${qty(r.quantity)} ${esc(r.uom)}</td><td>${labels[state]}</td></tr>`;
    }
    async function load() {
      const id = ++version, selected = company.get_value();
      find("[data-prev],[data-next]").prop("disabled",true);
      find("[data-range]").empty();
      if (!selected) return message("เลือกบริษัทเพื่อดูสูตรการผลิต");
      const filters = [["company","=",selected]], status = find("[data-status]").val();
      if (status) {
        filters.push(["docstatus","=",status === "Draft" ? 0 : status === "Cancelled" ? 2 : 1]);
        if (["Submitted","Archived"].includes(status)) filters.push(["is_active","=",status === "Submitted" ? 1 : 0]);
      }
      if (item.get_value()) filters.push(["item","=",item.get_value()]);
      const term = find("input[type=search]").val().trim();
      message("กำลังโหลดสูตรการผลิต…");
      try {
        const {message:rows} = await frappe.call({method:"frappe.client.get_list",args:{
          doctype:dt, fields:["name","item","item_name","quantity","uom","is_active","docstatus"],
          filters, or_filters:term ? ["name","item","item_name"].map(field => [field,"like",`%${term}%`]) : [],
          order_by:"modified desc, name desc",limit_start:offset,limit_page_length:21
        }});
        if (id !== version) return;
        if (!rows.length && offset) return reset();
        const visible = rows.slice(0,20);
        if (visible.length) find("tbody").html(visible.map(row).join(""));
        else message("ไม่มีสูตรการผลิตที่ตรงกับตัวกรอง");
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
    find("[data-clear]").on("click",() => {
      find("[data-status], input[type=search]").val("");
      if (item.get_value()) item.set_value("");
      else reset();
    });
    find("[data-prev]").on("click",() => { offset -= 20; load(); });
    find("[data-next]").on("click",() => { offset += 20; load(); });
    wrapper.refresh_boms = load;
    const initial = frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial);
    else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_boms?.();
})();
