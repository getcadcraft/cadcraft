/* SPDX-License-Identifier: Apache-2.0 */
/**
 * materials-ui.js — the Materials dialog (MW.1670; command MATERIALS): the list with a rendered ball for each, the fields of
 * the picked one, its texture picture, what uses it, and giving it to the selection. The table is materials.js.
 * Test hooks: dialog[data-materials], [data-mat-row="name"], [data-mat-act], [data-mat-field], [data-mat-pic], [data-mat-file],
 * [data-mat-used], [data-mat-note].
 */
import * as M from './materials.js';
import { mw } from './materials-words.js';
import { typedNumber } from './decimalcomma.js';
import { addPicture, findPicture, picturesOf, pictureKey, decodeRaster } from './pictures.js';

const CSS = `
.cc-dialog.cc-matdlg { width: min(46rem, calc(100vw - 2rem)); max-width: none; }
.cc-mat-body { display: grid; grid-template-columns: minmax(12rem, 1fr) minmax(0, 1.6fr); gap: .75rem; padding: .5rem 1rem; max-height: 62vh; overflow: auto; }
@media (max-width: 34rem) { .cc-mat-body { grid-template-columns: 1fr; } }
.cc-mat-list { list-style: none; margin: 0; padding: 0; border: var(--pen-1) solid var(--line); border-radius: var(--radius); align-self: start; max-height: 50vh; overflow: auto; }
.cc-mat-list li { display: flex; align-items: center; gap: .5rem; padding: .2rem .4rem; cursor: pointer; }
.cc-mat-list li[aria-selected="true"] { background: var(--sheet-2, rgba(127,127,127,.2)); font-weight: 600; }
.cc-mat-list canvas { flex: none; width: 2rem; height: 2rem; }
.cc-mat-list span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cc-mat-form label { display: grid; grid-template-columns: 8rem minmax(0, 1fr); gap: .5rem; align-items: center; margin: 0 0 .35rem; }
.cc-mat-acts { display: flex; flex-wrap: wrap; gap: .4rem; padding: 0 1rem .5rem; }
.cc-mat-form .cc-note { margin: .25rem 0; }
.cc-mat-big { width: 5rem; height: 5rem; }
`;

/** A lit ball of a material, with its texture when the picture is loaded: a small picture for lists. */
export function drawBall(canvas, rec, image = null) {
  const c = canvas.getContext('2d'), n = canvas.width, r = n / 2 - 1;
  c.clearRect(0, 0, n, n);
  c.save();
  c.beginPath(); c.arc(n / 2, n / 2, r, 0, Math.PI * 2); c.clip();
  c.globalAlpha = 1 - (rec.tr || 0) * 0.7;
  if (image) c.drawImage(image, 0, 0, n, n);
  else { c.fillStyle = rec.color; c.fillRect(0, 0, n, n); }
  c.globalAlpha = 1;
  const shade = c.createRadialGradient(n * 0.36, n * 0.34, n * 0.05, n / 2, n / 2, r);
  shade.addColorStop(0, `rgba(255,255,255,${0.2 + 0.7 * (rec.shine || 0)})`);
  shade.addColorStop(0.4, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.fillStyle = shade; c.fillRect(0, 0, n, n);
  c.restore();
}

const images = new WeakMap();   // picture record → ImageBitmap | null while it loads
/** The bitmap of a material's texture in this drawing, or null (not loaded yet: onReady is called when it is). */
export function textureImage(doc, rec, onReady = null) {
  const pic = rec?.map ? findPicture(doc, rec.map.pic) : null;
  if (!pic || !pic.bytes) return null;
  if (images.has(pic)) return images.get(pic);
  images.set(pic, null);
  const done = (bm) => { images.set(pic, bm); onReady?.(); };
  createImageBitmap(new Blob([pic.bytes], { type: pic.mime })).then(done, () => {
    Promise.resolve(decodeRaster(pic)).then((r) => r && createImageBitmap(new ImageData(toRgba(r), r.w, r.h)).then(done)).catch(() => {});
  });
  return null;
}
function toRgba(r) {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let i = 0; i < r.w * r.h; i++) { out[i * 4] = r.rgb[i * 3]; out[i * 4 + 1] = r.rgb[i * 3 + 1]; out[i * 4 + 2] = r.rgb[i * 3 + 2]; out[i * 4 + 3] = r.alpha ? r.alpha[i] : 255; }
  return out;
}

/** The 3D selection's solids → [{ def, iid }] (only while the 3D tab holds a selection). */
export function solidSelection(host, doc) {
  const ws = host.ws3d;
  if (!ws?.th?.sel?.length) return { def: null, ids: [] };
  const def = doc.model3d.context(ws.th.path)?.def;
  return { def, ids: def ? ws.th.sel.filter((s) => s.t === 'i' && def.insts.has(s.id)).map((s) => s.id) : [] };
}

/** Properties, with 3D solids selected on the 3D tab: their material → a section, or null. */
export function solidMaterialSection({ doc, host, el }) {
  if (!host.ws3d?.active) return null;
  const { def, ids } = solidSelection(host, doc);
  if (!ids.length) return null;
  const insts = ids.map((id) => def.insts.get(id));
  const vals = new Set(insts.map((i) => M.solidMaterialName(i) ?? ''));
  const s = el('select', { className: 'cc-select', id: 'cc-p-solidmat', 'data-mat-solid': '' },
    ...(vals.size > 1 ? [el('option', { value: '*', selected: true }, mw('varies'))] : []),
    el('option', { value: '', selected: vals.size === 1 && vals.has('') }, mw('bylayer')),
    ...M.listOf(doc).map((r) => el('option', { value: r.name, selected: vals.size === 1 && vals.has(r.name) }, r.name)));
  s.addEventListener('change', () => { if (s.value !== '*') doc.model3d.change('Material', (m) => M.assignSolids(m, def, ids, s.value || null)); });
  return el('section', { className: 'cc-psec', 'data-mat-section': '' },
    el('p', { className: 'cc-h' }, ids.length === 1 ? mw('solid') : mw('solids', { n: ids.length })),
    el('label', { className: 'cc-note', for: 'cc-p-solidmat' }, mw('field')), s);
}

export function installMaterialsUi({ root, el, t, doc, host, print, focusCommandLine, changed }) {
  if (!document.querySelector('style[data-materials-css]')) { const st = el('style', { 'data-materials-css': '' }); st.textContent = CSS; document.head.append(st); }
  let dlg = null, sel = null;

  const run = (fn) => { doc.change('MATERIALS', fn); changed?.(); render(); };
  let ui = null;

  function render() {
    if (!dlg) return;
    const list = M.listOf(doc);
    if (M.findName(doc, sel) === null) sel = list[0]?.name ?? null;
    ui.list.replaceChildren(...list.map((r) => {
      const ball = el('canvas', { width: 48, height: 48, 'aria-hidden': 'true' });
      drawBall(ball, r, textureImage(doc, r, render));
      const li = el('li', { role: 'option', tabIndex: 0, 'aria-selected': String(r.name === sel), 'data-mat-row': r.name }, ball, el('span', {}, r.name));
      li.addEventListener('click', () => { sel = r.name; render(); });
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = r.name; render(); ui.list.querySelector('[aria-selected="true"]')?.focus(); } });
      return li;
    }));
    ui.form.replaceChildren(...(sel === null ? [el('p', { className: 'cc-note' }, mw('none'))] : fields(M.materialOf(doc, sel))));
    for (const b of ui.acts.querySelectorAll('[data-mat-needs]')) b.disabled = sel === null;
  }

  const field = (key, label, input) => { input.dataset.matField = key; return el('label', {}, el('span', {}, label), input); };
  function fields(r) {
    const name = r.name;
    const patch = (p) => run(() => M.editMaterial(doc, name, p));
    const text = (value, onSet, extra = {}) => { const i = el('input', { type: 'text', className: 'cc-input', value, ...extra }); i.addEventListener('change', () => onSet(i.value)); return i; };
    const numIn = (value, onSet) => text(String(Number(value.toFixed(6))), (v) => { const n = typedNumber(v); if (v.trim() !== '' && Number.isFinite(n)) onSet(n); else render(); }, { inputMode: 'decimal' });
    const range = (value, onSet) => { const i = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(value * 100)) }); i.addEventListener('change', () => onSet(i.value / 100)); return i; };
    const color = el('input', { type: 'color', value: r.color });
    color.addEventListener('change', () => patch({ color: color.value }));
    const big = el('canvas', { width: 128, height: 128, className: 'cc-mat-big', 'data-mat-ball': '', 'aria-hidden': 'true' });
    drawBall(big, r, textureImage(doc, r, render));
    const out = [big,
      field('name', mw('name'), text(name, (v) => {
        const to = v.trim();
        if (to === name) return;
        let ok = false;
        doc.change('MATERIALS', () => { ok = M.renameMaterial(doc, name, to); });
        if (ok) sel = to; else say(mw('bad_name'));
        changed?.(); render();
      }, { maxLength: 255 })),
      field('color', mw('color'), color),
      field('shine', mw('shine'), range(r.shine, (v) => patch({ shine: v }))),
      field('see', mw('see'), range(r.tr, (v) => patch({ tr: v }))),
      field('note', mw('note'), text(r.note, (v) => patch({ note: v }), { maxLength: 1000 }))];

    const names = new Map([...picturesOf(doc).values()].map((p) => [pictureKey(p.name), p.name]));
    if (r.map && !names.has(pictureKey(r.map.pic))) names.set(pictureKey(r.map.pic), M.baseName(r.map.pic));
    const pick = el('select', { className: 'cc-select', 'data-mat-pic': '' },
      el('option', { value: '' }, mw('no_texture')),
      ...[...names].map(([k, n]) => el('option', { value: k, selected: !!r.map && pictureKey(r.map.pic) === k }, n)));
    pick.addEventListener('change', () => patch({ map: pick.value ? { ...(r.map || { w: 1000, h: 1000, turn: 0, ox: 0, oy: 0 }), pic: names.get(pick.value) } : null }));
    const file = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,.bmp,.gif,.tif,.tiff', 'data-mat-file': '', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      const bytes = new Uint8Array(await f.arrayBuffer());
      // the same name with the same bytes is used again; the file of a picture the drawing only names fills it in
      const have = findPicture(doc, f.name), same = have?.bytes && have.bytes.length === bytes.length && have.bytes.every((v, i) => v === bytes[i]);
      let as = f.name;
      if (have?.bytes && !same && !(r.map && pictureKey(r.map.pic) === pictureKey(f.name))) {
        const dot = f.name.lastIndexOf('.'), stem = dot > 0 ? f.name.slice(0, dot) : f.name, ext = dot > 0 ? f.name.slice(dot) : '';
        for (let n = 2; findPicture(doc, as); n++) as = stem + '-' + n + ext;
      }
      if (!same) {
        const got = addPicture(doc, as, bytes);
        if (got.error) { say(mw('bad_picture')); return; }
        got.pasted = true;   // Save writes it beside the drawing (the drawing keeps only the name)
        doc.pictureVersion = (doc.pictureVersion || 0) + 1;
      }
      patch({ map: { ...(r.map || { w: 1000, h: 1000, turn: 0, ox: 0, oy: 0 }), pic: as } });
    });
    out.push(field('texture', mw('texture'), pick),
      el('p', {}, el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-mat-act': 'choose', onclick: () => file.click() }, mw('choose')), file));
    if (r.map) {
      if (!findPicture(doc, r.map.pic)) out.push(el('p', { className: 'cc-note' }, mw('missing')));
      const map = (p) => patch({ map: { ...r.map, ...p } });
      out.push(field('w', mw('width'), numIn(r.map.w, (v) => (v > 0 ? map({ w: v }) : render()))),
        field('h', mw('height'), numIn(r.map.h, (v) => (v > 0 ? map({ h: v }) : render()))),
        field('turn', mw('turn'), numIn(r.map.turn, (v) => map({ turn: v }))),
        field('ox', mw('off_x'), numIn(r.map.ox, (v) => map({ ox: v }))),
        field('oy', mw('off_y'), numIn(r.map.oy, (v) => map({ oy: v }))),
        el('p', { className: 'cc-note' }, mw('size_note')));
    }
    const u = M.usedBy(doc, name);
    out.push(el('p', { className: 'cc-note', 'data-mat-used': '' }, mw('used', { objects: u.ids.length + u.inBlocks, layers: u.layers.length, solids: u.solids })),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-mat-act': 'select', disabled: !u.ids.length, onclick: () => {
        const ids = u.ids.filter((id) => doc.get(id));
        if (!ids.length) { say(mw('select_none')); return; }
        dlg.close();
        host.setSelection(new Set(ids));
      } }, mw('select')));
    return out;
  }

  const say = (s) => { if (ui) ui.note.textContent = s; print(s); };

  const act = {
    new: () => run(() => { const name = M.addMaterial(doc, { name: 'Material' }); if (name) { sel = name; say(mw('made', { name })); } }),
    copy: () => run(() => { const name = M.copyMaterial(doc, sel); if (name) { sel = name; say(mw('made', { name })); } }),
    remove: () => {
      const name = sel, n = M.useCount(M.usedBy(doc, name));
      const go = () => { run(() => M.removeMaterial(doc, name)); ui.ask.replaceChildren(); say(mw('removed', { name })); };
      if (!n) { go(); return; }
      const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', 'data-mat-act': 'remove-yes', onclick: go }, mw('remove_yes'));
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-mat-act': 'remove-no', onclick: () => ui.ask.replaceChildren() }, mw('remove_no'));
      ui.ask.replaceChildren(el('p', { 'data-mat-ask': '' }, mw('remove_ask', { name, n })), yes, ' ', no);
      yes.focus();
    },
    assign: () => {
      const name = sel;
      const ids = [...host.selection].filter((id) => doc.get(id) && doc.editable(doc.get(id)));
      const solids = solidSelection(host, doc);
      if (!ids.length && !solids.ids.length) { say(mw('assign_none')); return; }
      run(() => {
        for (const id of ids) doc.update(id, { ...doc.get(id), mat: name });
        if (solids.ids.length) doc.model3d.change('Material', (m) => M.assignSolids(m, solids.def, solids.ids, name));
      });
      say(mw('assigned', { name, n: ids.length + solids.ids.length }));
    },
  };

  function open() {
    if (dlg) return;
    const list = el('ul', { className: 'cc-mat-list', role: 'listbox', 'aria-label': mw('list') });
    const form = el('div', { className: 'cc-mat-form' });
    const ask = el('div', { className: 'cc-mat-acts' });
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', 'data-mat-note': '' });
    const btn = (key, label, needs, title = '') => el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-mat-act': key, ...(needs ? { 'data-mat-needs': '' } : {}), title, onclick: () => act[key]() }, label);
    const acts = el('div', { className: 'cc-mat-acts' }, btn('new', mw('new'), false), btn('copy', mw('copy'), true), btn('remove', mw('remove'), true), btn('assign', mw('assign'), true, mw('assign_title')));
    dlg = el('dialog', { className: 'cc-dialog cc-matdlg', 'aria-labelledby': 'cc-mat-h', 'data-materials': '' },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-mat-h' }, mw('title'))),
      el('div', { className: 'cc-mat-body' }, list, form), acts, ask,
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, note, el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-mat-act': 'close', onclick: () => dlg.close() }, mw('close'))));
    ui = { list, form, ask, note, acts };
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    const off = doc.on((kind) => { if ((kind === 'change' || kind === 'load') && dlg) render(); });
    dlg.addEventListener('close', () => { if (typeof off === 'function') off(); dlg.remove(); dlg = null; ui = null; focusCommandLine(); });
    root.append(dlg);
    dlg.showModal();
    render();
  }
  return { open };
}
