import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"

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

function statusText(limits: Limits | null | undefined, freeResetAt: number | null, now: number) {
  if (limits === undefined) return "Usage  ·  —"
  if (limits === null) return "Usage  ·  not signed in"

  if (limits.go) {
    const go = limits.go
    const limited = go.rolling.limited || go.weekly.limited || go.monthly.limited
    return `${planLabel(limits)}  ·  5h ${percentLeft(go.rolling)}% left · week ${percentLeft(
      go.weekly,
    )}% left · month ${percentLeft(go.monthly)}% left${limited ? " · LIMITED" : ""}`
  }

  if (freeResetAt !== null && freeResetAt > now) {
    return `Free  ·  limit reached · resets in ${formatDuration(freeResetAt - now)}`
  }

  const budget = limits.budgets?.[0]
  if (budget) return `Free  ·  ${money(budget.limit - budget.spent)} budget left`

  return "Free  ·  free models available"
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

function Status(props: {
  limits: Limits | null | undefined
  freeResetAt: number | null
  now: number
}) {
  const ctx = usePlugin()
  return (
    <text fg={ctx.theme.text.base}>
      {statusText(props.limits, props.freeResetAt, props.now)}
    </text>
  )
}

export default Plugin.define({
  id: "go-allowance-meter.tui",
  async setup(context) {
    const [limits, setLimits] = createSignal<Limits | null | undefined>(undefined)
    const [now, setNow] = createSignal(Date.now())
    const [freeState, updateFreeState] = context.storage.store("free-limit", {
      initial: { resetAt: null as number | null },
    })

    const location = () => context.location ?? context.data.location.default()
    const freeResetAt = () => {
      const at = freeState.resetAt
      return typeof at === "number" && at > now() ? at : null
    }

    const refresh = async () => {
      try {
        const response = await context.client.usage.limits({ location: location() })
        setLimits((response.data ?? null) as Limits | null | undefined)
      } catch {
        setLimits(undefined)
      }
    }

    await refresh()

    const refreshSoon = () => {
      void refresh()
      setTimeout(() => void refresh(), 2500)
      setTimeout(() => void refresh(), 6000)
    }

    const timer = setInterval(() => setNow(Date.now()), 30_000)

    const offSucceeded = context.data.on("session.execution.succeeded", refreshSoon)
    const offIdle = context.data.on("session.idle", refreshSoon)
    const offFailed = context.data.on("session.step.failed", (event) => {
      const at = freeResetFrom(event)
      if (at) void updateFreeState((draft) => void (draft.resetAt = at))
      const type = (event as any)?.data?.error?.type
      if (
        type === "provider.go-limit" ||
        type === "provider.quota" ||
        type === "provider.budget-limit" ||
        type === "provider.model-budget-limit"
      ) {
        refreshSoon()
      }
    })

    const offPrompt = context.ui.slot({
      append: "prompt.footer.status",
      render: () => <Status limits={limits()} freeResetAt={freeResetAt()} now={now()} />,
    })

    const offHome = context.ui.slot({
      append: "home.footer.status",
      render: () => <Status limits={limits()} freeResetAt={freeResetAt()} now={now()} />,
    })

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "go-allowance.show",
          title: "Show usage limits",
          group: "Go",
          palette: true,
          slash: { name: "go", aliases: ["allowance", "usage"] },
          run: async () => {
            await refresh()
            context.ui.dialog.alert({
              title: "OpenCode usage limits",
              message: formatDetails(limits(), freeResetAt(), Date.now()),
            })
          },
        },
      ],
    }))

    return () => {
      clearInterval(timer)
      offSucceeded()
      offIdle()
      offFailed()
      offPrompt()
      offHome()
    }
  },
})
