(() => {
  const page = frappe.pages["cute-accounting"];
  const esc = v => frappe.utils.escape_html(String(v ?? "—"));
  const row = (a,b) => `<div class="ac-row"><span>${a}</span><strong>${b}</strong></div>`;
  const panel = (title,body) => `<section class="cp-panel"><h3>${title}</h3>${body}</section>`;
  const list = (rows,format) => rows == null ? "<p>ไม่มีสิทธิ์ดูข้อมูลส่วนนี้</p>" :
    rows.map(format).join("") || '<p class="cp-panel-empty">ไม่พบรายการ</p>';
  const types = {Receive:"รับเงิน",Pay:"จ่ายเงิน","Internal Transfer":"โอนภายใน"};
  const link = (dt,name) => `<a href="/desk/${frappe.router.slug(dt)}/${encodeURIComponent(name)}">${esc(name)}</a>`;
  function render(d) {
    const money = (v,c=d.currency) => v == null ? "—" : esc(new Intl.NumberFormat("th-TH",{style:"currency",currency:c || d.currency}).format(v));
    const cash = new Map();
    for (const r of d.payments?.months || []) {
      const key = r.year+"-"+String(r.month).padStart(2,"0");
      if (!cash.has(key)) cash.set(key,{received:0,paid:0});
      if (r.payment_type === "Receive") cash.get(key).received += Number(r.received);
      if (r.payment_type === "Pay") cash.get(key).paid += Number(r.paid);
    }
    const sum = key => d.payments && Array.from(cash.values()).reduce((n,r)=>n+r[key],0);
    const balance = group => group ? group.balances.map(r=>money(r.total,r.currency)).join("<br>") || money(0) : "—";
    const metrics = [["ลูกหนี้ค้างรับ",balance(d.ar)],["เจ้าหนี้ค้างจ่าย",balance(d.ap)],["เงินรับแล้ว",money(sum("received"))],
      ["เงินจ่ายแล้ว",money(sum("paid"))],["กระแสเงินสดสุทธิ",money(d.payments && sum("received")-sum("paid"))]];
    const overdue = (group,dt) => list(group?.overdue,r=>row(link(dt,r.name)+" · "+esc(r.party)+" · "+esc(frappe.datetime.str_to_user(r.due_date)),money(r.total,r.currency)));
    return `<div class="ac-grid ac-metrics">${metrics.map(([t,v])=>`<article class="cp-panel">${t}<strong class="ac-value">${v}</strong></article>`).join("")}</div>
      ${panel("แนวโน้มกระแสเงินสด",list(d.payments && Array.from(cash),([period,r])=>row(esc(period),`รับ ${money(r.received)} · จ่าย ${money(r.paid)} · สุทธิ ${money(r.received-r.paid)}`)))}
      <div class="ac-grid">${[["ลูกหนี้",d.ar],["เจ้าหนี้",d.ap]].map(([t,g])=>panel("สถานะ"+t,list(g?.statuses,r=>row(esc(__(r.status)),esc(r.count))))).join("")}</div>
      <div class="ac-grid">${[["ลูกหนี้รายสำคัญ",d.ar],["เจ้าหนี้รายสำคัญ",d.ap]].map(([t,g])=>panel(t,list(g?.leaders,r=>row(esc(r.party),money(r.total,r.currency))))).join("")}</div>
      <div class="ac-grid">${panel("ลูกหนี้เกินกำหนด",overdue(d.ar,"Sales Invoice"))}${panel("เจ้าหนี้เกินกำหนด",overdue(d.ap,"Purchase Invoice"))}</div>
      ${panel("กิจกรรมเงินสดล่าสุด",list(d.payments?.recent,r=>row(link("Payment Entry",r.name)+" · "+esc(types[r.payment_type])+" · "+esc(frappe.datetime.str_to_user(r.posting_date)),money(r.payment_type==="Receive"?r.base_received_amount:r.base_paid_amount))))}`;
  }
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper,title:"ภาพรวมการเงินและบัญชี",single_column:true});
    const root = $('<main class="cute-procurement cp-accounting"></main>').appendTo(desk.main);
    const find = s => root.find(s);
    const links = [["Payment Entry","รับ-จ่ายเงิน"],["Journal Entry","บันทึกบัญชี"],["Sales Invoice","ใบแจ้งหนี้ขาย"],["Purchase Invoice","ใบแจ้งหนี้ซื้อ"]];
    root.html(`<header class="cp-intro"><div><h2>ภาพรวมการเงินและบัญชี</h2><p>ติดตามลูกหนี้ เจ้าหนี้ และกระแสเงินสดของบริษัท</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></div></header>
      <nav class="cp-tabs" aria-label="งานบัญชี"><button aria-selected="true" aria-current="page">ภาพรวม</button><a class="cp-text-button" href="/desk/cute-erp/cute-invoices">ใบแจ้งหนี้</a>
      ${links.filter(([dt])=>frappe.model.can_read(dt)).map(([dt,t])=>`<a class="cp-text-button" href="/desk/${dt === "Journal Entry" ? "cute-erp/cute-journals" : frappe.router.slug(dt)}">${t}</a>`).join("")}<a class="cp-text-button" href="/desk/cute-erp/cute-installments">ผ่อนชำระ</a><a class="cp-text-button" href="/desk/cute-erp/cute-vat-invoices">ภาษีซื้อและภาษีขาย</a></nav>
      <section class="cp-filter-card"><div class="cp-range-heading"><div class="cp-filters manufacturing-company"><div data-company></div></div><div class="cp-date-presets" role="group" aria-label="ช่วงกระแสเงินสด">
      ${[[30,"30 วัน"],[90,"90 วัน"],[180,"6 เดือน"],[365,"12 เดือน"]].map(([n,t])=>`<button data-days="${n}" aria-pressed="${n===90}">${t}</button>`).join("")}</div></div>
      <p>ยอดค้างรับและค้างจ่ายแสดงตามสกุลเงินบัญชีคู่ค้า ณ ปัจจุบัน ช่วงเวลาที่เลือกใช้กับรายการรับและจ่ายเงินที่ยื่นแล้ว</p></section><div data-content aria-live="polite"></div>`);
    let days = 90, revision = 0;
    const company = frappe.ui.form.make_control({parent:find("[data-company]"),render_input:true,df:{
      fieldtype:"Link",options:"Company",label:"บริษัท",fieldname:"company",onchange:load
    }});
    for (const [dt,t] of [["Payment Entry","สร้างการชำระเงิน"],["Journal Entry","สร้างบันทึกบัญชี"]]) {
      if (frappe.model.can_create(dt)) $("<button>",{class:"cp-button cp-primary",text:t}).appendTo(find(".cp-actions"))
        .on("click",()=>frappe.new_doc(dt,{company:company.get_value()}));
    }
    async function load() {
      const id = ++revision, selected = company.get_value(), content = find("[data-content]");
      if (!selected) return content.text("เลือกบริษัทเพื่อดูข้อมูลบัญชี");
      content.text("กำลังโหลดข้อมูลบัญชี…");
      try {
        const {message:d} = await frappe.call({method:"cute_erp.api.accounting.overview",args:{company:selected,days}});
        if (id===revision) content.html(render(d));
      } catch { if (id===revision) content.text("โหลดข้อมูลบัญชีไม่สำเร็จ กรุณากดรีเฟรช"); }
    }
    find("[data-refresh]").on("click",load);
    root.on("click","[data-days]",function () {
      days=Number(this.dataset.days);
      find("[data-days]").attr("aria-pressed","false"); $(this).attr("aria-pressed","true"); load();
    });
    wrapper.refresh_accounting=load;
    const initial=frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial); else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_accounting?.();
})();
