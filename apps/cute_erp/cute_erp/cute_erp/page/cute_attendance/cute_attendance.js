frappe.pages["cute-attendance"].on_page_load = wrapper => {
  const page = frappe.ui.make_app_page({parent:wrapper,title:__("การเข้างาน"),single_column:true});
  const root = $('<main class="cute-procurement cp-attendance">').appendTo(page.main);
  root.html(`<header class="cp-intro"><h2>การเข้างาน</h2><button data-refresh class="cp-button cp-secondary">รีเฟรช</button></header>
    <section class="cp-filter-card"><div class="cp-filters"><div data-company></div></div></section>
    <section class="cp-list-card"><div class="cp-list-heading"><h3>รายการการเข้างาน</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหาการเข้างาน" placeholder="ค้นหาการเข้างาน..."></label></div>
    <div class="cp-table-scroll"><table><thead><tr><th>เลขที่</th><th>พนักงาน</th><th><button data-sort>วันที่ ↕</button></th><th>เข้างาน</th><th>ออกงาน</th><th>ชั่วโมง</th><th>สถานะ</th></tr></thead><tbody></tbody></table></div>
    <p role="status" class="cp-panel-empty"></p><footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
  let offset=0, ascending=false, revision=0, timer;
  const company=frappe.ui.form.make_control({parent:root.find("[data-company]"),render_input:true,df:{
    fieldname:"company",fieldtype:"Link",options:"Company",label:__("บริษัท"),onchange:reset}});
  const statuses={Present:"เข้างาน",Absent:"ขาดงาน","Half Day":"ครึ่งวัน","On Leave":"ลางาน","Work From Home":"ทำงานที่บ้าน"};
  function notice(message){root.find("[role=status]").text(__(message)).prop("hidden",!message);}
  function reset(){offset=0;return load();}
  async function load(){
    const id=++revision, selected=company.get_value(), term=root.find("input[type=search]").val().trim();
    root.find("tbody,[data-range]").empty();
    root.find("[data-prev],[data-next]").prop("disabled",true);
    root.find("[data-sort]").parent().attr("aria-sort",ascending?"ascending":"descending");
    if(!selected)return notice("เลือกบริษัทเพื่อดูการเข้างาน");
    notice("กำลังโหลดข้อมูลการเข้างาน");
    try {
      const {message:data}=await frappe.call({method:"cute_erp.api.hr.attendance",args:{company:selected,search:term,start:offset,ascending:Number(ascending)}});
      if(id!==revision)return;
      root.find("[data-sort],input[type=search]").prop("disabled",!data.available);
      if(!data.available)return notice("ไซต์นี้ยังไม่มีโมดูลการเข้างาน (HRMS)");
      const rows=data.rows;
      if(!rows.length && offset)return reset();
      notice(rows.length?"":term?"ไม่พบการเข้างานตามคำค้น":"ไม่มีข้อมูลการเข้างาน");
      for(const row of rows.slice(0,20)){
        const tr=$("<tr>").appendTo(root.find("tbody"));
        $("<a>",{href:"/desk/attendance/"+encodeURIComponent(row.name),text:row.name}).appendTo($("<td>").appendTo(tr));
        for(const value of [row.employee_name || row.employee,frappe.datetime.str_to_user(row.attendance_date),
          row.in_time && frappe.datetime.str_to_user(row.in_time),row.out_time && frappe.datetime.str_to_user(row.out_time),
          row.working_hours,statuses[row.status] || row.status]) $("<td>").text(value ?? "—").appendTo(tr);
      }
      root.find("[data-range]").text(rows.length?`แสดง ${offset+1}–${offset+Math.min(20,rows.length)} รายการ`:"0 รายการ");
      root.find("[data-prev]").prop("disabled",!offset);root.find("[data-next]").prop("disabled",rows.length<=20);
    } catch {if(id===revision)notice("โหลดข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แล้วกดรีเฟรช");}
  }
  root.find("input[type=search]").on("input",()=>{++revision;clearTimeout(timer);timer=setTimeout(reset,220);});
  root.find("[data-sort]").on("click",()=>{ascending=!ascending;reset();});
  root.find("[data-prev]").on("click",()=>{offset-=20;load();});
  root.find("[data-next]").on("click",()=>{offset+=20;load();});
  root.find("[data-refresh]").on("click",load);
  wrapper.refresh_attendance=load;
  const initial=frappe.defaults.get_user_default("Company");
  if(initial)company.set_value(initial);else load();
};
frappe.pages["cute-attendance"].on_page_show=wrapper=>wrapper.refresh_attendance?.();
