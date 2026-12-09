(() => {
  const page = frappe.pages["cute-invoices"];
  const kinds = {sales:"ขาย",purchase:"ซื้อ"};
  const types = {sales:"Sales Invoice",purchase:"Purchase Invoice"};
  const statuses = {Draft:"แบบร่าง",Submitted:"ยื่นแล้ว",Unpaid:"ยังไม่ชำระ","Partly Paid":"ชำระบางส่วน",Paid:"ชำระแล้ว",
    Overdue:"เกินกำหนด",Cancelled:"ยกเลิก",Return:"คืนสินค้า","Credit Note Issued":"ออกใบลดหนี้","Debit Note Issued":"ออกใบเพิ่มหนี้",
    "Unpaid and Discounted":"ยังไม่ชำระและขายลด","Partly Paid and Discounted":"ชำระบางส่วนและขายลด",
    "Overdue and Discounted":"เกินกำหนดและขายลด","Internal Transfer":"โอนภายใน"};
  const select = (key,title,options) => `<label class="cp-select-field">${title}<select class="cp-view" data-filter="${key}"><option value="">ทั้งหมด</option>${Object.entries(options).map(([v,t])=>`<option value="${v}">${t}</option>`).join("")}</select></label>`;
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper,title:"ใบแจ้งหนี้",single_column:true});
    const root = $('<main class="cute-procurement cp-invoices"></main>').appendTo(desk.main);
    const find = s => root.find(s);
    const metrics = {sales:"ใบแจ้งหนี้ขาย",purchase:"ใบแจ้งหนี้ซื้อ",overdue:"เกินกำหนด",draft:"แบบร่าง"};
    const esc = v => frappe.utils.escape_html(String(v ?? "—"));
    root.html(`<header class="cp-intro"><div><h2>ใบแจ้งหนี้</h2><p>สร้าง ตรวจสอบ และติดตามใบแจ้งหนี้ขายและใบแจ้งหนี้ซื้อ</p></div><div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></div></header>
      <nav class="cp-tabs" aria-label="งานบัญชี"><a class="cp-text-button" href="/desk/cute-erp/cute-accounting">ภาพรวมบัญชี</a><button aria-selected="true" aria-current="page">ใบแจ้งหนี้</button><a class="cp-text-button" href="/desk/cute-erp/cute-installments">ผ่อนชำระ</a><a class="cp-text-button" href="/desk/cute-erp/cute-journals">บันทึกบัญชี</a><a class="cp-text-button" href="/desk/cute-erp/cute-vat-invoices">ภาษีซื้อและภาษีขาย</a></nav>
      <section class="invoice-summary" aria-label="จำนวนเอกสารตามตัวกรอง">${Object.entries(metrics).map(([k,t])=>`<article class="cp-panel">${t}<strong data-count="${k}">—</strong></article>`).join("")}</section>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div>${select("kind","ประเภทเอกสาร",kinds)}${select("status","สถานะ",statuses)}
      ${select("payment","รูปแบบการชำระ",{immediate:"ชำระทันที",credit:"เครดิต"})}${select("origin","ที่มา",{Yes:"ยอดยกมา",No:"เอกสารใหม่"})}
      <div data-from></div><div data-to></div><button class="cp-text-button" data-clear>ล้างตัวกรอง</button></div></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการใบแจ้งหนี้</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหาใบแจ้งหนี้" placeholder="ค้นหาเลขที่เอกสารหรือคู่ค้า..."></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${["เลขที่","ประเภท","คู่ค้า","เลขใบกำกับผู้ขาย","วันที่","ครบกำหนด","รูปแบบการชำระ","สถานะ","ยอดเงิน"].map(t=>`<th scope="col">${t}</th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
    let offset=0, revision=0, timer;
    function control(key,label,type,options) {
      return frappe.ui.form.make_control({parent:find(`[data-${key}]`),render_input:true,df:{fieldname:key,label,fieldtype:type,options,onchange:reset}});
    }
    const company=control("company","บริษัท","Link","Company"), from=control("from","ตั้งแต่วันที่","Date"), to=control("to","ถึงวันที่","Date");
    for (const [key,dt] of Object.entries(types)) {
      if (frappe.model.can_create(dt)) $("<button>",{class:"cp-button cp-primary",text:"สร้างใบแจ้งหนี้"+kinds[key]}).appendTo(find(".cp-actions")).on("click",()=>frappe.new_doc(dt,{company:company.get_value()}));
    }
    const notice = t => find("tbody").html(`<tr><td colspan="9" class="cp-panel-empty">${t}</td></tr>`);
    function reset() { offset=0; return load(); }
    async function load() {
      const id=++revision, selected=company.get_value(), a=from.get_value(), b=to.get_value();
      find("[data-prev],[data-next]").prop("disabled",true);
      find("[data-range]").empty(); find("[data-count]").text("—");
      if (!selected) return notice("เลือกบริษัทเพื่อดูใบแจ้งหนี้");
      if (a && b && a>b) return notice("วันที่สิ้นสุดต้องตรงกับหรืออยู่หลังวันที่เริ่มต้น");
      notice("กำลังโหลดรายการ…");
      const filters=Object.fromEntries(find("[data-filter]").toArray().map(el=>[el.dataset.filter,el.value]));
      try {
        const {message:d}=await frappe.call({method:"cute_erp.api.accounting.invoices",args:{
          company:selected,...filters,from_date:a || "",to_date:b || "",start:offset,search:find("input[type=search]").val()}});
        if (id!==revision) return;
        if (offset && !d.rows.length) return reset();
        const counts={sales:0,purchase:0,overdue:0,draft:0};
        for (const r of d.counts) {
          counts[r.kind]+=Number(r.count);
          if (r.status.startsWith("Overdue")) counts.overdue+=Number(r.count);
          if (r.status==="Draft") counts.draft+=Number(r.count);
        }
        for (const [k,n] of Object.entries(counts)) find(`[data-count="${k}"]`).text(n.toLocaleString("th-TH"));
        if (!d.rows.length) notice("ไม่มีใบแจ้งหนี้ที่ตรงกับตัวกรอง");
        else find("tbody").html(d.rows.map(r=>`<tr><td><a href="/desk/${frappe.router.slug(types[r.kind])}/${encodeURIComponent(r.name)}">${esc(r.name)}</a></td>
          <td>${kinds[r.kind]}</td><td>${esc(r.party)}</td><td>${esc(r.bill_no || "—")}</td><td>${esc(frappe.datetime.str_to_user(r.posting_date))}</td>
          <td>${esc(r.due_date && frappe.datetime.str_to_user(r.due_date))}</td><td>${r.immediate ? "ชำระทันที" : "เครดิต"}</td><td>${esc(statuses[r.status] || r.status)}</td>
          <td>${esc(new Intl.NumberFormat("th-TH",{style:"currency",currency:r.currency}).format(r.grand_total))}</td></tr>`).join(""));
        find("[data-range]").text(d.total ? `แสดง ${offset+1}–${offset+d.rows.length} จาก ${d.total} รายการ` : "0 รายการ");
        find("[data-prev]").prop("disabled",!offset); find("[data-next]").prop("disabled",offset+d.rows.length>=d.total);
      } catch { if (id===revision) notice("โหลดรายการใบแจ้งหนี้ไม่สำเร็จ กรุณากดรีเฟรช"); }
    }
    find("[data-clear]").on("click",async()=>{ find("[data-filter],input[type=search]").val(""); await from.set_value(""); await to.set_value(""); reset(); });
    find("[data-filter]").on("change",reset); find("[data-refresh]").on("click",load);
    find("input[type=search]").on("input",()=>{++revision;clearTimeout(timer);timer=setTimeout(reset,220);});
    find("[data-prev]").on("click",()=>{offset-=20;load();}); find("[data-next]").on("click",()=>{offset+=20;load();});
    wrapper.refresh_invoices=load;
    const initial=frappe.defaults.get_user_default("Company"); if (initial) company.set_value(initial); else load();
  };
  page.on_page_show=wrapper=>wrapper.refresh_invoices?.();
})();
