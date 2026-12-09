# ผลตรวจขอบเขตการแสดงวันที่เป็น พ.ศ.

ตรวจวันที่ 9 ธันวาคม 2569 ใน DEV โดยอ่านซอร์สและ metadata ของไซต์ `development.localhost` เป้าหมายคือแสดงและรับวันที่เป็น พ.ศ. โดยโมเดลเอกสาร ฐานข้อมูล API และการคำนวณยังใช้ ค.ศ. งานนี้เป็นการสำรวจ ยังไม่ได้เปลี่ยนโค้ด การตั้งค่า หรือข้อมูลธุรกิจ

การทำให้เป็น พ.ศ. ครบทุกหน้าของระบบยังรับรองไม่ได้ภายใต้ข้อห้ามแก้หรือแทนที่ framework: Custom Page และ output ที่แอปเป็นเจ้าของปรับได้ แต่ Date control, Grid, Quick Entry, ตัวกรอง และหน้ามาตรฐานบางส่วนเรียก formatter/parser ของ framework โดยตรง การใส่ `app_include_js` เป็นเพียงช่องทางโหลดไฟล์ ไม่ใช่หลักฐานว่ามี extension สำหรับเปลี่ยนปฏิทินทั่วระบบ

## ขอบเขตและหลักฐาน

| รายการ | ผลตรวจ |
| --- | --- |
| แอปติดตั้งจริง | `frappe`, `erpnext`, `cute_erp` |
| เวอร์ชันซอร์ส | Frappe 16.62.2 และ ERPNext 16.62.0; revision อยู่ใน inventory |
| DEV ที่ทำงาน | Compose `erpnextworkspace_devcontainer`, service `frappe` |
| Date Format จริง | `dd-mm-yyyy`; System Settings ไม่มีตัวเลือก Buddhist calendar |
| DocType ทั้งไซต์ | 869 รายการ |
| DocType ที่ประกาศ Date/Datetime | 225 รายการ รวมตารางลูกและ DocType ระบบ |
| ฟิลด์วันที่ที่ประกาศใน metadata | Date 340 ช่อง และ Datetime 110 ช่อง |
| หน้าของ CuteERP | ตรวจซอร์ส JavaScript ทั้ง 30 หน้า |
| รายงานติดตั้ง | 203 รายการ: Script Report 188, Query Report 8, Report Builder 7; เปิดใช้ 202 และปิดใช้ 1; จับคู่ซอร์สได้ทั้งหมด |
| Print Format | 72 รายการ เปิดใช้งาน 68 รายการ; มี metadata ใน inventory แต่ยังไม่ได้ render ทุกแบบ |
| Web Form | 6 รายการ เปิดใช้งานทั้งหมด |
| การปรับแต่งในไซต์ | Client Script 0, Server Script 0; Custom Field 12 แต่ไม่มีชนิด Date/Datetime/Date Range; ไม่พบ Property Setter สำหรับ `date_format`/`formatter` |
| งานอัตโนมัติและกราฟ | Auto Email Report 0, Notification 4, Email Template 1, Dashboard Chart 50; นับ configuration เท่านั้น ไม่ส่งอีเมลหรือรันงาน |

[รายการฟอร์ม](forms.md) แสดงชื่อฟอร์มและฟิลด์ครบ 225 DocType และ [รายการรายงาน](reports.md) แสดงรายงานติดตั้งครบ 203 รายการ พร้อมที่มาซอร์ส ส่วน [inventory.json](inventory.json) เก็บ metadata และตำแหน่งบรรทัดที่เกี่ยวข้อง ไม่มีเอกสารธุรกิจ ผู้ใช้ รหัสผ่าน หรือ site configuration ลับ

จำนวน 450 ฟิลด์ไม่รวม `creation`/`modified` ที่ระบบเพิ่มโดยอัตโนมัติ, controls ใน Dialog/รายงาน/Custom Page และปีที่เก็บเป็นชื่อคอลัมน์หรือข้อความ ดังนั้นไม่ใช่จำนวนจุดที่ต้องแก้ทั้งหมด รายงานทั้ง 203 รายการเป็นรายการที่ต้องคัดกรอง ไม่ใช่ยืนยันว่าทุกรายงานมีวันที่ให้แก้ การค้นข้อความอาจพบชื่อวันที่ในตรรกะภายในและอาจไม่พบ output ที่สร้างแบบ dynamic

## ส่วนที่ต้องปรับและขอบเขตที่ห้ามเปลี่ยน

| พื้นที่ | จุดแสดงผลและรับข้อมูลที่ต้องครอบคลุม | แนวทางภายใต้ข้อห้ามแก้ framework |
| --- | --- | --- |
| ฟอร์มเอกสาร | Date, Datetime, read-only, ค่าเริ่มต้น, copy/amend และการเปิดกลับ | ตรวจ extension เป็นรายบริบท; เพิ่มข้อความ พ.ศ. ประกอบผ่าน Form API ได้ แต่ยังไม่ใช่การแทนช่องวันที่เดิมทั้งหมด |
| ตารางลูก | วันที่ในแถว, แก้ในแถว, row dialog และคัดลอกหลายแถว | Grid มีเส้นทาง formatter/control ของตัวเอง; ห้ามอ้างว่าแก้ formatter หน้าเดียวแล้วครอบคลุม |
| Dialog และ Quick Entry | สร้างใหม่, เลือกวันส่ง, กำหนดชำระ, bulk action | Dialog ของ CuteERP ปรับที่แอปได้; Dialog มาตรฐานต้องพิสูจน์ช่องทางแยก |
| DatePicker | ช่องกรอก, หัวเดือน/ปี, เลือกปี, มุมมองเดือน/ปี, Today, ล้างค่า, min/max | ใช้ options/event ที่รองรับเฉพาะ instance ได้เมื่อผ่านการตรวจ; ยังไม่พบ setting เปลี่ยน Buddhist calendar ทั่วระบบ |
| List และ Report Builder | คอลัมน์วันที่, ตัวกรอง, Between, grouping, การเรียงและ export | ใช้ formatter/config ที่รองรับในรายการที่ขยายได้; คง raw values เป็น ค.ศ.; ตัวกรองไม่ได้เปลี่ยนตาม cell formatter |
| Script/Query Report | filter, Date/Datetime cells, ชื่อช่วงปี, chart labels, tooltip, summary, drilldown | รายงานที่ CuteERP เป็นเจ้าของใช้ formatter ได้; รายงานมาตรฐานห้ามแก้ไฟล์หรือแทน registry/method; ใช้ Custom Page หรือรายงานใหม่เมื่อรองรับ |
| งบการเงิน | หัวปี/เดือน/ไตรมาส, เปรียบเทียบปี, Fiscal Year filters, ปีใน summary | เปลี่ยนเฉพาะ label; คง key ของคอลัมน์และชื่อ Fiscal Year Link เดิม |
| Dashboard และกราฟ | แกนเวลา, tooltip, ช่วงข้อมูล, ข้อความอัปเดตล่าสุด | ให้ตัวแสดงผลร่วมแปลงวันที่และเดือน/ปีที่มีความหมายชัดเจน; คงการ group/order จาก API |
| Calendar/Gantt/Activity | หัวปฏิทิน, picker, event tooltip, ช่วงงาน, วันที่เต็มใน timeline | เป็น renderer หลายชุด; ยังไม่พิสูจน์ช่องทาง Buddhist calendar ครบโดยไม่แทน framework |
| Print/PDF | ฟอร์มเอกสาร, ตารางลูก, รายงาน, หัวช่วงวันที่, footer | เพิ่ม formatter ฝั่ง Python/Jinja ในแอปและ Print Format ที่แอปเป็นเจ้าของ; ไม่แก้ template/Print Format มาตรฐาน |
| อีเมลและงานตามเวลา | วันที่ใน Notification, Email Template, แนบ PDF/รายงาน | ตรวจ template/context ฝั่งเซิร์ฟเวอร์แยกจาก JavaScript; ยังไม่ได้ตรวจเนื้อหา configuration ทั้งหมด |
| Portal/Web Form | date inputs, ตาราง, profile, task, issue และ calendar | Desk assets ไม่ครอบคลุม Web Form อัตโนมัติ; ตรวจผ่าน web assets และ customization ที่รองรับเป็นรายหน้า |
| CSV/XLSX/Data Import/Export | template, preview, ค่า Date จริงในไฟล์, import กลับ | ค่าเชื่อมต่อคง ค.ศ.; output สำหรับอ่านเป็น พ.ศ. ต้องกำหนดสัญญารูปแบบแยก ไม่สร้าง Excel serial ของปี 2569 |
| API และการคำนวณ | ตัวกรอง query, payload, route parameters, due/overdue, ledger | คง ค.ศ. ทั้งหมด; พ.ศ. ต้องถูกแปลงก่อนเข้าโมเดล ไม่ใช้ `doc_events` ไล่ลบ 543 ทุกครั้งที่ save |

ไม่เปลี่ยนชนิด Date เป็น Data/Text, schema, ledger, SQL year/grouping, เวลา/เขตเวลา, ชื่อ Fiscal Year, รหัสเอกสารหรือ naming series ที่มีเลขปี ไม่มีการแปลงข้อมูลย้อนหลัง และไม่ใช้การค้นแทนเลขปีใน DOM/ข้อความทั้งหน้า

## ผลตรวจหน้าของ CuteERP ทั้ง 30 หน้า

ตำแหน่งเต็มและบรรทัดอยู่ใน `custom_pages` ของ inventory

| หน้า | จุดที่ต้องปรับหรือรักษา |
| --- | --- |
| `cute-accounting` | วันครบกำหนด/วันที่รับจ่าย และ label กระแสเงินสดที่สร้างจาก `year-month`; คง Map key เดิม |
| `cute-attendance` | วันทำงานและเวลาเข้าออก; แยก Date/Datetime และตรวจเขตเวลา; DocType เวลาเข้างานยังไม่มีในไซต์นี้ |
| `cute-boms` | ไม่พบการแสดงวันที่โดยตรงในหน้านี้; ตรวจวันที่ในฟอร์ม BOM/รายละเอียดที่เปิดต่อ |
| `cute-buying-prices` | วันเริ่ม/สิ้นสุดราคาจาก `valid_from`/`valid_upto` และฟอร์ม Item Price |
| `cute-dashboard` | ไม่พบปีวันที่โดยตรง; จำนวน 7/30/90/365 วันเป็นระยะเวลา ไม่บวก 543; ตรวจปลายทางที่เปิดต่อ |
| `cute-delivery-notes` | ตัวกรอง From/To, วันที่รายการ, ฟอร์มใบส่งของ และเส้นทาง Print/Export |
| `cute-delivery-planning` | วันส่ง, วันครบกำหนด, `departure_time`, Dialog และฟอร์ม Delivery Trip; ตรวจชนิด field ของเวลา |
| `cute-employees` | วันเริ่มงานและฟอร์ม Employee ที่เปิดต่อ |
| `cute-hr` | มีตัวเลือกจำนวนวัน แต่ไม่มีปีให้แปลงโดยตรง; ตรวจ Employee และส่วนเสริม HR เมื่อมี |
| `cute-installments` | วันครบกำหนดสุดท้ายและ Dialog ตารางงวด; คงการเทียบ overdue และ payload ชำระเงิน |
| `cute-inventory` | ตัวกรอง/ข้อความช่วงข้อมูล, label `month/year`, รายการเคลื่อนไหวล่าสุดและ Stock Entry |
| `cute-inventory-items` | ตารางหลักไม่แสดงวันที่โดยตรง; ตรวจฟอร์ม Item/Stock Entry และ Import/Export |
| `cute-inventory-returns` | วันที่รับคืนและฟอร์ม Sales Invoice/เอกสารคืนที่เปิดต่อ |
| `cute-invoices` | วันที่เอกสาร/วันครบกำหนด และฟอร์มใบแจ้งหนี้/Payment Entry |
| `cute-journals` | วันที่รายการบัญชีและฟอร์ม Journal Entry |
| `cute-manufacturing` | label แนวโน้มที่ต่อ `month/year` ตรงจาก API และฟอร์มการผลิต |
| `cute-material-requests` | ตารางใช้ `Intl.DateTimeFormat("th-TH")` ซึ่งอาจเป็น พ.ศ. อยู่แล้ว แต่ตัวกรองใช้ Date control ของ Frappe; รวมข้อความอัปเดตล่าสุดและรายงานที่เปิดต่อ |
| `cute-payroll-runs` | วันเริ่ม/สิ้นสุดรอบเงินเดือน; Payroll Entry/Salary Slip ยังไม่มีในไซต์ ห้ามนับเป็นทดสอบผ่าน |
| `cute-people-development` | ไม่พบวันที่แสดงตรงในหน้ารวม; ตรวจรายการ/ฟอร์มปลายทาง และส่วนเสริมที่ยังไม่มี |
| `cute-procurement` | สร้าง Date controls เอง ไม่ผ่าน helper; ช่วงข้อมูล, วันในรายการ, labels เดือน/ปี และ drilldown |
| `cute-projects` | วันสิ้นสุดโครงการ, due date ในงวดชำระ, Task/Timesheet และรายงานโครงการ; อย่าจับชนิดข้อมูลจากชื่อที่ลงท้าย `_date` อย่างเดียว |
| `cute-purchase-reports` | Date controls ผ่าน helper, ช่วงข้อมูล, ตารางสรุป และลิงก์รายงาน 12 รายการ |
| `cute-reports` | สร้าง Date controls เอง; หัวคอลัมน์ใช้ `c.label` จาก server, cells/summary ที่ไม่ใช่ Currency แสดงค่าตรง ต้องรู้ชนิดและความหมายของแต่ละค่า |
| `cute-sales-forecast` | วันเริ่มพยากรณ์ในตารางและ Date control ใน Dialog; คงค่าคำนวณรอบรายสัปดาห์/เดือนเป็น ค.ศ. |
| `cute-service` | label แนวโน้ม `year-month` และช่วงข้อมูลรายงานบริการ |
| `cute-sourcing` | transaction/valid/from/to dates ในงานขอราคา/สัญญา และรายงานเปรียบเทียบราคา |
| `cute-suppliers` | timestamp อัปเดตใช้ `toLocaleString("th-TH")`; ไม่บวก 543 ซ้ำ; ฟอร์ม Supplier และเอกสารซื้อเป็นอีกขอบเขต |
| `cute-vat-invoices` | invoice date, เดือนรายงานผ่าน month picker, Dialog บันทึก และ Cute VAT Record |
| `cute-wms` | `modified` เป็น Datetime ต้องรักษาเวลา/เขตเวลา; รายงาน Stock Balance และฟอร์มคลังที่เปิดต่อ |
| `cute-work-orders` | expected delivery date และฟอร์ม Production Plan/Work Order/Job Card |

`public/js/date_fields.js` ปัจจุบันเป็น helper สร้าง Frappe Date control และจัด popup ไม่ได้แปลงปี และไม่ครอบคลุม controls ที่สร้างตรงใน `cute-procurement`, `cute-reports` หรือ Dialog พยากรณ์ ส่วน `date_fields.css` จัดรูปลักษณ์ ไม่เปลี่ยนปฏิทิน

`Cute VAT Record` มี Date สองช่องคือ `invoice_date` และ `period_start` ต้องแสดงเป็น พ.ศ. แต่การคำนวณเดือนรายงานใน Python ยังคงใช้วันที่ ค.ศ.

## รายงานที่ต้องให้ความสำคัญ

กลุ่มด้านล่างนับตาม module ของ reference DocType ไม่ใช่การรับรอง module เจ้าของรายงาน รายชื่อรายงานจริงทั้งหมดอยู่ใน reports.md และ inventory

| กลุ่ม | จำนวน | จุดตรวจหลัก |
| --- | --- | --- |
| Accounts | 59 | GL, AR/AP, Trial Balance, P&L, Balance Sheet, Cash Flow, อายุหนี้, งวดบัญชี, print/export |
| Stock | 53 | Stock Balance/Ledger, วันรับจ่าย, batch/expiry, อายุสินค้า, ช่วงและปีในกราฟ |
| Selling | 22 | ยอดขาย/คำสั่งขาย/forecast, วันส่ง, month/year trends |
| Manufacturing | 19 | แผนผลิต, วันเริ่ม/สิ้นสุด, due dates, planning charts |
| CRM | 10 | วันที่ Lead/Opportunity/กิจกรรม และช่วงวิเคราะห์ |
| Buying | 7 | analytics, transaction/delivery date, ช่วงปีและแนวโน้ม |
| Subcontracting | 6 | วันสั่ง/ส่ง/รับและตัวกรอง |
| Assets | 5 | วันซื้อ/เริ่มใช้/ค่าเสื่อมและช่วงงวด |
| Projects | 5 | วันโครงการ/Task/Timesheet และงานล่าช้า |
| Core | 5 | วันในรายงานระบบและการใช้งาน |
| Support | 4 | วันเปิด/ปิด/ครบกำหนดและ summary |
| Contacts | 2 | ตรวจว่ามีวันที่จริงหรือไม่ |
| Custom, Maintenance, Quality Management, Desk, Website, Utilities | อย่างละ 1 | ตรวจ metadata และ output ตามรายงานจริง |

รายงานที่เชื่อมจากหน้าจัดซื้อ 12 รายการ ได้แก่ Purchase Analytics, Purchase Order Analysis, Item-wise Purchase History, Requested Items to Order and Receive, Received Items To Be Billed, Billed Items To Be Received, Purchase Order Trends, Procurement Tracker, Items To Be Requested, Material Requests for which Supplier Quotations are not created, Purchase Invoice Trends และ Purchase Receipt Trends

รายงานการเงินสามตัวใน `cute-reports` เรียก `frappe.desk.query_report.run` แล้วแสดง `columns[].label` โดยตรง ขณะที่ `financial_statements.py` สร้าง label ปี/ช่วงเดือนจาก `formatdate` ฝั่ง server และ key จากปี ค.ศ. ต้องเปลี่ยนเฉพาะข้อความที่แสดง ไม่เปลี่ยน fieldname/key หรือผลรวม การตั้ง cell formatter อย่างเดียวไม่เปลี่ยน header/filter/chart/summary

## หลักฐานจากหน้าจอจริง

ตรวจผ่าน Chrome native UI หลัง browser automation host ใช้งานไม่ได้ โดยเปิดรายงานการเงินในแท็บแยก แล้วปิดแท็บตรวจและคืนแท็บเดิม

| หน้าจอ | สิ่งที่พบ | ขอบเขตหลักฐาน |
| --- | --- | --- |
| ภาพรวมสินค้าและคลัง | ช่องและข้อความช่วงข้อมูลแสดง `10-11-2026 – 09-12-2026`; แนวโน้มแสดง `11/2026`, `12/2026` | อ่านหน้าที่เปิดอยู่ ไม่เปลี่ยนตัวกรอง |
| รายงานการเงิน | ตัวกรองแสดง `01-12-2026`, `09-12-2026`; หัวคอลัมน์ P&L แสดง `2026` | โหลดหน้าในแท็บแยกสำเร็จ |
| Material Request | วันที่หลักแสดง `15-12-2026`; วันที่แถวลูกแสดง `17-12-2026` | ฟอร์มเดิมมีสถานะยังไม่บันทึก จึงอ่านอย่างเดียว ไม่ reload/แก้ไข/บันทึก |

ยังไม่ได้เปิดทุกรายงาน ทุก Print Format และทุกฟอร์ม, ไม่ได้ทดสอบการกรอก พ.ศ., การบันทึก, mobile, keyboard, screen reader, browser errors หรือการออกรายงานทุกช่องทาง งานนี้จึงไม่ใช่ผลรับรอง implementation หรือ UAT

## ข้อจำกัดของ extension และแนวทางดำเนินการ

ซอร์ส `ControlDate.format_for_input` เรียก `frappe.datetime.str_to_user`; parser ใช้เส้นทาง `eval_expression`/`user_to_str`; `ControlDatetime` และ `ControlDateRange` มีเส้นทางของตนเอง และ `make_control` เลือกคลาสจากชนิด field โดยตรง ไม่พบ setting หรือ hook เปลี่ยนปฏิทินทั่วทุก control ในเวอร์ชันที่ตรวจ

ภายใต้ข้อห้ามปัจจุบันจะไม่กำหนดทับ `frappe.datetime.*`, `frappe.form.formatters.Date/Datetime`, `frappe.ui.form.ControlDate/ControlDatetime`, prototype, control factory, standard report registry หรือใช้ DOM observer ไล่เปลี่ยนเลขปี วิธีเหล่านี้อาจอยู่ใน Custom App แต่ยังแทนพฤติกรรม framework และขัดกับขอบเขตที่ตกลง

ทางเลือกที่ทำต่อได้คือสร้าง formatter/parser ของ CuteERP สำหรับ output และ input ที่แอปควบคุม, ใช้ supported per-instance options หลังตรวจแล้ว, เพิ่ม Custom Print Format/Jinja helper และแสดง พ.ศ. ประกอบในฟอร์มมาตรฐานผ่าน Form API หาก Date control เดิมยังต้องคง ค.ศ. ทางเลือกนี้มีข้อจำกัดว่าหน้ามาตรฐานอาจเห็นทั้งสองปี ต้องแสดงชื่อศักราชชัดเจนและยังไม่ถือว่าครบทั้งระบบ

หากต้องเปลี่ยนช่องมาตรฐานทุกจุดให้รับและแสดง พ.ศ. เพียงอย่างเดียว ต้องพิสูจน์ extension ที่รองรับครบก่อน หากหาไม่ได้ให้หยุดจุดนั้นและเสนอทางเลือก ไม่ขยายไปแก้ framework โดยปริยาย

## เกณฑ์ตรวจรับเมื่อเริ่มพัฒนา

1. กำหนดปฏิทินแสดงผลแยกจาก locale และ date format; กำหนดนโยบายรับ พ.ศ./ค.ศ. ให้ชัดเจน ไม่เดาปีจากช่วงตัวเลขหรือรับปีสองหลักแบบคลุมเครือ
2. แปลงก่อนเข้าโมเดล; เลือก/กรอก `09-12-2569` ต้องส่งและเก็บ `2026-12-09` และเปิดกลับเป็น พ.ศ. ได้; เปิดบันทึกซ้ำต้องไม่ลบ 543 ซ้ำ
3. ทดสอบวันที่ว่าง/ผิด, Today, keyboard, min/max, เลือกเดือน/ปี, 29 กุมภาพันธ์ โดยตรวจ leap year หลังแปลง, สิ้นปี และช่วงข้ามปี
4. Date ต้องไม่เลื่อนวันจาก timezone; Datetime ต้องรักษาพฤติกรรมเขตเวลาของ Frappe และเวลาเดิม
5. ตรวจ Form/Grid/Dialog/Quick Entry/List/Report Builder/Query Report แยก รวม filters/header/chart/summary/print/export และ drilldown
6. ยืนยัน raw report keys, SQL grouping, ledger, Fiscal Year links, document identifiers, API และ import/export มาตรฐานคงเดิม
7. ตรวจสิทธิ์บริษัท/ไซต์, document lifecycle และ responsive ทุกขนาดตามมาตรฐานโครงการ พร้อมผลผ่าน/ไม่ผ่าน/ข้าม/ยังไม่ยืนยันจริง
8. สวิตช์ปิดต้องคืนการแสดงผลเดิมได้โดยไม่ migrate วันที่; ไม่มีการแก้ข้อมูลย้อนหลัง ทดสอบตาม DEV → UAT → PROD และไม่ deploy จากผล audit นี้

## การตรวจความปลอดภัยของงานสำรวจ

อ่าน metadata ด้วยคำสั่งใน DEV และ rollback transaction ก่อนปิด connection ไม่มีการเรียกเขียนเอกสาร ไม่มี permission bypass ใน business flow และไม่มีการใช้ข้อมูล PROD

ก่อนตรวจพบไฟล์ผู้ใช้ `docs/standards/image.png` ที่ยังไม่ track และการแก้เดิม `frappe/islands/yarn.lock`; ERPNext core สะอาด งานนี้ไม่แก้หรือ revert รายการเหล่านี้ ผลหลังตรวจต้องมีเฉพาะเอกสาร audit เพิ่มเติมนอกเหนือ baseline เดิม

| การตรวจ | สถานะ | ผล |
| --- | --- | --- |
| Metadata และรายการซอร์ส | ผ่าน | ตรวจจำนวนฟิลด์ 450 ช่อง, DocType ที่เกี่ยวข้อง 225, ชื่อรายงานไม่ซ้ำ 203 และ source match 203 |
| เอกสาร | ผ่าน | JSON อ่านกลับได้; ตรวจลิงก์ภายในทุกลิงก์และ whitespace ในไฟล์ที่เพิ่ม |
| Core protection | ผ่าน | Git status หลังตรวจตรง baseline เดิมของ Frappe/ERPNext; เพิ่มเฉพาะเอกสารผลตรวจใน root repository |
| หน้าจอตัวอย่าง | ผ่านเฉพาะการสำรวจ | พบ ค.ศ. ในฟอร์มหลัก/ตารางลูก, ภาพรวมคลัง และ filter/header ของรายงานการเงินจริง |
| ทดสอบการแปลงและบันทึก พ.ศ. | ยังไม่ยืนยัน | ยังไม่มี implementation |
| ทุกฟอร์ม/รายงาน/Print Format บน browser, responsive, accessibility, permissions และ regression | ยังไม่ยืนยัน | รายการซอร์สครบตามขอบเขตที่ระบุ แต่ไม่ได้รันทุกรายการ |
| Build, migration, deploy และ UAT | ข้าม | ไม่จำเป็นสำหรับงานสำรวจและเอกสาร; ไม่มีการปล่อยระบบ |

อ่านช่องทางขยายประกอบกับ [เอกสาร Hooks ทางการ](https://docs.frappe.io/framework/user/en/python-api/hooks) และยืนยันพฤติกรรมจากซอร์สที่ติดตั้งจริง: `form/controls/date.js`, `datetime.js`, `date_range.js`, `control.js`, `utils/datetime.js`, `form/formatters.js`, `views/reports/query_report.js`, `utils/formatters.py`, `utils/jinja.py` และ `erpnext/accounts/report/financial_statements.py` ไม่มีการอนุมานว่า hook โหลด asset จะเปลี่ยนทุก renderer ได้
