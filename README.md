# OpenCode Go Allowance Meter

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![OpenCode 2.4.5+](https://img.shields.io/badge/OpenCode-2.4.5%2B-blue)](https://opencode.ai)
[![GitHub release](https://img.shields.io/github/v/release/vamsikrishna726/opencode-go-allowance-meter)](https://github.com/vamsikrishna726/opencode-go-allowance-meter/releases)

An OpenCode plugin that shows your OpenCode usage allowance after every run, for
**free**, **Go**, **Go Plus**, and **Go Teams** workspaces.

![Preview of the desktop status strip, command dialog, and TUI footer](assets/preview.png)

*Illustrative preview of the desktop status strip, command dialog, and TUI footer.*

## Features

- **Go / Go Plus / Go Teams:** 5-hour, weekly, and monthly remaining percentages.
- **Free:** free-tier status, with the reset countdown when OpenCode reports that
  the daily free limit was reached.
- **Console budgets:** remaining amount in the command dialog.
- Works in **OpenCode Desktop** and the **terminal TUI**.
- Refreshes after each run, with retries to catch Console usage lag.
- No API keys and no configuration beyond adding the plugin.

## Requirements

- OpenCode **2.4.5 or later** (Desktop or TUI).
- **Node.js 20+** only if you rebuild the desktop bundle. The prebuilt bundle in
  `dist/` works without Node.js.

The plugin is built and tested against OpenCode 2.4.5. It uses OpenCode's
experimental usage endpoint, so a future OpenCode release may change the data
shape.

## Install

### OpenCode plugin CLI

Requires OpenCode 2.4.5 or later.

```sh
opencode plugin add git+https://github.com/vamsikrishna726/opencode-go-allowance-meter.git
```

Append `#v1.0.4` to pin a release. The
`github:vamsikrishna726/opencode-go-allowance-meter` shortcut also works when
your GitHub SSH key is configured.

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

The status strip appears at the bottom of the window:

![Go allowance status strip at the bottom of OpenCode Desktop](assets/status-bar.png)

```text
Go  ·  5h 97% left · week 99% left · month 94% left
```

Open the command palette and run **Show usage limits** for the full breakdown,
including reset times and Console budgets.

### Terminal TUI

The same status appears in the prompt and home footers. Run `/go`,
`/allowance`, or `/usage` for the detail dialog.

## Status examples

| State | What you see |
| --- | --- |
| Go / Go Plus / Go Teams | `Go · 5h 97% left · week 99% left · month 94% left` |
| Any meter exhausted | `Go · … · LIMITED` |
| Free plan | `Free · free models available` |
| Free limit reached | `Free · limit reached · resets in 2h 14m` |
| Waiting for the first sync | `Usage · —` |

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
left.

## Data source

The plugin reads `GET /api/experimental/usage/limits`, which returns the Go
meters as percentages of the shared allowance, the workspace, and any Console
budgets. No model pricing is involved.

The free reset time comes from `session.step.failed` events whose error type is
`provider.free-limit`, using the event's `retryAfterMs`. That reset time is
persisted so the status survives a window reload.

## Privacy

The plugin reads the local OpenCode server's usage API and listens to local
session events. It does not send your data anywhere itself.

## Troubleshooting

- **The status shows `Usage · —` for more than a few seconds.** Run a message or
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

## Development

```sh
npm install
npm run build:dist
```

The desktop bundle is written to `dist/gui-experimental.cjs`. The TUI loads
`src/tui.tsx` directly.

After changing `src/gui.tsx`, rebuild the bundle and let OpenCode reload it. The
server watches `dist/gui-experimental.cjs`.

## Project structure

- `src/index.ts` — server part, only gives the plugin its id.
- `src/gui.tsx` — desktop status strip and command.
- `src/tui.tsx` — terminal footer status and `/go` command.
- `dist/gui-experimental.cjs` — prebuilt desktop bundle.

## Contributing

Issues and pull requests are welcome. Open an issue at
[github.com/vamsikrishna726/opencode-go-allowance-meter/issues](https://github.com/vamsikrishna726/opencode-go-allowance-meter/issues).
Keep changes focused, rebuild `dist/gui-experimental.cjs` before committing, and
describe which plan you tested (Free, Go, Go Plus, or Go Teams).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
