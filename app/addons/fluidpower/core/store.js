/* SPDX-License-Identifier: Apache-2.0 */
/**
 * store.js: the Results palette's state (FX.760). DOM-free.
 * The list of results (ours first; others put there by showResult, each with its source), the series chosen, the cursor time and the Live state.
 * Listeners hear { what: 'results' | 'selection' | 'cursor' | 'live' }.
 */
export function createStore() {
  const results = [], sel = new Set(), hear = new Set();
  let cursor = 0, circuit = null, live = false, auto = true;
  const tell = (what) => { for (const fn of [...hear]) { try { fn({ what }); } catch { /* a listener's mistake never stops the others */ } } };
  return {
    list: () => results.slice(),
    ours: () => results.find((r) => r.id === 'ours') || null,
    get(id) { return results.find((r) => r.id === id) || null; },
    /** add or replace a result by id; ours goes first */
    add(res, circ = null) {
      const i = results.findIndex((r) => r.id === res.id);
      if (i >= 0) results[i] = res; else if (res.id === 'ours') results.unshift(res); else results.push(res);
      if (circ && res.id === 'ours') circuit = circ;
      tell('results');
      return res.id;
    },
    remove(id) { const i = results.findIndex((r) => r.id === id); if (i < 0) return false; results.splice(i, 1); tell('results'); return true; },
    clear() { results.length = 0; tell('results'); },
    circuit: () => circuit,
    setCircuit(c) { circuit = c; },
    selected: () => [...sel],
    setSelected(keys) { sel.clear(); for (const k of keys) sel.add(k); auto = false; tell('selection'); },
    toggle(key, on) { if (on === undefined ? !sel.has(key) : on) sel.add(key); else sel.delete(key); auto = false; tell('selection'); },
    setDefault(keys) { if (auto || !sel.size) { sel.clear(); for (const k of keys) sel.add(k); tell('selection'); } },
    cursor: () => cursor,
    setCursor(t) { const x = Math.max(0, Number(t) || 0); if (x !== cursor) { cursor = x; tell('cursor'); } },
    live: () => live,
    setLive(on) { if (live !== !!on) { live = !!on; tell('live'); } },
    tEnd: () => Math.max(0, ...results.map((r) => (r.t.length ? r.t[r.t.length - 1] : 0))),
    onChange(fn) { hear.add(fn); return () => hear.delete(fn); },
  };
}
