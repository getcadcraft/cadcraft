/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dom.js: small helpers for the add-on's panels (FX.760): element builder, icon, tooltips (Bootstrap's when the page has it, else a small one of ours), CSS.
 */
export const h = (tag, attrs = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v === false || v === undefined || v === null) continue;
    if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...[].concat(kids).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
export const icon = (n) => h('i', { class: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore: icon class name

let tipEl = null;
const tips = new WeakSet();
/** Put a tooltip on an element: Bootstrap's Tooltip when the page has it; otherwise a small floating box. Never a native title. */
export function tip(node, text) {
  if (!text) return node;
  node.setAttribute('aria-label', text);
  if (globalThis.bootstrap && globalThis.bootstrap.Tooltip) {
    node.setAttribute('data-bs-toggle', 'tooltip'); node.setAttribute('data-bs-title', text); node.setAttribute('data-bs-placement', 'top');
    try { new globalThis.bootstrap.Tooltip(node, { container: 'body', trigger: 'hover focus' }); return node; } catch { /* fall through to ours */ } // i18n-ignore: Bootstrap option value
  }
  if (tips.has(node)) return node;
  tips.add(node);
  const show = () => {
    if (!tipEl) { tipEl = h('div', { class: 'fp-tip', role: 'tooltip', hidden: '' }); document.body.append(tipEl); }
    tipEl.textContent = text; tipEl.hidden = false;
    const r = node.getBoundingClientRect();
    tipEl.style.left = Math.max(4, Math.min(innerWidth - 270, r.left)) + 'px';
    tipEl.style.top = Math.max(4, r.top - tipEl.offsetHeight - 6) + 'px';
  };
  const hide = () => { if (tipEl) tipEl.hidden = true; };
  node.addEventListener('mouseenter', show); node.addEventListener('mouseleave', hide); node.addEventListener('focus', show); node.addEventListener('blur', hide);
  return node;
}

export const CSS = `
.fp-pal{display:flex;flex-direction:column;gap:.45rem;min-width:0;font-size:inherit}
.fp-pal :where(div,span,p,label,small,button,input,select,summary,td,th,caption,h3,h4,details,a){font-size:inherit}
.fp-pal .fp-row{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center}
.fp-pal .fp-note{opacity:.8;margin:0}
.fp-pal .fp-status{margin:0;min-height:1.2em}
.fp-pal .fp-warn{color:#b45309}
.fp-pal .fp-err{color:#dc2626}
.fp-btn.is-many::after{content:' x n';font-weight:400;opacity:.75}
.fp-input,.fp-select{min-width:0;max-width:100%}
.fp-input.is-num{width:5.5em;text-align:right}
.fp-fold{padding:0}
.fp-fold>summary{cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:.2rem 0;list-style:none;font-weight:600}
.fp-fold>summary::-webkit-details-marker{display:none}
.fp-fold>summary .bi{transition:transform .12s}
.fp-fold[open]>summary .bi{transform:rotate(90deg)}
.fp-fold>.fp-foldbody{padding:.2rem 0 .4rem;display:flex;flex-direction:column;gap:.35rem}
.fp-grid{display:grid;grid-template-columns:auto 1fr;gap:.25rem .5rem;align-items:center}
.fp-grid>label{margin:0}
.fp-tbl{border-collapse:collapse;width:100%}
.fp-tbl th,.fp-tbl td{padding:.1rem .25rem;text-align:right;white-space:nowrap}
.fp-tbl th:first-child,.fp-tbl td:first-child{text-align:left}
.fp-tbl tbody tr:nth-child(odd){background:rgba(127,127,127,.08)}
.fp-bar{height:.5rem;border:1px solid rgba(127,127,127,.5);border-radius:.25rem;overflow:hidden;flex:1 1 6rem}
.fp-bar>i{display:block;height:100%;width:0;background:#2563eb}
.fp-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.1rem;max-height:11rem;overflow:auto}
.fp-list button{display:flex;gap:.4rem;width:100%;text-align:left;border:0;background:none;color:inherit;padding:.1rem .25rem;border-radius:.2rem;cursor:pointer}
.fp-list button:hover{background:rgba(37,99,235,.14)}
.fp-list .is-error .bi{color:#dc2626}.fp-list .is-warning .bi{color:#ca8a04}
.fp-chart{width:100%;height:auto;color:inherit;display:block;cursor:crosshair;touch-action:none}
.fp-legend{display:flex;flex-wrap:wrap;gap:.15rem .6rem;margin:0;padding:0;list-style:none}
.fp-legend i{display:inline-block;width:1.4em;border-top:2px solid;vertical-align:middle;margin-right:.25em}
.fp-info{border-left:3px solid rgba(37,99,235,.5);padding-left:.5rem}
.fp-sw{width:.9em;height:.9em;display:inline-block;border:1px solid rgba(127,127,127,.5);vertical-align:middle;margin-right:.3em}
.fp-tip{position:fixed;z-index:3000;max-width:260px;background:#222;color:#fff;border-radius:.3rem;padding:.25rem .5rem;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:12px}
.fp-lc{position:absolute;pointer-events:none;overflow:hidden;z-index:6;font:12px/1.35 system-ui,sans-serif}
.fp-lc svg{position:absolute;inset:0;width:100%;height:100%;overflow:hidden}
.fp-lc-hud{position:absolute;left:8px;top:8px;pointer-events:auto;padding:6px 8px;display:flex;flex-direction:column;gap:4px;max-width:270px}
.fp-lc-row{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.fp-lc-bar{height:8px;border-radius:4px;border:1px solid rgba(127,127,127,.35)}
.fp-lc-ends{display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}
.fp-lc-clock{font-variant-numeric:tabular-nums;font-weight:600}
`;
