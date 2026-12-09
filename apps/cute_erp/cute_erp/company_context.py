import frappe


def boot_session(bootinfo):
    """Expose only the sole company the current Desk user can read."""
    if frappe.has_permission("Company", "read"):
        names = frappe.get_list("Company", pluck="name", page_length=2)
        if len(names) == 1:
            bootinfo.cute_single_company = names[0]
