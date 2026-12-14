import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"
import {
  buildUsageView,
  collectThresholdAlerts,
  decodeSnapshot,
  encodeSnapshot,
  formatSyncedAgo,
  freeLimitCopy,
  freeResetFrom,
  LIMIT_ERRORS,
  LIMIT_EVENT_COOLDOWN_MS,
  limitEventCopy,
  money,
  parseSeen,
  type BudgetView,
  type Level,
  type Limits,
  type MeterView,
  type UsageView,
} from "./core.ts"

function tuiPalette(theme: any) {
  const text = theme?.text ?? {}
  const feedback = text.feedback ?? {}
  return {
    base: text.base,
    muted: text.muted ?? text.base,
    faint: text.faint ?? text.muted ?? text.base,
    accent: theme?.hue?.accent?.[500] ?? text.action?.primary?.base ?? text.base,
    success: feedback.success?.base ?? text.base,
    warning: feedback.warning?.base ?? text.base,
    error: feedback.error?.base ?? text.base,
    border: theme?.border?.base ?? text.muted ?? text.base,
  }
}

function levelColor(palette: ReturnType<typeof tuiPalette>, level: Level) {
  if (level === "warning") return palette.warning
  if (level === "critical" || level === "limited") return palette.error
  return palette.base
}

function barColor(palette: ReturnType<typeof tuiPalette>, level: Level) {
  if (level === "warning") return palette.warning
  if (level === "critical" || level === "limited") return palette.error
  return palette.success
}

function DetailRow(props: { label: string; value: string; palette: ReturnType<typeof tuiPalette> }) {
  return (
    <box flexDirection="row" justifyContent="space-between" gap={2}>
      <text fg={props.palette.muted}>{props.label}</text>
      <text fg={props.palette.base}>{props.value}</text>
    </box>
  )
}

function ProgressBar(props: {
  percentLeft: number
  level: Level
  palette: ReturnType<typeof tuiPalette>
  width?: number
}) {
  const width = () => props.width ?? 28
  const filled = () =>
    Math.max(0, Math.min(width(), Math.round((width() * props.percentLeft) / 100)))
  const color = () => barColor(props.palette, props.level)
  return (
    <text fg={color()}>
      {"█".repeat(filled())}
      <span style={{ fg: props.palette.border }}>{"░".repeat(width() - filled())}</span>
    </text>
  )
}

function MeterBlock(props: {
  meter: MeterView
  palette: ReturnType<typeof tuiPalette>
}) {
  return (
    <box flexDirection="column" gap={0}>
      <box flexDirection="row" justifyContent="space-between" gap={2}>
        <text fg={props.palette.base}>{props.meter.label}</text>
        <text fg={props.palette.muted}>
          <span style={{ fg: levelColor(props.palette, props.meter.level), bold: true }}>
            {props.meter.percentLeft}%
          </span>{" "}
          left
        </text>
      </box>
      <ProgressBar percentLeft={props.meter.percentLeft} level={props.meter.level} palette={props.palette} />
      <text fg={props.palette.faint}>
        {props.meter.percentUsed}% used · resets {props.meter.resetsLabel} ({props.meter.resetsIn})
      </text>
    </box>
  )
}

function BudgetBlock(props: {
  budget: BudgetView
  palette: ReturnType<typeof tuiPalette>
}) {
  return (
    <box flexDirection="column" gap={0}>
      <box flexDirection="row" justifyContent="space-between" gap={2}>
        <text fg={props.palette.base}>{props.budget.label}</text>
        <text fg={props.palette.muted}>
          <span style={{ fg: levelColor(props.palette, props.budget.level), bold: true }}>
            {money(props.budget.remaining)}
          </span>{" "}
          left of {money(props.budget.limit)}
        </text>
      </box>
      <ProgressBar percentLeft={props.budget.percentLeft} level={props.budget.level} palette={props.palette} />
      <text fg={props.palette.faint}>Resets {props.budget.resetsLabel}</text>
    </box>
  )
}

function Callout(props: { title: string; detail: string; palette: ReturnType<typeof tuiPalette> }) {
  return (
    <box
      flexDirection="column"
      border
      borderStyle="rounded"
      borderColor={props.palette.warning}
      paddingX={1}
    >
      <text fg={props.palette.warning}>
        <b>{props.title}</b>
      </text>
      <text fg={props.palette.muted}>{props.detail}</text>
    </box>
  )
}

function UsageDialog(props: {
  limits: () => Limits | null | undefined
  freeResetAt: () => number | null
  now: () => number
  stale: () => boolean
  syncedAt: () => number | null
}) {
  const ctx = usePlugin() as any
  const palette = tuiPalette(ctx.theme)
  const view = () => buildUsageView(props.limits(), props.freeResetAt(), props.now())

  const body = () => {
    const current = view()

    if (current.kind === "loading") {
      return (
        <box flexDirection="column" gap={0}>
          <text fg={palette.base}>Syncing usage limits…</text>
          <text fg={palette.muted} wrapMode="word">
            Usage limits appear after the first synced session. Send a message or reopen this dialog to
            try again.
          </text>
        </box>
      )
    }

    if (current.kind === "signed-out") {
      return (
        <box flexDirection="column" gap={0}>
          <text fg={palette.base}>Not signed in</text>
          <text fg={palette.muted} wrapMode="word">
            This location is not signed in to an OpenCode Console workspace.
          </text>
          <text fg={palette.muted} wrapMode="word">
            Run /connect to sign in, then reopen this dialog.
          </text>
        </box>
      )
    }

    return (
      <box flexDirection="column" gap={1}>
        <box flexDirection="column" gap={0}>
          {current.workspace && (
            <DetailRow label="Workspace" value={current.workspace} palette={palette} />
          )}
          <DetailRow label="Plan" value={current.plan} palette={palette} />
        </box>

        {current.kind === "go" && (
          <box flexDirection="column" gap={1}>
            <text fg={palette.faint}>ALLOWANCE</text>
            {current.meters.map((meter) => (
              <MeterBlock meter={meter} palette={palette} />
            ))}
            <text fg={palette.muted} wrapMode="word">
              Go, Go Plus, and Go Teams share the same metered allowance across models.
            </text>
          </box>
        )}

        {current.freeReset && (
          <Callout
            title="Free limit reached"
            detail={`Resets ${current.freeReset.in} · ${current.freeReset.label}`}
            palette={palette}
          />
        )}

        {current.kind === "free" && !current.freeReset && (
          <box flexDirection="column" gap={0}>
            <text fg={palette.faint}>FREE PLAN</text>
            <text fg={palette.muted} wrapMode="word">
              Free models are available. OpenCode reports the daily free limit reset time after the
              limit is reached.
            </text>
          </box>
        )}

        {current.budgets.length > 0 && (
          <box flexDirection="column" gap={1}>
            <text fg={palette.faint}>CONSOLE BUDGETS</text>
            {current.budgets.map((budget) => (
              <BudgetBlock budget={budget} palette={palette} />
            ))}
          </box>
        )}
      </box>
    )
  }

  return (
    <box flexDirection="column" gap={1} paddingX={1} width="100%">
      <box flexDirection="row" justifyContent="space-between" alignItems="center">
        <text fg={palette.base}>
          <b>OpenCode usage limits</b>
        </text>
        <text fg={palette.faint}>esc</text>
      </box>
      {body()}
      {(props.syncedAt() !== null || props.stale()) && (
        <box flexDirection="row" justifyContent="space-between" gap={2}>
          <text fg={palette.faint}>
            Last synced {formatSyncedAgo(props.syncedAt(), props.now())}
          </text>
          {props.stale() && (
            <text fg={palette.warning}>
              <b>Stale</b>
            </text>
          )}
        </box>
      )}
    </box>
  )
}

function Status(props: {
  limits: Limits | null | undefined
  freeResetAt: number | null
  now: number
  stale: boolean
}) {
  const ctx = usePlugin() as any
  const palette = tuiPalette(ctx.theme)
  const view = () => buildUsageView(props.limits, props.freeResetAt, props.now)

  const staleSuffix = () =>
    props.stale ? (
      <>
        <span style={{ fg: palette.faint }}>  ·  </span>
        <span style={{ fg: palette.warning, bold: true }}>stale</span>
      </>
    ) : null

  return (
    <text fg={palette.muted}>
      {(() => {
        const current = view()

        if (current.kind === "loading") return "Usage  ·  —"
        if (current.kind === "signed-out") return "Usage  ·  not signed in"

        if (current.kind === "go") {
          return (
            <>
              <span style={{ fg: palette.accent, bold: true }}>{current.plan}</span>
              <span style={{ fg: palette.faint }}>  ·  </span>
              {current.meters.map((meter, index) => (
                <span>
                  {index > 0 ? " · " : ""}
                  {meter.short}{" "}
                  <span style={{ fg: levelColor(palette, meter.level), bold: true }}>
                    {meter.percentLeft}%
                  </span>{" "}
                  left
                </span>
              ))}
              {current.limited && (
                <span style={{ fg: palette.error, bold: true }}>  ·  LIMITED</span>
              )}
              {staleSuffix()}
            </>
          )
        }

        if (current.freeReset) {
          return (
            <>
              <span style={{ fg: palette.accent, bold: true }}>Free</span>
              <span style={{ fg: palette.faint }}>  ·  </span>
              <span style={{ fg: palette.warning, bold: true }}>limit reached</span>
              {" · resets "}
              <span style={{ fg: palette.base, bold: true }}>{current.freeReset.in}</span>
              {staleSuffix()}
            </>
          )
        }

        const budget = current.budgets[0]
        return (
          <>
            <span style={{ fg: palette.accent, bold: true }}>Free</span>
            <span style={{ fg: palette.faint }}>  ·  </span>
            {budget ? (
              <span>
                <span style={{ fg: palette.base, bold: true }}>{money(budget.remaining)}</span>{" "}
                budget left
              </span>
            ) : (
              "free models available"
            )}
            {staleSuffix()}
          </>
        )
      })()}
    </text>
  )
}

export default Plugin.define({
  id: "go-allowance-meter.tui",
  async setup(context) {
    const [limits, setLimits] = createSignal<Limits | null | undefined>(undefined)
    const [now, setNow] = createSignal(Date.now())
    const [stale, setStale] = createSignal(false)
    const [freeState, updateFreeState] = context.storage.store("free-limit", {
      initial: { resetAt: null as number | null },
    })
    const [lastUsage, updateLastUsage] = context.storage.store("last-usage", {
      initial: { syncedAt: null as number | null, payload: null as string | null },
    })
    const [alertsState, updateAlerts] = context.storage.store("alerts", {
      initial: { seen: "{}" },
    })

    const cached = decodeSnapshot(lastUsage)
    if (cached.limits !== undefined) setLimits(cached.limits)

    const readSeen = () => parseSeen(alertsState.seen)
    const writeSeen = (seen: Record<string, string>) => {
      void updateAlerts((draft) => {
        draft.seen = JSON.stringify(seen)
      })
    }

    const notify = (title: string, message: string, variant: "warning" | "error") => {
      context.ui.toast.show({
        title,
        message,
        variant,
        duration: variant === "error" ? 8_000 : 7_000,
      })
      try {
        const pending = context.attention?.notify?.({ title, message })
        if (pending && typeof pending.catch === "function") pending.catch(() => {})
      } catch {
        // System notifications are optional.
      }
    }

    const checkAlerts = (current: UsageView, at: number) => {
      const items = collectThresholdAlerts(current, at)
      if (!items.length) return
      const seen = readSeen()
      let changed = false
      for (const item of items) {
        if (seen[item.key] === item.value) continue
        seen[item.key] = item.value
        changed = true
        notify(item.title, item.message, item.tone === "critical" ? "error" : "warning")
      }
      if (changed) writeSeen(seen)
    }

    const pending = new Set<ReturnType<typeof setTimeout>>()
    const cancelPending = () => {
      for (const timer of pending) clearTimeout(timer)
      pending.clear()
    }

    const location = () => context.location ?? context.data.location.default()
    const freeResetAt = () => {
      const at = freeState.resetAt
      return typeof at === "number" && at > now() ? at : null
    }

    let request = 0
    const refresh = async () => {
      const current = ++request
      try {
        const response = await context.client.usage.limits({ location: location() })
        if (current !== request) return false
        const next = (response.data ?? null) as Limits | null | undefined
        setLimits(next)
        setStale(false)
        if (next !== undefined) {
          const snapshot = encodeSnapshot(next, Date.now())
          void updateLastUsage((draft) => {
            draft.syncedAt = snapshot.syncedAt
            draft.payload = snapshot.payload
          })
        }
        const view = buildUsageView(limits(), freeResetAt(), now())
        if (view.kind !== "loading" && view.kind !== "signed-out") checkAlerts(view, now())
        return true
      } catch {
        if (current === request && limits() !== undefined) setStale(true)
        return false
      }
    }

    await refresh()

    const refreshSoon = () => {
      cancelPending()
      void refresh()
      for (const delay of [2500, 6000]) {
        const timer = setTimeout(() => {
          pending.delete(timer)
          void refresh()
        }, delay)
        pending.add(timer)
      }
    }

    const timer = setInterval(() => {
      const at = Date.now()
      setNow(at)
      const view = buildUsageView(limits(), freeResetAt(), at)
      if (view.kind !== "loading" && view.kind !== "signed-out") checkAlerts(view, at)
    }, 30_000)

    const offSucceeded = context.data.on("session.execution.succeeded", refreshSoon)
    const offIdle = context.data.on("session.idle", refreshSoon)
    const offFailed = context.data.on("session.step.failed", (event) => {
      const at = Date.now()
      const resetAt = freeResetFrom(event)
      if (resetAt) {
        void updateFreeState((draft) => void (draft.resetAt = resetAt))
        const seen = readSeen()
        const key = "event.free-limit"
        if (seen[key] !== String(resetAt)) {
          seen[key] = String(resetAt)
          writeSeen(seen)
          const copy = freeLimitCopy(resetAt, at)
          notify(copy.title, copy.message, "warning")
        }
      }
      const type = (event as any)?.data?.error?.type
      if (LIMIT_ERRORS.has(type)) {
        const seen = readSeen()
        const key = `event.${type}`
        const last = Number(seen[key] ?? 0)
        if (!Number.isFinite(last) || at - last > LIMIT_EVENT_COOLDOWN_MS) {
          seen[key] = String(at)
          writeSeen(seen)
          const copy = limitEventCopy(type)
          notify(copy.title, copy.message, "error")
        }
        refreshSoon()
      }
    })

    const offPrompt = context.ui.slot({
      append: "prompt.footer.status",
      render: () => (
        <Status
          limits={limits()}
          freeResetAt={freeResetAt()}
          now={now()}
          stale={stale()}
        />
      ),
    })

    const offHome = context.ui.slot({
      append: "home.footer.status",
      render: () => (
        <Status
          limits={limits()}
          freeResetAt={freeResetAt()}
          now={now()}
          stale={stale()}
        />
      ),
    })

    const openUsageDialog = () => {
      context.ui.dialog.show(() => (
        <UsageDialog
          limits={() => limits()}
          freeResetAt={() => freeResetAt()}
          now={() => now()}
          stale={() => stale()}
          syncedAt={() => lastUsage.syncedAt}
        />
      ))
      context.ui.dialog.set({ size: "large", centered: true })
    }

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "go-allowance.show",
          title: "Show usage limits",
          description: "View Go allowance, free plan status, and Console budgets",
          group: "Go",
          palette: true,
          slash: { name: "go", aliases: ["allowance", "usage"] },
          run: async () => {
            await refresh()
            openUsageDialog()
          },
        },
      ],
    }))

    return () => {
      clearInterval(timer)
      cancelPending()
      offSucceeded()
      offIdle()
      offFailed()
      offPrompt()
      offHome()
    }
  },
})
