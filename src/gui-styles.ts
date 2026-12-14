export const GUI_STYLES = `
.gam-bar {
  border-top: 1px solid var(--color-v2-border-border-muted, rgba(127, 127, 127, 0.22));
  background: var(--color-v2-background-bg-base, transparent);
  font-family: var(--font-family-sans, system-ui, -apple-system, "Segoe UI", sans-serif);
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  user-select: none;
}

.gam-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
  min-height: 30px;
  margin: 0;
  padding: 4px 12px;
  border: 0;
  background: transparent;
  color: var(--color-v2-text-text-muted, #8b949e);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.gam-trigger:hover {
  background: var(--color-v2-overlay-simple-overlay-hover, rgba(127, 127, 127, 0.08));
}

.gam-trigger:active {
  background: var(--color-v2-overlay-simple-overlay-pressed, rgba(127, 127, 127, 0.14));
}

.gam-trigger:focus-visible {
  outline: 2px solid var(--color-v2-border-border-focus, #1f6feb);
  outline-offset: -2px;
}

.gam-group {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.gam-brand {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-v2-text-text-faint, #6e7681);
}

.gam-dot {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  border-radius: 999px;
  background: var(--color-v2-text-text-faint, #6e7681);
}

.gam-dot--ok {
  background: var(--color-v2-state-fg-success, #3fb950);
}

.gam-dot--warning {
  background: var(--color-v2-state-fg-warning, #d29922);
}

.gam-dot--critical {
  background: var(--color-v2-state-fg-danger, #f85149);
}

.gam-pill {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--color-v2-background-bg-accent, #1f6feb);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.5;
}

.gam-badge {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1.5;
  text-transform: uppercase;
}

.gam-badge--ok {
  background: rgba(63, 185, 80, 0.14);
  color: var(--color-v2-state-fg-success, #3fb950);
}

.gam-badge--warning {
  background: rgba(210, 153, 34, 0.16);
  color: var(--color-v2-state-fg-warning, #d29922);
}

.gam-badge--danger {
  background: rgba(248, 81, 73, 0.16);
  color: var(--color-v2-state-fg-danger, #f85149);
}

.gam-meter {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  flex-shrink: 0;
}

.gam-meter-label,
.gam-meter-suffix {
  color: var(--color-v2-text-text-muted, #8b949e);
}

.gam-meter-label {
  font-size: 11px;
}

.gam-meter-value {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-v2-text-text-base, #e6edf3);
}

.gam-meter-value[data-level="warning"],
.gam-meter-figure b[data-level="warning"] {
  color: var(--color-v2-state-fg-warning, #d29922);
}

.gam-meter-value[data-level="critical"],
.gam-meter-value[data-level="limited"],
.gam-meter-figure b[data-level="critical"],
.gam-meter-figure b[data-level="limited"] {
  color: var(--color-v2-state-fg-danger, #f85149);
}

.gam-sep {
  margin: 0 -2px;
  color: var(--color-v2-text-text-faint, #6e7681);
  opacity: 0.7;
}

.gam-muted {
  color: var(--color-v2-text-text-faint, #6e7681);
}

.gam-meta {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--color-v2-text-text-faint, #6e7681);
}

.gam-dialog {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
  color: var(--color-v2-text-text-base, #1f2328);
  font-family: var(--font-family-sans, system-ui, -apple-system, "Segoe UI", sans-serif);
}

.gam-dialog-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gam-detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
  line-height: 1.4;
}

.gam-detail-label {
  color: var(--color-v2-text-text-muted, #57606a);
}

.gam-detail-value {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--color-v2-text-text-base, #1f2328);
  font-weight: 500;
}

.gam-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gam-section-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-v2-text-text-faint, #6e7781);
}

.gam-meter-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.gam-meter-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  line-height: 1.4;
}

.gam-meter-name {
  color: var(--color-v2-text-text-base, #1f2328);
  font-weight: 500;
}

.gam-meter-figure {
  color: var(--color-v2-text-text-muted, #57606a);
  font-variant-numeric: tabular-nums;
}

.gam-meter-figure b {
  color: var(--color-v2-text-text-base, #1f2328);
  font-weight: 600;
}

.gam-track {
  height: 6px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.18);
  overflow: hidden;
}

.gam-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--color-v2-state-fg-success, #3fb950);
  transition: width 0.25s ease;
}

.gam-fill[data-level="warning"] {
  background: var(--color-v2-state-fg-warning, #d29922);
}

.gam-fill[data-level="critical"],
.gam-fill[data-level="limited"] {
  background: var(--color-v2-state-fg-danger, #f85149);
}

.gam-meter-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--color-v2-text-text-faint, #6e7781);
  font-variant-numeric: tabular-nums;
}

.gam-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-v2-text-text-muted, #57606a);
}

.gam-callout {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  line-height: 1.45;
}

.gam-callout--warning {
  border: 1px solid rgba(210, 153, 34, 0.32);
  background: rgba(210, 153, 34, 0.1);
  color: var(--color-v2-state-fg-warning, #9a6700);
}

.gam-empty {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 0;
  font-size: 13px;
  line-height: 1.5;
}

.gam-empty-title {
  font-weight: 600;
  color: var(--color-v2-text-text-base, #1f2328);
}

.gam-empty-text {
  color: var(--color-v2-text-text-muted, #57606a);
}

.gam-empty code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(127, 127, 127, 0.14);
  font-family: var(--font-family-mono, ui-monospace, "SFMono-Regular", Consolas, monospace);
  font-size: 12px;
}

.gam-dialog-sync {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--color-v2-text-text-faint, #6e7781);
  font-variant-numeric: tabular-nums;
}

.gam-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 900px) {
  .gam-meta {
    display: none;
  }
}

@media (max-width: 620px) {
  .gam-meter-suffix {
    display: none;
  }
}
`
