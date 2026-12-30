/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purge-ui.js: the PURGE dialog (MW.1255): what nothing uses, in groups, with a tick each; the rules are purge-list.js.
 * Space ticks, Enter purges, a tick on each group for all of it. Test hooks: dialog[data-purge], [data-purge-group="kind"],
 * [data-purge-item="name"], [data-purge-nested], [data-purge-go], [data-purge-total].
 */
import { unused, purge } from './purge-list.js';
import { loadWriters } from './writers.js';   // PERF.51: the DXF writer measures the sizes
import { kindWords } from './materials-words.js';   // MW.1670

export function installPurgeUi({ root, el, t, doc, print, focusCommandLine }) {
  const size = (b) => t('purgeui.about', { size: b >= 1048576 ? t('purgeui.mb', { n: (b / 1048576).toFixed(1) }) : t('purgeui.kb', { n: Math.max(0.1, b / 1024).toFixed(1) }) });

  function run(picks, nested) {
    const r = purge(doc, picks, { nested });
    if (!r.removed.length) { print(t('purgeui.nothing')); return; }
    const by = new Map();
    for (const x of r.removed) (by.get(x.kind) || by.set(x.kind, []).get(x.kind)).push(x.name);
    print(t('purgeui.removed', { n: r.removed.length, count: r.removed.length }));
    for (const [kind, names] of by) print('  ' + (kind === 'material' ? kindWords() : t('purgeui.kind.' + kind.toLowerCase())) + ': ' + names.slice(0, 40).join(', ') + (names.length > 40 ? ' …' : ''));
    if (r.freed) print(t('purgeui.again'));
  }

  async function open() {
    try { await loadWriters(); } catch (err) { console.error(err); }   // the sizes are estimated without it
    const groups = unused(doc);
    if (!groups.length) { print(t('purgeui.nothing')); return Promise.resolve(); }
    return new Promise((done) => {
      const boxes = [];   // { kind, name, bytes, box }
      const total = el('p', { className: 'cc-note', role: 'status', dataset: { purgeTotal: '' } });
      const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { purgeGo: '' } }, t('purgeui.go'));
      const nested = el('input', { type: 'checkbox', dataset: { purgeNested: '' } });
      const paint = () => {
        const on = boxes.filter((b) => b.box.checked);
        total.textContent = t('purgeui.total', { n: on.length, total: boxes.length, size: size(on.reduce((a, b) => a + b.bytes, 0)) });
        go.disabled = !on.length;
        for (const h of heads) { const mine = boxes.filter((b) => b.kind === h.kind), k = mine.filter((b) => b.box.checked).length; h.box.checked = k === mine.length; h.box.indeterminate = k > 0 && k < mine.length; }
      };
      const heads = [];
      const sections = groups.map((g) => {
        const head = el('input', { type: 'checkbox', checked: true, dataset: { purgeGroup: g.kind } });
        heads.push({ kind: g.kind, box: head });
        const rows = g.items.map((it) => {
          const box = el('input', { type: 'checkbox', checked: true, dataset: { purgeItem: it.name } });
          boxes.push({ kind: g.kind, name: it.name, bytes: it.bytes, box });
          box.addEventListener('change', paint);
          return el('label', { className: 'cc-purge-row' }, box, el('span', { className: 'cc-purge-name' }, it.name), el('span', { className: 'cc-note' }, size(it.bytes)));
        });
        head.addEventListener('change', () => { for (const b of boxes) if (b.kind === g.kind) b.box.checked = head.checked; paint(); });
        return el('fieldset', { className: 'cc-purge-group' },
          el('legend', {}, el('label', {}, head, ' ', el('strong', {}, (g.kind === 'material' ? kindWords() : t('purgeui.kind.' + g.kind.toLowerCase()))), ' (' + g.count + ', ' + size(g.bytes) + ')')), ...rows);
      });
      const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { purgeCancel: '' } }, t('dlg.qs.cancel'));
      const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-purge', 'aria-labelledby': 'cc-purge-h', dataset: { purge: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-purge-h' }, t('purgeui.title'))),
        el('div', { className: 'cc-ask-text' }, el('p', { className: 'cc-note' }, t('purgeui.lead')), ...sections,
          el('label', { className: 'cc-note' }, nested, ' ', t('purgeui.nested')), total),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, cancel, go));
      let ran = false;
      const ok = () => {
        if (go.disabled || ran) return;
        ran = true;
        const picks = boxes.filter((b) => b.box.checked).map((b) => ({ kind: b.kind, name: b.name })), deep = nested.checked;
        dlg.close();
        run(picks, deep);
      };
      go.addEventListener('click', ok);
      cancel.addEventListener('click', () => dlg.close());
      dlg.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target !== cancel) { e.preventDefault(); ok(); } });
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(); });
      root.append(dlg);
      paint();
      dlg.showModal();
      boxes[0]?.box.focus();
    });
  }
  return { open };
}
