/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheetviews-panel.js — the Sheet Set panel's actions for sheet views (MW.338): Sheet views…, Label and callout blocks…,
 * Place label, Place callout, Refresh views, Page setup for plotting…. The panel (sheetset-panel.js) owns the dialogs and the set's
 * state; this file is only what the menu items do.
 *
 *   createViewActions({ state, edit, formDialog, pickList, ask, print, t, busy, doc, open, center, skipFiles }) → { views, viewblocks, placelabel, placecallout, refreshviews, pageset }
 *     open(sheetId) opens the sheet's drawing on screen; center() is where a callout goes (the middle of what is on screen).
 */
import { findSheet, sheetLabel, allSheets } from './sheetset.js';
import { addView, updateView, removeView, setViewBlocks, setPageSetup, viewsOf, viewsOfSheet, findView, STARTER_LABEL, STARTER_CALLOUTS } from './sheetviews.js';
import { viewportsOn, placeLabel, placeCallout, ensureBlock, refreshViewBlocks, syncViews } from './sheetviews-cad.js';
import { refreshSet, blockFromFile } from './sheetviews-io.js';
import { openDrawing } from './sheetset-io.js';
import { setupsIn } from './sheetset-ps.js';

export function createViewActions({ state, edit, formDialog, pickList, ask, print, t, busy, doc, open, center, selectedSheet }) {
  const baseOf = (p) => String(p || '').split('/').pop().toLowerCase();
  const isOpen = (sheet) => !!sheet && baseOf(doc.meta?.source || doc.meta?.name + '.dwg') === baseOf(sheet.file) || (!!sheet && String(doc.meta?.name || '').toLowerCase() === baseOf(sheet.file).replace(/\.[^.]+$/, ''));
  const viewLabel = (v) => {
    const sh = findSheet(state.set, v.sheet);
    return (v.number || '·') + ' — ' + (v.title || t('sheetviews.untitled')) + ' (' + (sh ? sh.number || sh.layout : t('sheetviews.nosheet')) + ')';
  };
  async function openOn(sheet) {
    if (!isOpen(sheet) || doc.layout?.name !== sheet.layout) await open(sheet.id);
    return isOpen(sheet) && !!doc.layouts.find((l) => l.name === sheet.layout);
  }
  const sheetNow = () => { const s = selectedSheet(); if (!s) print(t('sheetviews.pick.sheet')); return s; };

  /** Make the viewports of the selected sheet views of the set (or change one): number and title; the scale is read from the viewport. */
  async function views() {
    const sheet = sheetNow();
    if (!sheet) return;
    if (!(await openOn(sheet))) { print(t('sheetviews.notopen', { sheet: sheetLabel(sheet) })); return; }
    const vps = viewportsOn(doc, sheet.layout);
    const have = viewsOfSheet(state.set, sheet.id);
    const items = [
      ...have.map((v) => ['e:' + v.id, t('sheetviews.item.edit', { view: viewLabel(v), scale: v.scale })]),
      ...vps.filter((p) => !have.some((v) => v.vp === p.key)).map((p, i) => ['n:' + p.key, t('sheetviews.item.new', { n: i + 1, scale: p.scale, name: p.named || '–' })]),   // i18n-ignore (a separator)
    ];
    if (!items.length) { print(t('sheetviews.none', { sheet: sheetLabel(sheet) })); return; }
    const pick = await pickList({ title: t('sheetviews.title', { sheet: sheetLabel(sheet) }), text: t('sheetviews.text'), items, multi: false });
    if (!pick?.length) return;
    const [kind, ref] = [pick[0].slice(0, 1), pick[0].slice(2)];
    const cur = kind === 'e' ? findView(state.set, ref) : null;
    const vp = kind === 'n' ? vps.find((p) => p.key === ref) : null;
    const v = await formDialog({ title: t('sheetviews.form.title'), text: t('sheetviews.form.text'), fields: [
      { key: 'number', label: t('sheetviews.f.number'), value: cur?.number || '', max: 64 },
      { key: 'title', label: t('sheetviews.f.title'), value: cur ? cur.title : vp?.named || '', max: 255 },
      ...(kind === 'e' ? [{ key: 'remove', label: t('sheetviews.f.remove'), value: 'no', choices: [['no', t('sheetviews.f.keep')], ['yes', t('sheetviews.f.removeyes')]] }] : []),
    ] });
    if (!v) return;
    if (kind === 'e') {
      if (v.remove === 'yes') { edit(removeView(state.set, ref), t('sheetviews.removed')); return; }
      edit(updateView(state.set, ref, { number: v.number, title: v.title }), t('sheetviews.updated'));
      return;
    }
    const r = addView(state.set, { sheet: sheet.id, vp: vp.key, number: v.number, title: v.title, scale: vp.scale });
    edit(r.set, t('sheetviews.added', { view: viewLabel(r.view) }));
    if (r.set.viewBlocks?.auto && r.set.viewBlocks.label) await place(r.view.id, true);
  }

  /** Which label block, and the callout blocks: our starters by default; a name and a drawing it comes from for others. */
  async function viewblocks() {
    const b = state.set.viewBlocks;
    const v = await formDialog({ title: t('sheetviews.blocks.title'), text: t('sheetviews.blocks.text', { starters: [STARTER_LABEL, ...STARTER_CALLOUTS].join(', ') }), fields: [
      { key: 'label', label: t('sheetviews.blocks.label'), value: b?.label?.name || STARTER_LABEL, max: 255 },
      { key: 'labelfile', label: t('sheetviews.blocks.file'), value: b?.label?.file || '', max: 1024, hint: t('sheetviews.blocks.file.hint') },
      { key: 'callouts', label: t('sheetviews.blocks.callouts'), value: (b?.callouts?.length ? b.callouts.map((c) => c.name + (c.file ? ' @ ' + c.file : '')) : STARTER_CALLOUTS).join('\n'), multi: true, hint: t('sheetviews.blocks.callouts.hint') },
      { key: 'auto', label: t('sheetviews.blocks.auto'), value: b?.auto === false ? 'no' : 'yes', choices: [['yes', t('sheetviews.blocks.auto.yes')], ['no', t('sheetviews.blocks.auto.no')]] },
    ] });
    if (!v) return;
    const callouts = v.callouts.split('\n').map((l) => { const [name, file] = l.split('@').map((x) => x.trim()); return name ? { name, file: file || '' } : null; }).filter(Boolean);
    edit(setViewBlocks(state.set, { label: { name: v.label.trim(), file: v.labelfile.trim() }, callouts, auto: v.auto === 'yes' }), t('sheetviews.blocks.done'));
  }

  /** The block as the drawing needs it: from its own drawing when the choice names one. */
  async function bring(choice) {
    if (doc.blocks.has(choice.name)) return true;
    if (choice.file && state.folder) {
      try { const def = await blockFromFile(state.folder, choice.file, choice.name); if (def && ensureBlock(doc, choice.name, def)) return true; } catch (err) { print(t('sheetviews.block.failed', { block: choice.name, file: choice.file, why: err.message })); return false; }
    }
    if (ensureBlock(doc, choice.name)) return true;
    print(t('sheetviews.block.missing', { block: choice.name }));
    return false;
  }

  async function place(viewId, auto = false) {
    const v = findView(state.set, viewId), sheet = v && findSheet(state.set, v.sheet);
    const choice = state.set.viewBlocks?.label || { name: STARTER_LABEL, file: '' };
    if (!sheet || !(await openOn(sheet))) { print(t('sheetviews.notopen', { sheet: sheet ? sheetLabel(sheet) : '' })); return; }
    if (!(await bring(choice))) return;
    const e = placeLabel(doc, state.set, viewId, { layoutName: sheet.layout, block: choice.name });
    print(e ? t(auto ? 'sheetviews.label.auto' : 'sheetviews.label.done', { view: viewLabel(v) }) : t('sheetviews.label.failed', { view: viewLabel(v) }));
  }
  async function placelabel() {
    const sheet = selectedSheet();
    const list = (sheet ? viewsOfSheet(state.set, sheet.id) : []).concat(sheet ? [] : viewsOf(state.set));
    if (!list.length) { print(t('sheetviews.nonein')); return; }
    const pick = await pickList({ title: t('sheetviews.label.title'), text: t('sheetviews.label.text'), items: list.map((v) => [v.id, viewLabel(v)]), multi: false });
    if (pick?.length) await place(pick[0]);
  }

  async function placecallout() {
    const list = viewsOf(state.set);
    if (!list.length) { print(t('sheetviews.nonein')); return; }
    const blocks = state.set.viewBlocks?.callouts?.length ? state.set.viewBlocks.callouts : STARTER_CALLOUTS.map((name) => ({ name, file: '' }));
    const v = await formDialog({ title: t('sheetviews.callout.title'), text: t('sheetviews.callout.text'), fields: [
      { key: 'view', label: t('sheetviews.callout.view'), value: list[0].id, choices: list.map((x) => [x.id, viewLabel(x)]) },
      { key: 'block', label: t('sheetviews.callout.block'), value: blocks[0].name, choices: blocks.map((b) => [b.name, b.name]) },
    ] });
    if (!v) return;
    const choice = blocks.find((b) => b.name === v.block);
    if (!(await bring(choice))) return;
    const c = center();
    const e = placeCallout(doc, state.set, v.view, choice.name, c);
    print(e ? t('sheetviews.callout.done', { view: viewLabel(findView(state.set, v.view)) }) : t('sheetviews.callout.failed'));
  }

  /** Refresh: the open drawing live, the others through the set's file access (changed ones saved). */
  async function refreshviews() {
    busy(true);
    try {
      let set = state.set, labels = 0, callouts = 0, scales = 0, removed = 0;
      const broken = [], lines = [];
      const sheets = allSheets(set).map((x) => x.sheet);
      const mine = sheets.filter((s) => isOpen(s));
      const files = [...new Set(mine.map((s) => s.file))];
      if (mine.length) {   // the drawing on screen: live, one undo step each way
        const r = syncViews(doc, set, mine.map((s) => ({ id: s.id, layout: s.layout })));
        set = r.set;
        if (r.gone.length) { const ids = new Set(r.gone); set = { ...set, views: viewsOf(set).filter((x) => !ids.has(x.id)) }; if (!set.views.length) delete set.views; removed += r.gone.length; }
        scales += r.scales;
      }
      const io = state.writable && state.folder ? await refreshSet(set, state.folder, { skip: files }) : { set, labels: 0, callouts: 0, broken: [], files: [], notes: [], scales: 0, removed: 0 };
      set = io.set; scales += io.scales; removed += io.removed;
      if (mine.length) {
        const r = refreshViewBlocks(doc, set);
        labels += r.labels; callouts += r.callouts;
        for (const b of r.broken) broken.push({ file: files[0], block: b.block });
        if (r.changed) lines.push(t('sheetviews.refresh.open', { n: r.changed }));
      }
      labels += io.labels; callouts += io.callouts; broken.push(...io.broken);
      for (const f of io.files) lines.push(t('sheetviews.refresh.file', { file: f }));
      for (const n of io.notes) lines.push(n);
      if (set !== state.set) edit(set);
      print(t('sheetviews.refresh.done', { labels, callouts }));
      for (const l of lines) print('  ' + l);
      if (removed) print('  ' + t('sheetviews.refresh.removed', { n: removed }));
      for (const b of broken) print('  ' + t('sheetviews.refresh.broken', { block: b.block, file: b.file }));
      if (!state.writable) print('  ' + t('sheetviews.refresh.readonly'));
    } catch (err) { print(t('sheetviews.refresh.failed', { why: err.message })); } finally { busy(false); }
  }

  /** The named page setups of a drawing (default: the set's template drawing): the plot uses the chosen one for every sheet, writing nothing into them. */
  async function pageset() {
    const cur = state.set.pageSetup;
    const file = cur?.file || state.set.template?.file || '';
    if (!file) { print(t('sheetset.ps.notemplate')); return; }
    let names;
    try { names = setupsIn((await openDrawing(state.folder, file)).doc); } catch (err) { print(t('sheetset.ps.failed', { file, why: err.message })); return; }
    const items = [['', t('sheetset.ps.none')], ...names.map((n) => [n, n])];
    const pick = await pickList({ title: t('sheetset.ps.title'), text: t('sheetset.ps.text', { file }), items: items.map(([v, l]) => [v, l]), multi: false });
    if (!pick) return;
    const name = pick[0];
    edit(setPageSetup(state.set, name ? { file: cur?.file || '', name } : null), name ? t('sheetset.ps.done', { name }) : t('sheetset.ps.cleared'));
  }

  return { views, viewblocks, placelabel, placecallout, refreshviews, pageset };
}
