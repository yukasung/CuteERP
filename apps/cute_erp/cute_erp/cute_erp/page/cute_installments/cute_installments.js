(() => {
  const page = frappe.pages["cute-installments"];
  const esc = v => frappe.utils.escape_html(String(v ?? "—"));
  const money = (v,c) => v == null ? "—" : esc(new Intl.NumberFormat("th-TH",{style:"currency",currency:c}).format(v));
  const date = v => esc(v && frappe.datetime.str_to_user(v));
  const invoice = name => `/desk/sales-invoice/${encodeURIComponent(name)}`;
  const headers = titles => titles.map(t=>`<th scope="col">${t}</th>`).join("");
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper,title:"ผ่อนชำระ",single_column:true});
    const root = $('<main class="cute-procurement cp-installments"></main>').appendTo(desk.main);
    const find = s => root.find(s);
    root.html(`<header class="cp-intro"><div><h2>ผ่อนชำระ</h2><p>ติดตามใบแจ้งหนี้ขายที่แบ่งชำระหลายงวด ดูกำหนดชำระ และเปิดเอกสารเพื่อรับเงิน</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button>
      ${frappe.model.can_read("Payment Terms Template") ? '<a class="cp-button cp-secondary" href="/desk/payment-terms-template">จัดการแผนผ่อน</a>' : ""}
      ${frappe.model.can_create("Sales Order") ? '<button class="cp-button cp-primary" data-order>เริ่มจากใบสั่งขาย</button>' : ""}</div></header>
      <nav class="cp-tabs" aria-label="งานบัญชี"><a class="cp-text-button" href="/desk/cute-erp/cute-accounting">ภาพรวมบัญชี</a><a class="cp-text-button" href="/desk/cute-erp/cute-invoices">ใบแจ้งหนี้</a><button aria-current="page" aria-selected="true">ผ่อนชำระ</button><a class="cp-text-button" href="/desk/cute-erp/cute-journals">บันทึกบัญชี</a><a class="cp-text-button" href="/desk/cute-erp/cute-vat-invoices">ภาษีซื้อและภาษีขาย</a></nav>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><label class="cp-select-field">สถานะการผ่อนชำระ<select class="cp-view" data-state>
      <option value="open">มียอดค้าง</option><option value="overdue">เกินกำหนด</option><option value="paid">ชำระแล้ว</option><option value="all">ทั้งหมด</option></select></label></div></section>
      <section class="installment-stats">${["มียอดค้าง","ยอดค้างรับ","เกินกำหนด","ชำระแล้ว"].map(t=>`<article class="cp-panel">${t}<strong data-metric>—</strong></article>`).join("")}</section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการใบแจ้งหนี้แบบผ่อน</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" placeholder="ค้นหาเลขที่ใบแจ้งหนี้ ลูกค้า หรือแผนผ่อน" aria-label="ค้นหารายการผ่อนชำระ"></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${headers(["ใบแจ้งหนี้","ลูกค้า","แผนผ่อน","ครบกำหนดสุดท้าย","ยอดรวม","คงค้าง","สถานะ","ตารางงวด"])}</tr></thead><tbody data-rows aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>
      <section class="cp-list-card" data-detail aria-live="polite" hidden></section>`);
    let offset=0, version=0, detailVersion=0, timer, today;
    const company=frappe.ui.form.make_control({parent:find("[data-company]"),render_input:true,
      df:{fieldname:"company",fieldtype:"Link",options:"Company",label:"บริษัท",onchange:reset}});
    const note=t=>find("[data-rows]").html(`<tr><td colspan="8" class="cp-panel-empty">${t}</td></tr>`);
    function close() { ++detailVersion;find("[data-detail]").empty().prop("hidden",true); }
    async function show(name) {
      const id=++detailVersion, panel=find("[data-detail]").prop("hidden",false).text("กำลังโหลดตารางงวด…");
      panel[0].scrollIntoView({block:"nearest"});
      try {
        const {message:doc}=await frappe.call({method:"frappe.client.get",args:{doctype:"Sales Invoice",name}});
        if (id!==detailVersion) return;
        const rows=doc.payment_schedule || [];
        panel.html(`<div class="cp-list-heading"><div><h3>ตารางผ่อนชำระ · ${esc(name)}</h3><p>${esc(doc.customer_name)} · ${esc(doc.payment_terms_template || "กำหนดเอง")}</p></div><div class="cp-actions"><a class="cp-button cp-primary" href="${invoice(name)}">เปิดใบแจ้งหนี้เพื่อรับเงิน</a><button class="cp-button cp-secondary" data-close>ปิด</button></div></div>
        <div class="cp-table-scroll"><table><thead><tr>${headers(["งวด","ครบกำหนด","สัดส่วน","ยอดงวด","ชำระแล้ว","คงค้างตามตาราง","สถานะตามตาราง"])}</tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${esc(r.payment_term || i+1)}</td>
        <td>${date(r.due_date)}</td><td>${esc(r.invoice_portion)}%</td><td>${money(r.payment_amount,doc.currency)}</td><td>${money(r.paid_amount,doc.currency)}</td><td>${money(r.outstanding,doc.currency)}</td>
        <td>${r.outstanding == null ? "—" : r.outstanding<=0 ? "ชำระแล้ว" : r.due_date && r.due_date<today ? "เกินกำหนด" : "รอชำระ"}</td></tr>`).join("")}</tbody></table></div>
        <p class="cp-list-heading">ยอดชำระรายงวดอ้างอิงการจัดสรรใน ERPNext การรับเงินที่ยังไม่ได้จัดสรรรายงวดอาจทำให้ยอดรวมต่างจากยอดค้างของใบแจ้งหนี้</p>`);
        panel.find("[data-close]").trigger("focus").on("click",()=>{close();find("[data-schedule]").filter((_,e)=>e.dataset.schedule===name).trigger("focus");});
      } catch { if(id===detailVersion) panel.text("โหลดตารางผ่อนไม่สำเร็จ กรุณาเปิดตารางงวดอีกครั้ง"); }
    }
    function reset(){offset=0;return load();}
    async function load(){
      close();
      const id=++version, selected=company.get_value();
      find("[data-prev],[data-next]").prop("disabled",true);find("[data-range]").empty();find("[data-metric]").text("—");
      if(!selected)return note("เลือกบริษัทเพื่อดูรายการผ่อนชำระ");
      note("กำลังโหลดรายการ…");
      try {
        const {message:d}=await frappe.call({method:"cute_erp.api.accounting.installments",args:{company:selected,state:find("[data-state]").val(),search:find("input[type=search]").val(),start:offset}});
        if(id!==version)return;
        if(offset && !d.rows.length)return reset();
        today=d.today;
        const sum=k=>d.summary.reduce((n,r)=>n+Number(r[k]),0);
        [sum("open_count"),d.summary.map(r=>money(r.balance,r.currency || d.currency)).join(" · ") || money(0,d.currency),sum("overdue_count"),sum("paid_count")].forEach((v,i)=>find("[data-metric]").eq(i).text(v));
        if(!d.rows.length)note("ยังไม่มีใบแจ้งหนี้แบบผ่อนในตัวกรองนี้");
        else find("[data-rows]").html(d.rows.map(r=>`<tr><td><a href="${invoice(r.name)}">${esc(r.name)}</a></td><td>${esc(r.customer_name || r.customer)}</td><td>${esc(r.payment_terms_template || "กำหนดเอง")} · ${esc(r.periods)} งวด</td>
        <td>${date(r.last_due)}</td><td>${money(r.grand_total,r.currency)}</td><td>${money(r.outstanding_amount,r.party_account_currency || d.currency)}</td><td>${r.outstanding_amount<=0?"ชำระแล้ว":r.overdue?"เกินกำหนด":"กำลังผ่อน"}</td>
        <td><button class="cp-button cp-secondary" data-schedule="${esc(r.name)}">ตารางงวด</button></td></tr>`).join(""));
        find("[data-range]").text(d.total?`แสดง ${offset+1}–${offset+d.rows.length} จาก ${d.total} รายการ`:"0 รายการ");
        find("[data-prev]").prop("disabled",!offset);find("[data-next]").prop("disabled",offset+d.rows.length>=d.total);
      } catch {if(id===version)note("โหลดรายการผ่อนชำระไม่สำเร็จ กรุณากดรีเฟรช");}
    }
    root.on("click","[data-schedule]",function(){show(this.dataset.schedule);});
    find("[data-order]").on("click",()=>frappe.new_doc("Sales Order",{company:company.get_value()}));
    find("[data-state]").on("change",reset);find("[data-refresh]").on("click",load);
    find("input[type=search]").on("input",()=>{++version;clearTimeout(timer);timer=setTimeout(reset,220);});
    find("[data-prev]").on("click",()=>{offset-=20;load();});find("[data-next]").on("click",()=>{offset+=20;load();});
    wrapper.refresh_installments=load;
    const initial=frappe.defaults.get_user_default("Company");if(initial)company.set_value(initial);else load();
  };
  page.on_page_show=wrapper=>wrapper.refresh_installments?.();
})();
