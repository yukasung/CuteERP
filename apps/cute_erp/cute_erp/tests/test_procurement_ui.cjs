// Pure client-state/render tests. No browser, DOM engine, dependencies or site writes.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

class Selection {
  constructor(root, selector) {
    this.root = root;
    this.selector = selector;
  }
  store(key, value) {
    const id = `${this.selector}:${key}`;
    if (value === undefined) return this.root.values.get(id);
    this.root.values.set(id, value);
    return this;
  }
  prop(key, value) {
    return this.store(key, value);
  }
  attr(key, value) {
    return this.store(key, value);
  }
  text(value) {
    return this.store("text", value);
  }
  html(value) {
    return this.store("html", value);
  }
  val(value) {
    return this.store("value", value);
  }
  empty() {
    return this.html("");
  }
  each() {
    return this;
  } // No simulated layout or browser elements.
  toArray() {
    return [];
  }
}
class Root extends Selection {
  constructor() {
    super(null, "root");
    this.root = this;
    this.values = new Map();
  }
  appendTo() {
    return this;
  }
  find(selector) {
    return new Selection(this, selector);
  }
  on() {
    return this;
  }
}
const encode = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        ch
      ])
  );

function createPage(call) {
  const root = new Root();
  const frappe = {
    pages: { "cute-procurement": {} },
    ui: {
      make_app_page: () => ({ main: {} }),
      form: {
        make_control: () => ({
          value: "",
          get_value() {
            return this.value;
          },
          set_input(value) { this.value = value; },
          async set_value(value) {
            this.value = value;
          },
        }),
      },
    },
    utils: {
      escape_html: encode,
      icon: () => "<svg></svg>",
      get_form_link: (dt, name) =>
        `/desk/${encodeURIComponent(dt)}/${encodeURIComponent(name)}`,
    },
    datetime: {
      get_today: () => "2026-12-08",
      str_to_user: (value) => value,
      add_days: (value, days) => {
        const date = new Date(`${value}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() + days);
        return date.toISOString().slice(0, 10);
      },
    },
    call,
  };
  const source = fs.readFileSync(
    path.join(
      __dirname,
      "../cute_erp/page/cute_procurement/cute_procurement.js"
    ),
    "utf8"
  );
  vm.runInNewContext(source, {
    frappe,
    $: () => root,
    __: (key) => key,
    format_number: String,
    format_currency: String,
    setTimeout,
    clearTimeout,
  });
  const wrapper = {};
  frappe.pages["cute-procurement"].on_page_load(wrapper);
  wrapper.cute_procurement.controls.company.value = "Company A";
  return wrapper.cute_procurement;
}
function response(overrides = {}) {
  return {
    message: {
      company: "Company A",
      permissions: {
        orders: { read: true, create: true },
        receipts: { read: true, create: true },
      },
      cards: {
        total_orders: 0,
        draft_orders: 0,
        pending_orders: 0,
        overdue_orders: 0,
        draft_receipts: 0,
        posted_receipts: 0,
      },
      today: "2026-12-08",
      page: 1,
      page_length: 20,
      rows: [],
      total: 0,
      view_available: true,
      status_counts: [],
      recent_documents: [],
      ...overrides,
    },
  };
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test("overview is client state and never sent as an API document kind", async () => {
  const requests = [];
  const page = createPage(async (request) => {
    requests.push(request);
    return response();
  });
  page.state.section = "overview";
  await page.load();
  assert.equal(requests[0].args.kind, "orders");
  assert.equal(page.controls.from_date.value, requests[0].args.from_date);
  assert.equal(page.controls.to_date.value, requests[0].args.to_date);
  assert.equal(Object.hasOwn(requests[0].args, "section"), false);
  assert.equal(page.root.find("#cp-overview").prop("hidden"), false);
  assert.equal(page.root.find("#cp-documents").prop("hidden"), true);
});

test("card drilldown resets table search while preserving global filters", () => {
  const page = createPage(async () => response());
  page.state.search = "old receipt";
  page.controls.supplier.value = "SUP-1";
  let loaded = false;
  page.load = () => {
    loaded = true;
  };
  page.openView("receipts", "posted");
  assert.equal(page.state.section, "documents");
  assert.equal(page.state.kind, "receipts");
  assert.equal(page.state.view, "posted");
  assert.equal(page.state.search, "");
  assert.equal(page.controls.supplier.value, "SUP-1");
  assert.equal(loaded, true);
});

test("late response from the previous company cannot overwrite the new data", async () => {
  const first = deferred(),
    second = deferred();
  let calls = 0;
  const page = createPage(() =>
    ++calls === 1 ? first.promise : second.promise
  );
  const rendered = [];
  page.renderDashboard = (data) => rendered.push(data.company);
  const old = page.load();
  page.controls.company.value = "Company B";
  const current = page.load();
  second.resolve(response({ company: "Company B", page: 2 }));
  await current;
  first.resolve(response({ company: "Company A", page: 3 }));
  await old;
  assert.deepEqual(rendered, ["Company B"]);
  assert.equal(page.state.page, 2);
});

test("30-day preset uses the server date and includes both endpoints", async () => {
  const page = createPage(async () => response());
  page.siteToday = "2026-12-08";
  page.load = () => {};
  await page.setDateRange("30");
  assert.equal(page.controls.from_date.value, "2026-11-09");
  assert.equal(page.controls.to_date.value, "2026-12-08");
  await page.setDateRange("all");
  assert.equal(page.controls.from_date.value, "");
  assert.equal(page.controls.to_date.value, "");
});

test("recent document supplier text is escaped before rendering", () => {
  const page = createPage(async () => response());
  const data = response({
    recent_documents: [
      {
        kind: "orders",
        name: "PO-1",
        supplier_name: '<img src=x onerror="bad()">',
        status: "Draft",
        modified: "2026-12-08",
      },
    ],
  }).message;
  page.renderDashboard(data);
  const html = page.root.find(".cp-recent-list").html();
  assert.ok(html.includes("&lt;img"));
  assert.equal(html.includes("<img"), false);
  assert.ok(html.includes("/desk/Purchase%20Order/PO-1"));
});

test("load failure replaces loading placeholders with a visible retry state", async () => {
  const page = createPage(async () => {
    throw { status: 403 };
  });
  await page.load();
  assert.equal(page.root.find(".cp-page-notice").prop("hidden"), false);
  assert.ok(
    page.root.find(".cp-page-notice").html().includes('data-action="refresh"')
  );
  assert.ok(
    page.root
      .find(".cp-status-distribution, .cp-followup-list, .cp-recent-list")
      .html()
      .includes("No permission")
  );
  assert.equal(page.root.attr("aria-busy"), "false");
});
