# Changelog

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
