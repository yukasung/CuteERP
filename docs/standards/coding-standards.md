# Coding conventions

Preserve existing valid conventions and scope changes tightly. Use meaningful
names, focused functions, explicit dependencies and clear error paths. Prefer
small readable code over generic abstractions and duplicate business rules.
Remove unused code introduced by the task; do not perform unrelated refactoring.

Python follows PEP 8 and existing Frappe conventions, useful type hints and
specific exception handling. Review broad exception catches and manual commits.
JavaScript should be modular, avoid unneeded globals and excessive DOM coupling;
CSS should be scoped, responsive, and avoid unnecessary `!important` or inline styles.
Translate user-facing text and document non-obvious business rules and contracts.

The existing project pre-commit setup uses Black, isort, pyupgrade, Prettier,
codespell, shellcheck, shfmt, hadolint and Compose checks. Do not replace it without
approval. Some hooks rewrite files or download tools: inspect diffs and use only
already available dependencies or obtain approval to install new ones.

Use descriptive test names and real behavioral assertions. Avoid tests that merely
repeat implementation or falsely claim integration through mocked boundaries.
Review new dependencies, licenses and version compatibility before seeking approval.
Do not add a new frontend framework simply because TailAdmin uses it.
