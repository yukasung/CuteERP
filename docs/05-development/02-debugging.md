---
title: Debugging
---

## CuteERP DEV reload

The local Compose service runs the version-controlled `resources/Procfile.dev`.
It enables Python reload with `bench serve --port 8000` and runs the installed
esbuild watcher with `--watch --live-reload` for Desk asset bundles. No image
rebuild is needed when editing mounted app source.

This Frappe version's `bench watch` wrapper attempts an island-toolchain install.
The Procfile calls the already installed esbuild entrypoint directly to avoid
installing dependencies or starting extra frontend services. This watches standard
bundles, not island/studio frontend builds. Review this choice when upgrading.
No core source file is modified.

The local `.devcontainer/` folder is ignored by Git. On a fresh setup, set the
existing `frappe` service command in `.devcontainer/docker-compose.yml` to:

```yaml
command: bash -lc 'cd /workspace/development/frappe-bench && exec bench start --procfile /workspace/resources/Procfile.dev'
```

After changing that local Compose command, apply it from the host:

```sh
docker compose -p erpnextworkspace_devcontainer -f .devcontainer/docker-compose.yml up -d --no-deps frappe
```

Confirm the actual Compose project name first; do not create a duplicate stack.
On subsequent Procfile-only changes, restarting the Frappe container is sufficient.
The site remains <http://development.localhost:8000/login>.

- Python edits should restart the development web process automatically.
- Bundled CSS/JS is rebuilt by the watcher; Desk can reload when it receives
  successful build events over its existing Socket.IO connection.
- Login HTML and direct `/assets/cute_erp/css/login.css` edits are not bundle
  rebuild events. Reload Login manually or through the browser tool; bypass cache
  or increment its versioned asset URL when necessary.
- A page reload discards unsaved input. Codex must use a separate test tab when
  preserving work, then inspect the actual page after each UI edit.
- If browser access is unavailable, mark visual/interaction checks unverified.
  Do not claim automatic browser refresh from process or HTTP checks alone.

This is **DEV only**. UAT/PROD continue to use approved builds and releases.
Rollback is to restore the local Compose command's previous Procfile path,
`/workspace/.devcontainer/Procfile.runtime`, and recreate only the Frappe service.
That preserved local file runs the original `--noreload` configuration without a
watch process. No database or volume operation is required.

Verified on DEV on 2026-12-08: Compose configuration validated; only the Frappe
service was recreated; watcher logged `Watching for changes...`; an mtime-only
change to the custom Login Python module triggered `Detected change ... reloading`
and a new web child process; `/login` returned HTTP 200 afterward. Both nested
core diffs/status remained identical to the pre-task baseline. Browser live reload
and UI interaction remain unverified; process/HTTP evidence does not prove them.

Add the following configuration to `launch.json` `configurations` array to start bench console and use debugger. Replace `development.localhost` with appropriate site. Also replace `frappe-bench` with name of the bench directory.

```json
{
  "name": "Bench Console",
  "type": "python",
  "request": "launch",
  "program": "${workspaceFolder}/frappe-bench/apps/frappe/frappe/utils/bench_helper.py",
  "args": ["frappe", "--site", "development.localhost", "console"],
  "pythonPath": "${workspaceFolder}/frappe-bench/env/bin/python",
  "cwd": "${workspaceFolder}/frappe-bench/sites",
  "env": {
    "DEV_SERVER": "1"
  }
}
```
