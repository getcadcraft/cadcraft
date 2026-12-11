/* SPDX-License-Identifier: Apache-2.0 */
/**
 * laytrans-cmd.js — LAYTRANS (MW.371): the window that pairs the layers of a drawing with the layers of a standard and translates them.
 * The rules are laytrans.js. Left: the drawing's layers (with their object counts); right: the standard (this drawing's own layers, or the layers
 * of a drawing or template you load); middle: the pairs. Pair by hand, or let equal names pair; save the pairs as a map file and load them
 * for the next drawing. Translate is one undo step.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { countByLayer, autoPair, cleanMap, mapFile, standardOf, translate } from './laytrans.js';

const def = commandRegistry.add;
const low = (s) => String(s).toLowerCase();

/** The dialog. `api` = { doc, print } → resolves when it is closed. */
export function openLayTrans({ doc, print = () => {} }) {
  return new Promise((resolve) => {
    const h = (tag, props = {}, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) { if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'className' || k === 'value' || k === 'id' || k === 'multiple' || k === 'size' || k === 'disabled' || k === 'hidden') e[k] = v; else e.setAttribute(k, v); }
      e.append(...kids.filter((x) => x !== null));
      return e;
    };
    const btn = (key, label, cls = 'btn-line btn-sm-cc') => h('button', { type: 'button', className: cls, dataset: { lt: key } }, label);
    let pairs = [], standard = null, stdName = t('laytrans.std.thisname');
    const counts = () => countByLayer(doc);
    const fromSel = h('select', { className: 'field-cc', multiple: true, size: 12, style: 'width:100%;min-width:0', 'aria-label': t('laytrans.from'), dataset: { lt: 'from' } });
    const toSel = h('select', { className: 'field-cc', size: 12, style: 'width:100%;min-width:0', 'aria-label': t('laytrans.to'), dataset: { lt: 'to' } });
    const pairSel = h('select', { className: 'field-cc', multiple: true, size: 6, style: 'width:100%;min-width:0', 'aria-label': t('laytrans.pairs'), dataset: { lt: 'pairs' } });
    const typed = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', className: 'field-cc', style: 'width:100%;min-width:0', 'aria-label': t('laytrans.newname'), placeholder: t('laytrans.newname'), dataset: { lt: 'newname' } });
    const stdLabel = h('span', { className: 'cc-note', dataset: { lt: 'stdlabel' } });
    const note = h('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', style: 'margin:0', dataset: { lt: 'note' } });
    const warn = h('p', { style: 'margin:0;color:var(--bs-danger,#b02a37)', role: 'alert', dataset: { lt: 'error' } });
    const fileMap = h('input', { type: 'file', accept: '.json,.laymap,application/json', hidden: true, dataset: { lt: 'mapfile' } });
    const fileStd = h('input', { type: 'file', accept: '.dwg,.dxf,.dwt', hidden: true, dataset: { lt: 'stdfile' } });
    const doTranslate = btn('translate', t('laytrans.translate'), 'btn-plot btn-sm-cc');
    const close = btn('close', t('laytrans.close'));
    const col = (title, ...kids) => h('div', { style: 'display:grid;gap:.3rem;align-content:start;min-width:0' }, h('strong', {}, title), ...kids);
    const form = h('form', { method: 'dialog', novalidate: '' },
      h('div', { className: 'cc-plot-head dlg-head-cc' }, h('h2', { className: 'cc-h', id: 'cc-lt-title' }, t('laytrans.title'))),
      h('div', { style: 'display:grid;gap:.6rem;padding:.75rem;overflow:auto;max-height:calc(100vh - 10rem)' },
        h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:.6rem' }, col(t('laytrans.from'), fromSel), col(t('laytrans.to'), toSel, typed, stdLabel)),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:.4rem' }, btn('pair', t('laytrans.pair')), btn('autopair', t('laytrans.autopair')), btn('unpair', t('laytrans.unpair')), btn('stdthis', t('laytrans.std.this')), btn('stdload', t('laytrans.std.load')), btn('mapload', t('laytrans.map.load')), btn('mapsave', t('laytrans.map.save'))),
        col(t('laytrans.pairs'), pairSel), warn, note, h('p', { className: 'cc-note', style: 'margin:0' }, t('laytrans.note')), fileMap, fileStd),
      h('div', { className: 'cc-plot-foot dlg-foot-cc' }, close, doTranslate));
    const dlg = h('dialog', { className: 'cc-dialog', style: 'width:min(48rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-lt-title', dataset: { laytrans: '' } }, form);
    const sayNote = (s) => { note.textContent = s; warn.textContent = ''; if (s) print(s); };
    const sayWarn = (s) => { warn.textContent = s; note.textContent = ''; if (s) print(s); };

    const standardNames = () => (standard ? standard.map((l) => l.name) : [...doc.layers.keys()]);
    function render() {
      const c = counts(), taken = new Set(pairs.map((p) => low(p.from)));
      const keepF = new Set([...fromSel.selectedOptions].map((o) => o.value)), keepT = toSel.value;
      fromSel.replaceChildren(...[...doc.layers.keys()].filter((n) => !taken.has(low(n)) && n !== '0' && low(n) !== 'defpoints').map((n) => { const o = h('option', { value: n }, n + '  (' + t('laytrans.objects', { n: c.get(n) || 0 }) + ')'); o.selected = keepF.has(n); return o; }));
      toSel.replaceChildren(...standardNames().map((n) => h('option', { value: n }, n)));
      if (keepT) toSel.value = keepT;
      pairSel.replaceChildren(...pairs.map((p) => h('option', { value: p.from }, p.from + '  →  ' + p.to)));
      if (!pairs.length) pairSel.append(h('option', { disabled: true, value: '' }, t('laytrans.pairs.empty')));
      stdLabel.textContent = t('laytrans.std.source', { name: stdName });
      doTranslate.disabled = !pairs.length;
    }
    const addPair = (from, to) => { pairs = pairs.filter((p) => low(p.from) !== low(from)); pairs.push({ from, to }); };
    form.addEventListener('click', async (ev) => {
      const k = ev.target.closest('[data-lt]')?.dataset.lt;
      if (k === 'pair') {
        const to = typed.value.trim() || toSel.value, from = [...fromSel.selectedOptions].map((o) => o.value);
        if (!to || !from.length) return;
        for (const f of from) addPair(f, to);
        typed.value = ''; sayNote(''); render();
      } else if (k === 'autopair') {
        const got = autoPair([...doc.layers.keys()], standardNames(), new Set(pairs.map((p) => p.from)));
        for (const p of got) addPair(p.from, p.to);
        sayNote(''); render();
      } else if (k === 'unpair') {
        const drop = new Set([...pairSel.selectedOptions].map((o) => o.value));
        pairs = pairs.filter((p) => !drop.has(p.from)); render();
      } else if (k === 'stdthis') { standard = null; stdName = t('laytrans.std.thisname'); render(); }
      else if (k === 'stdload') fileStd.click();
      else if (k === 'mapload') fileMap.click();
      else if (k === 'mapsave') {
        if (!pairs.length) return;
        const url = URL.createObjectURL(new Blob([mapFile(pairs, standard || standardOf([...doc.layers.values()]))], { type: 'application/json' }));
        const a = h('a', { href: url, download: 'layer-map.laymap.json' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        sayNote(t('laytrans.map.saved', { n: pairs.length }));
      } else if (k === 'translate') {
        const r = translate(doc, pairs, standard || standardOf([...doc.layers.values()]));
        if (!r.ok) { sayWarn(r.error === 'failed' ? t('laytrans.err.failed', { message: r.message }) : t('laytrans.err.' + r.error, { layer: r.layer })); return; }
        pairs = [];
        sayNote(t('laytrans.done', { layers: r.layers, moved: r.moved, created: r.created }) + (r.skipped.length ? ' ' + t('laytrans.skipped', { n: r.skipped.length }) : ''));
        render();
      } else if (k === 'close') end();
    });
    fileMap.addEventListener('change', async () => {
      const f = fileMap.files[0]; fileMap.value = '';
      if (!f) return;
      let m = null;
      try { m = cleanMap(JSON.parse(await f.text())); } catch { m = null; }
      if (!m) { sayWarn(t('laytrans.map.bad')); return; }
      const have = new Set([...doc.layers.keys()].map(low));
      let skipped = 0;
      for (const p of m.pairs) { if (have.has(low(p.from))) addPair([...doc.layers.keys()].find((n) => low(n) === low(p.from)), p.to); else skipped++; }
      if (m.standard.length) { standard = m.standard; stdName = f.name; }
      sayNote(t('laytrans.map.loaded', { n: m.pairs.length - skipped, skipped })); render();
    });
    fileStd.addEventListener('change', async () => {
      const f = fileStd.files[0]; fileStd.value = '';
      if (!f) return;
      try {
        const { readDrawingBytes } = await import('./agents.js');
        const { drawing } = await readDrawingBytes(new Uint8Array(await f.arrayBuffer()), f.name);
        const list = standardOf(drawing.layers || []).filter((l) => l.name !== '0' && low(l.name) !== 'defpoints');
        if (!list.length) { sayWarn(t('laytrans.std.none')); return; }
        standard = list; stdName = f.name; sayNote(t('laytrans.std.loaded', { file: f.name, n: list.length })); render();
      } catch { sayWarn(t('laytrans.std.bad')); }
    });
    let done = false;
    const end = () => { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(); };
    dlg.addEventListener('cancel', end);
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(dlg);
    // (test seam: the pairs and the standard can be set from outside)
    dlg.ccLayTrans = { setPairs: (p) => { pairs = p.map((x) => ({ ...x })); render(); }, setStandard: (s, name) => { standard = standardOf(s); stdName = name || 'test'; render(); } };
    render();
    dlg.showModal();
    fromSel.focus();
  });
}

def('LAYTRANS', ['LTR'], async (c) => {
  if (typeof document === 'undefined' || !document.body || c.host.headless) { c.print(t('laytrans.help')); return; }
  await openLayTrans({ doc: c.doc, print: (s) => c.print(s) });
  c.host.focusCommandLine?.();
  c.host.redraw?.();
}, { noRepeat: true, help: () => t('laytrans.help') });
