#!/usr/bin/env bash
# Run inside the Frappe container from the bench directory.
set -euo pipefail
app_source="$(cd "$(dirname "$0")" && pwd)"
test -d sites && test -d apps && test -d env || { echo "Run from the bench directory." >&2; exit 1; }
env/bin/python - "$app_source" <<'PY'
import os
import sys
from pathlib import Path
source = Path(sys.argv[1]).resolve()
link = Path('apps/cute_erp')
if link.exists() or link.is_symlink():
    if link.resolve() != source or not link.is_symlink():
        raise SystemExit('apps/cute_erp already exists with different source or is not a symlink.')
    link.unlink()
link.symlink_to(os.path.relpath(source, link.parent.resolve()), target_is_directory=True)
PY
bench pip install --no-deps -e "$app_source"
env/bin/python - <<'PY'
from pathlib import Path
path = Path('sites/apps.txt')
apps = path.read_text().splitlines()
if 'cute_erp' not in apps:
    path.write_text('\n'.join([*apps, 'cute_erp']) + '\n')
PY
echo "Linked cute_erp. Install it on the intended site with bench --site <site> install-app cute_erp."
