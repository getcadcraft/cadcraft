// MW.1108: the list Tab steps through: every snap candidate at the pointer, one per kind and place, best first. DOM-free.
export const SNAP_CYCLE_MAX = 24;

/**
 * list: candidates { kind, x, y, d, pr } already inside the aperture (r, in drawing units) and not masked.
 * Two of the same kind closer than a hundredth of r are one (the nearer to the pointer stays). Sorted by priority then distance; at most 24.
 */
export function snapCandidates(list, r, max = SNAP_CYCLE_MAX) {
  const tol = r / 100, out = [];
  for (const c of [...list].sort((a, b) => a.pr - b.pr || a.d - b.d)) {
    if (out.some((o) => o.kind === c.kind && Math.hypot(o.x - c.x, o.y - c.y) < tol)) continue;
    out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

/** The next index when Tab (dir 1) or Shift+Tab (dir -1) steps from i among n candidates. */
export function snapCycleNext(i, n, dir = 1) {
  return n < 1 ? -1 : (((i + dir) % n) + n) % n;
}
