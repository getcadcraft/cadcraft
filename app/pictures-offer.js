/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pictures-offer.js — what a drawing that names picture files says when it opens (FX.613, suggestion #2174). No DOM: bin/test-cadcraft-ole-images.mjs
 * runs it in Node with a stand-in for the page's dialog and pickers.
 *
 * A DWG stores only where its pictures were (a path on the author's disk). A browser page cannot read a path, so the pictures
 * showed as frames with a file name and a note that said "type IMAGE". This lists the files that are missing by name and asks,
 * in the app's own dialog, for the files or for the folder that holds them; the drawing's own folder is tried first by the caller
 * where the host can read it (Studio). Formats CadCraft does not read (JPEG 2000, PCX, TGA, MrSID, …) are named as such, not
 * asked for again and again.
 *
 *   folderFromFiles(files)   → a folder as pictures.js loadPicturesFrom reads it ({ list, read }), from [{ path, read() }]
 *   offerMissingPictures(o)  → { missing, unread, n }: prints the list, asks, loads what was given
 */
import { t } from './i18n.js';
import { missingPictures, loadPicturesFrom, addPickedPictures, unreadPictureFormat, PIC_TYPES, jp2Notes } from './pictures.js';

const SHOWN = 8;
const names = (list) => list.slice(0, SHOWN).map((f) => String(f).split(/[\\/]/).pop()).join(', ') + (list.length > SHOWN ? ' + ' + (list.length - SHOWN) : '');

/** A set of files with relative paths ("images/logo.png") as a folder: `list()` the paths of the pictures in it, `read(path)` the bytes. */
export function folderFromFiles(files) {
  const by = new Map(files.filter((f) => PIC_TYPES[(f.path.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()]).map((f) => [f.path, f]));
  // i18n-ignore (internal error: the caller lists the missing pictures itself)
  return { list: async () => [...by.keys()], read: async (path) => { const f = by.get(path); if (!f) throw new Error('not in the folder'); return f.read(); } };
}

/**
 * `doc`; `ask` the app's dialog ({ title, text, buttons: [[id, label, class]] } → id); `print` the command line;
 * `lead(n, list)` replaces the first history line (MW.1401: another drawing's pictures); `pickFiles({ multiple })` → [{ name, bytes }]; `pickFolder()` → a folder as folderFromFiles gives it, or null; `redraw`.
 */
export async function offerMissingPictures({ doc, ask, print, pickFiles, pickFolder, redraw, lead = null }) {
  const missing = missingPictures(doc);
  if (!missing.length) return { missing: 0, unread: 0, n: 0 };
  const unread = missing.filter((f) => unreadPictureFormat(f)), asked = missing.filter((f) => !unreadPictureFormat(f));
  print(lead ? lead(missing.length, names(missing)) : t('pic.open.missing', { n: missing.length, list: names(missing) }));
  if (unread.length) print('  ' + t('pic.open.unread', { n: unread.length, list: names(unread) }));
  const result = { missing: missing.length, unread: unread.length, n: 0 };
  if (!asked.length || !ask || !(pickFiles || pickFolder)) return result;
  const k = await ask({
    title: t('pic.open.title'), text: t('pic.open.text', { n: asked.length, list: names(asked) }),
    buttons: [...(pickFiles ? [['files', t('pic.open.files'), 'btn-plot']] : []), ...(pickFolder ? [['folder', t('pic.open.folder'), pickFiles ? 'btn-line' : 'btn-plot']] : []), ['later', t('pic.open.later'), 'btn-line']],
  });
  let n = 0;
  if (k === 'files') {
    const r = addPickedPictures(doc, (await pickFiles({ multiple: true })) || []);
    n = r.n;
    for (const f of r.unused) print('  ' + t('pic.unused', { file: f }));
    for (const e of r.errors) print('  ' + e);
  } else if (k === 'folder') {
    const folder = await pickFolder();
    if (folder) n = await loadPicturesFrom(doc, folder);
  } else return result;
  result.n = n;
  if (n) redraw?.();
  print(t('pic.added', { n }));
  for (const line of await jp2Notes(doc)) print('  ' + line);   // MW.1520
  const left = missingPictures(doc).filter((f) => !unreadPictureFormat(f));
  if (left.length) print('  ' + t('pic.open.still', { n: left.length, list: names(left) }));
  return result;
}
