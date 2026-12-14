import test from "node:test"
import assert from "node:assert/strict"
import {
  budgetLabel,
  buildUsageView,
  collectThresholdAlerts,
  decodeSnapshot,
  encodeSnapshot,
  formatDetails,
  formatDuration,
  formatReset,
  formatResetIn,
  formatSyncedAgo,
  freeLimitCopy,
  freeResetFrom,
  levelForRemaining,
  limitEventCopy,
  money,
  parseSeen,
  percentLeft,
  planLabel,
  statusSummary,
  type Limits,
} from "../src/core.ts"

const NOW = Date.UTC(2026, 11, 15, 12, 0, 0)
const HOUR = 3_600_000

function goLimits(overrides: Partial<Limits> = {}): Limits {
  return {
    workspace: { id: "ws", name: "Personal" },
    go: {
      rolling: { percent: 3, limited: false, resetsAt: NOW + 2 * HOUR + 14 * 60_000 },
      weekly: { percent: 1, limited: false, resetsAt: NOW + 5 * 24 * HOUR },
      monthly: { percent: 6, limited: false, resetsAt: NOW + 12 * 24 * HOUR },
    },
    ...overrides,
  }
}

test("percentLeft rounds and clamps", () => {
  assert.equal(percentLeft({ percent: 3, limited: false, resetsAt: 0 }), 97)
  assert.equal(percentLeft({ percent: 100, limited: false, resetsAt: 0 }), 0)
  assert.equal(percentLeft({ percent: 140, limited: false, resetsAt: 0 }), 0)
  assert.equal(percentLeft({ percent: -20, limited: false, resetsAt: 0 }), 100)
  assert.equal(percentLeft({ percent: Number.NaN, limited: false, resetsAt: 0 }), 0)
})

test("remaining levels map to visual states", () => {
  assert.equal(levelForRemaining(50), "ok")
  assert.equal(levelForRemaining(26), "ok")
  assert.equal(levelForRemaining(25), "warning")
  assert.equal(levelForRemaining(11), "warning")
  assert.equal(levelForRemaining(10), "critical")
  assert.equal(levelForRemaining(0), "critical")
  assert.equal(levelForRemaining(50, true), "limited")
})

test("duration, reset and money formatting", () => {
  assert.equal(formatDuration(0), "now")
  assert.equal(formatDuration(-5), "now")
  assert.equal(formatDuration(30_000), "1m")
  assert.equal(formatDuration(65 * 60_000), "1h 5m")
  assert.equal(formatDuration(2 * HOUR), "2h")
  assert.equal(formatDuration(25 * HOUR), "1d 1h")
  assert.equal(formatDuration(48 * HOUR), "2d")
  assert.equal(formatResetIn(NOW + 2 * HOUR + 14 * 60_000, NOW), "in 2h 14m")
  assert.equal(formatResetIn(NOW, NOW), "now")
  assert.equal(formatResetIn(Number.NaN, NOW), "unknown")
  assert.equal(formatReset(Number.NaN, NOW), "unknown")
  assert.equal(money(4.2), "$4.20")
  assert.equal(money(-3), "$0.00")
})

test("plan labels cover reported and inferred plans", () => {
  assert.equal(planLabel(undefined), "Usage")
  assert.equal(planLabel(null), "Usage")
  assert.equal(planLabel({ planName: "Plus" }), "Go Plus")
  assert.equal(planLabel({ plan: "go-teams" }), "Go Teams")
  assert.equal(planLabel({ plan: "free" }), "Free")
  assert.equal(planLabel({ planName: "  Enterprise " }), "Enterprise")
  assert.equal(planLabel(goLimits()), "Go")
  assert.equal(planLabel({ budgets: [] }), "Free")
})

test("budget labels", () => {
  const base = { id: "b", limit: 10, spent: 5, resetsAt: NOW }
  assert.equal(budgetLabel({ ...base, per: "model" }), "Model budget")
  assert.equal(budgetLabel({ ...base, per: "monthly" }), "Monthly budget")
  assert.equal(budgetLabel({ ...base, per: "week" }), "Weekly budget")
  assert.equal(budgetLabel({ ...base, per: "day" }), "Daily budget")
  assert.equal(budgetLabel({ ...base, per: "custom" }), "Custom budget")
  assert.equal(budgetLabel({ ...base, per: "" }), "Budget")
})

test("free reset extraction validates retry windows", () => {
  const created = NOW
  assert.equal(
    freeResetFrom({ created, data: { error: { type: "provider.free-limit", retryAfterMs: 5_000 } } }),
    created + 5_000,
  )
  assert.equal(
    freeResetFrom({ created, data: { error: { type: "provider.free-limit" } } }),
    created + HOUR,
  )
  assert.equal(
    freeResetFrom({ created, data: { error: { type: "provider.go-limit", retryAfterMs: 5_000 } } }),
    undefined,
  )
  assert.equal(
    freeResetFrom({ created, data: { error: { type: "provider.free-limit", retryAfterMs: -1 } } }),
    undefined,
  )
  assert.equal(
    freeResetFrom({ created, data: { error: { type: "provider.free-limit", retryAfterMs: 999_999_999 } } }),
    undefined,
  )
  const fallback = freeResetFrom({ data: { error: { type: "provider.free-limit" } } })
  assert.ok(typeof fallback === "number" && Number.isFinite(fallback))
})

test("usage view handles loading and signed out states", () => {
  assert.deepEqual(buildUsageView(undefined, null, NOW), { kind: "loading" })
  assert.deepEqual(buildUsageView(null, null, NOW), { kind: "signed-out" })
  assert.equal(statusSummary({ kind: "loading" }), "Usage —")
  assert.equal(statusSummary({ kind: "signed-out" }), "Usage · not signed in")
  assert.match(formatDetails(undefined, null, NOW), /not available yet/)
  assert.match(formatDetails(null, null, NOW), /not signed in/)
})

test("go allowance view builds meters, summary and details", () => {
  const limits = goLimits({
    budgets: [
      { id: "b1", limit: 10, spent: 5.8, per: "monthly", resetsAt: NOW + 7 * 24 * HOUR },
      { id: "b2", limit: 10, spent: 9.5, per: "model", resetsAt: NOW + 24 * HOUR },
    ],
  })
  const view = buildUsageView(limits, null, NOW)
  assert.equal(view.kind, "go")
  if (view.kind !== "go") return
  assert.equal(view.workspace, "Personal")
  assert.equal(view.plan, "Go")
  assert.equal(view.limited, false)
  assert.deepEqual(
    view.meters.map((meter) => [meter.label, meter.short, meter.percentLeft, meter.percentUsed, meter.level]),
    [
      ["5-hour", "5h", 97, 3, "ok"],
      ["Weekly", "week", 99, 1, "ok"],
      ["Monthly", "month", 94, 6, "ok"],
    ],
  )
  assert.equal(view.meters[0].resetsIn, "in 2h 14m")
  assert.equal(statusSummary(view), "Go · 5h 97% left · week 99% left · month 94% left")

  assert.equal(view.budgets.length, 2)
  assert.equal(view.budgets[0].label, "Monthly budget")
  assert.equal(view.budgets[0].remaining, 4.2)
  assert.equal(view.budgets[0].percentLeft, 42)
  assert.equal(view.budgets[0].level, "ok")
  assert.equal(view.budgets[1].label, "Model budget")
  assert.equal(view.budgets[1].percentLeft, 5)
  assert.equal(view.budgets[1].level, "critical")

  const details = formatDetails(limits, null, NOW)
  assert.match(details, /Workspace: Personal/)
  assert.match(details, /Plan: Go/)
  assert.match(details, /5-hour: 97% left \(3% used\)/)
  assert.match(details, /Monthly budget: \$4\.20 left of \$10\.00/)
  assert.match(details, /Model budget: \$0\.50 left of \$10\.00/)
})

test("limited Go meter surfaces LIMITED state", () => {
  const limits = goLimits()
  if (!limits.go) throw new Error("missing go meters")
  limits.go.weekly = { percent: 100, limited: true, resetsAt: NOW + HOUR }
  const view = buildUsageView(limits, null, NOW)
  assert.equal(view.kind, "go")
  if (view.kind !== "go") return
  assert.equal(view.limited, true)
  assert.equal(view.meters[1].level, "limited")
  assert.equal(view.meters[1].percentLeft, 0)
  assert.equal(
    statusSummary(view),
    "Go · 5h 97% left · week 0% left · month 94% left · LIMITED",
  )
})

test("free plan views reflect reset countdown and budgets", () => {
  const freeWithBudget: Limits = {
    workspace: { id: "ws", name: "Home" },
    budgets: [{ id: "b", limit: 10, spent: 5.8, per: "month", resetsAt: NOW + 5 * HOUR }],
  }
  const available = buildUsageView(freeWithBudget, null, NOW)
  assert.equal(available.kind, "free")
  if (available.kind !== "free") return
  assert.equal(available.limited, false)
  assert.equal(available.plan, "Free")
  assert.equal(statusSummary(available), "Free · $4.20 budget left")
  assert.match(formatDetails(freeWithBudget, null, NOW), /Free models are available\./)
  assert.match(formatDetails(freeWithBudget, null, NOW), /Monthly budget: \$4\.20 left/)

  const resetAt = NOW + 2 * HOUR + 14 * 60_000
  const limited = buildUsageView({}, resetAt, NOW)
  assert.equal(limited.kind, "free")
  if (limited.kind !== "free") return
  assert.equal(limited.limited, true)
  assert.equal(limited.freeReset?.in, "in 2h 14m")
  assert.equal(statusSummary(limited), "Free · limit reached · resets in 2h 14m")
  assert.match(formatDetails({}, resetAt, NOW), /Free limit reached: resets in 2h 14m/)

  const expired = buildUsageView({}, resetAt, resetAt + 1)
  assert.equal(expired.kind, "free")
  if (expired.kind !== "free") return
  assert.equal(expired.freeReset, null)
  assert.equal(expired.limited, false)
  assert.equal(statusSummary(expired), "Free · free models available")
})

test("snapshots encode, decode and reject corrupt data", () => {
  const limits = goLimits()
  const encoded = encodeSnapshot(limits, NOW)
  assert.equal(encoded.syncedAt, NOW)
  assert.equal(typeof encoded.payload, "string")
  const decoded = decodeSnapshot(encoded)
  assert.deepEqual(decoded.limits, limits)
  assert.equal(decoded.syncedAt, NOW)

  assert.deepEqual(encodeSnapshot(null, NOW), { syncedAt: NOW, payload: null })
  assert.deepEqual(decodeSnapshot(undefined), { limits: undefined, syncedAt: null })
  assert.deepEqual(decodeSnapshot({ syncedAt: NOW, payload: null }), {
    limits: undefined,
    syncedAt: null,
  })
  assert.deepEqual(decodeSnapshot({ syncedAt: NOW, payload: "not json" }), {
    limits: undefined,
    syncedAt: null,
  })
  assert.deepEqual(decodeSnapshot({ syncedAt: NOW, payload: "null" }), {
    limits: undefined,
    syncedAt: null,
  })
  assert.deepEqual(decodeSnapshot({ syncedAt: "bad", payload: "{}" }), {
    limits: {},
    syncedAt: null,
  })
})

test("synced-ago labels and alert copy", () => {
  assert.equal(formatSyncedAgo(null, NOW), "not synced yet")
  assert.equal(formatSyncedAgo(NOW - 10_000, NOW), "just now")
  assert.equal(formatSyncedAgo(NOW - 4 * 60_000, NOW), "4m ago")
  assert.equal(formatSyncedAgo(NOW - 2 * HOUR, NOW), "2h ago")
  assert.deepEqual(freeLimitCopy(NOW + 2 * HOUR + 14 * 60_000, NOW), {
    title: "Free daily limit reached",
    message: `Resets ${formatResetIn(NOW + 2 * HOUR + 14 * 60_000, NOW)} (${formatReset(
      NOW + 2 * HOUR + 14 * 60_000,
      NOW,
    )}).`,
  })
  assert.equal(limitEventCopy("provider.go-limit").title, "Go allowance exhausted")
  assert.equal(limitEventCopy("provider.quota").title, "Usage quota exhausted")
  assert.equal(limitEventCopy("provider.budget-limit").title, "Console budget exhausted")
  assert.equal(
    limitEventCopy("provider.model-budget-limit").title,
    "Model budget exhausted",
  )
})

test("threshold alerts fire for low meters and budgets", () => {
  const limits = goLimits()
  if (!limits.go) throw new Error("missing go meters")
  limits.go.rolling = { percent: 80, limited: false, resetsAt: NOW + HOUR }
  limits.go.weekly = { percent: 92, limited: false, resetsAt: NOW + 5 * HOUR }
  limits.go.monthly = { percent: 95, limited: false, resetsAt: NOW + 50 * HOUR }
  limits.budgets = [
    { id: "b-warn", limit: 10, spent: 8, per: "month", resetsAt: NOW + 7 * 24 * HOUR },
    { id: "b-crit", limit: 10, spent: 9.5, per: "model", resetsAt: NOW + 24 * HOUR },
    { id: "b-done", limit: 10, spent: 10, per: "model", resetsAt: NOW + 24 * HOUR },
  ]
  const view = buildUsageView(limits, null, NOW)
  const alerts = collectThresholdAlerts(view, NOW)
  assert.deepEqual(
    alerts.map((alert) => [alert.key, alert.tone]),
    [
      ["meter.rolling", "warning"],
      ["meter.weekly", "critical"],
      ["meter.monthly", "critical"],
      ["budget.b-warn", "warning"],
      ["budget.b-crit", "critical"],
    ],
  )
  assert.match(alerts[0].title, /below 25%/)
  assert.match(alerts[1].title, /below 10%/)
  assert.match(alerts[0].value, /^(\d+):warning$/)
  assert.equal(collectThresholdAlerts({ kind: "loading" }, NOW).length, 0)
  assert.equal(collectThresholdAlerts({ kind: "signed-out" }, NOW).length, 0)
})

test("seen-state parsing is defensive", () => {
  assert.deepEqual(parseSeen(undefined), {})
  assert.deepEqual(parseSeen(""), {})
  assert.deepEqual(parseSeen("not json"), {})
  assert.deepEqual(parseSeen("[]"), {})
  assert.deepEqual(parseSeen('{"a":"1","b":2}'), { a: "1" })
})
