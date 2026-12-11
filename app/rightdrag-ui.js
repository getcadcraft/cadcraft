/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rightdrag-ui.js: drag selected objects with the right button, then choose Move here, Copy here or Paste as block
 * (0.13 MW.179). Mouse only; Settings can give the drag back to panning.
 *
 * installRightDrag(ctx) → { arm(event, raw), begin(armed), release(event, point, raw), abort(), close() }
 *   arm     at a right-button press: → { ids, base } when the press is on a selected object and a drag may follow, else null
 *   begin   past the drag threshold: starts the DRAGDROP command (commands.js: MOVE's preview and point prompt)
 *   release the drop point: ends DRAGDROP and opens the menu at the pointer
 */
import { makeClip } from './clipboard.js';
import { pasteAsBlock } from './draft-small.js';

const tick = () => new Promise((r) => setTimeout(r));

export function installRightDrag({ ui, view, host, engine, doc, settings, el, t, print, focusCommandLine, blocked }) {
  let menu = null, off = null, drag = null;

  function close(refocus = false) {
    if (!menu) return;
    off?.(); off = null;
    menu.remove(); menu = null;
    if (refocus) focusCommandLine?.();
  }

  function arm(ev, raw) {
    if (settings.rightDrag === 'pan' || ev.pointerType !== 'mouse' || engine.busy || view.entered || blocked?.() || !host.selection.size) return null;
    if (!view.pickAll(raw).some((id) => host.selection.has(id))) return null;
    const ids = [...host.selection].filter((id) => doc.get(id) && doc.editable(doc.get(id)));
    if (!ids.length) return null;
    const s = settings.osnap && !ev.shiftKey ? view.snap(raw, { kinds: settings.kinds }) : null;
    return { ids, base: s ? { x: s.x, y: s.y } : { x: raw.x, y: raw.y } };
  }

  function begin(armed) {
    close();
    if (engine.busy) return false;
    drag = { ids: armed.ids, base: armed.base, src: armed.ids.map((id) => doc.get(id)).filter(Boolean), drop: null };
    host.rightDrag = drag;
    engine.run('DRAGDROP');
    return true;
  }

  async function release(ev, point, raw) {
    const d = drag;
    drag = null;
    if (!d || engine.running !== 'DRAGDROP') { host.rightDrag = null; return; }   // Escape during the drag already ended it
    const done = engine.done;
    engine.click(point, raw);
    await done;
    host.rightDrag = null;
    if (d.drop) open(ev.clientX, ev.clientY, d);
  }

  function abort() {
    if (!drag) return;
    drag = null; host.rightDrag = null;
    if (engine.running === 'DRAGDROP') engine.escape();
  }

  /** The real MOVE or COPY, fed the two points: the same code, one undo step. */
  async function moveOrCopy(name, d) {
    host.setSelection(new Set(d.ids));
    engine.run(name);
    for (const p of [d.base, d.drop]) {
      await tick();
      if (engine.running !== name || engine.expects !== 'point') return;
      engine.click(p, p);
    }
    await tick();
    if (name === 'COPY' && engine.running === name) engine.text('', { script: true });   // one placement: COPY would ask for more
  }

  function pasteBlock(d) {
    const clip = makeClip(doc, new Set(d.ids), { base: d.base });
    if (!clip) { print(t('cmd.copy.nothing_there_can_copied')); return; }
    const r = doc.change('PASTEBLOCK', () => pasteAsBlock(doc, clip, d.drop, d.base));
    host.setSelection(new Set([r.id]));
    print(t('dsmall.pasteblock.done', { n: r.n, block: r.name }));
  }

  function choose(what, d) {
    close(true);
    if (what === 'cancel' || engine.busy || !d.ids.every((id) => doc.get(id))) return;
    if (what === 'block') pasteBlock(d);
    else moveOrCopy(what === 'copy' ? 'COPY' : 'MOVE', d);
  }

  function open(clientX, clientY, d) {
    close();
    const item = (what, icon, label, tip) => el('button', { type: 'button', role: 'menuitem', dataset: { rdrag: what }, ...(tip ? { title: tip } : {}), onclick: () => choose(what, d) },
      el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), el('span', {}, label));
    menu = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu', role: 'menu', 'aria-label': t('rdrag.menu'), dataset: { ctxMenu: 'rightdrag' } },
      item('move', 'bi-arrows-move', t('rdrag.move')),
      item('copy', 'bi-copy', t('rdrag.copy')),
      item('block', 'bi-box', t('rdrag.block'), t('rdrag.block.tip')),
      item('cancel', 'bi-x-lg', t('rdrag.cancel')));
    ui.stage.append(menu);
    const sr = ui.stage.getBoundingClientRect();
    menu.style.left = Math.round(Math.max(0, Math.min(clientX - sr.left, sr.width - menu.offsetWidth - 4))) + 'px';
    menu.style.top = Math.round(Math.max(0, Math.min(clientY - sr.top, sr.height - menu.offsetHeight - 4))) + 'px';
    const items = [...menu.querySelectorAll('button')];
    // keys are taken at the window, before the command line sees them; a press elsewhere only cancels (it does not also pick)
    const onKey = (e) => {
      const i = items.indexOf(document.activeElement), n = items.length;
      const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? n - 1 : i - 1, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) items[(to + n) % n].focus();
      else if (e.key === 'Enter' || e.key === ' ') (items[i] || items[0]).click();
      else if (e.key === 'Escape') close(true);
      else if (e.key === 'Tab') { close(true); return; }
      else return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    const onDown = (e) => {
      if (menu && menu.contains(e.target)) return;
      if (e.target === ui.over) { e.preventDefault(); e.stopImmediatePropagation(); }
      close(true);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    off = () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onDown, true); };
    items[0].focus();
  }

  return { arm, begin, release, abort, close };
}
