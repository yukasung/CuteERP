app_name = "cute_erp"
app_title = "CuteERP"
app_publisher = "CuteERP"
app_description = "Custom ERPNext forms and interfaces for CuteERP"
app_email = ""
app_license = "MIT"
required_apps = ["erpnext"]

app_include_css = ["/assets/cute_erp/css/typography.css", "/assets/cute_erp/css/sidebar.css?v=4"]
app_include_js = ["/assets/cute_erp/js/sidebar.js?v=3"]
web_include_css = ["/assets/cute_erp/css/typography.css"]

app_home = "/desk/cuteerp"
add_to_apps_screen = [
    {
        "name": app_name,
        "title": app_title,
        "logo": "/assets/cute_erp/images/favicon.svg",
        "route": app_home,
        "has_permission": "cute_erp.api.procurement.has_app_access",
    }
]
