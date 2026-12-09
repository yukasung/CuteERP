// Preserve bookmarks for custom pages in the Cute ERP workspace.
(() => {
  function openWorkspacePage() {
    const path = location.pathname.replace(/\/$/, "");
    if (path === "/desk/cute-erp/payment-entry" && !location.search) {
      location.replace("/desk/cute-erp/cute-invoices");
    } else if (path === "/desk/cute-erp/query-report/Stock%20Balance") {
      location.replace("/desk/cute-erp/cute-inventory-items");
    }
  }

  $(document).on("page-change", openWorkspacePage);
  openWorkspacePage();
})();
