/* SPDX-License-Identifier: Apache-2.0 */
/**
 * toolpalettes-cmd.js — TOOLPALETTES (TP), and what a click on a tool runs (0.14 MW.238).
 *   TOOLPALETTES   show the Tool palettes panel (toolpalettes-ui.js; the records are toolpalettes.js)
 *   _TPBLOCK       the tool in engine.toolPaletteUse: its definitions come in by INSERT's own rule, then it is placed
 *   _TPHATCH       HATCH with the tool's settings; what HATCH had set before comes back afterwards
 */
import { t } from './i18n.js';
import { commandRegistry, lookup, insertFromFile, placeBlock } from './commands.js';
import { clashPolicy } from './blocklib.js';
import { explodeEntity } from './geom.js';
import { defDrawing, hatchSettings } from './toolpalettes.js';

const def = commandRegistry.add;

def('TOOLPALETTES', ['TP'], async (c) => {
  if (!c.host.toolPalettes) { c.print(t('toolpal.needs_page')); return; }
  c.host.toolPalettes.show();
}, { noRepeat: true, keepSelection: true, help: () => t('toolpal.cmd.help') });

const take = (c) => { const tool = c.engine.toolPaletteUse; c.engine.toolPaletteUse = null; return tool || null; };
const wantLayer = (c, tool) => { if (tool.layer && !c.doc.layers.has(tool.layer)) c.doc.change('layer', () => c.doc.addLayer(tool.layerDef || { name: tool.layer })); };

def('_TPBLOCK', [], async (c) => {
  const tool = take(c);
  if (tool?.kind !== 'block') return;
  const drawing = defDrawing(tool);
  c.engine.blocklibSource = { drawing, fileName: tool.name, choice: { block: tool.block }, onClash: clashPolicy(c.doc, drawing, { block: tool.block }).onClash };
  const got = await insertFromFile(c);
  if (!got) return;
  wantLayer(c, tool);
  const placed = await placeBlock(c, got.name, { scale: (got.scale || 1) * tool.scale, rot: tool.rotation * Math.PI / 180, layer: tool.layer || null });
  if (!placed || !tool.explode) return;
  const parts = explodeEntity(placed, c.doc.blocks);
  if (parts) c.doc.change('EXPLODE', () => { c.doc.remove(placed.id); for (const p of parts) c.doc.add(p); });
}, { hidden: true, noRepeat: true, quiet: true });

def('_TPHATCH', [], async (c) => {
  const tool = take(c);
  if (tool?.kind !== 'hatch') return;
  const E = c.engine;
  E.hatch ??= { pattern: 'ANSI31', scale: 1, angle: 0 };
  E.hatchLib ??= new Map();
  const before = E.hatch, own = E.hatchLib.get(tool.pattern);
  wantLayer(c, tool);
  E.hatch = { ...before, ...hatchSettings(tool) };
  if (tool.patdef) E.hatchLib.set(tool.pattern, { description: '', lines: tool.patdef }); else E.hatchLib.delete(tool.pattern);
  try { await lookup('HATCH').fn(c); }
  finally {
    E.hatch = { ...before, ...(E.hatch.assoc === undefined ? {} : { assoc: E.hatch.assoc }) };
    if (own) E.hatchLib.set(tool.pattern, own); else E.hatchLib.delete(tool.pattern);
  }
}, { hidden: true, noRepeat: true, quiet: true });
