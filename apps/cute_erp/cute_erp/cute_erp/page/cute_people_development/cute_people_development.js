frappe.pages["cute-people-development"].on_page_load = wrapper => {
  const page=frappe.ui.make_app_page({parent:wrapper,title:__("พัฒนาบุคลากร"),single_column:true});
  const root=$('<main class="cute-procurement cp-development">').appendTo(page.main);
  const tabs=["การอบรม","ตารางทักษะ","ข้อร้องเรียน","เอกสารบุคคล","ภาพรวมตัวชี้วัดบุคคล"];
  const sections=[
    [["Training Program","หลักสูตรอบรม"],["Training Event","รอบอบรม"],["Training Result","ผลการอบรม"],["Training Feedback","ความเห็นต่อการอบรม"]],
    [["Skill","จัดการทักษะ"],["Employee Skill Map","ทักษะของพนักงาน"]],
    [["Employee Grievance","เรื่องร้องเรียน"]]
  ];
  const labels={Active:"ใช้งานอยู่",Inactive:"ไม่ใช้งาน",Suspended:"พักงาน",Left:"พ้นสภาพ"};
  root.html(`<header class="cp-intro"><h2>พัฒนาบุคลากร</h2><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button></header>
    <section class="cp-filter-card"><div class="cp-filters"><div data-company></div></div></section>
    <nav class="cp-tabs" aria-label="พัฒนาบุคลากร"></nav><section class="cp-list-card"><div class="cp-list-heading"><h3></h3></div>
    <div class="development-actions"></div><p role="status" class="cp-panel-empty"></p><div class="cp-table-scroll"></div></section>`);
  let tab=0,data,revision=0,message="";
  const company=frappe.ui.form.make_control({parent:root.find("[data-company]"),render_input:true,df:{
    fieldname:"company",label:__("บริษัทปัจจุบัน"),fieldtype:"Link",options:"Company",onchange:load}});
  function table(headers,rows){
    const grid=$("<table>").appendTo(root.find(".cp-table-scroll"));
    const head=$("<tr>").appendTo($("<thead>").appendTo(grid));
    headers.forEach(label=>$("<th>",{scope:"col",text:__(label)}).appendTo(head));
    const body=$("<tbody>").appendTo(grid);
    for(const row of rows){const tr=$("<tr>").appendTo(body);row.forEach(value=>$("<td>").text(value).appendTo(tr));}
  }
  function render(){
    const actions=root.find(".development-actions").empty();
    root.find(".cp-table-scroll").empty();
    root.find("h3").text(__(tabs[tab]));
    root.find("[data-tab]").each((_,el)=>$(el).attr("aria-pressed",String(Number(el.dataset.tab)===tab)).attr("aria-selected",String(Number(el.dataset.tab)===tab)));
    let note=message;
    if(data && sections[tab]){
      for(const [dt,label] of sections[tab]){
        const scope=data.modules[dt];
        if(scope==="company" || scope==="list")
          $("<button>",{class:"cp-button cp-secondary",text:__(label)}).appendTo(actions).on("click",()=>{
            if(scope==="company")frappe.set_route("List",dt,{company:company.get_value()});
            else frappe.set_route("List",dt);
          });
      }
      if(!actions.children().length)note=sections[tab].every(([dt])=>data.modules[dt]==="missing")?"ไซต์นี้ยังไม่มีโมดูล "+tabs[tab]+" (HRMS)":"ไม่มีสิทธิ์เปิดรายการในส่วนนี้";
      if(tab===1 && data.departments?.length)table(["แผนก","พนักงานที่ทำงานอยู่"],data.departments.map(r=>[r.department || __("ไม่ระบุแผนก"),r.count]));
    }else if(data && tab===3){
      note="เลือกพนักงานเพื่อเปิดเอกสารแนบในแฟ้มพนักงาน";
      $("<a>",{class:"cp-button cp-secondary",text:__("เปิดทะเบียนพนักงาน"),href:"/desk/cute-erp/cute-employees?"+new URLSearchParams({company:company.get_value()})}).appendTo(actions);
    }else if(data){
      table(["สถานะพนักงาน","จำนวนพนักงาน"],[...data.statuses.map(r=>[__(labels[r.status] || r.status),r.count]),[__("พนักงานทั้งหมด"),data.statuses.reduce((n,r)=>n+Number(r.count),0)]]);
      if(!data.statuses.length)note="ยังไม่มีข้อมูลพนักงาน";
    }
    root.find("[role=status]").text(__(note)).prop("hidden",!note);
  }
  async function load(){
    const id=++revision,selected=company.get_value();data=null;message=selected?"กำลังโหลดข้อมูล":"เลือกบริษัทเพื่อดูข้อมูล";render();
    if(!selected)return;
    try{
      const response=await frappe.call({method:"cute_erp.api.hr.development",args:{company:selected}});
      if(id!==revision)return;
      data=response.message;message="";
    }catch{if(id!==revision)return;message="โหลดข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แล้วกดรีเฟรช";}
    render();
  }
  tabs.forEach((label,index)=>$("<button>",{"data-tab":index,text:__(label)}).appendTo(root.find("nav")).on("click",()=>{tab=index;render();}));
  root.find("[data-refresh]").on("click",load);
  const initial=frappe.defaults.get_user_default("Company");
  if(initial)company.set_value(initial);else load();
};
