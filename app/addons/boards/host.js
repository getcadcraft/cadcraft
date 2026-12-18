/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Board design add-on's adapter for CadCraft (copied from tools/boards/src/boards/hosts/cadcraft.js by tools/boards/sync.mjs). 0.12 EC.1.
 *
 * The board is drawn as real CAD entities on PCB- layers (closed polylines, circles, lines, text), so it saves, plots and goes out as DXF / DWG like
 * anything drawn by hand. One drawing is one undo step. Editing goes both ways: every part has ONE reference text at its origin (layer PCB-REF); move
 * or turn a part's shapes together with that text, or redraw the closed outline on PCB-OUTLINE, then "Read the drawing back". Millimetres are
 * converted to the drawing's own units. The panel of boards is drawn beside the board on PCBP- layers, which are never read back.
 *
 * The netlist can come from the Circuit simulation add-on's sheet kept in this browser: its own modules (offered as the service 'circuit.modules', api.services) rebuild the sheet and
 * its nets, and each part becomes a board part by type (lib/circuitnet.js toNetlist, table lib/partmap.js). Sources become two-pin headers; meters and scopes are left out.
 * The panel's "Build the board" takes this source, builds, checks and then runs the `draw` action below.
 */
import { toNetlist } from './lib/circuitnet.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
const isBoard = (e) => typeof e.layer === 'string' && e.layer.startsWith('PCB-'), isPanel = (e) => typeof e.layer === 'string' && e.layer.startsWith('PCBP-'), isMine = (e) => isBoard(e) || isPanel(e);

/** Neutral entities (lib/boarddraw.js) as CadCraft entities, scaled by k and moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0] } = {}) {
  const P = (p) => ({ x: at[0] + p[0] * k, y: at[1] + p[1] * k });
  return ents.map((e) => {
    if (e.type === 'line') { const a = P(e.a), b = P(e.b); return { type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, pts: e.path ? e.path.map((v) => ({ ...P(v), b: v[2] || 0 })) : e.pts.map(P), closed: !!e.closed };
    if (e.type === 'circle') { const c = P(e.c); return { type: 'circle', layer: e.layer, cx: c.x, cy: c.y, r: e.r * k }; }
    const p = P(e.at); return { type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: ((e.rot || 0) * Math.PI) / 180, s: e.s, ha: 'center', va: 'middle' };
  });
}
/** What the drawing now says: reference texts and the outline, back in millimetres. */
export function fromCad(all, { k = 1, at = [0, 0] } = {}) {
  const refs = [], U = (x, y) => [(x - at[0]) / k, (y - at[1]) / k]; let outline = null, outlinePath = null;
  for (const e of all) {
    if (e.layer === 'PCB-REF' && e.type === 'text') refs.push({ s: String(e.s), at: U(e.x, e.y), rot: Math.round((((e.rot || 0) * 180) / Math.PI) * 1e6) / 1e6 });
    else if (e.layer === 'PCB-OUTLINE' && !outline && !outlinePath) {
      // a closed polyline (arc segments kept as arcs) or a circle
      if (e.type === 'circle' && e.r > 0) outlinePath = [[...U(e.cx - e.r, e.cy), 1], [...U(e.cx + e.r, e.cy), 1]];
      else if (e.type === 'poly' && e.closed && e.pts.some((p) => p.b) && e.pts.length >= 2) outlinePath = e.pts.map((p) => [...U(p.x, p.y), p.b || 0]);
      else if (e.type === 'poly' && e.closed && e.pts.length >= 3) outline = e.pts.map((p) => U(p.x, p.y));
    }
  }
  return outlinePath ? { refs, outline, outlinePath } : { refs, outline };
}

// The table of footprints, pad order and bodies for every circuit part lives in lib/partmap.js, the sheet-to-netlist step in lib/circuitnet.js (0.12 CL.4; DOM-free, tested in Node).
export { toNetlist };

const KIND_WORDS = { R: 'boards.kind.r', C: 'boards.kind.c', L: 'boards.kind.l', SW: 'boards.kind.sw', D: 'boards.kind.d', LED: 'boards.kind.led', NPN: 'boards.kind.npn', PNP: 'boards.kind.pnp', NMOS: 'boards.kind.nmos', PMOS: 'boards.kind.pmos', OPAMP: 'boards.kind.opamp', Q: 'boards.kind.q', U: 'boards.kind.u', J: 'boards.kind.j', M: 'boards.kind.m' };   // language keys
/** The quantities file of a board's parts list (the engine P is lib/takeoffout/partsout.js). Throws a sentence the panel shows. */
function makeList(P, board, fields, boards, t) {
  const r = { ...P.boardRows(board, fields || {}, { kindName: (x) => (KIND_WORDS[x] ? t(KIND_WORDS[x]) : '') }) };
  if (!r.rows.length) throw new Error(t('boards.takeoff.none'));
  const lines = P.groupRows(r.rows), f = P.partsFile(lines, { project: board.name || 'board', boards, app: 'CadCraft', note: (l, nb) => t('boards.takeoff.itemnote', { per: l.per, boards: nb, refs: P.refsText(l) }) });
  if (!f.ok) throw new Error(t('boards.takeoff.err.' + f.why));
  return { json: f.json, lines: lines.length, parts: f.parts, name: ((board.name || 'parts').replace(/[^\w.-]+/g, '-') || 'parts') + '-parts.quantities.json' };
}
export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  const circuitModules = () => (api.services && typeof api.services.get === 'function' ? api.services.get('circuit.modules') : null);   // 0.14 SZ.7: the Circuit simulation add-on's sheet, netlist and parts-list modules while it is on (it offers them); never a path into its folder
  const put = (d, ents, label, layers) => { let n = 0; d.change(label, () => { for (const [name, l] of Object.entries(layers)) if (!d.layers.has(name)) d.addLayer({ name, color: l.color }); for (const e of ents) { d.add(e); n++; } }); if (typeof api.redraw === 'function') api.redraw(); return n; };
  const clear = (d, test, label) => { const mine = d.all().filter(test).map((e) => e.id); if (mine.length) d.change(label, () => { for (const id of mine) d.remove(id); }); return mine.length; };
  return {
    id: 'cadcraft',
    notes: [t('boards.cad.note')],
    /** The parts list of the board to TakeoffCraft (0.12 finish). The engine is the Circuit simulation add-on's copy of lib/takeoffout/partsout.js (one engine, not another copy). */
    takeoff: {
      async make({ board, fields, boards }) {
        const P = circuitModules()?.partsout; if (!P) throw new Error(t('boards.takeoff.gone'));
        return makeList(P, board, fields, boards, t);
      },
      async send(args) {
        const m = await this.make(args), name = m.name, tk = globalThis.takeoffcraft;
        if (tk && typeof tk.importQuantities === 'function') { if (!tk.importQuantities(m.json, name)) throw new Error(t('boards.takeoff.refused')); return t('boards.takeoff.sentwin', { lines: m.lines }); }
        const url = location.pathname.replace(/\/cadcraft\/?$/, '/takeoffcraft');
        if (url === location.pathname) throw new Error(t('boards.takeoff.nowhere'));
        try {
          const { sendHandoff } = await import('../../handoff.js');
          await sendHandoff(url, new File([JSON.stringify(m.json)], name, { type: 'application/json' }), 'cadcraft');
        } catch (e) { throw new Error(e && e.code === 'blocked' ? t('boards.takeoff.blocked') : t('boards.takeoff.failed', { reason: String((e && e.message) || e).slice(0, 120) })); }
        return t('boards.takeoff.sent', { lines: m.lines });
      },
    },
    /**
     * What the Browser section needs from the drawing (MW.89). Nothing is stored with the drawn objects: the board's own drawing order (lib/browse.js tagEnts)
     * is matched against the PCB- objects of the drawing in the order they were added, so it still matches after save and reopen. null when the drawing
     * no longer holds the same board (drawn again, or objects added or removed on PCB- layers): the panel then says "draw the board again".
     */
    view: typeof api.select === 'function' && typeof api.zoomTo === 'function' && typeof api.onSelection === 'function' ? {
      match(tagged) {
        const d = doc(); if (!d) return null;
        const mine = d.all().filter(isBoard);
        if (mine.length !== tagged.length) return null;
        for (let i = 0; i < mine.length; i++) if (mine[i].layer !== tagged[i].layer) return null;
        return mine.map((e) => e.id);
      },
      select: (ids) => api.select(ids),
      selected: () => api.selection(),
      zoom(box) { const d = doc(), k = 1 / mmPerUnit(d); api.zoomTo({ min: { x: box[0] * k, y: box[1] * k }, max: { x: box[2] * k, y: box[3] * k } }); },
      onSelection: (fn) => api.onSelection(fn),
      layerOn(name) { const l = doc() && doc().layers.get(name); return l ? !!(l.on && !l.frozen) : true; },
      setLayer(name, on) { const d = doc(); if (d && d.layers.has(name)) { d.setLayer(name, { on: !!on }); if (typeof api.redraw === 'function') api.redraw(); } },
      /** Colour every listed drawn object grey (the others keep theirs) until dim(null): one undo step each way. The colours are kept here, not in the drawing. */
      dim(ids) {
        const d = doc(); if (!d) return 0;
        const was = this._was || (this._was = new Map());
        d.change(t('boards.br.dim.label'), () => {
          for (const [id, color] of [...was]) { const e = d.get(id); if (e) d.update(id, { ...e, color }); was.delete(id); }
          if (ids) for (const id of ids) { const e = d.get(id); if (e && !was.has(id)) { was.set(id, e.color === undefined ? null : e.color); d.update(id, { ...e, color: '#9aa3ad' }); } }
        });
        if (typeof api.redraw === 'function') api.redraw();
        return ids ? ids.length : 0;
      },
    } : null,
    actions: [
      { id: 'draw', label: t('boards.cad.draw'), async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('boards.cad.nodoc')); if (!ctx.board) throw new Error(t('boards.noboard'));
        const k = 1 / mmPerUnit(d);
        clear(d, isBoard, t('boards.cad.draw.label'));
        const n = put(d, toCad(ctx.ents, { k }), t('boards.cad.draw.label'), ctx.layers);
        return t('boards.cad.drawn', { n });
      } },
      { id: 'readback', label: t('boards.cad.readback'), async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('boards.cad.nodoc')); if (!ctx.board) throw new Error(t('boards.noboard'));
        const found = fromCad(d.all(), { k: 1 / mmPerUnit(d) });
        if (!found.refs.length) throw new Error(t('boards.cad.nothing'));
        const r = ctx.api.readBack(found);
        return t('boards.cad.read', { moved: r.moved.length, turned: r.turned.length, tracks: r.tracksRemoved }) + (r.outline ? ' ' + t('boards.cad.read.outline') : '') + (r.missing.length ? ' ' + t('boards.cad.read.missing', { refs: r.missing.slice(0, 8).join(' ') }) : '');
      } },
      { id: 'drawpanel', label: t('boards.cad.drawpanel'), async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('boards.cad.nodoc')); if (!ctx.panel) throw new Error(t('boards.cad.nopanel'));
        const k = 1 / mmPerUnit(d), ext = ctx.board.extent();
        clear(d, isPanel, t('boards.cad.drawpanel.label'));
        const n = put(d, toCad(ctx.panelEnts, { k, at: [(ext[2] + 20) * k, ext[1] * k] }).map((e) => ({ ...e, layer: e.layer.replace(/^PCB-/, 'PCBP-') })), t('boards.cad.drawpanel.label'), Object.fromEntries(Object.entries(ctx.layers).map(([n, l]) => [n.replace(/^PCB-/, 'PCBP-'), l])));
        return t('boards.cad.drawn', { n });
      } },
      { id: 'remove', label: t('boards.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('boards.cad.nodoc'));
        const n = clear(d, isMine, t('boards.cad.remove.label')); if (typeof api.redraw === 'function') api.redraw();
        return n ? t('boards.cad.removed', { n }) : t('boards.cad.none');
      } },
    ],
    sources: [
      { id: 'circuit', label: t('boards.cad.circuit'), async run() {
        let raw = null; try { raw = JSON.parse(localStorage.getItem('cc-addon:cadcraft:circuit:sheet') || 'null'); } catch { raw = null; }
        if (!raw) return { error: t('boards.cad.circuit.none') };
        const CM = circuitModules(); if (!CM) return { error: t('boards.cad.circuit.gone') };
        const S = CM.sheet, N = CM.netlist;
        const r = S.fromFile(raw); if (!r.sheet || !r.sheet.symbols.length) return { error: t('boards.cad.circuit.none') };
        const built = N.buildCircuit(r.sheet), out = toNetlist(r.sheet.name || 'circuit', r.sheet.symbols, built.nodeOf);
        if (!out.netlist.parts.length) return { error: t('boards.cad.circuit.none') };
        return { netlist: out.netlist, label: out.netlist.name, placeholders: out.placeholders, unconnected: out.unconnected, supply: out.supply, packages: out.packages, note: t('boards.cad.circuit.note') + (out.left.length ? ' ' + t('boards.cad.circuit.left', { tags: out.left.slice(0, 8).join(' ') }) : '') };
      } },
    ],
  };
}
