frappe.pages["cute-employees"].on_page_load = wrapper => {
  const page=frappe.ui.make_app_page({parent:wrapper,title:__("ทะเบียนพนักงาน"),single_column:true});
  const root=$('<main class="cute-procurement cp-employees">').appendTo(page.main);
  root.html(`<header class="cp-intro"><h2>ทะเบียนพนักงาน</h2><div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></div></header>
    <section class="cp-filter-card"><div class="cp-filters"><div data-company></div></div></section>
    <section class="cp-list-card"><div class="cp-list-heading"><h3>พนักงาน</h3><label class="cp-search">${frappe.utils.icon("search","sm")}<input type="search" maxlength="140" aria-label="ค้นหาพนักงาน" placeholder="ค้นหาพนักงาน..."></label></div>
    <div class="cp-table-scroll"><table><thead><tr><th><button data-sort="name">รหัส ↕</button></th><th>ชื่อ-นามสกุล</th><th>ตำแหน่ง</th><th>แผนก</th><th><button data-sort="date_of_joining">วันที่เริ่มงาน ↕</button></th><th>สถานะ</th><th>บัญชีเข้าใช้</th></tr></thead><tbody></tbody></table></div><p role="status" class="cp-panel-empty"></p>
    <footer class="cp-pagination"><span data-range></span><div><button class="cp-button cp-secondary" data-prev>ก่อนหน้า</button><button class="cp-button cp-secondary" data-next>ถัดไป</button></div></footer></section>`);
  let offset=0,revision=0,timer,sort="name",direction="asc";
  const status={Active:"ใช้งานอยู่",Inactive:"ไม่ใช้งาน",Suspended:"พักงาน",Left:"พ้นสภาพ"};
  const company=frappe.ui.form.make_control({parent:root.find("[data-company]"),render_input:true,df:{
    fieldname:"company",fieldtype:"Link",options:"Company",label:__("บริษัท"),onchange:reset}});
  if(frappe.model.can_create("Employee")) $("<button>",{class:"cp-button cp-primary",text:__("เพิ่มพนักงาน")})
    .appendTo(root.find(".cp-actions")).on("click",()=>frappe.new_doc("Employee",{company:company.get_value()}));
  function notice(message){root.find("[role=status]").text(__(message)).prop("hidden",!message);}
  function reset(){offset=0;return load();}
  async function load(){
    const id=++revision, selected=company.get_value(),term=root.find("input[type=search]").val().trim();
    root.find("tbody,[data-range]").empty();
    root.find("[data-prev],[data-next]").prop("disabled",true);
    root.find("[data-sort]").each((_,el)=>$(el).parent().attr("aria-sort",el.dataset.sort===sort?(direction==="asc"?"ascending":"descending"):"none"));
    if(!selected)return notice("เลือกบริษัทเพื่อดูทะเบียนพนักงาน");
    notice("กำลังโหลดข้อมูลพนักงาน");
    try {
      const {message:rows}=await frappe.call({method:"frappe.client.get_list",args:{doctype:"Employee",
        fields:["name","employee_name","designation","department","date_of_joining","status","user_id"],
        filters:{company:selected},or_filters:term?["name","employee_name","designation","department"].map(f=>[f,"like","%"+term+"%"]):[],
        order_by:sort+" "+direction+(sort==="name"?"":", name asc"),limit_start:offset,limit_page_length:21}});
      if(id!==revision)return;
      if(!rows.length && offset)return reset();
      notice(rows.length?"":term?"ไม่พบพนักงานตามคำค้น":"ยังไม่มีข้อมูลพนักงาน");
      for(const row of rows.slice(0,20)){
        const tr=$("<tr>").appendTo(root.find("tbody"));
        const href="/desk/employee/"+encodeURIComponent(row.name);
        $("<a>",{href,text:row.name}).appendTo($("<td>").appendTo(tr));
        const name=$("<td>").appendTo(tr);
        $("<span>",{class:"employee-avatar","aria-hidden":"true",text:(row.employee_name || row.name).slice(0,1)}).appendTo(name);
        $("<a>",{href,text:row.employee_name || row.name}).appendTo(name);
        for(const value of [row.designation,row.department,row.date_of_joining && frappe.datetime.str_to_user(row.date_of_joining),status[row.status] || row.status,
          "user_id" in row?(row.user_id?"บัญชีเชื่อมแล้ว":"ยังไม่มีบัญชี"):"—"]) $("<td>").text(value || "—").appendTo(tr);
      }
      root.find("[data-range]").text(rows.length?`แสดง ${offset+1}–${offset+Math.min(20,rows.length)} รายการ`:"0 รายการ");
      root.find("[data-prev]").prop("disabled",offset===0);root.find("[data-next]").prop("disabled",rows.length<=20);
    } catch {if(id===revision)notice("โหลดข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แล้วกดรีเฟรช");}
  }
  root.find("[data-sort]").on("click",function(){direction=this.dataset.sort===sort && direction==="asc"?"desc":"asc";sort=this.dataset.sort;reset();});
  root.find("input[type=search]").on("input",()=>{++revision;clearTimeout(timer);timer=setTimeout(reset,200);});
  root.find("[data-prev]").on("click",()=>{offset-=20;load();});
  root.find("[data-next]").on("click",()=>{offset+=20;load();});
  root.find("[data-refresh]").on("click",load);
  wrapper.refresh_employees=load;
  const initial=new URLSearchParams(location.search).get("company") || frappe.defaults.get_user_default("Company");
  if(initial)company.set_value(initial);else load();
};
frappe.pages["cute-employees"].on_page_show=wrapper=>wrapper.refresh_employees?.();
