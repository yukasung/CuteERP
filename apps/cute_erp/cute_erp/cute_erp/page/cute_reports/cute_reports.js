frappe.pages["cute-reports"].on_page_load = wrapper => {
  const page = frappe.ui.make_app_page({parent: wrapper, title: __("รายงาน & วิเคราะห์"), single_column: true});
  const reports = new Map([
    ["Profit and Loss Statement", "งบกำไรขาดทุน"],
    ["Balance Sheet", "งบแสดงฐานะการเงิน"],
    ["Cash Flow", "กระแสเงินสด"]
  ]);
  const root = $('<main class="cute-procurement cp-reports">').appendTo(page.main);
  root.html(`<header class="cp-intro"><h2>รายงานการเงิน</h2><div class="cp-actions"><button class="cp-button cp-secondary" data-refresh>รีเฟรช</button><button class="cp-button cp-primary" data-open>เปิดรายงานฉบับเต็ม</button></div></header>
    <nav class="cp-tabs" aria-label="งบการเงิน"></nav>
    <section class="cp-filter-card"><div class="cp-filters"></div></section>
    <section class="report-summary"></section><section class="cp-list-card"><div class="cp-list-heading"><h3></h3></div><div class="cp-table-scroll"><table><thead></thead><tbody></tbody></table></div><p class="cp-panel-empty" role="status"></p></section>`);
  let selected = reports.keys().next().value, request = 0, initialized = false;
  const controls = {};
  for (const [key,label,type] of [["company","บริษัท","Link"],["period_start_date","ตั้งแต่วันที่","Date"],["period_end_date","ถึงวันที่","Date"]]) {
    controls[key] = frappe.ui.form.make_control({parent:$("<div>").attr(key==="company"?{"data-company":""}:{}).appendTo(root.find(".cp-filters")),render_input:true,
      df:{fieldname:key,label:__(label),fieldtype:type,options:type==="Link"?"Company":undefined,onchange:()=>{if(initialized) load();}}});
  }
  function filters() {
    return {...Object.fromEntries(Object.entries(controls).map(([key,control])=>[key,control.get_value()])),
      filter_based_on:"Date Range",periodicity:"Yearly",accumulated_values:selected==="Balance Sheet"?1:0};
  }
  function notice(message) {root.find("[role=status]").text(__(message)).prop("hidden",!message);}
  async function load() {
    const id=++request, values=filters();
    root.find("thead,tbody,.report-summary").empty();
    root.find("h3").text(__(reports.get(selected)));
    root.find("[data-report]").each((_,button)=>button.setAttribute("aria-selected",String(button.dataset.report===selected)));
    const valid=values.company && values.period_start_date && values.period_end_date && values.period_start_date<=values.period_end_date;
    root.find("[data-open]").prop("disabled",!valid);
    if(!valid) return notice("เลือกบริษัทและช่วงวันที่ให้ถูกต้อง");
    notice("กำลังโหลดรายงาน");
    try {
      const {message:data}=await frappe.call({method:"frappe.desk.query_report.run",args:{report_name:selected,filters:values}});
      if(id!==request) return;
      if(data.prepared_report) return notice("เปิดรายงานฉบับเต็มเพื่อดูผลรายงานที่จัดเตรียมไว้");
      const columns=data.columns.filter(c=>!c.hidden && c.fieldname!=="currency");
      const rows=(data.result || []).filter(row=>columns.some(c=>row[c.fieldname]!=null && row[c.fieldname]!==""));
      if(!rows.length) return notice("ยังไม่มีข้อมูลรายงานในช่วงเวลานี้");
      notice("");
      const head=$("<tr>").appendTo(root.find("thead"));
      columns.forEach(c=>$("<th>",{scope:"col",text:__(c.label)}).appendTo(head));
      for(const row of rows) {
        const tr=$("<tr>").appendTo(root.find("tbody"));
        for(const col of columns) {
          const value=row[col.fieldname], money=col.fieldtype==="Currency";
          $("<td>").toggleClass("report-amount",money).text(value==null?"":money?format_currency(value,row.currency):value).appendTo(tr);
        }
      }
      for(const item of data.report_summary || []) {
        if(item.value==null || !item.label) continue;
        const card=$('<article class="cp-panel">').text(__(item.label)).appendTo(root.find(".report-summary"));
        $("<strong>").text(item.datatype==="Currency"?format_currency(item.value,item.currency):item.value).appendTo(card);
      }
    } catch {if(id===request) notice("โหลดรายงานไม่สำเร็จ กรุณาตรวจสอบสิทธิ์และตัวกรอง แล้วกดรีเฟรช");}
  }
  for(const [name,label] of reports) $("<button>",{text:__(label),"data-report":name}).appendTo(root.find("nav")).on("click",()=>{selected=name;load();});
  root.find("[data-refresh]").on("click",load);
  root.find("[data-open]").on("click",()=>frappe.set_route("query-report",selected,filters()));
  const today=frappe.datetime.get_today();
  Promise.all([controls.company.set_value(cute_erp.company_default() || ""),
    controls.period_start_date.set_value(today.slice(0,7)+"-01"),controls.period_end_date.set_value(today)])
    .then(()=>{initialized=true;load();});
};
