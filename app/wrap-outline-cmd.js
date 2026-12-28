/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wrap-outline-cmd.js — WRAPOUTLINE: closed polylines round picked objects, or in the gaps between them (Tight / Gaps / Distance /
 * Hull). The engine is wrap-outline.js. The choice and the distance are remembered for the session.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { outlines } from './wrap-outline.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const kw = (k, d) => (k && k.option) || (typeof k === 'string' ? k : d);

def('WRAPOUTLINE', [], async (c) => {
  const E = c.engine, doc = c.doc;
  const ids = await c.select(t('wrap.select'));
  const ents = [...ids].map((id) => doc.get(id)).filter(Boolean);
  if (!ents.length) { c.print(t('wrap.none')); return; }
  const NAMES = { T: 'Tight', G: 'Gaps', D: 'Distance', H: 'Hull' };
  const k = String(kw(await c.keyword(t('wrap.ask'), { options: [opt('T', 'Tight'), opt('G', 'Gaps'), opt('D', 'Distance'), opt('H', 'Hull')], default: NAMES[E.wrapMode || 'T'] }), 'T')).charAt(0).toUpperCase();
  const mode = (NAMES[k] || 'Tight').toLowerCase();
  E.wrapMode = NAMES[k] ? k : 'T';
  let dist = 0;
  if (mode === 'distance') {
    const v = await c.distance(t('wrap.dist'), { default: E.wrapDist });
    dist = typeof v === 'number' ? v : E.wrapDist;
    if (!(dist > 0)) { c.print(t('wrap.err.dist')); return; }
    E.wrapDist = dist;
  }
  const r = outlines(ents, { mode, dist, blocks: doc.blocks });
  if (r.error) { c.print(t('wrap.err.' + r.error)); return; }
  if (!r.polys.length) { c.print(t(mode === 'gaps' ? 'wrap.nogaps' : 'wrap.nothing_closed')); return; }
  doc.change('WRAPOUTLINE', () => { for (const p of r.polys) doc.add(p); });
  c.host.setSelection(new Set());
  const left = mode === 'gaps' || !r.nothing ? '' : ' ' + t(mode === 'tight' ? 'wrap.left.tight' : 'wrap.left', { n: r.nothing });
  c.print(t('wrap.made', { n: r.polys.length }) + left);
}, { help: () => t('wrap.help') });
