# Changelog

## v1.3.0 — 2026-12-20

- Rewrote the Desktop GUI half as a native Psychoscript plugin (`plugin.toml`,
  `init.js`, `core.js`) for OpenCode Desktop 2.6+, restoring the status strip,
  usage dialog, alerts, cached snapshot, and Copy summary after the legacy
  Electron bundle stopped loading.
- `./gui-experimental` now points to `plugin.toml`; local plugin folders also
  load through root `index.ts`, `tui.tsx`, `plugin.toml`, `init.js`, and
  `core.js` entrypoints.
- Added parity and manifest tests for the CommonJS GUI core and kept CI
  checking the GUI sources without a bundle build.
- Removed the legacy Electron bundle, Vite config, and prebuilt `dist/` output.
  No build step is required.
- Requires OpenCode 2.6.0+; OpenCode 2.4.5–2.5.x users should stay on v1.2.1.

## v1.2.1 — 2026-12-15

- Refreshed the README preview, Reddit preview, and status-strip screenshots for
  the v1.2.0 UI.
- Added a demo GIF and GitHub Actions CI that runs the tests, rebuilds the
  desktop bundle, and verifies the committed bundle is current.

## v1.2.0 — 2026-12-15

- Made the desktop status strip clickable, with hover/focus states, and added
  project-menu access, a `mod+shift+u` keybind, and `/go` slash support.
- Added a persisted last-known usage snapshot so the strip and TUI show cached
  data immediately, with `Last synced …` metadata and a Stale badge when
  refreshes fail.
- Added low-allowance alerts at 25% and 10% remaining plus notifications for
  exhausted Go allowance, quotas, Console/model budgets, and the free daily
  limit, deduplicated per reset window and throttled per event.
- Added a **Copy summary** action to the desktop usage dialog.
- Added unit coverage for snapshot encoding, threshold alerts, and alert copy.

## v1.1.0 — 2026-12-15

- Added a polished usage dialog in Desktop and TUI with workspace and plan
  details, color-coded progress bars, reset countdowns, free-limit callouts, and
  Console budgets.
- Reworked the desktop status strip with theme-aware styling, severity colors, a
  status dot, plan pill, tooltips, and next-reset metadata.
- Styled the TUI footer with theme colors and replaced the plain-text TUI alert
  with a structured native dialog.
- Extracted shared view-model and formatting logic into `src/core.ts` and added
  unit tests.
- Fixed the Desktop command detail toast (now uses the dialog API, with a
  correctly shaped toast fallback) and added a Refresh action.
- Cleaned up refresh timers, stale TUI requests, and preserved the last known
  usage on transient errors.
- Restored the missing `LICENSE` and preview assets, renamed the build script to
  `build:dist`, and expanded the README.

## v1.0.4 — 2026-12-08

- Renamed the `build` script to `build:dist` so `opencode plugin add` works for Git installs on every platform.

## v1.0.3 — 2026-12-07

- Styled the desktop status strip to match the preview (pill, colored meters, light/dark support).

## v1.0.2 — 2026-12-07

- Installers preserve existing package plugin entries and handle UTF-8 BOM configs.

## v1.0.1 — 2026-12-07

- Added `install.sh` and `install.ps1` one-line installers.
- Added preview image and full GitHub documentation.
- Added package metadata for the public repository.

## v1.0.0 — 2026-12-07

Initial release.

- Desktop status strip and `/go` TUI command.
- Shows remaining 5-hour, weekly, and monthly Go allowance for Go, Go Plus, and
  Go Teams.
- Shows free-plan status and the free-limit reset countdown when OpenCode reports
  it.
- Shows Console budget remaining in the command dialog.
