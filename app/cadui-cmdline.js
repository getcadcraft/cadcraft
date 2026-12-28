/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadui-cmdline.js: cadcraft.js's 10 bindings for this topic, moved out of init() unchanged (0.11 PERF.71 round two, perf-finish-11 cadcraft; no behaviour change).
 * mountCadCmdline(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { parseLength, fmtAngle, lunitCode, unitsOf } from './units.js';
import { setText, patchSpans } from './pointer-perf.js';
import { activeUcs } from './ucs.js';
import { deg, normAngle } from './geom.js';
import { keypadPoint, insertAt as keyInsertAt, retype as keyRetype } from './keylayout.js';
import { commandList, lookup } from './commands.js';
import { matchCommands, closest, matchable, didYouMean } from './cmdmatch.js';
import { variableNames, isVariable } from './cmdline-cmds.js';   // s-3285: setting names typed by name   // FX.842: the commands closest to what was typed
import { decimalComma, numberText, typedText } from './decimalcomma.js';   // ORS2.7: a decimal comma for typed values (setting, off by default)
import { translatedNames, matchLocal, resolveTyped, primaryLabel } from './cmdnames.js';   // MW.859: command names in the interface language

/**
 * Space at the command line: true when it sends the line (Enter), false when it is a typed space. It sends everywhere except while a command
 * asks for text (a text prompt that says Space ends it, opts.spaceEnds, sends too) and while a LISP expression is being typed ("(…":
 * appload.js). cadcraft.js asks this for Space in the command line and for Space pressed on the drawing, where a click leaves the focus,
 * so the first Space after a click is Enter there too. DOM-free (bin/test-cadcraft-space-enter.mjs).
 *   expects: engine.expects | spaceEnds: engine.waiting?.opts.spaceEnds | lisp: host.lispTyping(what is typed so far)
 */
export function spaceSends({ expects = null, spaceEnds = false, lisp = false } = {}) {
  return (expects !== 'string' || !!spaceEnds) && !lisp;
}

export function mountCadCmdline(ctx) {
  const { CS, ui, settings, doc, view, updateCursorMode, fmtL } = ctx;   // settings.cmdMatch: 'on' (default) | 'off' — Enter runs the closest command (cmdmatch.js)

  function print(s) {
    for (const line of String(s).split('\n')) {
      ui.history.append(el('li', { className: line.startsWith(t('cmd.echo', { name: '' })) ? 'is-cmd' : '' }, line));
      CS.accessUi?.onPrint(line);
    }
    while (ui.history.children.length > 400) ui.history.firstChild.remove();
    ui.history.scrollTop = ui.history.scrollHeight;
  }
  function setPrompt(s) {
    ui.prompt.textContent = s || t('app.prompt');
    promptButtons(s);
    linkOptions(s);
    CS.promptNow = s || '';   // the box by the crosshair shows it whole (renderDyn)
    if (ctx.drop?.options) ctx.drop.hide();   // a new prompt: the last one's option list goes
    if (s) CS.accessUi?.onPrompt(s);
    ui.input.placeholder = ctx.engine.expects === 'string' && !ctx.engine.waiting?.opts?.raw ? t('app.type_text_enter_next') : '';
    if (settings.dyn && ctx.engine.expects === 'point' && !ctx.engine.waiting?.opts?.accept) ctx.dyn.forPoint(!!ctx.engine.base, settings.dynFormat, settings.typedCoords); else ctx.dyn.reset(null);
    updateCursorMode();
    renderDyn();
  }

  /** A prompt that asks for buttons (opts.buttons: MLEDIT's kinds) shows its options as buttons in place of the bracketed list. */
  function promptButtons(s) {
    const w = ctx.engine.waiting, opts = s && w?.opts?.buttons ? (w.opts.options || []).filter((o) => !o.hidden) : [];
    ui.prompt.classList.toggle('has-buttons', opts.length > 0);
    if (!opts.length) return;
    const pick = (key) => (e) => { e.preventDefault(); if (ctx.engine.waiting !== w) return; ui.input.value = key; ui.form.requestSubmit(); ui.input.focus(); };
    ui.prompt.replaceChildren(el('span', {}, w.prompt), ...opts.map((o) => el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { promptOpt: o.key }, onclick: pick(o.key) }, ctx.engine.optionText(o))));
    if (w.opts.default !== undefined) ui.prompt.append(el('span', {}, '<' + w.opts.default + '>:'));
  }

  /** s-3289: the options in the prompt's [3P/2P/Ttr] are clicked as well as typed. The words stay where they were. */
  function linkOptions(s) {
    const w = ctx.engine.waiting;
    if (!s || !w || w.opts?.buttons || ui.prompt.classList.contains('has-buttons')) return;
    const at = s.lastIndexOf(' [');
    const opts = (w.opts.options || []).filter((o) => !o.hidden);
    if (at < 0 || !opts.length) return;
    const nodes = [s.slice(0, at + 2)];
    let from = at + 2;
    for (const o of opts) {
      const word = ctx.engine.optionText(o), i = s.indexOf(word, from);
      if (i < 0) return;   // the list is not the one in the text: leave the plain words
      if (i > from) nodes.push(s.slice(from, i));
      nodes.push(el('button', { type: 'button', className: 'cc-prompt-opt', dataset: { promptOpt: o.key },
        onmousedown: (e) => e.preventDefault(),   // the typing stays in the command line
        onclick: (e) => { e.preventDefault(); if (ctx.engine.waiting !== w) return; ui.input.value = ''; suggest(); print(ctx.engine.promptText() + ' ' + word); ctx.engine.text(o.key, { script: true }); ui.input.focus(); },
      }, word));
      from = i + word.length;
    }
    nodes.push(s.slice(from));
    ui.prompt.replaceChildren(...nodes);
  }

  const parseL = (x) => parseLength(decimalComma.on ? numberText(x) : x, doc.layout ? 2 : doc.meta.lunits, doc.layout ? '' : doc.meta.units) ?? NaN;   // arithmetic too (0.6 DF.3)
  const isLen = (x) => Number.isFinite(parseL(x));

  function setCoords(text) { CS.coordsNode = setText(ui.coords, CS.coordsNode, text); }

  /** The pointer with the locked fields applied. */
  const dynPoint = (p) => { ctx.dyn.ucs = activeUcs(doc); return ctx.dyn.on ? ctx.dyn.apply(p, ctx.engine.base, parseL, ui.input.value) : p; };

  function renderDyn() {
    const drop = ctx.drop;
    if (drop?.open && drop.options && drop.placed) return;   // its option list is open (↓): box and list stay as they are, so the pointer can go to the list
    const w = ctx.engine.waiting, cur = ctx.host.cursor, typedNow = ui.input.value.trim();
    // F12 with no command running: what is typed, and the list of commands it starts (FX.94's drop-down), by the crosshair as AutoCAD shows them
    const typing = !!(settings.dyn && !w && cur && view.state.cursor && typedNow && (drop?.open || matchable(typedNow)));   // MW.1205: a coordinate, a number, LISP: no box (cmdmatch.js matchable); a word of another script shows when the list found it
    // every prompt of a running command shows there, as AutoCAD's dynamic input: points, but also its options (DRAWORDER), a text, a
    // number, Select objects; the prompt whole (its options and default), what is typed, and ↓ when it has options (↓ lists them)
    const show = typing || !!(settings.dyn && w && cur && view.state.cursor);
    if (drop && drop.boxed !== (typing && drop.open && !drop.options)) drop.box(typing && drop.open && !drop.options);   // MW.1205: the first row marked while the list hangs by the crosshair (set on a change only)
    if (ctx.dynBox.hidden !== !show) ctx.dynBox.hidden = !show;   // written only when it changes: every write wakes the page's mutation observers (0.9.1, pointer-perf.js)
    if (!show) return;
    const field = (i, v, isAngle) => {
      const locked = ctx.dyn.locked[i] !== null, active = ctx.dyn.on && ctx.dyn.active === i;
      const text = active && typedNow ? typedNow : locked ? ctx.dyn.locked[i] : v === null ? '' : typeof v === 'number' ? (isAngle ? fmtAngle(doc.meta, v) : fmtL(v)) : v;
      return { className: 'cc-dyn-f' + (active ? ' is-active' : '') + (locked ? ' is-locked' : ''), text };
    };
    const parts = typing ? [{ className: 'cc-dyn-f is-active', text: typedNow }] : [{ className: 'cc-dyn-p', text: CS.promptNow || w.prompt }];
    if (!typing && w.opts?.options?.some((o) => !o.hidden)) parts.push({ className: 'cc-dyn-p cc-dyn-k', text: '↓' });
    if (typing) { if (!drop?.open) parts.push({ className: 'cc-dyn-p', text: t('app.no_such_command') }); }   // the typed letters; MW.1205: with no match, the command line's own words for it
    else if (ctx.dyn.on) {   // (MW.1204 repair: the comment above had swallowed this branch)
      ctx.dyn.ucs = activeUcs(doc);
      const [a, b] = ctx.dyn.live(cur, ctx.engine.base);
      parts.push(field(0, a, false), field(1, b, ctx.dyn.mode === 'polar'));
    } else if (w.kind === 'distance' && w.opts.base) parts.push({ className: 'cc-dyn-f is-active', text: typedNow || fmtL(Math.hypot(cur.x - w.opts.base.x, cur.y - w.opts.base.y)) });
    else if (w.kind === 'angle' && w.opts.base) parts.push({ className: 'cc-dyn-f is-active', text: typedNow || fmtAngle(doc.meta, deg(normAngle(Math.atan2(cur.y - w.opts.base.y, cur.x - w.opts.base.x)))) });
    else if (!['point', 'distance', 'angle'].includes(w.kind)) parts.push({ className: 'cc-dyn-f is-active', text: typedNow });   // where the typed answer goes
    const dynChanged = patchSpans(ctx.dynBox, parts);   // the same spans, their words changed in place (no nodes added or removed on a pointer move)
    const s0 = view.toScreen(view.state.cursor.x, view.state.cursor.y), cv = ui.base.parentElement, s = { x: s0.x + view.x0 + cv.offsetLeft, y: s0.y + view.y0 + cv.offsetTop };   // split screen: from the pane to the stage (the drawing may sit inset: document tabs, a workspace layout's blocks)
    if (dynChanged || !CS.dynSize) CS.dynSize = { bw: ctx.dynBox.offsetWidth || 160, bh: ctx.dynBox.offsetHeight || 24, sw: ui.stage.clientWidth, sh: ui.stage.clientHeight };   // measured when the words change, not on every move
    const { bw, bh, sw, sh } = CS.dynSize;
    // An object snap's label is drawn on the drawing 10–28 px under its marker (view.js drawSnap): the box goes under the label, or
    // above the marker when there is no room under it, so the two never cover each other
    const sn = view.state.snap, m = sn ? view.toScreen(sn.x, sn.y) : null, my = m ? m.y + view.y0 + cv.offsetTop : 0;
    let y = m ? Math.max(s.y + 18, my + 32) : s.y + 18;
    if (m && y + bh > sh - 4) y = my - 12 - bh;
    const left = Math.max(4, Math.min(sw - bw - 4, s.x + 18)) + 'px', top = Math.max(4, Math.min(sh - bh - 4, y)) + 'px';
    if (ctx.dynBox.style.left !== left) ctx.dynBox.style.left = left;
    if (ctx.dynBox.style.top !== top) ctx.dynBox.style.top = top;
    if ((typing || drop?.options) && drop?.open) {   // the list hangs under the typed letters or the prompt (above them when there is no room below)
      drop.placed = !!drop.options;
      const r = ctx.dynBox.getBoundingClientRect(), lh = drop.ul.offsetHeight || 200, below = r.bottom + 2 + lh <= innerHeight - 4;
      drop.ul.style.left = Math.max(4, Math.min(innerWidth - (drop.ul.offsetWidth || 256) - 4, r.left)) + 'px';
      if (below) { drop.ul.style.top = r.bottom + 2 + 'px'; drop.ul.style.bottom = 'auto'; } else { drop.ul.style.top = 'auto'; drop.ul.style.bottom = innerHeight - r.top + 2 + 'px'; }
    }
  }

  const keypadDot = (e, box) => {
    const dot = keypadPoint(e);
    if (!dot) return false;
    e.preventDefault();
    const r = keyInsertAt(box.value, box.selectionStart, box.selectionEnd, dot);
    box.value = r.value;
    try { box.setSelectionRange(r.caret, r.caret); } catch { /* a box with no caret */ }
    box.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  };

  /**
   * FX.531 (Imtaar 2026-11-24: "I want a wall with thickness 4 1/2". When I entered 4 space, it took it as 4 inches"). In a drawing whose
   * lengths show as feet and inches or fractions (architectural, fractional), a space typed right after a whole number at a prompt that takes a
   * length (a distance, or a point by typed distance) is the space in 4 1/2" or 1'4 1/2": it stays in the line (CS.fracHeld) and the status bar
   * says so. Then a fraction (1/2) finishes the number, and Space or Enter sends it; Space or Enter straight away sends the whole number, as
   * before; anything else typed after the space (10 5) sends the first number and starts the next one. A click while the space is held sends
   * the number first, then the click goes to the next prompt. Everywhere else Space is Enter, unchanged. 4-1/2" always works too.
   */
  function fracSpace(v) {
    if (CS.fracHeld && !String(v).includes(' ')) CS.fracHeld = false;   // Escape or Backspace took the held space away
    const w = ctx.engine.waiting || (CS.ga?.takesLength() ? { kind: 'distance' } : null);   // MW.1217: a grip's Move takes a length
    if (!w || (w.kind !== 'distance' && w.kind !== 'point') || CS.fracHeld) return false;
    if (![4, 5].includes(lunitCode(unitsOf(ctx.engine.doc?.meta || doc.meta || {}).lunits))) return false;
    return /^-?(?:\d+'-?)?\d+$/.test(String(v));
  }
  function holdSpace() { ui.input.value += ' '; CS.fracHeld = true; ctx.status?.(t('app.frac_space')); }

  const localNames = () => translatedNames({ lookup, size: commandList().length });   // MW.859: [] in English

  function submit() {
    if (CS.plg?.typed(ui.input.value)) { ui.input.value = ''; suggest(); return; }   // MW.191: a radius or length for a hot polyline grip
    if (CS.fracHeld) {   // FX.531: "4 1/2" goes as it is; "4 " as 4; "10 5" as 10, then 5 at the next prompt
      CS.fracHeld = false;
      ctx.status?.('');   // the hint goes with the held space
      const m = /^(\S+) (.*)$/.exec(ui.input.value), rest = m ? m[2].trim() : '';
      if (m && rest && !/^\d+\/\d+"?$/.test(rest)) {
        ui.input.value = m[1];
        submit();
        setTimeout(() => { ui.input.value = rest; submit(); }, 0);
        return;
      }
      ui.input.value = ui.input.value.trimEnd();
    }
    if (CS.ga?.enter(ui.input.value)) { ui.input.value = ''; suggest(); return; }   // MW.1217: a hot grip: the next action, or the typed value
    if (!ctx.engine.waiting && !ctx.engine.running) {   // MW.859: the command's name in the interface language; an exact English name or short name wins (lookup)
      const word = ui.input.value.trim();
      const r = resolveTyped(word, lookup, localNames());
      if (r?.name) { print(t('cmd.match.is', { typed: word, name: r.name })); ui.input.value = r.name; }
      else if (r?.ambiguous) { print(t('cmd.match.several', { typed: word, list: r.ambiguous.join(', ') })); suggest(); return; }   // two commands with this label: both offered, neither run
    }
    if (!ctx.engine.waiting && !ctx.engine.running) {   // s-3285, s-3289: a setting's name is never guessed at; a doubtful guess or a slip is asked first
      const part = ui.input.value.trim();
      if (part && matchable(part) && !lookup(part) && !isVariable(part) && !localNames().some((e) => e.name === part.toUpperCase())) {
        const r = settings.cmdMatch !== 'off' ? closest(part, commandList()) : null;
        const meant = r?.ask ? r.name : r ? null : didYouMean(part, [...commandList().map((c) => c.name), ...variableNames()]);
        if (meant) {
          ui.input.value = ''; suggest(); renderDyn();
          ctx.typed.push(part); CS.typedAt = -1;
          print(ctx.engine.promptText() + part);
          ctx.engine.askMean(part, meant);
          return;
        }
      }
    }
    if (settings.cmdMatch !== 'off' && !ctx.engine.waiting && !ctx.engine.running) {   // FX.842: Enter on part of a command name, at the Command: prompt only (never inside a command, never for a typed number, point or option, never LISP or scripts)
      const part = ui.input.value.trim();
      if (part && matchable(part) && !lookup(part) && !isVariable(part)) {
        const r = closest(part, commandList());
        if (r?.name) { print(t('cmd.match.is', { typed: part, name: r.name })); ui.input.value = r.name; }
        else if (r?.ambiguous) { print(t('cmd.match.several', { typed: part, list: r.ambiguous.join(', ') })); return; }   // the typed text stays in the box to go on with
      }
    }
    if (ctx.engine.waiting && /^\s*'./.test(ui.input.value) && ctx.engine.waiting.kind !== 'string') {   // s-3287: 'Z, 'ZOOM, 'PAN inside a command
      const q = ui.input.value.trim();
      ui.input.value = ''; suggest(); renderDyn();
      ctx.typed.push(q); CS.typedAt = -1;
      print(ctx.engine.promptText() + ' ' + q);
      ctx.engine.text(q);
      return;
    }
    { const keys = ctx.physLine.hint(ui.input.value); CS.keyHintNow = keys ? { of: ui.input.value, keys } : null; }   // ORS.25
    let dynSent = false;   // ORS2.7: what the cursor boxes built is already in point form
    if (ctx.dyn.on) { ctx.dyn.ucs = activeUcs(doc); const s = ctx.dyn.commit(decimalComma.on && (ctx.dyn.any || ctx.dyn.active !== 0) ? numberText(ui.input.value) : ui.input.value, ctx.host.cursor, ctx.engine.base, { last: ctx.engine.lastPoint, parseLen: parseL }); if (s) { ui.input.value = s; dynSent = true; } }
    if (decimalComma.on && !dynSent && ctx.engine.waiting) ui.input.value = typedText(ctx.engine.waiting.kind, ui.input.value, { boxes: ctx.dyn.on });   // ORS2.7: 2,5 = 2.5; x;y; 2,5<90 (typed input only)
    if (settings.typedCoords === 'relative' || (settings.typedCoords === 'follow' && ctx.dyn.on)) { const rel = ctx.engine.typedRelative(ui.input.value); if (rel) ui.input.value = rel; }   // 0.9.1: x,y after the first point counts from the last point (the history shows the @)
    const v = ui.input.value;
    ui.input.value = '';
    suggest();
    renderDyn();   // the typed letters by the crosshair go with them
    if (v.trim()) { ctx.typed.push(v); if (ctx.typed.length > 100) ctx.typed.shift(); }
    CS.typedAt = -1;
    if (ctx.engine.waiting) print(ctx.engine.promptText() + ' ' + v);
    if (ctx.host.lispLine?.(v)) return;   // "(…" and "!symbol": LISP (appload.js)
    ctx.engine.text(v);
  }

  function suggest() {
    let typed = ui.input.value.trim().toUpperCase();
    ui.suggest.textContent = '';
    delete ui.suggest.dataset.cmd;
    ctx.drop.hide();
    if (!typed || ctx.engine.waiting || CS.plg?.typing() || (CS.ga?.typing() && /^[-+.\d]/.test(typed))) return;
    const table = localNames(), local = matchLocal(ui.input.value, table);   // MW.859: before the key-layout reading, so a native word is never read as keys
    if (!local.exact.length) { const starts = (w) => { const u = w.toUpperCase(); return commandList().some((c) => c.name.startsWith(u) || c.aliases.some((a) => a.startsWith(u))); };   // ORS.25: suggestions for letters typed with a non-Latin layout
      const alt = keyRetype(typed, starts, ctx.physLine.hint(ui.input.value)); if (alt) typed = alt.toUpperCase(); }
    const list = commandList(), byName = new Map(list.map((c) => [c.name, c]));
    const english = matchCommands(typed, list, { max: 8 });   // FX.842: best match first (exact short name, starts, short name starts, words, letters)
    // MW.859: exact English, the translated name typed whole, English beginnings, translated beginnings, then the looser English matches
    const names = [...new Set([...english.filter((m) => m.rank === 0), ...local.exact, ...english.filter((m) => m.rank <= 2), ...local.prefix, ...english].map((m) => m.name))];
    const beside = (name) => local.prefix.find((e) => e.name === name)?.label || primaryLabel(name, table);
    const found = names.map((n) => byName.get(n)).filter(Boolean).slice(0, 8).map((c) => (table.length ? { ...c, local: beside(c.name) } : c));
    // s-3285: setting names (CLAYER, OSMODE …) after the commands; a whole name typed comes first
    const isSetting = isVariable(typed) && !lookup(typed);
    const settingRow = (name) => ({ name, aliases: [], help: t('cmd.sysvar.help') });
    if (typed.length >= 3 || isSetting) {
      if (isSetting) found.unshift(settingRow(typed.replace(/^[_.']+/, '')));
      for (const n of variableNames()) if (found.length < 8 && n.startsWith(typed) && !found.some((f) => f.name === n) && !byName.has(n)) found.push(settingRow(n));
      found.length = Math.min(found.length, 8);
    }
    if (!/\s/.test(typed)) ctx.drop.show(found);
    const exact = isSetting ? found[0] : lookup(typed) || (local.exact.length === 1 ? lookup(local.exact[0].name) : null);
    const hits = exact ? [found.find((c) => c.name === exact.name) || list.find((c) => c.name === exact.name)] : found.slice(0, 4);
    if (!hits.length || !hits[0]) { ui.suggest.textContent = t('app.no_such_command'); return; }
    ui.suggest.dataset.cmd = hits[0].name;
    ui.suggest.textContent = hits.map((c) => c.name + (c.aliases.length ? ' (' + c.aliases[0] + ')' : '') + (c.local ? ' · \u2068' + c.local + '\u2069' : '')).join('   ') + (exact ? ' — ' + hits[0].help : '');
  }

  return { print, setPrompt, parseL, isLen, setCoords, dynPoint, renderDyn, keypadDot, submit, suggest, fracSpace, holdSpace };
}
