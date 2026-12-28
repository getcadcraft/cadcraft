/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vault-ui.js — CadCraft's side of the Documents panel (0.8 SU.1058, sessions `sx-vault`, `vault-08`; DOCUMENTS / DOCS, vault-cmd.js).
 * The panel itself is lib/vault's vault-panel.js (./vault/, a byte copy, the same in every app); this file hands it what only a
 * drawing app has: opening a DWG / DXF, checking in the open drawing in its own format with its linked drawings (xref.js) as links,
 * the title-block fields, the revision block (vault-block.js), a revision's copy and the compare of two revisions (vault-compare.js),
 * and the SAVE guard (saveBlocked). Loaded on first use by cadcraft.js (host.vaultPanel).
 *
 *   installVaultPanel({ stage, doc, host, el, t, print, ask, focusCommandLine, fileHost, openFile, currentBytes }) → { open, close, node, saveBlocked }
 *     openFile(File) opens a drawing in CadCraft (openLocal)        currentBytes() → { bytes, format } the drawing as SAVE writes it
 *     host.setCompareMarks(marks | null), host.centerOn(x, y)       optional: colour the drawing / jump to a change (cad-08's lines)
 */
import { createVaultPanel } from './vault/vault-panel.js';
import { linksFromXrefs, revisionTable } from './vault/vault-links.js';
import { fillVaultFields, errorKey } from './vault/vault-model.js';
import { stateKey } from './vault/vault-model.js';
import { xrefs } from './xref.js';
import { fillTitleBlocks } from './sheetset.js';
import { placeRevBlock, refreshRevBlock } from './vault-block.js';
import { compareRevisions, revisionPair, revisionFileName } from './vault-compare.js';
import { compareDrawings, markPrims } from './drawing-compare.js';
import { proposalItems, applyItem } from './proposal-apply.js';

const base = (p) => String(p).split('/').pop();

export function installVaultPanel({ stage, doc, host, el, t, print, focusCommandLine, fileHost, openFile, currentBytes }) {
  let H = null;           // the panel's helpers, handed over on the first call that needs them
  let cmp = null;         // the comparison being shown: { id, from, to, totals, items, same, truncated, marks }
  const btn = (...a) => H.btn(...a);
  const run = (fn) => H.run(fn);
  const isOpen = (rec) => !!rec && doc.meta?.vault?.id === rec.id && doc.meta?.vault?.folder === H.st.folder;

  // ---- a revision's copy and the compare of two revisions (vault-compare.js; D7.31's drawing-compare.js does the comparing)
  const clearMarks = () => { host.setCompareMarks?.(null); };
  function revActions(rec, r) {
    const others = rec.revs.filter((x) => x.rev !== r.rev);
    const pick = others.length ? el('select', { className: 'cc-select', 'aria-label': t('sx.vault.cmp.against', { rev: r.rev }), dataset: { vaultAgainst: r.rev } },
      el('option', { value: '' }, t('sx.vault.cmp.previous')), ...others.map((x) => el('option', { value: x.rev }, x.rev))) : null;
    return el('span', { className: 'cc-vault-acts' },
      btn(t('sx.vault.act.opencopy'), () => run(async () => {
        const bytes = await H.st.vault.revBytes(rec.id, r.rev);
        if (!bytes) { H.st.error = t('sx.vault.cmp.err.missing_copy'); return; }
        await openFile(new File([bytes], revisionFileName(rec, r.rev)));   // a plain copy: no doc.meta.vault, so SAVE never touches the vault's file
        H.st.error = ''; H.st.notice = t('sx.vault.opened.copy', { name: rec.path, rev: r.rev }); print(H.st.notice);
        panel.close();   // a modal dialog: the copy was opened to be seen
      }), 'cc-linkbtn', { vaultOpenRev: r.rev }),
      pick ? btn(t('sx.vault.act.compare'), () => compare(rec, r.rev, pick.value), 'cc-linkbtn', { vaultCompare: r.rev }) : null, pick);
  }
  async function compare(rec, rev, against) {
    const pair = revisionPair(rec, rev, against);
    if (!pair) { H.st.error = t('sx.vault.cmp.err.nopair'); H.render(); return; }
    return run(async () => {
      const { marksOf } = await import('./history-ui.js');
      const r = await compareRevisions(H.st.vault, rec, pair.from, pair.to, { marks: marksOf });
      if (r.error) { cmp = null; clearMarks(); H.st.error = t('sx.vault.cmp.err.' + r.error, { why: r.why || '' }); return; }
      H.st.error = ''; cmp = { id: rec.id, ...r };
      host.setCompareMarks?.(r.marks || null);
      print(t('sx.vault.cmp.done', { from: r.from, to: r.to, added: r.totals.added, removed: r.totals.removed, changed: r.totals.changed }));
    });
  }
  function compareView() {
    const c = cmp;
    return el('section', { className: 'cc-vault-compare', dataset: { vaultCompareResult: '' }, 'aria-label': t('sx.vault.cmp.title', { from: c.from, to: c.to }) },
      el('h3', { className: 'cc-hist-h3' }, t('sx.vault.cmp.title', { from: c.from, to: c.to })),
      el('p', { className: 'cc-note' }, c.same ? t('sx.vault.cmp.same') : t('sx.vault.cmp.counts', c.totals)),
      c.items.length ? el('ul', { className: 'cc-hist-items' }, ...c.items.map((i) => el('li', {}, el('button', { type: 'button', className: 'cc-hist-item is-' + i.kind, disabled: !i.at || !host.centerOn,
        onclick: () => i.at && host.centerOn?.(i.at.x, i.at.y) }, el('span', { className: 'cc-hist-chip', 'aria-hidden': 'true' }), el('span', { className: 'cc-hist-kind' }, t('sx.vault.cmp.kind.' + i.kind)), ' ',
        i.label + (i.what.length ? ' (' + i.what.map((w) => t('hist.what.' + w)).join(', ') + ')' : ''))))) : null,
      c.truncated ? el('p', { className: 'cc-note' }, t('sx.vault.cmp.more', { n: c.items.length })) : null,
      btn(t('sx.vault.cmp.clear'), () => { cmp = null; clearMarks(); H.render(); }, 'btn-line'));
  }

  // ---- MW.1186: propose changes to a file you cannot check out; review what was proposed for the one you hold
  const readDoc = async (bytes, name) => {
    const [{ readDrawingBytes }, { Doc }] = await Promise.all([import('./agents.js'), import('./doc.js')]);
    const d = new Doc();
    d.load((await readDrawingBytes(bytes, name)).drawing);
    return d;
  };
  const dockStyle = 'top:auto;bottom:.5rem;width:min(64rem,calc(100% - 1rem));max-height:46%;overflow:auto';   // under the bar's own look (left 50%, centred), at the foot of the stage
  let propBar = null, review = null, offLoad = null;
  const dropBar = () => { propBar?.remove(); propBar = null; offLoad?.(); offLoad = null; };
  const watchLoad = () => { offLoad?.(); offLoad = doc.on?.((kind) => { if (kind === 'load' && !doc.meta?.vaultProposal) { dropBar(); closeReview(true); } }) || null; };
  const stem = (p) => base(p);

  /** Propose changes: a working copy of the newest revision opens as a file of its own (never the folder's file), with a bar to send it. */
  async function propose(rec, h) {
    H = h;
    await run(async () => {
      const bytes = await H.st.vault.revBytes(rec.id, rec.rev);
      if (!bytes || !(await H.st.fsx.read(rec.path))) { H.st.error = t('sx.vault.err.missing_file'); return; }
      closeReview(true); dropBar();
      await openFile(new File([bytes], revisionFileName(rec, rec.rev)));   // a plain copy, like Open copy: SAVE has no vault file to write
      doc.meta.vaultProposal = { id: rec.id, path: rec.path, rev: rec.rev, folder: H.st.folder, owner: rec.lock?.user || '' };
      if (Number.isFinite(doc.version)) doc.savedVersion = doc.version;
      H.st.error = ''; H.st.notice = t('sx.vault.prop.opened', { name: rec.path, rev: rec.rev }); print(H.st.notice);
      showBar(rec);
      panel.close();
    });
  }
  function showBar(rec) {
    const info = doc.meta.vaultProposal;
    const note = el('input', { type: 'text', className: 'cc-input', maxLength: 500, 'aria-label': t('sx.vault.prop.note'), placeholder: t('sx.vault.prop.note'), dataset: { vaultPropnote: '' } });
    const err = el('p', { className: 'cc-note cc-vault-error', role: 'alert', hidden: true, dataset: { vaultPropError: '' } });
    const say = (msg) => { err.textContent = msg; err.hidden = !msg; };
    const send = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { vaultPropsend: '' }, onclick: async () => {
      send.disabled = true;
      try { say(await sendProposal(note.value.trim())); } catch (e) { console.error(e); say(t('sx.vault.err.other', { why: e?.message || '' })); }
      send.disabled = false;
    } }, t('sx.vault.prop.send'));
    const discard = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vaultPropdiscard: '' }, onclick: () => { delete doc.meta.vaultProposal; dropBar(); print(t('sx.vault.prop.discarded')); } }, t('sx.vault.prop.discard'));
    propBar = el('section', { className: 'cc-cmpbar', 'aria-label': t('sx.vault.prop.bar', { name: stem(info.path), rev: info.rev }), dataset: { vaultPropbar: '' } },
      el('strong', { className: 'cc-cmpbar-title' }, t('sx.vault.prop.bar', { name: stem(info.path), rev: info.rev })),
      el('div', { className: 'cc-cmpbar-row' }, note, send, discard), err);
    propBar.style.cssText = dockStyle;
    stage.append(propBar);
    watchLoad();
  }
  /** → '' when sent, else the sentence for the bar. */
  async function sendProposal(noteText) {
    const info = doc.meta?.vaultProposal;
    const v = H?.st.vault;
    if (!info || !v) return t('sx.vault.err.other', { why: '' });
    const rec = await v.file(info.id);
    if (!rec) return t(errorKey('not_found'));
    const cur = currentBytes();
    const want = rec.kind === 'dxf' ? /^dxf/.test(cur.format) : cur.format === 'dwg';
    if (!want) return t('sx.vault.err.format', { name: rec.path });
    const baseBytes = await v.revBytes(info.id, info.rev);
    if (!baseBytes) return t('sx.vault.prop.err.nobase');
    let diff;
    try { diff = compareDrawings(await readDoc(baseBytes, 'base.' + rec.kind), await readDoc(cur.bytes, 'proposal.' + rec.kind)).totals; } catch (e) { return t('sx.vault.prop.err.read', { why: e?.message || '' }); }
    if (!diff.added && !diff.removed && !diff.changed) return t('sx.vault.prop.err.nodiff', { rev: info.rev });
    const r = await v.propose(info.id, cur.bytes, { note: noteText, ext: rec.kind, base: info.rev });
    if (!r.ok) return t(errorKey(r.code), { who: r.lock?.user || '', machine: r.lock?.machine || '', state: '' });
    delete doc.meta.vaultProposal;
    if (Number.isFinite(doc.version)) doc.savedVersion = doc.version;
    dropBar();
    H.st.error = ''; H.st.notice = t('sx.vault.prop.sent', { n: r.n, name: rec.path, rev: info.rev }); print(H.st.notice);
    await H.refresh();
    return '';
  }

  // review: one proposal at a time, in a dock over the drawing (the panel closes, so the drawing and its marks can be seen)
  const decided = (it) => (it.state === 'accepted' && doc.undoStack.length < it.mark ? ((it.state = 'pending'), true) : false);   // an Undo took it back
  const tally = () => { for (const it of review.items) decided(it); const n = (k) => review.items.filter((i) => i.state === k).length; return { pending: n('pending'), accepted: n('accepted'), declined: n('declined') }; };
  function setMarks() {
    if (!review) { clearMarks(); return; }
    const spaces = new Map();
    for (const it of review.items) {
      if (it.state !== 'pending') continue;
      const sp = spaces.get(it.space) || { name: it.space, added: [], removed: [], changed: [] };
      if (it.kind === 'added') sp.added.push(it.entity); else if (it.kind === 'removed') sp.removed.push(it.entity); else sp.changed.push({ a: it.was, b: it.entity });
      spaces.set(it.space, sp);
    }
    const out = new Map();
    for (const [k, sp] of spaces) out.set(k, { added: sp.added.flatMap((e) => markPrims(e, review.prop.blocks)), removed: sp.removed.flatMap((e) => markPrims(e, review.base.blocks)),
      oldChanged: sp.changed.flatMap((c) => markPrims(c.a, review.base.blocks)), newChanged: sp.changed.flatMap((c) => markPrims(c.b, review.prop.blocks)) });
    host.setCompareMarks?.(out.size ? out : null);
  }
  function closeReview(quiet) { if (!review) return; review.off?.(); review.dock?.remove(); review = null; if (quiet !== 'keep') clearMarks(); }
  async function startReview(rec, h) {
    H = h;
    if (!isOpen(rec)) { H.st.error = t('sx.vault.prop.err.notopen'); H.render(); return; }
    const p = (rec.proposals || []).find((x) => x.state === 'open');
    if (!p) { H.st.error = t('sx.vault.prop.err.none'); H.render(); return; }
    await run(async () => {
      const [pb, bb] = [await H.st.vault.proposalBytes(rec.id, p.n), await H.st.vault.revBytes(rec.id, p.base?.rev)];
      if (!bb) { H.st.error = t('sx.vault.prop.err.nobase'); return; }
      let baseDoc, propDoc;
      try {
        if (!pb) throw new Error(t('sx.vault.err.missing_file'));
        [baseDoc, propDoc] = [await readDoc(bb, revisionFileName(rec, p.base.rev)), await readDoc(pb, 'proposal-' + p.n + '.' + rec.kind)];   // read as any opened drawing; nothing in it runs
      } catch (e) { H.st.error = t('sx.vault.prop.err.read', { why: e?.message || '' }); return; }
      const built = proposalItems(baseDoc, propDoc, doc);
      closeReview(true); dropBar();
      review = { rec, p, base: baseDoc, prop: propDoc, items: built.items.map((it) => ({ ...it, state: it.conflict ? 'declined' : 'pending' })), older: p.base?.sha && p.base.sha !== rec.sha ? p.base.rev : '' };
      review.off = doc.on?.((kind) => { if (kind === 'load' && review) { queueMicrotask(() => closeReview()); return; } if (kind === 'change' && review) queueMicrotask(() => { if (review) { setMarks(); showReview(); } }); }) || null;   // an Undo puts the line back to Waiting
      setMarks(); showReview();
      panel.close();
    });
  }
  function showReview() {
    const R = review;
    if (!R) return;
    const typed = R.dock?.querySelector('[data-vault-prop-closenote]')?.value || '';   // the note stays while the list is redrawn
    R.dock?.remove();
    const cnt = tally();
    const kind = (it) => t('sx.vault.cmp.kind.' + it.kind);
    const noteLine = (it) => (it.conflict ? t('sx.vault.prop.item.' + it.conflict) : '');
    const items = R.items.map((it) => {
      const notes = (it.notes || []).map((n) => t(n.kept ? 'sx.vault.prop.item.kept' : 'sx.vault.prop.item.brought', { kind: t('sx.vault.prop.what.' + n.kind), name: n.name })).join('; ');
      const zoom = el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !it.at || !host.centerOn, dataset: { vaultPropZoom: it.id }, onclick: () => it.at && host.centerOn?.(it.at.x, it.at.y) }, t('sx.vault.prop.zoom'));
      const acc = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', disabled: it.state === 'accepted', dataset: { vaultPropAccept: it.id }, onclick: () => decide(it, 'accepted') }, t('sx.vault.prop.accept'));
      const dec = el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: it.state === 'declined', dataset: { vaultPropDecline: it.id }, onclick: () => decide(it, 'declined') }, t('sx.vault.prop.decline'));
      return el('li', { dataset: { vaultPropItem: it.id, vaultPropKind: it.kind, vaultPropState: it.state, ...(it.conflict ? { vaultPropConflict: it.conflict } : {}) } },
        el('span', { className: 'cc-hist-chip is-' + it.kind, 'aria-hidden': 'true' }), ' ', el('strong', {}, kind(it)), ' ',
        it.words + (it.what.length ? ' (' + it.what.map((w) => t('hist.what.' + w)).join(', ') + ')' : ''), ' ',
        el('span', { className: 'cc-note' }, [t('sx.vault.prop.state.' + it.state), noteLine(it), notes].filter(Boolean).join(' · ')), ' ', zoom, acc, dec);
    });
    const closeNote = el('input', { type: 'text', className: 'cc-input', maxLength: 500, placeholder: t('sx.vault.prop.closenote', { who: R.p.by }), 'aria-label': t('sx.vault.prop.closenote', { who: R.p.by }), dataset: { vaultPropClosenote: '' } });
    closeNote.value = typed;
    const err = el('p', { className: 'cc-note cc-vault-error', role: 'alert', hidden: true, dataset: { vaultPropError: '' } });
    R.dock = el('section', { className: 'cc-cmpbar', 'aria-label': t('sx.vault.prop.review.title', { n: R.p.n, who: R.p.by, rev: R.p.base?.rev || '' }), dataset: { vaultReview: R.p.n } },
      el('strong', { className: 'cc-cmpbar-title' }, t('sx.vault.prop.review.title', { n: R.p.n, who: R.p.by, rev: R.p.base?.rev || '' })),
      R.p.note ? el('p', { className: 'cc-note' }, t('sx.vault.prop.review.note', { note: R.p.note })) : null,
      R.older ? el('p', { className: 'cc-note', dataset: { vaultPropOlder: '' } }, t('sx.vault.prop.review.older', { rev: R.older, now: R.rec.rev })) : null,
      el('p', { className: 'cc-note', role: 'status', dataset: { vaultPropCounts: '' } }, items.length ? t('sx.vault.prop.review.counts', cnt) : t('sx.vault.prop.review.nochange')),
      items.length ? el('ul', { className: 'cc-hist-items' }, ...items) : null,
      el('div', { className: 'cc-cmpbar-row' }, closeNote,
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vaultPropAcceptall: '' }, disabled: !cnt.pending && !R.items.some((i) => i.state === 'declined' && !i.conflict), onclick: () => acceptAll() }, t('sx.vault.prop.acceptall')),
        el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { vaultPropClose: '' }, onclick: async () => { err.textContent = await closeProposal(closeNote.value.trim()); err.hidden = !err.textContent; } }, t('sx.vault.prop.close')),
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vaultPropLater: '' }, onclick: () => closeReview() }, t('sx.vault.prop.later'))),
      el('p', { className: 'cc-note' }, t('sx.vault.prop.closeinfo')), err);
    R.dock.style.cssText = dockStyle;
    stage.append(R.dock);
  }
  function decide(it, to) {
    if (!review) return;
    tally();
    if (to === 'accepted') {
      if (it.state === 'accepted') return;
      const r = applyItem(doc, it, review.prop, { label: t('sx.vault.prop.undo.accept') });
      if (!r.ok) { print(t('sx.vault.prop.err.' + r.code)); it.state = 'declined'; } else { it.state = 'accepted'; it.notes = r.notes; it.mark = doc.undoStack.length; }
    } else if (it.state !== 'accepted') it.state = 'declined';
    setMarks(); showReview();
  }
  function acceptAll() {
    if (!review) return;
    tally();
    for (const it of review.items) if (it.state !== 'accepted' && !(it.conflict && it.state === 'declined')) decide(it, 'accepted');
  }
  /** Close the proposal: the counts and the note go in the log; what is still waiting counts as declined. → '' or a sentence for the dock */
  async function closeProposal(noteText) {
    const R = review, v = H?.st.vault;
    if (!R || !v) return '';
    const c = tally();
    const r = await v.closeProposal(R.rec.id, R.p.n, { accepted: c.accepted, declined: c.pending + c.declined, note: noteText });
    if (!r.ok) return t(errorKey(r.code), { who: r.lock?.user || '', machine: r.lock?.machine || '', state: '' });
    H.st.error = ''; H.st.notice = t('sx.vault.prop.closed', { n: R.p.n, accepted: r.accepted, declined: r.declined }); print(H.st.notice);
    closeReview();
    await H.refresh();
    return '';
  }

  // the revision block: place it on the layout being viewed (else the first), and keep it current after a release
  const blockLabels = () => ({ rev: t('sx.vault.revblock.rev'), date: t('sx.vault.revblock.date'), by: t('sx.vault.revblock.by'), approver: t('sx.vault.revblock.approver'), note: t('sx.vault.revblock.note') });
  const blockRec = async (rec) => (await H.st.vault.file(rec.id)) || rec;
  async function revBlock(rec) {
    const fresh = await blockRec(rec);
    const lay = doc.layout || doc.layouts?.[0];
    if (!lay) { H.st.error = t('sx.vault.revblock.nolayout'); return; }
    const rows = revisionTable(fresh);
    const r = placeRevBlock(doc, lay.name, rows, { labels: blockLabels(), undo: t('sx.vault.revblock.undo') });
    H.st.error = '';
    H.st.notice = t('sx.vault.done.revblock.' + (r || 'same'), { layout: lay.name, n: rows.length }) + (rows.length ? '' : ' ' + t('sx.vault.revblock.none'));
    print(H.st.notice);
  }
  async function followBlock(rec) {
    if (!isOpen(rec)) return;
    const fresh = await blockRec(rec);
    refreshRevBlock(doc, revisionTable(fresh), { labels: blockLabels(), undo: t('sx.vault.revblock.undo') });
  }

  const app = {
    kinds: ['dwg', 'dxf'],
    facts: async (path, bytes) => (await import('./vault-facts.js')).vaultFacts(path, bytes),   // 0.16 MW.1310: the file list's Created and layout names
    factKinds: ['dwg', 'dxf'],
    extras: ['fields', 'revblock'],
    saveBlob: (name, data, mime) => host.saveBlob?.(name, data, mime),
    async open(rec, bytes, folder) {
      await openFile(new File([bytes], base(rec.path)));
      doc.meta.vault = { id: rec.id, path: rec.path, folder };
    },
    openRef: () => (doc.meta?.vault ? { id: doc.meta.vault.id, folder: doc.meta.vault.folder } : null),
    current(rec) {
      const cur = currentBytes();
      const want = rec.kind === 'dxf' ? /^dxf/.test(cur.format) : cur.format === 'dwg';
      if (!want) return { wrong: true };
      return { bytes: cur.bytes, links: rec.kind === 'dwg' ? linksFromXrefs(rec.path, xrefs(doc)) : undefined };
    },
    afterCheckin() { if (Number.isFinite(doc.version)) doc.savedVersion = doc.version; },
    async runExtra(name, rec, h) {
      H = h;
      if (name === 'fields') {
        const n = fillVaultFields(doc, rec, { fillTitleBlocks, stateLabel: (s) => t(stateKey(s)) });
        h.st.notice = t(n ? 'sx.vault.done.fields' : 'sx.vault.done.fields.none', { n }); print(h.st.notice); h.render();
        return true;
      }
      if (name === 'revblock') { await run(async () => revBlock(rec)); return true; }
      return false;
    },
    propose: (rec, h) => propose(rec, h),
    review: (rec, h) => startReview(rec, h),
    saveNote: () => (doc.meta?.vaultProposal ? t('sx.vault.prop.saveblocked') : null),
    revActions(rec, r, h) { H = h; return revActions(rec, r); },
    detail(rec, h) { H = h; return cmp && cmp.id === rec.id ? compareView() : null; },
    async afterApprove(rec, h) { H = h; await followBlock(rec); },
    onSelect() { cmp = null; clearMarks(); },
    onClose() { cmp = null; if (!review) clearMarks(); },   // MW.1186: the review closes the panel on purpose and keeps its own marks
  };
  // 0.8 SU.1058 step 8: a cloud folder, through the signed-in transport the host page or Studio hands over (window.ccVaultCloud = { request, available?, base? })
  Object.defineProperty(app, 'cloud', { get: () => (typeof window !== 'undefined' && window.ccVaultCloud) || null, configurable: true });
  const panel = createVaultPanel({ stage, el, t, print, focusCommandLine, fileHost, app });
  return panel;
}
