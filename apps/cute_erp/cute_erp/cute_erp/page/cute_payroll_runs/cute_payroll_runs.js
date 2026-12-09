frappe.pages["cute-payroll-runs"].on_page_load = wrapper => {
  const page = frappe.ui.make_app_page({parent:wrapper,title:__("รอบเงินเดือน"),single_column:true});
  const root = $('<main class="cute-procurement cp-payroll">').appendTo(page.main);
  root.html(`<header class="cp-intro"><h2>รอบเงินเดือน</h2><div class="cp-actions"><button data-refresh class="cp-button cp-secondary">รีเฟรช</button><button data-new hidden class="cp-button cp-primary">สร้างรอบใหม่</button></div></header>
    <section class="cp-filter-card"><div class="cp-filters"><div data-company></div></div></section>
    <section class="cp-list-card"><div class="cp-list-heading"><h3>งวดเงินเดือน</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหารอบเงินเดือน" placeholder="ค้นหารอบเงินเดือน..."></label></div>
    <div class="cp-table-scroll"><table><thead><tr><th>รอบเงินเดือน</th><th><button data-sort>งวด ↕</button></th><th>พนักงาน</th><th>สถานะสลิป</th><th>สถานะ</th></tr></thead><tbody></tbody></table></div>
    <p role="status" class="cp-panel-empty"></p><footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
  let offset=0, ascending=false, revision=0, timer;
  const company=frappe.ui.form.make_control({parent:root.find("[data-company]"),render_input:true,df:{
    fieldname:"company",fieldtype:"Link",options:"Company",label:__("บริษัท"),onchange:reset}});
  const statuses={Draft:"แบบร่าง",Submitted:"ยื่นแล้ว",Queued:"อยู่ในคิว",Failed:"ล้มเหลว",Cancelled:"ยกเลิก"};
  const date=value=>value?frappe.datetime.str_to_user(value):"—";
  function notice(message){root.find("[role=status]").text(__(message)).prop("hidden",!message);}
  function reset(){offset=0;return load();}
  async function load(){
    const id=++revision, selected=company.get_value(), term=root.find("input[type=search]").val().trim();
    root.find("tbody,[data-range]").empty();
    root.find("[data-new]").prop("hidden",true);
    root.find("[data-prev],[data-next]").prop("disabled",true);
    root.find("[data-sort]").parent().attr("aria-sort",ascending?"ascending":"descending");
    if(!selected)return notice("เลือกบริษัทเพื่อดูรอบเงินเดือน");
    notice("กำลังโหลดข้อมูลรอบเงินเดือน");
    try {
      const {message:data}=await frappe.call({method:"cute_erp.api.hr.payroll_runs",args:{company:selected,search:term,start:offset,ascending:Number(ascending)}});
      if(id!==revision)return;
      root.find("[data-sort],input[type=search]").prop("disabled",!data.available);
      if(!data.available)return notice("ไซต์นี้ยังไม่มีโมดูลรอบเงินเดือน (HRMS)");
      root.find("[data-new]").prop("hidden",!data.can_create);
      const rows=data.rows;
      if(!rows.length && offset)return reset();
      notice(rows.length?"":term?"ไม่พบรอบเงินเดือนตามคำค้น":"ไม่มีข้อมูลรอบเงินเดือน");
      for(const row of rows.slice(0,20)){
        const tr=$("<tr>").appendTo(root.find("tbody"));
        $("<a>",{href:"/desk/payroll-entry/"+encodeURIComponent(row.name),text:row.name}).appendTo($("<td>").appendTo(tr));
        const period=$("<td>").text(date(row.start_date)+" – "+date(row.end_date)).appendTo(tr);
        if(row.payroll_frequency)$("<small>").text(__(row.payroll_frequency)).appendTo(period);
        const slips=["salary_slips_created" in row?(row.salary_slips_created?"สร้างแล้ว":"ยังไม่สร้าง"):"—",
          "salary_slips_submitted" in row?(row.salary_slips_submitted?"ยื่นแล้ว":"ยังไม่ยื่น"):"—"];
        for(const value of [row.number_of_employees,slips.join(" / "),statuses[row.status] || row.status])
          $("<td>").text(value ?? "—").appendTo(tr);
      }
      root.find("[data-range]").text(rows.length?`แสดง ${offset+1}–${offset+Math.min(20,rows.length)} รายการ`:"0 รายการ");
      root.find("[data-prev]").prop("disabled",!offset);root.find("[data-next]").prop("disabled",rows.length<=20);
    } catch {if(id===revision)notice("โหลดข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แล้วกดรีเฟรช");}
  }
  root.find("input[type=search]").on("input",()=>{++revision;clearTimeout(timer);timer=setTimeout(reset,220);});
  root.find("[data-sort]").on("click",()=>{ascending=!ascending;reset();});
  root.find("[data-prev]").on("click",()=>{offset-=20;load();});
  root.find("[data-next]").on("click",()=>{offset+=20;load();});
  root.find("[data-new]").on("click",()=>frappe.new_doc("Payroll Entry",{company:company.get_value()}));
  root.find("[data-refresh]").on("click",load);
  wrapper.refresh_payroll=load;
  const initial=frappe.defaults.get_user_default("Company");
  if(initial)company.set_value(initial);else load();
};
frappe.pages["cute-payroll-runs"].on_page_show=wrapper=>wrapper.refresh_payroll?.();
