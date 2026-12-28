/* SPDX-License-Identifier: Apache-2.0 */
/**
 * content-ui.js — the dialog of CONTENT, Content from a drawing: choose a DWG or DXF, tick blocks, layers, linetypes, text
 * styles and dimension styles, Bring in. What comes with what is drawing-content.js; the file is read by the app's own
 * readers (host.pickDrawing, the reader behind INSERT › File), never opened as a drawing.
 *
 * Recent files (localStorage "cadcraft.content.recent", eight): in CadCraft Studio with their paths, read again from disk.
 * A browser page cannot open a path again: the last three read stay in memory until the page closes, an older one is chosen again.
 * Test hooks: dialog[data-content] with [data-content-choose] [data-content-recent] [data-content-filter]
 * [data-content-kind="layers"] (its [data-content-count] and [data-content-all]), li[data-content-row="name"], [data-content-place],
 * [data-content-replace] [data-content-bring] [data-content-status] [data-content-close].
 */
import { listContent, bringIn, takeFills, fillScale, pictureRows, otherDrawing, KINDS, FILLS } from './drawing-content.js';
import { offerMissingPictures } from './pictures-offer.js';   // MW.1401
import { loadMinePatterns, saveMinePatterns, loadGrads, saveGrads } from './fills-store.js';
import { drawPatternTile } from './hatch-bar.js';
import { gradientColors } from './hatch-gradient.js';
import { mmPerUnit } from './fill-edit.js';
import { realName } from './hatch-real.js';
import { libraryOf, baseName } from './blocklib.js';
import { ThumbCache } from './blockthumb.js';
import { svgThumb } from './blocks-panel.js';
import { aciHex } from './doc.js';
import { fontName } from './font.js';
import { ltLabel } from './linetypes.js';
import { mw } from './materials-words.js';   // MW.1670
import { drawBall } from './materials-ui.js';   // MW.1670

const STORE = 'cadcraft.content.recent';
const SIZE = 64;
const ALL = [...KINDS, 'materials', 'pictures', ...FILLS];   // MW.1150: hatch patterns and gradient fills follow the tables; MW.1401: pictures
const CSS = `
.cc-dialog.cc-content { width: min(40rem, calc(100vw - 2rem)); max-width: none; }
.cc-content-tools { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; padding: .65rem 1rem; }
.cc-content-tools .cc-input, .cc-content-tools .cc-select { min-width: 0; }
.cc-content-tools .cc-select { flex: 1 1 10rem; }
.cc-content-tools .cc-input { flex: 1 1 100%; }
.cc-content-body { padding: 0 1rem .5rem; max-height: 52vh; overflow: auto; }
.cc-content-body > .cc-note { margin: .25rem 0 .5rem; }
.cc-content-kind { border-top: var(--pen-1) solid var(--grid); padding: .25rem 0; }
.cc-content-kind > summary { font-weight: 600; }
.cc-content-sum { display: flex; align-items: center; gap: .5rem; }
.cc-content-sum span:nth-of-type(1) { flex: 1 1 auto; }
.cc-content-sum .cc-muted { margin: 0; font-weight: 500; }
.cc-content-kind ul { list-style: none; margin: .25rem 0 0; padding: 0; }
.cc-content-kind li { display: flex; align-items: center; gap: .5rem; padding: .15rem 0; }
.cc-content-kind li > label { display: flex; align-items: center; gap: .5rem; flex: 1 1 auto; min-width: 0; margin: 0; cursor: pointer; }
.cc-content-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cc-content-kind li .cc-muted { margin: 0; white-space: nowrap; }
.cc-content-more { margin-left: auto; }
.cc-content-thumb { flex: none; width: 2rem; height: 2rem; border: var(--pen-1) solid var(--grid); border-radius: var(--radius); background: var(--sheet); color: var(--ink); }
.cc-content-thumb svg { display: block; width: 100%; height: 100%; }
.cc-content-sw { flex: none; width: .875rem; height: .875rem; border: var(--pen-1) solid var(--ink); border-radius: var(--radius); }
.cc-content-pat { flex: none; width: 2rem; height: 2rem; border: var(--pen-1) solid var(--grid); border-radius: var(--radius); background: #fff; }
.cc-content-grad { flex: none; width: 2rem; height: 1.25rem; border: var(--pen-1) solid var(--grid); border-radius: var(--radius); }
.cc-content-here { font-size: .75rem; border: var(--pen-1) solid var(--line); border-radius: var(--radius); padding: 0 .3rem; white-space: nowrap; }
.cc-content-foot-note { padding: .5rem 1rem 0; border-top: var(--pen-1) solid var(--line); }
.cc-content-foot-note label { display: flex; gap: .5rem; align-items: center; margin: 0; }
.cc-content-foot-note .cc-note { margin: .15rem 0 .5rem; }
`;

const clean = (v) => (Array.isArray(v) ? v : []).filter((r) => r && typeof r.name === 'string' && r.name && r.name.length < 2000 && (r.path === undefined || typeof r.path === 'string')).slice(0, 8);
const listOf = (t, names) => names.slice(0, 20).join(', ') + (names.length > 20 ? ' ' + t('cmd.and_more', { n: names.length - 20 }) : '');

/** Does this computer lack the font? Compared with two fallback faces on a canvas; an unknown answer counts as present. */
export function fontMissing(name) {
  const n = fontName(name);
  if (!n || /\.shx$/i.test(String(name))) return false;   // the built-in face; shape fonts have their own list (SHX fonts)
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return false;
  const text = 'mmmmmmmmmmlliWWW0123456789';
  return ['monospace', 'serif'].every((base) => {
    c.font = '72px ' + base; const a = c.measureText(text).width;
    c.font = '72px "' + n + '", ' + base; return c.measureText(text).width === a;
  });
}

export function installContentUi({ root, el, t, doc, engine, host, print, readDrawing, unitsOf, insertBlock, busy, focusCommandLine, ask, pickFiles, pickFolder }) {
  if (!document.querySelector('style[data-content-css]')) { const st = el('style', { 'data-content-css': '' }); st.textContent = CSS; document.head.append(st); }
  const bridge = () => { const b = window.cadcraftDesktop; return b && typeof b.readFile === 'function' && typeof b.openDialog === 'function' ? b : null; };
  const loadRecent = () => { try { return clean(JSON.parse(localStorage.getItem(STORE) || '[]')); } catch { return []; } };
  let recent = loadRecent();
  const memory = new Map();   // key → { drawing, fileName }: the last three read, for this page
  const keyOf = (r) => r.path || r.name;
  let source = null;          // { drawing, fileName, blocks }
  let dlg = null, ui = null;
  const ticked = Object.fromEntries(ALL.map((k) => [k, new Set()]));
  const open = new Set(ALL);
  let thumbs = new ThumbCache();

  function remember(got, path) {
    const entry = path ? { name: got.fileName, path } : { name: got.fileName };
    recent = clean([entry, ...recent.filter((r) => keyOf(r) !== keyOf(entry))]);
    try { localStorage.setItem(STORE, JSON.stringify(recent)); } catch { /* a closed or full store: the list lasts for this page */ }
    memory.delete(keyOf(entry));
    memory.set(keyOf(entry), got);
    while (memory.size > 3) memory.delete(memory.keys().next().value);
  }

  function use(got) {
    source = { drawing: got.drawing, fileName: got.fileName, blocks: libraryOf(got.drawing, got.fileName).blocks };
    thumbs = new ThumbCache();
    for (const k of ALL) ticked[k].clear();
    if (ui) { ui.filter.value = ''; ui.status.textContent = ''; paint(); }
  }

  async function readPath(path) {
    const name = baseName(path);
    const ext = (name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
    busy(t('content.reading', { file: name }));
    let got = null;
    try {
      const file = new File([await bridge().readFile(path)], name);
      got = { drawing: (await readDrawing(file, ext)).drawing, fileName: name };
      busy(null);
      got = await unitsOf(got, file, ext);   // a file that states no units is asked about, as INSERT › File does
    } catch (err) { print(t('app.insertf.read_failed', { file: name, why: String(err?.message || err) })); got = null; }
    finally { busy(null); }
    return got;
  }

  async function choose() {
    const b = bridge();
    let got = null, path = '';
    if (b) {
      path = (await b.openDialog({ title: t('content.choose'), filters: [{ name: 'DWG, DXF', extensions: ['dwg', 'dxf'] }] }))?.[0] || '';   // i18n-ignore (file type names)
      if (path) got = await readPath(path);
    } else if (host.pickDrawing) got = await host.pickDrawing();
    if (!got) return;
    remember(got, path);
    use(got);
  }

  async function again(r) {
    let got = memory.get(keyOf(r)) || null;
    if (!got && r.path && bridge()) got = await readPath(r.path);
    if (!got) {
      if (ui) ui.status.textContent = t('content.recent.again', { file: r.name });
      await choose();
      return;
    }
    remember(got, r.path || '');
    use(got);
  }

  // ---- the list ----
  const swatch = (color) => el('span', { className: 'cc-content-sw', 'aria-hidden': 'true', style: 'background:' + (color === 7 ? 'var(--ink)' : typeof color === 'string' ? color : aciHex(color)) });
  const headingOf = (kind) => (kind === 'materials' ? mw('kind') : t('content.h.' + kind.toLowerCase()));
  function detail(kind, r) {
    if (kind === 'materials') return [r.record.map ? (r.w ? mw('pic_size', { w: r.w, h: r.h }) : mw('missing_short')) : mw('pic_none'), mw('used_by', { n: r.uses })].join(' · ');   // MW.1670
    if (kind === 'pictures') return [t('content.pic.size', { w: r.w, h: r.h }), t('content.pic.placed', { n: r.placed }), r.missing ? t('content.pic.missing') : ''].filter(Boolean).join(' · ');   // MW.1401
    if (kind === 'blocks') return t('content.objects', { n: r.objects }) + (r.hasAttributes ? ' · ' + t('content.attrs') : '');
    if (kind === 'layers') return ltLabel(r.linetype);
    if (kind === 'textStyles') return r.font || '';
    if (kind === 'dimStyles') return r.textStyle;
    if (kind === 'mleaderStyles') return t('content.mls.detail', { asz: r.asz, h: r.h });   // MW.1204
    if (kind === 'hatches') return [r.usable ? '' : t('content.fill.' + r.why), r.real ? t('content.fill.real') : '', r.differs ? t('content.fill.differs') : '', t('content.fill.uses', { n: r.uses })].filter(Boolean).join(' · ');
    if (kind === 'gradients') return t('content.fill.uses', { n: r.uses });
    return r.description || '';
  }
  let watcher = null;
  const idOf = (r) => r.key ?? r.name;
  const gradCss = (g) => {
    const stops = g.s ? g.s.map(([at, c]) => `${c} ${Math.round(at * 100)}%`) : gradientColors(g);
    return /SPHERICAL|CYLINDER|CURVED/.test(g.n) && !g.s ? `radial-gradient(circle, ${stops.join(', ')})` : g.f === 'radial' ? `radial-gradient(circle, ${stops.join(', ')})` : `linear-gradient(90deg, ${stops.join(', ')})`;
  };
  function row(kind, r) {
    const id = idOf(r);
    const box = el('input', { type: 'checkbox', checked: ticked[kind].has(id), disabled: kind === 'hatches' && !r.usable });
    box.addEventListener('change', () => { if (box.checked) ticked[kind].add(id); else ticked[kind].delete(id); counts(); });
    if (FILLS.includes(kind)) {
      let pic;
      if (kind === 'hatches') { pic = el('canvas', { width: 32, height: 32, className: 'cc-content-pat', 'aria-hidden': 'true' }); if (r.usable) drawPatternTile(pic, { kind: 'file', lines: r.lines }, 1); }
      else { pic = el('span', { className: 'cc-content-grad', 'aria-hidden': 'true', style: 'background:' + gradCss(r.gradient) }); }
      return el('li', { 'data-content-row': r.name, 'data-content-fill': kind },
        el('label', {}, box, pic, el('span', { className: 'cc-content-name' }, r.name), el('span', { className: 'cc-muted' }, detail(kind, r))),
        r.exists ? el('span', { className: 'cc-content-here', title: t('content.here.title') }, t('content.here')) : null,
        r.usable === false ? null : el('button', { type: 'button', className: 'cc-linkbtn', 'data-content-place': '', 'aria-label': t('content.place.aria', { name: r.name }), onclick: () => placeFill(kind, r) }, t('content.place')));
    }
    let pic = null;
    if (kind === 'materials') {
      pic = el('canvas', { width: 48, height: 48, className: 'cc-content-pat', 'aria-hidden': 'true' });
      drawBall(pic, r.record);
      if (r.picture?.bytes) createImageBitmap(new Blob([r.picture.bytes], { type: r.picture.mime })).then((bm) => drawBall(pic, r.record, bm), () => {});
    }
    if (kind === 'blocks') {
      pic = el('span', { className: 'cc-content-thumb' });
      pic.dataset.contentThumb = r.name;
      watcher?.observe(pic);
    }
    return el('li', { 'data-content-row': r.name },
      el('label', {}, box, pic, kind === 'layers' ? swatch(r.color) : null, el('span', { className: 'cc-content-name' }, r.name), el('span', { className: 'cc-muted' }, detail(kind, r))),
      r.exists ? el('span', { className: 'cc-content-here', title: t('content.here.title') }, t('content.here')) : null,
      kind === 'blocks' ? el('button', { type: 'button', className: 'cc-linkbtn', 'data-content-place': '', 'aria-label': t('content.place.aria', { name: r.name }), onclick: () => place(r.name) }, t('content.place')) : null);
  }

  let shown = null;   // kind → the names the filter leaves (what a heading's box ticks)
  function paint() {
    if (!ui) return;
    watcher?.disconnect();
    watcher = new IntersectionObserver((hits) => {
      for (const h of hits) {
        if (!h.isIntersecting || h.target.firstChild || !source) continue;
        h.target.append(svgThumb(thumbs.get(source.blocks, h.target.dataset.contentThumb, SIZE), SIZE, false));
        watcher.unobserve(h.target);
      }
    }, { root: ui.body, rootMargin: '200px' });
    ui.recent.replaceChildren(el('option', { value: '' }, t('content.recent')), ...recent.map((r, i) => el('option', { value: String(i), title: r.path || r.name }, r.name)));
    ui.recent.hidden = !recent.length;
    ui.filter.hidden = !source;
    ui.foot.hidden = !source;
    if (!source) { shown = null; ui.body.replaceChildren(el('p', { className: 'cc-note' }, t('content.none'))); counts(); return; }
    const content = listContent(source.drawing, doc);
    content.pictures = pictureRows(source.drawing).map((r) => ({ ...r, exists: !!doc.pictures?.has(r.key) }));   // MW.1401
    const libs = engine.hatchLib || new Map(), mineNow = loadMinePatterns(), gradsNow = new Map([...loadGrads(), ...(engine.hatchGrads || [])]);
    for (const h of content.hatches) h.exists = libs.has(h.name) || mineNow.has(h.name);
    for (const g of content.gradients) g.exists = gradsNow.has(g.name) || [...gradsNow.values()].some((v) => JSON.stringify(v) === g.key);
    const q = ui.filter.value.trim().toLowerCase();
    shown = {};
    ui.body.replaceChildren(el('p', { className: 'cc-note', 'data-content-file': '' }, t('content.from', { file: source.fileName })), ...ALL.map((kind) => {
      const rows = content[kind].filter((r) => !q || r.name.toLowerCase().includes(q));
      shown[kind] = rows.filter((r) => r.usable !== false).map(idOf);
      const heading = headingOf(kind);
      const all = el('input', { type: 'checkbox', 'aria-label': t('content.tickall', { heading }), 'data-content-all': '', disabled: !shown[kind].length });
      all.addEventListener('change', () => { for (const n of shown[kind]) if (all.checked) ticked[kind].add(n); else ticked[kind].delete(n); paint(); });
      const total = content[kind].length + (content.more[kind] || 0);
      const d = el('details', { className: 'cc-content-kind', 'data-content-kind': kind, open: open.has(kind) },
        el('summary', {}, el('span', { className: 'cc-content-sum' }, all, el('span', {}, heading), el('span', { className: 'cc-muted', 'data-content-count': '' }, total.toLocaleString('en-US')))),
        el('ul', {}, ...rows.map((r) => row(kind, r)),
          rows.length ? null : el('li', { className: 'cc-muted' }, content[kind].length ? t('content.nomatch') : t('content.empty')),
          (kind === 'pictures' && content.pictures.some((r) => r.missing)) || (kind === 'materials' && content.materials.some((r) => r.missing)) ? el('li', {}, el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-content-addpics': '', onclick: () => addFiles() }, t('content.pic.add')), el('span', { className: 'cc-muted' }, t('content.pic.add.note'))) : null,
          content.more[kind] ? el('li', { className: 'cc-muted' }, t('content.more', { n: content.more[kind] })) : null));
      d.addEventListener('toggle', () => { if (d.open) open.add(kind); else open.delete(kind); });
      return d;
    }));
    counts();
  }
  function counts() {
    if (!ui) return;
    let n = 0;
    for (const kind of ALL) {
      n += ticked[kind].size;
      const all = ui.body.querySelector(`[data-content-kind="${kind}"] [data-content-all]`);
      if (!all || !shown) continue;
      const on = shown[kind].filter((x) => ticked[kind].has(x)).length;
      all.checked = on > 0 && on === shown[kind].length;
      all.indeterminate = on > 0 && on < shown[kind].length;
    }
    ui.placeRow.hidden = !ticked.pictures.size;   // MW.1401
    const fills = ticked.hatches.size + ticked.gradients.size;
    ui.keepRow.hidden = !fills;
    const k = source && ticked.hatches.size ? fillScale(source.drawing, mmPerUnit(doc)) : 1;
    ui.scaleNote.hidden = !(k !== 1);
    ui.scaleNote.textContent = k !== 1 ? t('content.fills.scaled', { from: source.drawing.meta?.units || '', to: doc.meta?.units || '', k: +k.toPrecision(6) }) : '';
    ui.bring.disabled = !n;
    ui.bring.textContent = n ? t('content.bringin.n', { n }) : t('content.bringin');
  }

  let opts = null;   // the dialog's two tick boxes, kept while it is closed for pointing (MW.1401)

  // ---- bringing in ----
  /** → the engine's result, or null when it could not (said in the history and the dialog). */
  function take(picks, places = null) {
    const say = (s) => { print(s); if (ui) ui.status.textContent = s; };
    if (doc.blockEdit || doc.refEdit) { say(t('content.editing')); return null; }
    let r;
    const old = [...KINDS, 'materials', 'pictures'].some((k) => picks[k]?.length);
    const replace = !!(ui || opts)?.replace.checked;
    try { r = old ? bringIn(doc, source.drawing, picks, { replace, fontMissing, places }) : { added: [], kept: [], replaced: [], fonts: [], note: '', scale: 1, refused: [], missing: [], renamed: [] }; }
    catch (err) { say(err?.message === 'content.loop' ? t('content.loop', { name: err.block }) : t('content.failed', { why: String(err?.message || err) })); return null; }
    const lines = [];
    const fills = takeFillsNow(picks);
    if (fills) { for (const how of ['added', 'kept', 'replaced']) r[how].push(...fills[how]); }
    for (const kind of ALL) {
      const parts = ['added', 'kept', 'replaced'].map((how) => { const names = r[how].filter((x) => x.kind === kind).map((x) => x.name); return names.length ? t('content.' + how, { list: listOf(t, names) }) : ''; }).filter(Boolean);
      if (parts.length) lines.push(t('content.line', { heading: headingOf(kind), parts: parts.join('; ') }));
    }
    if (fills?.unusable.length) lines.push(t('content.unusable', { list: listOf(t, fills.unusable.map((x) => x.name + ' (' + t('content.fill.' + x.why) + ')')) }));
    if (fills?.full.length) lines.push(t('content.full', { list: listOf(t, fills.full.map((x) => x.name)) }));
    if (fills?.session) lines.push(t('content.fills.session'));
    for (const x of r.replaced) if (x.inserts) lines.push(t('content.inserts', { name: x.name, n: x.inserts }));
    for (const f of r.fonts) lines.push(t('content.font', { style: f.style, font: f.font }));
    for (const x of r.renamed || []) lines.push(t('content.pic.renamed', { from: x.from, to: x.to }));   // MW.1401
    for (const x of r.materialRenamed || []) lines.push(mw('renamed', { from: x.from, to: x.to }));   // MW.1670
    if (r.refused?.length) lines.push(t('content.pic.refused', { list: listOf(t, r.refused) }));
    for (const x of r.missing || []) if (x.block) lines.push(t('content.pic.blockmissing', { block: x.block, file: x.file })); else lines.push(x.file + ': ' + mw('missing_short'));
    if (r.brought) lines.push(t('content.pic.beside'));
    if (r.note && r.added.concat(r.replaced).some((x) => x.kind === 'blocks')) lines.push(r.note + ' ' + t('content.units'));
    if (!r.added.length && !r.replaced.length && !fills?.unusable.length && !r.refused?.length) lines.push(t('content.nothing'));
    for (const line of lines) print(line);
    if (ui) ui.status.textContent = lines.join(' ');
    return r;
  }

  /** The ticked patterns and gradients go into the lists a person's fills live in; the drawing is not touched (no undo step). */
  function takeFillsNow(picks) {
    const pats = picks.hatches || [], gs = picks.gradients || [];
    if (!pats.length && !gs.length) return null;
    const keep = !!(ui || opts)?.keep.checked;
    engine.hatchLib ??= new Map();
    const mine = loadMinePatterns();
    const session = engine.hatchGrads ??= new Map();
    const grads = keep ? new Map([...loadGrads(), ...session]) : session;
    const r = takeFills({ hatches: pats, gradients: gs }, { src: source.drawing, mmPerUnit: mmPerUnit(doc), replace: !!(ui || opts)?.replace.checked, mine, fileLib: engine.hatchLib, grads, keepMine: keep });
    if (keep) {
      let saved = true;
      if (r.added.concat(r.replaced).some((x) => x.kind === 'hatches')) saved = saveMinePatterns(mine);
      if (r.added.concat(r.replaced).some((x) => x.kind === 'gradients')) { engine.hatchGrads = grads; saved = saveGrads(grads) && saved; }
      if (!saved) r.session = true;
    }
    return r;
  }

  /** Bring the pattern or gradient in and start HATCH with it chosen. */
  async function placeFill(kind, row) {
    if (!source) return;
    if (engine.busy) { engine.escape(); await engine.done; }
    const picks = kind === 'hatches' ? { hatches: [row.name] } : { gradients: [row.key] };
    const r = take(picks);
    if (!r) return;
    const S = engine.hatch ??= { pattern: 'ANSI31', scale: 1, angle: 0 };
    if (kind === 'hatches') {
      const q = engine.hatchLib.get(row.name) || [...engine.hatchLib].find(([n]) => n.toLowerCase() === row.name.toLowerCase())?.[1];
      if (!q) { print(t('content.fills.none')); return; }
      if (q.real) { S.real = q.real; S.pattern = realName(q.real); } else { S.real = null; S.pattern = row.name; }
      S.scale = 1;
    } else { S.grad = row.gradient; S.pattern = 'GRADIENT'; S.real = null; }
    dlg.close();
    print(t('content.place.fill', { name: row.name }));
    engine.run('HATCH');
    focusCommandLine();
  }

  function bring() {
    if (!source) return;
    const picks = Object.fromEntries(ALL.map((k) => [k, [...ticked[k]]]));
    const toPlace = ui.picPlace.checked ? pictureRows(source.drawing).filter((r) => !r.missing && ticked.pictures.has(r.key)) : [];
    if (toPlace.length) { placePictures(picks, toPlace); return; }
    if (!take(picks)) return;
    for (const k of ALL) ticked[k].clear();
    paint();   // what came now says "here"
  }

  /** MW.1401: ticked pictures are placed at clicked points (lower-left corners), then everything ticked comes in as one
   *  undo step. Esc at a point brings in nothing (the ticks stay for the next time the dialog is opened). */
  async function placePictures(picks, rows) {
    if (doc.blockEdit || doc.refEdit) { take(picks); return; }
    if (engine.busy) { engine.escape(); await engine.done; }
    const replace = !!ui.replace.checked, keep = !!ui.keep.checked;
    dlg.close();
    const fn = async (c) => {
      const places = {};
      for (const r of rows) {
        const at = await c.point(t('content.pic.prompt', { name: r.name }));
        if (!at || at.option) return;
        places[r.key] = at;
      }
      opts = { replace: { checked: replace }, keep: { checked: keep } };
      try { if (take(picks, places)) for (const k of ALL) ticked[k].clear(); } finally { opts = null; }
    };
    await engine.run('CONTENT', { name: 'CONTENT', fn, aliases: [], hidden: true, quiet: true, noRepeat: true, keepSelection: true });
    focusCommandLine();
  }

  /** MW.1401: the ask a drawing with missing pictures gets on opening, for the OTHER drawing's pictures. */
  async function addFiles() {
    const src = source;
    if (!src || !ask) return;
    const other = otherDrawing(src.drawing);
    await offerMissingPictures({ doc: other, ask, print, pickFiles, pickFolder, lead: (n, list) => t('content.pic.lead', { n, list }) });
    if (source === src) paint();
  }

  /** Bring the block in and start INSERT with it; a block just brought from other units gets INSERT, File's scale. */
  async function place(name) {
    if (!source) return;
    if (engine.busy) { engine.escape(); await engine.done; }
    const src = source;
    const r = take({ blocks: [name] });
    if (!r) return;
    dlg.close();
    const has = (list) => list.some((x) => x.kind === 'blocks' && x.name.toLowerCase() === name.toLowerCase());
    const mine = [...doc.blocks.keys()].find((n) => n.toLowerCase() === name.toLowerCase()) || name;
    const word = ['F', 'FILE'].find((w) => ![...doc.blocks.keys()].some((n) => n.toLowerCase() === w.toLowerCase()));
    if (r.scale === 1 || !(has(r.added) || has(r.replaced)) || !word) { await insertBlock(mine); return; }
    // INSERT's File path with the definition already here: it copies nothing and places at the units scale
    engine.blocklibSource = { drawing: { blocks: [{ name: mine, entities: [] }], meta: src.drawing.meta }, fileName: src.fileName, choice: { block: mine }, onClash: 'keep' };
    engine.run('INSERT');
    await new Promise((done) => setTimeout(done, 0));
    if (engine.running === 'INSERT' && engine.expects === 'string') { print(engine.promptText() + ' ' + word); engine.text(word); }
    else engine.blocklibSource = null;
    focusCommandLine();
  }

  function build() {
    const chooseBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-content-choose': '', onclick: () => choose() }, t('content.choose'));
    const recentSel = el('select', { className: 'cc-select', 'aria-label': t('content.recent'), 'data-content-recent': '' });
    recentSel.addEventListener('change', () => { const r = recent[+recentSel.value]; if (recentSel.value !== '' && r) again(r); });
    const filter = el('input', { type: 'search', className: 'cc-input', placeholder: t('content.filter'), 'aria-label': t('content.filter'), autocomplete: 'off', 'data-content-filter': '' });
    filter.addEventListener('input', () => paint());
    const body = el('div', { className: 'cc-content-body' });
    const replace = el('input', { type: 'checkbox', 'data-content-replace': '' });
    const keep = el('input', { type: 'checkbox', 'data-content-keep': '' });
    const keepRow = el('div', { className: 'cc-content-keep', hidden: true }, el('label', {}, keep, el('span', {}, t('content.fills.keep'))), el('p', { className: 'cc-note' }, t('content.fills.keep.note')));
    const scaleNote = el('p', { className: 'cc-note', hidden: true, 'data-content-scale': '' });
    const picPlace = el('input', { type: 'checkbox', checked: true, 'data-content-picplace': '' });   // MW.1401
    const placeRow = el('div', { hidden: true }, el('label', {}, picPlace, el('span', {}, t('content.pic.place'))), el('p', { className: 'cc-note' }, t('content.pic.place.note')));
    const foot = el('div', { className: 'cc-content-foot-note' }, el('label', {}, replace, el('span', {}, t('content.replace'))), el('p', { className: 'cc-note' }, t('content.replace.note')), placeRow, keepRow, scaleNote);
    const status = el('p', { className: 'cc-note', 'aria-live': 'polite', 'data-content-status': '' });
    const bringBtn = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', 'data-content-bring': '', onclick: () => bring() });
    const x = el('button', { type: 'button', 'aria-label': t('content.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    dlg = el('dialog', { className: 'cc-dialog cc-content', 'aria-labelledby': 'cc-content-h', 'data-content': '' },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-content-h' }, t('content.title')), x),
      el('div', { className: 'cc-content-tools' }, chooseBtn, recentSel, filter),
      body, foot,
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, status, el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-content-close': '', onclick: () => dlg.close() }, t('content.close')), bringBtn));
    ui = { recent: recentSel, filter, body, foot, replace, keep, keepRow, scaleNote, picPlace, placeRow, status, bring: bringBtn };
    dlg.addEventListener('keydown', (e) => e.stopPropagation());   // typing here never reaches the command line
    dlg.addEventListener('close', () => { watcher?.disconnect(); dlg.remove(); dlg = null; ui = null; focusCommandLine(); });
  }

  return {
    open() {
      if (dlg) return;
      recent = loadRecent();
      build();
      root.append(dlg);
      dlg.showModal();
      paint();
    },
  };
}
