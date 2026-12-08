frappe.pages["cute-manufacturing"].on_page_load = (wrapper) => {
  const desk = frappe.ui.make_app_page({ parent: wrapper, title: "ภาพรวมการผลิต", single_column: true });
  const root = $('<main class="cute-procurement cp-manufacturing"></main>').appendTo(desk.main);
  const esc = value => frappe.utils.escape_html(String(value ?? ""));
  const number = value => Number(value).toLocaleString("th-TH", { maximumFractionDigits: 1 });
  const status = value => esc(__(value || "Not Set"));
  const nav = [["BOM", "สูตรการผลิต"], ["Work Order", "คำสั่งผลิต"], ["Job Card", "ใบงานผลิต"],
    ["Production Plan", "แผนผลิต"], ["Downtime Entry", "เวลาหยุดเครื่อง"]];
  const listRoutes = {"Work Order":"cute-erp/cute-work-orders", BOM:"cute-erp/cute-boms"};
  const slug = dt => frappe.router.slug(dt);
  root.html(`<header class="cp-intro"><div><h2>ภาพรวมการผลิต</h2><p>ดูคำสั่งผลิต ความคืบหน้า BOM ใบงานผลิต แผนผลิต และเวลาหยุดเครื่องจากข้อมูลจริงของบริษัท</p></div>
    <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></div></header>
    <nav class="cp-tabs" aria-label="งานผลิต"><button aria-current="page" aria-selected="true">ภาพรวม</button>${nav.filter(([dt]) => frappe.model.can_read(dt)).map(([dt,label]) =>
      `<a class="cp-text-button" href="/desk/${listRoutes[dt] || slug(dt)}">${label}</a>`).join("")}
      ${frappe.model.can_read("Sales Forecast") ? '<a class="cp-text-button" href="/desk/cute-erp/cute-sales-forecast">พยากรณ์ยอดขาย</a>' : ""}</nav>
    <section class="cp-filter-card"><div class="cp-range-heading"><div class="cp-filters manufacturing-company"><div data-company></div></div><div class="cp-date-presets" role="group" aria-label="ช่วงข้อมูล">${[[30,"30 วัน"],[90,"90 วัน"],[180,"6 เดือน"],[365,"12 เดือน"]].map(([n,t]) => `<button data-days="${n}" aria-pressed="${n === 90}">${t}</button>`).join("")}</div></div></section>
    <div data-content aria-live="polite"></div>`);
  let days = 90, request = 0;
  const company = frappe.ui.form.make_control({ parent: root.find("[data-company]"), df: {
    fieldtype: "Link", options: "Company", label: "บริษัท", fieldname: "company", onchange: () => load()
  }, render_input: true });
  for (const [dt, label] of [["BOM","สร้าง BOM ใหม่"],["Work Order","สร้างคำสั่งผลิต"]]) {
    if (frappe.model.can_create(dt)) $("<button>", {class:"cp-button cp-primary",text:label})
      .appendTo(root.find(".cp-actions")).on("click", () => frappe.new_doc(dt, {company:company.get_value()}));
  }
  const content = root.find("[data-content]");
  const row = (left,right) => `<div class="mf-row"><span>${left}</span><strong>${right}</strong></div>`;
  const empty = text => `<p class="cp-panel-empty">${text}</p>`;
  const panel = (title,body) => `<section class="cp-panel"><h3>${title}</h3>${body}</section>`;
  const doc = (dt,name) => `<a href="/desk/${slug(dt)}/${encodeURIComponent(name)}">${esc(name)}</a>`;
  function render(data) {
    const sum = (rows,key) => rows.reduce((n,r) => n + Number(r[key] || 0), 0);
    const count = (rows,accept) => rows && sum(rows.filter(r => accept(r.status)), "count");
    const planned = sum(data.trend || [], "planned"), produced = sum(data.trend || [], "produced");
    const metrics = [
      ["คำสั่งผลิตเปิดอยู่",count(data.orders,s => !["Draft","Completed","Closed","Stopped","Cancelled"].includes(s))],
      ["กำลังผลิต",count(data.orders,s => s === "In Process")],
      ["ความคืบหน้าการผลิต",planned ? produced * 100 / planned : null,"%"],
      ["BOM ใช้งานอยู่",data.boms],
      ["ใบงานผลิตเปิดอยู่",count(data.jobs,s => !["Cancelled","Completed","Submitted"].includes(s))],
      ["เวลาหยุดเครื่อง",data.downtime && sum(data.downtime,"minutes"), " นาที"]
    ];
    const breakdown = (rows,format) => rows == null ? empty("ไม่มีสิทธิ์ดูข้อมูลส่วนนี้") :
      rows.map(format).join("") || empty("ไม่มีรายการในช่วงข้อมูลที่เลือก");
    const max = Math.max(1,...(data.trend || []).flatMap(r => [r.planned,r.produced]));
    const trend = breakdown(data.trend,r => `<div class="mf-trend"><strong>${number(r.month)}/${esc(r.year)}</strong><div>${[["planned","วางแผน"],["produced","ผลิตแล้ว"]].map(([k,t]) => `<label>${t} · ${number(r[k])} หน่วย<meter min="0" max="${max}" value="${Number(r[k])}"></meter></label>`).join(" ")}</div></div>`);
    content.html(`<div class="mf-grid mf-kpis">${metrics.map(([t,v,unit]) => `<article class="cp-panel">${t}<strong>${v == null ? "—" : number(v)+(unit || "")}</strong></article>`).join("")}</div>
      ${panel("แนวโน้มแผนและผลผลิต",trend)}<div class="mf-grid">${[["สถานะคำสั่งผลิต","orders"],["สถานะใบงานผลิต","jobs"],["สถานะแผนผลิต","plans"]].map(([t,k]) =>
        panel(t,breakdown(data[k],r => row(status(r.status),number(r.count))))).join("")}
      ${panel("สาเหตุเวลาหยุดเครื่อง",breakdown(data.downtime,r => row(status(r.stop_reason),number(r.minutes)+" นาที")))}</div>
      <div class="mf-grid">${panel("สิ่งที่ต้องติดตาม",breakdown(data.actions,r => row(doc("Work Order",r.name),status(r.status))))}
      ${panel("กิจกรรมการผลิตล่าสุด",breakdown(data.recent,r => row(doc(r.doctype,r.name),status(r.status))))}</div>`);
  }
  async function load() {
    const id = ++request, selected = company.get_value();
    if (!selected) { content.text("เลือกบริษัทเพื่อดูภาพรวมการผลิต"); return; }
    content.text("กำลังโหลดข้อมูลการผลิต…");
    try {
      const {message} = await frappe.call({method:"cute_erp.api.manufacturing.overview",args:{company:selected,days}});
      if (id === request) render(message);
    } catch {
      if (id === request) content.text("โหลดข้อมูลการผลิตไม่สำเร็จ กรุณากดรีเฟรช");
    }
  }
  root.on("click","[data-days]",function () {
    days = Number(this.dataset.days);
    root.find("[data-days]").attr("aria-pressed","false");
    $(this).attr("aria-pressed","true");
    load();
  }).on("click","[data-refresh]",load);
  const initial = frappe.defaults.get_user_default("Company");
  if (initial) company.set_value(initial);
  else load();
};
