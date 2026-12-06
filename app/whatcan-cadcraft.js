/* SPDX-License-Identifier: Apache-2.0 */
/**
 * whatcan-cadcraft.js — CadCraft's end of the "What can I do here?" bubble (SG-2463; manifest "whatcan": "whatcan-cadcraft.js"; shell: assets/js/app-whatcan.js).
 * Dev build only. It says what is selected (by layer and block: duct, pipe, pool, fluid power part) and registers the entries of the building-services add-ons
 * (MEP drafting, HVAC, Piping). It changes nothing in CadCraft or the add-ons: every entry runs a command that already exists, the way the command line does
 * (window.cadcraft.engine.run), and is listed only while that command is there (an add-on that is off has none). The Pool and Fluid power entries live in those
 * add-ons' own source (tools/pool, tools/fluidpower), registered through the same window.ccWhatCan.
 */
const W = window.ccWhatCan;
const T = (k, v) => (window.ccShellT ? window.ccShellT(k, v) : k);

const cad = () => window.cadcraft || null;
const kindOf = (e) => {
  const layer = String((e && e.layer) || ''), block = String((e && e.block) || '');
  if (/^M-DUCT/i.test(layer)) return 'duct';
  if (/^(M-(HEAT|CHW|REFR|COND)|P-|F-FIRE)/i.test(layer)) return 'pipe';
  if (/^POOL-/i.test(layer)) return 'pool';
  if (/^FP-/i.test(layer) || /^FP_/i.test(block)) return 'fluidpart';
  return '';
};
const selection = () => {
  const c = cad();
  if (!c || !c.host || !c.host.selection || !c.host.selection.size) return [];
  const seen = new Map();
  let n = 0;
  for (const id of c.host.selection) {
    const e = c.doc.get(id); n++;
    const k = kindOf(e) || String((e && e.type) || 'object');
    const o = seen.get(k) || { kind: k, count: 0, layer: (e && e.layer) || '' };
    o.count++; seen.set(k, o);
    if (n >= 3000) break;   // a very large selection: the first few thousand tell its kinds
  }
  return [...seen.values()];
};
const has = (name) => { const c = cad(); try { return !!(c && c.commands && c.commands.has(name)); } catch { return false; } };
const runCmd = (name) => () => { const c = cad(); if (c && c.engine && c.engine.run) return c.engine.run(name); };
const docOk = () => { const c = cad(); return !!(c && c.doc); };

function connect() {
  W.setAdapter({
    selection,
    modules: () => [],
    onChange: (fn) => { window.addEventListener('cc-pick', fn); return () => window.removeEventListener('cc-pick', fn); },
  });
  const pipe = (c) => W.hasKind(c, 'pipe'), duct = (c) => W.hasKind(c, 'duct');
  const free = (c) => !c.selection.length;
  const ACTS = new Set(['cad.mep.sizetag', 'cad.mep.flow', 'cad.mep.select', 'cad.hvac.size', 'cad.pipe.valve']);   // act on the selected run itself
  const cmdEntry = (id, module, cmd, when) => ({ id, module, acts: ACTS.has(id), group: T('shell.whatcan.e.' + id + '.group'), label: T('shell.whatcan.e.' + id + '.label'), desc: T('shell.whatcan.e.' + id + '.desc'), keywords: T('shell.whatcan.e.' + id + '.keywords'), when: (c) => has(cmd) && (!when || when(c)), run: runCmd(cmd) });
  const mepdraft = [
    cmdEntry('cad.mep.duct', 'mepdraft', 'MEPDUCT', (c) => free(c) || duct(c)),
    cmdEntry('cad.mep.pipe', 'mepdraft', 'MEPPIPE', (c) => free(c) || pipe(c)),
    cmdEntry('cad.mep.sym', 'mepdraft', 'MEPSYM', (c) => free(c) || pipe(c) || duct(c)),
    cmdEntry('cad.mep.equip', 'mepdraft', 'MEPEQUIP', free),
    cmdEntry('cad.mep.sizetag', 'mepdraft', 'MEPSIZETAG', (c) => pipe(c) || duct(c)),
    cmdEntry('cad.mep.flow', 'mepdraft', 'MEPFLOW', (c) => pipe(c) || duct(c)),
    cmdEntry('cad.mep.select', 'mepdraft', 'MEPSELECT', (c) => pipe(c) || duct(c)),
    cmdEntry('cad.mep.legend', 'mepdraft', 'MEPLEGEND', free),
    { ...cmdEntry('cad.mep.sched', 'mepdraft', 'MEPSCHED', (c) => free(c) || pipe(c) || duct(c)),
      needs: () => (docOk() ? null : { missing: T('shell.whatcan.cad.nodoc'), offer: null }) },
  ];
  W.register(mepdraft, { moduleLabel: T('shell.whatcan.module.mepdraft') });
  const hvac = [
    cmdEntry('cad.hvac.duct', 'hvac', 'DUCT', (c) => free(c) || duct(c)),
    cmdEntry('cad.hvac.size', 'hvac', 'DUCTSIZE', duct),
    cmdEntry('cad.hvac.calc', 'hvac', 'DUCTCALC', free),
    cmdEntry('cad.hvac.net', 'hvac', 'DUCTNET', (c) => free(c) || duct(c)),
    cmdEntry('cad.hvac.sched', 'hvac', 'DUCTSCHED', (c) => free(c) || duct(c)),
  ];
  W.register(hvac, { moduleLabel: T('shell.whatcan.module.hvac') });
  const piping = [
    cmdEntry('cad.pipe.pipe', 'piping', 'PIPE', (c) => free(c) || pipe(c)),
    cmdEntry('cad.pipe.valve', 'piping', 'VALVE', pipe),
    cmdEntry('cad.pipe.net', 'piping', 'PIPENET', (c) => free(c) || pipe(c)),
    cmdEntry('cad.pipe.sched', 'piping', 'PIPESCHED', (c) => free(c) || pipe(c)),
  ];
  W.register(piping, { moduleLabel: T('shell.whatcan.module.piping') });
}

if (W) connect();
else window.addEventListener('cc-whatcan-ready', () => { if (window.ccWhatCan) connect(); }, { once: true });
