// Extend only the Cute ERP sidebar. Frappe resolves and permission-filters its links.
(() => {
  const selector = '[data-title="Cute ERP"]';
  let expanded = false;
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
  function enhance() {
    updateToggle();
    const sidebar = document.querySelector(selector);
    if (!sidebar) return;
    const group = sidebar.querySelector('.section-item[data-id="จัดซื้อ"] > .nested-container');
    if (!group || group.querySelector(".cute-overflow")) return;
    const extra = [...group.children].filter(row =>
      ["จัดหาและขอราคา", "รายการราคา"].includes(row.dataset.id)
    );
    if (!extra.length || extra.length === group.children.length) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cute-overflow";
    const update = () => {
      extra.forEach(row => row.classList.toggle("cute-overflow-hidden", !expanded));
      button.textContent = expanded ? "แสดงน้อยลง" : "แสดงเพิ่มเติม";
      button.setAttribute("aria-expanded", String(expanded));
    };
    if (extra.some(row => row.querySelector(".active-sidebar") || row.matches(".active-sidebar"))) expanded = true;
    button.addEventListener("click", () => {
      expanded = !expanded;
      update();
    });
    group.append(button);
    update();
  }
  function refresh() { requestAnimationFrame(enhance); }
  $(document).on("page-change sidebar-expand", refresh);
  window.addEventListener("resize", refresh);
  $(refresh);
})();
