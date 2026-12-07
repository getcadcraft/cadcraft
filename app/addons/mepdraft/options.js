/* SPDX-License-Identifier: Apache-2.0 */
/**
 * options.js — the draw-time options window of the MEP drafting add-on (0.9.3, suggestion 2460).
 * A small palette (api.ui.palette: a real palette of the layout, docked or floating, its place kept, where the layout has them;
 * a panel section elsewhere) that shows while the pipe or duct tool is active: kind, size, service, elbow / lines and the run's
 * height. A change writes the same settings the typed options (S Z K E L) write and tells the tool, which uses it for the next
 * segment exactly as it would a typed option; the typed options keep working.
 */
import * as M from './lib/mep2d/index.js';

const KIND_ICON = { rect: 'bi-square', round: 'bi-circle', flex: 'bi-activity' };

/** → { open(what, unit, onChange), close(), refresh(), dispose() }. `ctx`: { t, settings, save, services (() => [service]), svcName }. */
export function optionsPanel(api, ctx) {
  const { t, settings, save } = ctx;
  let pal = null, host = null, what = null, unit = 'mm', onChange = null, busy = false, took = '';   // took: what the last typed size was read as (FX.816)
  const render = (el) => {
    const d = el.ownerDocument;
    const mk = (tag, cls, text, css) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; if (css) n.style.cssText = css; return n; };
    if (!what) { el.replaceChildren(mk('p', 'mep-opt-idle', t('opts.idle'), 'margin:0;font-size:0.8125rem')); return; }
    const duct = what === 'duct', kind = M.DUCT_KINDS.includes(settings.ductKind) ? settings.ductKind : 'rect';
    const changed = () => { save(); try { onChange?.(); } catch { /* the tool has ended */ } render(el); };
    const label = (text, node) => { const l = mk('label', 'mep-opt-row', '', 'display:flex;align-items:center;gap:0.5rem;margin:0.25rem 0;font-size:0.8125rem'); l.append(mk('span', '', text, 'min-width:4.5rem'), node); return l; };
    const group = (text, buttons) => { const g = mk('div', 'mep-opt-group', '', 'margin:0.25rem 0'); g.append(mk('div', '', text, 'font-size:0.75rem;margin-bottom:0.125rem')); const row = mk('div', '', '', 'display:flex;gap:0.25rem;flex-wrap:wrap'); row.append(...buttons); g.append(row); return g; };
    const btn = (attr, val, text, active, icon, fn) => {
      const b = mk('button', 'btn-line btn-sm-cc' + (active ? ' is-active' : ''), '', 'font-size:0.8125rem;padding:0.125rem 0.5rem;line-height:1.4;display:inline-flex;align-items:center;gap:0.25rem' + (active ? ';font-weight:600;outline:2px solid currentColor;outline-offset:-2px' : ''));
      b.type = 'button'; b.setAttribute(attr, val); b.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (icon) { const i = mk('i', 'bi ' + icon); i.setAttribute('aria-hidden', 'true'); b.append(i); }
      b.append(d.createTextNode(text));
      b.addEventListener('click', () => { fn(); changed(); });
      return b;
    };
    const parts = [];
    // ---- kind (ducts only; pipes are drawn single or double line)
    if (duct) parts.push(group(t('opts.kind'), M.DUCT_KINDS.map((k) => btn('data-mep-kind', k, t('duct.kind.' + k), k === kind, KIND_ICON[k], () => { settings.ductKind = k; }))));
    else parts.push(group(t('opts.lines'), ['single', 'double'].map((k) => btn('data-mep-lines', k, t('lines.' + k), settings.lines === k, k === 'single' ? 'bi-dash-lg' : 'bi-layout-split', () => { settings.lines = k; }))));
    // ---- size: a field with the unit, typed or picked from the list
    const field = mk('input', 'input-cc', '', 'width:7rem'); field.type = 'text'; field.setAttribute('data-mep-size', what); field.setAttribute('list', 'mep-sizes-' + what + kind);
    const list = d.createElement('datalist'); list.id = 'mep-sizes-' + what + kind;
    let cur, entries;
    if (!duct) { cur = settings.pipeSize[unit]; entries = unit === 'mm' ? M.DN_LIST.map((n) => 'DN' + n) : Object.keys(M.STEEL_OD); }
    else if (kind === 'rect') { cur = settings.ductSize[unit]; entries = M.RECT_DUCT_SIZES; }
    else { cur = settings.roundSize[unit]; entries = M.ROUND_DUCT_SIZES.map(String); }
    field.value = String(cur);
    for (const v of entries) { const o = d.createElement('option'); o.value = v; list.append(o); }
    const err = mk('span', 'mep-opt-err', '', 'color:#b3261e;font-size:0.75rem');
    field.addEventListener('change', () => {
      const v = field.value.trim();
      if (!duct) { if (!M.parsePipeSize(v, unit === 'mm')) { field.setAttribute('aria-invalid', 'true'); err.textContent = t('err.pipe.size'); return; } settings.pipeSize[unit] = v; }
      else {
        const r = ctx.ductInput(v, kind, unit);
        if (r.error) { field.setAttribute('aria-invalid', 'true'); err.textContent = t(r.error === 'sized' ? 'err.duct.sized' : 'err.duct.size'); return; }
        if (kind === 'rect') settings.ductSize[unit] = r.size; else settings.roundSize[unit] = r.size;
        took = ctx.tookText(r, unit);
      }
      changed();
    });
    const sizeText = !duct ? t('opts.size.pipe') : kind === 'rect' ? t('opts.size.rect') : t('opts.size.round');
    parts.push(label(sizeText + ' (' + unit + ')', field), list, err);
    if (duct && took) { const n = mk('p', 'mep-opt-took', took, 'margin:0.125rem 0;font-size:0.75rem'); n.setAttribute('role', 'status'); parts.push(n); }
    // ---- service
    const sel = mk('select', 'select-cc', '', 'direction:ltr;max-width:12rem'); sel.setAttribute('data-mep-service', what);
    const use = duct ? 'duct' : 'pipe', curSvc = duct ? settings.ductSvc : settings.svc;
    for (const s of ctx.services().filter((x) => x.use === use)) { const o = d.createElement('option'); o.value = s.tag; o.textContent = s.tag + '  ' + ctx.svcName(s); sel.append(o); }
    sel.value = curSvc;
    sel.addEventListener('change', () => { if (duct) settings.ductSvc = sel.value; else settings.svc = sel.value; changed(); });
    parts.push(label(t('opts.service'), sel));
    // ---- elbow (ducts)
    if (duct && kind !== 'flex') parts.push(group(t('opts.elbow'), ['radius', 'mitre'].map((k) => btn('data-mep-elbow', k, t('duct.elbow.' + k), settings.elbow === k, k === 'radius' ? 'bi-arrow-90deg-right' : 'bi-caret-right-fill', () => { settings.elbow = k; }))));
    // ---- height of the run (mm), kept in the record for the 3D reader
    const z = mk('input', 'input-cc', '', 'width:5rem'); z.type = 'number'; z.min = '0'; z.step = '10'; z.setAttribute('data-mep-z', what); z.value = String(duct ? settings.ductZ : settings.pipeZ);
    z.addEventListener('change', () => { const v = Number(z.value); if (!(v >= 0 && v < 100000)) return; if (duct) settings.ductZ = v; else settings.pipeZ = v; changed(); });
    parts.push(label(t('opts.z') + ' (mm)', z));
    parts.push(mk('p', 'mep-opt-note', t('opts.note'), 'margin:0.375rem 0 0;font-size:0.75rem;opacity:0.8'));
    el.replaceChildren(...parts);
  };
  try {
    if (typeof api.ui.palette === 'function') { pal = api.ui.palette({ id: 'mepopts', title: t('opts.title'), icon: 'bi-sliders', side: 'right', render }); host = pal.el; pal.hide(); }
    else { host = api.ui.panelSection({ id: 'mepopts', title: t('opts.title'), render }); }
  } catch { host = null; }
  const again = () => { if (host && !busy) { busy = true; try { render(host); } finally { busy = false; } } };
  return {
    open(w, u, cb) {
      what = w; unit = u; onChange = cb; took = ''; again();
      try { pal?.show(); } catch { /* a layout without it */ }
      // a panel section the shell's own fold keeps shut (data-af="closed" on its header) is opened for the tool; the person can fold it away again
      try { const h = host?.closest?.('.shell-addon-section')?.querySelector('h2[data-af="closed"]'); if (h) h.click(); } catch { /* */ }
    },
    close() { what = null; onChange = null; again(); try { pal?.hide(); } catch { /* */ } },
    refresh: again,
    dispose() { try { pal?.remove(); } catch { /* */ } },
  };
}
