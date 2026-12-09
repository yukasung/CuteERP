(() => {
  const page = frappe.pages["cute-projects"];
  const labels = {Open:"เปิดอยู่", Completed:"เสร็จสิ้น", Cancelled:"ยกเลิก"};
  const fields = [
    ["total","โครงการทั้งหมด"], ["estimated_costing","ต้นทุนประมาณการ"],
    ["total_billed_amount","ยอดวางบิลแล้ว"], ["total_costing_amount","ต้นทุนจากบันทึกเวลา"],
    ["gross_margin","กำไรขั้นต้น"]
  ];
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper, title:"โครงการและต้นทุน", single_column:true});
    const root = $('<main class="cute-procurement cp-projects"></main>').appendTo(desk.main);
    const find = selector => root.find(selector);
    const esc = value => frappe.utils.escape_html(String(value ?? "—"));
    root.html(`<header class="cp-intro"><div><h2>โครงการและต้นทุน</h2><p>ติดตามความคืบหน้า ต้นทุน และยอดวางบิลของโครงการ</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-source>สร้างจากใบสั่งขาย</button><button class="cp-button cp-primary" data-new>เพิ่มโครงการ</button></div></header>
      <nav class="cp-tabs" aria-label="งานโครงการ"><button data-tab="project" aria-selected="true" aria-current="page">โครงการ</button>
      ${[["Task","งานย่อย"],["Timesheet","บันทึกเวลา"]].filter(([dt]) => frappe.model.can_read(dt)).map(([dt,title]) =>
        `<button data-tab="${dt}" aria-selected="false">${title}</button>`).join("")}
      <button data-tab="reports" aria-selected="false">รายงานโครงการ</button></nav>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><label class="cp-select-field">สถานะโครงการ<select class="cp-view" data-status><option value="">ทั้งหมด</option>
      ${Object.entries(labels).map(([key,label]) => `<option value="${key}">${label}</option>`).join("")}</select></label></div></section>
      <section aria-label="ภาพรวมการเงินโครงการ" class="project-totals">${fields.map(([key,title]) =>
        `<article class="cp-panel">${title}<strong data-metric="${key}">—</strong></article>`).join("")}</section>
      <section class="cp-panel project-finance" data-detail aria-live="polite" hidden></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการโครงการ</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" placeholder="ค้นหารหัสหรือชื่อโครงการ..." aria-label="ค้นหารหัสหรือชื่อโครงการ"></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${["รหัสโครงการ","ชื่อโครงการ","ความคืบหน้า","กำหนดเสร็จ","สถานะโครงการ","กำไร/ขาดทุน"].map(t => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section><section class="cp-list-card" data-related hidden></section>`);
    let tab = "project";
    let offset = 0, version = 0, detailVersion = 0, timer;
    function closeDetail() {
      ++detailVersion;
      find("[data-detail]").prop("hidden",true).empty();
    }
    async function showFinance(name) {
      activeProject = name;
      const id = ++detailVersion;
      const panel = find("[data-detail]").prop("hidden",false).text("กำลังโหลดกำไรขาดทุนโครงการ…");
      panel[0].scrollIntoView({block:"nearest"});
      try {
        const {message:d} = await frappe.call({method:"cute_erp.api.projects.finance_detail",args:{company:company.get_value(),project:name}});
        if (id !== detailVersion) return;
        const money = (n,currency=d.currency) => n == null ? "—" : esc(new Intl.NumberFormat("th-TH",{style:"currency",currency}).format(n));
        const costs = [d.total_purchase_cost,d.total_consumed_material_cost,d.total_costing_amount];
        const actual = costs.every(n => n != null) ? costs.reduce((total,n) => total + Number(n),0) : null;
        const metrics = [
          ["มูลค่าสัญญา",money(d.custom_contract_value)],["ยอดขายตามใบสั่งขาย",money(d.total_sales_amount)],
          ["รายได้ที่วางบิลแล้ว",money(d.total_billed_amount)],["ต้นทุนจริง",money(actual)],
          ["กำไร / Margin",money(d.gross_margin)+(d.per_gross_margin == null ? "" : " · "+Number(d.per_gross_margin).toFixed(1)+"%")],
          ["ต้นทุนประมาณการ",money(d.estimated_costing)],["ต้นทุนซื้อ",money(d.total_purchase_cost)],
          ["ต้นทุนวัสดุใช้ไป",money(d.total_consumed_material_cost)],["ต้นทุนจากบันทึกเวลา",money(d.total_costing_amount)],
          ["วิธีวางบิล",esc(d.custom_billing_method)],["สถานะอนุมัติงบ",esc(d.custom_budget_approval_status)],
          ["ยอดสัญญาคงเหลือ",money(d.custom_contract_value != null && d.total_billed_amount != null ? d.custom_contract_value-d.total_billed_amount : null)]
        ];
        panel.html(`<div class="cp-list-heading"><div><h3>ภาพรวมการเงินโครงการ · ${esc(d.project_name || name)}</h3>
          <p>${esc(name)} · ลูกค้า ${esc(d.customer)}</p></div><div class="cp-actions"><a class="cp-button cp-secondary" href="/desk/project/${encodeURIComponent(name)}">เปิดโครงการ</a>
          <button class="cp-button cp-secondary" data-close>ปิด</button></div></div>
          <dl>${metrics.map(([label,value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
          <h4>งวดชำระตามใบสั่งขาย</h4>${d.schedule?.length ? `<div class="cp-table-scroll"><table><thead><tr><th>งวด</th><th>กำหนด</th><th>จำนวนเงิน</th></tr></thead><tbody>${d.schedule.map((r,i) =>
            `<tr><td>${esc(r.payment_term || i+1)}</td><td>${esc(r.due_date && frappe.datetime.str_to_user(r.due_date))}</td><td>${money(r.payment_amount,d.schedule_currency)}</td></tr>`).join("")}</tbody></table></div>` : "<p>ไม่มีงวดชำระที่แสดงได้จากใบสั่งขายของโครงการนี้</p>"}`);
        panel.find("[data-close]").trigger("focus");
      } catch {
        if (id === detailVersion) panel.html('โหลดกำไรขาดทุนโครงการไม่สำเร็จ <button class="cp-button cp-secondary" data-close>ปิด</button>');
      }
    }
    root.on("click","[data-finance]",function () { showFinance(this.dataset.finance); });
    root.on("click","[data-close]",function () {
      const name = find("[data-finance]").filter((_,el) => el.dataset.finance === activeProject);
      closeDetail(); name.trigger("focus");
    });
    let activeProject;
    const company = frappe.ui.form.make_control({parent:find("[data-company]"),render_input:true,
      df:{fieldtype:"Link",fieldname:"company",options:"Company",label:"บริษัท",onchange:reset}});
    const message = text => find(".cp-list-card:not([data-related]) tbody").html(`<tr><td colspan="6" class="cp-panel-empty">${text}</td></tr>`);
    const related = find("[data-related]");
    const relatedTypes = {
      Task:{title:"งานย่อย",create:"เพิ่มงานย่อย",fields:["name","subject","project","exp_end_date","progress","priority","status"],
        headings:["รหัส","หัวข้องาน","โครงการ","กำหนดเสร็จ","ความคืบหน้า","ความสำคัญ","สถานะ"]},
      Timesheet:{title:"บันทึกเวลา",create:"บันทึกเวลาทำงาน",fields:["name","parent_project","employee_name","start_date","total_hours","status"],
        headings:["เลขที่","โครงการ","พนักงาน","วันที่เริ่ม","ชั่วโมงรวม","สถานะ"]}
    };
    function selectTab(next) {
      tab = next;
      const main = next === "project";
      find("[data-tab]").each((_,el) => {
        const current = el.dataset.tab === next;
        $(el).attr("aria-selected",String(current)).attr("aria-current",current ? "page" : null);
      });
      find(".project-totals,.cp-list-card:not([data-related]),.cp-select-field").prop("hidden",!main);
      find("[data-source]").prop("hidden",!main || !frappe.model.can_create("Project") || !frappe.model.can_read("Sales Order"));
      const dt = main ? "Project" : next;
      find("[data-new]").prop("hidden",next === "reports" || !frappe.model.can_create(dt)).text(main ? "เพิ่มโครงการ" : relatedTypes[next]?.create);
      related.prop("hidden",main);
      if (!main && next !== "reports") {
        const config = relatedTypes[next];
        related.html(`<div class="cp-list-heading"><h3>${config.title}ทั้งหมด</h3><label class="cp-search">${frappe.utils.icon("search","sm")}
          <input type="search" maxlength="140" aria-label="ค้นหา${config.title}" placeholder="ค้นหา${config.title}..."></label></div>
          <div class="cp-table-scroll"><table><thead><tr>${config.headings.map(t=>`<th scope="col">${t}</th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
          <footer class="cp-pagination"><span data-related-range></span><div><button class="cp-button cp-secondary" data-back>ก่อนหน้า</button><button class="cp-button cp-secondary" data-forward>ถัดไป</button></div></footer>`);
      }
      reset();
    }
    async function loadRelated(id,selected) {
      if (tab === "reports") {
        const reports = [["Project Summary","สรุปโครงการ"],["Delayed Tasks Summary","งานที่ล่าช้า"],["Timesheet Billing Summary","สรุปการวางบิลจากบันทึกเวลา"]];
        related.html(`<div class="cp-list-heading"><h3>รายงานโครงการ</h3></div><div class="project-reports">${reports.map(([name,label]) =>
          `<a class="cp-button cp-secondary" href="/desk/query-report/${encodeURIComponent(name)}?company=${encodeURIComponent(selected || "")}">${label}</a>`).join("")}</div>`);
        return;
      }
      const dt = tab, config = relatedTypes[dt], body = related.find("tbody");
      const notice = t => body.html(`<tr><td class="cp-panel-empty" colspan="${config.fields.length}">${t}</td></tr>`);
      related.find("button").prop("disabled",true);
      related.find("[data-related-range]").empty();
      if (!selected) return notice("เลือกบริษัทเพื่อดูรายการ");
      notice("กำลังโหลด…");
      const term = related.find("input").val().trim();
      try {
        const {message:rows} = await frappe.call({method:"frappe.client.get_list",args:{
          doctype:dt,fields:config.fields,filters:{company:selected},order_by:"modified desc, name asc",
          or_filters:term ? (dt === "Task" ? ["name","subject","project"] : ["name","parent_project","employee_name"]).map(k=>[k,"like",`%${term}%`]) : [],
          limit_start:offset,limit_page_length:21}});
        if (id !== version) return;
        if (!rows.length && offset) return reset();
        if (!rows.length) notice("ไม่พบรายการตามเงื่อนไขที่เลือก");
        else body.html(rows.slice(0,20).map(r => `<tr>${config.fields.map(k=>{
          let value = r[k];
          if (k === "name") return `<td><a href="/desk/${frappe.router.slug(dt)}/${encodeURIComponent(value)}">${esc(value)}</a></td>`;
          if (value != null && k.endsWith("_date")) value = frappe.datetime.str_to_user(value);
          if (value != null && k === "progress") value += "%";
          if (value && ["status","priority"].includes(k)) value = __(value);
          return `<td>${esc(value)}</td>`;
        }).join("")}</tr>`).join(""));
        related.find("[data-back]").prop("disabled",offset === 0);
        related.find("[data-forward]").prop("disabled",rows.length <= 20);
        related.find("[data-related-range]").text(rows.length ? `แสดง ${offset+1}–${offset+Math.min(rows.length,20)} รายการ` : "0 รายการ");
      } catch { if (id === version) notice("โหลดข้อมูลไม่สำเร็จ กรุณากดรีเฟรช"); }
    }
    root.on("click","[data-tab]",function () { selectTab(this.dataset.tab); });
    related.on("click","[data-back]",() => { offset -= 20; load(); })
      .on("click","[data-forward]",() => { offset += 20; load(); });
    function createFromOrder() {
      const selected = company.get_value();
      if (!selected) return frappe.msgprint("เลือกบริษัทก่อนสร้างโครงการ");
      const dialog = new frappe.ui.Dialog({title:"สร้างโครงการจากใบสั่งขาย", fields:[{
        fieldname:"order",fieldtype:"Link",options:"Sales Order",label:"ใบสั่งขายที่ยื่นแล้ว",reqd:1,
        get_query:()=>({filters:{company:selected,docstatus:1}})
      }], primary_action_label:"เปิดแบบร่างโครงการ", async primary_action({order}) {
        const {message:doc} = await frappe.call({method:"frappe.client.get",args:{doctype:"Sales Order",name:order}});
        dialog.hide();
        frappe.new_doc("Project",{company:selected,customer:doc.customer,sales_order:order});
      }});
      dialog.show();
    }
    find("[data-source]").prop("hidden",!frappe.model.can_create("Project") || !frappe.model.can_read("Sales Order")).on("click",createFromOrder);
    function reset() { offset = 0; return load(); }
    async function load() {
      closeDetail();
      const id = ++version, selected = company.get_value();
      if (tab !== "project") return loadRelated(id,selected);
      find("[data-prev],[data-next]").prop("disabled",true);
      find("[data-range]").empty();
      find("[data-metric]").text("—");
      if (!selected) return message("เลือกบริษัทเพื่อดูโครงการ");
      message("กำลังโหลดโครงการ…");
      try {
        const {message:data} = await frappe.call({method:"cute_erp.api.projects.overview",
          args:{company:selected,start:offset,search:find("input[type=search]").val(),status:find("[data-status]").val()}});
        if (id !== version) return;
        if (offset && !data.rows.length) return reset();
        find('[data-metric="total"]').text(data.total);
        if (data.finance) {
          const money = new Intl.NumberFormat(frappe.boot.lang || "th",{style:"currency",currency:data.currency});
          for (const [key,value] of Object.entries(data.finance)) find(`[data-metric="${key}"]`).text(money.format(value || 0));
        }
        if (!data.rows.length) message("ไม่พบโครงการตามเงื่อนไขที่เลือก");
        else find(".cp-list-card:not([data-related]) tbody").html(data.rows.map(r => `<tr><td><a href="/desk/project/${encodeURIComponent(r.name)}">${esc(r.name)}</a></td>
          <td>${esc(r.project_name)}</td><td>${r.percent_complete == null ? "—" : esc(r.percent_complete)+"%"}</td><td>${esc(r.expected_end_date && frappe.datetime.str_to_user(r.expected_end_date))}</td><td>${esc(labels[r.status] || r.status)}</td><td><button class="cp-button cp-secondary" data-finance="${esc(r.name)}">ดู P&amp;L</button></td></tr>`).join(""));
        find("[data-range]").text(data.rows.length ? `แสดง ${offset+1}–${offset+data.rows.length} รายการ` : "0 รายการ");
        find("[data-prev]").prop("disabled",offset === 0);
        find("[data-next]").prop("disabled",!data.more);
      } catch {
        if (id === version) message("โหลดข้อมูลโครงการไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
    find("[data-new]").prop("hidden",!frappe.model.can_create("Project")).on("click",() => frappe.new_doc(tab === "project" ? "Project" : tab,{company:company.get_value()}));
    find("[data-refresh]").on("click",load);
    find("[data-status]").on("change",reset);
    root.on("input","input[type=search]",() => { ++version; clearTimeout(timer); timer = setTimeout(reset,220); });
    find("[data-prev]").on("click",() => { offset -= 20; load(); });
    find("[data-next]").on("click",() => { offset += 20; load(); });
    wrapper.refresh_projects = load;
    const initial = frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial);
    else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_projects?.();
})();
