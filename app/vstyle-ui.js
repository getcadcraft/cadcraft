/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vstyle-ui.js — MW.1373: the Visual styles manager. The list at the left, the picked style's settings at the right, and a sample of a
 * box, a cylinder and a sphere drawn by the software renderer the sheets use. The ready styles are shown locked.
 *
 *   installVstyleManager({ root, doc, host, el, t, print, focusCommandLine, pickFile }) → sets host.vstyleManager() → Promise<void>
 */
import { READY, READY_KEYS, FACES, COLOR_BY, stylesOf, userKey, isUserKey, recordOf, cleanName, freeName, putStyle, renameStyle, deleteStyle, setCurrent, bringIn, toFile, fromFile, MAX_STYLES } from './vstyles.js';
import { keyLabel, shownKey } from './vstyle-cmd.js';
import { styledLines, lookOf, vectorOnly, cssOf } from './vstyle-draw.js';
import { viewPicture } from './viewport3d-draw.js';
import { linetypeNames } from './linetypes.js';
import { Model3D, makeBox, makeCylinder } from './model3d.js';
import { addPolygon } from './m3d/model.js';
import { ident } from './m3d/vec.js';

/** A box, a cylinder and a sphere (meters), a box behind the first so that covered edges show. */
export function sampleModel() {
  const m = new Model3D(null);
  makeBox(m, [0, 0], [1, 1], 0, 1);
  makeBox(m, [0.4, 1.4], [1.4, 2.4], 0, 1.2);
  makeCylinder(m, [2.2, 0.6], 0.55, 0, 1.3);
  const d = m.newDef('group', m.uniqueName('Sphere')), R = 0.6, NU = 24, NV = 12;
  const at = (i, j) => { const a = (i / NU) * 2 * Math.PI, b = (j / NV - 0.5) * Math.PI; return [2.4 + R * Math.cos(b) * Math.cos(a), 2.2 + R * Math.cos(b) * Math.sin(a), R + R * Math.sin(b)]; };
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].filter((p, n, all) => all.findIndex((o) => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < 1e-9) === n);
    if (q.length >= 3) addPolygon(d, q);
  }
  for (const e of d.edges.values()) e.soft = true;
  m.place(m.root, d.id, ident());
  return m;
}

export function installVstyleManager({ root, doc, host, el, t, print, focusCommandLine, pickFile }) {
  let open = null, sample = null;
  host.vstyleManager = () => {
    if (open) return open;
    let done;
    open = new Promise((r) => { done = r; });
    let sel = shownKey(doc, host);
    const note = el('p', { className: 'cc-note cc-lm-note', role: 'status', 'aria-live': 'polite', dataset: { vsNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const list = el('div', { className: 'cc-ls-list', role: 'listbox', 'aria-label': t('vstyle.title'), dataset: { vsList: '' } });
    const form = el('div', { className: 'cc-ls-form', dataset: { vsForm: '' } });
    const cv = el('canvas', { className: 'cc-vs-sample', width: 360, height: 240, role: 'img', 'aria-label': t('vstyle.sample'), dataset: { vsSample: '' } });
    const name = el('input', { type: 'text', className: 'cc-input', maxLength: 64, autocomplete: 'off', 'aria-label': t('vstyle.name'), dataset: { vsName: '' } });
    const btn = (label, data, fn, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { [data]: '' }, onclick: fn }, label);

    const drawSample = (r) => {
      sample ||= sampleModel();
      const g = cv.getContext('2d'), css = getComputedStyle(root), ink = css.getPropertyValue('--ink').trim() || '#17202b';
      const paper = r.background === 'drawing' ? (css.getPropertyValue('--sheet').trim() || '#ffffff') : r.background;
      g.fillStyle = paper; g.fillRect(0, 0, cv.width, cv.height);
      // paper units = canvas pixels (y up): one meter is 78 of them
      const vp = { type: 'viewport', view: 'custom', vdir: [-0.55, -0.72, 0.42], vup: [0, 0, 1], x: 180, y: 120, s: 74, cx: 1.45, cy: 1.35, cz: 0.6 };
      if (!vectorOnly(r)) {
        const look = lookOf(doc, sample, r);
        const pic = viewPicture(sample, vp, 1, { box: { x0: 0, y0: 0, x1: cv.width, y1: cv.height }, pxPerUnit: 1, look });
        if (pic) {
          const c2 = el('canvas', { width: pic.w, height: pic.h }), x = c2.getContext('2d'), im = x.createImageData(pic.w, pic.h);
          for (let i = 0; i < pic.w * pic.h; i++) { im.data.set([pic.rgb[i * 3], pic.rgb[i * 3 + 1], pic.rgb[i * 3 + 2], pic.alpha[i]], i * 4); }
          x.putImageData(im, 0, 0); g.drawImage(c2, 0, 0);
        }
      } else if (r.faces === 'flat') { /* paper faces: nothing to paint */ }
      for (const pen of styledLines(doc, sample, vp, 1, r)) {
        g.strokeStyle = cssOf(pen.color, ink); g.lineWidth = Math.max(1, r.edgeWidth); g.beginPath();
        // dashes of a linetype are in drawing units: far too short at this size, so the hidden lines of the sample are dashed by the canvas
        g.setLineDash([]);
        for (const s of pen.segs) { g.moveTo(s[0], cv.height - s[1]); g.lineTo(s[2], cv.height - s[3]); }
        g.stroke();
      }
    };

    const pick = (key) => { sel = key; render(); };
    const record = () => recordOf(doc, sel) || READY.edges;
    const change = (patch) => {
      if (!isUserKey(sel)) return;
      const r = putStyle(doc, { ...record(), ...patch });
      if (r) render(true);
    };

    const row = (label, ...kids) => el('label', { className: 'cc-lf-field' }, el('span', {}, label), ...kids);
    const select = (key, values, labelOf, r, locked, apply) => {
      const s = el('select', { className: 'cc-select', disabled: locked, dataset: { vsField: key } }, ...values.map((v) => el('option', { value: v }, labelOf(v))));
      s.value = String(apply ? apply.get(r) : r[key]);
      s.addEventListener('change', () => (apply ? apply.set(s.value) : change({ [key]: s.value })));
      return s;
    };
    const color = (key, r, locked, words) => {
      const special = words.includes(r[key]);
      const s = el('select', { className: 'cc-select', disabled: locked, dataset: { vsField: key + 'Kind' } }, ...words.map((w) => el('option', { value: w }, t('vstyle.color.' + w))), el('option', { value: '#' }, t('vstyle.color.pick')));
      s.value = special ? r[key] : '#';
      const c = el('input', { type: 'color', className: 'cc-vs-color', disabled: locked, value: special ? '#808080' : r[key], 'aria-label': t('vstyle.color.pick'), hidden: special, dataset: { vsField: key } });
      s.addEventListener('change', () => change({ [key]: s.value === '#' ? c.value : s.value }));
      c.addEventListener('change', () => change({ [key]: c.value }));
      return el('span', { className: 'cc-vs-pair' }, s, c);
    };
    const check = (label, on, locked, data, fn) => {
      const cb = el('input', { type: 'checkbox', checked: on, disabled: locked, dataset: { vsField: data } });
      cb.addEventListener('change', () => fn(cb.checked));
      return el('label', { className: 'cc-ls-prop' }, cb, ' ', label);
    };
    const number = (key, r, locked, min, max, step) => {
      const i = el('input', { type: 'number', className: 'cc-input', min, max, step, value: r[key], disabled: locked, dataset: { vsField: key } });
      i.addEventListener('change', () => change({ [key]: i.value }));
      return i;
    };

    function render(keepNote = false) {
      const keys = [...READY_KEYS, ...stylesOf(doc).map((s) => userKey(s.name))];
      if (!keys.includes(sel)) sel = shownKey(doc, host);
      if (!keys.includes(sel)) sel = 'edges';
      const cur = shownKey(doc, host), r = record(), locked = !isUserKey(sel);
      list.replaceChildren(...keys.map((k) => el('button', { type: 'button', role: 'option', className: 'cc-vs-item', 'aria-selected': String(k === sel), dataset: { vsKey: k }, onclick: () => pick(k) },
        keyLabel(k) + (isUserKey(k) ? '' : ' ' + t('vstyle.ready')) + (k === cur ? ' ' + t('vstyle.iscurrent') : ''))));
      const edge = (k) => check(t('vstyle.edges.' + k), r.edges[k], locked, 'edges.' + k, (on) => change({ edges: { ...record().edges, [k]: on } }));
      form.replaceChildren(
        row(t('vstyle.faces'), select('faces', FACES, (v) => t('vstyle.faces.' + v), r, locked)),
        row(t('vstyle.facecolor'), select('faceColor', COLOR_BY, (v) => t('vstyle.by.' + v), r, locked)),
        row(t('vstyle.onecolor'), color('oneColor', r, locked, ['background', 'ink'])),
        row(t('vstyle.opacity'), number('opacity', r, locked, 0.1, 1, 0.1)),
        el('fieldset', { className: 'cc-ls-restore' }, el('legend', { className: 'cc-note' }, t('vstyle.edges')), edge('outline'), edge('creases'), edge('facets')),
        row(t('vstyle.edgecolor'), select('edgeColor', COLOR_BY, (v) => t('vstyle.by.' + v), r, locked)),
        row(t('vstyle.edgeonecolor'), color('edgeOneColor', r, locked, ['ink'])),
        row(t('vstyle.edgewidth'), number('edgeWidth', r, locked, 1, 8, 1)),
        check(t('vstyle.hidden'), r.hidden === 'show', locked, 'hidden', (on) => change({ hidden: on ? 'show' : 'off' })),
        row(t('vstyle.hiddencolor'), color('hiddenColor', r, locked, ['ink'])),
        row(t('vstyle.hiddenlt'), select('hiddenLinetype', linetypeNames(doc).some((n) => n.toUpperCase() === r.hiddenLinetype.toUpperCase()) ? linetypeNames(doc).map((n) => (n.toUpperCase() === r.hiddenLinetype.toUpperCase() ? r.hiddenLinetype : n)) : [r.hiddenLinetype, ...linetypeNames(doc)], (v) => v, r, locked)),
        row(t('vstyle.background'), color('background', r, locked, ['drawing'])),
        check(t('vstyle.light'), r.light, locked, 'light', (on) => change({ light: on })));
      name.value = isUserKey(sel) ? sel.slice(2) : '';
      bRename.disabled = bDelete.disabled = locked;
      if (!keepNote) note.textContent = locked ? t('vstyle.locked') : '';
      drawSample(r);
    }

    const newName = () => cleanName(name.value);
    const bNew = btn(t('vstyle.new'), 'vsNew', () => {
      const typed = newName();
      const nm = typed && !(isUserKey(sel) && typed === sel.slice(2)) ? freeName(doc, typed) : freeName(doc, isUserKey(sel) ? sel.slice(2) : t('vstyle.newname'));
      const r = putStyle(doc, { ...record(), name: nm });
      if (!r) { say(t('vstyle.full', { n: MAX_STYLES })); return; }
      sel = userKey(r.name); render(); say(t('vstyle.made', { name: r.name }));
    }, 'btn-plot');
    const bRename = btn(t('vstyle.rename'), 'vsRename', () => {
      const old = sel.slice(2), nm = newName();
      if (!nm || !renameStyle(doc, old, nm)) { say(t('vstyle.badname')); return; }
      if (host.ws3d?.styleKey === userKey(old)) host.ws3d.setStyle(userKey(nm));
      sel = userKey(nm); render(true); say(t('vstyle.renamed', { name: nm }));
    });
    let armed = '';
    const next = el('select', { className: 'cc-select', 'aria-label': t('vstyle.nextone'), hidden: true, dataset: { vsNext: '' } });
    const bDelete = btn(t('vstyle.delete'), 'vsDelete', () => {
      const nm = sel.slice(2), isCur = shownKey(doc, host) === sel;
      if (isCur && (next.hidden || armed !== sel)) {   // the current one: another has to be chosen first
        armed = sel;
        next.replaceChildren(...[...READY_KEYS, ...stylesOf(doc).map((s) => userKey(s.name))].filter((k) => k !== sel).map((k) => el('option', { value: k }, keyLabel(k))));
        next.value = 'edges'; next.hidden = false; say(t('vstyle.needother')); return;
      }
      if (isCur) setCurrent(doc, sel);
      const other = isCur ? next.value : '';
      if (!deleteStyle(doc, nm, other)) return;
      if (other) host.ws3d?.setStyle(other);
      next.hidden = true; sel = other || shownKey(doc, host); render(true); say(t('vstyle.deleted', { name: nm }));
    });
    const bCurrent = btn(t('vstyle.setcurrent'), 'vsCurrent', () => {
      setCurrent(doc, sel); host.ws3d?.setStyle(sel); render(true); say(t('cmd3d.vscurrent.set', { style: keyLabel(sel) }));
    });
    const bIn = btn(t('vstyle.bringin'), 'vsBringin', async () => {
      const file = await pickFile('.dwg,.dxf,.json');
      if (!file) return;
      try {
        let styles;
        if (/\.json$/i.test(file.name)) styles = fromFile(await file.text());
        else {
          const { readDrawingBytes } = await import('./agents.js');
          const { drawing } = await readDrawingBytes(new Uint8Array(await file.arrayBuffer()), file.name);
          styles = (drawing.meta?.classes?.visualStyles || drawing.classes?.visualStyles || drawing.meta?.visualStyles)?.list || [];
        }
        const n = styles ? bringIn(doc, styles) : 0;
        render(true); say(n ? t('vstyle.brought', { n, name: file.name }) : t('vstyle.nonein', { name: file.name }));
      } catch (e) { say(t('vstyle.badfile', { name: file.name, why: String(e?.message || e).slice(0, 160) })); }
    });
    const bOut = btn(t('vstyle.savefile'), 'vsSavefile', () => {
      const styles = stylesOf(doc);
      if (!styles.length) { say(t('vstyle.nothing')); return; }
      const fname = 'visual-styles.json';
      host.saveBlob?.(fname, toFile(styles), 'application/json');
      say(t('vstyle.savedfile', { n: styles.length, name: fname }));
    });

    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-lsdlg cc-vsdlg', 'aria-labelledby': 'cc-vs-title', dataset: { visualStyles: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-vs-title' }, t('vstyle.title'))),
      el('div', { className: 'cc-lm-body cc-vs-body' },
        el('div', { className: 'cc-vs-left' }, list, cv,
          el('label', { className: 'cc-lf-field' }, el('span', {}, t('vstyle.name')), name),
          el('div', { className: 'cc-lf-actions' }, bNew, bRename, bDelete, next, bCurrent),
          el('div', { className: 'cc-lf-actions' }, bIn, bOut), note),
        form),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('span', { className: 'cc-note' }, t('vstyle.hint')), btn(t('vstyle.close'), 'vsClose', () => dlg.close())));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    let queued = false;
    const off = doc.on((kind) => {
      if (kind !== 'change' && kind !== 'load') return;
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; if (dlg.open) render(true); });
    });
    dlg.addEventListener('close', () => { off(); open = null; dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
    list.querySelector('[aria-selected="true"]')?.focus();
    return open;
  };
}
