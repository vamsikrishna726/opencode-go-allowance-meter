// Go Allowance Meter — OpenCode Desktop GUI plugin (Psychoscript, contract 1.5).
// Shows the OpenCode Go / Go Plus / Go Teams allowance (or Free plan status) in a clickable
// strip at the window foot and in a full usage dialog, refreshed after every run.

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const core = require("./core");

const USAGE_PATH = "/api/experimental/usage/limits";
const REQUEST_TIMEOUT_S = 15;

const BRAND_TEXT = Object.freeze({
    size: 10,
    weight: "semibold",
    lineHeight: 12,
    tracking: 0.8,
    color: "text-faint",
    noWrap: true,
});

const META_TEXT = Object.freeze({
    size: 11.5,
    weight: "regular",
    lineHeight: 14,
    color: "text-muted",
    noWrap: true,
});

const MUTED_TEXT = Object.freeze({
    size: 12.5,
    weight: "regular",
    lineHeight: 16,
    color: "text-muted",
    noWrap: true,
});

const BODY_TEXT = Object.freeze({
    size: 13,
    weight: "regular",
    lineHeight: 18,
    color: "text-base",
});

const SECTION_TEXT = Object.freeze({
    size: 11,
    weight: "semibold",
    lineHeight: 14,
    tracking: 0.6,
    color: "text-faint",
    noWrap: true,
});

const CARD = Object.freeze({
    w: "full",
    p: 12,
    gap: 8,
    radius: 6,
    fill: "surface-1",
    border: "border-weak",
});

const TRACK = Object.freeze({
    w: "full",
    h: 6,
    radius: 3,
    fill: "surface-3",
    clip: true,
});

module.exports = plugin.defineWindow((ctx) => {
    const Server = ctx.GetService("Server");
    const Store = ctx.GetService("Store");
    const Toast = ctx.GetService("Toast");
    const Dialog = ctx.GetService("Dialog");
    const System = ctx.GetService("System");
    const Composer = ctx.GetService("Composer");
    const Notifications = ctx.GetService("Notifications");

    const changed = ctx.CreateSignal();

    const freeLimit = Store.Value("free-limit", { resetAt: null });
    const lastUsage = Store.Value("last-usage", { syncedAt: null, payload: null });
    const alerts = Store.Value("alerts", { seen: "{}" });

    const cached = core.decodeSnapshot(lastUsage.Get());
    // undefined = loading, null = signed out, object = signed in
    let limits = cached.limits;
    let syncedAt = cached.syncedAt;
    let stale = cached.limits !== undefined;
    let syncing = false;
    let lastError = "";
    let refreshSeq = 0;
    let disposed = false;
    let tickHandle = null;
    const timers = new Set();

    function readFreeReset(now) {
        const at = freeLimit.Get().resetAt;
        return typeof at === "number" && at > now ? at : null;
    }

    function readSeen() {
        return core.parseSeen(alerts.Get().seen);
    }

    function writeSeen(seen) {
        try {
            alerts.Set({ seen: JSON.stringify(seen) });
        } catch {
            // Alert dedupe is best-effort.
        }
    }

    function directory() {
        try {
            return Composer.Directory() || "";
        } catch {
            return "";
        }
    }

    function usagePath() {
        const dir = directory();
        return dir
            ? `${USAGE_PATH}?location%5Bdirectory%5D=${Server.EncodeUri(dir)}`
            : USAGE_PATH;
    }

    function persistSnapshot(next, at) {
        try {
            const snapshot = core.encodeSnapshot(next, at);
            lastUsage.Set({ syncedAt: snapshot.syncedAt, payload: snapshot.payload });
        } catch {
            // Snapshot persistence is best-effort.
        }
    }

    function notifyThreshold(alert) {
        try {
            Toast.Show({
                title: alert.title,
                description: alert.message,
                variant: alert.tone === "critical" ? "error" : "default",
                duration: alert.tone === "critical" ? 10 : 8,
            });
        } catch {
            // Toasts are best-effort.
        }
        if (alert.tone === "critical") {
            try {
                Notifications.Notify({
                    title: alert.title,
                    body: alert.message,
                    variant: "error",
                });
            } catch {
                // System notifications are optional.
            }
        }
    }

    function notifyLimitEvent(title, message) {
        try {
            Toast.Show({
                title,
                description: message,
                variant: "error",
                duration: 10,
            });
        } catch {
            // Toasts are best-effort.
        }
        try {
            Notifications.Notify({ title, body: message, variant: "error" });
        } catch {
            // System notifications are optional.
        }
    }

    function checkThresholdAlerts() {
        const now = System.Now();
        const view = core.buildUsageView(limits, readFreeReset(now), now);
        const items = core.collectThresholdAlerts(view, now);
        if (!items.length) return;
        const seen = readSeen();
        let dirty = false;
        for (const alert of items) {
            if (seen[alert.key] === alert.value) continue;
            seen[alert.key] = alert.value;
            dirty = true;
            notifyThreshold(alert);
        }
        if (dirty) writeSeen(seen);
    }

    function handleFailedEvent(event) {
        const now = System.Now();
        const data = event && event.data;
        const at = core.freeResetFrom({ created: now, data });
        if (at) {
            try {
                freeLimit.Set({ resetAt: at });
            } catch {
                // Persistence is best-effort.
            }
            const seen = readSeen();
            const key = "event.free-limit";
            if (seen[key] !== String(at)) {
                seen[key] = String(at);
                writeSeen(seen);
                const copy = core.freeLimitCopy(at, now);
                notifyLimitEvent(copy.title, copy.message);
            }
        }

        const type = data && data.error && data.error.type;
        if (!core.LIMIT_ERRORS.has(type)) return false;
        const seen = readSeen();
        const key = `event.${type}`;
        const last = Number(seen[key] ?? 0);
        if (!Number.isFinite(last) || now - last > core.LIMIT_EVENT_COOLDOWN_MS) {
            seen[key] = String(now);
            writeSeen(seen);
            const copy = core.limitEventCopy(type);
            notifyLimitEvent(copy.title, copy.message);
        }
        return true;
    }

    async function refresh() {
        if (disposed) return false;
        const seq = ++refreshSeq;
        if (!syncing) {
            syncing = true;
            changed.Fire();
        }
        try {
            const res = await Server.RequestAsync("GET", usagePath(), null, {
                timeout: REQUEST_TIMEOUT_S,
            });
            if (disposed || seq !== refreshSeq) return false;
            if (!res || !res.ok) {
                throw new Error((res && res.error) || `Request failed (${res ? res.status : 0})`);
            }
            const body = res.json;
            if (!body || typeof body !== "object" || !Object.prototype.hasOwnProperty.call(body, "data")) {
                throw new Error("Unexpected usage response");
            }
            const next = body.data === undefined ? null : body.data;
            limits = next;
            syncedAt = System.Now();
            stale = false;
            lastError = "";
            persistSnapshot(next, syncedAt);
            checkThresholdAlerts();
            return true;
        } catch (error) {
            if (disposed || seq !== refreshSeq) return false;
            stale = true;
            lastError = error && error.message ? String(error.message) : String(error);
            return false;
        } finally {
            if (!disposed && seq === refreshSeq) {
                syncing = false;
                changed.Fire();
            }
        }
    }

    function cancelTimers() {
        for (const handle of timers) {
            try {
                task.cancel(handle);
            } catch {
                // Already settled.
            }
        }
        timers.clear();
    }

    function later(seconds, callback) {
        let handle = null;
        handle = task.delay(seconds, () => {
            if (handle !== null) timers.delete(handle);
            if (!disposed) callback();
        });
        if (handle !== null) timers.add(handle);
        return handle;
    }

    function refreshSoon() {
        cancelTimers();
        void refresh();
        later(2.5, () => {
            void refresh();
        });
        later(6, () => {
            void refresh();
        });
    }

    function scheduleTick() {
        if (disposed) return;
        tickHandle = task.delay(30, () => {
            tickHandle = null;
            if (disposed) return;
            checkThresholdAlerts();
            changed.Fire();
            scheduleTick();
        });
    }

    function openUsageDialog() {
        void refresh();
        Dialog.Open("usage");
    }

    function copySummary() {
        const now = System.Now();
        const content = `OpenCode usage limits\n\n${core.formatDetails(limits, readFreeReset(now), now)}`;
        const payload =
            syncedAt === null
                ? content
                : `${content}\n\nLast synced: ${core.formatSyncedAgo(syncedAt, now)}`;
        try {
            System.CopyText(payload);
            Toast.Success("Usage summary copied");
        } catch {
            // Clipboard access is best-effort.
        }
    }

    // ---- colors -------------------------------------------------------------

    function valueColor(level) {
        if (level === "warning") return "status-warning";
        if (level === "critical" || level === "limited") return "status-danger";
        return "text-chrome";
    }

    function fillColor(level) {
        if (level === "warning") return "status-warning";
        if (level === "critical" || level === "limited") return "status-danger";
        return "status-success";
    }

    function dotColor(level) {
        if (level === "warning") return "status-warning";
        if (level === "critical" || level === "limited") return "status-danger";
        return "status-success";
    }

    function worstLevel(current, isStale) {
        if (isStale) return "warning";
        if (current.kind === "go") {
            if (current.limited) return "critical";
            if (current.meters.some((meter) => meter.level === "critical")) return "critical";
            if (current.meters.some((meter) => meter.level === "warning")) return "warning";
            return "ok";
        }
        return current.limited ? "warning" : "ok";
    }

    // ---- small building blocks ---------------------------------------------

    function dot(color) {
        return ui.box({ w: 6, h: 6, radius: 3, fill: color, shrink: false });
    }

    function sep() {
        return ui.text("·", { size: 12, color: "text-faint", noWrap: true });
    }

    function brand(label) {
        return ui.text(label, BRAND_TEXT);
    }

    function tag(text, color, fill) {
        return ui.row({ px: 5, py: 2, radius: 4, fill, align: "center", shrink: false }, [
            ui.text(text, {
                size: 10,
                weight: "semibold",
                lineHeight: 12,
                tracking: 0.4,
                color,
                noWrap: true,
            }),
        ]);
    }

    function planBadge(text) {
        return tag(text, "text-chrome", "surface-2");
    }

    function meterSegment(meter) {
        return ui.row(
            {
                gap: 4,
                align: "center",
                shrink: false,
                help: meterTitle(meter),
                helpSide: "top",
            },
            [
                ui.text(meter.short, { ...MUTED_TEXT, size: 12, color: "text-muted" }),
                ui.text(`${meter.percentLeft}%`, {
                    size: 12,
                    weight: "semibold",
                    lineHeight: 16,
                    color: valueColor(meter.level),
                    tabular: true,
                    noWrap: true,
                }),
                ui.text("left", { ...MUTED_TEXT, size: 12, color: "text-muted" }),
            ]
        );
    }

    function meterTitle(meter) {
        return `${meter.label}: ${meter.percentUsed}% used, ${meter.percentLeft}% left. Resets ${meter.resetsLabel} (${meter.resetsIn}).`;
    }

    function budgetTitle(budget) {
        return `${budget.label}: ${core.money(budget.remaining)} left of ${core.money(budget.limit)}. Resets ${budget.resetsLabel}.`;
    }

    function soonestMeter(current) {
        let soonest = null;
        for (const meter of current.meters) {
            if (!Number.isFinite(meter.resetsAt)) continue;
            if (soonest === null || meter.resetsAt < soonest.resetsAt) soonest = meter;
        }
        return soonest;
    }

    // ---- status strip ------------------------------------------------------

    function stripContent(view, current, now) {
        if (current.kind === "loading") {
            return [
                ui.row({ gap: 6, align: "center", shrink: false }, [dot("text-faint"), brand("USAGE")]),
                sep(),
                ui.text("—", MUTED_TEXT),
            ];
        }

        if (current.kind === "signed-out") {
            return [
                ui.row({ gap: 6, align: "center", shrink: false }, [dot("text-faint"), brand("USAGE")]),
                sep(),
                ui.text("not signed in", MUTED_TEXT),
            ];
        }

        const nodes = [];

        if (current.kind === "go") {
            nodes.push(
                ui.row({ gap: 6, align: "center", shrink: false }, [
                    dot(dotColor(worstLevel(current, stale))),
                    brand("GO ALLOWANCE"),
                ])
            );
            nodes.push(planBadge(current.plan));
            for (let i = 0; i < current.meters.length; i++) {
                if (i > 0) nodes.push(sep());
                nodes.push(meterSegment(current.meters[i]));
            }
            if (current.limited) nodes.push(tag("LIMITED", "status-danger", "status-danger-bg"));
            nodes.push(ui.spacer());
            if (stale) {
                nodes.push(tag("Stale", "status-warning", "status-warning-bg"));
                nodes.push(ui.text(`Last synced ${core.formatSyncedAgo(syncedAt, now)}`, META_TEXT));
            } else {
                const soonest = soonestMeter(current);
                if (soonest) {
                    nodes.push(
                        ui.text(`Next reset ${soonest.resetsIn}`, {
                            ...META_TEXT,
                            help: meterTitle(soonest),
                            helpSide: "top",
                        })
                    );
                }
            }
            return nodes;
        }

        // Free plan
        nodes.push(
            ui.row({ gap: 6, align: "center", shrink: false }, [
                dot(dotColor(worstLevel(current, stale))),
                brand("FREE"),
            ])
        );
        if (current.freeReset) {
            nodes.push(tag("Limit reached", "status-warning", "status-warning-bg"));
            nodes.push(ui.text("resets", MUTED_TEXT));
            nodes.push(
                ui.text(current.freeReset.in, {
                    size: 12,
                    weight: "semibold",
                    lineHeight: 16,
                    color: "status-warning",
                    noWrap: true,
                })
            );
        } else {
            nodes.push(ui.text("free models available", MUTED_TEXT));
            const budget = current.budgets[0];
            if (budget) {
                nodes.push(sep());
                nodes.push(
                    ui.row(
                        {
                            gap: 4,
                            align: "center",
                            shrink: false,
                            help: budgetTitle(budget),
                            helpSide: "top",
                        },
                        [
                            ui.text(core.money(budget.remaining), {
                                size: 12,
                                weight: "semibold",
                                lineHeight: 16,
                                color: valueColor(budget.level),
                                tabular: true,
                                noWrap: true,
                            }),
                            ui.text("budget left", { ...MUTED_TEXT, size: 12, color: "text-muted" }),
                        ]
                    )
                );
            }
        }
        nodes.push(ui.spacer());
        if (stale) {
            nodes.push(tag("Stale", "status-warning", "status-warning-bg"));
            nodes.push(ui.text(`Last synced ${core.formatSyncedAgo(syncedAt, now)}`, META_TEXT));
        } else if (current.freeReset) {
            nodes.push(ui.text(`Resets ${current.freeReset.label}`, META_TEXT));
        }
        return nodes;
    }

    function renderStrip(view) {
        return view.Memo("go-allowance-strip", changed.Version(), () => {
            const now = System.Now();
            const current = core.buildUsageView(limits, readFreeReset(now), now);
            const summary = core.statusSummary(current);
            return ui.col({ key: "gam-bar", w: "full", fill: "bg-weak" }, [
                ui.divider({ w: "full", color: "border-weak" }),
                ui.row(
                    {
                        key: "gam-trigger",
                        role: "button",
                        label: `${summary} — open usage details`,
                        help: `${summary} — click for details`,
                        helpSide: "top",
                        w: "full",
                        minH: 30,
                        px: 12,
                        gap: 8,
                        align: "center",
                        hover: "surface-hover",
                        press: "surface-press",
                        onPress: view.Handler(() => {
                            openUsageDialog();
                        }),
                    },
                    stripContent(view, current, now)
                ),
            ]);
        });
    }

    // ---- usage dialog ------------------------------------------------------

    function detailRow(label, value) {
        return ui.row({ w: "full", justify: "between", align: "center", gap: 12 }, [
            ui.text(label, MUTED_TEXT),
            value,
        ]);
    }

    function sectionLabel(text) {
        return ui.text(text, SECTION_TEXT);
    }

    function track(fraction, level) {
        const f = Math.min(Math.max(fraction, 0), 1);
        return ui.row(TRACK, [
            ui.box({ h: 6, grow: f, fill: fillColor(level) }),
            ui.spacer({ grow: 1 - f }),
        ]);
    }

    function meterCard(meter) {
        return ui.col({ ...CARD, key: `meter-${meter.key}` }, [
            ui.row({ w: "full", justify: "between", align: "center", gap: 8 }, [
                ui.text(meter.label, {
                    size: 13,
                    weight: "medium",
                    lineHeight: 18,
                    color: "text-chrome",
                    noWrap: true,
                }),
                ui.row({ gap: 4, align: "center", shrink: false }, [
                    ui.text(`${meter.percentLeft}%`, {
                        size: 13,
                        weight: "semibold",
                        lineHeight: 18,
                        color: valueColor(meter.level),
                        tabular: true,
                        noWrap: true,
                    }),
                    ui.text("left", { ...MUTED_TEXT, size: 13 }),
                ]),
            ]),
            track(meter.percentLeft / 100, meter.level),
            ui.row({ w: "full", justify: "between", align: "center", gap: 8 }, [
                ui.text(`${meter.percentUsed}% used`, { ...META_TEXT, size: 11.5 }),
                ui.text(`Resets ${meter.resetsLabel} (${meter.resetsIn})`, {
                    ...META_TEXT,
                    size: 11.5,
                }),
            ]),
        ]);
    }

    function budgetCard(budget) {
        return ui.col({ ...CARD, key: `budget-${budget.id}` }, [
            ui.row({ w: "full", justify: "between", align: "center", gap: 8 }, [
                ui.text(budget.label, {
                    size: 13,
                    weight: "medium",
                    lineHeight: 18,
                    color: "text-chrome",
                    noWrap: true,
                }),
                ui.row({ gap: 4, align: "center", shrink: false }, [
                    ui.text(core.money(budget.remaining), {
                        size: 13,
                        weight: "semibold",
                        lineHeight: 18,
                        color: valueColor(budget.level),
                        tabular: true,
                        noWrap: true,
                    }),
                    ui.text(`left of ${core.money(budget.limit)}`, { ...MUTED_TEXT, size: 13 }),
                ]),
            ]),
            track(budget.percentLeft / 100, budget.level),
            ui.row({ w: "full", justify: "between", align: "center", gap: 8 }, [
                ui.text(`${budget.percentLeft}% remaining`, { ...META_TEXT, size: 11.5 }),
                ui.text(`Resets ${budget.resetsLabel}`, { ...META_TEXT, size: 11.5 }),
            ]),
        ]);
    }

    function statusTag(current) {
        if (current.kind === "go") {
            return current.limited
                ? tag("Limited", "status-danger", "status-danger-bg")
                : tag("Active", "status-success", "status-success-bg");
        }
        return current.limited
            ? tag("Limit reached", "status-warning", "status-warning-bg")
            : tag("Available", "status-success", "status-success-bg");
    }

    function dialogBody(view, current, now) {
        if (current.kind === "loading") {
            return [
                ui.col({ w: "full", gap: 6 }, [
                    ui.text("Syncing usage limits…", { ...BODY_TEXT, weight: "medium", color: "text-strong" }),
                    ui.text(
                        "Usage limits appear after the first synced session. Use Refresh to try again.",
                        { ...BODY_TEXT, color: "text-muted", wrap: true }
                    ),
                ]),
            ];
        }

        if (current.kind === "signed-out") {
            return [
                ui.col({ w: "full", gap: 6 }, [
                    ui.text("Not signed in", { ...BODY_TEXT, weight: "medium", color: "text-strong" }),
                    ui.text(
                        "This location is not signed in to an OpenCode Console workspace. Run /connect and sign in to view your allowance.",
                        { ...BODY_TEXT, color: "text-muted", wrap: true }
                    ),
                ]),
            ];
        }

        const nodes = [];

        // Workspace and plan
        const headerRows = [];
        if (current.workspace) {
            headerRows.push(
                detailRow(
                    "Workspace",
                    ui.text(current.workspace, { ...BODY_TEXT, weight: "medium", color: "text-chrome" })
                )
            );
        }
        headerRows.push(
            detailRow(
                "Plan",
                ui.row({ gap: 6, align: "center" }, [
                    ui.text(current.plan, { ...BODY_TEXT, weight: "medium", color: "text-chrome" }),
                    statusTag(current),
                ])
            )
        );
        nodes.push(ui.col({ w: "full", gap: 6 }, headerRows));

        if (current.kind === "go") {
            const meters = current.meters.map(meterCard);
            meters.push(
                ui.text("Go, Go Plus, and Go Teams share the same metered allowance across models.", {
                    ...BODY_TEXT,
                    size: 12,
                    color: "text-muted",
                    wrap: true,
                })
            );
            nodes.push(
                ui.col({ w: "full", gap: 8 }, [sectionLabel("ALLOWANCE"), ui.col({ w: "full", gap: 8 }, meters)])
            );
        }

        if (current.freeReset) {
            nodes.push(
                ui.col(
                    {
                        w: "full",
                        p: 12,
                        gap: 4,
                        radius: 6,
                        fill: "status-warning-bg",
                        border: "status-warning",
                    },
                    [
                        ui.text("Free limit reached", {
                            ...BODY_TEXT,
                            weight: "semibold",
                            color: "status-warning",
                        }),
                        ui.text(`Resets ${current.freeReset.in} · ${current.freeReset.label}`, {
                            ...BODY_TEXT,
                            color: "text-muted",
                        }),
                    ]
                )
            );
        }

        if (current.kind === "free" && !current.freeReset) {
            nodes.push(
                ui.col({ w: "full", gap: 6 }, [
                    sectionLabel("FREE PLAN"),
                    ui.text(
                        "Free models are available. OpenCode reports the daily free limit reset time after the limit is reached.",
                        { ...BODY_TEXT, color: "text-muted", wrap: true }
                    ),
                ])
            );
        }

        if (current.budgets.length > 0) {
            nodes.push(
                ui.col({ w: "full", gap: 8 }, [
                    sectionLabel("CONSOLE BUDGETS"),
                    ui.col({ w: "full", gap: 8 }, current.budgets.map(budgetCard)),
                ])
            );
        }

        if (syncedAt !== null || stale) {
            const syncNodes = [
                ui.text(`Last synced ${core.formatSyncedAgo(syncedAt, now)}`, META_TEXT),
            ];
            if (stale) {
                syncNodes.push(tag("Stale", "status-warning", "status-warning-bg"));
            }
            nodes.push(
                ui.row({ w: "full", justify: "between", align: "center", gap: 8 }, syncNodes)
            );
            if (stale && lastError) {
                nodes.push(
                    ui.text(lastError, {
                        ...META_TEXT,
                        color: "text-faint",
                        truncate: true,
                        w: "full",
                    })
                );
            }
        }

        return nodes;
    }

    function renderDialog(view) {
        return view.Memo("go-allowance-dialog", changed.Version(), () => {
            const now = System.Now();
            const current = core.buildUsageView(limits, readFreeReset(now), now);
            return ui.col({ key: "gam-dialog", w: "full" }, [
                ui.dialogHeader({ title: "OpenCode usage limits", wrapTitle: false }),
                ui.col({ key: "gam-dialog-body", w: "full", px: 16, pb: 12, gap: 12 }, dialogBody(view, current, now)),
                ui.row(
                    {
                        key: "gam-dialog-actions",
                        w: "full",
                        px: 16,
                        pb: 16,
                        pt: 4,
                        gap: 8,
                        justify: "end",
                        align: "center",
                    },
                    [
                        ui.button({
                            key: "gam-copy",
                            text: "Copy summary",
                            variant: "neutral",
                            onPress: view.Handler(() => {
                                copySummary();
                            }),
                        }),
                        ui.button({
                            key: "gam-refresh",
                            text: "Refresh",
                            variant: "neutral",
                            loading: syncing,
                            onPress: view.Handler(() => {
                                void refresh();
                            }),
                        }),
                        ui.button({
                            key: "gam-done",
                            text: "Done",
                            variant: "contrast",
                            onPress: view.Handler(() => {
                                Dialog.Close();
                            }),
                        }),
                    ]
                ),
            ]);
        });
    }

    // ---- contributions -----------------------------------------------------

    ctx.AddSlot({
        id: "status-bar",
        at: "window.bottom",
        order: 50,
        render: renderStrip,
    });

    ctx.AddSlot({
        id: "usage-menu-item",
        at: "session.location.menu",
        render: (view) =>
            view.Memo("go-allowance-menu-item", changed.Version(), () =>
                ui.row(
                    {
                        key: "gam-menu-item",
                        role: "button",
                        label: "Show usage limits",
                        w: "full",
                        minH: 32,
                        px: 8,
                        gap: 8,
                        align: "center",
                        radius: 4,
                        hover: "surface-hover",
                        onPress: view.Handler(() => {
                            openUsageDialog();
                        }),
                    },
                    [
                        ui.icon("window-analytics", { size: 16, color: "icon-weak" }),
                        ui.text("Show usage limits", {
                            size: 13,
                            weight: "regular",
                            lineHeight: 18,
                            color: "text-chrome",
                            noWrap: true,
                        }),
                    ]
                )
            ),
    });

    ctx.AddDialog({
        id: "usage",
        title: "OpenCode usage limits",
        size: "normal",
        layer: "standard",
        radius: 12,
        hideScrollbar: true,
        render: renderDialog,
    });

    ctx.AddCommand({
        id: "show",
        title: "Show usage limits",
        description: "View Go allowance, free plan status, and Console budgets",
        keywords: "go allowance usage limits quota budget remaining",
        group: "Go",
        bind: "mod+shift+u",
        slash: { name: "go" },
        run: () => {
            openUsageDialog();
            return null;
        },
    });

    // ---- live updates ------------------------------------------------------

    const events = [
        "session.execution.succeeded",
        "session.idle",
        "credential.switched",
        "credential.updated",
        "integration.updated",
    ];
    for (const type of events) {
        Server.OnEvent(type).Connect(() => {
            refreshSoon();
        });
    }

    Server.OnEvent("session.step.failed").Connect((event) => {
        const limited = handleFailedEvent(event);
        if (limited) {
            refreshSoon();
        } else if (event && event.data && event.data.error && event.data.error.type === "provider.free-limit") {
            changed.Fire();
        }
    });

    if (Server.Connected) {
        Server.Connected.Connect((connected) => {
            if (connected !== false) refreshSoon();
        });
    }

    ctx.Disposing.Connect(() => {
        disposed = true;
        cancelTimers();
        if (tickHandle !== null) {
            try {
                task.cancel(tickHandle);
            } catch {
                // Already settled.
            }
            tickHandle = null;
        }
        try {
            refreshSeq++;
        } catch {
            // Ignore.
        }
    });

    task.spawn(async () => {
        await refresh();
    });
    scheduleTick();
});
