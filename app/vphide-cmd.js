/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vphide-cmd.js — VPHIDE / VPSHOW (MW.306): hide picked objects in one sheet viewport, and show them again. The engine is vphide.js.
 *   VPHIDE (VPH)   from inside a viewport, or from the sheet (a selected viewport, the only one, or a click inside one: it is entered
 *                  first, as MSPACE does): pick objects; they are hidden in that viewport only (screen, plot and PDF, picking, snapping)
 *   VPSHOW (VPS)   inside a viewport: the hidden objects are drawn pale; pick one to bring it back, All for every one
 * installVpHide() adds the Properties row "Hidden objects" to a viewport.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { addSection } from './propdefs.js';
import { hideObjects, showObjects, hiddenIds, hiddenCount } from './vphide.js';

const def = commandRegistry.add, opt = commandRegistry.option;

/** The viewport to work in → { vp, map } (entering one from the sheet when needed), or null after saying why. */
async function workViewport(c) {
  const host = c.host, doc = c.doc;
  let ev = host.enteredViewportInfo?.();
  if (ev) return { vp: ev.vp, map: ev.lay.entities };
  const lay = doc.layout;
  if (!lay || !host.enterViewport) { c.print(t('vphide.sheet')); return null; }
  const vps = doc.all().filter((e) => e.type === 'viewport' && e.on !== false);
  if (!vps.length) { c.print(t('vphide.noviewport')); return null; }
  let vp = [...host.selection].map((id) => doc.get(id)).find((e) => e?.type === 'viewport' && e.on !== false) || (vps.length === 1 ? vps[0] : null);
  while (!vp) {
    const p = await c.point(t('vphide.pick'));
    vp = host.viewportAt?.(p) || null;
    if (vp && vp.on === false) vp = null;
    if (!vp) c.print(t('vphide.notinside'));
  }
  host.setSelection(new Set());
  host.enterViewport(vp);
  ev = host.enteredViewportInfo?.();
  return ev ? { vp: ev.vp, map: ev.lay.entities } : null;
}

def('VPHIDE', ['VPH'], async (c) => {
  const w = await workViewport(c);
  if (!w) return;
  const sel = await c.select(t('vphide.prompt'));
  const ids = [...(sel || [])].filter((id) => c.doc.get(id));
  if (!ids.length) return;
  if (ids.some((id) => !c.doc.editable(c.doc.get(id)))) { c.print(t('vphide.locked')); return; }
  const r = hideObjects(c.doc, w.vp, ids, { map: w.map, label: 'VPHIDE' });
  c.host.setSelection(new Set());   // what is hidden here cannot stay selected
  c.print(r && r.hidden ? t('vphide.done', { n: r.hidden, total: r.total }) : t('vphide.already'));
}, { noRepeat: true, helpKey: 'vphide.help' });

def('VPSHOW', ['VPS'], async (c) => {
  const w = await workViewport(c);
  if (!w) return;
  const cur = () => w.map.get(w.vp.id);
  if (!hiddenCount(cur())) { c.print(t('vpshow.none')); return; }
  let shown = 0;
  try {
    for (;;) {
      const left = hiddenIds(c.doc, cur());
      if (!left.length) break;
      c.preview(() => hiddenIds(c.doc, cur()).map((id) => ({ ...c.doc.get(id), ghost: true })));   // pale while you choose
      const p = await c.point(t('vpshow.prompt'), { none: true, options: [opt('A', t('vpshow.opt.all'))] });
      if (!p) break;
      if (p.option === 'A') { const r = showObjects(c.doc, cur(), null, { map: w.map, label: 'VPSHOW' }); shown += r ? r.shown : 0; break; }
      if (p.option) continue;
      const id = c.host.pickHiddenAt?.(p);
      if (id != null) { const r = showObjects(c.doc, cur(), [id], { map: w.map, label: 'VPSHOW' }); shown += r ? r.shown : 0; }
    }
  } finally { c.preview(null); }
  if (shown) c.print(t('vpshow.done', { n: shown, total: hiddenCount(cur()) }));
}, { noRepeat: true, helpKey: 'vpshow.help' });

let installed = false;
/** Properties › Hidden in this viewport (after the language file is loaded: cadcraft.js calls it once; tests too). */
export function installVpHide() {
  if (installed) return;
  installed = true;
  addSection({
    key: 'vphide', label: t('vphide.prop.sec'), types: ['viewport'],
    defs: () => [{ key: 'count', kind: 'ro', label: t('vphide.prop.count'), get: (e, c) => { const n = c && c.doc ? hiddenIds(c.doc, e).length : hiddenCount(e); return n ? t('vphide.prop.n', { n }) : t('vphide.prop.none'); } }],
  });
}
