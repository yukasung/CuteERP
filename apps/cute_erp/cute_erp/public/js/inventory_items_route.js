// The Stock Balance bookmark in the Cute ERP shell opens its item catalog.
(() => {
  function openItemCatalog() {
    const path = location.pathname.replace(/\/$/, "");
    if (path === "/desk/cute-erp/query-report/Stock%20Balance") {
      location.replace("/desk/cute-erp/cute-inventory-items");
    }
  }

  $(document).on("page-change", openItemCatalog);
  openItemCatalog();
})();
