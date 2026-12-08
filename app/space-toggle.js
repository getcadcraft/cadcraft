/* SPDX-License-Identifier: Apache-2.0 */
/**
 * space-toggle.js — MODEL / PAPER in the status bar, as in AutoCAD's: on a sheet only. It reads MODEL while a viewport is
 * entered (the model edited through it) and PAPER on the sheet itself; a click goes to the other one. From the sheet it enters
 * the viewport entered last on that sheet, else MSPACE (the only viewport, or it asks which). It is made here, not in the page's
 * markup, so an installed release's page needs no change.
 *
 *   const sp = mountSpaceToggle({ root, doc, view, host, engine });   sp.update() after the space or the entered viewport changes
 */
import { t } from './i18n.js';

export function mountSpaceToggle({ root, doc, view, host, engine }) {
  const bar = root.querySelector('.cc-toggles');
  if (!bar) return { update() {} };
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cc-toggle';
  btn.setAttribute('data-space-toggle', '');
  btn.hidden = true;
  bar.prepend(btn);
  const last = new Map();   // sheet name → id of the viewport entered last on it

  function update() {
    const ev = view.enteredViewport?.(), vp = ev?.vp || null, lay = ev?.lay || doc.layout;   // inside a viewport the drawing's space is the model: the sheet is the viewport's
    btn.hidden = !lay;
    if (!lay) return;
    if (vp) last.set(lay.name, vp.id);
    btn.textContent = vp ? t('status.space.model') : t('status.space.paper');
    btn.title = vp ? t('status.space.model.title') : t('status.space.paper.title');
  }

  btn.addEventListener('click', () => {
    if (host.viewportEntered?.()) { host.leaveViewport?.(); return; }
    if (!doc.layout) return;
    const vp = doc.get(last.get(doc.layout.name));
    if (vp?.type === 'viewport' && vp.on !== false && host.enterViewport) { host.enterViewport(vp); return; }
    if (!engine.busy) engine.run('MSPACE');
  });
  update();
  return { update };
}
