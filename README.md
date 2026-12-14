# OpenCode Go Allowance Meter

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![OpenCode 2.4.5+](https://img.shields.io/badge/OpenCode-2.4.5%2B-blue)](https://opencode.ai)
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

- OpenCode **2.4.5 or later** (Desktop or TUI).
- **Node.js 22.6+** only if you rebuild the desktop bundle or run the test suite.
  The prebuilt bundle in `dist/` works without Node.js.

The plugin is built and tested against OpenCode 2.4.5. It uses OpenCode's
experimental usage endpoint, so a future OpenCode release may change the data
shape.

## Install

### OpenCode plugin CLI

Requires OpenCode 2.4.5 or later.

```sh
opencode plugin add git+https://github.com/vamsikrishna726/opencode-go-allowance-meter.git
```

Append `#v1.2.1` to pin a release. The
`github:vamsikrishna726/opencode-go-allowance-meter` shortcut also works when
your GitHub SSH key is configured.

On some Windows desktop builds of OpenCode 2.4.5 the native package installer
fails while preparing a Git package; use the one-line installer below in that
case.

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

3. OpenCode reloads plugins automatically. If it does not, run `/reload`.

The desktop bundle is prebuilt in `dist/gui-experimental.cjs`, so no build step is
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
  `opencode.json` points at the cloned folder, then run `/reload`.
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
npm run build:dist
npm test
```

The desktop bundle is written to `dist/gui-experimental.cjs`. The TUI loads
`src/tui.tsx` directly. Shared view-model and formatting logic lives in
`src/core.ts` and is covered by `tests/core.test.ts` using Node's built-in test
runner and TypeScript type stripping (Node.js 22.6+).

After changing `src/gui.tsx` or `src/gui-styles.ts`, rebuild the bundle and let
OpenCode reload it. The server watches `dist/gui-experimental.cjs`.

## Project structure

- `src/index.ts` — server part, only gives the plugin its id.
- `src/core.ts` — shared types, view-model builder, formatting, and free-reset
  parsing.
- `src/gui.tsx` — desktop status strip, usage dialog, and command.
- `src/gui-styles.ts` — theme-aware CSS for the desktop UI.
- `src/tui.tsx` — terminal footer status and `/go` command/dialog.
- `dist/gui-experimental.cjs` — prebuilt desktop bundle.
- `tests/core.test.ts` — unit tests for the shared logic.
- `assets/preview.png` — preview image used in this README.
- `assets/status-bar.png` — status strip preview used in the Usage section.
- `assets/demo.gif` — animated demo of the strip opening the usage dialog.

## Contributing

Issues and pull requests are welcome. Open an issue at
[github.com/vamsikrishna726/opencode-go-allowance-meter/issues](https://github.com/vamsikrishna726/opencode-go-allowance-meter/issues).
Keep changes focused, run `npm test`, rebuild `dist/gui-experimental.cjs` with
`npm run build:dist` before committing, and describe which plan you tested
(Free, Go, Go Plus, or Go Teams).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
