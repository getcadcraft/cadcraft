/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solid-cmd.js — IMPRINT, XEDGES and SOLIDEDIT (MW.1361). No DOM; commands3d.js installs them; the geometry is in
 * solid-imprint.js.
 *
 *   IMPRINT     a solid, then objects to draw onto its faces (or another solid: the curves where the two meet); each split
 *               is one undo step, erasing the source included
 *   XEDGES      the edges of solids, or of picked faces and edges, as lines, arcs, circles, ellipses and splines on the
 *               current layer
 *   SOLIDEDIT   Face: Extrude, Move, Offset, Delete, Color · Edge: Copy · Body: Imprint — each word runs the command or
 *               the code that already does it
 */
import { curvePaths, imprintPaths, imprintSolid, solidEdges, edgeEntities } from './solid-imprint.js';
import { paintFaces } from './m3d/model.js';
import { mmul, ident } from './m3d/vec.js';
import { aciHex } from './doc.js';
import { t } from './i18n.js';

export function installSolid(def, opt, lookup, { need3d, drive, select3d }) {
  const word = (v) => (v && typeof v === 'object' ? v.option : null);

  /** A click (or a typed answer) while a solid command asks: {solid}, {id}, {picked}, or the typed text. */
  const ask = (c, prompt, want) => c.string(prompt, { raw: true, ws: 'solid3d', want });

  async function theSolid(c, ws) {
    const sel = ws.th.sel;
    if (!ws.th.path.length && sel.length === 1 && sel[0].t === 'i') return sel[0].id;
    if (ws.th.path.length === 1) return ws.th.path[0];
    ws.tools.set('select');
    for (;;) {
      const v = await ask(c, t('imprint.select_solid'), 'solid');
      if (v?.solid !== undefined) return v.solid;
      const s = String(v ?? '').trim().toUpperCase();
      if (!s) return null;
      const ids = [...c.doc.model3d.root.insts.keys()];
      if (s === 'L' && ids.length) return ids[ids.length - 1];
      c.print(t('imprint.click_solid'));
    }
  }

  async function imprint(c) {
    const ws = await need3d(c);
    if (!ws) return;
    const m3 = c.doc.model3d;
    const iid = await theSolid(c, ws);
    if (iid === null) return;
    ws.th.path = []; ws.th.sel = [{ t: 'i', id: iid }]; ws.changed();
    let erase = false;
    for (;;) {
      const v = await ask(c, t('imprint.select_object'), 'object');
      let id = v?.id, other = v?.solid;
      if (id === undefined && other === undefined) {
        const s = String(v ?? '').trim().toUpperCase();
        if (!s) return;
        const all = [...c.doc.model.keys()], solids = [...m3.root.insts.keys()].filter((x) => x !== iid);
        if (s === 'L' && all.length) id = all[all.length - 1];
        else if (s === 'S' && solids.length) other = solids[solids.length - 1];
        else { c.print(t('imprint.click_object')); continue; }
      }
      if (other === iid) { c.print(t('imprint.same_solid')); continue; }
      const e = id !== undefined ? c.doc.get(id) : null;
      const paths = e ? curvePaths(e, m3.k) : null;
      if (id !== undefined && !paths) { c.print(t('imprint.not_a_curve')); continue; }
      c.host.setSelection(new Set(e ? [id] : []));
      const a = await c.keyword(t('imprint.erase_source'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: erase ? 'Y' : 'N' });
      if (a === null) return;
      erase = (word(a) || a) === 'Y';
      let res;
      c.doc.change('IMPRINT', () => {
        res = e ? imprintPaths(m3, iid, paths) : imprintSolid(m3, iid, other);
        if (!res.error && erase) {
          if (e) c.doc.remove(id);
          else m3.change('IMPRINT', (m) => { m.root.insts.delete(other); m.purge(); });
        }
      });
      c.host.setSelection(new Set());
      ws.th.sel = [{ t: 'i', id: iid }]; ws.changed();
      if (res.error) c.print(t('imprint.no.' + res.error));
      else c.print(t('imprint.done', { n: res.faces }));
    }
  }
  def('IMPRINT', [], imprint, { help: () => t('imprint.help') });

  /** The definition a 3D selection points into: the solid itself, or a group inside it, with its placement. */
  function contextOf(m3, path) {
    let d = m3.root, m = ident(), inst = null;
    for (const id of path) { inst = d.insts.get(id); if (!inst) return null; m = mmul(m, inst.m); d = m3.def(inst.def); }
    return { def: inst.def, m };
  }

  /** The current selection's edges as objects on the current layer; returns how many. */
  function extractEdges(c, ws) {
    const m3 = c.doc.model3d, shapes = [];
    const sel = ws.th.sel;
    const faces = new Set(sel.filter((s) => s.t === 'f').map((s) => s.id)), edges = new Set(sel.filter((s) => s.t === 'e').map((s) => s.id));
    if (ws.th.path.length) {
      const at = contextOf(m3, ws.th.path);
      if (at && (faces.size || edges.size)) shapes.push(...solidEdges(m3, at, { faces, edges }));
      for (const s of sel) if (s.t === 'i') shapes.push(...solidEdges(m3, { def: m3.def(at.def).insts.get(s.id)?.def, m: mmul(at.m, m3.def(at.def).insts.get(s.id)?.m || ident()) }));
    } else {
      for (const s of sel) if (s.t === 'i') shapes.push(...solidEdges(m3, s.id));
      if (faces.size || edges.size) shapes.push(...solidEdges(m3, { def: m3.root.id, m: ident() }, { faces, edges }));
    }
    const made = edgeEntities(shapes, m3.k);
    if (made.length) c.doc.change('XEDGES', () => { for (const e of made) c.doc.add({ ...e, layer: c.doc.current.layer, color: c.doc.current.color, ...c.doc.currentStyle() }); });
    return made;
  }
  function report(c, made) {
    if (!made.length) { c.print(t('xedges.none')); return; }
    const count = {};
    for (const e of made) count[e.type] = (count[e.type] || 0) + 1;
    const parts = Object.entries(count).map(([type, n]) => t('xedges.count.' + type, { n }));
    c.print(t('xedges.done', { n: made.length, list: parts.join(', '), layer: c.doc.current.layer }));
  }
  async function xedges(c) {
    const ws = await need3d(c);
    if (!ws) return;
    if (!(await select3d(c, ws, t('xedges.what')))) return;
    report(c, extractEdges(c, ws));
  }
  def('XEDGES', [], xedges, { help: () => t('xedges.help') });

  // ---- SOLIDEDIT ----
  /** Faces or edges of one solid into the 3D selection: click them, Ctrl adds, Enter ends. */
  async function pickParts(c, ws, want) {
    const kind = want === 'face' ? 'f' : 'e';
    const have = () => ws.th.sel.filter((s) => s.t === kind);
    if (have().length) return true;
    ws.th.path = []; ws.th.sel = []; ws.changed();
    ws.tools.set('select');
    for (;;) {
      const v = await ask(c, t(want === 'face' ? 'solidedit.pick_faces' : 'solidedit.pick_edges', { n: have().length }), want);
      if (v?.picked) continue;
      if (!String(v ?? '').trim()) break;
      if (String(v).trim().toUpperCase() === 'ALL' && ws.th.path.length) { ws.selectAll(); ws.th.setSel(have()); continue; }
      c.print(t('solidedit.click_' + want));
    }
    if (!have().length) { c.print(t('cmd3d.nothing_selected')); return false; }
    return true;
  }
  const leave = (ws) => { ws.th.path = []; ws.th.sel = []; ws.changed(); };

  async function colorFaces(c, ws) {
    if (!(await pickParts(c, ws, 'face'))) return;
    let hex = null;
    for (;;) {
      const v = String((await c.string(t('solidedit.color'), { raw: true })) ?? '').trim().toLowerCase();
      if (!v) return;
      const n = Number(v);
      if (/^#[0-9a-f]{6}$/.test(v)) hex = v;
      else if (Number.isInteger(n) && n >= 1 && n <= 255) hex = aciHex(n).toLowerCase();
      if (hex) break;
      c.print(t('solidedit.color.bad'));
    }
    const m3 = c.doc.model3d, at = contextOf(m3, ws.th.path);
    const ids = ws.th.sel.filter((s) => s.t === 'f').map((s) => s.id);
    m3.change('Color', (m) => paintFaces(m.def(at.def), ids, hex));
    c.print(t('solidedit.colored', { n: ids.length }));
    leave(ws);
  }

  /** The faces picked, then a command that works on the 3D selection (MOVE, ERASE: their own code). */
  async function onFaces(c, ws, name) {
    if (!(await pickParts(c, ws, 'face'))) return;
    await lookup(name).fn(c, c.engine);
    leave(ws);
  }

  const MENUS = {
    F: ['solidedit.face', [['E', 'solidedit.extrude'], ['M', 'solidedit.move'], ['O', 'solidedit.offset'], ['D', 'solidedit.delete'], ['C', 'solidedit.colorw'], ['X', 'solidedit.exit']]],
    E: ['solidedit.edge', [['C', 'solidedit.copy'], ['X', 'solidedit.exit']]],
    B: ['solidedit.body', [['I', 'solidedit.imprint'], ['X', 'solidedit.exit']]],
  };
  const RUN = {
    FE: (c) => lookup('PRESSPULL').fn(c, c.engine),
    FM: (c, ws) => onFaces(c, ws, 'MOVE'),
    FD: (c, ws) => onFaces(c, ws, 'ERASE'),
    FO: async (c, ws) => { leave(ws); if (await drive(c, ws, 'offset', t('solidedit.offset_prompt'))) c.print(t('solidedit.offset_done')); leave(ws); },
    FC: colorFaces,
    EC: async (c, ws) => { if (await pickParts(c, ws, 'edge')) { report(c, extractEdges(c, ws)); leave(ws); } },
    BI: (c) => imprint(c),
  };
  async function choose(c, prompt, items) {
    const v = await c.keyword(t(prompt), { options: items.map(([k, label]) => opt(k, t(label))), default: 'X' });
    return v === null ? null : word(v) || v;
  }
  def('SOLIDEDIT', [], async (c) => {
    const ws = await need3d(c);
    if (!ws) return;
    for (;;) {
      const top = await choose(c, 'solidedit.prompt', [['F', 'solidedit.facew'], ['E', 'solidedit.edgew'], ['B', 'solidedit.bodyw'], ['X', 'solidedit.exit']]);
      if (!top || !MENUS[top]) return;
      for (;;) {
        const [prompt, items] = MENUS[top];
        const k = await choose(c, prompt, items);
        if (k === null) return;
        if (!RUN[top + k]) break;
        await RUN[top + k](c, ws);
      }
    }
  }, { help: () => t('solidedit.help') });
}
