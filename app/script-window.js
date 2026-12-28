/* SPDX-License-Identifier: Apache-2.0 */
/**
 * script-window.js — a window opened while a script runs (s-3253). A script (SCRIPT, the assistant tools, (command …)) can only
 * type, so a modal window or a file chooser would leave it waiting for ever: the watch sees one open, the caller closes it and
 * stops with a message. DCL dialogs (a routine's own) and progress windows are left alone. No DOM (Node, headless): sees nothing.
 *
 *   watchWindows() → { hit() → true once a window was asked for, close() closes what is open, stop() ends the watch }
 */
const watches = [];   // the innermost one is told (a (command …) inside a script)
let restore = null;

const mine = (dlg) => !dlg.classList.contains('cc-dcl') && !dlg.querySelector('progress, [role="progressbar"]');

function patch() {
  const undo = [];
  const swap = (obj, key, make) => {
    const old = obj?.[key];
    if (typeof old !== 'function') return;
    const own = Object.prototype.hasOwnProperty.call(obj, key);
    obj[key] = make(old);
    undo.push(() => { if (own) obj[key] = old; else delete obj[key]; });
  };
  const tell = (dlg) => { const w = watches[watches.length - 1]; if (w) { w.seen = true; if (dlg) w.open.add(dlg); } };
  swap(globalThis.HTMLDialogElement?.prototype, 'showModal', (old) => function () { const r = old.apply(this, arguments); if (mine(this)) tell(this); return r; });
  // a file chooser is never shown: it answers as if the person had cancelled it
  swap(globalThis.HTMLInputElement?.prototype, 'click', (old) => function () {
    if (this.type !== 'file') return old.apply(this, arguments);
    tell(null);
    setTimeout(() => this.dispatchEvent(new Event('cancel')), 0);
  });
  for (const key of ['showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker']) {
    swap(globalThis.window, key, () => () => { tell(null); return Promise.reject(new DOMException('a script is running', 'AbortError')); });   // i18n-ignore: never shown (an AbortError reads as cancelled)
  }
  return () => undo.reverse().forEach((f) => f());
}

export function watchWindows() {
  const w = { seen: false, open: new Set() };
  if (!restore) restore = patch();
  watches.push(w);
  return {
    hit: () => w.seen,
    close() {
      for (const dlg of w.open) {
        if (!dlg.open) continue;
        dlg.dispatchEvent(new Event('cancel', { cancelable: true }));
        if (dlg.open) dlg.close();
      }
      w.open.clear(); w.seen = false;
    },
    stop() {
      const i = watches.indexOf(w);
      if (i >= 0) watches.splice(i, 1);
      if (!watches.length && restore) { restore(); restore = null; }
    },
  };
}
