# OpenCode Go Allowance Meter

An OpenCode plugin that shows your OpenCode usage allowance after every run, for
**free**, **Go**, **Go Plus**, and **Go Teams** workspaces.

- **Go / Go Plus / Go Teams:** 5-hour, weekly, and monthly remaining percentages.
- **Free:** free-tier status, with the reset countdown when OpenCode reports that
  the daily free limit was reached.
- **Console budgets:** remaining amount in the command dialog.
- Works in **OpenCode Desktop** and the **terminal TUI**.

## Install

Requires OpenCode **2.4.5 or later**.

1. Clone this repository into your OpenCode plugins directory:

   ```sh
   git clone https://github.com/vamsikrishna726/opencode-go-allowance-meter \
     ~/.config/opencode/plugins/go-allowance-meter
   ```

2. Add the plugin to `~/.config/opencode/opencode.json`:

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "plugins": ["./plugins/go-allowance-meter"]
   }
   ```

3. OpenCode reloads plugins automatically. If it does not, run `/reload`.

The desktop bundle is prebuilt in `dist/gui-experimental.cjs`, so no build step is
needed to use the plugin.

## Where it shows

- OpenCode Desktop: a status strip in the `window.bottom` slot.
- Terminal TUI: `prompt.footer.status` and `home.footer.status`.
- Command palette: **Show usage limits**.
- Terminal TUI command: `/go` (or `/allowance`, `/usage`).

The status refreshes when a run finishes, with retries after 2.5s and 6s to catch
the Console usage update lag. It also refreshes after a failed step, such as
hitting a Go or free limit.

## Plans

### Go, Go Plus, and Go Teams

All three plans use the same `rolling` (5-hour), `weekly`, and `monthly` meters,
so the plugin works for every one of them. The status shows the percentage left
rather than the percentage used.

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

## Files

- `src/index.ts` — server part, only gives the plugin its id.
- `src/gui.tsx` — desktop status strip and command.
- `src/tui.tsx` — terminal footer status and `/go` command.
- `dist/gui-experimental.cjs` — prebuilt desktop bundle.

## Rebuild the desktop bundle

```sh
npm install
npm run build
```

The server watches `dist/gui-experimental.cjs` and reloads the plugin.

## License

MIT
