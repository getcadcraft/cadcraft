/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fcf-ui.js — the Tolerance dialog (MW.1342; command TOLERANCE, double-click on a frame): two frame rows (characteristic symbol,
 * two tolerances, three datums), the projected tolerance zone with its height, the datum identifier and a live preview.
 *
 *   installFcfUi({ root, host, el, t, doc, focusCommandLine })
 *     sets host.toleranceDialog(s) → Promise<string | null>: the content in the form DXF keeps, or null on Cancel
 */
import { parseFcf, formatFcf, emptyLine, lineIsEmpty, fcfGeometry, fcfLayout, fcfStyle, FIGURES, CHARACTERISTICS, CONDITIONS } from './fcf.js';

const SVG = 'http://www.w3.org/2000/svg';
const node = (name, attrs) => { const n = document.createElementNS(SVG, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };

/** One of our symbol figures as an icon. */
export function symbolIcon(name, size = 20) {
  const svg = node('svg', { viewBox: '-0.65 -0.65 1.3 1.3', width: size, height: size, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 0.08 });
  for (const f of FIGURES[name] || []) {
    if (f[0] === 'L') svg.append(node('polyline', { points: f.slice(1).reduce((a, v, i, l) => (i % 2 ? a : [...a, v + ',' + -l[i + 1]]), []).join(' ') }));
    else if (f[0] === 'C') svg.append(node('circle', { cx: f[1], cy: -f[2], r: f[3] }));
    else {
      const [, x, y, r, a0, a1] = f, pt = (a) => (x + r * Math.cos(a)) + ' ' + -(y + r * Math.sin(a));
      svg.append(node('path', { d: 'M ' + pt(a0) + ' A ' + r + ' ' + r + ' 0 ' + (a1 - a0 > Math.PI + 1e-9 ? 1 : 0) + ' 0 ' + pt(a1) }));
    }
  }
  return svg;
}

/** The frame as the drawing will show it, as an SVG. */
export function previewSvg(s) {
  const e = { type: 'tolerance', x: 0, y: 0, s, st: fcfStyle({}) };
  const L = fcfLayout(e), pad = L.h / 2, w = Math.max(L.w, L.h * 8);
  const svg = node('svg', { viewBox: `${-pad} ${-L.up - pad} ${w + 2 * pad} ${L.up + L.down + 2 * pad}`, preserveAspectRatio: 'xMinYMid meet', class: 'cc-fcf-svg', role: 'img', fill: 'none', stroke: 'currentColor', 'stroke-width': L.h / 14 });
  for (const p of fcfGeometry(e)) {
    if (p.type === 'line') svg.append(node('line', { x1: p.x1, y1: -p.y1, x2: p.x2, y2: -p.y2 }));
    else if (p.type === 'circle') svg.append(node('circle', { cx: p.cx, cy: -p.cy, r: p.r }));
    else if (p.type === 'arc') {
      const pt = (a) => (p.cx + p.r * Math.cos(a)) + ' ' + -(p.cy + p.r * Math.sin(a));
      svg.append(node('path', { d: 'M ' + pt(p.a0) + ' A ' + p.r + ' ' + p.r + ' 0 ' + (p.a1 - p.a0 > Math.PI + 1e-9 ? 1 : 0) + ' 0 ' + pt(p.a1) }));
    } else if (p.type === 'text') {
      const n = node('text', { x: p.x, y: -p.y + p.h * 0.36, 'font-size': p.h * 1.3, fill: 'currentColor', stroke: 'none' });
      n.textContent = p.s;
      svg.append(n);
    }
  }
  return svg;
}

export function installFcfUi({ root, host, el, t, focusCommandLine }) {
  host.toleranceDialog = (s = '') => new Promise((done) => {
    const model = parseFcf(s);
    const lines = [0, 1].map((i) => model.lines[i] || emptyLine());
    const extraLines = model.lines.slice(2);   // more rows than the dialog shows are kept as they are
    let result = null;

    const preview = el('div', { className: 'cc-fcf-preview', role: 'group', 'aria-label': t('tol.preview'), dataset: { tolPreview: '' } });
    const current = () => formatFcf({ ...model, lines: [...lines.filter((l) => l.n !== undefined || !lineIsEmpty(l)).filter((l) => !lineIsEmpty(l)), ...extraLines] });
    const render = () => { const v = current(); preview.replaceChildren(v ? previewSvg(v) : el('p', { className: 'cc-note' }, t('tol.empty'))); preview.dataset.tolString = v; ok.disabled = !v; };

    const input = (label, value, set, key, size = 6) => {
      const n = el('input', { type: 'text', className: 'cc-input cc-fcf-in', size, maxLength: 64, value, 'aria-label': label, autocomplete: 'off', spellcheck: false, dataset: { tol: key } });
      n.addEventListener('input', () => { set(n.value); render(); });
      return n;
    };
    const condition = (label, value, set, key) => {
      const n = el('select', { className: 'cc-input cc-fcf-cond', 'aria-label': label, dataset: { tol: key } },
        ...['', ...CONDITIONS].map((c) => el('option', { value: c }, c ? t('tol.cond.' + c) : t('tol.cond.none'))));
      n.value = value;
      n.addEventListener('change', () => { set(n.value); render(); });
      return n;
    };
    const check = (label, value, set, key, icon) => {
      const box = el('input', { type: 'checkbox', checked: value, 'aria-label': label, dataset: { tol: key } });
      box.addEventListener('change', () => { set(box.checked); render(); });
      return el('label', { className: 'cc-fcf-check' }, box, icon || label);
    };

    // the symbol picker: one grid, filled for the row that asked
    let picking = 0;
    const symBtns = [];
    const showSymbol = (i) => {
      const c = lines[i].symbol;
      symBtns[i].replaceChildren(c ? symbolIcon(c, 22) : el('span', {}, '—'));
      symBtns[i].setAttribute('aria-label', t('tol.symbol', { n: i + 1 }) + ': ' + (c ? t('tol.sym.' + c) : t('tol.sym.none')));
    };
    const picker = el('div', { className: 'cc-fcf-picker', role: 'group', 'aria-label': t('tol.pick'), hidden: true, dataset: { tolPicker: '' } },
      ...['', ...CHARACTERISTICS].map((c) => el('button', {
        type: 'button', className: 'btn-line btn-sm-cc cc-fcf-pick', dataset: { tolSym: c || 'none' },
        onclick: () => { lines[picking].symbol = c; showSymbol(picking); picker.hidden = true; symBtns[picking].setAttribute('aria-expanded', 'false'); symBtns[picking].focus(); render(); },
      }, c ? symbolIcon(c, 22) : el('span', {}, '—'), el('span', {}, t(c ? 'tol.sym.' + c : 'tol.sym.none')))));

    const row = (i) => {
      const l = lines[i], name = (k) => t('tol.row', { n: i + 1 }) + ' ' + t(k);
      symBtns[i] = el('button', { type: 'button', className: 'btn-line btn-sm-cc cc-fcf-symbtn', 'aria-expanded': 'false', dataset: { tol: 'symbol' + (i + 1) },
        onclick: () => { const open = picker.hidden || picking !== i; picking = i; picker.hidden = !open; symBtns.forEach((b, k) => b.setAttribute('aria-expanded', String(open && k === i))); } });
      showSymbol(i);
      const tol = (k, label) => el('fieldset', { className: 'cc-fcf-group' }, el('legend', {}, t(label)),
        check(name(label) + ' ' + t('tol.dia'), l[k].dia, (v) => { l[k].dia = v; }, k + 'dia' + (i + 1), symbolIcon('n', 18)),
        input(name(label), l[k].value, (v) => { l[k].value = v; }, k + 'v' + (i + 1), 7),
        condition(name(label) + ' ' + t('tol.cond'), l[k].cond, (v) => { l[k].cond = v; }, k + 'c' + (i + 1)));
      const datum = (k, label) => el('fieldset', { className: 'cc-fcf-group' }, el('legend', {}, t(label)),
        input(name(label), l[k].ref, (v) => { l[k].ref = v; }, k + 'r' + (i + 1), 3),
        condition(name(label) + ' ' + t('tol.cond'), l[k].cond, (v) => { l[k].cond = v; }, k + 'c' + (i + 1)));
      return el('div', { className: 'cc-fcf-row', dataset: { tolRow: String(i + 1) } },
        el('fieldset', { className: 'cc-fcf-group' }, el('legend', {}, t('tol.symbol.head')), symBtns[i]),
        tol('tol1', 'tol.tol1'), tol('tol2', 'tol.tol2'), datum('datum1', 'tol.datum1'), datum('datum2', 'tol.datum2'), datum('datum3', 'tol.datum3'));
    };

    const third = el('div', { className: 'cc-fcf-row' },
      el('label', { className: 'cc-fcf-group' }, el('span', {}, t('tol.height')), input(t('tol.height'), model.height, (v) => { model.height = v; }, 'height', 7)),
      el('div', { className: 'cc-fcf-group' }, check(t('tol.projected'), model.projected, (v) => { model.projected = v; }, 'projected')),
      el('label', { className: 'cc-fcf-group' }, el('span', {}, t('tol.datumid')), input(t('tol.datumid'), model.datumId, (v) => { model.datumId = v; }, 'datumid', 7)));

    const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { tolOk: '' } }, t('tol.ok'));
    const form = el('form', { className: 'cc-fcf-body' }, row(0), row(1), picker, third, preview,
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, ok, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { tolCancel: '' }, onclick: () => dlg.close() }, t('tol.cancel'))));
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = current(); if (!v) return; result = v; dlg.close(); });
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-fcfdlg', 'aria-labelledby': 'cc-fcf-title', dataset: { toleranceDialog: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-fcf-title' }, t('tol.title'))), form);
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(result); });
    render();
    root.append(dlg);
    dlg.showModal();
  });
}
