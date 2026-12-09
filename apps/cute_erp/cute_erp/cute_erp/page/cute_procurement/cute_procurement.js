/* App-owned Desk page. Standard ERPNext forms remain responsible for all writes. */
(function () {
  const escape = (value) => frappe.utils.escape_html(String(value ?? ""));
  const text = (value) => escape(__(value));
  const types = { orders: "Purchase Order", receipts: "Purchase Receipt" };
  const cards = [
    ["total_orders", "Purchase Orders", "orders", "all"],
    ["order_value", "Submitted PO value", "orders", "all"],
    ["invoices", "Purchase invoices", "invoices", "all"],
    ["payable", "Outstanding payables", "invoices", "all"],
    ["suppliers", "Vendors", "suppliers", "all"],
    ["posted_receipts", "Goods received", "receipts", "posted"],
  ];
  const destinations = {
    requests: [
      "คำขอซื้อ",
      "/desk/cute-erp/cute-material-requests",
    ],
    matching: [
      "ตรวจ 3-Way Match",
      "/desk/query-report/Purchase Order Analysis",
    ],
    returns: ["ส่งคืนผู้ขาย", "/desk/purchase-receipt?is_return=1"],
    suppliers: ["ผู้ขาย", "/desk/cute-erp/cute-suppliers"],
    reports: ["รายงานจัดซื้อ", "/desk/cute-erp/cute-purchase-reports"],
    invoices: ["ใบแจ้งหนี้ซื้อ", "/desk/purchase-invoice"],
    sourcing: ["จัดหาและขอราคา", "/desk/cute-erp/cute-sourcing"],
    payments: ["การจ่ายเงิน / AP", "/desk/payment-entry?payment_type=Pay"],
  };
  function link(key, label) {
    const [title, url] = destinations[key];
    return `<a class="cp-text-button" href="${url}">${text(
      label || title
    )}</a>`;
  }
  function panel(title, description, content, action = "") {
    return `<section class="cp-panel"><header class="cp-panel-heading"><div><h3>${text(
      title
    )}</h3><p>${text(
      description
    )}</p></div>${action}</header>${content}</section>`;
  }
  const viewLabels = {
    all: "All documents",
    posted: "Submitted receipts",
    draft: "Draft",
    pending: "Awaiting receipt",
    overdue: "Overdue receipts",
  };
  const statusColors = {
    Draft: "gray",
    "On Hold": "amber",
    "To Receive": "blue",
    "To Receive and Bill": "blue",
    "To Pay": "violet",
    "To Bill": "violet",
    Completed: "green",
    Cancelled: "red",
    Closed: "gray",
    Delivered: "green",
    "Partly Billed": "violet",
  };

  class ProcurementOverview {
    constructor(wrapper) {
      this.page = frappe.ui.make_app_page({
        parent: wrapper,
        title: __("Purchasing and Receiving"),
        single_column: true,
      });
      this.rangePreset = "180";
      this.state = {
        section: "overview",
        kind: "orders",
        view: "pending",
        page: 1,
        page_length: 20,
        search: "",
      };
      this.serial = 0;
      this.settingFilters = true;
      this.root = $('<div class="cute-procurement"></div>').appendTo(
        this.page.main
      );
      this.build();
      this.settingFilters = false;
    }

    build() {
      this.root.html(`
        <header class="cp-intro">
          <div><h2>${text("Purchase overview")}</h2>
            <p>${text(
              "Track purchase orders and incoming goods that need your attention."
            )}</p></div>
          <div class="cp-actions">
            <span class="cp-updated"></span>
            <button type="button" class="cp-button cp-secondary cp-refresh" data-action="refresh" aria-label="${text(
              "Refresh"
            )}" title="${text("Refresh")}">${frappe.utils.icon(
        "refresh",
        "sm"
      )}</button>
            <button type="button" class="cp-button cp-primary" data-action="create" disabled>${text(
              "Create purchase order"
            )}</button>
          </div>
        </header>
        <div class="cp-tabs" role="tablist" aria-label="${text(
          "Purchasing navigation"
        )}">
          <button type="button" id="cp-tab-overview" role="tab" aria-controls="cp-overview" data-kind="overview">${text(
            "Overview"
          )}</button>
          ${link(
            "requests"
          )}<button type="button" id="cp-tab-orders" role="tab" aria-controls="cp-documents" data-kind="orders">${text(
        "Purchase Orders"
      )}</button>
          <button type="button" id="cp-tab-receipts" role="tab" aria-controls="cp-documents" data-kind="receipts">${text(
            "Receiving goods"
          )}</button>
          ${["matching", "returns", "suppliers", "reports"]
            .map((key) => link(key))
            .join("")}
        </div>
        <div class="cp-related"><span>งานที่เปิดเป็นหน้าแยก</span><nav>${[
          "sourcing",
          "invoices",
          "payments",
        ]
          .map((key) => link(key))
          .join("")}</nav></div>
        <div class="cp-page-notice" role="alert" hidden></div>
        <section class="cp-filter-card" aria-label="${text(
          "Filter purchasing data"
        )}">
          <div class="cp-range-heading"><span>${text(
            "Reporting period"
          )} <strong class="cp-period"></strong></span>
            <div class="cp-date-presets" role="group" aria-label="${text(
              "Choose date range"
            )}">
              ${[
                ["30", "30 days"],
                ["90", "90 days"],
                ["180", "6 months"],
                ["365", "12 months"],
                ["custom", "Custom"],
              ]
                .map(
                  ([days, label]) =>
                    `<button type="button" data-days="${days}" aria-pressed="${
                      days === "180"
                    }">${text(label)}</button>`
                )
                .join("")}
            </div>
          </div>
          <details><summary>ตัวกรองเพิ่มเติม</summary><div class="cp-filters"><div data-field="company"></div><div data-field="supplier"></div><div data-field="from_date"></div><div data-field="to_date"></div></div>
          <div class="cp-filter-foot"><span>${text(
            "Summary cards follow the company, supplier and document-date filters."
          )}</span>
            <button class="cp-text-button" type="button" data-action="clear">${text(
              "Clear optional filters"
            )}</button></div></details>
        </section>
        <div id="cp-overview" class="cp-overview" role="tabpanel" aria-labelledby="cp-tab-overview" tabindex="0">
          <div class="cp-report-link">${link(
            "reports",
            "ดูรายงานจัดซื้อ"
          )}</div><section class="cp-metrics" aria-label="${text(
        "Purchasing summary"
      )}">
            ${cards
              .map(
                ([
                  key,
                  label,
                  kind,
                  view,
                ]) => `<button type="button" class="cp-metric" data-card="${key}" data-kind="${kind}" data-view="${view}" disabled>
              <span class="cp-metric-label">${text(
                label
              )}</span><span class="cp-metric-value" data-count="${key}">—</span>
              <span class="cp-metric-hint" data-hint="${key}"></span></button>`
              )
              .join("")}
          </section>
          <div class="cp-dashboard-grid">
            ${panel(
              "แนวโน้มการใช้จ่าย",
              "ยอดใบแจ้งหนี้ซื้อตามช่วงข้อมูลที่เลือกจากข้อมูลที่โหลดได้",
              '<div data-finance="trend"></div>'
            )}
            <section class="cp-panel">
              <header class="cp-panel-heading"><div><h3>${text(
                "Purchase order status"
              )}</h3><p>${text(
        "Purchase orders grouped by their current status."
      )}</p></div>
                <button type="button" class="cp-text-button" data-queue-kind="orders" data-queue-view="all">${text(
                  "View orders"
                )}</button></header>
              <div class="cp-status-distribution"></div>
            </section>
          </div><div class="cp-dashboard-grid cp-equal">
          ${panel(
            "สถานะเจ้าหนี้ผู้ขาย",
            "จำนวนใบแจ้งหนี้ซื้อแยกตามสถานะ",
            '<div data-finance="invoice_status"></div>',
            link("invoices", "ดูใบแจ้งหนี้ซื้อ")
          )}
          ${panel(
            "ผู้ขายตามมูลค่าซื้อ",
            "เรียงตามยอดใบแจ้งหนี้ซื้อที่ส่งแล้ว",
            '<div data-finance="top_suppliers"></div>',
            link("suppliers", "ดูผู้ขายทั้งหมด")
          )}
          </div><div class="cp-dashboard-grid cp-equal">
            <section class="cp-panel">
              <header class="cp-panel-heading"><div><h3>${text(
                "Needs your attention"
              )}</h3><p>${text(
        "Outstanding work that may delay receiving goods."
      )}</p></div>${link("invoices", "เปิดงานเจ้าหนี้")}</header>
              <div class="cp-followup-list"></div>
            </section>
          <section class="cp-panel cp-recent">
            <header class="cp-panel-heading"><div><h3>${text(
              "Recent purchasing activity"
            )}</h3><p>${text(
        "Recently updated purchase orders and receiving documents."
      )}</p></div>
              <button type="button" class="cp-text-button" data-queue-kind="orders" data-queue-view="all">${text(
                "Open purchase documents"
              )} <span aria-hidden="true">↗</span></button></header>
            <div class="cp-recent-list"></div>
          </section></div>
        </div>
        <section class="cp-list-card" id="cp-documents" role="tabpanel" aria-labelledby="cp-tab-orders" tabindex="0" hidden>
          <div class="cp-list-heading"><div><h3 class="cp-queue-title">${text(
            "Purchase Orders"
          )}</h3><p>${text(
        "Open an existing document to continue in ERPNext."
      )}</p></div>
            <button type="button" class="cp-text-button" data-action="view-native">${text(
              "Open native list"
            )} <span aria-hidden="true">↗</span></button></div>
          <div class="cp-table-tools"><label class="cp-search"><span class="sr-only">${text(
            "Search document number or supplier"
          )}</span>${frappe.utils.icon(
        "search",
        "sm"
      )}<input type="search" maxlength="140" placeholder="${text(
        "Search document number or supplier"
      )}"></label>
            <label class="cp-view-label">${text(
              "Show"
            )}<select class="cp-view"></select></label></div>
          <div class="cp-message" role="status"></div><div class="cp-table-scroll" hidden></div>
          <footer class="cp-pagination"><span class="cp-result-count" aria-live="polite"></span><div>
            <button type="button" class="cp-button cp-secondary" data-action="previous" disabled>${text(
              "Previous"
            )}</button>
            <button type="button" class="cp-button cp-secondary" data-action="next" disabled>${text(
              "Next"
            )}</button></div></footer>
        </section>
        <p class="cp-note">${text(
          "Overdue means at least one outstanding item is past its required date. Direct supplier deliveries and returns are excluded."
        )}</p>
      `);
      this.controls = {};
      const initialEnd = frappe.datetime.get_today();
      for (const [fieldname, label, fieldtype, options] of [
        ["company", "Company", "Link", "Company"],
        ["supplier", "Supplier", "Link", "Supplier"],
        ["from_date", "From document date", "Date"],
        ["to_date", "To document date", "Date"],
      ]) {
        this.controls[fieldname] = frappe.ui.form.make_control({
          parent: this.root.find(`[data-field="${fieldname}"]`),
          render_input: true,
          df: {
            fieldname,
            label: __(label),
            fieldtype,
            options,
            default:
              fieldname === "from_date"
                ? frappe.datetime.add_days(initialEnd, -179)
                : fieldname === "to_date"
                ? initialEnd
                : undefined,
            reqd: fieldname === "company",
            onchange: () => {
              if (!this.settingFilters) {
                if (fieldtype === "Date") {
                  this.rangePreset = "custom";
                  this.syncRangePreset();
                }
                this.reloadFirstPage();
              }
            },
          },
        });
      }
      if (frappe.boot.cute_single_company) this.controls.company.set_input(frappe.boot.cute_single_company);
      this.root.on("click", "[data-action]", (event) => {
        const action = event.currentTarget.dataset.action;
        if (action === "refresh") this.load();
        if (action === "clear") this.clearFilters();
        if (action === "view-native")
          frappe.set_route("List", types[this.state.kind]);
        if (
          action === "create" &&
          this.permissions?.[this.state.kind]?.create
        ) {
          const company = this.controls.company.get_value();
          const supplier = this.controls.supplier.get_value();
          const values = Object.assign(
            {},
            company ? { company } : {},
            supplier ? { supplier } : {}
          );
          frappe.new_doc(types[this.state.kind], values);
        }
        if (action === "previous" || action === "next") {
          this.state.page += action === "next" ? 1 : -1;
          this.load();
        }
      });
      this.root.on("click", ".cp-metric", (event) => {
        if (destinations[event.currentTarget.dataset.kind]) {
          frappe.set_route(
            "List",
            event.currentTarget.dataset.kind === "suppliers"
              ? "Supplier"
              : "Purchase Invoice"
          );
          return;
        }
        this.openView(
          event.currentTarget.dataset.kind,
          event.currentTarget.dataset.view
        );
      });
      this.root.on("click", "[data-queue-kind]", (event) => {
        this.openView(
          event.currentTarget.dataset.queueKind,
          event.currentTarget.dataset.queueView
        );
      });
      this.root.on("click", "[data-days]", (event) =>
        this.setDateRange(event.currentTarget.dataset.days)
      );
      this.root.on("click", ".cp-tabs button", (event) =>
        this.selectTab(event.currentTarget.dataset.kind)
      );
      this.root.on("keydown", ".cp-tabs button", (event) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const tabs = this.root
            .find(".cp-tabs button:not(:disabled)")
            .toArray();
          const current = tabs.indexOf(event.currentTarget);
          const index =
            event.key === "Home"
              ? 0
              : event.key === "End"
              ? tabs.length - 1
              : (current + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) %
                tabs.length;
          tabs[index]?.focus();
          if (tabs[index]) this.selectTab(tabs[index].dataset.kind);
        }
      });
      this.root.on("change", ".cp-view", (event) => {
        this.state.view = event.target.value;
        this.reloadFirstPage();
      });
      this.root.on("input", ".cp-search input", (event) => {
        this.state.search = event.target.value;
        // Invalidate pending results immediately, before the debounce expires.
        this.serial++;
        this.setLoading();
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.reloadFirstPage(), 300);
      });
      this.syncTab();
    }

    selectTab(kind) {
      if (kind === "overview") {
        this.state.kind = "orders";
        this.state.view = "all";
        this.state.section = "overview";
        this.load();
      } else this.openView(kind, kind === "orders" ? "pending" : "all");
    }

    openView(kind, view) {
      this.state.section = "documents";
      this.state.kind = kind;
      this.state.view = view;
      this.state.search = "";
      this.root.find(".cp-search input").val("");
      this.reloadFirstPage();
    }

    syncRangePreset() {
      this.root.find("[data-days]").each((_, button) => {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.days === this.rangePreset)
        );
      });
    }

    async setDateRange(preset) {
      this.rangePreset = preset;
      this.syncRangePreset();
      if (preset === "custom") {
        this.root.find(".cp-filter-card details").prop("open", true);
        this.controls.from_date.$input?.focus();
        return;
      }
      this.serial++;
      this.setLoading();
      this.settingFilters = true;
      try {
        const to = this.siteToday || frappe.datetime.get_today();
        const from =
          preset === "all"
            ? ""
            : frappe.datetime.add_days(to, -Number(preset) + 1);
        await Promise.all([
          this.controls.from_date.set_value(from),
          this.controls.to_date.set_value(preset === "all" ? "" : to),
        ]);
      } finally {
        this.settingFilters = false;
      }
      this.reloadFirstPage();
    }

    syncTab() {
      const overview = this.state.section === "overview";
      this.root
        .find(".cp-intro h2")
        .text(
          __(
            overview
              ? "Purchase overview"
              : this.state.kind === "orders"
              ? "Purchase Orders"
              : "Receiving goods"
          )
        );
      this.root
        .find(".cp-intro p")
        .text(
          __(
            overview
              ? "Track purchase orders and incoming goods that need your attention."
              : this.state.kind === "orders"
              ? "Create, track and manage purchase orders from suppliers."
              : "Review incoming goods and continue receiving in ERPNext."
          )
        );
      this.root.find(".cp-note").prop("hidden", overview);
      this.root.find("#cp-overview").prop("hidden", !overview);
      this.root.find("#cp-documents").prop("hidden", overview);
      this.root
        .find(".cp-queue-title")
        .text(
          __(
            this.state.kind === "orders"
              ? "Purchase Orders"
              : "Purchase Receipts"
          )
        );
      this.root.find(".cp-tabs button").each((_, button) => {
        const active =
          button.dataset.kind ===
          (this.state.section === "overview" ? "overview" : this.state.kind);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
      });
      this.root
        .find("#cp-documents")
        .attr("aria-labelledby", `cp-tab-${this.state.kind}`);
      const views =
        this.state.kind === "orders"
          ? ["pending", "overdue", "draft", "all"]
          : ["all", "posted", "draft"];
      this.root
        .find(".cp-view")
        .html(
          views
            .map(
              (value) =>
                `<option value="${value}">${text(viewLabels[value])}</option>`
            )
            .join("")
        )
        .val(this.state.view);
      this.root
        .find('[data-action="create"]')
        .text(
          __(
            this.state.kind === "orders"
              ? "Create purchase order"
              : "Create purchase receipt"
          )
        );
      this.root.find("[data-card]").each((_, button) => {
        button.setAttribute(
          "aria-pressed",
          String(
            this.state.section === "documents" &&
              button.dataset.kind === this.state.kind &&
              button.dataset.view === this.state.view
          )
        );
      });
    }

    reloadFirstPage() {
      this.state.page = 1;
      this.load();
    }

    async clearFilters() {
      this.serial++;
      this.setLoading();
      this.settingFilters = true;
      try {
        await Promise.all(
          ["supplier", "from_date", "to_date"].map((field) =>
            this.controls[field].set_value("")
          )
        );
        this.root.find(".cp-search input").val("");
        this.state.search = "";
        this.rangePreset = "180";
        this.syncRangePreset();
      } finally {
        this.settingFilters = false;
      }
      this.reloadFirstPage();
    }

    showMessage(message, error = false) {
      this.root.find(".cp-table-scroll").prop("hidden", true).empty();
      this.root
        .find(".cp-message")
        .prop("hidden", false)
        .attr("role", error ? "alert" : "status")
        .html(
          `<span class="cp-message-icon" aria-hidden="true">${frappe.utils.icon(
            error ? "alert-triangle" : "inbox",
            "lg"
          )}</span>
                 <strong>${escape(message)}</strong>${
            error
              ? `<button type="button" class="cp-button cp-secondary" data-action="refresh">${text(
                  "Try again"
                )}</button>`
              : ""
          }`
        );
    }

    showNotice(message, error = false) {
      this.root
        .find(".cp-page-notice")
        .prop("hidden", false)
        .html(
          `<span>${escape(message)}</span>${
            error
              ? `<button type="button" class="cp-button cp-secondary" data-action="refresh">${text(
                  "Try again"
                )}</button>`
              : ""
          }`
        );
    }

    setLoading() {
      this.root.find(".cp-page-notice").prop("hidden", true).empty();
      this.root
        .find(".cp-status-distribution, .cp-followup-list, .cp-recent-list")
        .html(
          `<p class="cp-panel-empty" role="status">${text(
            "Loading purchasing data…"
          )}</p>`
        );
      this.root.attr("aria-busy", "true");
      this.root.find("[data-count]").text("—");
      this.root.find("[data-finance], [data-hint]").empty();
      this.root
        .find(
          "[data-card], [data-queue-kind], [data-action='create'], [data-action='previous'], [data-action='next']"
        )
        .prop("disabled", true);
      this.root.find(".cp-result-count, .cp-updated").text("");
      this.showMessage(__("Loading purchasing data…"));
    }

    async load() {
      clearTimeout(this.searchTimer);
      const request = ++this.serial;
      this.syncTab();
      this.setLoading();
      const args = { ...this.state };
      delete args.section;
      args.include_metrics = this.state.section === "overview" ? 1 : 0;
      for (const [key, control] of Object.entries(this.controls))
        args[key] = control.get_value() || null;
      if (this.rangePreset === "180" && !args.from_date && !args.to_date) {
        args.to_date = frappe.datetime.get_today();
        args.from_date = frappe.datetime.add_days(args.to_date, -179);
        this.controls.from_date.set_input(args.from_date);
        this.controls.to_date.set_input(args.to_date);
      }
      this.root.find(".cp-period").text(
        [args.from_date, args.to_date]
          .filter(Boolean)
          .map((day) => frappe.datetime.str_to_user(day))
          .join(" – ")
      );
      try {
        const result = await frappe.call({
          method: "cute_erp.api.procurement.get_overview",
          args,
          silent: true,
        });
        if (request !== this.serial) return;
        const data = result.message;
        this.permissions = data.permissions;
        this.siteToday = data.today;
        if (!data.permissions[this.state.kind].read) {
          const available = Object.keys(data.permissions).find(
            (key) => data.permissions[key].read
          );
          if (available) {
            this.state.kind = available;
            this.state.view = "all";
            return this.load();
          }
        }
        if (data.company && !args.company) {
          this.settingFilters = true;
          try {
            await this.controls.company.set_value(data.company);
          } finally {
            this.settingFilters = false;
          }
          if (request !== this.serial) return;
        }
        this.state.page = data.page;
        this.root.find(".cp-tabs button").each((_, button) => {
          button.disabled =
            button.dataset.kind !== "overview" &&
            !data.permissions[button.dataset.kind].read;
          button.title = button.disabled ? __("No permission") : "";
        });
        this.root
          .find('[data-action="create"]')
          .prop(
            "disabled",
            !data.permissions[this.state.kind].create || !data.company
          );
        for (const [key] of cards) {
          const metrics = data.purchase_metrics || {};
          const value = data.cards[key] ?? metrics[key];
          const money = (number, currency) =>
            format_currency(number, currency || metrics.currency);
          let display = "—";
          if (value != null) {
            if (key === "payable")
              display =
                value
                  .map((row) => money(row.value, row.currency))
                  .join(" + ") || money(0);
            else
              display =
                key === "order_value"
                  ? money(value)
                  : format_number(value, null, 0);
          } else if (data.company) display = __("No permission");
          this.root.find(`[data-count="${key}"]`).text(display);
          this.root
            .find(`[data-card="${key}"]`)
            .prop("disabled", value == null);
          const hints = {
            total_orders:
              data.cards.pending_orders == null
                ? ""
                : data.cards.pending_orders + " รายการรอดำเนินการ",
            order_value:
              metrics.submitted_count == null
                ? ""
                : metrics.submitted_count + " รายการ",
            invoices:
              metrics.invoice_value == null
                ? ""
                : money(metrics.invoice_value) + " รวมทั้งหมด",
            payable:
              metrics.overdue_count == null
                ? ""
                : metrics.overdue_count
                ? metrics.overdue_count + " ใบเกินกำหนด"
                : "ไม่มีใบเกินกำหนด",
            posted_receipts:
              metrics.today_value == null
                ? ""
                : "วันนี้ " + money(metrics.today_value),
          };
          this.root.find(`[data-hint="${key}"]`).text(hints[key] || "");
        }
        if (!data.company) {
          this.root
            .find(".cp-status-distribution, .cp-followup-list, .cp-recent-list")
            .empty();
          this.showNotice(__("Select a company to view purchasing data."));
          this.showMessage(__("Select a company to view purchasing data."));
          return;
        }
        this.renderDashboard(data);
        this.root
          .find(".cp-updated")
          .text("อัปเดตล่าสุด " + new Date().toLocaleTimeString("th-TH"));
        if (!data.view_available) {
          this.showMessage(
            __("You do not have permission to view these documents.")
          );
          return;
        }
        this.renderRows(data);
        this.root
          .find(".cp-updated")
          .text("อัปเดตล่าสุด " + new Date().toLocaleTimeString("th-TH"));
      } catch (error) {
        if (request !== this.serial) return;
        const denied = error?.status === 403 || error?.httpStatus === 403;
        this.root
          .find(".cp-status-distribution, .cp-followup-list, .cp-recent-list")
          .html(
            `<p class="cp-panel-empty">${text(
              denied
                ? "No permission"
                : "Unable to load purchasing data. Check your filters and try again."
            )}</p>`
          );
        this.showNotice(
          __(
            denied
              ? "You do not have permission to view this purchasing data."
              : "Unable to load purchasing data. Check your filters and try again."
          ),
          true
        );
        this.showMessage(
          __(
            denied
              ? "You do not have permission to view this purchasing data."
              : "Unable to load purchasing data. Check your filters and try again."
          ),
          true
        );
      } finally {
        if (request === this.serial) this.root.attr("aria-busy", "false");
      }
    }

    renderDashboard(data) {
      const empty = (label) => `<p class="cp-panel-empty">${text(label)}</p>`;
      const statuses = data.status_counts;
      const largest = Math.max(
        0,
        ...(statuses || []).map((row) => Number(row.count) || 0)
      );
      this.root.find(".cp-status-distribution").html(
        statuses === null
          ? empty("No permission")
          : !largest
          ? empty("No purchase orders yet")
          : statuses
              .map((row) => {
                const count = Number(row.count) || 0;
                return `<div class="cp-status-row"><div><span>${escape(
                  __(row.status || "Unknown")
                )}</span><strong>${escape(
                  format_number(count, null, 0)
                )}</strong></div><progress value="${count}" max="${largest}" aria-label="${escape(
                  __(row.status || "Unknown")
                )}">${count}</progress></div>`;
              })
              .join("")
      );
      const metrics = data.purchase_metrics || {};
      for (const [key, message] of [
        ["trend", "ยังไม่มีข้อมูลการใช้จ่าย"],
        ["invoice_status", "ยังไม่มีใบแจ้งหนี้ซื้อ"],
        ["top_suppliers", "ยังไม่มีข้อมูลผู้ขาย"],
      ]) {
        const rows = metrics[key];
        const peak = Math.max(
          1,
          ...(rows || []).map((row) => Math.abs(Number(row.value)))
        );
        if (key === "trend" && rows?.length) {
          const bars = rows.map((row) => {
            const amount = format_currency(row.value, metrics.currency);
            const label = row.month + "/" + row.year;
            return `<div class="cp-chart-column"><span>${escape(
              amount
            )}</span><div class="cp-chart-track"><i style="height:${
              (100 * Math.abs(Number(row.value))) / peak
            }%"></i></div><small>${escape(label)}</small></div>`;
          });
          this.root
            .find('[data-finance="trend"]')
            .html(
              `<div class="cp-spend-chart" aria-label="ยอดใช้จ่าย">${bars.join(
                ""
              )}</div>`
            );
          continue;
        }
        this.root
          .find(`[data-finance="${key}"]`)
          .html(
            !rows
              ? empty("No permission")
              : !rows.length
              ? empty(message) +
                (key === "trend"
                  ? "<p>เมื่อมีใบแจ้งหนี้ซื้อที่ส่งแล้ว แนวโน้มจะแสดงที่นี่</p>"
                  : "")
              : rows
                  .map(
                    (row) =>
                      `<div class="cp-status-row"><div><span>${escape(
                        key === "invoice_status" ? __(row.label) : row.label || row.month + "/" + row.year
                      )}</span><strong>${escape(
                        key === "invoice_status"
                          ? row.value
                          : format_currency(row.value, metrics.currency)
                      )}</strong></div><progress value="${Math.abs(
                        Number(row.value)
                      )}" max="${peak}"></progress></div>`
                  )
                  .join("")
          );
      }
      const pending = data.cards.pending_orders;
      const overdue = metrics.overdue;
      this.root
        .find(".cp-followup-list")
        .html(
          `<button type="button" class="cp-followup cp-amber" data-queue-kind="orders" data-queue-view="pending" ${
            pending == null ? "disabled" : ""
          }><span>คำสั่งซื้อรอรับสินค้า<small>ตรวจสอบกำหนดส่งและการรับเข้าคลัง</small></span><strong>${escape(
            pending ?? __("No permission")
          )}</strong></button>` +
            (!overdue
              ? empty("No permission")
              : !overdue.length
              ? '<p class="cp-followup cp-clear">ไม่มีใบแจ้งหนี้ผู้ขายเกินกำหนดจากข้อมูลล่าสุด</p>'
              : overdue
                  .map(
                    (row) =>
                      `<a class="cp-followup cp-red" href="${escape(
                        frappe.utils.get_form_link("Purchase Invoice", row.name)
                      )}"><span>${escape(row.supplier)}<small>ครบกำหนด ${escape(
                        row.due_date
                      )}</small></span><strong>${escape(
                        format_currency(row.value, row.currency)
                      )}</strong></a>`
                  )
                  .join(""))
        );
      this.root
        .find(".cp-panel-heading [data-queue-kind]")
        .each((_, button) => {
          button.disabled = !data.permissions[button.dataset.queueKind].read;
        });
      const recent = [
        ...(data.recent_documents || []),
        ...(metrics.recent || []).map((row) => ({ ...row, kind: "invoices" })),
      ]
        .sort((a, b) => String(b.modified).localeCompare(String(a.modified)))
        .slice(0, 6);
      this.root.find(".cp-recent-list").html(
        recent.length
          ? recent
              .map((row) => {
                const date = row.modified
                  ? frappe.datetime.str_to_user(
                      String(row.modified).slice(0, 10)
                    )
                  : "—";
                return `<a class="cp-recent-item" href="${escape(
                  frappe.utils.get_form_link(
                    row.kind === "invoices"
                      ? "Purchase Invoice"
                      : types[row.kind],
                    row.name
                  )
                )}"><span class="cp-activity-icon">${frappe.utils.icon(
                  row.kind === "receipts" ? "inbox" : "file-text",
                  "sm"
                )}</span><span class="cp-recent-copy"><strong>${escape(
                  row.name
                )} <span>— ${escape(
                  row.supplier_name || row.supplier || ""
                )}</span></strong><small>${escape(
                  __(row.status || "Unknown")
                )} · ${escape(
                  __(
                    row.kind === "invoices"
                      ? "Purchase Invoice"
                      : types[row.kind]
                  )
                )}</small></span><time>${escape(date)}</time></a>`;
              })
              .join("")
          : empty("No recent purchasing activity")
      );
    }

    renderRows(data) {
      const orders = this.state.kind === "orders";
      const headers = orders
        ? [
            "Purchase Order",
            "Supplier",
            "Document date",
            "Required by",
            "Status",
            "Received",
            "Total",
          ]
        : ["Purchase Receipt", "Supplier", "Posting Date", "Status", "Total"];
      const html = data.rows
        .map((row) => {
          const progress = Math.max(
            0,
            Math.min(100, Number(row.per_received) || 0)
          );
          const date = (value) =>
            value ? escape(frappe.datetime.str_to_user(value)) : "—";
          const supplier = `<span class="cp-supplier">${escape(
            row.supplier_name || row.supplier
          )}</span><small>${escape(row.supplier)}</small>`;
          const cells = [
            `<a class="cp-document-link" href="${escape(
              frappe.utils.get_form_link(types[this.state.kind], row.name)
            )}">${escape(row.name)}</a>`,
            supplier,
            date(orders ? row.transaction_date : row.posting_date),
          ];
          if (orders) cells.push(date(row.schedule_date));
          cells.push(
            `<span class="cp-badge cp-${
              statusColors[row.status] || "gray"
            }">${escape(__(row.status))}</span>`
          );
          if (orders)
            cells.push(
              `<div class="cp-progress-label">${escape(
                format_number(progress, null, 1)
              )}%</div><progress max="100" value="${progress}" aria-label="${text(
                "Received"
              )}">${progress}%</progress>`
            );
          cells.push(
            `<span class="cp-amount">${escape(
              format_currency(row.grand_total, row.currency)
            )}</span><small>${escape(row.currency)}</small>`
          );
          return `<tr>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;
        })
        .join("");
      if (data.rows.length) {
        this.root.find(".cp-message").prop("hidden", true);
        this.root
          .find(".cp-table-scroll")
          .prop("hidden", false)
          .html(
            `<table><caption class="sr-only">${text(
              orders ? "Purchase Orders" : "Purchase Receipts"
            )}</caption>
                    <thead><tr>${headers
                      .map((header) => `<th scope="col">${text(header)}</th>`)
                      .join("")}</tr></thead><tbody>${html}</tbody></table>`
          );
      } else this.showMessage(__("No documents match your filters."));
      const first = data.total ? (data.page - 1) * data.page_length + 1 : 0;
      const last = Math.min(data.page * data.page_length, data.total);
      this.root
        .find(".cp-result-count")
        .text(__("Showing {0}–{1} of {2}", [first, last, data.total]));
      this.root
        .find('[data-action="previous"]')
        .prop("disabled", data.page <= 1);
      this.root
        .find('[data-action="next"]')
        .prop("disabled", last >= data.total);
    }
  }

  frappe.pages["cute-procurement"].on_page_load = function (wrapper) {
    wrapper.cute_procurement = new ProcurementOverview(wrapper);
  };
  frappe.pages["cute-procurement"].on_page_show = function (wrapper) {
    wrapper.cute_procurement?.load();
  };
})();
