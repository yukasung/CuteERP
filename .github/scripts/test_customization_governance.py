import importlib.util
import subprocess
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "governance", Path(__file__).with_name("check_customization_governance.py")
)
governance = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(governance)


class GovernanceChecksTest(unittest.TestCase):
    def test_permission_bypass_is_reported_without_executing_code(self):
        findings = governance.review_findings("doc.save(\nignore_permissions=True)\n")
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0][1], 2)

    def test_guest_and_direct_sql_are_review_findings(self):
        findings = governance.review_findings(
            '@frappe.whitelist(allow_guest=True)\ndef x():\n    frappe.db.sql("DELETE FROM tabExample")'
        )
        self.assertEqual(len(findings), 2)

    def test_normal_document_operation_is_not_a_bypass(self):
        self.assertEqual(governance.review_findings("doc.check_permission('write')\ndoc.save()"), [])

    def test_secret_signatures_report_only_line_numbers(self):
        sample = "not a secret\n" + "ghp_" + "a" * 36
        self.assertEqual(governance.secret_lines(sample), [2])
        self.assertEqual(governance.secret_lines('password = secrets.token_urlsafe(32)'), [])

    def test_links_resolve_relative_to_document(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "target.md").write_text("# Target\n")
            source = root / "source.md"
            source.write_text("[ok](target.md#anchor) [remote](https://example.invalid/x) [bad](missing.md)")
            self.assertEqual(governance.local_link_errors(source), ["missing local link target: missing.md"])

    def test_arbitrary_product_code_is_not_allowed_at_root(self):
        self.assertFalse(governance.path_allowed("sales_logic.py"))
        self.assertFalse(governance.path_allowed("apps/unapproved_app/module.py"))
        self.assertTrue(governance.path_allowed("apps/cute_erp/cute_erp/api.py"))
        self.assertTrue(governance.path_allowed(".github/scripts/tool.py"))

    def test_missing_core_is_not_reported_as_clean(self):
        with tempfile.TemporaryDirectory() as directory:
            results = governance.core_state(Path(directory))
            self.assertTrue(all(row[0] == "UNVERIFIED" for row in results))

    def test_core_scan_detects_staged_and_untracked_changes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for app in ("frappe", "erpnext"):
                path = root / "development/frappe-bench/apps" / app
                path.mkdir(parents=True)
                subprocess.run(["git", "init", "-q", str(path)], check=True)
                (path / "core.py").write_text("original\n")
                subprocess.run(["git", "-C", str(path), "add", "core.py"], check=True)
            self.assertTrue(all(row[0] == "ERROR" for row in governance.core_state(root)))


if __name__ == "__main__":
    unittest.main()
