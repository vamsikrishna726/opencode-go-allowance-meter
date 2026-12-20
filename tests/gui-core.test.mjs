import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import * as tsCore from "../src/core.ts"

const root = dirname(dirname(fileURLToPath(import.meta.url)))

function loadGuiCore() {
  const source = readFileSync(join(root, "core.js"), "utf8")
  const mod = { exports: {} }
  new Function("module", "exports", source)(mod, mod.exports)
  return mod.exports
}

const guiCore = loadGuiCore()

const NOW = Date.UTC(2026, 11, 15, 12, 0, 0)
const HOUR = 3_600_000
const limits = {
  workspace: { id: "ws", name: "Personal" },
  plan: "Go Plus",
  go: {
    rolling: { percent: 3, limited: false, resetsAt: NOW + 2 * HOUR + 14 * 60_000 },
    weekly: { percent: 29, limited: false, resetsAt: NOW + 5 * 24 * HOUR },
    monthly: { percent: 28, limited: true, resetsAt: NOW + 12 * 24 * HOUR },
  },
  budgets: [
    { id: "b1", limit: 50, spent: 44, per: "month", resetsAt: NOW + 10 * 24 * HOUR },
    { id: "b2", limit: 5, spent: 5, per: "day", resetsAt: NOW + 4 * HOUR },
  ],
}

function plain(value) {
  return JSON.parse(JSON.stringify(value))
}

test("GUI core exports match the TypeScript core", () => {
  assert.deepEqual(Object.keys(guiCore).sort(), Object.keys(tsCore).sort())
})

test("GUI core formatting and levels match src/core.ts", () => {
  for (const value of [-20, 0, 1, 25, 50, 100, 140, Number.NaN, 3.4]) {
    assert.equal(guiCore.clampPercent(value), tsCore.clampPercent(value))
  }
  for (const value of [0, 1, 10, 11, 25, 26, 50, 100]) {
    assert.equal(guiCore.levelForRemaining(value), tsCore.levelForRemaining(value))
    assert.equal(guiCore.levelForRemaining(value, true), tsCore.levelForRemaining(value, true))
  }
  for (const value of [0, -5, 30_000, 65 * 60_000, 25 * HOUR, 48 * HOUR, 1_000_000_000]) {
    assert.equal(guiCore.formatDuration(value), tsCore.formatDuration(value))
  }
  assert.equal(guiCore.formatReset(Number.NaN, NOW), tsCore.formatReset(Number.NaN, NOW))
  assert.equal(guiCore.formatReset(NOW + HOUR, NOW), tsCore.formatReset(NOW + HOUR, NOW))
  assert.equal(guiCore.money(1234.567), tsCore.money(1234.567))
  assert.equal(guiCore.planLabel(limits), tsCore.planLabel(limits))
  assert.equal(guiCore.planLabel(null), tsCore.planLabel(null))
  assert.equal(guiCore.budgetLabel(limits.budgets[0]), tsCore.budgetLabel(limits.budgets[0]))
  for (const syncedAt of [NOW - 5 * 60_000, NOW + 123, NOW - HOUR, null, 0]) {
    assert.equal(guiCore.formatSyncedAgo(syncedAt, NOW), tsCore.formatSyncedAgo(syncedAt, NOW))
  }
})

test("GUI core builds the same usage views, summaries, and alerts", () => {
  const payloads = [
    limits,
    null,
    { workspace: { name: "Free" }, budgets: [limits.budgets[0]] },
    { workspace: { name: "Free" }, budgets: [] },
  ]
  for (const payload of payloads) {
    for (const freeReset of [null, NOW + 2 * HOUR + 14 * 60_000]) {
      const guiView = plain(guiCore.buildUsageView(payload, freeReset, NOW))
      const tsView = plain(tsCore.buildUsageView(payload, freeReset, NOW))
      assert.deepEqual(guiView, tsView)
      assert.equal(guiCore.statusSummary(guiView), tsCore.statusSummary(tsView))
      assert.equal(
        guiCore.formatDetails(payload, freeReset, NOW),
        tsCore.formatDetails(payload, freeReset, NOW),
      )
      assert.deepEqual(
        plain(guiCore.collectThresholdAlerts(guiView, NOW)),
        plain(tsCore.collectThresholdAlerts(tsView, NOW)),
      )
      for (const meter of guiView.meters ?? []) {
        const tsMeter = tsView.meters.find((item) => item.key === meter.key)
        assert.equal(guiCore.formatMeterDetail(meter), tsCore.formatMeterDetail(tsMeter))
      }
      for (const budget of guiView.budgets ?? []) {
        const tsBudget = tsView.budgets.find((item) => item.id === budget.id)
        assert.equal(guiCore.formatBudgetDetail(budget), tsCore.formatBudgetDetail(tsBudget))
      }
    }
  }
})

test("GUI core encodes snapshots and parses alert state like src/core.ts", () => {
  const guiSnapshot = guiCore.encodeSnapshot(limits, NOW)
  const tsSnapshot = tsCore.encodeSnapshot(limits, NOW)
  assert.deepEqual(plain(guiSnapshot), plain(tsSnapshot))
  assert.deepEqual(plain(guiCore.decodeSnapshot(guiSnapshot)), plain(tsCore.decodeSnapshot(tsSnapshot)))
  assert.deepEqual(
    plain(guiCore.decodeSnapshot({ syncedAt: "x", payload: 5 })),
    plain(tsCore.decodeSnapshot({ syncedAt: "x", payload: 5 })),
  )

  for (const raw of ["{}", "bad", '{"free":123}', null, undefined]) {
    assert.deepEqual(plain(guiCore.parseSeen(raw)), plain(tsCore.parseSeen(raw)))
  }

  for (const type of [
    "provider.go-limit",
    "provider.quota",
    "provider.budget-limit",
    "provider.model-budget-limit",
    "provider.unknown",
  ]) {
    assert.deepEqual(plain(guiCore.limitEventCopy(type)), plain(tsCore.limitEventCopy(type)))
  }
  assert.deepEqual(
    plain(guiCore.freeLimitCopy(NOW + 61_000, NOW)),
    plain(tsCore.freeLimitCopy(NOW + 61_000, NOW)),
  )
})

test("package exports and Psychoscript manifest resolve to existing files", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
  const guiManifest = pkg.exports["./gui-experimental"]
  assert.equal(guiManifest, "./plugin.toml")
  for (const target of [
    pkg.exports["."],
    pkg.exports["./tui"],
    guiManifest,
    "./init.js",
    "./core.js",
  ]) {
    assert.ok(existsSync(join(root, target)), `${target} exists`)
  }
  const manifest = readFileSync(join(root, guiManifest), "utf8")
  const version = manifest.match(/^version = "([^"]+)"/m)
  assert.ok(version)
  assert.equal(version[1], pkg.version)
  assert.match(manifest, /^id = "go-allowance-meter"/m)
  assert.match(manifest, /^contract = "1\.\d+"$/m)

  const init = readFileSync(join(root, "init.js"), "utf8")
  assert.match(init, /require\("@opencode\/plugin"\)/)
  assert.match(init, /require\("@opencode\/ui"\)/)
  assert.match(init, /require\("\.\/core"\)/)
})
