frappe.pages["cute-dashboard"].on_page_load = wrapper => {
  const page=frappe.ui.make_app_page({parent:wrapper,title:__("หน้าหลัก"),single_column:true});
  const root=$('<main class="cute-procurement cp-home">').appendTo(page.main);
  root.html(`<header class="cp-intro"><div><h2>ภาพรวมธุรกิจ</h2><p>ดูงานสำคัญก่อน แล้วค่อยเปิดรายละเอียดของแต่ละพื้นที่ทำงาน</p></div><button data-refresh class="cp-button cp-secondary">รีเฟรช</button></header>
    <section class="cp-filter-card"><div class="cp-filters"><div data-company></div><label class="cp-select-field">ช่วงยอดขายและยอดซื้อ<select class="cp-view"><option value="7">7 วัน</option><option value="30" selected>30 วัน</option><option value="90">90 วัน</option><option value="365">365 วัน</option></select></label></div></section>
    <section><h3>ตัวเลขสำคัญ</h3><div class="home-grid" data-metrics></div><p class="cp-panel-empty" role="status"></p></section>
    <section><h3>พื้นที่ทำงาน</h3><div class="home-grid" data-workspaces></div></section>`);
  const workspaces=[
    ["งานขาย","Sales Order","ใบสั่งขาย"],["ฝ่ายจัดซื้อ","cute-procurement","การซื้อและการรับสินค้า"],
    ["สินค้าและคลังสินค้า","cute-inventory","สต็อกและการคืนสินค้า"],["คลังสินค้า","cute-wms","รับเข้า จัดเก็บ และจัดส่ง"],
    ["การผลิต","cute-manufacturing","แผนและคำสั่งผลิต"],["โครงการและต้นทุน","cute-projects","ติดตามโครงการ"],
    ["บริการลูกค้า","cute-service","ติดตามงานบริการ"],["บัญชี","cute-accounting","ลูกหนี้ เจ้าหนี้ และกระแสเงินสด"],
    ["รายงาน & วิเคราะห์","cute-reports","รายงานการเงิน"],["บุคคล","cute-hr","ภาพรวมพนักงาน"]
  ];
  const links=root.find("[data-workspaces]");
  for(const [label,route,detail] of workspaces){
    const custom=route.startsWith("cute-");
    if(custom?!frappe.boot.page_info?.[route]:!frappe.model.can_read(route))continue;
    const link=$("<a>",{class:"cp-panel",href:custom?"/desk/cute-erp/"+route:"/desk/sales-order"}).appendTo(links);
    $("<b>").text(__(label)).appendTo(link);
    $("<div>").text(__(detail)).appendTo(link);
  }
  if(!links.children().length)links.text(__("ไม่มีพื้นที่ทำงานที่เปิดได้ตามสิทธิ์"));
  const labels={sales:"ยอดขายก่อนภาษี",purchases:"ยอดสั่งซื้อก่อนภาษี",overdue_sales:"ใบแจ้งหนี้ขายเกินกำหนด",overdue_purchases:"ใบแจ้งหนี้ซื้อเกินกำหนด"};
  let revision=0;
  const company=frappe.ui.form.make_control({parent:root.find("[data-company]"),render_input:true,df:{
    fieldname:"company",fieldtype:"Link",options:"Company",label:__("บริษัท"),onchange:load}});
  function notice(message){root.find("[role=status]").text(__(message)).prop("hidden",!message);}
  async function load(){
    const id=++revision, selected=company.get_value(), grid=root.find("[data-metrics]").empty();
    if(!selected)return notice("เลือกบริษัทเพื่อดูข้อมูล");
    notice("กำลังโหลดข้อมูลจาก ERP");
    try {
      const {message:data}=await frappe.call({method:"cute_erp.api.dashboard.overview",args:{company:selected,days:Number(root.find("select").val())}});
      if(id!==revision)return;
      for(const [key,label] of Object.entries(labels)){
        if(!(key in data.metrics))continue;
        const card=$("<article>",{class:"cp-panel"}).text(__(label)).appendTo(grid);
        const value=data.metrics[key];
        $("<strong>").text(key.startsWith("overdue")?value+" "+__("ใบ"):format_currency(value,data.currency)).appendTo(card);
      }
      notice(grid.children().length?"":"ไม่มีตัวเลขที่แสดงได้ตามสิทธิ์");
    }catch{if(id===revision)notice("โหลดข้อมูลสรุปของบริษัทไม่สำเร็จ กรุณากดรีเฟรช");}
  }
  root.find("[data-refresh]").on("click",load);root.find("select").on("change",load);
  wrapper.refresh_dashboard=load;
  const initial=frappe.defaults.get_user_default("Company");
  if(initial)company.set_value(initial);else load();
};
frappe.pages["cute-dashboard"].on_page_show=wrapper=>wrapper.refresh_dashboard?.();
