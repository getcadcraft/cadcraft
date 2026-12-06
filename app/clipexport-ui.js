/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipexport-ui.js — ORS2.5: on Copy (and Cut, Ctrl+C) CadCraft also puts a vector picture and an image of the objects on the system
 * clipboard, next to its own data, so pasting into an office or illustration program gives the drawing. Engine: clipexport.js (the SVG).
 * The PNG is the SVG drawn on a canvas (at most 4096 pixels a side). Uses the async clipboard API (navigator.clipboard.write with a
 * ClipboardItem); only the types the browser (or Studio's web view) says it accepts are written (ClipboardItem.supports), and when a write
 * is refused it is tried again with fewer types, down to the PNG alone. CadCraft's own copy never depends on it.
 *
 *   installSystemCopy({ host, t, print, text }) → sets host.systemCopy(doc, ids, clip)    `text` (clip) → the plain-text line other code keeps on
 *   the clipboard beside a copy (tables-ui.js), so it is written again in the same item
 *   toPng(svg, width, height) → Promise<Blob | null>      (browser only)
 *   typesFor(supports) → ['image/png', 'image/svg+xml', 'text/plain'] filtered      (DOM-free, tested)
 */
import { selectionSvg } from './clipexport.js';
import { sniffPicture } from './pictures.js';

/** FX.764: what the last Copy wrote as a picture, kept beside CadCraft's own clipboard, so a paste can tell its own picture from another program's. */
export const OWN_KEY = 'cadcraft.sysclip';
export function noteOwnPicture(storage, clip, w, h, now = Date.now()) {
  try { storage?.setItem(OWN_KEY, JSON.stringify({ id: String(clip?.id || ''), w, h, at: now })); } catch { /* nothing to do */ }
}
/** Is a picture of w x h pixels on the system clipboard the one CadCraft's newest copy wrote? (Browsers re-encode a PNG, so the size is what is compared.) */
export function isOwnPicture(storage, ownClip, w, h) {
  let r = null;
  try { r = JSON.parse(storage?.getItem(OWN_KEY) || 'null'); } catch { r = null; }
  return !!(r && ownClip && r.id && r.id === ownClip.id && r.w === w && r.h === h);
}

export const WANT = ['image/png', 'image/svg+xml', 'text/plain'];
/** The wanted types a browser accepts: `supports(type)` is ClipboardItem.supports; without it only the long-standing ones are asked for. */
export function typesFor(supports) {
  if (typeof supports !== 'function') return ['image/png', 'text/plain'];
  return WANT.filter((ty) => { try { return !!supports(ty); } catch { return false; } });
}

export function toPng(svg, width, height, maxSide = 4096) {
  return new Promise((resolve) => {
    try {
      const k = Math.min(1, maxSide / Math.max(width, height));
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(width * k)); c.height = Math.max(1, Math.round(height * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => { URL.revokeObjectURL(url); resolve(b); }, 'image/png');
        } catch { URL.revokeObjectURL(url); resolve(null); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    } catch { resolve(null); }
  });
}

export function installSystemCopy({ host, t, print, text = () => '' }) {
  host.systemCopy = (doc, ids, clip = null) => {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') return;   // an old or locked-down web view: CadCraft's copy only
    // issued a moment later: the line other code writes on the same clipboard (tables-ui.js) goes first, and this item replaces it
    setTimeout(async () => {
      let r;
      try { r = selectionSvg(doc, ids); } catch { return; }
      if (!r) return;
      if (r.skipped) print(t('clipexport.limit', { n: r.skipped }));
      const png = await toPng(r.svg, r.width, r.height);
      const have = { 'image/svg+xml': new Blob([r.svg], { type: 'image/svg+xml' }), 'text/plain': new Blob([text(clip) || ''], { type: 'text/plain' }), ...(png ? { 'image/png': png } : {}) };
      const want = typesFor(typeof ClipboardItem.supports === 'function' ? (ty) => ClipboardItem.supports(ty) : null).filter((ty) => have[ty] && (ty !== 'text/plain' || text(clip)));
      const tries = [want, want.filter((ty) => ty !== 'image/svg+xml'), want.filter((ty) => ty === 'image/png')].filter((l, i, a) => l.length && a.findIndex((x) => x.join() === l.join()) === i);
      for (const types of tries) {
        try {
          await navigator.clipboard.write([new ClipboardItem(Object.fromEntries(types.map((ty) => [ty, have[ty]])))]);
          host.systemCopied = { types, at: Date.now() };
          if (types.includes('image/png')) { try { const b = new Uint8Array(await have['image/png'].arrayBuffer()); const sz = sniffPicture(b); if (sz) noteOwnPicture(window.localStorage, clip, sz.w, sz.h); } catch { /* none */ } }   // FX.764
          print(t('clipexport.done', { types: types.map((ty) => ({ 'image/png': 'PNG', 'image/svg+xml': 'SVG', 'text/plain': t('clipexport.text') })[ty]).join(', ') }));
          return;
        } catch { /* refused: fewer types, then give up quietly */ }
      }
      print(t('clipexport.denied'));
    }, 60);
  };
}
