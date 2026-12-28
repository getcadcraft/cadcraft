#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** FX.1422: the Theme section links to the ready themes and editor, their words come from shell.theme.* keys, and Cool slate applies. */
// lane: browser
import { start, finish, ok } from './msg1206-harness.mjs';

const H = await start('fx1422', 'fx1422');
const T = await H.open({});
const keys = await T.cc(() => ({ ready: window.ccShellT.has('shell.theme.ready'), link: window.ccShellT('shell.theme.link'), slate: window.ccShellT('shell.theme.ready.slate') }));
ok(keys.ready && keys.slate === 'Cool slate', 'the words are language keys', JSON.stringify(keys));
await T.cc(() => window.ccShellSettingsAt('[name="theme"]')); await T.page.waitForTimeout(700);
const link = await T.page.$('[data-theme-link]');
ok(link && await link.isVisible(), 'the Theme section links to the editor');
await link.click(); await T.page.waitForTimeout(700);
const n = await T.cc(() => ({ ed: !!document.querySelector('[data-theme-editor]')?.offsetParent, names: [...document.querySelectorAll('[data-theme-editor] button')].map((b) => b.textContent.trim()), raw: (document.querySelector('[data-theme-editor]')?.textContent.match(/shell\.theme\.[a-z.0-9-]+/g) || []) }));
ok(n.ed && ['Pastel', 'Deep navy', 'Cool slate', 'Warm charcoal', 'Evergreen', 'High contrast light', 'High contrast dark'].every((x) => n.names.some((b) => b.includes(x))) && !n.raw.length, 'seven ready themes, no raw key', JSON.stringify(n).slice(0, 400));
const before = await T.cc(() => getComputedStyle(document.documentElement).getPropertyValue('--sheet'));
await T.page.click('[data-theme-editor] button:has-text("Cool slate")'); await T.page.waitForTimeout(600);
const after = await T.cc(() => ({ sheet: getComputedStyle(document.documentElement).getPropertyValue('--sheet'), msg: document.querySelector('[data-theme-editor]').textContent.includes('Using "Cool slate"') }));
ok(after.sheet !== before && after.msg, 'Cool slate applies', before + ' -> ' + JSON.stringify(after));
await T.shot('slate');
await H.done(); finish();
