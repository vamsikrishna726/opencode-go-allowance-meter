export type Meter = { percent: number; limited: boolean; resetsAt: number }
export type GoMeters = { rolling: Meter; weekly: Meter; monthly: Meter }
export type Budget = { id: string; limit: number; spent: number; per: string; resetsAt: number }
export type Limits = {
  workspace?: { id: string; name?: string; usageURL?: string }
  go?: GoMeters
  budgets?: Budget[]
  /** Forward-compatible: newer servers may report the plan name. */
  plan?: string
  planName?: string
}

export const FALLBACK_RESET_MS = 3_600_000
export const MAX_RESET_MS = 604_800_000

export const LIMIT_ERRORS = new Set([
  "provider.go-limit",
  "provider.quota",
  "provider.budget-limit",
  "provider.model-budget-limit",
])

export const LIMIT_EVENT_COOLDOWN_MS = 10 * 60_000

export type Level = "ok" | "warning" | "critical" | "limited"
export type MeterKey = keyof GoMeters

export const METER_SPECS: ReadonlyArray<{ key: MeterKey; label: string; short: string }> = [
  { key: "rolling", label: "5-hour", short: "5h" },
  { key: "weekly", label: "Weekly", short: "week" },
  { key: "monthly", label: "Monthly", short: "month" },
]

export type MeterView = {
  key: MeterKey
  label: string
  short: string
  percentLeft: number
  percentUsed: number
  limited: boolean
  level: Level
  resetsAt: number
  resetsLabel: string
  resetsIn: string
}

export type BudgetView = {
  id: string
  label: string
  remaining: number
  limit: number
  percentLeft: number
  level: Level
  resetsAt: number
  resetsLabel: string
}

export type ResetView = { at: number; in: string; label: string }

export type UsageView =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | {
      kind: "go"
      workspace?: string
      plan: string
      meters: MeterView[]
      limited: boolean
      freeReset: ResetView | null
      budgets: BudgetView[]
    }
  | {
      kind: "free"
      workspace?: string
      plan: string
      limited: boolean
      freeReset: ResetView | null
      budgets: BudgetView[]
    }

export function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function percentLeft(meter: Meter) {
  return clampPercent(100 - meter.percent)
}

export function usedPercent(meter: Meter) {
  return clampPercent(meter.percent)
}

export function levelForRemaining(percent: number, limited = false): Level {
  if (limited) return "limited"
  if (percent <= 10) return "critical"
  if (percent <= 25) return "warning"
  return "ok"
}

export function meterLevel(meter: Meter) {
  return levelForRemaining(percentLeft(meter), meter.limited)
}

export function anyMeterLimited(go: GoMeters | null | undefined) {
  if (!go) return false
  return go.rolling.limited || go.weekly.limited || go.monthly.limited
}

export function formatDuration(ms: number) {
  if (ms <= 0) return "now"
  const minutes = Math.ceil(ms / 60_000)
  const days = Math.floor(minutes / 1_440)
  const hours = Math.floor((minutes % 1_440) / 60)
  const mins = minutes % 60
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  return `${mins}m`
}

export function formatReset(at: number, now = Date.now()) {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return "unknown"
  const sameDay = date.toDateString() === new Date(now).toDateString()
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
}

export function formatResetIn(at: number, now: number) {
  if (!Number.isFinite(at)) return "unknown"
  if (at <= now) return "now"
  return `in ${formatDuration(at - now)}`
}

export function money(value: number) {
  return `$${Math.max(0, value).toFixed(2)}`
}

export function planLabel(limits: Limits | null | undefined) {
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

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function budgetLabel(budget: Budget) {
  const per = typeof budget.per === "string" ? budget.per.trim().toLowerCase() : ""
  if (!per) return "Budget"
  if (per === "model") return "Model budget"
  if (per === "month" || per === "monthly") return "Monthly budget"
  if (per === "week" || per === "weekly") return "Weekly budget"
  if (per === "day" || per === "daily") return "Daily budget"
  return `${capitalize(per)} budget`
}

function resetView(at: number, now: number): ResetView {
  return { at, in: formatResetIn(at, now), label: formatReset(at, now) }
}

function budgetViews(budgets: Budget[] | undefined, now: number) {
  return (budgets ?? []).map((budget): BudgetView => {
    const remaining = Math.max(0, budget.limit - budget.spent)
    const percent =
      budget.limit > 0 ? clampPercent((remaining / budget.limit) * 100) : 0
    return {
      id: budget.id,
      label: budgetLabel(budget),
      remaining,
      limit: budget.limit,
      percentLeft: percent,
      level: levelForRemaining(percent, remaining <= 0),
      resetsAt: budget.resetsAt,
      resetsLabel: formatReset(budget.resetsAt, now),
    }
  })
}

export function buildUsageView(
  limits: Limits | null | undefined,
  freeResetAt: number | null,
  now: number,
): UsageView {
  if (limits === undefined) return { kind: "loading" }
  if (limits === null) return { kind: "signed-out" }

  const workspace = limits.workspace?.name?.trim() || undefined
  const plan = planLabel(limits)
  const freeReset =
    freeResetAt !== null && freeResetAt > now ? resetView(freeResetAt, now) : null
  const budgets = budgetViews(limits.budgets, now)

  if (limits.go) {
    const { go } = limits
    const meters = METER_SPECS.map(({ key, label, short }): MeterView => {
      const meter = go[key]
      const left = percentLeft(meter)
      return {
        key,
        label,
        short,
        percentLeft: left,
        percentUsed: usedPercent(meter),
        limited: meter.limited,
        level: levelForRemaining(left, meter.limited),
        resetsAt: meter.resetsAt,
        resetsLabel: formatReset(meter.resetsAt, now),
        resetsIn: formatResetIn(meter.resetsAt, now),
      }
    })
    return {
      kind: "go",
      workspace,
      plan,
      meters,
      limited: anyMeterLimited(go),
      freeReset,
      budgets,
    }
  }

  return {
    kind: "free",
    workspace,
    plan,
    limited: freeReset !== null,
    freeReset,
    budgets,
  }
}

export function freeResetFrom(event: any) {
  const error = event?.data?.error
  if (!error || error.type !== "provider.free-limit") return undefined
  const retry = typeof error.retryAfterMs === "number" ? error.retryAfterMs : FALLBACK_RESET_MS
  if (!Number.isFinite(retry) || retry < 0 || retry > MAX_RESET_MS) return undefined
  const created = typeof event.created === "number" ? event.created : Date.now()
  const at = created + retry
  return Number.isFinite(at) ? at : undefined
}

export function statusSummary(view: UsageView) {
  if (view.kind === "loading") return "Usage —"
  if (view.kind === "signed-out") return "Usage · not signed in"

  if (view.kind === "go") {
    const meters = view.meters.map((meter) => `${meter.short} ${meter.percentLeft}% left`)
    return `${view.plan} · ${meters.join(" · ")}${view.limited ? " · LIMITED" : ""}`
  }

  if (view.freeReset) {
    return `Free · limit reached · resets ${view.freeReset.in}`
  }

  const budget = view.budgets[0]
  if (budget) return `Free · ${money(budget.remaining)} budget left`

  return "Free · free models available"
}

export function formatMeterDetail(meter: MeterView) {
  return `${meter.label}: ${meter.percentLeft}% left (${meter.percentUsed}% used) · resets ${meter.resetsLabel} (${meter.resetsIn})`
}

export function formatBudgetDetail(budget: BudgetView) {
  return `${budget.label}: ${money(budget.remaining)} left of ${money(budget.limit)} · resets ${budget.resetsLabel}`
}

export type StoredSnapshot = { syncedAt: number | null; payload: string | null }

export function encodeSnapshot(
  limits: Limits | null | undefined,
  syncedAt: number,
): StoredSnapshot {
  if (limits === null || limits === undefined) return { syncedAt, payload: null }
  try {
    return { syncedAt, payload: JSON.stringify(limits) }
  } catch {
    return { syncedAt, payload: null }
  }
}

export function decodeSnapshot(raw: any): {
  limits: Limits | undefined
  syncedAt: number | null
} {
  if (!raw || typeof raw.payload !== "string" || raw.payload.length === 0) {
    return { limits: undefined, syncedAt: null }
  }
  try {
    const parsed = JSON.parse(raw.payload)
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { limits: undefined, syncedAt: null }
    }
    const syncedAt =
      typeof raw.syncedAt === "number" && Number.isFinite(raw.syncedAt) ? raw.syncedAt : null
    return { limits: parsed as Limits, syncedAt }
  } catch {
    return { limits: undefined, syncedAt: null }
  }
}

export function formatSyncedAgo(syncedAt: number | null, now: number) {
  if (typeof syncedAt !== "number" || !Number.isFinite(syncedAt)) return "not synced yet"
  const delta = now - syncedAt
  if (delta <= 15_000) return "just now"
  return `${formatDuration(delta)} ago`
}

export type AlertTone = "warning" | "critical"

export type AlertItem = {
  key: string
  value: string
  tone: AlertTone
  title: string
  message: string
}

export function collectThresholdAlerts(view: UsageView, _now: number): AlertItem[] {
  if (view.kind === "loading" || view.kind === "signed-out") return []
  const alerts: AlertItem[] = []

  if (view.kind === "go") {
    for (const meter of view.meters) {
      if (meter.limited || meter.percentLeft <= 0) continue
      const tone: AlertTone | null =
        meter.percentLeft <= 10 ? "critical" : meter.percentLeft <= 25 ? "warning" : null
      if (!tone) continue
      alerts.push({
        key: `meter.${meter.key}`,
        value: `${Math.round(meter.resetsAt)}:${tone}`,
        tone,
        title:
          tone === "critical"
            ? `${view.plan} ${meter.label} allowance below 10%`
            : `${view.plan} ${meter.label} allowance below 25%`,
        message: `${meter.percentLeft}% left. Resets ${meter.resetsLabel} (${meter.resetsIn}).`,
      })
    }
  }

  for (const budget of view.budgets) {
    if (budget.remaining <= 0 || budget.percentLeft <= 0) continue
    const tone: AlertTone | null =
      budget.percentLeft <= 10 ? "critical" : budget.percentLeft <= 25 ? "warning" : null
    if (!tone) continue
    alerts.push({
      key: `budget.${budget.id}`,
      value: `${Math.round(budget.resetsAt)}:${tone}`,
      tone,
      title:
        tone === "critical"
          ? `${budget.label} below 10%`
          : `${budget.label} below 25%`,
      message: `${money(budget.remaining)} left (${budget.percentLeft}%). Resets ${budget.resetsLabel}.`,
    })
  }

  return alerts
}

export function parseSeen(raw: unknown): Record<string, string> {
  if (typeof raw !== "string" || !raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    const out: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") out[key] = value
    }
    return out
  } catch {
    return {}
  }
}

export function limitEventCopy(type: string) {
  if (type === "provider.go-limit") {
    return {
      title: "Go allowance exhausted",
      message: "Your Go allowance is exhausted. Open usage limits for reset times.",
    }
  }
  if (type === "provider.quota") {
    return {
      title: "Usage quota exhausted",
      message: "Your usage quota is exhausted. Open usage limits for details.",
    }
  }
  if (type === "provider.budget-limit") {
    return {
      title: "Console budget exhausted",
      message: "Your Console budget is exhausted. Open usage limits for details.",
    }
  }
  if (type === "provider.model-budget-limit") {
    return {
      title: "Model budget exhausted",
      message: "Your model budget is exhausted. Open usage limits for details.",
    }
  }
  return { title: "Usage limit reached", message: "Open usage limits for details." }
}

export function freeLimitCopy(at: number, now: number) {
  return {
    title: "Free daily limit reached",
    message: `Resets ${formatResetIn(at, now)} (${formatReset(at, now)}).`,
  }
}

export function formatDetails(
  limits: Limits | null | undefined,
  freeResetAt: number | null,
  now: number,
) {
  const view = buildUsageView(limits, freeResetAt, now)
  if (view.kind === "loading") {
    return "Usage limits are not available yet. They appear after the first synced session."
  }
  if (view.kind === "signed-out") {
    return "This location is not signed in to an OpenCode Console workspace."
  }

  const lines: string[] = []
  if (view.workspace) lines.push(`Workspace: ${view.workspace}`)
  lines.push(`Plan: ${view.plan}`)
  lines.push("")

  if (view.kind === "go") {
    for (const meter of view.meters) lines.push(formatMeterDetail(meter))
    lines.push("", "Go, Go Plus and Go Teams share the same metered allowance.")
    if (view.freeReset) {
      lines.push(
        `Free limit reached: resets ${view.freeReset.in} (${view.freeReset.label}).`,
      )
    }
  } else if (view.freeReset) {
    lines.push(`Free limit reached: resets ${view.freeReset.in} (${view.freeReset.label}).`)
  } else {
    lines.push(
      "Free models are available.",
      "OpenCode reports the free limit reset time only after the limit is reached.",
    )
  }

  if (view.budgets.length) {
    lines.push("", "Budgets:")
    for (const budget of view.budgets) lines.push(`- ${formatBudgetDetail(budget)}`)
  }

  return lines.join("\n")
}
