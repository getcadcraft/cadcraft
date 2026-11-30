/* SPDX-License-Identifier: Apache-2.0 */
/**
 * filesdrawingui.js — wires core/filesdrawing.js to CadCraft's add-on API (0.12 CL.12):
 *   CROPEN   pick a .circuit.json, .asc or .kicad_sch file and put it on the drawing at a point
 *   CRSAVE   read the circuit from the drawing and save it as .circuit.json, .asc, .kicad_sch or a .cir deck
 *   CRKEPT   put the circuit kept in the Circuit Simulator window on the drawing (once; a drawing that already holds a circuit is asked where, or refused in words)
 * and registers the file kinds with the app's shared file registry (api.files.importer / exporter) so the app's own IMPORT and EXPORT offer them.
 * The functions are also on globalThis.ccCircuitDrawing (test hook; added to what drawing.js put there).
 */
import { createFilesDrawing, KINDS, holdsCircuit } from './filesdrawing.js';
import { GRID } from './parts.js';

const snap = (p) => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });
const ROWS = 60;

export function mountFilesDrawing(api, { t, getSheet, base }) {
  const readLessonText = base ? async (name) => { const r = await fetch(new URL(name, base)); if (!r.ok) throw new Error('status ' + r.status); return r.text(); } : null;
  const F = createFilesDrawing({ getSheet, storage: api.storage, readLessonText });
  const say = (c, list) => { for (const m of list || []) c.print(t(m.key, m.vars || {})); };
  const rowsText = (rows) => {
    const out = [t('circuit.dfiles.notes.head', { n: rows.length })];
    for (const r of rows.slice(0, ROWS)) out.push(t('circuit.files.kind.' + r.kind) + ': ' + String(r.text).slice(0, 160) + ' ' + t('circuit.files.why.' + r.why, { name: r.name || '' }));
    if (rows.length > ROWS) out.push(t('circuit.more', { n: rows.length - ROWS }));
    out.push(t('circuit.dfiles.notes.kept'));
    return out;
  };
  const pickFile = (accept) => new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept, hidden: true });
    input.addEventListener('change', () => { const f = input.files && input.files[0]; input.remove(); resolve(f || null); });
    input.addEventListener('cancel', () => { input.remove(); resolve(null); });
    document.body.append(input); input.click();
  });
  const download = (name, data, type) => {
    const url = URL.createObjectURL(new Blob([data], { type })), a = Object.assign(document.createElement('a'), { href: url, download: name, hidden: true });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const cmd = (name, fn, helpKey) => api.commands.add(name, [], fn, { help: () => t(helpKey) });
  const yes = (r) => (r?.option ?? r);

  /** The point question; a drawing that already holds a circuit is told so first. */
  async function askPoint(c) {
    const held = holdsCircuit(c.doc);
    if (held.holds) c.print(t('circuit.dfiles.holds', { parts: held.parts }));
    const p = await c.point(t('circuit.draw.ask.at'));
    return !p || p.option ? null : snap(p);
  }

  cmd('CROPEN', async (c) => {
    const file = await pickFile('.circuit.json,.json,.asc,.kicad_sch');
    if (!file) { c.print(t('circuit.dfiles.nofile')); return; }
    const data = new Uint8Array(await file.arrayBuffer());
    const at = await askPoint(c);
    if (!at) return;
    const r = F.openInto(c.doc, data, file.name, at);
    say(c, r.messages);
    if (r.ok && r.rows.length) for (const l of rowsText(r.rows)) c.print(l);
  }, 'circuit.dfiles.cmd.open.help');

  cmd('CRSAVE', async (c) => {
    if (!holdsCircuit(c.doc).holds) { c.print(t('circuit.dfiles.save.empty')); return; }
    const ans = await c.keyword(t('circuit.dfiles.ask.kind'), { options: [['J', 'circuit'], ['A', 'asc'], ['K', 'kicad_sch'], ['D', 'cir']].map(([k, kind]) => ({ key: k, label: t('circuit.dfiles.kind.' + kind) })), default: 'J' });
    const k = String(yes(ans) ?? '').toUpperCase();
    const kind = { J: 'circuit', A: 'asc', K: 'kicad_sch', D: 'cir' }[k];
    if (!kind) return;
    const r = F.saveFrom(c.doc, kind);
    say(c, r.messages);
    if (r.ok) download(r.filename, r.text, r.mime);
  }, 'circuit.dfiles.cmd.save.help');

  cmd('CRKEPT', async (c) => {
    const sheet = getSheet();
    if (!sheet || !sheet.symbols.length) { c.print(t('circuit.draw.nosheet')); return; }
    const at = await askPoint(c);
    if (!at) return;
    say(c, F.keptToDrawing(c.doc, at).messages);
  }, 'circuit.dfiles.cmd.kept.help');

  // ---- the shared file registry. Its extension check allows only [a-z0-9] after one dot, so ".kicad_sch" and ".circuit.json" are put on the entries after they are made
  // (the registry hands back its own entry); a build that stops doing that leaves the placeholder extension and these two still work by their content.
  const registered = [];
  try {
    const imp = (id, label, ext, real) => {
      const e = api.files.importer({
        id, label: t(label), extensions: [ext],
        read: async (file) => {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const got = F.importContent(api.doc, bytes, file.name, t);
          if (got.rows.length && api.print) for (const l of rowsText(got.rows)) api.print(l);
          for (const m of got.messages) api.print?.(t(m.key, m.vars || {}));
          return { layers: got.layers, blocks: got.blocks, entities: got.entities };
        },
      });
      if (real && e && Array.isArray(e.extensions)) e.extensions.splice(0, e.extensions.length, real);
      registered.push(e);
    };
    imp('circuit-file', 'circuit.dfiles.imp.circuit', 'json', '.circuit.json');
    imp('circuit-asc', 'circuit.dfiles.imp.asc', 'asc');
    imp('circuit-kicad-sch', 'circuit.dfiles.imp.kicad', 'sch', '.kicad_sch');
    const exp = (id, label, ext, kind, real) => {
      const e = api.files.exporter({
        id, label: t(label), extension: ext, mime: KINDS[kind].mime,
        write: (doc) => { const r = F.saveFrom(doc, kind); if (!r.ok) throw new Error(r.messages.map((m) => t(m.key, m.vars || {})).join(' ')); return r.text; },
      });
      if (real && e) e.extension = real;
      registered.push(e);
    };
    exp('circuit-file', 'circuit.dfiles.exp.circuit', 'json', 'circuit', '.circuit.json');
    exp('circuit-asc', 'circuit.dfiles.exp.asc', 'asc', 'asc');
    exp('circuit-kicad-sch', 'circuit.dfiles.exp.kicad', 'sch', 'kicad_sch', '.kicad_sch');
    exp('circuit-deck', 'circuit.dfiles.exp.cir', 'cir', 'cir');
  } catch (err) { api.log('file registry not available', err); }   // i18n-ignore: developer log, not shown

  const hook = globalThis.ccCircuitDrawing || (globalThis.ccCircuitDrawing = {});
  Object.assign(hook, {
    files: F,
    openInto: (data, name, at, doc = api.doc) => F.openInto(doc, data, name, at),
    saveFrom: (kind, opts = {}, doc = api.doc) => F.saveFrom(doc, kind, opts),
    keptToDrawing: (at, doc = api.doc) => F.keptToDrawing(doc, at),
    lessonToDrawing: (id, at, o = {}) => F.lessonToDrawing(id, at, { doc: api.doc, ...o }),
    checkStepFromDrawing: (id, step, o = {}) => F.checkStepFromDrawing(id, step, { doc: api.doc, ...o }),
    startFaultFromDrawing: (id, at, o = {}) => F.startFaultFromDrawing(id, at, { doc: api.doc, ...o }),
    faultReadings: (o = {}, doc = api.doc) => F.faultReadings(doc, o),
    faultAnswer: (a) => F.faultAnswer(a),
    endFault: () => F.endFault(),
    registry: () => registered,
  });
  api.onDeactivate(() => { F.endFault(); });
  return F;
}
