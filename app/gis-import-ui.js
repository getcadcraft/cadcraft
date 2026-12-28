/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gis-import-ui.js — the dialog of GISIMPORT (0.12 ORS2.3, lane pack): pick a shapefile set or a GeoJSON file, say which coordinate
 * system the drawing uses and at what scale, which field makes the layers and which fields go along as attributes, and see what will be
 * made before it is. The rules are gis-import.js. Test hooks: dialog[data-gis-import] with [data-gis-file] [data-gis-files] [data-gis-target]
 * [data-gis-pick] [data-gis-scale] [data-gis-layerby] [data-gis-prefix] [data-gis-attrs] [data-gis-field] [data-gis-sum] [data-gis-go] [data-gis-cancel].
 *
 *   const api = installGisImportUi({ root, el, t, doc, print, view, focusCommandLine }); await api.open(files?)   // files [{ name, data }] skips the file dialog
 */
import { readGisFiles, fieldsOf, defaultOptions, planImport, applyImport, unitScaleFor } from './gis-import.js';

export function installGisImportUi({ root, el, t, doc, print, view = null, focusCommandLine = () => {} }) {
  const crsLib = () => import('./crs.js');

  async function pickFiles() {
    return new Promise((resolve) => {
      const i = el('input', { type: 'file', multiple: true, accept: '.shp,.dbf,.prj,.shx,.cpg,.zip,.geojson,.json,.gpkg' });
      i.addEventListener('change', async () => resolve(await Promise.all([...i.files].map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })))));
      i.addEventListener('cancel', () => resolve([]));
      i.click();
    });
  }

  async function open(given = null) {
    const files = given || await pickFiles();
    if (!files.length) { print(t('gisimp.nofile')); return null; }
    const C = await crsLib();
    if (!C.catalogLoaded()) await C.loadCatalog();
    print(t('gisimp.reading', { n: files.length }));
    const { sources, notes } = await readGisFiles(files);
    for (const n of notes) print('  ' + n);
    if (!sources.length) return null;
    const fields = fieldsOf(sources);
    const opts = defaultOptions(sources, doc);
    let chosen = null;   // a crs picked in the dialog (state.crs shape)

    const sysName = (s) => (s.src.kind === 'wgs84' ? t('gisimp.src.wgs84') : s.src.kind === 'crs' ? s.src.name : s.src.kind === 'bad' ? t('gisimp.src.bad.short') : t('gisimp.src.none.short'));
    const list = el('ul', { className: 'cc-note', dataset: { gisFiles: '' } },
      ...sources.map((s) => el('li', {}, t('gisimp.file.row', { file: s.file, n: s.layers.reduce((a, l) => a + (l.features?.length || 0), 0), kind: s.layers.map((l) => ({ pt: t('gisimp.kind.pt'), ln: t('gisimp.kind.ln'), pg: t('gisimp.kind.pg') })[l.geom]).join(', '), system: sysName(s) }))));
    const needsTarget = sources.some((s) => s.src.kind === 'wgs84' || s.src.geographic);

    const targetText = el('span', { className: 'cc-note', dataset: { gisTarget: '' } });
    const keep = el('input', { type: 'radio', name: 'cc-gis-sys', id: 'cc-gis-keep', checked: !needsTarget, disabled: needsTarget });
    const conv = el('input', { type: 'radio', name: 'cc-gis-sys', id: 'cc-gis-conv', checked: needsTarget });
    const pick = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gisPick: '' } }, t('gisimp.pick'));
    const scale = el('input', { type: 'number', className: 'cc-input', id: 'cc-gis-scale', step: 'any', min: '0', value: String(+opts.scale.toPrecision(12)), dataset: { gisScale: '' } });
    const layerBy = el('select', { className: 'cc-select', id: 'cc-gis-layerby', dataset: { gisLayerby: '' } },
      el('option', { value: '' }, t('gisimp.layers.file')), ...fields.map((f) => el('option', { value: f.name }, t('gisimp.layers.field', { field: f.name }))));
    const prefix = el('input', { type: 'text', className: 'cc-input', id: 'cc-gis-prefix', dataset: { gisPrefix: '' }, placeholder: t('gisimp.prefix.hint') });
    const attrs = el('select', { className: 'cc-select', id: 'cc-gis-attrs', dataset: { gisAttrs: '' } },
      el('option', { value: 'xdata' }, t('gisimp.attrs.xdata')), el('option', { value: 'block' }, t('gisimp.attrs.block')), el('option', { value: 'both' }, t('gisimp.attrs.both')), el('option', { value: 'none' }, t('gisimp.attrs.none')));
    const boxes = fields.map((f) => el('label', { className: 'cc-note' }, el('input', { type: 'checkbox', checked: true, dataset: { gisField: f.name } }), ' ' + f.name));
    const fieldBox = el('div', { className: 'cc-gis-fields', style: 'max-height:9rem;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(10rem,1fr));gap:.15rem .75rem' }, ...(boxes.length ? boxes : [el('span', { className: 'cc-note' }, t('gisimp.fields.none'))]));
    const sum = el('p', { className: 'cc-note', 'aria-live': 'polite', dataset: { gisSum: '' } });
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { gisGo: '' } }, t('gisimp.go'));
    const row = (label, ...kids) => el('div', { className: 'cc-row', style: 'margin:.35rem 0;flex-wrap:wrap' }, el('span', { style: 'min-width:9rem' }, label), ...kids);

    const options = () => {
      const o = { ...opts, target: conv.checked && chosen ? chosen : null, scale: parseFloat(scale.value) > 0 ? parseFloat(scale.value) : opts.scale, layerBy: layerBy.value || null, prefix: prefix.value, attrs: attrs.value,
        fields: fields.length ? boxes.map((b) => b.querySelector('input')).filter((i) => i.checked).map((i) => i.dataset.gisField) : null };
      return o;
    };
    let plan = null;
    const refresh = () => {
      try { plan = planImport(sources, options()); } catch (e) { plan = null; sum.textContent = String(e.message || e); go.disabled = true; return; }
      targetText.textContent = chosen ? t('gisimp.target.is', { name: chosen.name, code: chosen.code ?? '' }) : t('gisimp.target.none');
      if (plan.needTarget) { sum.textContent = t('gisimp.needtarget.dialog'); go.disabled = true; return; }
      const c = plan.counts;
      sum.textContent = t('gisimp.sum', { points: c.points, lines: c.lines, areas: c.areas, layers: plan.layers.size });
      go.disabled = !plan.items.length;
    };

    const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-gis-h', dataset: { gisImport: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-gis-h' }, t('gisimp.title'))),
      el('div', { className: 'cc-ask-text' },
        list,
        row(t('gisimp.sys'), el('label', {}, keep, ' ' + t('gisimp.sys.keep')), el('label', {}, conv, ' ' + t('gisimp.sys.conv')), pick, targetText),
        row(t('gisimp.scale'), scale, el('span', { className: 'cc-note' }, t('gisimp.scale.hint'))),
        row(t('gisimp.layers'), layerBy, prefix),
        row(t('gisimp.attrs'), attrs),
        el('div', { style: 'margin:.35rem 0' }, el('span', { className: 'cc-note' }, t('gisimp.fields')), fieldBox),   // i18n-ignore (CSS)  cmp-integration
        sum),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gisCancel: '' } }, t('gisimp.cancel')), go));

    return new Promise((done) => {
      let result = null;
      pick.addEventListener('click', async () => {
        const D = await import('./crs-pick-dialog.js');
        const mid = sources[0] && firstLonLat(sources[0]);
        const d = await D.openCrsDialog({ title: t('gisimp.pick.title'), intro: t('gisimp.pick.intro'), near: mid, projectedOnly: true, root, onPick: (c) => { chosen = c; } });
        d.addEventListener('close', () => {
          if (chosen) { conv.checked = true; scale.value = String(+unitScaleFor(chosen.unit, doc).toPrecision(12)); }
          refresh();
        }, { once: true });
      });
      dlg.addEventListener('change', refresh);
      dlg.addEventListener('input', refresh);
      dlg.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-gis-cancel]');
        if (b) dlg.close();
      });
      go.addEventListener('click', () => {
        if (!plan || plan.needTarget || !plan.items.length) return;
        const r = applyImport(doc, plan);
        result = { plan, ...r };
        print(t('gisimp.done', { n: r.added, layers: r.layers, blocks: r.blocks }));
        for (const n of plan.notes) print('  ' + n);
        dlg.close();
        if (plan.bounds && view?.fit) view.fit(plan.bounds);
      });
      dlg.addEventListener('keydown', (e) => e.stopPropagation());
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(result); });
      root.append(dlg);
      refresh();
      dlg.showModal();
    });
  }
  return { open };
}

function firstLonLat(source) {
  for (const l of source.layers) for (const f of l.features || []) {
    const g = f.g; if (!g) continue;
    const p = g.t === 'pt' ? g.c : g.t === 'ln' ? g.c[0]?.[0] : g.c[0]?.[0]?.[0];
    if (p && source.src.kind === 'wgs84' && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90) return [p[0], p[1]];
  }
  return null;
}
