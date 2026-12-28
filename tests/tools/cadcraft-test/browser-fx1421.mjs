#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** FX.1421: the PRO-cad1 ribbon keeps names on the main tools (1366, 1600, 1920 px; Home, Insert, Annotate), and nothing needs a scroll. */
// lane: browser
import { start, finish, ok } from './msg1206-harness.mjs';

const H = await start('fx1421', 'fx1421');
const T = await H.open({ url: '/lab/cadcraft?workspace=pro-cad1' });
const read = () => T.cc(() => {
  const r = document.querySelector('.ws-ribbon');
  const shown = (s) => s && getComputedStyle(s).display !== 'none';
  const tools = [...r.querySelectorAll('.ws-group-tools .ws-tool')].filter((b) => b.offsetWidth && !b.closest('.tr-more-list'));
  return { ids: tools.map((b) => b.dataset.wsCommand).slice(0, 30).join(' '), cls: r.className, over: r.scrollWidth - r.clientWidth, h: r.offsetHeight, n: tools.length,
    named: tools.filter((b) => shown(b.lastElementChild) && b.lastElementChild.tagName === 'SPAN').map((b) => b.getAttribute('aria-label')),
    groups: [...r.querySelectorAll('.ws-group')].map((g) => g.dataset.wsGroup + ':' + g.offsetWidth + '/' + g.querySelectorAll('.ws-group-tools > *:not(.ws-stack)').length + '+' + g.querySelectorAll('.ws-stack > *').length) };
});
for (const w of [1366, 1600, 1920]) {
  await T.page.setViewportSize({ width: w, height: 850 });
  const tabs = await T.cc(() => [...document.querySelectorAll('[data-ws-tab]')].map((b) => b.dataset.wsTab));
  console.log('  tabs', tabs.join(' '));
  const ids = [];
  for (const id of tabs) { const label = (await T.page.textContent(`[data-ws-tab="${id}"]`)).trim(); if (['Home', 'Insert', 'Annotate'].includes(label)) ids.push([id, label]); }
  for (const [tab, label] of ids) {
    const b = await T.page.$(`[data-ws-tab="${tab}"]`);
    if (!b) { console.log('  no tab ' + tab); continue; }
    await b.click(); await T.page.waitForTimeout(400);
    const s = await read(); if (label === 'Home' || label === 'Annotate') console.log('  ids', s.ids);
    console.log(w, label, s.cls, 'over=' + s.over, 'h=' + s.h, s.named.length + '/' + s.n, s.named.join(', '));
    console.log('     ', s.groups.join(' '));
    await T.shot(w + '-' + tab);
    const need = { Home: ['Line', 'Circle', 'Text', 'Layer manager', 'Dimension', 'Polyline'], Annotate: ['dimension', 'text'], Insert: [] }[label];
    ok(need.every((n) => s.named.some((x) => x.toLowerCase().includes(n.toLowerCase()))), `${w} ${tab}: main tools named`, s.named.join(', '));
    ok(s.over <= 1, `${w} ${tab}: no scroll needed`, 'over ' + s.over);
  }
}
await H.done(); finish();
