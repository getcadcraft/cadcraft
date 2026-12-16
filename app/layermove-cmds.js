/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layermove-cmds.js: LAYMCH (MOVETOLAYER) and COPYTOLAYER (0.15 VX.2). commands.js installs them with installLayerMove(add, opt), the way it
 * installs layertools.js. DOM-free.
 *
 *   LAYMCH (MOVETOLAYER)  select objects (or use the selection), then name the layer, pick an object on it, or make a new one; one undo step
 *   COPYTOLAYER           the same, but copies are put on the layer, in place
 * Objects on a locked layer are left as they were and the command says how many; it says how many moved. The work is layermove.js moveToLayer.
 */
import { t } from './i18n.js';
import { moveToLayer, moveSaid, findLayer, layerNameProblem } from './layermove.js';
import { duplicateLayer } from './layernames.js';

/** The layer asked for: → { name, create } | null (Enter / nothing usable). */
async function askLayer(c, prompt) {
  for (;;) {
    const s = String(await c.string(prompt, { word: true, spaceEnds: false }) ?? '').trim();
    if (!s) return null;
    const u = s.toUpperCase();
    if (s === '?') { c.print([...c.doc.layers.keys()].join(', ')); continue; }
    if (u === 'O' || u === 'OBJECT') {
      const p = await c.entity(t('cmd.laymch.pick'), { none: true });
      const e = p && p.id !== undefined ? c.doc.get(p.id) : null;
      if (e) return { name: e.layer ?? '0', create: false };
      continue;
    }
    if (u === 'N' || u === 'NAME') {
      const n = String(await c.string(t('cmd.layer.name'), { word: true, spaceEnds: false }) ?? '').trim();
      if (!n) continue;
      const hit = findLayer(c.doc, n);
      if (hit) return { name: hit, create: false };
      c.print(t('cmd.layer.none', { layer: n }));
      continue;
    }
    if (u === 'NEW') {
      const n = String(await c.string(t('cmd.laymch.newname'), { word: true, spaceEnds: false }) ?? '').trim();
      if (!n) continue;
      if (layerNameProblem(n)) { c.print(t('layermove.badname', { name: n.slice(0, 60) })); continue; }
      return { name: findLayer(c.doc, n) || n, create: true };
    }
    const hit = findLayer(c.doc, s) || (() => { const m = [...c.doc.layers.keys()].filter((k) => k.toUpperCase().startsWith(u)); return m.length === 1 ? m[0] : null; })();
    if (hit) return { name: hit, create: false };
    c.print(t('cmd.layer.none', { layer: s.slice(0, 60) }));
  }
}

async function run(c, copy) {
  const pre = [...c.host.selection].filter((id) => c.doc.get(id));
  const picked = await c.select(t(copy ? 'cmd.copytolayer.select' : 'cmd.laymch.select'));
  const ids = [...picked].filter((id) => c.doc.get(id));
  const lost = pre.filter((id) => !picked.has(id) && !c.doc.editable(c.doc.get(id))).length;   // select() takes what is not editable out of a selection made beforehand
  if (!ids.length && !lost) { c.print(t('cmd.laymch.none')); return; }
  const to = await askLayer(c, t(copy ? 'cmd.copytolayer.target' : 'cmd.laymch.target'));
  if (!to) return;
  const r = moveToLayer(c.doc, ids, to.name, { create: to.create, copy });
  r.locked += lost;
  for (const s of moveSaid(r, copy)) c.print(s);
  if (copy && r.ids.length) c.host.setSelection?.(new Set(r.ids));
}

/** LAYDUP: name a layer (Enter = the current one); it is copied with its settings and objects as "<name> copy". */
async function dup(c) {
  const s = String(await c.string(t('cmd.laydup.which'), { word: true, spaceEnds: false }) ?? '').trim();
  const from = s ? findLayer(c.doc, s) : c.doc.current.layer;
  if (!from) { c.print(t('cmd.layer.none', { layer: s.slice(0, 60) })); return; }
  const r = duplicateLayer(c.doc, from, { objects: true });
  c.print(r.error || t('layer.dup.done', { name: r.name, from, n: r.copied }));
}

export function installLayerMove(def) {
  const keep = { keepSelection: true };
  def('LAYMCH', ['MOVETOLAYER'], (c) => run(c, false), { ...keep, help: () => t('cmd.laymch.help') });
  def('COPYTOLAYER', [], (c) => run(c, true), { ...keep, help: () => t('cmd.copytolayer.help') });
  def('LAYDUP', ['DUPLICATELAYER'], dup, { ...keep, help: () => t('cmd.laydup.help') });   // 0.15 VX.3
}
