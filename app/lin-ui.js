/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lin-ui.js — MW.316: the Linetype manager (LINETYPE). The engine is lin-file.js (the .lin text, the ready set, what uses a
 * linetype) and linetypes.js (the pattern, its dashes, its shapes and texts).
 *
 *   installLinetypes({ root, doc, host, el, t, print, focusCommandLine, pickFile }) → sets host.linetypeManager() → Promise<void>
 *        the list (name, description, a drawn preview), Load… (a .lin file: tick which), New… (name, dashes typed as numbers,
 *        an optional text with its style, size and upright), Delete (only linetypes nothing uses), Save to file… (.lin), Make
 *        current, and the ready set. Each action that changes the drawing is one undo step.
 *   Also: when a drawing is opened and its linetypes name a shape file that is not here, the command line says so once.
 */
import { patternOf, shapesOf, dashPrims, shapeMarks, linetypeNames } from './linetypes.js';
import { readLin, writeLin, readySet, ltUsage, missingShapeFiles } from './lin-file.js';
import { hatchIsMetric } from './hatch.js';

const OWN = (doc) => [...doc.linetypes.values()];

/** Draw a linetype's pattern on a canvas (3 repeats or so), with its letters and shapes. */
export function drawPreview(cv, doc, name) {
  const g = cv.getContext?.('2d');
  if (!g) return;
  const W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = g.fillStyle = '#222'; g.lineWidth = 1.5;
  const pat = patternOf(doc, name);
  const mid = H / 2;
  if (!pat) { g.beginPath(); g.moveTo(4, mid); g.lineTo(W - 4, mid); g.stroke(); return; }
  const period = pat.reduce((s, v) => s + Math.abs(v), 0);
  const sh = shapesOf(doc, name);
  const len = period * 3.2, k = (W - 8) / len;   // pixels per drawing unit
  const marks = [];
  const dashes = dashPrims([{ k: 'L', x1: 0, y1: 0, x2: len, y2: 0 }], pat, 1, sh ? { at: new Set(sh.map((q) => q.el)), marks } : {});
  const X = (x) => 4 + x * k;
  g.beginPath();
  for (const d of dashes) { g.moveTo(X(d.x1), mid); g.lineTo(X(d.x2), mid); }
  g.stroke();
  if (!sh) return;
  const got = shapeMarks(sh, marks, 1);
  g.beginPath();
  for (const p of got.prims) { g.moveTo(X(p.x1), mid - p.y1 * k); g.lineTo(X(p.x2), mid - p.y2 * k); }
  g.stroke();
  for (const q of got.texts) {
    const st = q.style ? doc.textStyles?.get?.(q.style) : null;
    const px = Math.max(5, (st && st.h > 0 ? st.h : 1) * q.k * k);
    // i18n-ignore: a CSS font value for the canvas
    g.font = `${px}px sans-serif`;
    g.fillText(q.s, X(q.x), mid - q.y * k);
  }
}

export function installLinetypes({ root, doc, host, el, t, print, focusCommandLine, pickFile }) {
  let open = null;
  const metric = () => hatchIsMetric({}, doc);
  // a linetype that names a shape file this drawing cannot find: dashes only, said once per file
  const said = new Set();
  const sayMissing = () => { for (const f of missingShapeFiles(doc)) if (!said.has(f.toUpperCase())) { said.add(f.toUpperCase()); print(t('ltm.missing.shape', { file: f })); } };
  doc.on((kind) => { if (kind === 'load') { said.clear(); queueMicrotask(sayMissing); } });

  host.linetypeManager = () => {
    if (open) { open.focus(); return open.done; }
    let done, sel = doc.current.linetype || '';
    const promise = new Promise((r) => { done = r; });
    const note = el('p', { className: 'cc-note cc-lm-note', role: 'status', 'aria-live': 'polite', dataset: { ltmNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const list = el('div', { className: 'cc-ls-list cc-ltm-list', role: 'listbox', 'aria-label': t('ltm.list'), dataset: { ltmList: '' } });
    const sub = el('div', { className: 'cc-ltm-sub', hidden: true, dataset: { ltmSub: '' } });
    const closeSub = () => { sub.hidden = true; sub.replaceChildren(); };
    const btn = (key, label, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { ltmAct: key }, onclick }, label);
    const bCur = btn('current', t('ltm.act.current'), () => doCurrent(), 'btn-plot');
    const bDel = btn('delete', t('ltm.act.delete'), () => doDelete(), 'btn-line btn-danger');
    const bLoad = btn('load', t('ltm.act.load'), () => doLoad());
    const bNew = btn('new', t('ltm.act.new'), () => doNew());
    const bSave = btn('save', t('ltm.act.save'), () => doSave());
    const bReady = btn('ready', t('ltm.act.ready'), () => doReady());

    function render() {
      const own = new Set([...doc.linetypes.keys()].map((n) => n.toUpperCase()));
      const names = linetypeNames(doc);
      if (sel && !names.some((n) => n.toUpperCase() === String(sel).toUpperCase())) sel = '';
      list.replaceChildren(...names.map((n) => {
        const l = doc.linetypes.get(n), isCur = String(doc.current.linetype || '').toUpperCase() === n.toUpperCase();
        const cv = el('canvas', { width: 260, height: 26, className: 'cc-ltm-prev', 'aria-hidden': 'true' });
        const row = el('button', { type: 'button', role: 'option', className: 'cc-ls-item cc-ltm-item' + (n.toUpperCase() === String(sel).toUpperCase() ? ' is-sel' : ''), 'aria-selected': String(n.toUpperCase() === String(sel).toUpperCase()), dataset: { ltmItem: n } },
          el('strong', {}, n + (isCur ? ' ✓' : '')), el('span', { className: 'cc-note' }, (l?.description || '') + (own.has(n.toUpperCase()) ? '' : n === 'Continuous' ? '' : ' ' + t('ltm.builtin'))), cv);
        row.addEventListener('click', () => { sel = n; render(); });
        row.addEventListener('dblclick', () => { sel = n; doCurrent(); });
        queueMicrotask(() => drawPreview(cv, doc, n));
        return row;
      }));
      const isOwn = sel && own.has(String(sel).toUpperCase());
      bCur.disabled = !sel; bDel.disabled = !isOwn; bSave.disabled = !own.size;
    }
    function doCurrent() {
      if (!sel) return;
      doc.current.linetype = /^continuous$/i.test(sel) ? 'Continuous' : sel;
      say(t('ltm.current.now', { name: sel })); render();
    }
    function doDelete() {
      const l = [...doc.linetypes.values()].find((x) => x.name.toUpperCase() === String(sel).toUpperCase());
      if (!l) return;
      const u = ltUsage(doc, l.name);
      if (u.total) { say(t('ltm.delete.refused', { name: l.name, n: u.total })); return; }
      doc.change('LINETYPE', () => doc.setStyle('linetypes', l.name, null));
      if (String(doc.current.linetype || '').toUpperCase() === l.name.toUpperCase()) doc.current.linetype = null;
      say(t('ltm.deleted', { name: l.name })); sel = ''; render();
    }
    function putAll(lts) {
      doc.change('LINETYPE', () => {
        for (const l of lts) {
          const old = [...doc.linetypes.keys()].find((k) => k.toUpperCase() === l.name.toUpperCase());
          if (old && old !== l.name) doc.setStyle('linetypes', old, null);
          doc.setStyle('linetypes', l.name, { name: l.name, description: l.description || '', pattern: l.pattern.slice(), ...(l.shapes ? { shapes: l.shapes.map((s) => ({ ...s })) } : {}) });
        }
      });
      sayMissing();
    }
    function doReady() {
      const set = readySet(metric());
      putAll(set);
      say(t('ltm.ready.done', { n: set.length })); sel = set[1].name; render();
    }
    async function doLoad() {
      closeSub();
      const f = await pickFile('.lin,text/plain');
      if (!f) return;
      let text = '';
      try { text = await f.text(); } catch { say(t('ltm.load.empty')); return; }
      const r = readLin(text);
      const errs = r.errors.map((e) => t('ltm.load.err', { file: f.name, line: e.line, why: t('ltm.err.' + e.code, { text: e.text }) }));
      for (const m of errs) print(m);
      if (!r.linetypes.length) { say(t('ltm.load.empty')); return; }
      const boxes = r.linetypes.map((l) => { const cb = el('input', { type: 'checkbox', checked: true, dataset: { ltmTick: l.name } }); return [l, cb]; });
      const go = btn('loadgo', t('ltm.load.go'), () => {
        const pick = boxes.filter(([, cb]) => cb.checked).map(([l]) => l);
        closeSub();
        if (!pick.length) return;
        putAll(pick); say(t('ltm.load.done', { n: pick.length })); sel = pick[0].name; render();
      }, 'btn-plot');
      sub.replaceChildren(el('strong', {}, t('ltm.load.pick', { file: f.name })), ...boxes.map(([l, cb]) => el('label', { className: 'cc-ls-prop' }, cb, ' ', l.name, el('span', { className: 'cc-note' }, ' ' + (l.description || '')))),
        ...errs.map((m) => el('p', { className: 'cc-note' }, m)), go, btn('cancel', t('ltm.cancel'), closeSub));
      sub.hidden = false;
    }
    function doNew() {
      closeSub();
      const inp = (key, ph, val = '') => el('input', { type: 'text', className: 'cc-input', autocomplete: 'off', placeholder: ph, value: val, 'aria-label': ph, dataset: { ltmNew: key } });
      const name = inp('name', t('ltm.new.name')), desc = inp('desc', t('ltm.new.desc')), dashes = inp('dashes', t('ltm.new.dashes'), metric() ? '12.7 -6.35' : '0.5 -0.25');
      const text = inp('text', t('ltm.new.text')), size = inp('size', t('ltm.new.size'), metric() ? '2.5' : '0.1');
      const style = el('select', { className: 'cc-select', 'aria-label': t('ltm.new.style'), dataset: { ltmNew: 'style' } }, ...['Standard', ...[...doc.textStyles.keys()].filter((n) => n.toUpperCase() !== 'STANDARD')].map((n) => el('option', { value: n }, n)));
      const up = el('input', { type: 'checkbox', checked: true, dataset: { ltmNew: 'upright' } });
      const msg = el('p', { className: 'cc-note', dataset: { ltmNewMsg: '' } });
      const make = btn('newgo', t('ltm.new.go'), () => {
        const n = name.value.trim();
        if (!n || /[,*\r\n]/.test(n)) { msg.textContent = t('ltm.new.err.name'); return; }
        if (doc.linetypes.has(n) || linetypeNames(doc).some((x) => x.toUpperCase() === n.toUpperCase())) { msg.textContent = t('ltm.new.err.taken', { name: n }); return; }
        const pat = dashes.value.trim().split(/[\s,;]+/).filter(Boolean).map(Number);
        if (pat.length < 2 || pat.length > 64 || !pat.every(Number.isFinite) || !pat.some((v) => v < 0) || !pat.some((v) => v >= 0)) { msg.textContent = t('ltm.new.err.dashes'); return; }
        const lt = { name: n, description: desc.value.trim().slice(0, 255), pattern: pat };
        if (text.value.trim()) {
          const h = Number(size.value);
          const el1 = pat.findIndex((v) => v < 0);   // the first gap
          const gap = Math.abs(pat[el1]), w = 0.62 * h * text.value.trim().length;
          if (!(h > 0) || !Number.isFinite(h)) { msg.textContent = t('ltm.new.err.size'); return; }
          if (w > gap * 1.2) { msg.textContent = t('ltm.new.err.fit', { gap: Number(gap.toPrecision(4)) }); return; }
          lt.shapes = [{ el: el1, text: text.value.trim().slice(0, 64), style: style.value, x: -gap / 2 - w / 2, y: -h / 2, s: h, r: 0, ...(up.checked ? { up: true } : {}) }];
        }
        closeSub(); putAll([lt]); say(t('ltm.new.done', { name: n })); sel = n; render();
      }, 'btn-plot');
      sub.replaceChildren(el('strong', {}, t('ltm.act.new')),
        el('label', { className: 'cc-lf-field' }, el('span', {}, t('ltm.new.name')), name), el('label', { className: 'cc-lf-field' }, el('span', {}, t('ltm.new.desc')), desc),
        el('label', { className: 'cc-lf-field' }, el('span', {}, t('ltm.new.dashes')), dashes), el('label', { className: 'cc-lf-field' }, el('span', {}, t('ltm.new.text')), text),
        el('label', { className: 'cc-lf-field' }, el('span', {}, t('ltm.new.style')), style), el('label', { className: 'cc-lf-field' }, el('span', {}, t('ltm.new.size')), size),
        el('label', { className: 'cc-ls-prop' }, up, ' ', t('ltm.new.upright')), msg, make, btn('cancel', t('ltm.cancel'), closeSub));
      sub.hidden = false; name.focus();
      for (const i of [name, desc, dashes, text, size]) i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); make.click(); } else if (e.key === 'Escape') { e.preventDefault(); closeSub(); } });
    }
    function doSave() {
      const own = OWN(doc);
      if (!own.length) { say(t('ltm.save.none')); return; }
      const file = (doc.meta.name ? String(doc.meta.name).replace(/\.[a-z0-9]+$/i, '') : 'Linetypes') + '.lin';
      host.saveBlob?.(file, writeLin(own), 'text/plain');
      say(t('ltm.saved', { n: own.length, file }));
    }

    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-lsdlg cc-ltmdlg', 'aria-labelledby': 'cc-ltm-title', dataset: { linetypeManager: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-ltm-title' }, t('ltm.title'))),
      el('div', { className: 'cc-lm-body' }, list,
        el('div', { className: 'cc-lf-actions' }, bLoad, bNew, bReady, bSave, bCur, bDel), sub, note),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('span', { className: 'cc-note' }, t('ltm.hint')), el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ltmClose: '' }, onclick: () => dlg.close() }, t('ltm.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    let queued = false;
    const off = doc.on((kind) => { if (kind !== 'change' && kind !== 'load') return; if (queued) return; queued = true; queueMicrotask(() => { queued = false; if (dlg.open) render(); }); });
    dlg.addEventListener('close', () => { off(); open = null; dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
    bLoad.focus();
    open = { focus: () => bLoad.focus(), done: promise };
    return promise;
  };
}
