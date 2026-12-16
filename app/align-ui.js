/* SPDX-License-Identifier: Apache-2.0 */
/**
 * align-ui.js — the Align and distribute panel (0.6 DF.2): a small panel over the drawing (not a dialog: the drawing stays
 * live, so objects can be picked between clicks), opened by ALIGNPANEL or Modify › More › Align and distribute. Each click
 * runs ALIGNTO / DISTRIBUTE (commands.js; align.js does the sums) on the selection, so each click is one undo step.
 * Best fit (MW.853): BESTFIT asks its questions at the command line; host.bestFit shows the same fit as a table and its
 * controls type the answers, so there is one code path.
 *
 *   installAlignPanel({ root, stage, engine, host, el, t, print, focusCommandLine }) → { open(), close(), node }
 *   sets host.alignPanel = open
 */

export function installAlignPanel({ stage, engine, host, el, t, print, focusCommandLine }) {
  let node = null;
  const pick = (name, options, value) => {
    const s = el('select', { className: 'cc-select', dataset: { alignOpt: name } }, ...options.map(([v, label]) => el('option', { value: v, selected: v === value }, label)));
    return s;
  };
  const run = async (cmd, answers) => {
    if (!host.selection.size) { print(t('alignpanel.select_first')); return; }
    if (engine.waiting || engine.running) engine.escape();
    const rest = answers.slice();
    const feed = () => { if (!rest.length || !engine.waiting) return; engine.text(rest.shift()); setTimeout(feed, 0); };
    setTimeout(feed, 0);
    await engine.run(cmd);
    focusCommandLine?.();
  };
  const btn = (icon, label, onclick, key) => el('button', { type: 'button', className: 'btn-line btn-sm-cc cc-align-btn', title: label, 'aria-label': label, dataset: { align: key }, onclick },
    el('i', { className: 'bi bi-' + icon, 'aria-hidden': 'true' }), el('span', {}, label));   // i18n-ignore (icon class)

  function build() {
    const to = pick('to', [['S', t('alignpanel.to.selection')], ['F', t('alignpanel.to.first')], ['L', t('alignpanel.to.last')], ['P', t('alignpanel.to.point')]], engine.alignTo || 'S');
    const space = pick('space', [['G', t('alignpanel.space.gaps')], ['C', t('alignpanel.space.centers')]], engine.distMode || 'G');
    const side = (k, icon, label) => btn(icon, label, () => run('ALIGNTO', [k, to.value]), k);
    const dist = (k, icon, label) => btn(icon, label, () => run('DISTRIBUTE', [k, space.value]), 'D' + k);
    const close = el('button', { type: 'button', className: 'cc-align-close btn-icon-cc', 'aria-label': t('alignpanel.close'), title: t('alignpanel.close'), onclick: () => api.close() },
      el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    node = el('section', { className: 'cc-alignpanel', role: 'region', 'aria-label': t('alignpanel.title'), dataset: { alignPanel: '' } },
      el('div', { className: 'cc-align-head' }, el('h2', { className: 'cc-h' }, t('alignpanel.title')), close),
      el('label', { className: 'cc-align-field' }, el('span', {}, t('alignpanel.to')), to),
      el('div', { className: 'cc-align-row', role: 'group', 'aria-label': t('alignpanel.align') },
        side('L', 'align-start', t('alignpanel.left')), side('C', 'align-center', t('alignpanel.center')), side('R', 'align-end', t('alignpanel.right'))),
      el('div', { className: 'cc-align-row', role: 'group', 'aria-label': t('alignpanel.align') },
        side('T', 'align-top', t('alignpanel.top')), side('M', 'align-middle', t('alignpanel.middle')), side('B', 'align-bottom', t('alignpanel.bottom'))),
      el('label', { className: 'cc-align-field' }, el('span', {}, t('alignpanel.distribute')), space),
      el('div', { className: 'cc-align-row', role: 'group', 'aria-label': t('alignpanel.distribute') },
        dist('H', 'distribute-horizontal', t('alignpanel.horizontally')), dist('V', 'distribute-vertical', t('alignpanel.vertically'))),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { align: 'bestfit' }, onclick: async () => {
        if (engine.waiting || engine.running) engine.escape();
        api.close();
        await engine.run('BESTFIT');
      } }, el('i', { className: 'bi bi-bezier2', 'aria-hidden': 'true' }), ' ', t('alignpanel.bestfit')),   // i18n-ignore (icon class)
      el('p', { className: 'cc-note' }, t('alignpanel.note')));
    // keys typed here stay here (the drawing's keys would take them)
    node.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') api.close(); });
    stage.append(node);
  }
  const api = {
    open() { if (!node) build(); node.hidden = false; node.querySelector('select')?.focus(); },
    close() { if (node) node.hidden = true; focusCommandLine?.(); },
    get node() { return node; },
  };
  host.alignPanel = api.open;
  host.bestFit = bestFitPanel({ stage, engine, el, t, focusCommandLine });
  return api;
}


/** MW.853: the table of a best fit while BESTFIT waits for Apply or Cancel. `st` is commands.js fitState(). */
function bestFitPanel({ stage, engine, el, t, focusCommandLine }) {
  let node = null;
  const send = (line) => { if (engine.running === 'BESTFIT' && engine.waiting?.kind === 'keyword') engine.text(line, { script: true }); };
  return {
    show(st) {
      if (!node) {
        node = el('section', { className: 'cc-alignpanel cc-bestfit', role: 'region', 'aria-label': t('bestfit.title'), dataset: { bestFit: '' } });
        node.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') engine.escape(); });
        stage.append(node);
      }
      const had = node.contains(document.activeElement) ? document.activeElement.dataset.fit : null;
      const affine = st.method === 'affine';
      const method = el('select', { className: 'cc-select', dataset: { fit: 'method' }, onchange: () => send('E') },
        el('option', { value: 'helmert', selected: !affine }, t('bestfit.helmert')),
        el('option', { value: 'affine', selected: affine }, t('bestfit.affine')));
      const hold = el('input', { type: 'checkbox', checked: !affine && st.unit, disabled: affine, dataset: { fit: 'unit' }, onchange: () => send('H') });
      const fact = (label, value, key) => (value ? [el('dt', {}, label), el('dd', { dataset: { fitValue: key } }, value)] : []);
      const rows = st.rows.map((r) => el('tr', { className: r.used ? '' : 'cc-bestfit-out' },
        el('th', { scope: 'row' }, el('label', {},
          el('input', { type: 'checkbox', checked: r.used, 'aria-label': t('bestfit.use', { n: r.n }), dataset: { fit: 'pair' + r.n }, onchange: () => send(String(r.n)) }), ' ', String(r.n))),
        el('td', {}, r.dx), el('td', {}, r.dy), el('td', {}, r.d)));
      node.replaceChildren(
        el('div', { className: 'cc-align-head' }, el('h2', { className: 'cc-h' }, t('bestfit.title'))),
        el('label', { className: 'cc-align-field' }, el('span', {}, t('bestfit.method')), method),
        el('label', { className: 'cc-bestfit-hold' }, hold, ' ', t('bestfit.hold')),
        el('dl', { className: 'cc-bestfit-facts' }, ...fact(t('bestfit.scale'), st.scale, 'scale'), ...fact(t('bestfit.rotation'), st.rotation, 'rotation'),
          ...fact(t('bestfit.shear'), st.shear, 'shear'), ...fact(t('bestfit.rms'), st.rms, 'rms')),
        el('div', { className: 'cc-bestfit-scroll' }, el('table', {},
          el('thead', {}, el('tr', {}, ...['bestfit.pair', 'bestfit.dx', 'bestfit.dy', 'bestfit.off'].map((k) => el('th', { scope: 'col' }, t(k))))),
          el('tbody', {}, ...rows))),
        ...(st.refusal ? [el('p', { className: 'cc-bestfit-refusal', role: 'alert' }, st.refusal)] : []),
        el('p', { className: 'cc-note' }, t('bestfit.note')),
        el('div', { className: 'cc-bestfit-buttons' },
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { fit: 'cancel' }, onclick: () => { send('C'); focusCommandLine?.(); } }, t('bestfit.cancel')),
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !!st.refusal, dataset: { fit: 'apply' }, onclick: () => { send('A'); focusCommandLine?.(); } }, t('bestfit.apply'))));
      if (had) node.querySelector(`[data-fit="${had}"]`)?.focus();
    },
    close() { node?.remove(); node = null; },
  };
}
