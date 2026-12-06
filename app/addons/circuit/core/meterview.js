/* SPDX-License-Identifier: Apache-2.0 */
/**
 * meterview.js — meter readings on the main drawing (0.13 CL.10). After an operating point the voltage a METER part reads is shown beside the part,
 * in a small label laid over CadCraft's canvas and kept in step with its view (pan, zoom, turn). Like the Live overlay it is NOT part of the drawing:
 * nothing is added to the drawing or the undo stack, it does not take the pointer, and it is gone when the drawing is edited (the reading is stale then) or
 * the add-on is turned off.
 *   mountMeters({ view }) → { show([{ x, y, text }]), clear(), count(), destroy() }   x, y = the part's place on the drawing
 */
const CSS = `.cr-mv{position:absolute;pointer-events:none;overflow:hidden;z-index:6;font:12px/1.2 system-ui,sans-serif}
.cr-mv-tag{position:absolute;transform:translate(14px,-30px);white-space:nowrap;background:var(--ws-panel-bg,Canvas);color:CanvasText;border:1px solid rgba(127,127,127,.55);border-radius:4px;padding:2px 6px;font-variant-numeric:tabular-nums;font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.2)}`;

export function mountMeters({ view }) {
  const over = view.over, host = over.parentElement;
  if (!document.getElementById('cr-mv-css')) { const st = document.createElement('style'); st.id = 'cr-mv-css'; st.textContent = CSS; document.head.append(st); }
  const root = document.createElement('div'); root.className = 'cr-mv'; root.setAttribute('data-cr-meter-view', '1'); root.hidden = true;
  host.append(root);
  let items = [], els = [], raf = 0, key = '';
  const place = () => { root.style.left = over.offsetLeft + 'px'; root.style.top = over.offsetTop + 'px'; root.style.width = over.offsetWidth + 'px'; root.style.height = over.offsetHeight + 'px'; };
  const layout = () => {
    place();
    items.forEach((it, i) => { const s = view.toScreen(it.x, it.y); els[i].style.left = (s.x + (view.x0 || 0)) + 'px'; els[i].style.top = (s.y + (view.y0 || 0)) + 'px'; });
  };
  const loop = () => {
    raf = 0; if (!items.length) return;
    const k = [view.cx, view.cy, view.zoom, view.tw, view.w, view.h, view.x0, view.y0, view.dpr, over.offsetLeft, over.offsetTop, over.offsetWidth, over.offsetHeight].join(',');
    if (k !== key) { key = k; layout(); }
    raf = requestAnimationFrame(loop);
  };
  return {
    show(list) {
      items = list.slice(); root.textContent = ''; els = items.map((it) => { const e = document.createElement('div'); e.className = 'cr-mv-tag'; e.setAttribute('data-cr-meter-reading', it.tag || ''); e.textContent = it.text; root.append(e); return e; });
      root.hidden = !items.length; key = ''; layout(); if (items.length && !raf) raf = requestAnimationFrame(loop);
    },
    clear() { items = []; els = []; root.textContent = ''; root.hidden = true; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    count: () => items.length,
    destroy() { this.clear(); root.remove(); },
  };
}
