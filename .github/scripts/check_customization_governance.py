#!/usr/bin/env python3
"""Source-only governance checks. Never modifies files or runs/deploys an app."""

import argparse
import re
import subprocess
from pathlib import Path

TOPICS = (
    "customization architecture frontend responsive-design ui-ux backend database "
    "security multi-company api coding-standards performance upgrade-compatibility "
    "testing git-workflow deployment"
).split()
REQUIRED = [
    "AGENTS.md",
    ".agents/skills/erpnext-customization/SKILL.md",
    "docs/standards/index.md",
    "docs/standards/compliance.md",
    "docs/standards/project-audit.md",
    "docs/features/index.md",
    *[f"docs/standards/{name}.md" for name in TOPICS],
    *[f"docs/templates/{name}.md" for name in ("requirements", "plan", "validation")],
]
SOURCE_SUFFIXES = {".py", ".js", ".ts", ".tsx", ".jsx", ".css", ".scss", ".html", ".vue"}
IGNORED_PARTS = {"node_modules", "__pycache__", ".git", "dist", "build", ".venv", "env"}


def git(root, *args):
    return subprocess.run(
        ["git", "-C", str(root), *args], capture_output=True, check=True
    ).stdout.decode("utf-8", errors="replace")


def local_link_errors(path):
    """Check repository-local Markdown destinations, without fetching remote URLs."""
    errors = []
    text = path.read_text(encoding="utf-8")
    for destination in re.findall(r"\[[^\]\n]+\]\(([^)\n]+)\)", text):
        destination = destination.split("#", 1)[0].strip().strip("<>")
        if not destination or re.match(r"[a-zA-Z][\w+.-]*:", destination):
            continue
        if destination.startswith("/"):
            errors.append("absolute local link is not portable")
        elif not (path.parent / destination).exists():
            errors.append(f"missing local link target: {destination}")
    return errors


def review_findings(text):
    patterns = {
        "permission/validation bypass requires explicit review": r"\bignore_(?:permissions|validate)\s*=\s*True",
        "administrator impersonation requires explicit review": r"frappe\.set_user\(\s*['\"]Administrator['\"]",
        "full or endpoint override needs impact review": r"\boverride_(?:doctype_class|whitelisted_methods)\s*=",
        "direct SQL write/schema operation needs review": r"\.sql\(\s*[frbu]*['\"]{1,3}\s*(?:UPDATE|DELETE|INSERT|ALTER|DROP|TRUNCATE)\b",
        "guest API needs authentication/exposure review": r"allow_guest\s*=\s*True",
    }
    return [
        (label, text.count("\n", 0, match.start()) + 1)
        for label, expression in patterns.items()
        for match in re.finditer(expression, text, flags=re.IGNORECASE)
    ]


def secret_lines(text):
    # High-confidence signatures only. Do not print matched values.
    expression = r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[A-Z0-9]{16}\b"
    return [text.count("\n", 0, m.start()) + 1 for m in re.finditer(expression, text)]


def core_state(root):
    results = []
    for app in ("frappe", "erpnext"):
        path = root / "development" / "frappe-bench" / "apps" / app
        if not (path / ".git").exists():
            results.append(("UNVERIFIED", app, "nested repository unavailable"))
            continue
        status = git(path, "status", "--porcelain=v1", "--untracked-files=all")
        # Include staged, unstaged, deleted and untracked changes in the finding.
        results.append(("ERROR" if status else "CHECKED", app,
                        "core repository is dirty" if status else "clean working tree"))
    return results


def changed_paths(root, base):
    if base:
        if base.startswith("-"):
            raise ValueError("Invalid base revision")
        git(root, "rev-parse", "--verify", f"{base}^{{commit}}")
    tracked = git(root, "diff", "--name-only", "-z", base or "HEAD", "--")
    untracked = git(root, "ls-files", "--others", "--exclude-standard", "-z")
    return set(filter(None, (tracked + untracked).split("\0")))


def path_allowed(name):
    # Existing container/docs tooling is retained, not treated as product code.
    return name.startswith((
        "apps/cute_erp/", ".github/", ".agents/", "docs/", "tests/", "images/",
        "resources/", "devcontainer-example/", ".devcontainer/", "references/",
        "development/vscode-example/",
    )) or name in {"development/installer.py", "install_x11_deps.sh"}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--base", help="Compare changed source paths against this Git commit")
    parser.add_argument("--check-core", action="store_true", help="Inspect local nested core repositories")
    parser.add_argument("--strict", action="store_true", help="Fail on review findings or missing core evidence too")
    args = parser.parse_args(argv)
    root = args.root.resolve()
    errors, reviews, unverified = [], [], []

    for name in REQUIRED:
        path = root / name
        if not path.is_file():
            errors.append(f"missing required artifact: {name}")
            continue
        errors.extend(f"{name}: {error}" for error in local_link_errors(path))
    skill = root / ".agents/skills/erpnext-customization/SKILL.md"
    if skill.exists():
        text = skill.read_text()
        if not re.match(r"\A---\nname: erpnext-customization\ndescription: [^\n]+\n---\n", text):
            errors.append("skill metadata missing required name/description frontmatter")

    for path in sorted((root / "apps").rglob("*")):
        if not path.is_file() or any(part in IGNORED_PARTS for part in path.relative_to(root).parts):
            continue
        if path.suffix not in SOURCE_SUFFIXES | {".toml", ".json", ".yaml", ".yml", ".env"}:
            continue
        name = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8", errors="replace")
        errors.extend(f"{name}:{line}: possible credential signature (value redacted)" for line in secret_lines(text))
        if path.suffix in SOURCE_SUFFIXES:
            reviews.extend(f"{name}:{line}: {label}" for label, line in review_findings(text))

    try:
        paths = changed_paths(root, args.base)
        tracked_paths = set(filter(None, git(root, "ls-files", "-z").split("\0")))
        for name in sorted(paths | tracked_paths):
            if name.startswith(("development/frappe-bench/apps/frappe/", "development/frappe-bench/apps/erpnext/")):
                errors.append(f"core source must not be tracked in workspace: {name}")
            if name in paths and Path(name).suffix in SOURCE_SUFFIXES and not path_allowed(name):
                errors.append(f"changed source outside approved product/tooling locations: {name}")
        for name in sorted(tracked_paths):
            if name.startswith("references/admin-template/"):
                reviews.append("TailAdmin reference is tracked: verify redistribution rights before publishing")
                break
    except (subprocess.CalledProcessError, ValueError):
        errors.append("Git/base inspection failed; provide an available valid commit")

    if args.check_core or args.strict:
        for status, app, detail in core_state(root):
            message = f"{app}: {detail}"
            if status == "ERROR":
                errors.append(message)
            elif status == "UNVERIFIED":
                unverified.append(message)
            else:
                print(f"CHECKED {message}")
    else:
        unverified.append("nested core repositories not checked; use --check-core in DEV")
    for status, messages in (("ERROR", errors), ("REVIEW", reviews), ("UNVERIFIED", unverified)):
        for message in messages:
            print(f"{status} {message}")
    print(f"Source checks: {len(errors)} error(s), {len(reviews)} review finding(s), {len(unverified)} unverified item(s).")
    print("Not a security certification, responsive signoff, UAT acceptance or release approval.")
    return int(bool(errors or (args.strict and (reviews or unverified))))


if __name__ == "__main__":
    raise SystemExit(main())
