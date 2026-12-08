"""Focused checks; run_checks is safe on a development site (no fixture writes)."""

import unittest
from inspect import unwrap
from unittest.mock import MagicMock, patch

import frappe
from frappe.utils import set_request
from frappe.website.page_renderers.template_page import TemplatePage


class TestCuteLogin(unittest.TestCase):
    def setUp(self):
        self.old_user = frappe.session.user
        self.old_lang = frappe.local.lang
        frappe.set_user("Guest")
        frappe.local.lang = "en"
        set_request(method="GET", path="/login", base_url="http://development.localhost:8000")

    def tearDown(self):
        frappe.set_user(self.old_user)
        frappe.local.lang = self.old_lang

    def render_login(self):
        page = TemplatePage("login")
        self.assertEqual(page.app, "cute_erp")
        return page.render().get_data(as_text=True)

    def test_login_retains_upstream_forms_and_authentication_script(self):
        html = self.render_login()
        for fragment in (
            'class="cute-auth"', 'class="cute-auth-brand"',
            'id="login_email"', 'id="login_password"', 'id="forgot_email"',
            'href="#forgot"', 'href="#login"', '/api/method/login',
            'frappe.core.doctype.user.user.reset_password',
            '/assets/cute_erp/css/login.css', 'aria-describedby',
        ):
            self.assertIn(fragment, html)
        self.assertIn('name="viewport"', html)

    def test_thai_translation(self):
        # An English site/browser must still get Thai on the default login URL.
        frappe.local.lang = "en"
        html = self.render_login()
        self.assertIn('<html lang="th"', html)
        self.assertIn("เข้าสู่ระบบ CuteERP", html)
        self.assertIn("กลับไปเข้าสู่ระบบ", html)
        self.assertIn("พื้นที่ทำงานที่เรียบง่ายขึ้น", html)

    def test_explicit_english_language(self):
        set_request(method="GET", path="/login?_lang=en", base_url="http://development.localhost:8000")
        html = self.render_login()
        self.assertIn("Sign in to CuteERP", html)
        self.assertIn('<html lang="en"', html)

    def test_authenticated_redirect_is_preserved(self):
        from cute_erp.www.login import get_context

        frappe.set_user("Administrator")
        with self.assertRaises(frappe.Redirect):
            get_context(frappe._dict())
        self.assertTrue(frappe.local.flags.redirect_location)

    def test_custom_styles_are_not_loaded_on_other_pages(self):
        page = TemplatePage("update-password")
        self.assertNotEqual(page.app, "cute_erp")
        html = page.render().get_data(as_text=True)
        self.assertNotIn('/assets/cute_erp/css/login.css', html)

    def test_reset_password_calls_delivery_without_sending_email(self):
        from frappe.core.doctype.user.user import User, reset_password

        user = MagicMock(spec=User)
        user.name = "cute-login-test@example.invalid"
        user.enabled = True
        # Exercise the upstream handler; no real user, reset key, or email is created.
        with patch("frappe.get_doc", return_value=user), patch("frappe.msgprint") as message:
            unwrap(reset_password)(user.name)
        user.validate_reset_password.assert_called_once()
        user._reset_password.assert_called_once_with(send_email=True)
        self.assertIn("If this email is registered", message.call_args.kwargs["msg"])

    def test_unknown_reset_account_keeps_generic_response(self):
        from frappe.core.doctype.user.user import reset_password

        with patch("frappe.get_doc", side_effect=frappe.DoesNotExistError), patch("frappe.msgprint") as message:
            unwrap(reset_password)("missing@example.invalid")
        self.assertIn("If this email is registered", message.call_args.kwargs["msg"])


def run_checks():
    result = unittest.TextTestRunner(verbosity=2).run(
        unittest.defaultTestLoader.loadTestsFromTestCase(TestCuteLogin)
    )
    if not result.wasSuccessful():
        raise RuntimeError("CuteERP login checks failed")
    return {"tests": result.testsRun, "passed": True}
