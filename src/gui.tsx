import { Command, Plugin, Slot, Store, Style, createKeyed, usePlugin } from "@opencode/plugin/gui"
import { Schema } from "effect"
import { createEffect, createSignal, onCleanup, onMount } from "solid-js"
import {
  buildUsageView,
  collectThresholdAlerts,
  decodeSnapshot,
  encodeSnapshot,
  formatDetails,
  formatSyncedAgo,
  freeLimitCopy,
  freeResetFrom,
  LIMIT_ERRORS,
  LIMIT_EVENT_COOLDOWN_MS,
  limitEventCopy,
  money,
  parseSeen,
  statusSummary,
  type AlertItem,
  type BudgetView,
  type Level,
  type Limits,
  type MeterView,
  type UsageView,
} from "./core.ts"
import { GUI_STYLES } from "./gui-styles.ts"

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

function readStoredSnapshot(ctx: any) {
  return decodeSnapshot(ctx.stores?.lastUsage?.value)
}

function resolveLimits(ctx: any) {
  const live = readLimits(ctx)
  if (live !== undefined) return { limits: live, fromSnapshot: false }
  const cached = readStoredSnapshot(ctx)
  return { limits: cached.limits, fromSnapshot: cached.limits !== undefined }
}

function persistSnapshot(ctx: any, limits: Limits | null | undefined, syncedAt: number) {
  if (limits === undefined) return
  const store = ctx.stores?.lastUsage
  if (!store?.set) return
  try {
    store.set(encodeSnapshot(limits, syncedAt))
  } catch {
    // A persistence failure must never break usage syncing.
  }
}

async function syncLimits(ctx: any): Promise<boolean | undefined> {
  const resolved = resolve(ctx)
  const usage = resolved?.data?.location?.usage
  if (!usage?.sync || !resolved?.location) return undefined
  try {
    await Promise.resolve(usage.sync(resolved.location))
    const latest = usage.limits(resolved.location) as Limits | null | undefined
    persistSnapshot(ctx, latest, Date.now())
    return true
  } catch {
    return false
  }
}

function readFreeReset(ctx: any, now: number) {
  const at = ctx.stores?.freeLimit?.value?.resetAt
  return typeof at === "number" && at > now ? at : null
}

function readSyncedAt(ctx: any): number | null {
  const raw = ctx.stores?.lastUsage?.value
  if (!raw || typeof raw.payload !== "string" || !raw.payload) return null
  const syncedAt = raw.syncedAt
  return typeof syncedAt === "number" && Number.isFinite(syncedAt) ? syncedAt : null
}

function worstLevel(view: Extract<UsageView, { kind: "go" }>): Level {
  if (view.limited) return "critical"
  if (view.meters.some((meter) => meter.level === "critical")) return "critical"
  if (view.meters.some((meter) => meter.level === "warning")) return "warning"
  return "ok"
}

function meterTitle(meter: MeterView) {
  return `${meter.label}: ${meter.percentUsed}% used, ${meter.percentLeft}% left. Resets ${meter.resetsLabel} (${meter.resetsIn}).`
}

function budgetTitle(budget: BudgetView) {
  return `${budget.label}: ${money(budget.remaining)} left of ${money(budget.limit)}. Resets ${budget.resetsLabel}.`
}

function readSeen(ctx: any) {
  return parseSeen(ctx.stores?.alerts?.value?.seen)
}

function writeSeen(ctx: any, seen: Record<string, string>) {
  try {
    ctx.stores?.alerts?.set({ seen: JSON.stringify(seen) })
  } catch {
    // Alert dedupe is best-effort.
  }
}

function notifyAttention(ctx: any, title: string, message: string, tone: "default" | "error") {
  try {
    const pending = ctx.attention?.notify?.({ title, message, variant: tone })
    if (pending && typeof pending.catch === "function") pending.catch(() => {})
  } catch {
    // Notifications are optional.
  }
}

function notifyThreshold(ctx: any, alert: AlertItem) {
  ctx.toast?.show?.({
    title: alert.title,
    description: alert.message,
    variant: alert.tone === "critical" ? "error" : "default",
    duration: alert.tone === "critical" ? 10_000 : 8_000,
  })
  if (alert.tone === "critical") notifyAttention(ctx, alert.title, alert.message, "error")
}

function notifyLimitEvent(ctx: any, title: string, message: string) {
  ctx.toast?.show?.({
    title,
    description: message,
    variant: "error",
    duration: 10_000,
  })
  notifyAttention(ctx, title, message, "error")
}

function checkThresholdAlerts(ctx: any, view: UsageView, now: number) {
  const alerts = collectThresholdAlerts(view, now)
  if (!alerts.length) return
  const seen = readSeen(ctx)
  let changed = false
  for (const alert of alerts) {
    if (seen[alert.key] === alert.value) continue
    seen[alert.key] = alert.value
    changed = true
    notifyThreshold(ctx, alert)
  }
  if (changed) writeSeen(ctx, seen)
}

function handleFailedEvent(ctx: any, event: any) {
  const now = Date.now()
  const at = freeResetFrom(event)
  if (at) {
    ctx.stores.freeLimit.set({ resetAt: at })
    const seen = readSeen(ctx)
    const key = "event.free-limit"
    if (seen[key] !== String(at)) {
      seen[key] = String(at)
      writeSeen(ctx, seen)
      const copy = freeLimitCopy(at, now)
      notifyLimitEvent(ctx, copy.title, copy.message)
    }
  }

  const type = event?.data?.error?.type
  if (!LIMIT_ERRORS.has(type)) return
  const seen = readSeen(ctx)
  const key = `event.${type}`
  const last = Number(seen[key] ?? 0)
  if (!Number.isFinite(last) || now - last > LIMIT_EVENT_COOLDOWN_MS) {
    seen[key] = String(now)
    writeSeen(ctx, seen)
    const copy = limitEventCopy(type)
    notifyLimitEvent(ctx, copy.title, copy.message)
  }
}

function GoStatus() {
  const ctx = usePlugin() as any
  const [now, setNow] = createSignal(Date.now())
  const [stale, setStale] = createSignal(false)
  const timeouts = new Set<ReturnType<typeof setTimeout>>()

  const runSync = async () => {
    const result = await syncLimits(ctx)
    if (result !== undefined) setStale(!result)
    return result
  }

  const scheduleSync = () => {
    void runSync()
    for (const delay of [2500, 6000]) {
      const timer = setTimeout(() => {
        timeouts.delete(timer)
        void runSync()
      }, delay)
      timeouts.add(timer)
    }
  }

  const timer = setInterval(() => setNow(Date.now()), 30_000)
  onMount(() => {
    void runSync()
  })
  onCleanup(() => {
    clearInterval(timer)
    for (const timeout of timeouts) clearTimeout(timeout)
    timeouts.clear()
  })

  createKeyed(
    () => ctx.servers.get("sidecar")?.data,
    (data: any) => {
      if (!data?.on) return
      void runSync()

      onCleanup(data.on("session.execution.succeeded", scheduleSync))
      onCleanup(data.on("session.idle", scheduleSync))
      onCleanup(
        data.on("session.step.failed", (event: any) => {
          handleFailedEvent(ctx, event)
          const type = event?.data?.error?.type
          if (LIMIT_ERRORS.has(type)) scheduleSync()
        }),
      )
    },
  )

  const view = () => buildUsageView(resolveLimits(ctx).limits, readFreeReset(ctx, now()), now())

  createEffect(() => {
    const current = view()
    const at = now()
    if (current.kind === "loading" || current.kind === "signed-out") return
    checkThresholdAlerts(ctx, current, at)
  })

  createEffect(() => {
    const live = readLimits(ctx)
    if (live === undefined) return
    if (live === null) {
      if (ctx.stores?.lastUsage?.value?.payload != null) {
        persistSnapshot(ctx, null, Date.now())
      }
      return
    }
    try {
      const payload = JSON.stringify(live)
      if (ctx.stores?.lastUsage?.value?.payload === payload) return
      persistSnapshot(ctx, live, Date.now())
    } catch {
      // Snapshot persistence is best-effort.
    }
  })

  const staleInfo = () => {
    const cached = resolveLimits(ctx).fromSnapshot
    return {
      stale: cached || stale(),
      label: formatSyncedAgo(readSyncedAt(ctx), now()),
    }
  }

  const content = () => {
    const current = view()
    const sync = staleInfo()

    if (current.kind === "loading") {
      return (
        <>
          <span class="gam-brand">
            <span class="gam-dot" />
            Usage
          </span>
          <span class="gam-sep">·</span>
          <span class="gam-muted">—</span>
        </>
      )
    }

    if (current.kind === "signed-out") {
      return (
        <>
          <span class="gam-brand">
            <span class="gam-dot" />
            Usage
          </span>
          <span class="gam-sep">·</span>
          <span class="gam-muted">not signed in</span>
        </>
      )
    }

    if (current.kind === "go") {
      const soonest = current.meters.reduce<MeterView | null>((best, meter) => {
        if (!Number.isFinite(meter.resetsAt)) return best
        if (!best || meter.resetsAt < best.resetsAt) return meter
        return best
      }, null)

      return (
        <>
          <span class="gam-brand">
            <span class={`gam-dot gam-dot--${sync.stale ? "warning" : worstLevel(current)}`} />
            Go allowance
          </span>
          <span class="gam-pill">{current.plan}</span>
          {current.meters.map((meter, index) => (
            <>
              {index > 0 && <span class="gam-sep">·</span>}
              <span class="gam-meter" title={meterTitle(meter)}>
                <span class="gam-meter-label">{meter.short}</span>
                <span class="gam-meter-value" data-level={meter.level}>
                  {meter.percentLeft}%
                </span>
                <span class="gam-meter-suffix">left</span>
              </span>
            </>
          ))}
          {current.limited && <span class="gam-badge gam-badge--danger">LIMITED</span>}
          {sync.stale ? (
            <>
              <span class="gam-badge gam-badge--warning">Stale</span>
              <span class="gam-meta">Last synced {sync.label}</span>
            </>
          ) : (
            soonest && (
              <span class="gam-meta" title={meterTitle(soonest)}>
                Next reset {soonest.resetsIn}
              </span>
            )
          )}
        </>
      )
    }

    return (
      <>
        <span class="gam-brand">
          <span
            class={`gam-dot gam-dot--${sync.stale ? "warning" : current.limited ? "warning" : "ok"}`}
          />
          Free
        </span>
        {current.freeReset ? (
          <>
            <span class="gam-badge gam-badge--warning">Limit reached</span>
            <span class="gam-meter">
              <span class="gam-meter-label">resets</span>
              <span class="gam-meter-value" data-level="warning">
                {current.freeReset.in}
              </span>
            </span>
          </>
        ) : (
          <>
            <span class="gam-meter-suffix">free models available</span>
            {current.budgets[0] && (
              <>
                <span class="gam-sep">·</span>
                <span class="gam-meter" title={budgetTitle(current.budgets[0])}>
                  <span class="gam-meter-value">{money(current.budgets[0].remaining)}</span>
                  <span class="gam-meter-suffix">budget left</span>
                </span>
              </>
            )}
          </>
        )}
        {sync.stale ? (
          <>
            <span class="gam-badge gam-badge--warning">Stale</span>
            <span class="gam-meta">Last synced {sync.label}</span>
          </>
        ) : (
          current.freeReset && <span class="gam-meta">Resets {current.freeReset.label}</span>
        )}
      </>
    )
  }

  const summary = () => statusSummary(view())

  return (
    <div class="gam-bar">
      <button
        type="button"
        class="gam-trigger"
        onClick={() => void openUsageDialog(ctx)}
        aria-label={`${summary()} — open usage details`}
        title={`${summary()} — click for details`}
      >
        <span class="gam-group">{content()}</span>
      </button>
    </div>
  )
}

function UsageDialog(props: { dialog: { close(): void } }) {
  const ctx = usePlugin() as any
  const ui = ctx.ui
  const [now, setNow] = createSignal(Date.now())
  const [syncing, setSyncing] = createSignal(false)
  const [stale, setStale] = createSignal(false)

  const timer = setInterval(() => setNow(Date.now()), 30_000)
  onCleanup(() => clearInterval(timer))

  const refresh = () => {
    if (syncing()) return
    setSyncing(true)
    void syncLimits(ctx)
      .then((result) => {
        if (result !== undefined) setStale(!result)
      })
      .finally(() => setSyncing(false))
  }

  onMount(() => refresh())

  const view = () => buildUsageView(resolveLimits(ctx).limits, readFreeReset(ctx, now()), now())

  const syncInfo = () => {
    const cached = resolveLimits(ctx).fromSnapshot
    return {
      stale: cached || stale(),
      label: formatSyncedAgo(readSyncedAt(ctx), now()),
      hasSync: readSyncedAt(ctx) !== null,
    }
  }

  const copySummary = () => {
    const content = `OpenCode usage limits\n\n${formatDetails(
      resolveLimits(ctx).limits,
      readFreeReset(ctx, now()),
      now(),
    )}`
    const syncedAt = readSyncedAt(ctx)
    const payload =
      syncedAt === null ? content : `${content}\n\nLast synced: ${formatSyncedAgo(syncedAt, now())}`
    try {
      const copied = ctx.system?.copy?.(payload)
      if (copied && typeof copied.then === "function") {
        void copied
          .then(() => {
            ctx.toast?.show?.({
              title: "Usage summary copied",
              variant: "success",
              duration: 3_000,
            })
          })
          .catch(() => {})
      }
    } catch {
      // Clipboard access is optional.
    }
  }

  const body = () => {
    const current = view()

    if (current.kind === "loading") {
      return (
        <div class="gam-empty">
          <span class="gam-empty-title">Syncing usage limits…</span>
          <span class="gam-empty-text">
            Usage limits appear after the first synced session. Use Refresh to sync again.
          </span>
        </div>
      )
    }

    if (current.kind === "signed-out") {
      return (
        <div class="gam-empty">
          <span class="gam-empty-title">Not signed in</span>
          <span class="gam-empty-text">
            This location is not signed in to an OpenCode Console workspace. Run <code>/connect</code>{" "}
            and sign in to view your allowance.
          </span>
        </div>
      )
    }

    const statusBadge =
      current.kind === "go" ? (
        current.limited ? (
          <span class="gam-badge gam-badge--danger">Limited</span>
        ) : (
          <span class="gam-badge gam-badge--ok">Active</span>
        )
      ) : current.limited ? (
        <span class="gam-badge gam-badge--warning">Limit reached</span>
      ) : (
        <span class="gam-badge gam-badge--ok">Available</span>
      )

    return (
      <>
        <div class="gam-dialog-head">
          {current.workspace && (
            <div class="gam-detail-row">
              <span class="gam-detail-label">Workspace</span>
              <span class="gam-detail-value">{current.workspace}</span>
            </div>
          )}
          <div class="gam-detail-row">
            <span class="gam-detail-label">Plan</span>
            <span class="gam-detail-value">
              {current.plan}
              {statusBadge}
            </span>
          </div>
        </div>

        {current.kind === "go" && (
          <div class="gam-section">
            <div class="gam-section-title">Allowance</div>
            {current.meters.map((meter) => (
              <div class="gam-meter-card">
                <div class="gam-meter-head">
                  <span class="gam-meter-name">{meter.label}</span>
                  <span class="gam-meter-figure">
                    <b data-level={meter.level}>{meter.percentLeft}%</b> left
                  </span>
                </div>
                <div
                  class="gam-track"
                  role="progressbar"
                  aria-label={`${meter.label} allowance remaining`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={meter.percentLeft}
                  aria-valuetext={`${meter.percentLeft}% left, ${meter.percentUsed}% used`}
                >
                  <div
                    class="gam-fill"
                    data-level={meter.level}
                    style={{ width: `${meter.percentLeft}%` }}
                  />
                </div>
                <div class="gam-meter-meta">
                  <span>{meter.percentUsed}% used</span>
                  <span>
                    Resets {meter.resetsLabel} ({meter.resetsIn})
                  </span>
                </div>
              </div>
            ))}
            <p class="gam-note">
              Go, Go Plus, and Go Teams share the same metered allowance across models.
            </p>
          </div>
        )}

        {current.freeReset && (
          <div class="gam-callout gam-callout--warning">
            <strong>Free limit reached</strong>
            <span>
              Resets {current.freeReset.in} · {current.freeReset.label}
            </span>
          </div>
        )}

        {current.kind === "free" && !current.freeReset && (
          <div class="gam-section">
            <div class="gam-section-title">Free plan</div>
            <p class="gam-note">
              Free models are available. OpenCode reports the daily free limit reset time after the
              limit is reached.
            </p>
          </div>
        )}

        {current.budgets.length > 0 && (
          <div class="gam-section">
            <div class="gam-section-title">Console budgets</div>
            {current.budgets.map((budget) => (
              <div class="gam-meter-card">
                <div class="gam-meter-head">
                  <span class="gam-meter-name">{budget.label}</span>
                  <span class="gam-meter-figure">
                    <b data-level={budget.level}>{money(budget.remaining)}</b> left of{" "}
                    {money(budget.limit)}
                  </span>
                </div>
                <div
                  class="gam-track"
                  role="progressbar"
                  aria-label={`${budget.label} remaining`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={budget.percentLeft}
                  aria-valuetext={`${budget.percentLeft}% left`}
                >
                  <div
                    class="gam-fill"
                    data-level={budget.level}
                    style={{ width: `${budget.percentLeft}%` }}
                  />
                </div>
                <div class="gam-meter-meta">
                  <span>{budget.percentLeft}% remaining</span>
                  <span>Resets {budget.resetsLabel}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {(syncInfo().hasSync || syncInfo().stale) && (
          <div class="gam-dialog-sync">
            <span>Last synced {syncInfo().label}</span>
            {syncInfo().stale && <span class="gam-badge gam-badge--warning">Stale</span>}
          </div>
        )}
      </>
    )
  }

  const footer = (
    <div class="gam-dialog-actions">
      <ui.Button variant="neutral" onClick={copySummary}>
        Copy summary
      </ui.Button>
      <ui.Button variant="neutral" onClick={refresh} busy={syncing()}>
        Refresh
      </ui.Button>
      <ui.Button variant="contrast" onClick={props.dialog.close}>
        Done
      </ui.Button>
    </div>
  )

  return (
    <ui.Dialog title="OpenCode usage limits" size="fit" footer={footer}>
      <div class="gam-dialog">{body()}</div>
    </ui.Dialog>
  )
}

async function openUsageDialog(ctx: any) {
  if (ctx.dialogs?.open) {
    ctx.dialogs.open((dialog: { close(): void }) => <UsageDialog dialog={dialog} />)
    return
  }
  await syncLimits(ctx)
  const at = ctx.stores.freeLimit.value.resetAt
  const freeResetAt = typeof at === "number" && at > Date.now() ? at : null
  ctx.toast.show({
    title: "OpenCode usage limits",
    description: formatDetails(resolveLimits(ctx).limits, freeResetAt, Date.now()),
    duration: 12_000,
  })
}

export default Plugin.define({
  stores: {
    freeLimit: Store.global(Schema.Struct({ resetAt: Schema.NullOr(Schema.Finite) }), {
      resetAt: null,
    }),
    lastUsage: Store.global(
      Schema.Struct({
        syncedAt: Schema.NullOr(Schema.Finite),
        payload: Schema.NullOr(Schema.String),
      }),
      { syncedAt: null, payload: null },
    ),
    alerts: Store.global(Schema.Struct({ seen: Schema.String }), { seen: "{}" }),
  },
  setup(ctx) {
    ctx.add(Style, GUI_STYLES)
    ctx.add(Slot, { at: "window.bottom", render: () => <GoStatus /> })
    ctx.add(Slot, {
      at: "session.location.menu",
      render: () => (
        <ctx.ui.MenuItem
          label="Show usage limits"
          icon="status"
          onSelect={() => void openUsageDialog(ctx)}
        />
      ),
    })
    ctx.add(Command, () => ({
      id: "show",
      title: "Show usage limits",
      description: "View Go allowance, free plan status, and Console budgets",
      keywords: "go allowance usage limits quota budget remaining",
      group: "Go",
      bind: "mod+shift+u",
      slash: { name: "go" },
      run: () => openUsageDialog(ctx),
    }))
  },
})
