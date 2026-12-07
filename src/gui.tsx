import { Command, Plugin, Slot, Store, createKeyed, usePlugin } from "@opencode/plugin/gui"
import { Schema } from "effect"
import { createSignal, onCleanup } from "solid-js"

type Meter = { percent: number; limited: boolean; resetsAt: number }
type GoMeters = { rolling: Meter; weekly: Meter; monthly: Meter }
type Budget = { id: string; limit: number; spent: number; per: string; resetsAt: number }
type Limits = {
  workspace?: { id: string; name?: string; usageURL?: string }
  go?: GoMeters
  budgets?: Budget[]
  /** Forward-compatible: newer servers may report the plan name. */
  plan?: string
  planName?: string
}

const FALLBACK_RESET_MS = 3_600_000
const MAX_RESET_MS = 604_800_000

function pickSession(ctx: any) {
  const current = ctx.sessions.current()
  if (current?.location) return current
  return ctx.sessions.list().find((session: any) => session.location)
}

function resolve(ctx: any) {
  const session = pickSession(ctx)
  if (session?.location) {
    return { data: session.server?.data, location: session.location }
  }
  const data = ctx.servers.get("sidecar")?.data
  const location = data?.location?.default?.()
  if (data && location) return { data, location }
  return undefined
}

function readLimits(ctx: any): Limits | null | undefined {
  const resolved = resolve(ctx)
  const usage = resolved?.data?.location?.usage
  if (!usage?.limits || !resolved?.location) return undefined
  return usage.limits(resolved.location) as Limits | null | undefined
}

function syncLimits(ctx: any) {
  const resolved = resolve(ctx)
  const usage = resolved?.data?.location?.usage
  if (!usage?.sync || !resolved?.location) return Promise.resolve()
  return Promise.resolve(usage.sync(resolved.location)).catch(() => {})
}

function percentLeft(meter: Meter) {
  return Math.max(0, Math.min(100, Math.round(100 - meter.percent)))
}

function formatDuration(ms: number) {
  if (ms <= 0) return "now"
  const minutes = Math.ceil(ms / 60_000)
  const days = Math.floor(minutes / 1_440)
  const hours = Math.floor((minutes % 1_440) / 60)
  const mins = minutes % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

function formatReset(at: number) {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return "unknown"
  const sameDay = date.toDateString() === new Date().toDateString()
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
}

function money(value: number) {
  return `$${Math.max(0, value).toFixed(2)}`
}

function planLabel(limits: Limits | null | undefined) {
  if (!limits) return "Usage"
  const raw = limits.planName ?? limits.plan
  if (typeof raw === "string" && raw.trim()) {
    const key = raw.trim().toLowerCase()
    if (key === "go") return "Go"
    if (key === "go-plus" || key === "plus") return "Go Plus"
    if (key === "go-teams" || key === "teams") return "Go Teams"
    if (key === "free") return "Free"
    return raw.trim()
  }
  return limits.go ? "Go" : "Free"
}

function formatMeter(label: string, meter: Meter) {
  return `${label}: ${meter.percent}% used · ${percentLeft(meter)}% left${
    meter.limited ? " (limited)" : ""
  } — resets ${formatReset(meter.resetsAt)}`
}

function formatDetails(limits: Limits | null | undefined, freeResetAt: number | null, now: number) {
  if (limits === undefined) {
    return "Usage limits are not available yet. They appear after the first synced session."
  }
  if (limits === null) return "This location is not signed in to an OpenCode Console workspace."

  const lines: string[] = []
  if (limits.workspace?.name) lines.push(`Workspace: ${limits.workspace.name}`)
  lines.push(`Plan: ${planLabel(limits)}`)

  if (limits.go) {
    lines.push(
      formatMeter("5-hour", limits.go.rolling),
      formatMeter("Weekly", limits.go.weekly),
      formatMeter("Monthly", limits.go.monthly),
      "",
      "Go, Go Plus and Go Teams use the same metered allowance.",
    )
    if (freeResetAt !== null && freeResetAt > now) {
      lines.push(
        `Free limit reached. Resets ${formatReset(freeResetAt)} (in ${formatDuration(
          freeResetAt - now,
        )}).`,
      )
    }
  } else {
    lines.push("Free plan: free models are available.")
    if (freeResetAt !== null && freeResetAt > now) {
      lines.push(
        `Free limit reached. Resets ${formatReset(freeResetAt)} (in ${formatDuration(
          freeResetAt - now,
        )}).`,
      )
    } else {
      lines.push("OpenCode reports the free limit reset time only after the limit is reached.")
    }
  }

  if (limits.budgets?.length) {
    lines.push("", "Budgets:")
    for (const budget of limits.budgets) {
      const kind = budget.per === "model" ? "model budget" : "budget"
      lines.push(
        `- ${money(budget.limit - budget.spent)} left of ${money(budget.limit)} (${kind}, resets ${formatReset(
          budget.resetsAt,
        )})`,
      )
    }
  }

  return lines.join("\n")
}

function freeResetFrom(event: any) {
  const error = event?.data?.error
  if (!error || error.type !== "provider.free-limit") return undefined
  const retry = typeof error.retryAfterMs === "number" ? error.retryAfterMs : FALLBACK_RESET_MS
  if (!Number.isFinite(retry) || retry < 0 || retry > MAX_RESET_MS) return undefined
  const created = typeof event.created === "number" ? event.created : Date.now()
  const at = created + retry
  return Number.isFinite(at) ? at : undefined
}

function GoStatus() {
  const ctx = usePlugin() as any
  const [now, setNow] = createSignal(Date.now())

  const timer = setInterval(() => setNow(Date.now()), 30_000)
  onCleanup(() => clearInterval(timer))

  const limits = () => readLimits(ctx)
  const freeResetAt = () => {
    const at = ctx.stores?.freeLimit?.value?.resetAt
    return typeof at === "number" && at > now() ? at : null
  }

  void syncLimits(ctx)

  createKeyed(
    () => ctx.servers.get("sidecar")?.data,
    (data: any) => {
      onCleanup(
        data.on("session.execution.succeeded", () => {
          void syncLimits(ctx)
          setTimeout(() => void syncLimits(ctx), 2500)
          setTimeout(() => void syncLimits(ctx), 6000)
        }),
      )

      onCleanup(
        data.on("session.step.failed", (event: any) => {
          const at = freeResetFrom(event)
          if (at) ctx.stores.freeLimit.set({ resetAt: at })
          const type = event?.data?.error?.type
          if (
            type === "provider.go-limit" ||
            type === "provider.quota" ||
            type === "provider.budget-limit" ||
            type === "provider.model-budget-limit"
          ) {
            void syncLimits(ctx)
            setTimeout(() => void syncLimits(ctx), 2500)
            setTimeout(() => void syncLimits(ctx), 6000)
          }
        }),
      )
    },
  )

  const dark = () => (ctx.appearance?.mode?.() ?? "dark") === "dark"
  const c = () => ({
    muted: dark() ? "#8b949e" : "#57606a",
    text: dark() ? "#e6edf3" : "#1f2328",
    faint: dark() ? "#6e7681" : "#6e7781",
    line: dark() ? "#30363d" : "#d0d7de",
    pill: dark() ? "#1f6feb" : "#0969da",
    warn: "#d29922",
    bad: "#f85149",
  })
  const row = () => ({
    display: "flex",
    "align-items": "center",
    gap: "10px",
    "font-size": "12px",
    "line-height": "1.4",
    "white-space": "nowrap",
    overflow: "hidden",
    color: c().muted,
    padding: "0 4px",
  })
  const brand = () => ({
    "font-size": "10px",
    "letter-spacing": "0.08em",
    "text-transform": "uppercase",
    color: c().faint,
  })
  const pill = () => ({
    background: c().pill,
    color: "#fff",
    "border-radius": "999px",
    padding: "2px 8px",
    "font-size": "10px",
    "font-weight": "700",
  })
  const value = () => ({ color: c().text, "font-weight": "700" })
  const sep = () => ({ color: c().line })

  const content = () => {
    const current = limits()
    if (current === undefined) {
      return (
        <>
          <span style={brand()}>Usage</span>
          <span style={{ color: c().faint }}>—</span>
        </>
      )
    }
    if (current === null) {
      return (
        <>
          <span style={brand()}>Usage</span>
          <span style={{ color: c().faint }}>not signed in</span>
        </>
      )
    }
    if (current.go) {
      const go = current.go
      const limited = go.rolling.limited || go.weekly.limited || go.monthly.limited
      return (
        <>
          <span style={brand()}>Go allowance</span>
          <span style={pill()}>{planLabel(current)}</span>
          <span>
            5h <b style={value()}>{percentLeft(go.rolling)}%</b> left
          </span>
          <span style={sep()}>·</span>
          <span>
            week <b style={value()}>{percentLeft(go.weekly)}%</b> left
          </span>
          <span style={sep()}>·</span>
          <span>
            month <b style={value()}>{percentLeft(go.monthly)}%</b> left
          </span>
          {limited && <span style={{ color: c().bad, "font-weight": "700" }}>LIMITED</span>}
        </>
      )
    }
    const reset = freeResetAt()
    if (reset) {
      return (
        <>
          <span style={brand()}>Free</span>
          <span style={{ color: c().warn }}>limit reached</span>
          <span>
            resets in <b style={value()}>{formatDuration(reset - now())}</b>
          </span>
        </>
      )
    }
    const budget = current.budgets?.[0]
    return (
      <>
        <span style={brand()}>Free</span>
        <span>
          {budget ? (
            <>
              <b style={value()}>{money(budget.limit - budget.spent)}</b> budget left
            </>
          ) : (
            "free models available"
          )}
        </span>
      </>
    )
  }

  return <div style={row()}>{content()}</div>
}

export default Plugin.define({
  stores: {
    freeLimit: Store.global(Schema.Struct({ resetAt: Schema.NullOr(Schema.Finite) }), {
      resetAt: null,
    }),
  },
  setup(ctx) {
    ctx.add(Slot, { at: "window.bottom", render: () => <GoStatus /> })

    ctx.add(Command, () => ({
      id: "show",
      title: "Show usage limits",
      run: () => {
        void (async () => {
          await syncLimits(ctx)
          const limits = readLimits(ctx)
          const at = ctx.stores.freeLimit.value.resetAt
          const freeResetAt = typeof at === "number" && at > Date.now() ? at : null
          ctx.toast.show({
            title: "OpenCode usage limits",
            message: formatDetails(limits, freeResetAt, Date.now()),
            duration: 10_000,
          })
        })()
      },
    }))
  },
})
