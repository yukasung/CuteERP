import frappe
from frappe import _
from frappe.www.login import get_context as frappe_login_context

no_cache = True
sitemap = False


def get_context(context):
    if frappe.session.user == "Guest":
        # Thai is the login default, independent of the site's Desk language.
        requested_language = frappe.local.request.args.get("_lang")
        frappe.local.lang = requested_language if requested_language in ("th", "en") else "th"
        if context.get("boot"):
            context.boot = {**context.boot, "lang": frappe.local.lang}
        if getattr(frappe.local, "cookie_manager", None):
            # Keep subsequent guest authentication/reset responses in this language.
            frappe.local.cookie_manager.set_cookie("preferred_language", frappe.local.lang)
    # Keep Frappe's provider settings, authenticated redirects, and signup policy.
    frappe_login_context(context)
    context.title = _("Sign in to CuteERP")
    context.body_class = (context.get("body_class", "") + " cute-login-page").strip()
    context.full_width = True
