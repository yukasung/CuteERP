"""Opt-in local smoke test. Creates and removes one disposable website user."""

import secrets
import uuid
from unittest.mock import patch

import frappe
import requests


def run():
    # Deliberately restricted to the development site, never a production URL.
    if frappe.local.site != "development.localhost":
        raise RuntimeError("This smoke check is only for development.localhost")
    email = f"cute-login-{uuid.uuid4().hex}@example.invalid"
    password = secrets.token_urlsafe(32)
    client = requests.Session()
    client.trust_env = False
    client.headers.update({"Host": "development.localhost:8000"})
    base = "http://127.0.0.1:8000"
    try:
        frappe.set_user("Administrator")
        user = frappe.get_doc({
            "doctype": "User", "email": email, "first_name": "CuteERP smoke test",
            "enabled": 1, "user_type": "Website User", "send_welcome_email": 0,
            "new_password": password,
        })
        with patch("frappe.sendmail"):
            user.insert(ignore_permissions=True)
        frappe.db.commit()

        response = client.get(base + "/login", timeout=20)
        assert response.status_code == 200 and 'class="cute-auth"' in response.text
        invalid = client.post(base + "/api/method/login", data={
            "usr": email, "pwd": "incorrect-smoke-test-password",
        }, timeout=20)
        assert invalid.status_code == 401, f"Invalid login status: {invalid.status_code}"
        valid = client.post(base + "/api/method/login", data={
            "usr": email, "pwd": password,
        }, timeout=20)
        assert valid.status_code == 200, f"Valid login status: {valid.status_code}"
        assert valid.json().get("message") in ("Logged In", "No App")
        # Confirm a real session and the existing safe redirect behavior.
        logged_in = client.get(base + "/api/method/frappe.auth.get_logged_user", timeout=20)
        assert logged_in.json().get("message") == email
        redirected = client.get(base + "/login?redirect-to=%2Fme", allow_redirects=False, timeout=20)
        assert redirected.status_code in (301, 302, 303)
        assert redirected.headers["Location"].endswith("/me")
        client.get(base + "/api/method/logout", timeout=20)
        return {"render": 200, "invalid_login": 401, "valid_login": 200,
                "session_verified": True, "authenticated_redirect": redirected.status_code}
    finally:
        client.close()
        frappe.set_user("Administrator")
        if frappe.db.exists("User", email):
            frappe.delete_doc("User", email, ignore_permissions=True, force=True)
            frappe.db.commit()
