/* SPDX-License-Identifier: Apache-2.0 */
/**
 * kind-layers-ui.js — Settings › Drawing › Layer by kind (MW.71) and the KINDLAYER command. One row per kind of new object: a
 * layer name (empty = Current layer, the start value), with the drawing's layers offered and a typed new name allowed, and a
 * tick "Not printed" for the layer made for it. A change is one undo step and counts as a change of the drawing.
 */
import { KINDS, cleanKindLayers } from './kind-layers.js';

/** The table after one kind's layer is set (name '' or null: back to Current layer). */
export function withKind(table, kind, name, notPrinted) {
  const t = { ...(table || {}) };
  const n = String(name ?? '').trim();
  if (!n) delete t[kind]; else t[kind] = { layer: n, ...(notPrinted ? { plot: false } : {}) };
  return cleanKindLayers(t);
}

export function setKindTable(doc, kind, name, notPrinted) {
  const next = withKind(doc.meta.kindLayers, kind, name, notPrinted);
  if (name && String(name).trim() && !(next && next[kind])) return false;   // a name the file format would refuse
  doc.change('KINDLAYERS', () => doc.setMeta({ kindLayers: next || undefined }));
  return true;
}

export function mountKindLayersUi({ settingsDlg, doc, t, el = document.createElement.bind(document) }) {
  if (!settingsDlg) return null;
  const fs = settingsDlg.querySelector('[data-cc-kindlayers]');   // the empty fieldset in settings.inc (its group is "drawing")
  if (!fs) return null;
  const dl = el('datalist'); dl.id = 'ccKindLayersList'; fs.append(dl);
  const rows = {};
  for (const k of KINDS) {
    const row = el('div'); row.className = 'cc-kl-row'; row.dataset.kind = k; row.style.cssText = 'display:grid;grid-template-columns:11em 16em auto;gap:.5em;align-items:center;margin:.2em 0';
    const lab = el('label'); lab.textContent = t('kindlayers.kind.' + k); lab.htmlFor = 'ccKL_' + k;
    const inp = el('input'); inp.className = 'field-cc'; inp.type = 'text'; inp.id = 'ccKL_' + k; inp.setAttribute('list', dl.id); inp.maxLength = 255; inp.placeholder = t('kindlayers.current'); inp.dataset.kind = k; inp.autocomplete = 'off';
    const np = el('input'); np.type = 'checkbox'; np.id = 'ccKLnp_' + k; np.dataset.kind = k; np.title = t('kindlayers.noprint.title');
    const npl = el('label'); npl.htmlFor = np.id; npl.append(np, ' ' + t('kindlayers.noprint'));
    row.append(lab, inp, npl); fs.append(row); rows[k] = { inp, np };
  }
  const hint = el('p'); hint.className = 'shell-hint-text'; hint.textContent = t('kindlayers.hint'); fs.append(hint);
  const refresh = () => {
    dl.replaceChildren(...[...doc.layers.keys()].map((n) => { const o = el('option'); o.value = n; return o; }));
    for (const k of KINDS) {
      const e = doc.meta.kindLayers?.[k];
      if (document.activeElement !== rows[k].inp) rows[k].inp.value = e?.layer ?? '';
      rows[k].np.checked = e?.plot === false;
    }
  };
  fs.addEventListener('change', (ev) => {
    const k = ev.target.dataset?.kind; if (!k) return;
    const ok = setKindTable(doc, k, rows[k].inp.value, rows[k].np.checked);
    if (!ok) rows[k].inp.value = doc.meta.kindLayers?.[k]?.layer ?? '';
    refresh();
  });
  doc.on(() => refresh());
  refresh();
  return { fieldset: fs, refresh };
}
