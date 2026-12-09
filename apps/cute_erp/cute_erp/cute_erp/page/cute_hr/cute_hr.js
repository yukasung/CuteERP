frappe.pages["cute-hr"].on_page_load = wrapper => {
  const page = frappe.ui.make_app_page({parent:wrapper,title:__("ภาพรวมบุคคล"),single_column:true});
  const root = $('<main class="cute-procurement cp-hr">').appendTo(page.main);
  root.html(`<header class="cp-intro"><div><h2>ภาพรวมบุคคล</h2><p>ติดตามจำนวนพนักงานและการเริ่มงานในบริษัท</p></div>
    <div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-employees>ดูพนักงาน</button></div></header>
    <section class="cp-filter-card"><div class="cp-filters"><div data-company></div>
    <label class="cp-select-field">ช่วงข้อมูล<select class="cp-view"><option value="30">30 วัน</option><option value="90">90 วัน</option><option value="180">180 วัน</option><option value="365">365 วัน</option></select></label></div></section>
    <section class="hr-summary"><article class="cp-panel">พนักงานที่ใช้งานอยู่<strong data-active>—</strong></article><article class="cp-panel">พนักงานเริ่มงานในช่วงที่เลือก<strong data-hires>—</strong></article></section>
    <section class="cp-list-card"><div class="cp-list-heading"><div><h3>สถานะพนักงาน</h3><p>จำนวนพนักงานตามสถานะล่าสุด</p></div></div>
    <div class="cp-table-scroll"><table><thead><tr><th scope="col">สถานะ</th><th scope="col">จำนวนพนักงาน</th></tr></thead><tbody></tbody></table></div><p class="cp-panel-empty" role="status"></p></section>`);
  let revision=0;
  const company=frappe.ui.form.make_control({parent:root.find("[data-company]"),render_input:true,
    df:{fieldname:"company",label:__("บริษัท"),fieldtype:"Link",options:"Company",onchange:load}});
  const labels={Active:"ใช้งานอยู่",Inactive:"ไม่ใช้งาน",Suspended:"พักงาน",Left:"พ้นสภาพ"};
  function notice(message){root.find("[role=status]").text(__(message)).prop("hidden",!message);}
  async function load(){
    const id=++revision, selected=company.get_value();
    root.find("tbody").empty();
    root.find("[data-hires],[data-active]").text("—");
    root.find("[data-employees]").prop("disabled",!selected);
    if(!selected)return notice("เลือกบริษัทเพื่อดูข้อมูลพนักงาน");
    notice("กำลังโหลดข้อมูลพนักงาน");
    try {
      const {message:data}=await frappe.call({method:"cute_erp.api.hr.overview",args:{company:selected,days:Number(root.find("select").val())}});
      if(id!==revision)return;
      root.find("[data-active]").text(data.statuses.find(row=>row.status==="Active")?.count ?? 0);
      root.find("[data-hires]").text(data.hires ?? "—");
      notice(data.statuses.length?"":"ยังไม่มีข้อมูลพนักงาน");
      for(const row of data.statuses){
        const tr=$("<tr>").appendTo(root.find("tbody"));
        $("<td>").text(__(labels[row.status] || row.status)).appendTo(tr);
        $("<td>").text(row.count).appendTo(tr);
      }
    } catch {if(id===revision)notice("โหลดข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์และกดรีเฟรช");}
  }
  root.find("select").on("change",load);
  root.find("[data-refresh]").on("click",load);
  root.find("[data-employees]").on("click",()=>location.assign("/desk/cute-erp/cute-employees?"+new URLSearchParams({company:company.get_value()})));
  const initial=frappe.defaults.get_user_default("Company");
  if(initial)company.set_value(initial);else load();
};
