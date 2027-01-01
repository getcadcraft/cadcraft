/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layer-object-cmd.js — more layer commands by pick, beside those of layertools.js. Registered through commands.js's registry when
 * imported (cadcraft.js; Node tests).
 *
 *   LAYCUR      move the selected objects to the current layer
 *   LAYLCK      lock the layer of the object you pick · LAYULK  unlock it (this pick takes objects on locked layers)
 *   SETBYLAYER  color, linetype, lineweight, transparency and named plot style of the selected objects by their layer again
 *   LAYERP      take back the last change to the layers' settings, and nothing you drew since; again: the change before that
 *
 * Each is one undo step. LAYERP looks through the undo list, so what Undo took back does not count, and a layer that was renamed since is
 * found under its new name. Layers that were added, renamed, merged or deleted stay as they are. DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { changeLayers } from './layertools.js';
import { changeable } from './propcmds.js';
import { objectStyle, setObjectStyle } from './stb.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const yesNo = async (c, prompt) => ((await c.keyword(prompt, { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: 'Y' }))?.option ?? 'Y') !== 'N';

def('LAYCUR', [], async (c) => {
  const ids = await changeable(c, t('layobj.cur.select')), layer = c.doc.current.layer;
  if (!ids.length) return;
  const move = ids.filter((id) => c.doc.get(id).layer !== layer);
  if (move.length) c.doc.change('LAYCUR', () => { for (const id of move) c.doc.update(id, { ...c.doc.get(id), layer }); });
  c.print(t('layobj.cur.done', { n: move.length, layer }));
}, { help: () => t('layobj.cur.help') });

/** LAYLCK / LAYULK: the layer of one object, picked or selected before. */
const lock = (name, locked, key) => async (c) => {
  const pre = [...(c.host.selection || [])].filter((id) => c.doc.get(id));
  const id = pre.length === 1 ? pre[0] : (await c.entity(t(`layobj.${key}.pick`), { none: true, locked: !locked }))?.id;
  const layer = id ? c.doc.get(id)?.layer : undefined;
  if (layer === undefined) return;
  const { changed } = changeLayers(c.doc, name, (s) => { const l = s.list.find((x) => x.name === layer); if (l) l.locked = locked; });
  c.print(t(`layobj.${key}.${changed ? 'done' : 'already'}`, { layer }));
};
def('LAYLCK', [], lock('LAYLCK', true, 'lock'), { help: () => t('layobj.lock.help') });
def('LAYULK', [], lock('LAYULK', false, 'unlock'), { help: () => t('layobj.unlock.help') });

/** `e` with its own color, linetype, lineweight, transparency and plot style taken off; ByBlock ones only with `blockToo`. The same object when it had none. */
export function byLayer(e, blockToo) {
  const own = { color: 0, lt: 'byblock', lw: -2, tr: 'byblock' };
  let o = e;
  for (const [k, block] of Object.entries(own)) {
    const v = e[k];
    if (v === undefined || v === null || v === 256) continue;
    if (!blockToo && (typeof v === 'string' ? v.toLowerCase() : v) === block) continue;
    if (o === e) o = { ...e };
    if (k === 'color') { o.color = null; delete o.bookColor; } else delete o[k];
  }
  const style = objectStyle(e);
  return style && (blockToo || !/^byblock$/i.test(style)) ? setObjectStyle(o, '') : o;
}

def('SETBYLAYER', [], async (c) => {
  const ids = await changeable(c, t('layobj.by.select'));
  if (!ids.length) return;
  const blockToo = await yesNo(c, t('layobj.by.byblock'));
  const names = new Set(), within = (list) => {
    for (const e of list) {
      const b = e?.type === 'insert' ? c.doc.blocks.get(e.name) : null;
      if (b && !b.xref && !names.has(b.name)) { names.add(b.name); within(b.entities); }
    }
  };
  within(ids.map((id) => c.doc.get(id)));
  const blocks = names.size ? await yesNo(c, t('layobj.by.blocks')) : false;
  const free = (e) => !c.doc.layers.get(e.layer)?.locked;
  let n = 0, m = 0;
  c.doc.change('SETBYLAYER', () => {
    for (const id of ids) { const e = c.doc.get(id), o = byLayer(e, blockToo); if (o !== e) { c.doc.update(id, o); n++; } }
    if (!blocks) return;
    for (const name of names) {
      const b = c.doc.blocks.get(name), fix = (e) => (free(e) ? byLayer(e, blockToo) : e);
      const entities = b.entities.map(fix), attdefs = b.attdefs?.map(fix);
      if (entities.every((e, i) => e === b.entities[i]) && (!attdefs || attdefs.every((e, i) => e === b.attdefs[i]))) continue;
      c.doc.defineBlock({ ...b, entities, ...(attdefs ? { attdefs } : {}) });
      m++;
    }
  });
  c.print(t('layobj.by.done', { n }) + (m ? ' ' + t('layobj.by.inblocks', { n: m }) : ''));
}, { help: () => t('layobj.by.help') });

/** What each LAYERP took back: its own entry in the undo list → the entries it reversed. Undoing the LAYERP takes that away with it. */
const reversed = new WeakMap();

/** The last change to layer settings in the undo list that no LAYERP took back yet: { ops, layers: name now → settings before, current } or null. */
export function lastLayerChange(doc) {
  const skip = new Set(), names = new Map(), now = (n) => names.get(n) ?? n;
  for (let i = doc.undoStack.length - 1; i >= 0; i--) {
    const ops = [], layers = new Map();
    let current = null;
    for (const op of [...doc.undoStack[i].ops].reverse()) {
      if (!op.layerState) continue;
      const a = op.before.list, b = op.after.list, was = new Set(a.map((l) => l.name)), is = new Map(b.map((l) => [l.name, l]));
      const to = new Map();   // a layer's name before this entry → after it
      a.forEach((l, k) => { if (is.has(l.name)) to.set(l.name, l.name); else if (a.length === b.length && !was.has(b[k].name)) to.set(l.name, b[k].name); });
      if (reversed.has(op)) for (const o of reversed.get(op)) skip.add(o);
      else if (!skip.has(op)) {
        ops.push(op);
        for (const l of a) {
          const after = is.get(to.get(l.name)), name = now(to.get(l.name));
          if (!after || !doc.layers.has(name)) continue;
          for (const k of new Set([...Object.keys(l), ...Object.keys(after)])) {
            if (k === 'name' || JSON.stringify(l[k]) === JSON.stringify(after[k])) continue;
            if (!layers.has(name)) layers.set(name, {});
            layers.get(name)[k] = l[k];
          }
        }
        const back = to.get(op.before.current);
        if (back !== undefined && back !== op.after.current && doc.layers.has(now(back))) current = now(back);
      }
      const moved = [...to].filter(([x, y]) => x !== y).map(([x, y]) => [x, now(y)]);
      for (const [x, y] of moved) names.set(x, y);
    }
    const differs = [...layers].some(([name, s]) => Object.keys(s).some((k) => JSON.stringify(doc.layers.get(name)[k]) !== JSON.stringify(s[k])));
    if (differs || (current !== null && current !== doc.current.layer)) return { ops, layers, current };
  }
  return null;
}

def('LAYERP', [], async (c) => {
  const last = lastLayerChange(c.doc);
  if (!last) { c.print(t('layobj.prev.none')); return; }
  changeLayers(c.doc, 'LAYERP', (s) => {
    for (const [name, was] of last.layers) {
      const l = s.list.find((x) => x.name === name);
      for (const [k, v] of Object.entries(was)) if (v === undefined) delete l[k]; else l[k] = v;
    }
    if (last.current !== null) s.current = last.current;
    const cur = s.list.find((x) => x.name === s.current);
    if (cur) cur.frozen = false;   // the current layer is never frozen
  });
  const op = c.doc.undoStack[c.doc.undoStack.length - 1]?.ops.findLast((o) => o.layerState);
  if (op) reversed.set(op, last.ops);
  if (c.doc.layIso?.off.every((n) => c.doc.layers.get(n)?.on !== false)) c.doc.layIso = null;   // that was the LAYISO: LAYUNISO has nothing left to do
  c.print(t('layobj.prev.done'));
}, { noRepeat: true, keepSelection: true, help: () => t('layobj.prev.help') });
