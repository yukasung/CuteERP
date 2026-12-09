(() => {
  const page = frappe.pages["cute-vat-invoices"];
  const dt = "Cute VAT Record";
  const tabs = {groups:"กลุ่มผู้ขาย", Purchase:"ใบกำกับภาษีซื้อ", Sales:"ใบกำกับภาษีขาย", report:"รายงานภาษี"};
  const routes = {groups:"supplier-groups", Purchase:"purchase-tax", Sales:"sales-tax", report:"tax-reports"};
  const esc = v => frappe.utils.escape_html(String(v ?? "—"));
  const date = v => esc(v && frappe.datetime.str_to_user(v));
  const amount = n => Number(n || 0).toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2});
  const docLink = (doctype,name,label=name) => `<a href="/desk/${frappe.router.slug(doctype)}/${encodeURIComponent(name)}">${esc(label)}</a>`;
  page.on_page_load = wrapper => {
    const desk = frappe.ui.make_app_page({parent:wrapper,title:"ภาษีซื้อและภาษีขาย",single_column:true});
    const root = $('<main class="cute-procurement cp-vat"></main>').appendTo(desk.main);
    const find = key => root.find(key);
    const available = Object.keys(tabs).filter(k=>frappe.model.can_read(k==="groups"?"Supplier Group":dt));
    root.html(`<header class="cp-intro"><div><h2>ภาษีซื้อและภาษีขาย</h2><p>จัดกลุ่มผู้ขาย บันทึกใบกำกับภาษี และดูยอดตามเดือนรายงาน</p></div><div class="cp-actions"><a class="cp-button cp-secondary" href="/desk/cute-erp/cute-accounting">ภาพรวมบัญชี</a><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-new></button></div></header>
      <nav class="cp-tabs" aria-label="ภาษีซื้อและภาษีขาย">${available.map(k=>`<button data-tab="${k}">${tabs[k]}</button>`).join("")}</nav>
      <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><div data-period data-date-field="period" data-date-label="เดือนรายงาน"></div></div></section>
      <section class="cp-list-card"><div class="cp-list-heading"><h3 data-title></h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหารายการ"></label></div>
      <div class="cp-table-scroll"><table><thead></thead><tbody aria-live="polite"></tbody></table></div><footer class="cp-pagination"><span data-range></span><div><label>รายการต่อหน้า <select data-size><option>10</option><option selected>20</option><option>50</option></select></label><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
    let tab=available[0], pageSize=20, offset=0, revision=0, timer;
    const company=frappe.ui.form.make_control({parent:find("[data-company]"),render_input:true,df:{fieldname:"company",fieldtype:"Link",options:"Company",label:"บริษัท",onchange:reset}});
    const dates = cute_erp.date_fields(root, reset, {period: {view: "months", minView: "months"}});
    dates.period.set_input(frappe.datetime.get_today().slice(0,7)+"-01");
    function select(k) {
      tab=k;
      find("[data-tab]").each((_,el)=>$(el).attr("aria-selected",String(el.dataset.tab===tab)));
      find("[data-title]").text(tabs[k] || "ไม่มีสิทธิ์ดูรายการ");
      find(".cp-filter-card").prop("hidden",!k || k==="groups");
      find("[data-period]").prop("hidden",k!=="report");
      find(".cp-search,.cp-pagination").prop("hidden",k==="report");
      find("input[type=search]").val("").attr("placeholder","ค้นหา"+(tabs[k] || "")+"...");
      find("[data-new]").prop("hidden",!k || k==="report" || !frappe.model.can_create(k==="groups"?"Supplier Group":dt))
        .text(k==="groups"?"เพิ่มกลุ่มผู้ขาย":"บันทึก"+tabs[k]);
      reset();
    }
    function reset(){offset=0;return load();}
    async function load() {
      const id=++revision,k=tab,selected=company.get_value(), group=k==="groups", report=k==="report";
      const columns=group?["ชื่อกลุ่มผู้ขาย","กลุ่มแม่"]:report?["ประเภท","จำนวนเอกสาร","ฐานภาษี","ภาษีมูลค่าเพิ่ม"]:
        ["เลขที่ใบกำกับภาษี",k==="Purchase"?"ผู้ขาย":"ลูกค้า","วันที่","ความล่าช้า","ฐานภาษี","ภาษีมูลค่าเพิ่ม","เอกสารต้นทาง","สถานะ"];
      find("thead").html(`<tr>${columns.map(t=>`<th scope="col">${t}</th>`).join("")}</tr>`);
      const notice=t=>find("tbody").html(`<tr><td class="cp-panel-empty" colspan="${columns.length}">${t}</td></tr>`);
      find("[data-range]").empty();find("[data-prev],[data-next]").prop("disabled",true);
      if (!k) return notice("ไม่มีสิทธิ์ดูข้อมูลส่วนนี้");
      find("[data-new]").prop("disabled",!group && !selected);
      if (!group && !selected) return notice("เลือกบริษัทเพื่อดูข้อมูลภาษี");
      notice("กำลังโหลด…");
      try {
        if (report) {
          const month=dates.period.get_value()?.slice(0,7);
          if (!month) return notice("เลือกเดือนรายงาน");
          const {message:rows}=await frappe.call({method:"cute_erp.api.accounting.vat_summary",args:{company:selected,month:month+"-01"}});
          if(id!==revision)return;
          if (!rows.length) return notice("ไม่มีใบกำกับภาษีที่ยื่นแล้วในเดือนนี้");
          find("tbody").html(rows.map(r=>`<tr><td>${tabs[r.kind]}</td><td>${esc(r.count)}</td><td class="numeric">${amount(r.tax_base)}</td><td class="numeric">${amount(r.tax_amount)}</td></tr>`).join(""));
          return;
        }
        const term=find("input[type=search]").val().trim();
        const {message:rows}=await frappe.call({method:"frappe.client.get_list",args:{
          doctype:group?"Supplier Group":dt, fields:group?["name","parent_supplier_group"]:["name","invoice_number","party","invoice_date","months_delayed","tax_base","tax_amount","currency","purchase_invoice","sales_invoice","docstatus"],
          filters:group?{}:{company:selected,kind:k},or_filters:term?(group?["name"]:["name","invoice_number","party"]).map(f=>[f,"like",`%${term}%`]):[],
          order_by:group?"name asc":"invoice_date desc, name desc",limit_start:offset,limit_page_length:pageSize+1
        }});
        if (id!==revision)return;
        if (offset && !rows.length)return reset();
        if (!rows.length)notice("ไม่พบรายการตามเงื่อนไขที่เลือก");
        else find("tbody").html(rows.slice(0,pageSize).map(r=>{
          if(group)return `<tr><td>${docLink("Supplier Group",r.name)}</td><td>${esc(r.parent_supplier_group || "—")}</td></tr>`;
          const source=k==="Purchase"?r.purchase_invoice:r.sales_invoice;
          return `<tr><td>${docLink(dt,r.name,r.invoice_number)}</td><td>${esc(r.party)}</td><td>${date(r.invoice_date)}</td><td>${Number(r.months_delayed)?esc(r.months_delayed)+" เดือน":"ไม่ล่าช้า"}</td>
          <td class="numeric">${amount(r.tax_base)} ${esc(r.currency)}</td><td class="numeric">${amount(r.tax_amount)} ${esc(r.currency)}</td><td>${source?docLink(k==="Purchase"?"Purchase Invoice":"Sales Invoice",source):"—"}</td><td>${["แบบร่าง","ยื่นแล้ว","ยกเลิก"][r.docstatus]}</td></tr>`;
        }).join(""));
        find("[data-range]").text(rows.length?`แสดง ${offset+1}–${offset+Math.min(rows.length,pageSize)} รายการ`:"0 รายการ");
        find("[data-prev]").prop("disabled",!offset);find("[data-next]").prop("disabled",rows.length<=pageSize);
      }catch{if(id===revision)notice("โหลดข้อมูลไม่สำเร็จ กรุณากดรีเฟรช");}
    }
    find("[data-size]").on("change",function(){pageSize=Number(this.value);reset();});
    find("[data-tab]").on("click",function(){
      const url=new URL(window.location.href);
      url.searchParams.set("vat_tab",routes[this.dataset.tab]);
      window.history.replaceState(window.history.state,"",url);
      select(this.dataset.tab);
    });
    find("[data-new]").on("click",()=>tab==="groups"?frappe.new_doc("Supplier Group"):frappe.new_doc(dt,{company:company.get_value(),kind:tab}));
    find("[data-refresh]").on("click",load);
    find("input[type=search]").on("input",()=>{++revision;clearTimeout(timer);timer=setTimeout(reset,220);});
    find("[data-prev]").on("click",()=>{offset-=pageSize;load();});find("[data-next]").on("click",()=>{offset+=pageSize;load();});
    wrapper.refresh_vat=load;
    const requested=new URLSearchParams(window.location.search).get("vat_tab");
    select(available.find(k=>routes[k]===requested) || tab);const initial=cute_erp.company_default();if(initial)company.set_value(initial);
  };
  page.on_page_show=wrapper=>wrapper.refresh_vat?.();
})();
