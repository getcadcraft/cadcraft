/* SPDX-License-Identifier: Apache-2.0 */
/**
 * check.js: the checks before a run, as rows for the app's Problems list (FX.760). DOM-free.
 *   checkRows(read, { validation, steady }, t)  -> [{ id, code, severity, text, about: [{ kind: 'entity', id }], rule }]
 * Three kinds of problem, in this order: what the reader could not take from the drawing (a part with no tag, a duplicate tag, a loose line, a value that is
 * not a number), what the engine's validate refuses (it names the part or net), and what the steady() operating point finds (no steady state, a pressure
 * below vapour). Each row's `about` is the objects on the drawing, so the Problems list marks the part and its lines.
 */
const MAX_ABOUT = 50;
export const sev = (s) => (s === 'error' || s === 'warning' ? s : 'note');

/** a reader problem's words: its code is a text key under fluidpower. */
export const readWords = (p, t) => t('fluidpower.' + p.code, p.vars || {});

export function checkRows(read, { validation = null, steady = null } = {}, t) {
  const rows = [], info = read.info;
  const entsOfPart = (id) => { const e = info.entityOfPart.get(id); return e === undefined ? [] : [e]; };
  const entsOfNet = (id) => {
    const lines = info.linesOfNet.get(id) || [];
    const net = read.circuit.nets.find((n) => n.id === id);
    const parts = net ? net.ports.map((r) => info.entityOfPart.get(r.split('.')[0])).filter((x) => x !== undefined) : [];
    return [...lines, ...parts];
  };
  const about = (list) => [...new Set(list.map(String))].slice(0, MAX_ABOUT).map((id) => ({ kind: 'entity', id }));
  read.problems.forEach((p, i) => rows.push({ id: 'fluidpower:read:' + p.code + ':' + i, code: p.code, severity: sev(p.severity), text: readWords(p, t), about: p.about || [], rule: 'read' }));
  const fromEngine = (list, rule) => {
    for (const p of list || []) {
      if (p.severity !== 'error' && p.severity !== 'warning') continue;
      const ents = [];
      for (const a of p.about || []) {
        if (a.kind === 'part') ents.push(...entsOfPart(a.id));
        else if (a.kind === 'net') ents.push(...entsOfNet(a.id));
      }
      rows.push({ id: 'fluidpower:' + rule + ':' + p.id, code: p.code, severity: sev(p.severity), text: p.text, about: about(ents), rule });
    }
  };
  if (validation) fromEngine(validation.problems, 'validate');
  if (steady) fromEngine(steady.problems, 'steady');
  return rows;
}
/** what the reader did on its own, as lines of words for the Run palette (a shaft coupling it made, a tag it gave): logged, not problems */
export const noteLines = (read, t) => (read.notes || []).map((n) => readWords(n, t));
export const hasErrors = (rows) => rows.some((r) => r.severity === 'error');
