/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mleaderstyle-ui.js — the multileader style manager (MW.1204; command MLEADERSTYLE). The styles and their sums are
 * mleaderstyle.js's (DOM-free); this file builds the dialog in the manner of dimstyle-ui.js: the drawing's styles with their
 * uses, a preview that draws a sample multileader in the highlighted style (leaderGeometry, as an SVG), Set current, New…,
 * Modify…, Rename…, Delete. Modify… opens the style's fields in the same dialog (a second pane): OK changes the style and
 * every multileader that follows it in one undo step.
 *
 *   installMleaderStyles({ root, doc, host, el, t, print, focusCommandLine })
 *     sets host.mleaderStyleManager() → Promise<void> (resolves when the manager is closed)
 */
import { listStyles, currentName, fieldsOf, scaled, setCurrent, newFrom, renameStyle, deleteStyle, modifyStyle, bake, STANDARD, CONTENTS, cleanStyle } from './mleaderstyle.js';
import { leaderGeometry } from './leader.js';
import { ARROWS } from './dimstyle.js';
import { linetypeNames } from './linetypes.js';

const SVG = 'http://www.w3.org/2000/svg';

/** A sample multileader drawn in a style, as an SVG element (the style's sizes as the drawing would take them). */
export function previewSvg(doc, name) {
  const F = scaled(doc, fieldsOf(doc, name) || fieldsOf(doc, STANDARD), name);
  const sample = bake({ type: 'mleader', pts: [{ x: 0, y: 0 }, { x: 22, y: 12 }], dir: 1, s: 'NOTE', h: F.h, st: {} }, F);
  const parts = F.content === 'none' ? leaderGeometry({ ...sample, s: '' }) : leaderGeometry(sample);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'cc-mls-svg');
  svg.setAttribute('role', 'img');
  const xs = [0, 22 + F.dogleg + F.gap + F.h * 5], ys = [-F.h, 12 + F.h * 2, -F.asz];
  const pad = Math.max(F.asz, F.h);
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  svg.setAttribute('viewBox', `${x0} ${-y1} ${x1 - x0} ${y1 - y0}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const col = F.color === null ? 'currentColor' : '#' + (F.color === 0 ? '000000' : 'c04000');
  for (const p of parts) {
    let n = null;
    if (p.type === 'poly') {
      n = document.createElementNS(SVG, 'polyline');
      n.setAttribute('points', p.pts.map((q) => q.x + ',' + -q.y).join(' '));
      n.setAttribute('fill', 'none'); n.setAttribute('stroke', col); n.setAttribute('stroke-width', String(Math.max(F.h, F.asz) / 14));
    } else if (p.type === 'hatch') {
      n = document.createElementNS(SVG, 'polygon');
      n.setAttribute('points', p.loops[0].reduce((a, v, i) => { if (i % 2 === 0) a.push(v + ',' + -p.loops[0][i + 1]); return a; }, []).join(' '));
      n.setAttribute('fill', col);
    } else if (p.type === 'text') {
      n = document.createElementNS(SVG, 'text');
      n.setAttribute('x', String(p.x)); n.setAttribute('y', String(-p.y + p.h * 0.85));
      n.setAttribute('font-size', String(p.h)); n.setAttribute('fill', col);
      n.setAttribute('text-anchor', p.ha === 'right' ? 'end' : 'start');
      n.textContent = p.s;
    }
    if (n) svg.append(n);
  }
  return svg;
}

export function installMleaderStyles({ root, doc, host, el, t, print, focusCommandLine }) {
  const why = (r) => t('mls.err.' + r.error, { uses: r.uses });

  host.mleaderStyleManager = () => new Promise((done) => {
    let sel = currentName(doc);
    const list = el('ul', { className: 'cc-ds-list', role: 'listbox', 'aria-label': t('mls.list'), dataset: { mlsList: '' } });
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { mlsNote: '' } });
    const say = (s) => { note.textContent = s; print(s); };
    const detail = el('div', { className: 'cc-ds-detail', dataset: { mlsDetail: '' } });
    const prev = el('div', { className: 'cc-mls-preview', role: 'group', 'aria-label': t('mls.preview'), dataset: { mlsPreview: '' } });
    const sub = el('div', { className: 'cc-ds-sub', hidden: true });
    const btn = (key, label, fn) => el('button', { type: 'button', className: 'btn-line btn-sm-cc' + (key === 'delete' ? ' btn-danger' : ''), dataset: { mlsAct: key }, onclick: () => fn() }, label);
    const manager = el('div', { className: 'cc-ds-body', dataset: { mlsPane: 'list' } });
    const form = el('div', { className: 'cc-ds-form', hidden: true, dataset: { mlsPane: 'modify' } });

    function render() {
      const rows = listStyles(doc);
      if (!rows.some((r) => r.name === sel)) sel = currentName(doc);
      list.replaceChildren(...rows.map((r) => {
        const li = el('li', { role: 'option', 'aria-selected': String(r.name === sel), tabIndex: 0, className: 'cc-ds-row' + (r.name === sel ? ' is-sel' : ''), dataset: { mlsName: r.name } },
          el('span', { className: 'cc-ds-name' }, r.name),
          r.current ? el('span', { className: 'cc-al-tag', dataset: { mlsCurrent: '' } }, t('mls.current')) : null,
          el('span', { className: 'cc-note' }, t('mls.uses', { n: r.uses })));
        li.addEventListener('click', () => { sel = r.name; render(); });
        li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = r.name; render(); } e.stopPropagation(); });
        return li;
      }));
      const F = fieldsOf(doc, sel) || {};
      prev.replaceChildren(previewSvg(doc, sel));
      prev.dataset.mlsPreviewOf = sel;
      detail.textContent = sel + ': ' + t('mls.f.asz') + ' ' + F.asz + ', ' + t('mls.f.h') + ' ' + F.h;
    }
    const after = (r, ok) => { if (r.error) say(why(r)); else if (ok) say(ok); render(); };

    function ask(label, value, go, extra = null) {
      const input = el('input', { type: 'text', className: 'cc-input', maxLength: 255, value, 'aria-label': label, dataset: { mlsInput: '' } });
      const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { mlsOk: '' } }, t('mls.ok'));
      const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc' }, t('mls.cancel'));
      const close = () => { sub.hidden = true; sub.replaceChildren(); };
      const run = () => { const v = input.value.trim(); if (!v) return; close(); go(v); };
      ok.addEventListener('click', run); cancel.addEventListener('click', close);
      input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); run(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
      sub.replaceChildren(el('label', {}, label), input, ...(extra ? [extra.label, extra.el] : []), ok, cancel);
      sub.hidden = false;
      input.focus(); input.select();
    }

    /** Modify: the style's fields in a second pane of this same dialog, on a working copy. */
    function modify(name) {
      if (name === STANDARD) { say(why({ error: 'standard' })); return; }
      const base = fieldsOf(doc, name);
      if (!base) { say(t('mls.err.missing')); return; }
      const w = { ...base };
      const row = (key, ctl) => el('div', { className: 'cc-pgrid-row cc-mls-row' }, el('label', { htmlFor: 'cc-mls-f-' + key }, t('mls.f.' + key)), ctl);
      const num = (key, min = 0) => { const i = el('input', { type: 'number', className: 'cc-input', id: 'cc-mls-f-' + key, min: String(min), step: 'any', value: String(w[key]), dataset: { mlsField: key } }); i.addEventListener('input', () => { const v = Number(i.value); if (Number.isFinite(v)) w[key] = v; }); return i; };
      const choice = (key, items) => { const s = el('select', { className: 'cc-select', id: 'cc-mls-f-' + key, dataset: { mlsField: key } }, ...items.map(([v, l]) => el('option', { value: String(v), selected: String(v) === String(w[key] ?? '') }, l))); s.addEventListener('change', () => { w[key] = s.value; }); return s; };
      const text = (key) => { const i = el('input', { type: 'text', className: 'cc-input', id: 'cc-mls-f-' + key, maxLength: 255, value: w[key] ?? '', dataset: { mlsField: key } }); i.addEventListener('input', () => { w[key] = i.value; }); return i; };
      const land = el('input', { type: 'checkbox', id: 'cc-mls-f-land', checked: !!w.land, dataset: { mlsField: 'land' } });
      land.addEventListener('change', () => { w.land = land.checked; });
      const styles = [...(doc.textStyles?.keys?.() || [])];
      const arrowItems = ARROWS.map((k) => [k, t('props.arrow.' + (k || 'closedfilled').toLowerCase())]);
      const lts = [['', t('mls.bylayer')], ...(linetypeNames ? linetypeNames(doc) : []).map((n) => [n, n])];
      const colorIn = el('input', { type: 'number', className: 'cc-input', id: 'cc-mls-f-color', min: '0', max: '257', step: '1', value: w.color === null ? '' : String(w.color), placeholder: t('mls.bylayer'), dataset: { mlsField: 'color' } });
      colorIn.addEventListener('input', () => { w.color = colorIn.value === '' ? null : Math.round(Number(colorIn.value)); });
      const lwIn = el('input', { type: 'number', className: 'cc-input', id: 'cc-mls-f-lw', min: '0', step: 'any', value: w.lw === null ? '' : String(w.lw), placeholder: t('mls.bylayer'), dataset: { mlsField: 'lw' } });
      lwIn.addEventListener('input', () => { w.lw = lwIn.value === '' ? null : Number(lwIn.value); });
      const ltSel = choice('lt', lts); ltSel.addEventListener('change', () => { w.lt = ltSel.value === '' ? null : ltSel.value; });
      const maxSel = choice('maxpts', [[0, t('mls.maxpts.none')], ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [n, String(n)])]); maxSel.addEventListener('change', () => { w.maxpts = Number(maxSel.value); });
      const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { mlsFormOk: '' } }, t('mls.ok'));
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { mlsFormCancel: '' } }, t('mls.cancel'));
      const back = () => { form.hidden = true; manager.hidden = false; form.replaceChildren(); render(); };
      ok.addEventListener('click', () => {
        const next = cleanStyle(w, base), patch = {};
        for (const k of Object.keys(next)) if (next[k] !== base[k]) patch[k] = next[k];
        const r = modifyStyle(doc, name, patch);
        back();
        after(r, r.changed ? t('mls.modified', { name, n: r.n }) : t('mls.unchanged', { name }));
      });
      no.addEventListener('click', back);
      form.replaceChildren(el('h3', { className: 'cc-h', dataset: { mlsFormTitle: '' } }, t('mls.modify.title', { name })),
        row('arrow', choice('arrow', arrowItems)), row('asz', num('asz')), row('land', land), row('dogleg', num('dogleg')), row('gap', num('gap')),
        row('tstyle', choice('tstyle', [[STANDARD, STANDARD], ...styles.filter((s) => s !== STANDARD).map((s) => [s, s])])), row('h', num('h', 0.0001)),
        row('content', choice('content', CONTENTS.map((k) => [k, t('mls.content.' + k)]))), row('block', text('block')), row('maxpts', maxSel),
        row('color', colorIn), row('lt', ltSel), row('lw', lwIn), el('p', { className: 'cc-note' }, t('mls.side.note')), el('div', { className: 'cc-ds-actions' }, ok, no));
      manager.hidden = true; form.hidden = false;
      form.querySelector('[data-mls-field="asz"]')?.focus();
    }

    const act = {
      current: () => after(setCurrent(doc, sel), t('mls.now_current', { name: sel })),
      new: () => {
        const start = el('select', { className: 'cc-select', id: 'cc-mls-start', dataset: { mlsStart: '' } }, ...listStyles(doc).map((r) => el('option', { value: r.name, selected: r.name === sel }, r.name)));
        ask(t('mls.new.name'), '', (name) => { const r = newFrom(doc, name, start.value); if (!r.error) sel = r.name; after(r, t('mls.made', { name })); }, { label: el('label', { htmlFor: 'cc-mls-start' }, t('mls.new.start')), el: start });
      },
      modify: () => modify(sel),
      rename: () => {
        if (sel === STANDARD) { say(why({ error: 'standard' })); return; }
        ask(t('mls.rename.name'), sel, (name) => { const r = renameStyle(doc, sel, name); if (!r.error) sel = r.name; after(r, t('mls.renamed', { name })); });
      },
      delete: () => { const r = deleteStyle(doc, sel); after(r, t('mls.deleted', { name: sel })); },
    };
    const actions = el('div', { className: 'cc-ds-actions' },
      btn('current', t('mls.act.current'), act.current), btn('new', t('mls.act.new'), act.new), btn('modify', t('mls.act.modify'), act.modify),
      btn('rename', t('mls.act.rename'), act.rename), btn('delete', t('mls.act.delete'), act.delete));
    manager.append(list, prev, detail, actions, sub, note);
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-dsdlg', 'aria-labelledby': 'cc-mls-title', dataset: { mleaderStyles: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-mls-title' }, t('mls.title'))),
      manager, form,
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { mlsClose: '' }, onclick: () => dlg.close() }, t('mls.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
  });
}
