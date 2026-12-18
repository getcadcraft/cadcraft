/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reviewlink-ui.js — the Review link window (REVIEWLINK, MW.961) and the markups drawn over the layout. It publishes a picture and a
 * PDF of the current layout (or the model view) to a link, lists the links, their reviewers and markups, closes and reopens markups,
 * and saves them as annotations on a PDF of the sheet. Nothing is mailed: the person copies the address and hands it over, and nothing
 * leaves the computer until a button here is pressed. The engine is reviewlink.js; words: rlink.* in the language file.
 * Test hooks: dialog[data-rlink] with [data-rlink-make] [data-rlink-url] [data-rlink-link="id"] [data-rlink-show] [data-rlink-again]
 * [data-rlink-revoke] [data-rlink-markup="id"] [data-rlink-state] [data-rlink-save] [data-rlink-status].
 */
import { layoutSheet, modelSheet, displayList, toPdf, toPngBlob, extentsOf } from './plot.js';
import { ReviewApi, ReviewApiError, mapOfSheet, toDrawing, cloudBumps, addAnnotations, COLOR_OK } from './reviewlink.js';

export function installReviewLinkUi({ root, el, t, doc, host, view, download }) {
  let api = null, dlg = null, shown = null, links = [], fresh = '';
  const hidden = new Set();   // reviewers (name + color) whose markups are not drawn over the drawing
  const who = (m) => m.author + '\n' + m.color;
  const client = () => (api ??= new ReviewApi({ cloud: globalThis.cadcraftDesktop?.cloud?.request ? globalThis.cadcraftDesktop.cloud : null }));
  const spaceName = () => (doc.layout ? doc.layout.name : 'Model');
  const baseName = () => (doc.meta.name || 'Drawing1');
  const safe = (s) => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, 100) || 'sheet';
  const why = (e) => (e instanceof ReviewApiError
    ? (e.code === 'review_closed' ? t('rlink.err.closed') : e.code === 'invalid_token' ? t('rlink.err.signin') : e.code === 'pdf' ? t('rlink.err.pdf') : t('rlink.err.other', { why: e.message || e.code }))
    : t('rlink.err.offline'));
  const status = (s) => { const p = dlg?.querySelector('[data-rlink-status]'); if (p) p.textContent = s; };

  /** The plot sheet of one space, or null when there is nothing to show. */
  function sheetOf(name) {
    if (name !== 'Model') { const lay = doc.layouts.find((l) => l.name === name); return lay ? layoutSheet(doc, lay, null) : null; }
    const area = extentsOf(doc);
    return area ? modelSheet(doc, { area, paper: 'iso-a3', portrait: area.maxY - area.minY > area.maxX - area.minX }) : null;
  }
  async function publishFiles(linkId, keep = []) {
    const name = spaceName(), sheet = sheetOf(name);
    if (!sheet) throw new ReviewApiError('error', 0, t('rlink.empty'));
    const list = displayList(doc, sheet, { mono: false });
    let png = null;
    for (const dpi of [150, 100, 70]) { png = new Uint8Array(await (await toPngBlob(list, { dpi })).blob.arrayBuffer()); if (png.length <= 3 * 1024 * 1024) break; }
    const pdf = (await toPdf(list, { title: baseName() + ' – ' + name })).bytes;
    const hex = async (b) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (x) => x.toString(16).padStart(2, '0')).join('');
    const files = [{ name: safe(name) + '.png', bytes: png, extra: { w: sheet.w, h: sheet.h, map: mapOfSheet(sheet), space: name } }, { name: safe(name) + '.pdf', bytes: pdf, extra: {} }];
    for (const f of files) f.sha256 = await hex(f.bytes);
    const sheets = [...keep.filter((s) => !files.some((f) => f.name === s.name)), ...files.map((f) => ({ name: f.name, rev: '', size: f.bytes.length, sha256: f.sha256, ...f.extra }))];
    await client().publish(linkId, { issue: { date: new Date().toISOString().slice(0, 10), name: baseName() }, sheets });
    const big = [];
    for (const f of files) { if (f.bytes.length > 3 * 1024 * 1024) big.push(f.name); else await client().putFile(linkId, f.sha256, f.bytes); }
    return big;
  }

  const button = (label, onclick, data, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', onclick, ...data }, label);
  async function run(fn) {
    dlg?.querySelectorAll('button[data-rlink-act]').forEach((b) => { b.disabled = true; });
    try { await fn(); } catch (e) { status(why(e)); }
    dlg?.querySelectorAll('button[data-rlink-act]').forEach((b) => { b.disabled = false; });
  }
  async function refresh() {
    links = (await client().links()).filter((l) => !l.revoked_at && l.expires_at > Date.now());
    if (shown && !links.some((l) => l.id === shown.id)) { shown = null; view.invalidate(); }
    render();
  }
  async function show(id) {
    const d = await client().read(id);
    shown = { id, markups: d.markups || [], sheets: d.sheets || [] };
    render(); view.invalidate();
  }
  const make = () => run(async () => {
    const project = dlg.querySelector('#cc-rlink-project').value.trim() || baseName();
    status(t('rlink.publishing'));
    const made = await client().create({ project, label: spaceName(), days: +dlg.querySelector('#cc-rlink-days').value });
    fresh = made.url;
    const big = await publishFiles(made.link.id);
    await refresh(); await show(made.link.id);
    status(big.length ? t('rlink.toobig', { names: big.join(', ') }) : t('rlink.made'));
  });

  function markupRows() {
    const list = shown.markups;
    const reviewers = new Map();
    for (const m of list) reviewers.set(who(m), m);
    const person = (m) => {
      const box = el('input', { type: 'checkbox', 'data-rlink-person': m.author });
      box.checked = !hidden.has(who(m));
      box.addEventListener('change', () => { if (box.checked) hidden.delete(who(m)); else hidden.add(who(m)); view.invalidate(); });
      return el('label', { className: 'me-3' }, box, ' ', swatch(m.color), ' ', m.author);
    };
    const swatch = (color) => { const n = el('span', { 'aria-hidden': 'true' }); Object.assign(n.style, { display: 'inline-block', width: '.75rem', height: '.75rem', background: COLOR_OK.test(color) ? color : '#000000' }); return n; };
    return [
      el('p', { className: 'cc-note', 'data-rlink-reviewers': '' }, list.length ? t('rlink.reviewers') + ' ' : t('rlink.nomarkups'), ...[...reviewers.values()].map(person)),
      el('ul', { className: 'list-unstyled' }, ...list.map((m) => el('li', { 'data-rlink-markup': m.id, 'data-state': m.state },
        swatch(m.color), ' ', el('strong', {}, m.author), ' · ', m.sheet.replace(/\.(png|jpe?g)$/i, ''), ' · ', t('rlink.kind.' + m.type), m.text ? ': ' + m.text : '', ' · ', t(m.state === 'closed' ? 'rlink.closed' : 'rlink.open'), ' ',
        button(t(m.state === 'closed' ? 'rlink.reopen' : 'rlink.close'), () => run(async () => { await client().setState(shown.id, m.id, m.state === 'closed' ? 'open' : 'closed'); await show(shown.id); }), { 'data-rlink-state': '', 'data-rlink-act': '' }), ' ', button(t('rlink.answer'), (ev) => answer(ev.currentTarget.parentElement, m), { 'data-rlink-answer': '' }),
        m.reply ? el('div', { className: 'cc-muted' }, t('rlink.answered', { text: m.reply })) : null))),
      list.length ? button(t('rlink.save'), () => run(save), { 'data-rlink-save': '', 'data-rlink-act': '' }) : null,
    ].filter(Boolean);
  }
  function answer(li, m) {
    if (li.querySelector('input[data-rlink-reply]')) return;
    const input = el('input', { type: 'text', className: 'cc-input', maxLength: 500, value: m.reply || '', 'data-rlink-reply': '', 'aria-label': t('rlink.answer') });
    li.append(el('div', {}, input, button(t('rlink.answer.send'), () => run(async () => { await client().reply(shown.id, m.id, input.value); await show(shown.id); }), { 'data-rlink-reply-send': '', 'data-rlink-act': '' })));
    input.focus();
  }
  /** One PDF per marked-up sheet of the link: the sheet as it is drawn now, the markups as annotations on it. */
  async function save() {
    let n = 0;
    for (const s of shown.sheets.filter((x) => x.w && x.space)) {
      const mine = shown.markups.filter((m) => m.sheet === s.name), sheet = mine.length ? sheetOf(s.space) : null;
      if (!sheet) continue;
      const pdf = (await toPdf(displayList(doc, sheet, { mono: false }), { title: baseName() + ' – ' + s.space })).bytes;
      download(safe(baseName() + ' - ' + s.space) + ' - markups.pdf', addAnnotations(pdf, mine), 'application/pdf');
      n++;
    }
    status(n ? t('rlink.saved', { n }) : t('rlink.nosheet'));
  }

  function render() {
    if (!dlg) return;
    const body = dlg.querySelector('.cc-rlink-body');
    const url = el('input', { type: 'text', className: 'cc-input', readOnly: true, value: fresh, 'data-rlink-url': '', 'aria-label': t('rlink.url') });
    body.replaceChildren(
      el('p', { className: 'cc-note' }, t('rlink.about')),
      el('label', { for: 'cc-rlink-project' }, t('rlink.project')),
      el('input', { type: 'text', className: 'cc-input', id: 'cc-rlink-project', maxLength: 160, value: baseName() }),
      el('label', { for: 'cc-rlink-days' }, t('rlink.days')),
      el('select', { className: 'cc-select', id: 'cc-rlink-days' }, ...[7, 30, 90].map((d) => el('option', { value: String(d), selected: d === 30 }, t('rlink.days.n', { n: d })))),
      button(t('rlink.make', { name: spaceName() }), make, { 'data-rlink-make': '', 'data-rlink-act': '' }, 'btn-plot'),
      ...(fresh ? [el('p', { className: 'cc-note' }, t('rlink.once')), url, button(t('rlink.copy'), () => { url.select(); navigator.clipboard?.writeText(fresh).then(() => status(t('rlink.copied')), () => {}); }, {})] : []),
      el('h3', { className: 'cc-h' }, t('rlink.links')),
      ...(links.length ? links.map((l) => el('section', { 'data-rlink-link': l.id, className: 'cc-rlink-one' },
        el('p', {}, el('strong', {}, l.project), ' · ', l.label, ' · …', l.token_hint, ' · ', t('rlink.count', { n: l.markups, c: l.comments })),
        button(t('rlink.show'), () => run(() => show(l.id)), { 'data-rlink-show': '', 'data-rlink-act': '' }), ' ',
        button(t('rlink.again', { name: spaceName() }), () => run(async () => { status(t('rlink.publishing')); const d = await client().read(l.id); const big = await publishFiles(l.id, d.sheets || []); await refresh(); status(big.length ? t('rlink.toobig', { names: big.join(', ') }) : t('rlink.published')); }), { 'data-rlink-again': '', 'data-rlink-act': '' }), ' ',
        button(t('rlink.revoke'), () => run(async () => { await client().revoke(l.id); if (shown?.id === l.id) shown = null; fresh = ''; await refresh(); view.invalidate(); status(t('rlink.revoked')); }), { 'data-rlink-revoke': '', 'data-rlink-act': '' }),
        ...(shown?.id === l.id ? markupRows() : []))) : [el('p', { className: 'cc-note' }, t('rlink.nolinks'))]),
    );
  }

  function open() {
    if (!dlg) {
      dlg = el('dialog', { className: 'cc-dialog cc-rlink', 'aria-labelledby': 'cc-rlink-h', 'data-rlink': '' },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-rlink-h' }, t('rlink.title')),
          el('button', { type: 'button', 'aria-label': t('rlink.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
        el('div', { className: 'cc-rlink-body dlg-body-cc' }),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('p', { className: 'cc-note', 'aria-live': 'polite', 'data-rlink-status': '' })));
      root.append(dlg);
    }
    if (!dlg.open) dlg.showModal();
    render();
    run(async () => { await refresh(); if (shown) await show(shown.id); });
  }

  /** The shown link's markups over the space they were drawn on. */
  function draw(ctx, v) {
    if (!shown || v.entered) return;
    const name = spaceName();
    for (const s of shown.sheets) {
      if (s.space !== name || !s.map) continue;
      const mine = shown.markups.filter((m) => m.sheet === s.name);
      const at = (p) => { const d = toDrawing(s.map, p); return v.toScreen(d[0], d[1]); };
      mine.forEach((m, i) => {
        if (hidden.has(who(m))) return;
        const p = m.pts.map(at), a = p[0], b = p[1] || p[0];
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle = COLOR_OK.test(m.color) ? m.color : '#c81e1e';
        ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (m.state === 'closed') { ctx.globalAlpha = 0.45; ctx.setLineDash([6, 5]); }
        ctx.beginPath();
        if (m.type === 'cloud') {
          const c = cloudBumps(m.pts[0], m.pts[1], s.w / 60).map(at);
          ctx.moveTo(c[0].x, c[0].y);
          for (let k = 1; k <= c.length; k++) {
            const q = c[k % c.length], r = c[k - 1], mx = (q.x + r.x) / 2, my = (q.y + r.y) / 2;
            ctx.quadraticCurveTo(mx - (q.y - r.y) * 0.6, my + (q.x - r.x) * 0.6, q.x, q.y);   // bulges outward: the corners run counter-clockwise on screen
          }
        } else if (m.type === 'rect') ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        else if (m.type === 'arrow') {
          const an = Math.atan2(b.y - a.y, b.x - a.x);
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          for (const d of [-0.45, 0.45]) { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - 12 * Math.cos(an + d), b.y - 12 * Math.sin(an + d)); }
        } else if (m.type === 'line') { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
        else if (m.type === 'pen') { ctx.moveTo(a.x, a.y); for (const q of p.slice(1)) ctx.lineTo(q.x, q.y); }
        else ctx.arc(a.x, a.y, 4, 0, 2 * Math.PI);
        ctx.stroke();
        if (m.type === 'note') ctx.fill();
        ctx.setLineDash([]); ctx.font = '12px sans-serif'; ctx.textBaseline = 'bottom';
        const x = m.type === 'note' ? a.x + 7 : Math.min(a.x, b.x), y = m.type === 'note' ? a.y + 6 : Math.min(a.y, b.y) - 8;
        ctx.fillText(`${i + 1} ${m.author}${m.type === 'note' ? ': ' + m.text.replace(/\s+/g, ' ').slice(0, 60) : ''}${m.state === 'closed' ? ' (' + t('rlink.closed') + ')' : ''}`, x, y);
        ctx.restore();
      });
    }
  }
  const prev = view.extraOverlay;
  view.extraOverlay = (ctx, v) => { if (prev) prev(ctx, v); draw(ctx, v); };

  return { open, get shown() { return shown; } };
}
