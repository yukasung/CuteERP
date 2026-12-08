// Extend only the Cute ERP sidebar. Frappe resolves and permission-filters its links.
(() => {
  const selector = '[data-title="Cute ERP"]';
  let compact = false;
  try { compact = localStorage.getItem("cute-sidebar-compact") === "1"; } catch {}

  function updateToggle() {
    const shell = frappe.app?.sidebar;
    const panel = document.querySelector(selector)?.closest(".body-sidebar-container");
    const title = $(".page-container:visible .page-title").first()[0];
    if (!panel || !shell || !title) return;
    const mobile = shell.panel_can_close();
    panel.classList.toggle("cute-compact", !mobile && compact);
    let button = title.querySelector(".cute-menu-toggle");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "cute-menu-toggle";
      button.innerHTML = frappe.utils.icon("menu", "md");
      button.addEventListener("click", event => {
        event.stopPropagation();
        if (shell.panel_can_close()) shell.toggle_width();
        else {
          compact = shell.sidebar_expanded && !compact;
          if (!shell.sidebar_expanded) shell.open();
          try { localStorage.setItem("cute-sidebar-compact", compact ? "1" : "0"); } catch {}
        }
        updateToggle();
      });
      title.prepend(button);
    }
    const open = shell.sidebar_expanded && (mobile || !compact);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "ย่อเมนูหลัก" : "ขยายเมนูหลัก");
    button.title = button.getAttribute("aria-label");
  }
  function refresh() { requestAnimationFrame(updateToggle); }
  $(document).on("page-change sidebar-expand", refresh);
  window.addEventListener("resize", refresh);
  $(refresh);
})();
