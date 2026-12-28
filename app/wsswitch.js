// SPDX-License-Identifier: Apache-2.0
// The layout switcher on the status bar (setting "Layout switcher on the status bar", off by default): a button on CadCraft's footer, and the
// layout name on a layout's own status bar, open one list: the layouts WORKSPACE lists (built-in, then saved), "Save this layout..." and
// "Layout settings...". The list and the switch itself are workspace-cmd.js's.
import { t, has } from './i18n.js';
import { listed, choose } from './workspace-cmd.js';

const say = (key, english, fill = {}) => (has(key) ? t(key, fill) : english.replace(/\{(\w+)\}/g, (m, k) => fill[k] ?? m));
const engine = () => globalThis.ccWorkspaceEngine || null;

/** → { render(), open(anchor): boolean (false = the setting is off or there are no layouts: the caller does what it did before) } */
export function mountWsSwitch({ root, settings, save }) {
  const btn = root.querySelector('[data-ws-status]');
  let menu = null;
  const on = () => settings.wsSwitch === 'on' && !!engine();
  // the classic screen is no layout file, so the engine does not list it: it is put first, under the name Settings gives it
  const all = (E) => [{ key: 'standard', name: say('shell.ws.standard', 'CadCraft classic', { app: 'CadCraft' }) }, ...listed(E).filter((l) => l.key !== 'standard')];
  const nameNow = () => { const E = engine(), now = E.layout || 'standard'; return all(E).find((l) => l.key === now)?.name || now; };

  function close(refocus = false) {
    if (!menu) return;
    const { box, anchor, away } = menu; menu = null;
    box.remove(); anchor.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', away, true);
    if (refocus && anchor.isConnected) anchor.focus();
  }

  function open(anchor) {
    if (!on()) return false;
    if (menu) { const same = menu.anchor === anchor; close(true); if (same) return true; }
    const E = engine(), now = E.layout || 'standard';
    const box = document.createElement('div');
    box.className = 'cc-ws-switch-menu'; box.setAttribute('role', 'menu'); box.setAttribute('aria-label', say('wsswitch.menu', 'Screen layouts'));
    const item = (label, act, checked) => {
      const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1;
      b.setAttribute('role', checked === undefined ? 'menuitem' : 'menuitemradio');
      if (checked !== undefined) b.setAttribute('aria-checked', String(checked));
      const tick = document.createElement('span'); tick.className = 'cc-ws-switch-tick'; tick.setAttribute('aria-hidden', 'true'); tick.textContent = checked ? '✓' : '';
      b.append(tick, document.createTextNode(label));
      b.addEventListener('click', () => { close(true); act(); });
      box.append(b);
    };
    const rule = () => box.append(document.createElement('hr'));
    for (const l of all(E)) item(l.name, () => { if (l.key !== (E.layout || 'standard')) choose({}, E, l.key); render(); }, l.key === now);
    rule();
    item(say('wsswitch.save', 'Save this layout...'), () => save());
    item(say('wsswitch.settings', 'Layout settings...'), () => window.ccShellSettingsAt?.('[data-layout-set]'));
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();   // the drawing's keys (and Escape ending a command) stay out of the list
      const items = [...box.querySelectorAll('button')], at = items.indexOf(document.activeElement);
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); items[(to + items.length) % items.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(true);
    });
    (anchor.closest('dialog') || document.body).append(box);
    const r = anchor.getBoundingClientRect();
    box.style.left = Math.max(4, Math.min(r.left, window.innerWidth - box.offsetWidth - 4)) + 'px';
    box.style.bottom = Math.max(4, window.innerHeight - r.top + 4) + 'px';
    const away = (e) => { if (!box.contains(e.target) && !anchor.contains(e.target)) close(); };
    document.addEventListener('pointerdown', away, true);
    menu = { box, anchor, away };
    anchor.setAttribute('aria-expanded', 'true');
    (box.querySelector('[aria-checked="true"]') || box.querySelector('button')).focus();
    return true;
  }

  /** The footer button and the layout bar's name say the layout in use; with the setting off both are as they were. */
  function render() {
    const show = on();
    const label = document.querySelector('[data-ws-layout-label]');
    if (btn) {
      btn.hidden = !show;
      if (show) {
        const name = nameNow(), text = say('wsswitch.button', 'Layout: {name}', { name });
        btn.querySelector('[data-ws-status-name]').textContent = name;
        btn.title = text; btn.setAttribute('aria-label', text);
      }
    }
    if (!label) return;
    if (show) {
      if (label.dataset.wsTitle === undefined) label.dataset.wsTitle = label.title;
      label.title = say('wsswitch.button', 'Layout: {name}', { name: nameNow() });
      label.setAttribute('aria-haspopup', 'menu'); if (!label.hasAttribute('aria-expanded')) label.setAttribute('aria-expanded', 'false');
    } else if (label.dataset.wsTitle !== undefined) {
      label.title = label.dataset.wsTitle; delete label.dataset.wsTitle;
      label.removeAttribute('aria-haspopup'); label.removeAttribute('aria-expanded');
    }
  }

  btn?.addEventListener('click', () => open(btn));
  // a switch from anywhere (Settings, WORKSPACE, this list) puts the new key on the app's root; the engine arrives after the page does
  new MutationObserver(() => { close(); render(); }).observe(root, { attributes: true, attributeFilter: ['data-ws-layout', 'class'] });
  render();
  return { render, open };
}
