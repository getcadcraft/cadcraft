/* SPDX-License-Identifier: Apache-2.0 */
/** Which saved versions a raw copy of an object also serves (passthrough.js). On its own so that reading does not read the writers (PERF.51). */
import { VERSION_NUM } from './header-vars.js';

/**
 * Versions whose data of a class is bit for bit the same (after the common part; strings in the same form), so the
 * raw copy also serves the others of its group. Spec gap: classes the spec does not describe; found by comparing
 * every object of these classes across the corpus (the same drawings saved by the ODA File Converter in all six
 * versions: identical data bits, string streams and handle codes within each group, different across groups).
 */
const RAW_GROUPS = (() => {
  const two = [[15, 18], [21, 24, 27, 32]];
  return { MATERIAL: two, DIMASSOC: two, ACDB_ALDIMOBJECTCONTEXTDATA_CLASS: two, ACDB_MTEXTOBJECTCONTEXTDATA_CLASS: two,
    RAPIDRTRENDERSETTINGS: two, SUN: [[21, 24, 27, 32]], VISUALSTYLE: [[27, 32]], ACDB_MLEADEROBJECTCONTEXTDATA_CLASS: [[24, 27, 32]],
    ACDBDETAILVIEWSTYLE: [[21, 24, 27]], ACDBSECTIONVIEWSTYLE: [[21, 24, 27]] };
})();
export const rawUsable = (raw, version, type) => {
  if (!raw) return false;
  const v = VERSION_NUM[version];
  if (raw.ver === v) return true;
  const g = type && RAW_GROUPS[type];
  return !!g && g.some((grp) => grp.includes(raw.ver) && grp.includes(v));
};
