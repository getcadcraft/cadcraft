/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tools-ui.js — Settings › Add-ons in CadCraft: the assistant-tool grants (AC.23; docs/ADDONS-SPEC.md § 11).
 *
 *   mountAddonToolGrants(addons, { root }) — addons = what startAddons returned (its toolHub); root = the settings dialog
 *
 * One checkbox per add-on that offers assistant tools, naming its version and its tools; ticking it grants that add-on (and that
 * version, signed or not) until it is unticked; the grant is kept in this browser (addons/tool-hub.js makeGrants). An update or a
 * changed package is not granted until the person ticks it again. Settings › Assistants still decides whether assistants may connect
 * at all and which groups (read, edit, save, export) they get.
 * (BimCraft's addon-dev-ui.js draws the same list beside its developer-mode switch; CadCraft's developer-mode note is the loader's own,
 * so only the grants part is here.)
 */
import { t } from '../i18n.js';

export function mountAddonToolGrants(addons, { root = typeof document !== 'undefined' ? document : null } = {}) {
  const set = root?.querySelector?.('[data-addons-set]');
  if (!set || set.parentElement?.querySelector('[data-cc-addon-tools-box]')) return null;
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
    return n;
  };
  const hub = addons?.toolHub;
  const list = el('ul', { class: 'shell-addons', 'data-cc-addon-tools': '' });
  const none = el('p', { class: 'shell-hint-text', 'data-cc-addon-tools-none': '' }, t('addons.tools.none'));
  // its own fieldset after the add-on list: the shared loader hides [data-addons-set] while it lists nothing
  const box = el('fieldset', { class: 'shell-set shell-set-wide', 'data-cc-addon-tools-box': '' }, el('legend', {}, t('addons.tools.title')),
    el('p', { class: 'shell-hint-text' }, t('addons.tools.hint')), list, none);
  const render = () => {
    const rows = hub ? hub.list() : [];
    none.hidden = rows.length > 0;
    list.replaceChildren(...rows.map((r) => {
      const id = 'cc-addon-tools-' + r.id.replace(/[^a-z0-9-]/g, '-');
      const cb = el('input', { type: 'checkbox', id, 'data-cc-addon-grant': r.id });
      cb.checked = r.granted;
      cb.addEventListener('change', () => { if (cb.checked) hub.grant(r.id); else hub.revoke(r.id); });
      return el('li', { class: 'shell-addon', 'data-addon': r.id },
        el('label', { class: 'shell-check', for: id }, cb, ' ', t('addons.tools.allow', { name: r.name, version: r.version }), r.signed ? '' : ' ' + t('addons.tools.unsigned')),
        el('p', { class: 'shell-hint-text' }, t('addons.tools.list', { tools: r.tools.join(', ') })),
        r.granted && r.at ? el('p', { class: 'shell-hint-text', 'data-cc-addon-grant-at': '' }, t('addons.tools.since', { when: new Date(r.at).toLocaleString() })) : null);
    }));
  };
  hub?.on(render);
  addons?.onChange?.(render);
  render();
  set.after(box);
  return { render };
}
