/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mledit-cmd.js — MLEDIT: clean up where two multilines cross or meet. Choose the kind (closed, open or merged cross or tee, or a
 * corner), pick the first multiline and the second; it asks for the next pair until Enter. One undo step per pair. The geometry is
 * mline-edit.js. Also here: a copy of a marked multiline becomes a multiline of its own.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { Doc } from './doc.js';
import { APP, marksOf, withMarks, newMarkId, runOf, planMledit, KINDS } from './mline-edit.js';

const opt = (key, label, en) => ({ key, label, en });
const kindOptions = () => [
  opt('CC', t('mledit.kind.closedcross'), 'Closed cross'), opt('OC', t('mledit.kind.opencross'), 'Open cross'), opt('MC', t('mledit.kind.mergedcross'), 'Merged cross'),
  opt('CT', t('mledit.kind.closedtee'), 'Closed tee'), opt('OT', t('mledit.kind.opentee'), 'Open tee'), opt('MT', t('mledit.kind.mergedtee'), 'Merged tee'),
  opt('CO', t('mledit.kind.corner'), 'Corner'),
];
const kindName = (key) => kindOptions().find((o) => o.key === key).label;

/** Lines and polylines of the open space that can be seen. */
const pool = (c) => c.doc.all().filter((e) => (e.type === 'line' || e.type === 'poly') && c.doc.visible(e));

export function installMledit(def) {
  def('MLEDIT', [], async (c) => {
    let kind = c.engine.mledit || 'CC';
    const choose = async () => {
      const k = await c.keyword(t('mledit.choose'), { options: kindOptions(), default: kind, buttons: true });
      kind = c.engine.mledit = k?.option || (KINDS.includes(k) ? k : kind);
    };
    await choose();
    const show = (ids) => c.host.setSelection(new Set(ids));
    for (;;) {
      show([]);
      const a = await c.entity(t('mledit.first', { kind: kindName(kind) }), { none: true, options: [opt('K', t('mledit.opt.kind'), 'Kind')] });
      if (!a) break;
      if (a.option) { await choose(); continue; }
      const e1 = c.doc.get(a.id);
      if (e1.type !== 'line' && e1.type !== 'poly') { c.print(t('mledit.err.type')); continue; }
      show(runOf(e1, pool(c)));
      const b = await c.entity(t('mledit.second', { kind: kindName(kind) }), { none: true });
      if (!b) break;
      const e2 = c.doc.get(b.id);
      const all = pool(c);
      const r = planMledit(kind, { e: c.doc.get(a.id), point: a.point }, { e: e2, point: b.point }, all);
      if (r.error) { c.print(t('mledit.err.' + r.error)); continue; }
      const changed = [...r.update.map((u) => u[0]), ...r.remove];
      if (changed.some((id) => !c.doc.editable(c.doc.get(id)))) { c.print(t('cmd.corner.err.locked')); continue; }
      show([]);
      c.doc.change('MLEDIT', () => {
        for (const [id, e] of r.update) c.doc.update(id, e);
        for (const id of r.remove) c.doc.remove(id);
        for (const e of r.add) c.doc.add(e);
      });
    }
    show([]);
  }, { help: () => t('mledit.help') });
}

/**
 * A change that only adds marked objects beside ones that stay (COPY, MIRROR, ARRAY, paste) made copies: they get a mark of their
 * own. A change that also removes or alters an object of that mark (BREAK, TRIM, MLEDIT) keeps it on every piece.
 */
export function mlineCopyHook(doc, ops) {
  const added = new Map(), altered = new Set();   // Map (space) → mark id → [entity]
  for (const op of ops) {
    if (!op.map) continue;
    if (op.before) { if (op.before.xd?.[APP]) for (const m of marksOf(op.before)) altered.add(m.id); continue; }
    if (!op.after?.xd?.[APP] || op.map.get(op.id) !== op.after || doc.pending?.restored?.has(op.id)) continue;
    let by = added.get(op.map);
    if (!by) added.set(op.map, (by = new Map()));
    for (const m of marksOf(op.after)) { if (!by.has(m.id)) by.set(m.id, []); by.get(m.id).push(op.after); }
  }
  if (!added.size) return;
  for (const [map, by] of added) {
    if (map !== doc.model && !doc.layouts.some((l) => l.entities === map)) continue;
    const have = new Map();
    for (const e of map.values()) if (e.xd?.[APP]) for (const m of marksOf(e)) if (by.has(m.id)) have.set(m.id, (have.get(m.id) || 0) + 1);
    for (const [id, ents] of by) {
      const before = (have.get(id) || 0) - ents.length;
      if (altered.has(id) || before < 1) continue;
      const size = ents.length % before === 0 ? before : ents.length;
      for (let k = 0; k < ents.length; k += size) {
        const fresh = newMarkId();
        for (const e of ents.slice(k, k + size)) { const cur = map.get(e.id); if (cur) doc.update(e.id, withMarks(cur, marksOf(cur).map((m) => (m.id === id ? { ...m, id: fresh } : m))), map); }
      }
    }
  }
}

installMledit(commandRegistry.add);
Doc.editHooks.add(mlineCopyHook);
