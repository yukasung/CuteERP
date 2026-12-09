(() => {
  const page = frappe.pages["cute-journals"];
  const dt = "Journal Entry";
  const columns = {name:"เลขที่",voucher_type:"ประเภท",posting_date:"วันที่",total_debit:"เดบิต",total_credit:"เครดิต",docstatus:"สถานะ"};
  const statuses = ["แบบร่าง","ยื่นแล้ว","ยกเลิก"];
  const esc = value => frappe.utils.escape_html(String(value ?? "—"));
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper,title:"บันทึกบัญชี",single_column:true});
    const root = $('<main class="cute-procurement cp-journals"></main>').appendTo(desk.main);
    const find = selector => root.find(selector);
    root.html(`<header class="cp-intro"><div><h2>บันทึกบัญชี</h2><p>ตรวจสอบรายการบันทึกบัญชี ยอดเดบิตและเครดิตของบริษัท</p></div>
      <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-new>สร้างบันทึกบัญชี</button></div></header>
      <nav class="cp-tabs" aria-label="งานบัญชี"><a class="cp-text-button" href="/desk/cute-erp/cute-accounting">ภาพรวมบัญชี</a>
      <a class="cp-text-button" href="/desk/cute-erp/cute-invoices">ใบแจ้งหนี้</a><a class="cp-text-button" href="/desk/cute-erp/cute-installments">ผ่อนชำระ</a><button aria-current="page" aria-selected="true">บันทึกบัญชี</button><a class="cp-text-button" href="/desk/cute-erp/cute-vat-invoices">ภาษีซื้อและภาษีขาย</a></nav>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><label class="cp-select-field">สถานะเอกสาร<select class="cp-view" data-state><option value="">ทั้งหมด</option>
      ${statuses.map((t,i)=>`<option value="${i}">${t}</option>`).join("")}</select></label></div></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการบันทึกบัญชี</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" placeholder="ค้นหาเลขที่บันทึกบัญชี..." aria-label="ค้นหาเลขที่บันทึกบัญชี"></label></div>
      <div class="cp-table-scroll"><table><thead><tr>${Object.entries(columns).map(([k,t])=>`<th scope="col"><button class="journal-sort" data-sort="${k}">${t}<span aria-hidden="true"></span></button></th>`).join("")}</tr></thead><tbody aria-live="polite"></tbody></table></div>
      <footer class="cp-pagination"><span data-range></span><label class="cp-view-label">รายการต่อหน้า<select class="cp-view" data-size><option>10</option><option selected>20</option><option>50</option></select></label><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
    let offset=0, revision=0, timer, sort="posting_date", direction="desc";
    const company = frappe.ui.form.make_control({parent:find("[data-company]"),render_input:true,
      df:{fieldtype:"Link",fieldname:"company",label:"บริษัท",options:"Company",onchange:reset}});
    const notice = text => find("tbody").html(`<tr><td class="cp-panel-empty" colspan="6">${text}</td></tr>`);
    function reset() { offset=0; return load(); }
    async function load() {
      const id=++revision, selected=company.get_value(), size=Number(find("[data-size]").val());
      find("[data-prev],[data-next]").prop("disabled",true);
      find("[data-range]").empty();
      find("[data-new]").prop("disabled",!selected);
      find("[data-sort]").each((_,b)=>{
        const active=b.dataset.sort===sort;
        $(b).closest("th").attr("aria-sort",active ? (direction==="asc"?"ascending":"descending") : null);
        $(b).find("span").text(active ? (direction==="asc"?" ↑":" ↓") : "");
      });
      if (!selected) return notice("เลือกบริษัทเพื่อดูบันทึกบัญชี");
      notice("กำลังโหลดบันทึกบัญชี…");
      try {
        const {message:d}=await frappe.call({method:"cute_erp.api.accounting.journals",args:{company:selected,
          search:find("input[type=search]").val(),state:find("[data-state]").val(),sort,direction,start:offset,size}});
        if (id!==revision) return;
        if (offset && !d.rows.length) return reset();
        const money=new Intl.NumberFormat("th-TH",{style:"currency",currency:d.currency});
        if (!d.rows.length) notice("ไม่มีบันทึกบัญชีที่ตรงกับตัวกรอง");
        else find("tbody").html(d.rows.map(r=>`<tr><td><a href="/desk/journal-entry/${encodeURIComponent(r.name)}">${esc(r.name)}</a></td><td>${esc(__(r.voucher_type))}</td>
          <td>${esc(frappe.datetime.str_to_user(r.posting_date))}</td><td class="amount">${esc(money.format(r.total_debit))}</td>
          <td class="amount">${esc(money.format(r.total_credit))}</td><td><span class="journal-status">${esc(statuses[r.docstatus])}</span></td></tr>`).join(""));
        find("[data-range]").text(d.total ? `แสดง ${offset+1}–${offset+d.rows.length} จาก ${d.total} รายการ` : "0 รายการ");
        find("[data-prev]").prop("disabled",!offset);find("[data-next]").prop("disabled",offset+d.rows.length>=d.total);
      } catch { if (id===revision) notice("โหลดบันทึกบัญชีไม่สำเร็จ กรุณากดรีเฟรช"); }
    }
    find("[data-new]").prop("hidden",!frappe.model.can_create(dt)).on("click",()=>frappe.new_doc(dt,{company:company.get_value()}));
    find("[data-sort]").on("click",function () {
      direction=this.dataset.sort===sort && direction==="asc" ? "desc" : "asc";
      sort=this.dataset.sort; reset();
    });
    find("[data-refresh]").on("click",load);find("[data-state],[data-size]").on("change",reset);
    find("input[type=search]").on("input",()=>{++revision;clearTimeout(timer);timer=setTimeout(reset,220);});
    find("[data-prev]").on("click",()=>{offset-=Number(find("[data-size]").val());load();});
    find("[data-next]").on("click",()=>{offset+=Number(find("[data-size]").val());load();});
    wrapper.refresh_journals=load;
    const initial=frappe.defaults.get_user_default("Company");
    if (initial) company.set_value(initial); else load();
  };
  page.on_page_show = wrapper => wrapper.refresh_journals?.();
})();
