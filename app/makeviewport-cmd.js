/* SPDX-License-Identifier: Apache-2.0 */
/**
 * makeviewport-cmd.js — MAKEVIEWPORT (0.12 PLAN2D.9): make a viewport from a rectangle in model space. The engine is makeviewport.js.
 *   MAKEVIEWPORT (MKVP)   the selected rectangle (or an object, or two corners you click), then the sheet (a name, or New) and the scale
 *                         (1:50, a standard name), then where its centre goes on the sheet (Enter = centred)
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { windowOf, parseScale, fitScale, makeViewport } from './makeviewport.js';
import { defaultPaper, makePaper, sOf } from './sheets.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const box = (cx, cy, w, h) => ({ type: 'poly', closed: true, pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: cx + i * w / 2, y: cy + j * h / 2, b: 0 })) });

def('MAKEVIEWPORT', ['MKVP'], async (c) => {
  const doc = c.doc, was = doc.layout || null;
  if (was) doc.setSpace(null);   // the rectangle is in the model: go there, as VPVIEW does
  let done = false;
  try {
    // 1. the window: a rectangle already selected, else an object or two corners
    let win = null;
    const sel = [...c.host.selection].map((id) => doc.get(id)).filter(Boolean);
    if (sel.length === 1) win = windowOf(doc, sel[0]);
    if (!win) {
      const a = await c.point(t('makevp.corner'), { options: [opt('O', t('makevp.opt.object'))] });
      if (a?.option === 'O') {
        const pick = await c.entity(t('makevp.pick'));
        win = windowOf(doc, doc.get(pick.id));
        if (!win) { c.print(t('makevp.nowindow')); return; }
      } else {
        c.preview((cur) => [box((a.x + cur.x) / 2, (a.y + cur.y) / 2, Math.abs(cur.x - a.x), Math.abs(cur.y - a.y))]);
        const b = await c.point(t('makevp.corner2'), { base: a });
        c.preview(null);
        win = { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) };
        if (!(win.maxX - win.minX > 1e-9) || !(win.maxY - win.minY > 1e-9)) { c.print(t('makevp.nowindow')); return; }
      }
    }
    // 2. the sheet: one of the drawing's, or a new one
    const names = doc.layouts.map((l) => l.name);
    c.print(names.length ? t('makevp.sheets', { list: names.join(', ') }) : t('makevp.nosheets'));
    const answer = String(await c.string(t('makevp.sheet'), { default: was?.name || names[0] || 'New', raw: true }) ?? '').trim();
    let sheet = null;
    if (answer && answer.toLowerCase() !== 'new' && answer.toLowerCase() !== 'n') {
      const k = /^\d+$/.test(answer) ? names[+answer - 1] : names.find((x) => x.toLowerCase() === answer.toLowerCase());
      if (!k) { c.print(t('makevp.unknownsheet', { name: answer })); return; }
      sheet = k;
    }
    const target = sheet ? doc.layouts.find((l) => l.name === sheet) : null;
    const paper = target ? target.paper : makePaper(defaultPaper(doc).key);
    // 3. the scale: the largest standard scale at which the window fits is offered
    const best = fitScale(doc, paper, win);
    const text = await c.string(t('makevp.scale', { fit: best.label }), { default: best.label, raw: true });
    const n = parseScale(doc, paper.unit, text);
    if (!n) { c.print(t('makevp.badscale', { text: String(text ?? '') })); return; }
    // 4. where it goes: on an existing sheet a click, else the middle of the drawing zone
    let at = null;
    if (target) {
      doc.setSpace(target);
      const s = sOf(doc, paper.unit, n), w = (win.maxX - win.minX) * s, h = (win.maxY - win.minY) * s;
      c.preview((cur) => [box(cur.x, cur.y, w, h)]);
      const p = await c.point(t('makevp.place'), { none: true });
      c.preview(null);
      if (p && !p.option) at = { x: p.x, y: p.y };
    }
    const r = makeViewport(doc, { win, sheet, n, at });
    if (!r.ok) { c.print(t('makevp.fail.' + r.error)); return; }
    done = true;
    doc.setSpace(r.layout);
    c.host.setSelection(new Set());
    c.print(t('makevp.done', { label: r.label, sheet: r.layout }) + (r.fits ? '' : ' ' + t('makevp.toobig')));
  } finally {
    c.preview?.(null);
    if (!done && was && doc.layout !== was) doc.setSpace(was);   // cancelled: back to the sheet we came from
  }
}, { noRepeat: true, keepSelection: true, help: () => t('makevp.help') });
