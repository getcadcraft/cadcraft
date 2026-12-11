/* SPDX-License-Identifier: Apache-2.0 */
/**
 * learnui.js — the Learn panel of the Circuit simulation add-on (0.12 CL.3): the list of lessons and find-the-fault exercises, a lesson runner that walks the
 * steps (place the circuit of a step, check it by measurement, a hint when a check fails), the exercise page (a hidden fault, the answer form, the reveal) and
 * "Open a lesson file" for a teacher's own file. The measuring is core/learncore.js. A step that needs a running circuit switches Live mode on by itself.
 * Every word is a text key `circuit.learn.*`; the lesson files carry their own text (they are written by people).
 */
import * as L from './learncore.js';
import { eng } from './charts.js';
import { PARTS } from './parts.js';

export const LEARN_CSS = `
.cr-learn .cr-lrow{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center}
.cr-learn .cr-lessons{display:flex;flex-direction:column;gap:.25rem;margin:0;padding:0;list-style:none}
.cr-learn .cr-lesson{display:flex;justify-content:space-between;align-items:center;gap:.5rem;width:100%;text-align:left}
.cr-learn .cr-lesson small{opacity:.7;white-space:nowrap}
.cr-learn .cr-sub{margin:.4rem 0 .1rem}
.cr-learn .cr-steptitle{margin:0;font-size:1em;font-weight:600}
.cr-learn .cr-steptext{margin:0;white-space:pre-wrap}
.cr-learn .cr-dots{display:flex;gap:.25rem;flex-wrap:wrap}
.cr-learn .cr-dot2{width:.7rem;height:.7rem;border-radius:50%;border:1px solid currentColor;opacity:.55}
.cr-learn .cr-dot2.is-done{background:#16a34a;border-color:#16a34a;opacity:1}.cr-learn .cr-dot2.is-now{opacity:1;box-shadow:0 0 0 2px rgba(37,99,235,.55)}
.cr-learn .cr-res{display:flex;flex-direction:column;gap:.3rem;margin:0;padding:0;list-style:none}
.cr-learn .cr-res li{display:grid;grid-template-columns:1.2rem 1fr;gap:.3rem}
.cr-learn .cr-res .bi-check-circle-fill{color:#16a34a}.cr-learn .cr-res .bi-x-circle-fill{color:#c2410c}
.cr-learn .cr-hint{margin:.1rem 0 0;padding:.25rem .4rem;border-left:3px solid #ca8a04;background:rgba(202,138,4,.1)}
.cr-learn .cr-verdict{margin:0;padding:.35rem .5rem;border-radius:.3rem;border:1px solid var(--ws-line,rgba(127,127,127,.4))}
.cr-learn .cr-verdict.is-good{border-color:#16a34a;background:rgba(22,163,74,.1)}.cr-learn .cr-verdict.is-bad{border-color:#c2410c;background:rgba(194,65,12,.08)}
.cr-learn select{background:#fff;color:#111;border:1px solid #9aa5b1;border-radius:.2rem;padding:.12rem .3rem;font:inherit}
`;

const DONE_KEY = 'learn.done';

/**
 * `drawing` (0.12 CL.10) switches the Learn panel to the circuit on the main drawing: { sheet() the circuit read from the drawing now,
 * placeStep(file, stepNo) → { ok, messages }, startFault(file) → { ok, fault, messages }, endFault() }. Without it the panel works on the add-on window's sheet as before.
 */
export function mountLearn(doc, { t, ed, live, words, place, storage, base, drawing = null }) {
  const curSheet = () => (drawing ? drawing.sheet() : ed.sheet);
  const say = (list) => (list || []).map((m) => t(m.key, m.vars || {})).join(' ');
  const dropFault = () => { L.clearFault(); if (drawing) drawing.endFault(); };
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (attrs[k] === false || attrs[k] === undefined) continue; if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...kids.filter(Boolean)); return e; };
  const icon = (n) => h('i', { class: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore: icon class name
  const btn = (key, run, attrs = {}, ic) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', ...attrs }, [ic ? icon(ic) : null, doc.createTextNode((ic ? ' ' : '') + t(key))]); b.addEventListener('click', run); return b; };
  const note = (text, cls = 'cr-note') => h('p', { class: cls, text });
  const keep = (k, v) => { try { storage && storage.set(k, v); } catch { /* a convenience only */ } };
  const kept = (k, d) => { try { const v = storage && storage.get(k); return v === undefined || v === null ? d : v; } catch { return d; } };
  const readDone = () => { try { const a = JSON.parse(kept(DONE_KEY, '[]')); return new Set(Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } };
  const markDone = (id, i) => { const s = readDone(); s.add(id + ':' + i); keep(DONE_KEY, JSON.stringify([...s].slice(0, 400))); };

  const body = h('div', { class: 'cr-foldbody cr-learn', 'data-cr-learn-body': '1' });
  const el = h('details', { class: 'cr-fold', 'data-cr-tool': 'learn' }, [h('summary', {}, [h('span', { text: t('circuit.learn.title') }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]), body]);

  let index = null, indexError = '', cache = new Map(), mode = 'list', cur = null, stepNo = 0, passed = new Set(), lastResults = null;
  let ex = null, exFault = null, exTries = 0, exDone = false, exSheetNote = '';
  let dead = false, triesEl = null;

  // ------------------------------------------------------------------ loading
  async function loadIndex() {
    if (index || !base) return;
    try { const r = await fetch(new URL('index.json', base)); if (!r.ok) throw new Error('status ' + r.status); const j = await r.json(); index = { lessons: Array.isArray(j.lessons) ? j.lessons : [], exercises: Array.isArray(j.exercises) ? j.exercises : [] }; }
    catch { indexError = t('circuit.learn.noindex'); index = { lessons: [], exercises: [] }; }
  }
  async function loadFile(name) {
    if (cache.has(name)) return cache.get(name);
    if (!/^[\w.-]+\.json$/.test(name)) return null;
    try { const r = await fetch(new URL(name, base)); if (!r.ok) throw new Error('status'); const res = L.readLessonFile(await r.text()); if (res.file) cache.set(name, res); return res; }
    catch { return null; }
  }

  // ------------------------------------------------------------------ the pieces of a view
  const render = (...kids) => { body.textContent = ''; body.append(...kids.flat().filter(Boolean)); };
  const problemList = (rows) => (rows.length ? h('ul', { class: 'cr-res', 'data-cr-learn-problems': '1' }, rows.slice(0, 8).map((p) => h('li', {}, [icon('exclamation-triangle'), h('span', { class: 'cr-warn', text: words(p) })]))) : null);
  const fmt = (v, unit) => (Number.isFinite(v) ? (unit === '' || unit === undefined ? String(Number(v.toPrecision(4))) : eng(v, unit)) : t('circuit.learn.nothing'));

  function stopLive() { if (live && live.isOn()) live.setOn(false); }
  function restartLive() { if (live && live.isOn()) { live.setOn(false); live.setOn(true); } }

  // ------------------------------------------------------------------ the list
  async function showList(msg) {
    mode = 'list'; cur = null; ex = null;
    if (exFault) { dropFault(); exFault = null; restartLive(); }
    await loadIndex(); if (dead) return;
    const done = readDone();
    const lessons = h('ul', { class: 'cr-lessons', 'data-cr-learn-lessons': '1' });
    for (const x of index.lessons) {
      const res = await loadFile(x.file); if (dead) return;
      const n = res && res.file ? res.file.steps.length : 0, d = [...Array(n).keys()].filter((i) => done.has(x.id + ':' + i)).length;
      const b = h('button', { type: 'button', class: 'cr-btn cr-lesson btn-line btn-xs-cc', 'data-cr-lesson': x.id }, [h('span', { text: (lessons.children.length + 1) + '. ' + x.title }), h('small', { text: n ? t('circuit.learn.progress', { done: d, n }) : '' })]);
      b.addEventListener('click', () => startLesson(x.file));
      lessons.append(h('li', {}, [b]));
    }
    const exs = h('ul', { class: 'cr-lessons', 'data-cr-learn-exercises': '1' });
    for (const x of index.exercises) {
      const b = h('button', { type: 'button', class: 'cr-btn cr-lesson btn-line btn-xs-cc', 'data-cr-exercise': x.id }, [h('span', { text: x.title }), h('small', { text: t('circuit.learn.exercise') })]);
      b.addEventListener('click', () => startExercisePage(x.file));
      exs.append(h('li', {}, [b]));
    }
    render(note(t('circuit.learn.intro')), msg ? note(msg, 'cr-warn') : null, indexError ? note(indexError, 'cr-warn') : null,
      h('h4', { class: 'cr-sub', text: t('circuit.learn.lessons') }), lessons,
      h('h4', { class: 'cr-sub', text: t('circuit.learn.exercises') }), note(t('circuit.learn.exerciseintro')), exs,
      h('div', { class: 'cr-lrow' }, [btn('circuit.learn.openfile', openFile, { 'data-cr-learn-open': '1' }, 'folder2-open')]));
  }

  function openFile() {
    const input = Object.assign(doc.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0]; input.remove(); if (!f) return;
      if (f.size > L.LIMITS.bytes) { showList(t('circuit.learn.filetoobig')); return; }
      const res = L.readLessonFile(await f.text());
      if (!res.file) { await showList(); body.prepend(problemList(res.problems) || note(t('circuit.learn.badfile'), 'cr-warn')); return; }
      begin(res.file, res.problems);
    });
    doc.body.append(input); input.click();
  }

  function begin(file, problems = []) { if (file.exercise) startExercise(file, problems); else runLesson(file, problems); }
  async function startLesson(name) { const r = await loadFile(name); if (dead) return; if (!r || !r.file) { showList(t('circuit.learn.cantload')); return; } runLesson(r.file, r.problems); }
  async function startExercisePage(name) { const r = await loadFile(name); if (dead) return; if (!r || !r.file) { showList(t('circuit.learn.cantload')); return; } startExercise(r.file, r.problems); }

  // ------------------------------------------------------------------ a lesson
  function runLesson(file, problems) {
    mode = 'lesson'; cur = { file, problems }; stepNo = 0; passed = new Set(); lastResults = null;
    const done = readDone(); file.steps.forEach((_, i) => { if (done.has(file.id + ':' + i)) passed.add(i); });
    showStep();
  }

  function showStep() {
    const { file, problems } = cur, st = file.steps[stepNo], last = stepNo === file.steps.length - 1;
    if (st.live && live && !live.isOn()) live.setOn(true);   // the step needs a running circuit: Live starts by itself
    const dots = h('div', { class: 'cr-dots', role: 'img', 'aria-label': t('circuit.learn.stepof', { n: stepNo + 1, total: file.steps.length }) }, file.steps.map((_, i) => h('span', { class: 'cr-dot2' + (passed.has(i) ? ' is-done' : '') + (i === stepNo ? ' is-now' : '') })));
    const results = h('div', { 'data-cr-learn-results': '1', 'aria-live': 'polite' });
    const hasCircuit = !!L.resolveCircuit(file.steps, stepNo);
    const nextBtn = btn(last ? 'circuit.learn.finish' : 'circuit.learn.next', () => { if (last) showList(); else { stepNo++; lastResults = null; showStep(); } }, { 'data-cr-learn-act': 'next', disabled: !passed.has(stepNo) }, last ? 'check2-all' : 'chevron-right');
    const checkBtn = btn('circuit.learn.check', () => doCheck(results, nextBtn), { 'data-cr-learn-act': 'check', class: 'cr-btn is-primary btn-plot btn-xs-cc' }, 'clipboard-check');
    render(
      h('div', { class: 'cr-lrow' }, [btn('circuit.learn.back', () => showList(), { 'data-cr-learn-act': 'back' }, 'chevron-left'), h('strong', { text: file.title })]),
      file.goal && stepNo === 0 ? note(file.goal) : null, problemList(problems),
      h('div', { class: 'cr-lrow', style: 'gap:.6rem' }, [h('span', { class: 'cr-note', text: t('circuit.learn.stepof', { n: stepNo + 1, total: file.steps.length }) }), dots]),
      st.title ? h('p', { class: 'cr-steptitle', text: st.title }) : null,
      h('p', { class: 'cr-steptext', 'data-cr-learn-text': '1', text: st.text }),
      st.live ? note(t('circuit.learn.livenote')) : null, st.note ? note(st.note) : null,
      h('div', { class: 'cr-lrow' }, [hasCircuit ? btn('circuit.learn.place', () => placeStep(results), { 'data-cr-learn-act': 'place' }, 'plus-square') : null, checkBtn,
        stepNo > 0 ? btn('circuit.learn.prev', () => { stepNo--; lastResults = null; showStep(); }, { 'data-cr-learn-act': 'prev' }, 'chevron-left') : null, nextBtn]),
      hasCircuit ? note(t('circuit.learn.placenote')) : null, results);
    if (lastResults) paintResults(results, lastResults);
  }

  function placeStep(results) {
    const { file } = cur, c = L.resolveCircuit(file.steps, stepNo);
    if (!c) return;
    results.textContent = '';
    if (drawing) { Promise.resolve(drawing.placeStep(file, stepNo)).then((r) => { results.textContent = ''; results.append(note(r.ok ? t('circuit.learn.placed') + ' ' + say(r.messages) : say(r.messages), r.ok ? 'cr-note' : 'cr-warn')); }); return; }
    const { sheet } = L.buildSheet(c, file.vars, file.title);
    place(sheet);
    results.append(note(t('circuit.learn.placed')));
  }

  function paintResults(box, rows) {
    box.textContent = '';
    const ul = h('ul', { class: 'cr-res' });
    for (const r of rows) {
      const c = r.check, label = c.label || c.measure;
      let msg;
      if (r.error) msg = r.error.rule ? words(r.error) : words(r.error);
      else if (r.kind === 'near') msg = t(r.ok ? 'circuit.learn.reads.ok' : 'circuit.learn.reads.near', { got: fmt(r.got, r.unit), want: fmt(r.want, r.unit), room: fmt(r.room, r.unit) });
      else if (r.kind === 'below' || r.kind === 'above') msg = t('circuit.learn.reads.' + r.kind, { got: fmt(r.got, r.unit), want: fmt(r.want, r.unit) });
      else msg = t('circuit.learn.reads.none');
      ul.append(h('li', { 'data-cr-learn-check': r.ok ? 'pass' : 'fail' }, [icon(r.ok ? 'check-circle-fill' : 'x-circle-fill'),
        h('div', {}, [h('div', {}, [h('strong', { text: label }), doc.createTextNode(': ' + msg)]), r.ok || !c.hint ? null : h('p', { class: 'cr-hint', 'data-cr-learn-hint': '1', text: c.hint })])]));
    }
    box.append(ul);
    if (rows.every((r) => r.ok)) box.append(note(t('circuit.learn.passed'), 'cr-note'));
  }

  function doCheck(box, nextBtn) {
    const { file } = cur, st = file.steps[stepNo];
    const rows = L.runChecks(curSheet(), st.checks, file.vars);
    lastResults = rows; paintResults(box, rows);
    if (rows.every((r) => r.ok)) { passed.add(stepNo); markDone(file.id, stepNo); nextBtn.disabled = false; }
    else nextBtn.disabled = !passed.has(stepNo);
    const dotsEl = body.querySelectorAll('.cr-dot2'); dotsEl.forEach((d, i) => d.classList.toggle('is-done', passed.has(i)));
  }

  // ------------------------------------------------------------------ a fault exercise
  function startExercise(file, problems = []) {
    if (exFault) { dropFault(); exFault = null; }
    mode = 'exercise'; ex = file; exTries = 0; exDone = false;
    if (drawing) {   // the healthy circuit is drawn, the fault goes to the solver netlist only (core/filesdrawing.js)
      Promise.resolve(drawing.startFault(file)).then((r) => {
        if (!r.ok) { mode = 'list'; ex = null; showList(say(r.messages)); return; }
        exFault = r.fault; exSheetNote = '';
        restartLive();
        showExercise(problems);
      });
      return;
    }
    const s = L.startExercise(file);
    exFault = s.fault; exSheetNote = '';
    L.setFault(exFault);   // before the sheet goes in, so every build of it from here on carries the fault
    place(s.sheet);
    restartLive();
    showExercise(problems);
  }

  const partOptions = () => curSheet().symbols.filter((s) => s.tag && PARTS[s.type] && !['wiring', 'instrument'].includes(PARTS[s.type].group)).map((s) => ({ tag: s.tag, text: s.tag + ' ' + (PARTS[s.type] ? t('part.' + s.type) : s.type) }));

  function showExercise(problems = [], verdict = null) {
    const file = ex, form = h('div', { class: 'cr-lrow', 'data-cr-learn-answer': '1' });
    triesEl = h('p', { class: 'cr-note', 'data-cr-learn-tries': '1', text: t('circuit.learn.tries', { n: exTries }) });
    const partSel = h('select', { class: 'field-cc',  'data-cr-answer': 'part', 'aria-label': t('circuit.learn.answer.part') }, [h('option', { value: '', text: t('circuit.learn.answer.choosepart') }), ...partOptions().map((o) => h('option', { value: o.tag, text: o.text }))]);
    const kindSel = h('select', { class: 'field-cc',  'data-cr-answer': 'kind', 'aria-label': t('circuit.learn.answer.kind') }, [h('option', { value: '', text: t('circuit.learn.answer.choosekind') }), ...file.kinds.map((k) => h('option', { value: k, text: t('circuit.learn.kind.' + k) }))]);
    const out = h('div', { 'data-cr-learn-verdict': '1', 'aria-live': 'polite' });
    const ask = btn('circuit.learn.answer.submit', () => answer(partSel.value, kindSel.value, out), { 'data-cr-learn-act': 'answer', class: 'cr-btn is-primary btn-plot btn-xs-cc', disabled: exDone }, 'question-circle');
    form.append(h('label', {}, [doc.createTextNode(t('circuit.learn.answer.part') + ' '), partSel]), h('label', {}, [doc.createTextNode(t('circuit.learn.answer.kind') + ' '), kindSel]), ask);
    render(
      h('div', { class: 'cr-lrow' }, [btn('circuit.learn.back', () => showList(), { 'data-cr-learn-act': 'back' }, 'chevron-left'), h('strong', { text: file.title })]),
      problemList(problems),
      h('p', { class: 'cr-steptext', 'data-cr-learn-text': '1', text: file.story }),
      note(t('circuit.learn.exnote')),
      file.probes.length ? note(t('circuit.learn.probes', { list: file.probes.map((p) => p.label || p.measure).join('; ') })) : null,
      form, out,
      h('div', { class: 'cr-lrow' }, [btn('circuit.learn.reveal', () => reveal(out), { 'data-cr-learn-act': 'reveal', disabled: exDone }, 'eye'), btn('circuit.learn.another', () => startExercise(ex), { 'data-cr-learn-act': 'another' }, 'arrow-repeat')]),
      triesEl);
    if (verdict) out.append(verdict);
  }

  const kindText = (k) => t('circuit.learn.kindis.' + k);   // the kind inside a sentence: open, shorted, the wrong value, dead
  function readingsTable(rows) {
    const tab = h('table', { class: 'cr-table', 'data-cr-learn-readings': '1' }, [h('tr', {}, [h('th', { text: t('circuit.learn.col.what') }), h('th', { text: t('circuit.learn.col.healthy') }), h('th', { text: t('circuit.learn.col.faulty') })])]);
    for (const r of rows) tab.append(h('tr', {}, [h('td', { text: r.label }), h('td', { class: 'n', text: fmt(r.healthy, r.unit) }), h('td', { class: 'n', text: fmt(r.faulty, r.unit) })]));
    return tab;
  }
  function readings() {
    const healthy = L.withoutFault(() => L.readProbes(ex, curSheet(), null)), faulty = L.readProbes(ex, curSheet(), exFault);
    return healthy.map((p, i) => ({ label: p.probe.label || p.probe.measure, unit: p.unit, healthy: p.value, faulty: faulty[i].value }));
  }
  const faultInfo = () => ex.faults.find((f) => f.part === exFault.part && f.kind === exFault.kind) || { why: '' };

  function answer(part, kind, out) {
    if (!part || !kind) { out.textContent = ''; out.append(note(t('circuit.learn.answer.needboth'), 'cr-warn')); return; }
    exTries++; if (triesEl) triesEl.textContent = t('circuit.learn.tries', { n: exTries });
    const j = L.judgeAnswer(exFault, { part, kind });
    out.textContent = '';
    if (j.ok) {
      exDone = true;
      out.append(h('div', { class: 'cr-verdict is-good', 'data-cr-learn-right': '1' }, [h('strong', { text: t('circuit.learn.answer.right', { part, kind: kindText(kind) }) }), note(faultInfo().why), readingsTable(readings())]));
      body.querySelector('[data-cr-learn-act=answer]')?.setAttribute('disabled', ''); body.querySelector('[data-cr-learn-act=reveal]')?.setAttribute('disabled', '');
      return;
    }
    const kids = [h('strong', { text: j.partOk ? t('circuit.learn.answer.partrightkindwrong', { part }) : t('circuit.learn.answer.wrong', { part, kind: kindText(kind) }) })];
    const g = L.explainGuess(ex, curSheet(), exFault, { part, kind });
    if (g.diff) kids.push(note(t('circuit.learn.answer.would', { part, kind: kindText(kind), what: g.diff.probe.label || g.diff.probe.measure, guess: fmt(g.diff.guess, g.diff.unit), actual: fmt(g.diff.actual, g.diff.unit) })));
    else if (!g.guess) kids.push(note(t('circuit.learn.answer.cantsay')));
    kids.push(note(t('circuit.learn.answer.tryagain', { n: exTries })));
    out.append(h('div', { class: 'cr-verdict is-bad', 'data-cr-learn-wrong': '1' }, kids));
  }
  function reveal(out) {
    exDone = true; out.textContent = '';
    out.append(h('div', { class: 'cr-verdict', 'data-cr-learn-revealed': '1' }, [h('strong', { text: t('circuit.learn.answer.is', { part: exFault.part, kind: kindText(exFault.kind) }) }), note(faultInfo().why), readingsTable(readings())]));
    body.querySelector('[data-cr-learn-act=answer]')?.setAttribute('disabled', ''); body.querySelector('[data-cr-learn-act=reveal]')?.setAttribute('disabled', '');
  }

  // open once, the first time the panel is unfolded
  let listed = false;
  el.addEventListener('toggle', () => { if (el.open && !listed && !dead) { listed = true; showList(); } });
  render(note(t('circuit.learn.intro')));

  return {
    el,
    open: () => { el.open = true; },
    /** for tests and other modules */
    state: () => ({ mode, lesson: cur && cur.file.id, step: stepNo, passed: [...passed], exercise: ex && ex.id, fault: exFault ? { ...exFault } : null, tries: exTries }),
    showList, startLesson, startExercisePage, begin,
    dispose() { dead = true; if (exFault) { dropFault(); exFault = null; } },
  };
}
