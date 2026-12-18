/* SPDX-License-Identifier: Apache-2.0 */
/* The rules of a run. No DOM, no audio: the caller says what time it is. */
export const FORMS = ['thread', 'snail', 'fox', 'kite'];
export const WINDOW = 0.15, PERFECT = 0.06;

export function createRun(chart) {
  return { notes: chart.map((n) => ({ t: n.t, a: n.a, need: n.a.split('+'), got: [], state: 0 })), score: 0, streak: 0, best: 0, slips: 0, form: 2, climb: 0, hit: 0, miss: 0, over: false };
}
function slip(run, events) {
  run.miss++; run.streak = 0; run.climb = 0; run.slips++; events.push({ type: 'snag' });
  if (run.slips >= 3) {
    run.slips = 0; run.form--; events.push({ type: 'down', form: FORMS[run.form] });
    if (run.form === 0) { run.over = true; events.push({ type: 'undone' }); }
  }
}
export function press(run, action, t) {
  const events = [];
  if (run.over) return events;
  const n = run.notes.find((x) => x.state === 0 && Math.abs(x.t - t) <= WINDOW);
  if (!n) return events;
  if (!n.need.includes(action)) { n.state = 2; slip(run, events); return events; }
  if (!n.got.includes(action)) n.got.push(action);
  if (n.got.length < n.need.length) return events;             // two at once needs both inside the window
  n.state = 1; run.hit++; run.streak++; run.best = Math.max(run.best, run.streak); run.climb++;
  const perfect = Math.abs(t - n.t) < PERFECT;
  run.score += (perfect ? 150 : 90) * (run.form === 3 ? 2 : 1) + Math.min(run.streak, 50) + (n.need.length > 1 ? 100 : 0);
  events.push({ type: n.need.length > 1 ? 'double' : perfect ? 'snug' : 'held' });
  if (run.climb >= 16) {
    run.climb = 0; run.slips = 0;
    if (run.form < 3) { run.form++; events.push({ type: 'up', form: FORMS[run.form] }); }
  }
  return events;
}
export function tick(run, t) {
  const events = [];
  for (const n of run.notes) {
    if (run.over) break;
    if (n.state === 0 && t - n.t > WINDOW) { n.state = 2; slip(run, events); }
  }
  return events;
}
