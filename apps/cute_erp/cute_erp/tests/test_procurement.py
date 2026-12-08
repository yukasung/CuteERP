"""Query/service tests with disposable in-memory data; never writes site records.

The installed Frappe permission-aware query compiler is exercised, but role/share
permission results are mocked. This is not a real multi-user security signoff.
"""

import sqlite3
import unittest
from unittest.mock import patch

import frappe
from pypika.queries import QueryBuilder

from cute_erp.api.procurement import get_overview, has_app_access
from cute_erp.services import procurement as service


def arguments(**changes):
    values = dict(company="Company A", supplier=None, from_date=None, to_date=None,
                  kind="orders", view="pending", search=None, page=1, page_length=20)
    values.update(changes)
    return values


class TestProcurement(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.create_function("LOCATE", 2, lambda needle, haystack: str(haystack).find(str(needle)) + 1)
        self.db.executescript('''
            CREATE TABLE "tabPurchase Order" (
                name TEXT, supplier TEXT, supplier_name TEXT, company TEXT,
                transaction_date TEXT, schedule_date TEXT, status TEXT,
                grand_total REAL, currency TEXT, per_received REAL, modified TEXT, docstatus INTEGER
            );
            CREATE TABLE "tabPurchase Order Item" (
                name TEXT, parent TEXT, parenttype TEXT, parentfield TEXT,
                qty REAL, received_qty REAL, delivered_by_supplier INTEGER, schedule_date TEXT,
                conversion_factor REAL, stock_qty REAL
            );
            CREATE TABLE "tabPurchase Receipt" (
                name TEXT, supplier TEXT, supplier_name TEXT, company TEXT,
                posting_date TEXT, status TEXT, grand_total REAL, currency TEXT,
                modified TEXT, docstatus INTEGER, is_return INTEGER
            );
        ''')
        self.add_order("partial", received=4, factor=10)
        self.add_order("two-items")
        self.add_item("two-items", "extra")
        self.add_order("future", due="2099-01-01")
        self.add_order("due-today", due="2026-12-08")
        self.add_order("no-date", due=None)
        self.add_order("received", received=10, status="To Bill", factor=10)
        self.add_order("over-received", received=11, status="To Bill")
        self.add_order("rounding", received=9.9999)
        self.add_order("direct-shipping", direct=1)
        self.add_order("hold", status="On Hold")
        self.add_order("closed", status="Closed")
        self.add_order("cancelled", status="Cancelled", docstatus=2)
        self.add_order("completed", received=10, status="Completed")
        self.add_order("draft", status="Draft", docstatus=0)
        self.add_order("payment-requested", status="To Pay")
        self.add_order("other-company", company="Company B")
        self.add_order("not-permitted")
        for name, status, docstatus, returned in [
            ("receipt-draft", "Draft", 0, 0), ("receipt-posted", "To Bill", 1, 0),
            ("receipt-return", "Draft", 0, 1),
        ]:
            self.db.execute('INSERT INTO "tabPurchase Receipt" VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                            (name, "SUP-1", "Supplier One", "Company A", "2026-12-01",
                             status, 1000, "THB", "2026-12-01", docstatus, returned))
        compiler = frappe.qb.get_query
        original_run = QueryBuilder.run
        self.original_get_list = frappe.get_list
        self.query_calls = []

        def authorized_query(doctype=None, **kwargs):
            if doctype not in service.DOCTYPES.values():
                return compiler(**kwargs) if doctype is None else compiler(doctype, **kwargs)
            self.assertIs(kwargs.get("ignore_permissions"), False)
            self.assertEqual(kwargs.get("user"), frappe.session.user)
            self.query_calls.append((doctype, kwargs))
            query = compiler(doctype, **kwargs)
            # Simulate an extra record-level permission clause from the compiler.
            # Aggregates and lists must both retain it after child filters are added.
            return query.where(frappe.qb.DocType(doctype).name != "not-permitted")

        def run_query(query, *args, **kwargs):
            if query.__dict__.get("_doctype") not in service.DOCTYPES.values():
                return original_run(query, *args, **kwargs)
            return [frappe._dict(dict(row)) for row in self.db.execute(query.get_sql()).fetchall()]

        self.patches = [
            patch.object(frappe.qb, "get_query", side_effect=authorized_query),
            patch.object(QueryBuilder, "run", run_query),
            patch("cute_erp.services.procurement.today", return_value="2026-12-08"),
            patch("cute_erp.services.procurement.get_field_precision", return_value=3),
        ]
        for item in self.patches:
            item.start()

    def tearDown(self):
        for item in reversed(self.patches):
            item.stop()
        self.db.close()

    def add_order(self, name, received=0, status="To Receive and Bill", docstatus=1,
                  due="2026-12-01", company="Company A", direct=0, factor=1):
        self.db.execute('INSERT INTO "tabPurchase Order" VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                        (name, "SUP-1", "Supplier One", company, "2026-12-01", due,
                         status, 1000, "THB", received * 10, "2026-12-01", docstatus))
        self.add_item(name, "first", received=received, due=due, direct=direct, factor=factor)

    def add_item(self, parent, name, received=0, due="2026-12-01", direct=0, factor=1):
        self.db.execute('INSERT INTO "tabPurchase Order Item" VALUES (?,?,?,?,?,?,?,?,?,?)',
                        (parent + name, parent, "Purchase Order", "items", 10, received, direct, due, factor, 10 * factor))

    def count(self, selected_view, **filters):
        values = service.validate_arguments(**arguments(**{"view": selected_view, **filters}))
        return service.document_count(values.kind, values, selected_view, values.search)

    def test_pending_includes_partial_future_and_payment_requested(self):
        self.assertEqual(self.count("pending"), 6)

    def test_overdue_counts_documents_once_not_item_rows(self):
        self.assertEqual(self.count("overdue"), 3)

    def test_date_today_null_future_and_received_rows_are_not_overdue(self):
        values = service.validate_arguments(**arguments())
        rows = service.document_query("orders", values, ["name"], "overdue").run(as_dict=True)
        self.assertEqual({row.name for row in rows}, {"partial", "two-items", "payment-requested"})

    def test_draft_count_does_not_include_cancelled(self):
        self.assertEqual(self.count("draft"), 1)

    def test_receiving_quantities_use_order_uom_not_stock_uom(self):
        self.assertEqual(self.count("pending", search="received"), 0)
        self.assertEqual(self.count("pending", search="partial"), 1)

    def test_company_filter_does_not_leak_other_company(self):
        self.assertEqual(self.count("overdue", company="Company B"), 1)
        self.assertEqual(self.count("overdue", company="Company C"), 0)

    def test_supplier_filter_and_date_range_apply_to_counts(self):
        self.assertEqual(self.count("overdue", supplier="SUP-other"), 0)
        self.assertEqual(self.count("overdue", from_date="2026-12-02"), 0)
        self.assertEqual(self.count("overdue", from_date="2026-12-01", to_date="2026-12-01"), 3)

    def test_literal_search_and_injection_like_input(self):
        self.assertEqual(self.count("pending", search="partial"), 1)
        self.assertEqual(self.count("pending", search="%"), 0)
        self.assertEqual(self.count("pending", search="' OR 1=1 --"), 0)

    def test_receipt_returns_are_excluded(self):
        self.assertEqual(self.count("draft", kind="receipts", view="draft"), 1)
        self.assertEqual(self.count("all", kind="receipts", view="all"), 2)

    def test_invalid_inputs_are_rejected(self):
        for changes in [dict(kind="Other"), dict(kind=[]), dict(view={}), dict(page=0),
                        dict(page="1.5"), dict(page_length=51), dict(search="x" * 141),
                        dict(from_date="bad"), dict(from_date=[]),
                        dict(from_date="2026-12-02", to_date="2026-12-01"),
                        dict(kind="receipts", view="overdue")]:
            with self.subTest(changes=changes), self.assertRaises(frappe.ValidationError):
                service.validate_arguments(**arguments(**changes))

    def test_guest_is_denied_before_data_access(self):
        with patch.object(frappe.local, "session", frappe._dict(user="Guest")):
            with self.assertRaises(frappe.PermissionError):
                get_overview(**arguments())
        self.assertEqual(self.query_calls, [])

    def test_missing_all_document_permissions_is_denied(self):
        with patch("frappe.has_permission", return_value=False):
            with self.assertRaises(frappe.PermissionError):
                get_overview(**arguments())
        self.assertEqual(self.query_calls, [])

    def test_app_entry_requires_role_and_document_read_access(self):
        with patch("frappe.get_roles", return_value=["Purchase User"]), \
             patch("frappe.has_permission", return_value=True):
            self.assertTrue(has_app_access())
        with patch("frappe.get_roles", return_value=["Guest"]), \
             patch("frappe.has_permission", return_value=True):
            self.assertFalse(has_app_access())
        with patch("frappe.get_roles", return_value=["Purchase User"]), \
             patch("frappe.has_permission", return_value=False):
            self.assertFalse(has_app_access())

    def overview(self, **changes):
        with patch("frappe.has_permission", return_value=True), \
             patch("frappe.get_list", side_effect=self.company_list):
            return get_overview(**arguments(**changes))

    def company_list(self, doctype, *args, **kwargs):
        if doctype == "Company":
            return [frappe._dict(name="Company A")]
        return self.original_get_list(doctype, *args, **kwargs)

    def test_cards_ignore_table_search_and_view(self):
        result = self.overview(view="draft", search="no-match")
        self.assertEqual(result["cards"]["pending_orders"], 6)
        self.assertEqual(result["cards"]["overdue_orders"], 3)
        self.assertEqual(result["rows"], [])
        self.assertEqual(result["total"], 0)

    def test_pagination_is_bounded_and_clamped(self):
        result = self.overview(page=99, page_length=2)
        self.assertEqual(result["page"], 3)
        self.assertEqual(len(result["rows"]), 2)
        self.assertEqual(result["total"], 6)

    def test_sort_uses_document_name_as_stable_tie_breaker(self):
        result = self.overview(page_length=2)
        self.assertEqual([row.name for row in result["rows"]], ["two-items", "payment-requested"])

    def test_unknown_company_is_denied_before_counts(self):
        with patch("frappe.has_permission", return_value=True), patch("frappe.get_list", return_value=[]):
            with self.assertRaises(frappe.PermissionError):
                get_overview(**arguments(company="Company B"))
        self.assertEqual(self.query_calls, [])

    def test_no_default_company_returns_only_metadata(self):
        with patch("frappe.has_permission", return_value=True), \
             patch("frappe.defaults.get_user_default", return_value=None):
            result = get_overview(**arguments(company=None))
        self.assertIsNone(result["company"])
        self.assertIsNone(result["cards"]["pending_orders"])
        self.assertEqual(result["rows"], [])
        self.assertEqual(self.query_calls, [])

    def test_no_receipt_access_is_not_reported_as_zero(self):
        with patch("frappe.has_permission", side_effect=lambda dt, *a, **kw: dt != "Purchase Receipt"), \
             patch("frappe.get_list", side_effect=self.company_list):
            result = get_overview(**arguments())
        self.assertIsNone(result["cards"]["draft_receipts"])
        self.assertFalse(any(doctype == "Purchase Receipt" for doctype, _ in self.query_calls))

    def test_hidden_receiving_fields_cannot_be_inferred_from_counts(self):
        with patch("cute_erp.services.procurement.can_read_receiving_details", return_value=False):
            result = self.overview()
        self.assertIsNone(result["cards"]["pending_orders"])
        self.assertIsNone(result["cards"]["overdue_orders"])
        self.assertEqual(result["cards"]["draft_orders"], 1)
        self.assertFalse(result["view_available"])
        self.assertIsNone(result["total"])

    def test_reference_summary_uses_real_permission_filtered_totals(self):
        result = self.overview(search="no-match")
        self.assertEqual(result["cards"]["total_orders"], 15)
        self.assertEqual(result["cards"]["posted_receipts"], 1)
        self.assertEqual(sum(row["count"] for row in result["status_counts"]), 15)
        self.assertEqual(result["rows"], [])

    def test_recent_documents_are_bounded_and_independent_of_table_search(self):
        result = self.overview(search="no-match")
        recent = result["recent_documents"]
        self.assertEqual(len(recent), 6)
        self.assertEqual({row["kind"] for row in recent}, {"orders", "receipts"})
        self.assertFalse({"not-permitted", "other-company", "receipt-return"}.intersection(row["name"] for row in recent))

    def test_posted_receipt_card_opens_only_non_return_submitted_receipts(self):
        result = self.overview(kind="receipts", view="posted")
        self.assertEqual(result["total"], 1)
        self.assertEqual([row.name for row in result["rows"]], ["receipt-posted"])

    def test_dashboard_panels_respect_global_date_filter(self):
        result = self.overview(from_date="2026-12-02")
        self.assertEqual(result["status_counts"], [])
        self.assertEqual(result["recent_documents"], [])
        self.assertEqual(result["cards"]["total_orders"], 0)


def run_checks():
    result = unittest.TextTestRunner(verbosity=2).run(
        unittest.defaultTestLoader.loadTestsFromTestCase(TestProcurement)
    )
    if not result.wasSuccessful():
        raise RuntimeError("Procurement checks failed")
    return {"tests": result.testsRun, "passed": True, "mode": "in-memory query/service tests"}


def check_installed_page():
    """Read-only DEV metadata/API smoke check with the invoking user's permissions."""
    from frappe.apps import get_apps
    from frappe.desk.desk_page import get

    page = get("cute-procurement")
    workspace = frappe.get_doc("Workspace", "CuteERP")
    workspace.check_permission("read")
    response = get_overview()
    return {
        "page_loaded": bool(page.script and page.style),
        "workspace_shortcut": any(row.link_to == "cute-procurement" for row in workspace.shortcuts),
        "app_launcher_entry": any(app["name"] == "cute_erp" for app in get_apps()),
        "api_has_company": bool(response["company"]),
        "rows_returned": len(response["rows"]),
        "api_cards": response["cards"],
        "status_group_count": len(response["status_counts"] or []),
        "recent_document_count": len(response["recent_documents"]),
    }
