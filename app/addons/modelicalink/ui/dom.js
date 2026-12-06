/* SPDX-License-Identifier: Apache-2.0 */
/** dom.js: small helpers for the OpenModelica link panel (FX.761): element builder, icon, Bootstrap tooltips (a small box of ours when the page has none), CSS. */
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
export function tip(node, text) {
  if (!text) return node;
  node.setAttribute('aria-label', text);
  if (globalThis.bootstrap && globalThis.bootstrap.Tooltip) {
    node.setAttribute('data-bs-toggle', 'tooltip'); node.setAttribute('data-bs-title', text); node.setAttribute('data-bs-placement', 'top');
    // i18n-ignore: Bootstrap option value
    try { new globalThis.bootstrap.Tooltip(node, { container: 'body', trigger: 'hover focus' }); return node; } catch { /* fall through to ours */ }
  }
  if (tips.has(node)) return node;
  tips.add(node);
  const show = () => {
    if (!tipEl) { tipEl = h('div', { class: 'ml-tip', role: 'tooltip', hidden: '' }); document.body.append(tipEl); }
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
.ml-pal{display:flex;flex-direction:column;gap:.45rem;min-width:0;font-size:inherit}
.ml-pal :where(div,span,p,label,small,button,input,select,summary,td,th,caption,h3,h4,details,a,pre,li){font-size:inherit}
.ml-pal .ml-row{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center}
.ml-pal .ml-note{opacity:.8;margin:0;overflow-wrap:anywhere}
.ml-pal .ml-status{margin:0;min-height:1.2em}
.ml-pal .ml-warn{color:#b45309}
.ml-pal .ml-err{color:#dc2626}
.ml-btn{border:1px solid var(--ws-line,rgba(127,127,127,.5));background:var(--ws-field,rgba(127,127,127,.06));color:inherit;border-radius:.25rem;padding:.12rem .5rem;cursor:pointer;line-height:1.35}
.ml-btn:hover:not(:disabled){background:rgba(37,99,235,.14)}
.ml-btn:disabled{opacity:.5;cursor:default}
.ml-btn.is-primary{background:#1e48c8;border-color:#1e48c8;color:#fff;font-weight:600}
.ml-btn.is-primary:hover:not(:disabled){background:#1a3da8}
.ml-input,.ml-select{background:#fff;color:#111;border:1px solid rgba(127,127,127,.6);border-radius:.25rem;padding:.1rem .3rem;min-width:0;max-width:100%}
.ml-input.is-wide{flex:1 1 9rem}
.ml-fold{border:1px solid var(--ws-line,rgba(127,127,127,.35));border-radius:.3rem;padding:0 .4rem}
.ml-fold>summary{cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:.2rem 0;list-style:none;font-weight:600}
.ml-fold>summary::-webkit-details-marker{display:none}
.ml-fold>summary .bi{transition:transform .12s}
.ml-fold[open]>summary .bi{transform:rotate(90deg)}
.ml-fold>.ml-foldbody{padding:.2rem 0 .4rem;display:flex;flex-direction:column;gap:.35rem}
.ml-grid{display:grid;grid-template-columns:auto 1fr;gap:.25rem .5rem;align-items:center}
.ml-grid>label{margin:0}
.ml-tbl{border-collapse:collapse;width:100%}
.ml-tbl th,.ml-tbl td{padding:.1rem .25rem;text-align:right;white-space:nowrap}
.ml-tbl th:first-child,.ml-tbl td:first-child{text-align:left}
.ml-tbl tbody tr:nth-child(odd){background:rgba(127,127,127,.08)}
.ml-bar{height:.5rem;border:1px solid rgba(127,127,127,.5);border-radius:.25rem;overflow:hidden;flex:1 1 6rem}
.ml-bar>i{display:block;height:100%;width:0;background:#2563eb}
.ml-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.1rem;max-height:11rem;overflow:auto}
.ml-list .is-error .bi{color:#dc2626}.ml-list .is-warning .bi{color:#ca8a04}
.ml-scroll{max-height:10rem;overflow:auto;border:1px solid rgba(127,127,127,.3);border-radius:.25rem;padding:.2rem}
.ml-log{margin:0;max-height:12rem;overflow:auto;white-space:pre-wrap;word-break:break-word;border:1px solid rgba(127,127,127,.3);border-radius:.25rem;padding:.25rem;background:rgba(127,127,127,.06)}
.ml-chart{width:100%;height:auto;color:inherit;display:block}
.ml-info{border-left:3px solid rgba(37,99,235,.5);padding-left:.5rem}
.ml-tip{position:fixed;z-index:3000;max-width:260px;background:#222;color:#fff;border-radius:.3rem;padding:.25rem .5rem;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:12px}
`;
