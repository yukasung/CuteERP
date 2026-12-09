app_name = "cute_erp"
app_title = "CuteERP"
app_publisher = "CuteERP"
app_description = "Custom ERPNext forms and interfaces for CuteERP"
app_email = ""
app_license = "MIT"
required_apps = ["erpnext"]

boot_session = "cute_erp.company_context.boot_session"

app_include_css = ["/assets/cute_erp/css/date_fields.css?v=4", "/assets/cute_erp/css/company_context.css", "/assets/cute_erp/css/typography.css", "/assets/cute_erp/css/sidebar.css?v=7", "/assets/cute_erp/css/stock_balance.css", "/assets/cute_erp/css/manufacturing_fields.css"]
app_include_js = ["/assets/cute_erp/js/date_fields.js?v=2", "/assets/cute_erp/js/company_context.js", "/assets/cute_erp/js/sidebar.js?v=4", "/assets/cute_erp/js/workspace_routes.js"]
web_include_css = ["/assets/cute_erp/css/typography.css"]

app_home = "/desk/cute-erp/cute-dashboard"
add_to_apps_screen = [
    {
        "name": app_name,
        "title": app_title,
        "logo": "/assets/cute_erp/images/favicon.svg",
        "route": app_home,
        "has_permission": "cute_erp.api.dashboard.has_app_access",
    }
]
