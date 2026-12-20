# OpenCode Go Allowance Meter

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![OpenCode 2.6.0+](https://img.shields.io/badge/OpenCode-2.6.0%2B-blue)](https://opencode.ai)
[![GitHub release](https://img.shields.io/github/v/release/vamsikrishna726/opencode-go-allowance-meter)](https://github.com/vamsikrishna726/opencode-go-allowance-meter/releases)
[![CI](https://github.com/vamsikrishna726/opencode-go-allowance-meter/actions/workflows/ci.yml/badge.svg)](https://github.com/vamsikrishna726/opencode-go-allowance-meter/actions/workflows/ci.yml)

An OpenCode plugin that shows your OpenCode usage allowance after every run, for
**free**, **Go**, **Go Plus**, and **Go Teams** workspaces.

![Preview of the clickable desktop status strip, usage dialog, and TUI dialog](assets/preview.png)

*Illustrative preview of the clickable desktop status strip, usage dialog, and TUI dialog.*

## Features

- **Go / Go Plus / Go Teams:** 5-hour, weekly, and monthly remaining percentages.
- **Usage dialog:** workspace and plan details, color-coded progress bars, reset
  countdowns, and Console budgets in both OpenCode Desktop and the terminal TUI.
- **One-click access:** click the desktop status strip, use the project menu
  entry, the `Cmd/Ctrl+Shift+U` keybind, the **Show usage limits** command, or
  `/go` in the composer/TUI.
- **Free plan:** free-tier status, with the reset countdown when OpenCode reports
  that the daily free limit was reached.
- **Status at a glance:** a theme-aware desktop status strip with a status dot,
  plan pill, severity colors, next-reset metadata, and a cached last-known
  snapshot with a stale indicator when refreshes fail; a colored TUI footer.
- **Low-allowance alerts:** warning at 25% and 10% remaining, plus notifications
  when OpenCode reports exhausted Go allowance, quotas, budgets, or the free
  daily limit. Alerts are deduplicated per reset window and throttled so they do
  not spam.
- **Copy summary:** copy a plain-text usage summary from the desktop dialog.
- **Stays fresh:** refreshes after each run with cancellable retries to catch
  Console usage lag, and a Refresh button in the desktop dialog.
- **No API keys** and no configuration beyond adding the plugin.

## Requirements

- OpenCode **2.6.0 or later** (Desktop or TUI). OpenCode 2.6 replaced the old
  Electron GUI bundle with native Psychoscript GUI plugins; users on older
  releases should stay on
  [`v1.2.1`](https://github.com/vamsikrishna726/opencode-go-allowance-meter/releases/tag/v1.2.1).
- **Node.js 22.6+** only for running the test suite. Nothing needs to be built:
  OpenCode Desktop loads the Psychoscript GUI files directly, and the TUI and
  server load the TypeScript sources directly.

The plugin requires OpenCode 2.6.0+ and is tested against OpenCode 2.6.1 and
2.6.5. It uses OpenCode's experimental usage endpoint, so a future OpenCode
release may change the data shape.

## Install

### OpenCode plugin CLI

Requires OpenCode 2.6.0 or later.

```sh
opencode plugin add git+https://github.com/vamsikrishna726/opencode-go-allowance-meter.git
```

Append `#v1.3.0` to pin a release. The
`github:vamsikrishna726/opencode-go-allowance-meter` shortcut also works when
your GitHub SSH key is configured.

On some Windows desktop builds the native package installer fails while
preparing a Git package; use the one-line installer below in that case.

### One-line install

macOS / Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/vamsikrishna726/opencode-go-allowance-meter/main/install.sh | sh
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/vamsikrishna726/opencode-go-allowance-meter/main/install.ps1 | iex
```

The installer clones the plugin into
`~/.config/opencode/plugins/go-allowance-meter` and adds it to `opencode.json`.
It needs `git`; on macOS/Linux it also needs Node.js or Python 3 to update the
config. Re-run the same command to update.

Both installers are committed in this repository as `install.sh` and
`install.ps1`, so you can read them before running anything.

### Updating

If the Desktop status strip or usage dialog stopped loading after updating to
OpenCode 2.6, update the plugin to `v1.3.0` or later:

- **Installed with the one-line installer:** re-run the same command. It runs
  `git pull --ff-only` in the existing plugin folder.
- **Installed with `opencode plugin add`:** run:

  ```sh
  opencode plugin update
  ```

  Pass the configured plugin target to update only this plugin.
- **Cloned manually:** update the clone yourself:

  ```sh
  git -C ~/.config/opencode/plugins/go-allowance-meter pull --ff-only
  ```

On Windows PowerShell, the plugin folder is
`$env:USERPROFILE\.config\opencode\plugins\go-allowance-meter`. OpenCode reloads
plugins automatically; run `/reload` if the update does not appear. In Desktop,
check **Settings > Extensions > Plugins** and make sure **Go Allowance Meter**
is enabled. Restart the TUI if `/go` is missing.

### Manual install

1. Clone this repository into your OpenCode plugins directory:

   ```sh
   git clone https://github.com/vamsikrishna726/opencode-go-allowance-meter \
     ~/.config/opencode/plugins/go-allowance-meter
   ```

   On Windows (PowerShell):

   ```powershell
   git clone https://github.com/vamsikrishna726/opencode-go-allowance-meter "$env:USERPROFILE\.config\opencode\plugins\go-allowance-meter"
   ```

2. Add the plugin to `~/.config/opencode/opencode.json` (on Windows,
   `%USERPROFILE%\.config\opencode\opencode.json`):

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "plugins": ["./plugins/go-allowance-meter"]
   }
   ```

3. OpenCode reloads plugins automatically. If it does not, run `/reload`. On
   first load OpenCode Desktop asks you to approve the GUI plugin; enabling it
   turns on the desktop status strip and usage dialog.

The Desktop GUI half is loaded directly from `plugin.toml`, `init.js`, and
`core.js` (Psychoscript), and the TUI loads `src/tui.tsx`, so no build step is
needed to use the plugin.

## Uninstall

Remove `"./plugins/go-allowance-meter"` from the `plugins` array and delete the
folder, then run `/reload`.

## Usage

### Desktop

The theme-aware status strip appears at the bottom of the window:

![Go allowance status strip at the bottom of OpenCode Desktop](assets/status-bar.png)

```text
● GO ALLOWANCE  [Go]  5h 97% left · week 99% left · month 94% left        Next reset in 2h 14m
```

- The status dot and percentages shift from the normal text color to amber when
  25% or less remains and red when 10% or less remains or any meter is limited.
- Hover a meter for its used percentage and exact reset time.
- On Free workspaces the strip shows free-model availability, the reset
  countdown after the limit is reached, or the first Console budget remaining.

![Demo: clicking the status strip opens the usage dialog](assets/demo.gif)

Click the status strip (or run **Show usage limits** from the command palette,
the project menu, the `Cmd/Ctrl+Shift+U` keybind, or `/go` in the composer) for
the usage dialog. It shows the workspace, plan, per-meter progress bars with
reset times, any free-limit countdown, Console budgets, and the last sync time.
Use **Copy summary** to copy the details as text, **Refresh** to re-sync with
Console, and **Done** (or Escape) to close it.

If a refresh fails, the last known snapshot stays visible with an amber **Stale**
badge and a **Last synced …** timestamp instead of dropping back to `Usage —`.
Alerts fire once when a meter or budget crosses 25% and 10% remaining, when a
limit error arrives from OpenCode, and when the free daily limit is reached;
they are deduplicated across reloads.

### Terminal TUI

The same status appears in the prompt and home footers with theme colors. Run
`/go`, `/allowance`, or `/usage` for the usage dialog, which renders the same
sections as a native TUI panel. Escape closes it.

## Status examples

| State | What you see |
| --- | --- |
| Go / Go Plus / Go Teams | `Go · 5h 97% left · week 99% left · month 94% left` |
| Any meter exhausted | `Go · … · LIMITED` |
| Free plan | `Free · free models available` |
| Free limit reached | `Free · limit reached · resets in 2h 14m` |
| Waiting for the first sync | `Usage —` |
| Not signed in | `Usage · not signed in` |

## Plans

### Go, Go Plus, and Go Teams

All three plans use the same `rolling` (5-hour), `weekly`, and `monthly` meters,
so the plugin works for every one of them. The allowance is shared across models,
so switching models does not reset the meters. The status shows the percentage
left rather than the percentage used.

The usage API does not expose which Go plan the workspace is on, so the label is
**Go** unless a newer server reports a plan name in the usage response. The
plugin already reads optional `plan` / `planName` fields if they appear.

### Free

OpenCode's free models have a daily message limit counted per network. The usage
API does not expose a remaining count for that limit; OpenCode reports the reset
time only after a request is refused with `provider.free-limit`. The plugin
watches for that event, stores the reset time, and shows:

- `Free · free models available` before the limit is reached.
- `Free · limit reached · resets in 2h 14m` after it is reached.

If the workspace has Console budgets, the dialog lists how much of each budget is
left, with a progress bar and reset time.

## Data source

The plugin reads `GET /api/experimental/usage/limits`, which returns the Go
meters as percentages of the shared allowance, the workspace, and any Console
budgets. No model pricing is involved.

Successful responses are cached in a small local plugin store together with the
sync timestamp so the status can render immediately on the next launch. The
alert dedupe state is stored beside it.

The free reset time comes from `session.step.failed` events whose error type is
`provider.free-limit`, using the event's `retryAfterMs`. That reset time is
persisted so the status survives a window reload.

## Privacy

The plugin reads the local OpenCode server's usage API and listens to local
session events. It does not send your data anywhere itself.

## Troubleshooting

- **The status shows `Usage —` for more than a few seconds.** Run a message or
  run `/go` to trigger a sync. The first sync happens after the first completed
  step.
- **A paid plan shows `Free · free models available`.** The location is not signed
  in to an OpenCode Console workspace with an active Go subscription. Run
  `/connect` and sign in.
- **The plugin is not listed.** Check that the `plugins` path in
  `opencode.json` points at the cloned folder, run `opencode plugin list`, then
  run `/reload`.
- **The Desktop strip and dialog do not appear.** OpenCode Desktop 2.6.0 or
  later is required for the Psychoscript GUI half. Update OpenCode, then check
  **Settings > Extensions > Plugins** and make sure the plugin is enabled.
  Users on OpenCode 2.4.5–2.5.x should stay on
  [`v1.2.1`](https://github.com/vamsikrishna726/opencode-go-allowance-meter/releases/tag/v1.2.1).
- **`/go` is missing in the TUI.** Restart the TUI after installing the plugin;
  TUI commands are registered at startup.
- **The free countdown does not appear.** OpenCode only reports the free-limit
  reset time after the daily limit is hit. Before that, there is no numeric
  remaining value to show.
- **Usage looks stale after a long run.** Open the dialog and press **Refresh**,
  or run `/go` in the TUI to force a sync. If the status shows a **Stale** badge,
  the last refresh failed and the displayed values are the last known snapshot;
  the **Last synced** timestamp shows their age.
- **Too many allowance notifications.** Alerts are already deduplicated per reset
  window and throttled per limit event. They fire only once per threshold
  (25% then 10%) for each meter or budget.
- **Colors look wrong.** The plugin follows the active OpenCode theme and color
  mode; switching theme or reopening the window reapplies them.

## Development

```sh
npm install
npm test
npm run check:gui
```

Nothing is compiled or bundled: OpenCode Desktop loads `plugin.toml`,
`init.js`, and `core.js` as a Psychoscript GUI plugin, the TUI loads
`src/tui.tsx`, and the server loads `src/index.ts`. `core.js` is the CommonJS
port of `src/core.ts` for the GUI half; `tests/gui-core.test.mjs` verifies that
the two stay in sync and that the manifest and exports resolve correctly. The
view-model tests in `tests/core.test.ts` use Node's built-in test runner and
TypeScript type stripping (Node.js 22.6+).

Saving a plugin file reloads it in a Desktop launched with `--plugin-hot`; in a
normal session run `/reload` after changing files. The old `build:dist` script
remains as a no-output alias for `check:gui` so existing CI keeps working now
that there is no bundle to build.

## Project structure

- `plugin.toml` — Desktop GUI manifest (Psychoscript contract 1.5).
- `init.js` — Desktop GUI half: status strip, usage dialog, command, keybind,
  cached snapshot, and notifications.
- `core.js` — CommonJS port of the shared logic for the Desktop GUI.
- `index.ts`, `tui.tsx` — root entry shims for local plugin folders loaded
  without relying on `package.json` exports.
- `src/index.ts` — server part, only gives the plugin its id.
- `src/core.ts` — shared types, view-model builder, formatting, and free-reset
  parsing.
- `src/tui.tsx` — terminal footer status and `/go` command/dialog.
- `tests/core.test.ts` — unit tests for the shared logic.
- `tests/gui-core.test.mjs` — parity and manifest tests for the Desktop GUI half.
- `assets/preview.png` — preview image used in this README.
- `assets/status-bar.png` — status strip preview used in the Usage section.
- `assets/demo.gif` — animated demo of the strip opening the usage dialog.

## Contributing

Issues and pull requests are welcome. Open an issue at
[github.com/vamsikrishna726/opencode-go-allowance-meter/issues](https://github.com/vamsikrishna726/opencode-go-allowance-meter/issues).
Keep changes focused, run `npm test` and `npm run check:gui` before committing,
and describe which plan you tested (Free, Go, Go Plus, or Go Teams).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
