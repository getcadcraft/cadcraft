/* SPDX-License-Identifier: Apache-2.0 */
/**
 * inside-rest-cmd.js — EDITFADE (MW.90): what the rest of the drawing looks like while you work inside a sheet viewport or edit a
 * block in place. EDITFADE alone prints the state; a number 5–90 sets the fade percent (and Fade); Show, Fade, Hide choose.
 * The same two settings are in Settings and on the banner while inside; inside-rest.js has the rules.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { cleanInside, cleanInsideFade, INSIDE_FADE_MIN, INSIDE_FADE_MAX } from './inside-rest.js';

const def = commandRegistry.add, opt = commandRegistry.option;

def('EDITFADE', [], async (c) => {
  const store = c.host.settings || (c.engine.insideRest ??= {});
  const S = cleanInside(store);
  const save = (next) => { if (next.insideRest) store.insideRest = next.insideRest; else delete store.insideRest; store.insideFade = next.insideFade; c.host.saveSettings?.(); c.host.insideChanged?.(); c.host.redraw?.(); };
  const word = (m) => t(m ? 'inside.' + m : 'inside.default');
  c.print(t('inside.now', { mode: word(S.insideRest), n: S.insideFade }));
  const r = await c.number(t('inside.prompt', { min: INSIDE_FADE_MIN, max: INSIDE_FADE_MAX }), { default: S.insideFade, options: [opt('S', t('opt.show')), opt('F', t('inside.fade')), opt('H', t('opt.hide'))] });
  if (r && r.option) {
    const m = { S: 'show', F: 'fade', H: 'hide' }[r.option];
    if (!m) return;
    save({ ...S, insideRest: m });
    c.print(t('inside.set.' + m, { n: S.insideFade }));
  } else if (typeof r === 'number' && Number.isFinite(r) && r >= INSIDE_FADE_MIN && r <= INSIDE_FADE_MAX) {
    save({ insideRest: 'fade', insideFade: cleanInsideFade(r) });
    c.print(t('inside.set.fade', { n: cleanInsideFade(r) }));
  } else c.print(t('inside.bad', { min: INSIDE_FADE_MIN, max: INSIDE_FADE_MAX }));
}, { noRepeat: true, keepSelection: true, help: () => t('inside.help') });
