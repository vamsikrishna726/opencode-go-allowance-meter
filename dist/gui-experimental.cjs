"use strict";Object.defineProperties(exports,{__esModule:{value:!0},[Symbol.toStringTag]:{value:"Module"}});const n=require("solid-js/web"),L=require("@opencode/plugin/gui"),A=require("effect"),$=require("solid-js"),Se=36e5,_e=6048e5,pe=new Set(["provider.go-limit","provider.quota","provider.budget-limit","provider.model-budget-limit"]),ke=10*6e4,Ce=[{key:"rolling",label:"5-hour",short:"5h"},{key:"weekly",label:"Weekly",short:"week"},{key:"monthly",label:"Monthly",short:"month"}];function te(e){return Number.isFinite(e)?Math.max(0,Math.min(100,Math.round(e))):0}function Le(e){return te(100-e.percent)}function Ae(e){return te(e.percent)}function ve(e,t=!1){return t?"limited":e<=10?"critical":e<=25?"warning":"ok"}function Re(e){return e?e.rolling.limited||e.weekly.limited||e.monthly.limited:!1}function he(e){if(e<=0)return"now";const t=Math.ceil(e/6e4),a=Math.floor(t/1440),r=Math.floor(t%1440/60),s=t%60;return a>0?r>0?`${a}d ${r}h`:`${a}d`:r>0?s>0?`${r}h ${s}m`:`${r}h`:`${s}m`}function V(e,t=Date.now()){const a=new Date(e);return Number.isNaN(a.getTime())?"unknown":a.toDateString()===new Date(t).toDateString()?a.toLocaleTimeString(void 0,{hour:"numeric",minute:"2-digit"}):a.toLocaleString(void 0,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}function ne(e,t){return Number.isFinite(e)?e<=t?"now":`in ${he(e-t)}`:"unknown"}function D(e){return`$${Math.max(0,e).toFixed(2)}`}function Me(e){if(!e)return"Usage";const t=e.planName??e.plan;if(typeof t=="string"&&t.trim()){const a=t.trim().toLowerCase();return a==="go"?"Go":a==="go-plus"||a==="plus"?"Go Plus":a==="go-teams"||a==="teams"?"Go Teams":a==="free"?"Free":t.trim()}return e.go?"Go":"Free"}function Fe(e){return e.charAt(0).toUpperCase()+e.slice(1)}function De(e){const t=typeof e.per=="string"?e.per.trim().toLowerCase():"";return t?t==="model"?"Model budget":t==="month"||t==="monthly"?"Monthly budget":t==="week"||t==="weekly"?"Weekly budget":t==="day"||t==="daily"?"Daily budget":`${Fe(t)} budget`:"Budget"}function Ne(e,t){return{at:e,in:ne(e,t),label:V(e,t)}}function Ue(e,t){return(e??[]).map(a=>{const r=Math.max(0,a.limit-a.spent),s=a.limit>0?te(r/a.limit*100):0;return{id:a.id,label:De(a),remaining:r,limit:a.limit,percentLeft:s,level:ve(s,r<=0),resetsAt:a.resetsAt,resetsLabel:V(a.resetsAt,t)}})}function ae(e,t,a){if(e===void 0)return{kind:"loading"};if(e===null)return{kind:"signed-out"};const r=e.workspace?.name?.trim()||void 0,s=Me(e),d=t!==null&&t>a?Ne(t,a):null,g=Ue(e.budgets,a);if(e.go){const{go:S}=e,w=Ce.map(({key:_,label:R,short:I})=>{const y=S[_],l=Le(y);return{key:_,label:R,short:I,percentLeft:l,percentUsed:Ae(y),limited:y.limited,level:ve(l,y.limited),resetsAt:y.resetsAt,resetsLabel:V(y.resetsAt,a),resetsIn:ne(y.resetsAt,a)}});return{kind:"go",workspace:r,plan:s,meters:w,limited:Re(S),freeReset:d,budgets:g}}return{kind:"free",workspace:r,plan:s,limited:d!==null,freeReset:d,budgets:g}}function Oe(e){const t=e?.data?.error;if(!t||t.type!=="provider.free-limit")return;const a=typeof t.retryAfterMs=="number"?t.retryAfterMs:Se;if(!Number.isFinite(a)||a<0||a>_e)return;const s=(typeof e.created=="number"?e.created:Date.now())+a;return Number.isFinite(s)?s:void 0}function Ie(e){if(e.kind==="loading")return"Usage —";if(e.kind==="signed-out")return"Usage · not signed in";if(e.kind==="go"){const a=e.meters.map(r=>`${r.short} ${r.percentLeft}% left`);return`${e.plan} · ${a.join(" · ")}${e.limited?" · LIMITED":""}`}if(e.freeReset)return`Free · limit reached · resets ${e.freeReset.in}`;const t=e.budgets[0];return t?`Free · ${D(t.remaining)} budget left`:"Free · free models available"}function Te(e){return`${e.label}: ${e.percentLeft}% left (${e.percentUsed}% used) · resets ${e.resetsLabel} (${e.resetsIn})`}function Ee(e){return`${e.label}: ${D(e.remaining)} left of ${D(e.limit)} · resets ${e.resetsLabel}`}function ze(e,t){if(e==null)return{syncedAt:t,payload:null};try{return{syncedAt:t,payload:JSON.stringify(e)}}catch{return{syncedAt:t,payload:null}}}function Ge(e){if(!e||typeof e.payload!="string"||e.payload.length===0)return{limits:void 0,syncedAt:null};try{const t=JSON.parse(e.payload);if(t===null||typeof t!="object"||Array.isArray(t))return{limits:void 0,syncedAt:null};const a=typeof e.syncedAt=="number"&&Number.isFinite(e.syncedAt)?e.syncedAt:null;return{limits:t,syncedAt:a}}catch{return{limits:void 0,syncedAt:null}}}function Y(e,t){if(typeof e!="number"||!Number.isFinite(e))return"not synced yet";const a=t-e;return a<=15e3?"just now":`${he(a)} ago`}function Pe(e,t){if(e.kind==="loading"||e.kind==="signed-out")return[];const a=[];if(e.kind==="go")for(const r of e.meters){if(r.limited||r.percentLeft<=0)continue;const s=r.percentLeft<=10?"critical":r.percentLeft<=25?"warning":null;s&&a.push({key:`meter.${r.key}`,value:`${Math.round(r.resetsAt)}:${s}`,tone:s,title:s==="critical"?`${e.plan} ${r.label} allowance below 10%`:`${e.plan} ${r.label} allowance below 25%`,message:`${r.percentLeft}% left. Resets ${r.resetsLabel} (${r.resetsIn}).`})}for(const r of e.budgets){if(r.remaining<=0||r.percentLeft<=0)continue;const s=r.percentLeft<=10?"critical":r.percentLeft<=25?"warning":null;s&&a.push({key:`budget.${r.id}`,value:`${Math.round(r.resetsAt)}:${s}`,tone:s,title:s==="critical"?`${r.label} below 10%`:`${r.label} below 25%`,message:`${D(r.remaining)} left (${r.percentLeft}%). Resets ${r.resetsLabel}.`})}return a}function je(e){if(typeof e!="string"||!e)return{};try{const t=JSON.parse(e);if(!t||typeof t!="object"||Array.isArray(t))return{};const a={};for(const[r,s]of Object.entries(t))typeof s=="string"&&(a[r]=s);return a}catch{return{}}}function qe(e){return e==="provider.go-limit"?{title:"Go allowance exhausted",message:"Your Go allowance is exhausted. Open usage limits for reset times."}:e==="provider.quota"?{title:"Usage quota exhausted",message:"Your usage quota is exhausted. Open usage limits for details."}:e==="provider.budget-limit"?{title:"Console budget exhausted",message:"Your Console budget is exhausted. Open usage limits for details."}:e==="provider.model-budget-limit"?{title:"Model budget exhausted",message:"Your model budget is exhausted. Open usage limits for details."}:{title:"Usage limit reached",message:"Open usage limits for details."}}function Be(e,t){return{title:"Free daily limit reached",message:`Resets ${ne(e,t)} (${V(e,t)}).`}}function be(e,t,a){const r=ae(e,t,a);if(r.kind==="loading")return"Usage limits are not available yet. They appear after the first synced session.";if(r.kind==="signed-out")return"This location is not signed in to an OpenCode Console workspace.";const s=[];if(r.workspace&&s.push(`Workspace: ${r.workspace}`),s.push(`Plan: ${r.plan}`),s.push(""),r.kind==="go"){for(const d of r.meters)s.push(Te(d));s.push("","Go, Go Plus and Go Teams share the same metered allowance."),r.freeReset&&s.push(`Free limit reached: resets ${r.freeReset.in} (${r.freeReset.label}).`)}else r.freeReset?s.push(`Free limit reached: resets ${r.freeReset.in} (${r.freeReset.label}).`):s.push("Free models are available.","OpenCode reports the free limit reset time only after the limit is reached.");if(r.budgets.length){s.push("","Budgets:");for(const d of r.budgets)s.push(`- ${Ee(d)}`)}return s.join(`
`)}const Je=`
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
`;var de=n.template("<span class=gam-brand><span class=gam-dot></span>Usage"),B=n.template("<span class=gam-sep>·"),Ve=n.template("<span class=gam-muted>—"),We=n.template("<span class=gam-muted>not signed in"),Ye=n.template("<span class=gam-brand><span></span>Go allowance"),Ke=n.template("<span class=gam-pill>"),Xe=n.template("<span class=gam-meter><span class=gam-meter-label></span><span class=gam-meter-value>%</span><span class=gam-meter-suffix>left"),He=n.template('<span class="gam-badge gam-badge--danger">LIMITED'),K=n.template('<span class="gam-badge gam-badge--warning">Stale'),ue=n.template("<span class=gam-meta>Last synced "),Qe=n.template("<span class=gam-meta>Next reset "),Ze=n.template("<span class=gam-brand><span></span>Free"),ye=n.template('<span class="gam-badge gam-badge--warning">Limit reached'),et=n.template("<span class=gam-meter><span class=gam-meter-label>resets</span><span class=gam-meter-value data-level=warning>"),tt=n.template("<span class=gam-meter-suffix>free models available"),nt=n.template("<span class=gam-meter><span class=gam-meter-value></span><span class=gam-meter-suffix>budget left"),at=n.template("<span class=gam-meta>Resets "),rt=n.template("<div class=gam-bar><button type=button class=gam-trigger><span class=gam-group>"),it=n.template("<div class=gam-empty><span class=gam-empty-title>Syncing usage limits…</span><span class=gam-empty-text>Usage limits appear after the first synced session. Use Refresh to sync again."),st=n.template("<div class=gam-empty><span class=gam-empty-title>Not signed in</span><span class=gam-empty-text>This location is not signed in to an OpenCode Console workspace. Run <code>/connect</code> and sign in to view your allowance."),lt=n.template('<span class="gam-badge gam-badge--danger">Limited'),ot=n.template('<span class="gam-badge gam-badge--ok">Active'),ct=n.template('<span class="gam-badge gam-badge--ok">Available'),mt=n.template("<div class=gam-dialog-head><div class=gam-detail-row><span class=gam-detail-label>Plan</span><span class=gam-detail-value>"),dt=n.template("<div class=gam-detail-row><span class=gam-detail-label>Workspace</span><span class=gam-detail-value>"),ut=n.template("<div class=gam-section><div class=gam-section-title>Allowance</div><p class=gam-note>Go, Go Plus, and Go Teams share the same metered allowance across models."),ft=n.template("<div class=gam-meter-card><div class=gam-meter-head><span class=gam-meter-name></span><span class=gam-meter-figure><b>%</b> left</span></div><div class=gam-track role=progressbar aria-valuemin=0 aria-valuemax=100><div class=gam-fill></div></div><div class=gam-meter-meta><span>% used</span><span>Resets <!> (<!>)"),gt=n.template('<div class="gam-callout gam-callout--warning"><strong>Free limit reached</strong><span>Resets <!> · '),pt=n.template("<div class=gam-section><div class=gam-section-title>Free plan</div><p class=gam-note>Free models are available. OpenCode reports the daily free limit reset time after the limit is reached."),vt=n.template("<div class=gam-section><div class=gam-section-title>Console budgets"),ht=n.template("<div class=gam-meter-card><div class=gam-meter-head><span class=gam-meter-name></span><span class=gam-meter-figure><b></b> left of </span></div><div class=gam-track role=progressbar aria-valuemin=0 aria-valuemax=100><div class=gam-fill></div></div><div class=gam-meter-meta><span>% remaining</span><span>Resets "),bt=n.template("<div class=gam-dialog-sync><span>Last synced "),yt=n.template("<div class=gam-dialog-actions>"),$t=n.template("<div class=gam-dialog>");function xt(e){const t=e.sessions.current();return t?.location?t:e.sessions.list().find(a=>a.location)}function $e(e){const t=xt(e);if(t?.location)return{data:t.server?.data,location:t.location};const a=e.servers.get("sidecar")?.data,r=a?.location?.default?.();if(a&&r)return{data:a,location:r}}function xe(e){const t=$e(e),a=t?.data?.location?.usage;if(!(!a?.limits||!t?.location))return a.limits(t.location)}function wt(e){return Ge(e.stores?.lastUsage?.value)}function O(e){const t=xe(e);if(t!==void 0)return{limits:t,fromSnapshot:!1};const a=wt(e);return{limits:a.limits,fromSnapshot:a.limits!==void 0}}function X(e,t,a){if(t===void 0)return;const r=e.stores?.lastUsage;if(r?.set)try{r.set(ze(t,a))}catch{}}async function re(e){const t=$e(e),a=t?.data?.location?.usage;if(!(!a?.sync||!t?.location))try{await Promise.resolve(a.sync(t.location));const r=a.limits(t.location);return X(e,r,Date.now()),!0}catch{return!1}}function H(e,t){const a=e.stores?.freeLimit?.value?.resetAt;return typeof a=="number"&&a>t?a:null}function J(e){const t=e.stores?.lastUsage?.value;if(!t||typeof t.payload!="string"||!t.payload)return null;const a=t.syncedAt;return typeof a=="number"&&Number.isFinite(a)?a:null}function St(e){return e.limited||e.meters.some(t=>t.level==="critical")?"critical":e.meters.some(t=>t.level==="warning")?"warning":"ok"}function fe(e){return`${e.label}: ${e.percentUsed}% used, ${e.percentLeft}% left. Resets ${e.resetsLabel} (${e.resetsIn}).`}function _t(e){return`${e.label}: ${D(e.remaining)} left of ${D(e.limit)}. Resets ${e.resetsLabel}.`}function Q(e){return je(e.stores?.alerts?.value?.seen)}function Z(e,t){try{e.stores?.alerts?.set({seen:JSON.stringify(t)})}catch{}}function we(e,t,a,r){try{const s=e.attention?.notify?.({title:t,message:a,variant:r});s&&typeof s.catch=="function"&&s.catch(()=>{})}catch{}}function kt(e,t){e.toast?.show?.({title:t.title,description:t.message,variant:t.tone==="critical"?"error":"default",duration:t.tone==="critical"?1e4:8e3}),t.tone==="critical"&&we(e,t.title,t.message,"error")}function ge(e,t,a){e.toast?.show?.({title:t,description:a,variant:"error",duration:1e4}),we(e,t,a,"error")}function Ct(e,t,a){const r=Pe(t);if(!r.length)return;const s=Q(e);let d=!1;for(const g of r)s[g.key]!==g.value&&(s[g.key]=g.value,d=!0,kt(e,g));d&&Z(e,s)}function Lt(e,t){const a=Date.now(),r=Oe(t);if(r){e.stores.freeLimit.set({resetAt:r});const w=Q(e),_="event.free-limit";if(w[_]!==String(r)){w[_]=String(r),Z(e,w);const R=Be(r,a);ge(e,R.title,R.message)}}const s=t?.data?.error?.type;if(!pe.has(s))return;const d=Q(e),g=`event.${s}`,S=Number(d[g]??0);if(!Number.isFinite(S)||a-S>ke){d[g]=String(a),Z(e,d);const w=qe(s);ge(e,w.title,w.message)}}function At(){const e=L.usePlugin(),[t,a]=$.createSignal(Date.now()),[r,s]=$.createSignal(!1),d=new Set,g=async()=>{const l=await re(e);return l!==void 0&&s(!l),l},S=()=>{g();for(const l of[2500,6e3]){const f=setTimeout(()=>{d.delete(f),g()},l);d.add(f)}},w=setInterval(()=>a(Date.now()),3e4);$.onMount(()=>{g()}),$.onCleanup(()=>{clearInterval(w);for(const l of d)clearTimeout(l);d.clear()}),L.createKeyed(()=>e.servers.get("sidecar")?.data,l=>{l?.on&&(g(),$.onCleanup(l.on("session.execution.succeeded",S)),$.onCleanup(l.on("session.idle",S)),$.onCleanup(l.on("session.step.failed",f=>{Lt(e,f);const c=f?.data?.error?.type;pe.has(c)&&S()})))});const _=()=>ae(O(e).limits,H(e,t()),t());$.createEffect(()=>{const l=_();t(),!(l.kind==="loading"||l.kind==="signed-out")&&Ct(e,l)}),$.createEffect(()=>{const l=xe(e);if(l!==void 0){if(l===null){e.stores?.lastUsage?.value?.payload!=null&&X(e,null,Date.now());return}try{const f=JSON.stringify(l);if(e.stores?.lastUsage?.value?.payload===f)return;X(e,l,Date.now())}catch{}}});const R=()=>({stale:O(e).fromSnapshot||r(),label:Y(J(e),t())}),I=()=>{const l=_(),f=R();if(l.kind==="loading")return[de(),B(),Ve()];if(l.kind==="signed-out")return[de(),B(),We()];if(l.kind==="go"){const c=l.meters.reduce((i,p)=>Number.isFinite(p.resetsAt)&&(!i||p.resetsAt<i.resetsAt)?p:i,null);return[(()=>{var i=Ye(),p=i.firstChild;return n.effect(()=>n.className(p,`gam-dot gam-dot--${f.stale?"warning":St(l)}`)),i})(),(()=>{var i=Ke();return n.insert(i,()=>l.plan),i})(),n.memo(()=>l.meters.map((i,p)=>[p>0&&B(),(()=>{var m=Xe(),o=m.firstChild,h=o.nextSibling,u=h.firstChild;return n.insert(o,()=>i.short),n.insert(h,()=>i.percentLeft,u),n.effect(b=>{var k=fe(i),C=i.level;return k!==b.e&&n.setAttribute(m,"title",b.e=k),C!==b.t&&n.setAttribute(h,"data-level",b.t=C),b},{e:void 0,t:void 0}),m})()])),n.memo(()=>n.memo(()=>!!l.limited)()&&He()),n.memo(()=>n.memo(()=>!!f.stale)()?[K(),(()=>{var i=ue();return i.firstChild,n.insert(i,()=>f.label,null),i})()]:c&&(()=>{var i=Qe();return i.firstChild,n.insert(i,()=>c.resetsIn,null),n.effect(()=>n.setAttribute(i,"title",fe(c))),i})())]}return[(()=>{var c=Ze(),i=c.firstChild;return n.effect(()=>n.className(i,`gam-dot gam-dot--${f.stale||l.limited?"warning":"ok"}`)),c})(),n.memo(()=>n.memo(()=>!!l.freeReset)()?[ye(),(()=>{var c=et(),i=c.firstChild,p=i.nextSibling;return n.insert(p,()=>l.freeReset.in),c})()]:[tt(),n.memo(()=>n.memo(()=>!!l.budgets[0])()&&[B(),(()=>{var c=nt(),i=c.firstChild;return n.insert(i,()=>D(l.budgets[0].remaining)),n.effect(()=>n.setAttribute(c,"title",_t(l.budgets[0]))),c})()])]),n.memo(()=>n.memo(()=>!!f.stale)()?[K(),(()=>{var c=ue();return c.firstChild,n.insert(c,()=>f.label,null),c})()]:n.memo(()=>!!l.freeReset)()&&(()=>{var c=at();return c.firstChild,n.insert(c,()=>l.freeReset.label,null),c})())]},y=()=>Ie(_());return(()=>{var l=rt(),f=l.firstChild,c=f.firstChild;return f.$$click=()=>{ee(e)},n.insert(c,I),n.effect(i=>{var p=`${y()} — open usage details`,m=`${y()} — click for details`;return p!==i.e&&n.setAttribute(f,"aria-label",i.e=p),m!==i.t&&n.setAttribute(f,"title",i.t=m),i},{e:void 0,t:void 0}),l})()}function Rt(e){const t=L.usePlugin(),a=t.ui,[r,s]=$.createSignal(Date.now()),[d,g]=$.createSignal(!1),[S,w]=$.createSignal(!1),_=setInterval(()=>s(Date.now()),3e4);$.onCleanup(()=>clearInterval(_));const R=()=>{d()||(g(!0),re(t).then(i=>{i!==void 0&&w(!i)}).finally(()=>g(!1)))};$.onMount(()=>R());const I=()=>ae(O(t).limits,H(t,r()),r()),y=()=>({stale:O(t).fromSnapshot||S(),label:Y(J(t),r()),hasSync:J(t)!==null}),l=()=>{const i=`OpenCode usage limits

${be(O(t).limits,H(t,r()),r())}`,p=J(t),m=p===null?i:`${i}

Last synced: ${Y(p,r())}`;try{const o=t.system?.copy?.(m);o&&typeof o.then=="function"&&o.then(()=>{t.toast?.show?.({title:"Usage summary copied",variant:"success",duration:3e3})}).catch(()=>{})}catch{}},f=()=>{const i=I();if(i.kind==="loading")return it();if(i.kind==="signed-out")return st();const p=i.kind==="go"?i.limited?lt():ot():i.limited?ye():ct();return[(()=>{var m=mt(),o=m.firstChild,h=o.firstChild,u=h.nextSibling;return n.insert(m,(()=>{var b=n.memo(()=>!!i.workspace);return()=>b()&&(()=>{var k=dt(),C=k.firstChild,M=C.nextSibling;return n.insert(M,()=>i.workspace),k})()})(),o),n.insert(u,()=>i.plan,null),n.insert(u,p,null),m})(),n.memo(()=>n.memo(()=>i.kind==="go")()&&(()=>{var m=ut(),o=m.firstChild,h=o.nextSibling;return n.insert(m,()=>i.meters.map(u=>(()=>{var b=ft(),k=b.firstChild,C=k.firstChild,M=C.nextSibling,N=M.firstChild,W=N.firstChild,F=k.nextSibling,z=F.firstChild,G=F.nextSibling,v=G.firstChild,P=v.firstChild,U=v.nextSibling,j=U.firstChild,T=j.nextSibling,q=T.nextSibling,E=q.nextSibling;return E.nextSibling,n.insert(C,()=>u.label),n.insert(N,()=>u.percentLeft,W),n.insert(v,()=>u.percentUsed,P),n.insert(U,()=>u.resetsLabel,T),n.insert(U,()=>u.resetsIn,E),n.effect(x=>{var ie=u.level,se=`${u.label} allowance remaining`,le=u.percentLeft,oe=`${u.percentLeft}% left, ${u.percentUsed}% used`,ce=u.level,me=`${u.percentLeft}%`;return ie!==x.e&&n.setAttribute(N,"data-level",x.e=ie),se!==x.t&&n.setAttribute(F,"aria-label",x.t=se),le!==x.a&&n.setAttribute(F,"aria-valuenow",x.a=le),oe!==x.o&&n.setAttribute(F,"aria-valuetext",x.o=oe),ce!==x.i&&n.setAttribute(z,"data-level",x.i=ce),me!==x.n&&n.setStyleProperty(z,"width",x.n=me),x},{e:void 0,t:void 0,a:void 0,o:void 0,i:void 0,n:void 0}),b})()),h),m})()),n.memo(()=>n.memo(()=>!!i.freeReset)()&&(()=>{var m=gt(),o=m.firstChild,h=o.nextSibling,u=h.firstChild,b=u.nextSibling;return b.nextSibling,n.insert(h,()=>i.freeReset.in,b),n.insert(h,()=>i.freeReset.label,null),m})()),n.memo(()=>n.memo(()=>i.kind==="free"&&!i.freeReset)()&&pt()),n.memo(()=>n.memo(()=>i.budgets.length>0)()&&(()=>{var m=vt();return m.firstChild,n.insert(m,()=>i.budgets.map(o=>(()=>{var h=ht(),u=h.firstChild,b=u.firstChild,k=b.nextSibling,C=k.firstChild;C.nextSibling;var M=u.nextSibling,N=M.firstChild,W=M.nextSibling,F=W.firstChild,z=F.firstChild,G=F.nextSibling;return G.firstChild,n.insert(b,()=>o.label),n.insert(C,()=>D(o.remaining)),n.insert(k,()=>D(o.limit),null),n.insert(F,()=>o.percentLeft,z),n.insert(G,()=>o.resetsLabel,null),n.effect(v=>{var P=o.level,U=`${o.label} remaining`,j=o.percentLeft,T=`${o.percentLeft}% left`,q=o.level,E=`${o.percentLeft}%`;return P!==v.e&&n.setAttribute(C,"data-level",v.e=P),U!==v.t&&n.setAttribute(M,"aria-label",v.t=U),j!==v.a&&n.setAttribute(M,"aria-valuenow",v.a=j),T!==v.o&&n.setAttribute(M,"aria-valuetext",v.o=T),q!==v.i&&n.setAttribute(N,"data-level",v.i=q),E!==v.n&&n.setStyleProperty(N,"width",v.n=E),v},{e:void 0,t:void 0,a:void 0,o:void 0,i:void 0,n:void 0}),h})()),null),m})()),n.memo(()=>n.memo(()=>!!(y().hasSync||y().stale))()&&(()=>{var m=bt(),o=m.firstChild;return o.firstChild,n.insert(o,()=>y().label,null),n.insert(m,(()=>{var h=n.memo(()=>!!y().stale);return()=>h()&&K()})(),null),m})())]},c=(()=>{var i=yt();return n.insert(i,n.createComponent(a.Button,{variant:"neutral",onClick:l,children:"Copy summary"}),null),n.insert(i,n.createComponent(a.Button,{variant:"neutral",onClick:R,get busy(){return d()},children:"Refresh"}),null),n.insert(i,n.createComponent(a.Button,{variant:"contrast",get onClick(){return e.dialog.close},children:"Done"}),null),i})();return n.createComponent(a.Dialog,{title:"OpenCode usage limits",size:"fit",footer:c,get children(){var i=$t();return n.insert(i,f),i}})}async function ee(e){if(e.dialogs?.open){e.dialogs.open(r=>n.createComponent(Rt,{dialog:r}));return}await re(e);const t=e.stores.freeLimit.value.resetAt,a=typeof t=="number"&&t>Date.now()?t:null;e.toast.show({title:"OpenCode usage limits",description:be(O(e).limits,a,Date.now()),duration:12e3})}const Mt=L.Plugin.define({stores:{freeLimit:L.Store.global(A.Schema.Struct({resetAt:A.Schema.NullOr(A.Schema.Finite)}),{resetAt:null}),lastUsage:L.Store.global(A.Schema.Struct({syncedAt:A.Schema.NullOr(A.Schema.Finite),payload:A.Schema.NullOr(A.Schema.String)}),{syncedAt:null,payload:null}),alerts:L.Store.global(A.Schema.Struct({seen:A.Schema.String}),{seen:"{}"})},setup(e){e.add(L.Style,Je),e.add(L.Slot,{at:"window.bottom",render:()=>n.createComponent(At,{})}),e.add(L.Slot,{at:"session.location.menu",render:()=>n.createComponent(e.ui.MenuItem,{label:"Show usage limits",icon:"status",onSelect:()=>{ee(e)}})}),e.add(L.Command,()=>({id:"show",title:"Show usage limits",description:"View Go allowance, free plan status, and Console budgets",keywords:"go allowance usage limits quota budget remaining",group:"Go",bind:"mod+shift+u",slash:{name:"go"},run:()=>ee(e)}))}});n.delegateEvents(["click"]);exports.default=Mt;
