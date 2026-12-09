(() => {
  const page = frappe.pages["cute-service"];
  const navigation = [
    ["Issue","เคสแจ้งปัญหา"], ["Warranty Claim","เคลมประกันสินค้า"],
    ["Service Level Agreement","ข้อตกลงระดับบริการ"], ["Maintenance Visit","บำรุงรักษาลูกค้า"]
  ];
  const statuses = {Open:"เปิดอยู่", Replied:"ตอบกลับแล้ว", "On Hold":"พักไว้", Resolved:"แก้ไขแล้ว",
    Closed:"ปิดแล้ว", "Work In Progress":"กำลังดำเนินการ", Cancelled:"ยกเลิก"};
  const esc = value => frappe.utils.escape_html(String(value ?? "—"));
  const num = value => value == null ? "—" : Number(value).toLocaleString("th-TH");
  const panel = (title,body) => `<section class="cp-panel"><h3>${title}</h3>${body}</section>`;
  const empty = text => `<p class="cp-panel-empty">${text}</p>`;
  const row = (label,value) => `<div class="service-row"><span>${label}</span><strong>${value}</strong></div>`;
  function count(rows,accept) {
    return rows == null ? null : rows.reduce((n,r) => n+(accept(r.status) ? r.count : 0),0);
  }
  function breakdown(rows) {
    if (rows == null) return empty("ไม่มีสิทธิ์ดูข้อมูลส่วนนี้");
    const totals = new Map();
    for (const r of rows) totals.set(r.status,(totals.get(r.status) || 0)+r.count);
    return Array.from(totals,([s,n]) => row(esc(statuses[s] || s),num(n))).join("") || empty("ไม่มีรายการในช่วงที่เลือก");
  }
  function trend(data) {
    const months = new Map();
    for (const key of ["issues","claims"]) {
      for (const r of data[key] || []) {
        const date = r.year+"-"+String(r.month).padStart(2,"0");
        if (!months.has(date)) months.set(date,{issues:0,claims:0});
        months.get(date)[key] += r.count;
      }
    }
    if (!months.size) return empty(data.issues && data.claims ? "ยังไม่มีข้อมูลแนวโน้มงานบริการ" : "ข้อมูลแนวโน้มยังไม่พร้อม");
    const max = Math.max(1,...Array.from(months.values(),m => Math.max(m.issues,m.claims)));
    return Array.from(months.keys()).sort().map(date => `<div class="service-month"><strong>${esc(date)}</strong>${[["issues","เคส"],["claims","เคลม"]].map(([key,t]) =>
      data[key] == null ? `<span>${t} —</span>` : `<label>${t} · ${num(months.get(date)[key])}<meter min="0" max="${max}" value="${months.get(date)[key]}"></meter></label>`).join("")}</div>`).join("");
  }
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper,title:"บริการลูกค้าของบริษัท",single_column:true});
    const root = $('<main class="cute-procurement cp-service"></main>').appendTo(desk.main);
    const find = selector => root.find(selector);
    root.html(`<header class="cp-intro"><div><h2>ภาพรวมบริการลูกค้าของบริษัท</h2><p>ติดตามเคสแจ้งปัญหา เคลมประกัน และความพร้อมของ SLA</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></div></header>
      <nav class="cp-tabs" aria-label="งานบริการลูกค้า"><button aria-current="page" aria-selected="true">ภาพรวม</button>
      ${navigation.filter(([dt]) => frappe.model.can_read(dt)).map(([dt,t]) => `<a class="cp-text-button" href="/desk/${frappe.router.slug(dt)}">${t}</a>`).join("")}
      ${frappe.model.can_read("Issue") ? '<a class="cp-text-button" href="/desk/query-report/Issue%20Summary">รายงานบริการ</a>' : ""}</nav>
      <section class="cp-filter-card"><div class="cp-range-heading"><div class="cp-filters manufacturing-company"><div data-company></div></div>
      <div class="cp-date-presets" role="group" aria-label="ช่วงข้อมูล">${[[30,"30 วัน"],[90,"90 วัน"],[180,"6 เดือน"],[365,"12 เดือน"]].map(([n,t]) =>
        `<button data-days="${n}" aria-pressed="${n===90}">${t}</button>`).join("")}</div></div></section>
      <div data-content aria-live="polite"></div>`);
    let days = 90, revision = 0;
    const company = frappe.ui.form.make_control({parent:find("[data-company]"),render_input:true,df:{
      fieldname:"company",fieldtype:"Link",options:"Company",label:"บริษัท",onchange:load
    }});
    for (const [dt,title] of [["Warranty Claim","เพิ่มเคลมประกัน"],["Issue","เพิ่มเคสแจ้งปัญหา"]]) {
      if (frappe.model.can_create(dt)) $("<button>",{class:"cp-button cp-primary",text:title})
        .appendTo(find(".cp-actions")).on("click",() => frappe.new_doc(dt,{company:company.get_value()}));
    }
    async function load() {
      const id = ++revision, selected = company.get_value(), content = find("[data-content]");
      if (!selected) return content.text("เลือกบริษัทเพื่อดูงานบริการ");
      content.text("กำลังโหลดภาพรวมบริการ…");
      try {
        const {message:d} = await frappe.call({method:"cute_erp.api.service.overview",args:{company:selected,days}});
        if (id !== revision) return;
        const done = s => ["Closed","Resolved"].includes(s);
        const metrics = [["เคสที่เปิดอยู่",count(d.issues,s=>!done(s))],["เคสแก้ไขแล้ว",count(d.issues,done)],
          ["เคลมที่กำลังดำเนินการ",count(d.claims,s=>["Open","Work In Progress"].includes(s))],["SLA ที่ใช้งาน",d.sla?.enabled]];
        content.html(`<p>${esc(frappe.datetime.str_to_user(d.start))} – ${esc(frappe.datetime.str_to_user(d.end))}</p>
          <div class="service-grid">${metrics.map(([t,n])=>`<article class="cp-panel">${t}<strong class="service-value">${num(n)}</strong></article>`).join("")}</div>
          ${panel("แนวโน้มงานบริการ",trend(d))}<div class="service-grid">${panel("สถานะเคสแจ้งปัญหา",breakdown(d.issues))}
          ${panel("สถานะเคลมประกัน",breakdown(d.claims))}${panel("SLA และการตั้งค่า",d.sla ?
            row("เปิดใช้งาน",num(d.sla.enabled))+row("ค่าเริ่มต้น",num(d.sla.defaults || 0)) : empty("ไม่มีสิทธิ์ดูข้อมูลส่วนนี้"))}</div>
          <p>เคสและเคลมนับตามวันที่เปิดรายการของบริษัทที่เลือก • SLA เป็นการตั้งค่าระดับไซต์สำหรับเคสแจ้งปัญหา</p>`);
      } catch {
        if (id === revision) content.text("โหลดภาพรวมบริการไม่สำเร็จ กรุณากดรีเฟรช");
      }
    }
    find("[data-refresh]").on("click",load);
    root.on("click","[data-days]",function () {
      days = Number(this.dataset.days);
      find("[data-days]").attr("aria-pressed","false");
      $(this).attr("aria-pressed","true");
      load();
    });
    wrapper.refresh_service = load;
    const initial = frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial); else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_service?.();
})();
