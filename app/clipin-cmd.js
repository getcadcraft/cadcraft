/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipin-cmd.js — MW.1206: Ctrl+V takes what another CadCraft window or another program put on the system clipboard, and PASTESPEC (PA)
 * lists what is there and pastes the one form you choose.
 *
 * The order of a plain Ctrl+V (cadcraft.js `paste` event, then PASTECLIP):
 *   1. a field somewhere else on the page keeps its paste                      (unchanged)
 *   2. XML pasted at a text prompt; text typed at the command line            (unchanged)
 *   3. a picture file (PNG, JPEG): CadCraft's own picture of its copy gives its objects, any other is a picture   (unchanged)
 *   4. a file copied in a file manager that an add-on reads                    (unchanged)
 *   5. spreadsheet cells when CadCraft's own copy is waiting                   (unchanged)
 *   6. one line of text into the empty command line                            (unchanged, FX.399)
 *   7. NEW: objects from the system clipboard when they are newer than our own copy (a tie goes to our own); then, with the pointer over
 *      the drawing, a vector drawing (the SVG dialog), DXF text (as a paste of a clip), several lines of text (a paragraph at the pointer)
 *      — these three only when our own clipboard is empty or the system clipboard has been written to since our copy
 *   8. our own clipboard, as before
 * Everything that comes in is untrusted: objects pass readClip, SVG readSvg, DXF the DXF reader; nothing is fetched.
 */
import { commandRegistry, pasteFollow, pasteTextObject } from './commands.js';
import { t } from './i18n.js';
import { entriesOf, pickPaste, CUSTOM_TYPE, TEXT_LIMIT } from './clipin.js';
import { readClip, makeClip } from './clipboard.js';
import { bringInSvg } from './svgin-cmd.js';
import { tablesLooksLikeCells } from './tables-cmd.js';
import { Doc } from './doc.js';

const def = commandRegistry.add;
const enc = (s) => new TextEncoder().encode(s);

/** The forms in a paste EVENT's clipboardData (no permission needed; the browser gives the standard types, and sometimes ours). */
export function formsFromEvent(dt) {
  const get = (ty) => { try { return String(dt?.getData(ty) || ''); } catch { return ''; } };
  const types = [...(dt?.types || [])];
  return { types: [...types, ...[...(dt?.items || [])].filter((i) => i.kind === 'file').map((i) => i.type)], text: get('text/plain'), svg: get('image/svg+xml'), html: get('text/html'), custom: get(CUSTOM_TYPE), event: true };
}

/** The forms through the async clipboard API (may ask the person once). Blobs over the limits are not read. */
export async function formsFromApi() {
  const out = { types: [], text: '', svg: '', html: '', custom: '', blobs: {} };
  const items = await navigator.clipboard.read();
  const lim = (ty) => (ty === CUSTOM_TYPE ? 2.5 * 1048576 : TEXT_LIMIT);
  for (const item of items) {
    for (const ty of item.types) {
      if (!out.types.includes(ty)) out.types.push(ty);
      try {
        if (ty === 'text/plain' || ty === 'image/svg+xml' || ty === 'text/html' || ty === CUSTOM_TYPE) {
          const b = await item.getType(ty);
          if (b.size > lim(ty)) continue;
          const key = ty === CUSTOM_TYPE ? 'custom' : ty === 'text/plain' ? 'text' : ty === 'text/html' ? 'html' : 'svg';
          if (!out[key]) out[key] = await b.text();
        } else if (/^image\/(png|jpeg)$/i.test(ty) && !out.blobs.picture) out.blobs.picture = await item.getType(ty);
      } catch { /* that form could not be read */ }
    }
  }
  return out;
}

/** May the page read the clipboard without asking? */
export async function canReadQuietly() {
  try { return !!navigator.clipboard?.read && (await navigator.permissions.query({ name: 'clipboard-read' })).state === 'granted'; } catch { return false; }
}

const cells = (s) => { try { return tablesLooksLikeCells(s); } catch { return false; } };
export const entries = (forms) => entriesOf(forms, { cells });

/** DXF text → a clip of everything in it, read the way Open reads (a scratch drawing), or { error }. */
async function clipFromDxf(text) {
  if (text.length > TEXT_LIMIT) return { error: t('clipin.too_big', { mb: TEXT_LIMIT / 1048576 }) };
  const { readDxfAsync } = await import('./dxf-read-async.js');
  let drawing;
  const wrapped = !/^\s*0\s*\r?\n\s*SECTION\b/i.test(text) ? '0\nSECTION\n2\nENTITIES\n' + text.replace(/\s*$/, '\n') + '0\nENDSEC\n0\nEOF\n' : text;
  try { drawing = (await readDxfAsync(enc(wrapped))).drawing; } catch (e) { return { error: String(e?.message || t('clipin.dxf.unreadable')) }; }
  const scratch = new Doc();
  try { scratch.load(drawing); } catch (e) { return { error: String(e?.message || t('clipin.dxf.unreadable')) }; }
  const ids = new Set([...scratch.entities.values()].filter((e) => e.type !== 'viewport').map((e) => e.id));
  const clip = ids.size ? makeClip(scratch, ids) : null;
  if (!clip) return { error: t('clipin.dxf.empty') };
  const r = readClip(clip);   // the door every outside clip goes through
  return r.clip ? { clip: r.clip } : { error: r.error };
}

/** Paste one entry the way its form pastes. → true when it was handled. */
async function pasteEntry(c, e, forms, orig = false) {
  if (e.kind === 'objects') { c.print(t('clipin.from_system')); if (orig) return { clip: e.clip }; await pasteFollow(c, e.clip, 'PASTECLIP'); return { handled: true }; }
  if (orig) return null;
  if (e.kind === 'svg') {
    if (e.text.length > TEXT_LIMIT) { c.print(t('clipin.too_big', { mb: TEXT_LIMIT / 1048576 })); return { handled: true }; }
    c.print(t('clipin.svg.found'));
    await bringInSvg(c, enc(e.text), t('clipin.name'));
    return { handled: true };
  }
  if (e.kind === 'dxf') {
    const r = await clipFromDxf(e.text);
    if (r.error) { c.print(t('clipin.dxf.refused', { why: r.error })); return { handled: true }; }
    c.print(t('clipin.dxf.found', { objects: t('cmd.n.objects', { n: r.clip.entities.length }) }));
    await pasteFollow(c, r.clip, 'PASTECLIP');
    return { handled: true };
  }
  if (e.kind === 'text') { await pasteTextObject(c, e.text); return { handled: true }; }
  return null;
}

/** Called by PASTECLIP and PASTEORIG: → { clip } (objects to paste as an own clip), { handled: true } (done here), or null (CadCraft's own clipboard). */
export function installSystemPaste(host) {
  host.systemPaste = async (c, { orig = false } = {}) => {
    try {
      let forms = null;
      const st = host.sysStage; host.sysStage = null;
      if (st && Date.now() - st.at < 3000) forms = st.forms;
      else if (await canReadQuietly()) forms = await formsFromApi();
      if (!forms) return null;
      const e = entries(forms);
      for (const n of e.notes) if (n) c.print(t('clipin.refused', { why: n }));
      const own = c.engine.clipboard.get().clip || null;
      const pick = pickPaste(e, { own, sentCopy: !!host.systemCopied, textOk: st ? st.textOk !== false : true });
      if (!pick) { if (e.header && !own) c.print(t('clipin.header_only')); return null; }
      return await pasteEntry(c, pick, forms, orig);
    } catch { return null; }
  };
}

// ---- PASTESPEC (PA): what the clipboard holds now, by plain names ----
const NAMES = { objects: 'clipin.kind.objects', svg: 'clipin.kind.svg', dxf: 'clipin.kind.dxf', text: 'clipin.kind.text', cells: 'clipin.kind.cells', picture: 'clipin.kind.picture' };

function askForm(c, list) {
  return new Promise((resolve) => {
    const h = (tag, props = {}, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) { if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'className' || k === 'checked' || k === 'id') e[k] = v; else e.setAttribute(k, v); }
      e.append(...kids.filter((x) => x !== null));
      return e;
    };
    const rows = list.map((x, i) => h('label', { style: 'display:flex;gap:.4rem;align-items:center' }, h('input', { type: 'radio', name: 'pastespec', value: String(i), checked: i === 0, dataset: { pastespec: 'row-' + x.kind } }), h('span', {}, t(NAMES[x.kind]) + (x.note ? ' (' + x.note + ')' : ''))));
    const cancel = h('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { pastespec: 'cancel' } }, t('clipin.spec.cancel'));
    const okb = h('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { pastespec: 'ok' } }, t('clipin.spec.ok'));
    const form = h('form', { method: 'dialog' },
      h('div', { className: 'cc-plot-head dlg-head-cc' }, h('h2', { className: 'cc-h', id: 'cc-pspec-title' }, t('clipin.spec.title'))),
      h('div', { style: 'display:grid;gap:.5rem;padding:.75rem' }, h('p', { className: 'cc-note', style: 'margin:0' }, t(list.length === 1 ? 'clipin.spec.one' : 'clipin.spec.many')), ...rows),
      h('div', { className: 'cc-plot-foot dlg-foot-cc' }, cancel, okb));
    const dlg = h('dialog', { className: 'cc-dialog', style: 'width:min(28rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-pspec-title', dataset: { pastespec: '' } }, form);
    let done = false;
    const end = (v) => { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); };
    cancel.addEventListener('click', () => end(null));
    dlg.addEventListener('cancel', () => end(null));
    form.addEventListener('submit', (ev) => { ev.preventDefault(); const r = dlg.querySelector('input[name="pastespec"]:checked'); end(r ? list[Number(r.value)] : null); });
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('input:checked')?.focus();
  });
}

def('PASTESPEC', ['PA'], async (c) => {
  if (typeof document === 'undefined' || !document.body) { c.print(t('clipin.spec.help')); return; }
  const host = c.host;
  let forms = null;
  try { if (navigator.clipboard?.read) forms = await formsFromApi(); } catch { c.print(t('pic.paste.denied')); }
  if (!forms) { const st = host.sysStage; host.sysStage = null; forms = st && Date.now() - st.at < 3000 ? st.forms : { types: [], text: '' }; }
  const e = entries(forms);
  for (const n of e.notes) if (n) c.print(t('clipin.refused', { why: n }));
  const list = e.list.filter((x) => x.kind !== 'objects' || x.clip);
  const own = c.engine.clipboard.get().clip || null;
  // CadCraft's own clipboard is one more form unless the system clipboard holds that very copy
  if (own && !list.some((x) => x.kind === 'objects' && x.clip.id === own.id)) list.push({ kind: 'objects', clip: own, own: true });
  // objects: newest first; then the vector drawing, DXF, text, cells, a picture
  const rank = { objects: 0, svg: 1, dxf: 2, text: 3, cells: 3, picture: 4 };
  list.sort((a, b) => (rank[a.kind] - rank[b.kind]) || (a.kind === 'objects' ? (b.clip.time || 0) - (a.clip.time || 0) : 0));
  if (!list.length) { c.print(t('clipin.spec.empty')); return; }
  const pick = list.length === 1 ? list[0] : await askForm(c, list);
  host.focusCommandLine?.();
  if (!pick) { c.print(t('clipin.spec.cancelled')); return; }
  if (list.length === 1) c.print(t('clipin.spec.only', { form: t(NAMES[pick.kind]) }));
  if (pick.kind === 'cells' || pick.kind === 'picture') {   // these two start their own commands: after this one ends
    const hook = host.pasteHooks?.[pick.kind];
    if (!hook) { c.print(t('clipin.spec.unavailable')); return; }
    setTimeout(() => hook(pick.kind === 'cells' ? pick.text : forms.blobs?.picture), 60);
    return;
  }
  await pasteEntry(c, pick, forms);
}, { noRepeat: true, keepSelection: true, help: () => t('clipin.spec.help') });
