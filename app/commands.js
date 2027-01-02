/* SPDX-License-Identifier: Apache-2.0 */
/**
 * commands.js — the command line. No DOM: bin/test-cadcraft.mjs drives it with a stub host.
 *
 * A command is an async function that asks for input through `c` (the prompt API):
 *   c.point(prompt, { base, options, none })   → {x,y} | { option } | null (Enter, when `none`)
 *   c.distance / c.angle / c.number / c.string / c.keyword / c.select / c.entity
 * and edits the drawing with doc.change(). Esc rejects the waiting prompt with Cancel; every
 * edit a command makes is folded into one undo step when it ends.
 *
 * Input reaches the engine as
 *   engine.text(line)            typed at the command line (Enter / Space sends it)
 *   engine.click(point, raw)     a click: `point` after snaps and ortho, `raw` the cursor itself
 *   engine.window(rect, crossing) a selection window while selecting
 *   engine.escape()
 * Typed points: "x,y" · "@dx,dy" (from the last point) · "@d<angle" · "d<angle" · a bare
 * number = that distance toward the cursor (direct distance entry). Angles in degrees.
 *
 * The host (cadcraft.js in the browser, a stub in tests) provides: print(text), prompt(text),
 * cursor (world {x,y}), selection (Set of ids), setSelection(set), pickAt(point) → id | null,
 * preview(entities), onCommand(name|null), zoomExtents(), zoomWindow(a, b), and optional
 * openFile(), saveFile(format?), saveAs(), newDrawing(), showLayers(), plot(c) (the PLOT dialog; it may ask for
 * points through c) and viewExtents() (the model area on screen, for plotting the display).
 * INSERT uses, when present: pickDrawing() → {drawing, fileName} | null (option File),
 * chooseBlock(fileName, names) → {whole:true} | {block} | null, choose({title, text, buttons}) → key
 * (the in-page dialog; else the command line asks), library() → {item, slug} | null (option Library),
 * libraryPlaced(item, insert) and openLibrary() (LIBRARY).
 * The clipboard commands (COPYCLIP CUTCLIP COPYBASE PASTECLIP PASTEORIG) use host.clipboard (a clipboard.js
 * Clipboard; without one the engine keeps a memory-only one) and host.settings?.pasteBase ('lower-left' | 'center').
 * PASTECLIP hands over to PASTEAREA (pictures-cmd.js) when an area copied in MarkupCraft is newer than CadCraft's copy.
 */

import { dxfVersion } from './dxfver.js';   // MW.1255
import {
  TAU, dist, angleOf, polar, normAngle, deg, rad, mTranslate, mRotate, mScale, mAbout, mMirror, mMul, mApply, normTag,
  txEntity, segmentWidths, offsetEntity, extendEntity, trimSplit, trimReach, extendReach, extendsStart, endless, pieceAt, pieceEntity, trimResult, pathCrossings, extensionPart, inWindow, fenceHits, stretchEntity, joinEntities, breakEntity, lengthenEntity, curveLength, paramOn, pathOf, revcloud, entityArea, polygonMeasure, intersect, cornerTarget, filletPair, chamferPair, polyCorners, explodeEntity, entityBounds, validBounds, prims, primPoint, bulgeArc,
  unitDir, distToPrim, UNBOUNDED, resolveDeferred, insertMatrix, mInverse,
} from './geom.js';
import * as Arcs from './arcs/arcs.js';
import { TYPE_NAMES, typeName, Doc } from './doc.js';
import { formatMeasure, angularFromLines, DIM_KINDS } from './dims.js';
import { tieToWalls, tieToSolids } from './dims-assoc.js';
import { rimAt } from './dims-solid.js';   // MW.1528: DIMRADIUS / DIMDIAMETER on a round edge of a 3D solid
import { textUnitOf, withTextUnit, textUnitMm } from './dimstyle.js';
import { sheetContents, defaultPaper, makePaper, aimViewport, modelExtents, scaleLabel } from './sheets.js';
import { defaultAttrs, attrRows, nextNumber, oneLine, mlIn, mlOut } from './attrs.js';
import { planCopy, applyCopy, unitWord } from './blockcopy.js';
import { findBlock } from './draft-small.js';
import { ensureLibraryBlock, libraryAttrs, stretchRefused } from './libplace.js';
import { Clipboard, makeClip, basePoint, pastePreview, pasteClip, pasteScale, pasteMatrix } from './clipboard.js';
import { wblockDoc } from './wblock.js';
import { colorFields } from './book-color.js';   // FX.860: a new object made from another takes its color book name too
import { withPlain, plainOf, hasFormatting } from './mtext.js';
import { isShapeFont } from './shx-text.js';
import * as TS from './textstyles.js';
import { listStyles, currentName, styleOf, setCurrent, saveStyle, renameStyle, deleteStyle, applyStyle, differences, findName } from './dimstyles.js';
import { scalesOf, parseRatio, scaleLine, addScale, editScale, deleteScale, resetScales, ratioName, nOfScale } from './scales.js';
import { annoScaleOf, annotatives, setAnnoScale, annoTextHeight, newDimAnno } from './anno-scale-cad.js';   // 0.10 BK.10
import { installParametric } from './pcommands.js';
import { commandApi } from './addons/commands-api.js';
import { t, has } from './i18n.js';
import { graphicsChoice, setGraphicsChoice } from './gfx-choice.js';
import { onFace } from './face-plane.js';   // MW.280: objects drawn on a face
import { setOverride, clearOverrides, overridesOf, countOverrides, parseOverride } from './vplayer-ovr.js';   // MW.198
import { linetypeNames, ltLabel, lwLabel } from './linetypes.js';
import { QS_PROPS, propsFor, quickSelect, similarTo, SIMILAR } from './qselect.js';
import { findMatches, applyMatches } from './findtext.js';
import { newDefaults as mlStyleNow } from './mleaderstyle.js';   // MW.1204
import { leaderGeometry, mleaderHooks } from './leader.js';
import { fcfStyle } from './fcf.js';
import { tolHooks } from './fcf-hooks.js';   // MW.1342: fcf-cmd.js fills these in   // ORS.15: mleaderHooks = MLEADER's Block option (mleader-edit-cmd.js)
import { mirrorConstraints, resignAmong, trimConstraints } from './ckeep.js';
import { PATTERNS, patternNames, boundaryAt, loopsOf, hatchLines, hatchIsMetric } from './hatch.js';
import { parsePat } from './patfile.js';
import { linkHatch, sourcesOf } from './hatch-assoc.js';   // 0.9 PLAN2D.1
import { arrayAssocOn, setArrayAssoc, makeArray, fromPlain, explodeArray, cleanArray, itemMatrices, boundsOf } from './arrays.js';   // ORS.2: arrays that stay editable
import { withGradient, askGradient } from './hatch-gradient.js';   // ORS.7: gradient fills
import { trimHatchAt } from './hatch-trim.js';   // ORS.29: TRIM cuts a hatch
import { fillOption, rect3Option, askFillStyle, addFilledShape, rect3, askRealHatch } from './fill-edit.js';   // PLAN2D.6 / PLAN2D.7: Fill option, 3-point rectangle, real-size hatches
import { realProps as realHatchProps, realName } from './hatch-real.js';   // PLAN2D.6: brick and timber at real size
import { moveAids } from './plan2d-aids-cmd.js';   // PLAN2D.7: the distance to the nearest parallel wall while a wall is moved
import { gridOf, gridPatch } from './gridspec.js';
import { limitsOf, insideLimits, limitsPatch, defaultLimits, CHECKED } from './limits.js';
import { formatLength, formatArea, parseLength, readLength, readNumber, readAngle, tAngle, fmtAngle, aunitCode, isArithmetic, calcMessage, unitsOf, LUNITS, isImperialFormat, lunitCode, mmPerDrawingUnit } from './units.js';
import { install3d } from './commands3d.js';
import { installLayerTools } from './layertools.js';
import { installLayerMove } from './layermove-cmds.js';   // 0.15 VX.2: LAYMCH, COPYTOLAYER
import { installProps } from './propcmds.js';
import { installWorkspaceCommands } from './workspace-cmd.js';
import { inRoutine, nextAnswers, isPoint, isObjects, edgesFirst, oldArray, isYesNo, asName } from './routine-answers.js';
import { unitsLine } from './units-line.js';
import { wcmatch } from './lisp/wild.js';
import { purgeLine } from './purge-line.js';   // -PURGE with its answers from a routine or a script
import { installLisp } from './lisp/install.js';
import { isXrefRoot } from './xref.js';
import { layerForNew } from './kind-layers.js';   // MW.71
import { revcloudArc, revcloudSetting, revcloudRatio, setRevcloud } from './revcloud-scale.js';   // MW.230
import { lassoHits, pointInPoly } from './lasso.js';
import { polygonSelect } from './selectpoly-cmd.js';   // ORS3.5
import { quickSelectAtPrompt } from './selsets-prompt.js';   // MW.190: Quick select at "Select objects"
import { findByHandle, handleOf, looksLikeCodes } from './handle-find.js';   // MW.1216: an object picked by its handle
import { pickWithSolids, solidList } from './solid-props.js';   // LIST reads the 3D tab's solids too
import { curveAt, circleTTR, circleTTT } from './tancircle.js';
import { setVisibility, freeObjects } from './dyn-blocks.js';
import { matchOption as matchOptionKeys, guessOption, ownKey } from './optionkeys.js';   // OPT.1: the person's own option letters, unambiguous short forms
import { retype } from './keylayout.js';   // ORS.25: a word typed with a non-Latin keyboard layout, read by its physical keys
import { openVis, closeVis, switchState, hideIds, showFi, hiddenParts, newState, renameState, deleteState, syncCurrent } from './visedit.js';
import { faceDrawing, activeUcs, toWorld as ucsToWorld, toUcs, vecToUcs, vecToWorld, setUcs, threePoint, fromObject, cleanUcs, ucsData, turnedUcs, UCS_NAME_RE, findNamed, saveNamed, restoreNamed, deleteNamed } from './ucs.js';
import { ucsFace } from './ucs-face-cmd.js';   // MW.280: UCS Face
import { alignMatrix, alignMoves, distributeMoves, bestFit, affineExact, samePoint } from './align.js';   // 0.6 DF.2, MW.853
import { pruneBp, cloneBp } from './blockparams.js';   // 0.10 SU.1804
import { splitConstruction, openConstruction } from './bconstruct.js';   // ORS2.9
import { attOutText, attInPlan, attInApply, ATTIN_MAX_BYTES } from './attio.js';   // MW.1108
import { placementOf, editedRef, syncBlock, attdefsDiffer, applyAttdefs, hasAttributes, refsOf } from './attedit.js';   // 0.6 DF.5
import { collectPoints, formatPoints, blockTags, UNIT_FACTOR, POINT_FORMATS } from './ptexport.js';   // 0.6 DF.7
import { offsetAll, offsetGap, offsetBoth, copyArrayOffsets, copyMeasureOffsets, copyDivideOffsets, COPY_ARRAY_MAX } from './edit-depth.js';   // ORS.30: OFFSETGAPTYPE, COPY's Array option
import { dragPreview } from './gcons.js';   // MW.530
import { isoState } from './isodraft.js';   // ORS.10: ELLIPSE offers Isocircle while isometric drafting is on
import { readCommas, leadingNumber } from './decimalcomma.js';
import { expandGroups, clickGroups } from './groups.js';   // ORS.8: a pick or a window brings the rest of a selectable group (PICKSTYLE)

/** FX.34: the object snap words AutoCAD takes at a point prompt: three letters or more of the name (mid, midp, end, cen, int, per …). */
const SNAP_WORDS = [['end', 'endpoint'], ['mid', 'midpoint'], ['cen', 'center'], ['gce', 'geometric center', 'gcen', 'gcenter'], ['qua', 'quadrant', 'quad'], ['int', 'intersection'], ['per', 'perpendicular', 'perp'],
  ['tan', 'tangent'], ['nea', 'nearest', 'near'], ['nod', 'node'], ['ins', 'insertion'], ['ori', 'origin'], ['non', 'none']];
const SNAP_KIND_OF = { end: 'end', mid: 'mid', cen: 'cen', gce: 'gcen', qua: 'quad', int: 'int', per: 'perp', tan: 'tan', nea: 'near', nod: 'node', ins: 'ins', ori: 'origin', non: 'none' };
export function snapWord(text) {
  const w = String(text || '').trim().toLowerCase();
  if (w.length < 3 || !/^[a-z]+$/.test(w)) return null;
  for (const names of SNAP_WORDS) if (names.some((n) => n.startsWith(w))) return { kind: SNAP_KIND_OF[names[0]], name: names[1] === 'quad' ? 'quadrant' : names[1] };
  return null;
}

/** What the command line says after a typed snap word. MW.1762: the origin is no object, so it has its own words. */
const snapWordSaid = (sw) => (sw.kind === 'origin' ? t('cmd.snapword.origin') : t('cmd.snapword.of', { name: sw.name }));

/** MW.200: the words a point prompt takes besides snap words and FROM → '.x' | '.y' | '.xy' | 'tt' | 'tk' | null. */
export function pointWord(text) {
  const w = String(text || '').trim().toLowerCase();
  if (w === '.x' || w === '.y' || w === '.xy') return w;
  if (/^'?_?(m2p|mtp)$/.test(w)) return 'm2p';   // s-3289: midway between two points
  if (w === 'tt' || w === '_tt') return 'tt';
  return /^_?(tk|track|tracking)$/.test(w) ? 'tk' : null;
}

/** A point of an object that was named, not clicked. */
function placeOf(e) {
  if (e.type === 'arc') return { x: e.cx + e.r * Math.cos(e.a0), y: e.cy + e.r * Math.sin(e.a0) };
  const [x, y] = [[e.x1, e.y1], [e.cx + (e.r || 0), e.cy], [e.pts?.[0]?.x, e.pts?.[0]?.y], [e.x, e.y]].find(([v]) => Number.isFinite(v)) || [0, 0];
  return { x, y };
}

export class Cancel extends Error { constructor() { super('Cancel'); } }
const VIEW_CMDS = new Set(['ZOOM', 'PAN']);   // s-3283: these run inside a waiting command
const TRANSPARENT = new Set(['ZOOM', 'PAN', 'OSNAP', '-OSNAP', 'ORTHO', 'SNAP', 'REDRAW', 'SETVAR', 'HELP', 'REGEN', 'OSOPTIONS', 'DYNPIFORMAT', 'DYNPICOORDS']);   // s-3287: what 'NAME may run (and any setting's name)

const fmt = (n) => (Math.abs(n) < 1e-10 ? '0' : Number(n.toFixed(4)).toString());

export class Engine {
  constructor(doc, host) {
    this.doc = doc;
    this.host = host;
    this.waiting = null;       // { kind, prompt, opts, resolve, reject }
    this.running = null;       // command name
    this.stepName = null;      // what Undo will call the steps it makes (a pointer tool: null, they keep their own names)
    this.done = Promise.resolve();
    this.last = null;          // last command, for Enter-to-repeat
    this.lastPoint = null;     // for @ input
    this.base = null;          // rubber-band base (ortho and direct distance use it)
    this.previewFn = null;
    this.rawMode = false; this.rawQueue = []; this.rawCancel = false; this.rawLastMove = null; this.rawPress = false; this.dragState = null; this.moveHook = null;   // MW.411: a LISP routine in a grread loop; VX.4: press / release events, a drag in progress, the pointer tool's move hook
    this.clipboard = host.clipboard || new Clipboard(null);
    this.c = this.api();
  }

  get busy() { return !!this.running; }
  get expects() { return this.waiting?.kind || null; }

  /** Start a command by name or alias. */
  async run(name, direct = null) {
    const cmd = direct || lookup(name) || this.variableCommand?.(name);   // direct: runTool's own command, never in the registry (VX.4); s-3285: a setting's name
    if (!cmd) { this.host.print(t('cmd.unknown', { name: String(name).toUpperCase() })); return; }
    const fromScript = !!this.scriptedText || this.scripted > 0;   // MW.1255: a script or macro started it (read before any wait)
    // s-3283: a zoom button or menu while another command waits only changes the view (typed input never comes here while one runs)
    if (VIEW_CMDS.has(cmd.name) && this.running && !VIEW_CMDS.has(this.running) && this.canTransparent) return this.transparent(cmd.name);
    if (this.running) { const view = this.escapeView() ? this.viewDone : null; if (view) await view; this.escape(); await this.done; }
    this.fromScript = fromScript;
    if (!cmd.noRepeat) this.last = /^[_.']*-/.test(name) ? String(name).toUpperCase().replace(/^[_.']+/, '') : cmd.name;   // -INSERT again, not INSERT
    this.running = cmd.name;
    this.rawReset();   // MW.411
    this.invoked = String(name).toUpperCase().replace(/^[_.']+(?=-)/, '');   // as typed (_.-HATCH is -HATCH): -HATCH is the command line only, HATCH opens its panel
    this.host.onCommand?.(cmd.name);
    if (!cmd.quiet) this.host.print(t('cmd.echo', { name: cmd.name }));   // MW.179: an internal step (the right-button drag) is not echoed
    const release = cmd.tool ? null : this.doc.hold?.();   // its first step stays where `mark` says, however many it makes
    const mark = this.doc.mark();
    this.cmdMark = mark;
    this.stepName = cmd.tool || cmd.noSquash ? null : cmd.name;   // the steps from here on get this name when they are folded into one below; a live session sends each at once (live.js)
    this.reactHook?.begin();   // MW.789: LISP reactors (lisp/react-watch.js); unset unless a routine added one
    let finish, outcome = 'ended', failure = null;
    const LOG = globalThis.ccAboutLog, logged = cmd.quiet && !cmd.tool ? null : LOG?.step?.(cmd.name, '', { since: 'input' });   // MW.1481: Help > Activity log
    this.done = new Promise((r) => { finish = r; });
    try {
      await cmd.fn(this.c, this);
    } catch (err) {
      outcome = err instanceof Cancel ? 'cancelled' : 'failed';
      failure = err;
      if (err instanceof Cancel) { if (!cmd.tool) this.host.print('*Cancel*'); }
      else { this.host.print('Error: ' + err.message); console.error(err); }
    } finally {
      if (!cmd.tool && !cmd.noSquash) this.doc.squash(mark, cmd.name);   // a pointer tool (VX.4) makes many undo steps of its own: they stay separate
      if (this.reactHook) {   // MW.789: the callbacks run now, after the command and before the next one can start
        this.waiting = null; this.chain = null; this.base = null; this.previewFn = null; this.host.preview([]);
        await this.reactHook.after(cmd, outcome, mark);
      }
      release?.();
      this.running = this.stepName = null;
      this.waiting = null;
      this.rawReset();           // MW.411
      this.chain = null;         // the points a running LINE/PLINE has so far (EG.54)
      this.base = null;
      this.previewFn = null;
      if (!cmd.keepSelection) this.host.setSelection(new Set());   // as in AutoCAD: a finished command clears the selection
      this.host.preview([]);
      this.host.prompt('');
      this.host.onCommand?.(null);
      if (logged) { if (outcome === 'cancelled') LOG.step(LOG.word('shell.actlog.step.cancelled', { name: cmd.name })).end(); else if (outcome === 'failed') logged.fail(failure); else logged.end(); }
      finish();
    }
  }

  /** VX.4 (pointer-grab.js): run an add-on's pointer tool as the running command; `fn(c)` waits in c.grab(). It is in no registry and leaves no undo step of its own. */
  runTool(name, fn) { return this.run(name, { name, fn, aliases: [], hidden: true, quiet: true, noRepeat: true, keepSelection: true, tool: true }); }

  // ---- input ----
  /** `src.script`: input a script, LISP or a toolbar macro sends: the built-in English option letters only (OPT.1). */
  text(raw, src = {}) {
    const s = String(raw ?? '');
    const typed = s.trim();
    // OPT.1: at a point prompt an object snap word, and at "Select objects" ALL / L / LAST, are never a person's own option letters
    const mo = (x, options) => matchOption(x, options, { command: this.running, own: !src.script, reserved: (u) => (this.waiting?.kind === 'point' && (!!snapWord(u) || !!pointWord(u))) || (this.waiting?.kind === 'select' && /^(ALL|L|LAST)$/.test(u)) });
    if (!this.waiting) {
      // FX.874: Enter while a command runs and asks nothing (a routine between two prompts) is not "repeat the last command"
      if (!typed) { if (this.last && !this.running) return this.run(this.last); return; }
      // ORS.25: not a command as typed (Greek, Cyrillic, Arabic … layout active): the same keys read as Latin (keylayout.js)
      this.scriptedText = !!src.script;   // MW.1255
      const done = this.run(lookup(typed) ? typed : retype(typed, (x) => !!lookup(x), this.host.keyHint?.(s)) || typed);
      this.scriptedText = false;
      return done;
    }
    const w = this.waiting;
    // s-3287: 'ZOOM, 'Z, 'PAN, 'OSMODE … run inside the waiting command, which then goes on (not at a text prompt: there it is text)
    if (typed.length > 1 && typed[0] === "'" && w.kind !== 'string' && w.kind !== 'grab' && w.kind !== 'raw') return this.quoted(typed.slice(1));
    if (w.kind === 'grab') { w.opts.onText?.(typed); return; }   // VX.4: a pointer tool takes typed text itself (Enter comes as '')
    if (w.kind === 'raw') return this.resolve(typed ? { type: 'key', code: typed.codePointAt(0) } : { type: 'enter' });   // MW.411: a LISP routine following the pointer (grread)
    // FX (Imtaar m-1910/s-2586): Enter on a text prompt that shows <default> takes that default (MAKEVIEWPORT layout and scale)
    if (w.kind === 'string') return this.resolve(s === '' && typeof w.opts.default === 'string' && w.opts.default !== '' ? w.opts.default : s);
    if (w.kind === 'select' && !typed) return this.resolve(w.set);
    // FROM (customer report 2026-11-20), TT, TRACKING and the point filters (MW.200): words every point prompt takes
    if (w.kind === 'point' && this.pointModifier(w, typed)) return;
    // Enter where a point or an object is required (and there is no default) ends the command
    if (!typed && (w.kind === 'point' || w.kind === 'entity' || w.kind === 'drag') && !w.opts.none && w.opts.default === undefined) { this.escape(); return; }
    if (!typed) return this.resolve(w.opts.none === false ? undefined : (w.opts.default !== undefined ? w.opts.default : null));
    const opt = mo(typed, w.opts.options);
    if (opt) return this.resolve({ option: opt.key });
    {   // ORS.25: an option letter typed with a non-Latin layout active (never at a prompt for text: that returned above)
      const again = retype(typed, (x) => !!mo(x, w.opts.options) || (w.kind === 'select' && /^(ALL|L|LAST)$/i.test(x)), this.host.keyHint?.(s));
      if (again) return this.text(again, src);
    }
    if (w.opts.accept) { const v = w.opts.accept(typed); if (v !== null && v !== undefined) return this.resolve({ option: '_typed', value: v }); }   // a command's own token (ZOOM 2x)
    switch (w.kind) {
      case 'point': {
        const sw = this.host.snapOnce ? snapWord(typed) : null;   // FX.34: a typed object snap (mid, end, cen …) for the next pick
        if (sw) { this.host.snapOnce(sw.kind); this.host.print(snapWordSaid(sw)); return; }
        const p = this.parsePoint(typed);
        if (p && this.outsideLimits(p)) return this.refuseOutside();
        if (p) { if (p.z && !Z_COMMANDS.has(this.running)) this.host.print(t('cmd.point3.flat')); return this.resolve(p); }
        const why = this.pointRefusal(typed);   // arithmetic in a coordinate that went wrong (0.6 DF.3): say where
        if (why) return this.refuse(why);
        break;
      }
      case 'drag': {   // VX.4: a typed point answers like a click (down = up)
        const p = this.parsePoint(typed);
        if (p) return this.resolve({ down: p, up: p, dragged: false });
        break;
      }
      case 'distance': {
        // feet and inches too, in an architectural or engineering drawing; arithmetic over lengths (0.6 DF.3: 4+7/16)
        const r = readLength(typed, this.doc.meta.lunits, this.doc.meta.units);
        if (r.ok && r.value >= 0) return this.resolve(r.value);
        if (this.clickTyped(typed)) return;
        if (!r.ok && isArithmetic(typed)) return this.refuse(r);
        break;
      }
      case 'number': {
        if (w.opts.length) {   // a signed length
          const r = readLength(typed, this.doc.meta.lunits, this.doc.meta.units);
          if (r.ok) return this.resolve(r.value);
          if (w.opts.fromClick && this.clickTyped(typed)) return;   // ARC's radius and chord length
          if (isArithmetic(typed)) return this.refuse(r);
          break;
        }
        const r = readNumber(typed);
        if (r.ok) return this.resolve(r.value);
        if (isArithmetic(typed)) return this.refuse(r);
        break;
      }
      case 'angle': {
        const r = readAngle(typed);   // degrees, with arithmetic (360/7); a bearing N45°23'30"E or 45°23'30" (SU.932)
        if (r.ok) return this.resolve(rad(r.value) + (w.opts.ucs ? activeUcs(this.doc)?.ang || 0 : 0));   // an absolute angle: from the UCS X axis (DR.8)
        if (this.clickTyped(typed)) return;
        if (isArithmetic(typed)) return this.refuse(r);
        break;
      }
      case 'entity': {   // s-3253: a typed point picks what a click there would (never a bare number: that is no point here)
        const p = /[,<]/.test(typed) ? this.parsePoint(typed) : null;
        if (p) return void this.click(p, p);
        // L, LAST: the newest object, as at "Select objects"; a prompt whose own options start with L keeps them.
        // Not where TRIM and EXTEND take one piece after another (path): L there is more likely the cutting edge, or LINE.
        if (/^_?l(ast)?$/i.test(typed) && !w.opts.path && (typed[0] === '_' || !(w.opts.options || []).some((o) => !o.hidden && /^l/i.test(o.label || o.key)))) {
          const e = this.newest();
          if (e) return this.resolve({ id: e.id, point: placeOf(e), named: true });
        }
        break;
      }
      case 'select': {
        const u = typed.toUpperCase().replace(/^_(?=(ALL|L|LAST)$)/, '');   // _ALL, _L: as scripts and LISP routines write them
        // s-3253: "#1,0", "@2<30", "1.5,0" pick there; a script's "1,0" too. "12,15" typed by a person stays two handles (MW.1216)
        if (/[,<]/.test(typed) && (src.script || /[#@<.]/.test(typed))) {
          const p = this.parsePoint(typed);
          if (p) { if (!this.click(p, p)) this.host.print(t('cmd.nothing_found_there')); return; }
        }
        if (w.opts.remove && /^(ALL|L|LAST)$/.test(u)) {   // Remove mode takes them out
          const gone = (u === 'ALL' ? [...w.set] : [this.newest()?.id]).filter((id) => w.set.delete(id)).length, solids = u === 'ALL' && w.opts.solids ? [...w.opts.solids] : [];
          if (solids.length) { w.opts.solids.take(solids, true); w.opts.solids.left = 0; }   // MASSPROP and LIST
          this.host.setSelection(w.set); this.host.print(t('sel.removed', { n: gone + solids.length })); return;
        }
        if (u === 'ALL') { for (const e of this.doc.all()) if (this.doc.editable(e)) w.set.add(e.id); this.host.setSelection(w.set); this.host.print(w.set.size + (w.opts.solids?.all() || 0) + ' found'); return; }   // solids: MASSPROP and LIST (solid-props.js)
        if (u === 'L' || u === 'LAST') {
          const e = this.newest();
          if (e && !this.doc.editable(e)) this.host.print(t(this.doc.lockedOnly(e) ? 'cmd.corner.err.locked' : 'cmd.nothing_found_there'));
          else if (e) { w.set.add(e.id); this.host.setSelection(w.set); this.host.print('1 found'); }
          return;
        }
        // MW.1216: a handle typed as it is ("2F4", "2F4,2F5"): it has a digit and is no option of this prompt, not even the start of one.
        // Typed by a person only: what a script or a LISP routine sends is read as before (H, then the code, works there).
        // s-3253: "12,15" that names no object is the point 12,15, as in other CAD programs.
        if (!src.script && looksLikeCodes(typed) && !(w.opts.options || []).some((o) => String(o.key).toUpperCase().startsWith(u))) {
          const p = /^\s*\d+\s*,\s*\d+\s*$/.test(typed) ? this.parsePoint(typed) : null;
          if (p && !findByHandle(this.doc, typed).ids.length && !findByHandle(this.doc, typed).elsewhere.length && this.click(p, p)) return;
          this.selectByHandle(typed, w.set, !!w.opts.remove, !!w.opts.single); return;
        }
        break;
      }
      default: break;
    }
    // OPT.1: nothing took it. Letters that can mean only one of the options shown answer that option ("P" where only POlar starts
    // with P); several candidates are named. Tried last, so nothing that worked before changes; never for script input.
    if (!src.script && w.opts.options?.length) {
      let g = guessOption(typed, w.opts.options);
      if (!g) { const again = retype(typed, (x) => !!guessOption(x, w.opts.options), this.host.keyHint?.(s)); if (again) g = guessOption(again, w.opts.options); }
      if (g?.option) return this.resolve({ option: g.option.key });
      if (g?.ambiguous) {
        this.host.print(t('optkeys.ambiguous', { typed, list: g.ambiguous.map((o) => this.optionText(o)).join(', ') }));
        this.host.prompt(this.promptText());
        return;
      }
    }
    this.host.print(t(INVALID[w.kind] || 'cmd.invalid_input'));
    if (!src.script && !this.optHintShown && /^\p{L}+$/u.test(typed) && (w.opts.options || []).some((o) => !o.hidden)) { this.optHintShown = true; this.host.print(t('optkeys.hint')); }   // once a session
    this.host.prompt(this.promptText());
  }

  /**
   * MW.200: the point prompt modifiers. They stack as FROM (outermost), then TT or TRACKING, then a filter (innermost), and a point
   * clicked or typed goes to the innermost one waiting (givePoint). The command gets one ordinary point at the end.
   *   .X .Y .XY   the next point gives those coordinates (of the UCS); after .X or .Y a second point gives the other one
   *   TT          a temporary tracking point: tracking lines run from it until the point asked for is given
   *   TK          TRACKING: points joined by horizontal and vertical steps; Enter gives the last one
   * → true when the typed text was for a modifier.
   */
  pointModifier(w, typed) {
    let word = pointWord(typed);
    if (word && (w.opts.options || []).some((o) => String(o.key).toUpperCase() === typed.toUpperCase())) word = null;   // a command's own letters win
    if (word && word[0] === '.') { w.filter = { k: word.slice(1) }; this.modifierPrompt(); return true; }
    if (word === 'tt' && !w.tt && !w.tk && !w.filter) { w.tt = true; this.modifierPrompt(); return true; }
    if (word === 'tk' && !w.tt && !w.tk && !w.filter) { w.tk = { pts: [], base: w.opts.base, engineBase: this.base, last: this.lastPoint }; this.modifierPrompt(); return true; }
    if (word === 'm2p' && !w.mid) { w.mid = []; this.modifierPrompt(); return true; }
    if (/^_?(from|fro)$/i.test(typed) && !w.from && !w.tt && !w.tk && !w.filter && !w.mid) { this.startFrom(w); return true; }
    if (w.filter || w.tt || w.tk || w.mid) { this.stageText(w, typed); return true; }
    if (w.from) { this.fromText(w, typed); return true; }
    return false;
  }

  modifierPrompt() { this.host.snapOnce?.(null); this.host.prompt(this.promptText()); }

  /** Text typed while TT, TRACKING or a filter is waiting for a point. Enter ends TRACKING, and drops TT or a filter. */
  stageText(w, typed) {
    if (!typed) {
      if (w.mid) delete w.mid; else if (w.filter) delete w.filter; else if (w.tt) delete w.tt; else return this.endTracking(w);
      return this.modifierPrompt();
    }
    const sw = this.host.snapOnce ? snapWord(typed) : null;
    if (sw) { this.host.snapOnce(sw.kind); this.host.print(snapWordSaid(sw)); return; }
    const step = w.tk && !w.filter && w.tk.pts.length;
    if (step && !/[,<@#]/.test(typed)) {   // TRACKING: a distance, the pointer showing which of the four ways
      const r = readLength(typed, this.doc.meta.lunits, this.doc.meta.units);
      if (r.ok) {
        const p = this.trackingStep(w, r.value);
        if (p) return this.trackingPoint(w, p);
        this.host.print(t('cmd.tk.no_direction'));
        return this.host.prompt(this.promptText());
      }
    }
    const p = this.parsePoint(typed);
    if (p) return step ? this.trackingPoint(w, p) : this.givePoint(w, p);   // typed coordinates are taken as typed
    const why = this.pointRefusal(typed);
    if (why) return this.refuse(why);
    this.host.print(t(INVALID.point || 'cmd.invalid_input'));
    this.host.prompt(this.promptText());
  }

  /** A point for a prompt with a modifier waiting (clicked, snapped or typed). */
  givePoint(w, p) {
    if (w.mid) {   // M2P: two points, then the one midway goes on (to a filter, FROM … or the command)
      w.mid.push({ x: p.x, y: p.y });
      if (w.mid.length < 2) return this.modifierPrompt();
      const [a, b] = w.mid;
      delete w.mid;
      p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (w.from && !w.filter && !w.tt && !w.tk) return this.fromPoint(w, p);
    }
    if (w.filter) return this.filterPoint(w, p);
    if (w.tt) { delete w.tt; this.host.trackTemp?.({ x: p.x, y: p.y }); return this.modifierPrompt(); }
    if (w.tk) return this.trackingPoint(w, this.trackingLock(p));
    if (w.from) return this.fromPoint(w, p);
    if (this.outsideLimits(p)) return this.refuseOutside();
    this.resolve(xyz(p.x, p.y, p.z));
  }

  filterPoint(w, p) {
    const f = w.filter, u = activeUcs(this.doc);
    if (f.k === 'xy') { delete w.filter; return this.givePoint(w, p); }   // in a flat drawing .XY is the whole point
    const q = toUcs(u, p);
    if (f.have === undefined) { f.have = q[f.k]; return this.modifierPrompt(); }
    delete w.filter;
    this.givePoint(w, ucsToWorld(u, f.k === 'x' ? { x: f.have, y: q.y } : { x: q.x, y: f.have }));
  }

  /** TRACKING: p moved onto the horizontal or the vertical (of the UCS) through the last tracking point, whichever it is nearer. */
  trackingLock(p) {
    const w = this.waiting, last = w?.tk && !w.filter ? w.tk.pts[w.tk.pts.length - 1] : null;
    if (!last) return p;
    const u = activeUcs(this.doc), d = vecToUcs(u, { x: p.x - last.x, y: p.y - last.y });
    const v = vecToWorld(u, Math.abs(d.x) >= Math.abs(d.y) ? { x: d.x, y: 0 } : { x: 0, y: d.y });
    return { x: last.x + v.x, y: last.y + v.y };
  }

  /** TRACKING: a typed distance from the last tracking point, along the axis the pointer shows; null while it shows none. */
  trackingStep(w, length) {
    const last = w.tk.pts[w.tk.pts.length - 1], cur = this.host.cursor, u = activeUcs(this.doc);
    if (!cur) return null;
    const d = vecToUcs(u, { x: cur.x - last.x, y: cur.y - last.y });
    if (!(Math.hypot(d.x, d.y) > 1e-12)) return null;
    const v = vecToWorld(u, Math.abs(d.x) >= Math.abs(d.y) ? { x: Math.sign(d.x) * length, y: 0 } : { x: 0, y: Math.sign(d.y) * length });
    return { x: last.x + v.x, y: last.y + v.y };
  }

  trackingPoint(w, p) {
    const q = { x: p.x, y: p.y };
    w.tk.pts.push(q);
    w.opts.base = q; this.base = q; this.lastPoint = q;   // rubber band, ortho and @ count from it
    this.modifierPrompt();
  }

  endTracking(w) {
    const tk = w.tk, last = tk.pts[tk.pts.length - 1];
    delete w.tk;
    w.opts.base = tk.base; this.base = tk.engineBase; this.lastPoint = tk.last;
    if (!last) return this.modifierPrompt();
    this.givePoint(w, last);
  }

  /**
   * FX (customer report 2026-11-20): FROM (FRO) at any point prompt. The next point picked or typed is a base point (object snaps,
   * snap words, tracking all work); then the offset: @dx,dy or @d<a (the @ may be left out: an offset always counts from the base), or
   * a distance typed with the pointer showing the direction (direct distance, along a tracking line too). A click at the offset prompt
   * takes the clicked point, as in AutoCAD. The command gets one ordinary point; Enter at either step drops FROM and asks again.
   */
  startFrom(w) {
    w.from = { stage: 'base', keepBase: w.opts.base, keepEngineBase: this.base };
    this.host.snapOnce?.(null);
    this.host.prompt(this.promptText());
  }

  endFrom(w) {
    if (!w.from) return;
    w.opts.base = w.from.keepBase; this.base = w.from.keepEngineBase;
    delete w.from;
  }

  fromPoint(w, p) {
    if (w.from.stage === 'base') {
      const b = { x: p.x, y: p.y };
      w.from.stage = 'offset'; w.from.base = b;
      w.opts.base = b; this.base = b; this.lastPoint = b;   // rubber band, ortho, polar, direct distance and @ all count from it
      this.host.snapOnce?.(null);
      this.host.prompt(this.promptText());
      return;
    }
    this.endFrom(w);
    if (this.outsideLimits(p)) { this.refuseOutside(); return; }
    this.resolve(xyz(p.x, p.y, p.z));
  }

  fromText(w, typed) {
    if (!typed) { this.endFrom(w); this.host.prompt(this.promptText()); return; }
    const sw = this.host.snapOnce ? snapWord(typed) : null;
    if (sw) { this.host.snapOnce(sw.kind); this.host.print(snapWordSaid(sw)); return; }
    let s = typed;
    if (w.from.stage === 'offset' && !/^\s*[@#]/.test(s) && /[,<]/.test(s)) s = '@' + s.trim();
    const p = this.parsePoint(s);
    if (p) return w.mid ? this.givePoint(w, p) : this.fromPoint(w, p);
    const why = this.pointRefusal(s);
    if (why) return this.refuse(why);
    this.host.print(t(INVALID.point || 'cmd.invalid_input'));
    this.host.prompt(this.promptText());
  }

  /** A point typed at a prompt for a distance or an angle answers as a click there does: measured from the base point, or the first of two. → true when it was one */
  clickTyped(typed) {
    const { kind, first, opts: { base, fromClick, ucs, factor } } = this.waiting, last = this.lastPoint;
    let p = null;
    if (first) this.lastPoint = first;   // @ counts from the first of the two; neither of them is the last point afterwards, as with clicks
    try { p = /[,<]/.test(typed) ? this.parsePoint(typed) : null; } finally { this.lastPoint = last; }
    if (!p) return false;
    this.click(p, p);
    if (!base && !fromClick) return true;
    // say what it came to, as the prompt counts it: "2,5" may have been meant as two and a half
    const v = fromClick ? fromClick(p) : kind === 'angle' ? angleOf(base, p) : dist(base, p);
    this.host.print(t('cmd.measured_to', { value: kind === 'angle' ? fmt(deg(normAngle(v - (ucs ? activeUcs(this.doc)?.ang || 0 : 0)))) + '°' : factor ? fmt(v) : this.fmtDistance(v) }));
    return true;
  }
  click(point, raw = point) {
    const w = this.waiting;
    if (!w) return false;
    switch (w.kind) {
      case 'raw': this.resolve({ type: 'pick', point: { x: raw.x, y: raw.y } }); return true;   // MW.411: the raw pointer, no snap
      case 'point':
        if (w.from || w.tt || w.tk || w.filter || w.mid) { this.givePoint(w, { x: point.x, y: point.y }); return true; }
        if (this.outsideLimits(point)) { this.refuseOutside(); return true; }
        this.resolve({ x: point.x, y: point.y, ...(point.tan ? { tan: point.tan } : {}), ...(point.per && w.opts.defers ? { per: point.per } : {}) });
        return true;   // a deferred tangent (DR.3) or perpendicular (MW.200) rides along
      case 'distance':
        if (w.opts.base) this.resolve(dist(w.opts.base, point));
        else { w.opts.base = w.first = point; this.base = point; this.host.prompt(t('cmd.specify_second_point')); }
        return true;
      case 'number':
        if (!w.opts.fromClick) return false;
        this.resolve(w.opts.fromClick(point));   // 0.9 FX.137: ARC's chord length and radius by pointer
        return true;
      case 'angle':
        if (w.opts.fromClick) this.resolve(w.opts.fromClick(point));   // ARC's included angle is measured from the start's ray
        else if (w.opts.base) this.resolve(angleOf(w.opts.base, point));
        else { w.opts.base = w.first = point; this.base = point; this.host.prompt(t('cmd.specify_second_point')); }
        return true;
      case 'select': {
        const id = this.host.pickAt(raw);
        if (id) {
          const gids = expandGroups(this.doc, [id]);   // ORS.8: the object's selectable groups come with it
          if (w.opts.remove || (w.set.has(id) && this.host.shift)) for (const k of gids) w.set.delete(k); else for (const k of gids) w.set.add(k);
          this.host.setSelection(w.set);
          if (w.opts.single) this.resolve(w.set);
          return true;
        }
        return false;   // nothing there: the host starts a selection window
      }
      case 'entity': {
        const id = this.host.pickAt(raw);
        const other = !id && w.opts.miss?.(raw, 8 / (this.host.view?.zoom || 1));   // MW.1528: something that is no object (a solid's round edge)
        if (other) { this.resolve(other); return true; }
        if (id) this.resolve({ id, point: raw, shift: !!this.host.shift });
        else if (w.opts.empty) this.resolve({ empty: { x: raw.x, y: raw.y }, shift: !!this.host.shift });   // TRIM: a fence from here
        else this.host.print(t('cmd.nothing_found_there'));
        return true;
      }
      default: return false;
    }
  }

  window(rect, crossing) {
    const w = this.waiting;
    if (!w || w.kind !== 'select') return;
    const ids = expandGroups(this.doc, this.host.pickWindow(rect, crossing));   // ORS.8: groups whole
    for (const id of ids) { if (this.host.shift || w.opts.remove) w.set.delete(id); else w.set.add(id); }
    if (!this.host.shift && !w.opts.remove) (w.set.windows ||= []).push(rect);   // STRETCH stretches what these windows hold
    this.host.setSelection(w.set);
    this.host.print(w.opts.remove ? t('sel.removed', { n: ids.length }) : ids.length + ' found');
  }

  /** A window dragged where the prompt takes a path (TRIM / EXTEND with the Window drag, 0.6 DF.13) → { window, shift }. */
  trimWindow(rect) {
    const w = this.waiting;
    if (!w || w.kind !== 'entity' || !w.opts.path || !rect || !(rect.maxX > rect.minX || rect.maxY > rect.minY)) return false;
    this.resolve({ window: { minX: rect.minX, minY: rect.minY, maxX: rect.maxX, maxY: rect.maxY }, shift: !!this.host.shift });
    return true;
  }

  /** A freehand path dragged where the prompt takes one (TRIM / EXTEND: c.entity(…, { path: true })) → { path, shift }. */
  path(pts) {
    const w = this.waiting;
    if (!w || w.kind !== 'entity' || !w.opts.path || !pts || pts.length < 2) return false;
    this.resolve({ path: pts.map((p) => ({ x: p.x, y: p.y })), shift: !!this.host.shift });
    return true;
  }

  /** A lasso while selecting (lasso.js): 'window' / 'crossing' (closed by its last point) or 'fence' (left open). */
  lasso(pts, mode) {
    const w = this.waiting;
    if (!w || w.kind !== 'select') return;
    const ids = this.host.pickLasso ? this.host.pickLasso(pts, mode) : lassoHits(this.doc.all().filter((e) => this.doc.editable(e)), pts, mode, this.doc.blocks);
    for (const id of ids) { if (this.host.shift || w.opts.remove) w.set.delete(id); else w.set.add(id); }
    if (mode !== 'fence' && !this.host.shift && !w.opts.remove) (w.set.windows ||= []).push({ poly: pts.map((p) => ({ x: p.x, y: p.y })) });   // STRETCH
    this.host.setSelection(w.set);
    this.host.print(w.opts.remove ? t('sel.removed', { n: ids.length }) : ids.length + ' found');
  }

  get canTransparent() { const w = this.waiting; return this.inView || (!!w && w.kind !== 'grab' && w.kind !== 'raw'); }

  /**
   * s-3283: run a view command (ZOOM, PAN) while another command waits for input. The waiting prompt, its preview, base and last
   * point are put aside, the view command runs with its own prompts, then they come back. → false when nothing could take it.
   */
  async transparent(name) {
    const cmd = lookup(name) || this.variableCommand?.(name);
    this.escapeView();   // a view command already open (a second zoom button) ends first
    const w = this.waiting;
    if (!cmd || !w || w.kind === 'grab' || w.kind === 'raw') return false;
    const kept = { base: this.base, previewFn: this.previewFn, lastPoint: this.lastPoint, chain: this.chain };
    this.inView = true;
    let ended;
    this.viewDone = new Promise((r) => { ended = r; });
    this.waiting = null; this.previewFn = null; this.host.preview([]);
    try {
      await cmd.fn(this.c, this);   // its first prompt is up before this returns to the caller, so a button's options reach it
    } catch (err) {
      if (!(err instanceof Cancel)) { this.host.print('Error: ' + err.message); console.error(err); }
    } finally {
      this.inView = false;
      Object.assign(this, kept);
      this.waiting = w;
      this.host.preview([]);
      this.host.prompt(this.promptText());
      ended();
    }
    return true;
  }

  /** s-3287: a command typed with an apostrophe while another waits. Its prompts show >>, then the first command goes on. */
  async quoted(typed) {
    const name = String(typed).trim();
    const cmd = lookup(name) || this.variableCommand?.(name);
    if (!cmd || !(cmd.variable || TRANSPARENT.has(cmd.name)) || this.inView || !this.running) {
      this.host.print(t(cmd ? 'cmd.transparent.no' : 'cmd.unknown', { name: name.toUpperCase() }));
      this.host.prompt(this.promptText());
      return;
    }
    const under = this.running;
    this.isQuoted = true;
    try { await this.transparent(cmd.name); } finally { this.isQuoted = false; }
    if (this.running === under && this.waiting) { this.host.prompt(this.promptText()); this.host.print(t('cmd.transparent.resume', { name: under })); }
  }

  /** Esc inside a transparent view command ends only that; the command under it goes on. → whether there was one. */
  escapeView() {
    if (!this.inView || !this.waiting) return false;
    const w = this.waiting; this.waiting = null; w.reject(new Cancel());
    this.inView = false;
    return true;
  }

  escape() {
    this.host.snapOnce?.(null);
    this.host.trackTemp?.(null);
    if (this.waiting) { const w = this.waiting; this.waiting = null; w.reject(new Cancel()); return true; }
    if (this.rawMode && !this.rawCancel) { this.rawCancel = true; return true; }   // MW.411: Esc between two grread calls cancels the next one (a second Esc stops the routine as before)
    return !!this.host.cancelEdit?.();   // an in-place editor open (MTEXT): close it without saving
  }

  /** MW.411: events for a 'raw' wait (a LISP routine's grread): a key, Enter, a right-click. → true when a raw wait took it. */
  rawEvent(ev) {
    if (this.waiting?.kind !== 'raw') {
      if (!this.rawMode) return false;
      if (this.rawQueue.length < 256) this.rawQueue.push(ev);   // between two grread calls (the routine is drawing): the next grread gets it
      return true;
    }
    this.resolve(ev);
    return true;
  }
  /** MW.411: the routine's grread loop is over (end, error, Esc): events kept for it are dropped. */
  rawReset() { this.rawMode = false; this.rawQueue = []; this.rawCancel = false; this.rawLastMove = null; this.rawPress = false; this.dragState = null; }
  /** MW.411: the pointer moved (world units). A tracking raw wait gets at most one move per animation frame, the latest position. */
  rawMove(point) {
    this.moveHook?.(point);   // VX.4: a pointer tool (pointer-grab.js) hears each move the drawing's pointer code has resolved
    this.rawLastMove = { x: point.x, y: point.y };
    if (this.waiting?.kind === 'raw' && this.waiting.opts.track) this.rawFlush();
  }
  rawFlush() {
    if (this.rawTimer) return;
    const go = () => {
      this.rawTimer = 0;
      const w = this.waiting;
      if (w?.kind !== 'raw' || !w.opts.track || !this.rawLastMove) return;
      const p = this.rawLastMove;
      this.rawLastMove = null;   // each wait needs a new move: an old position is never given twice
      this.resolve({ type: 'move', point: p });
    };
    if (typeof requestAnimationFrame === 'function') this.rawTimer = requestAnimationFrame(go); else go();
  }

  resolve(v) {
    const w = this.waiting;
    if (!w) return;
    this.waiting = null;
    if (w.kind === 'point') { this.host.snapOnce?.(null); this.host.trackTemp?.(null); }
    if (v && typeof v.x === 'number' && w.kind === 'point') this.lastPoint = xyz(v.x, v.y, v.z);
    w.resolve(v);
  }

  /** D8.2: with the limits ON, a point for a command that makes objects must lie inside them. */
  outsideLimits(p) { return !!this.running && CHECKED.has(this.running) && !insideLimits(this.doc.meta, p); }
  refuseOutside() {
    this.host.print(t('cmd.limits.outside'));
    this.host.prompt(this.promptText());
  }

  /** Rubber-band entities for the cursor (the host calls it on every move). */
  preview(cursor) {
    let out;
    try { out = this.previewFn ? this.previewFn(cursor, this.dragState) || [] : []; } catch { out = []; }
    const tk = this.waiting?.tk;   // MW.200: the steps TRACKING has taken so far
    return tk?.pts.length && cursor ? [...out, { type: 'poly', closed: false, pts: [...tk.pts, cursor].map((p) => ({ x: p.x, y: p.y, b: 0 })) }] : out;
  }

  /** A refusal from units.js readLength / readNumber, printed with where it went wrong; the prompt is asked again. */
  refuse(r) {
    this.host.print(calcMessage(r));
    this.host.prompt(this.promptText());
  }

  /** Why a typed point with arithmetic was refused (the first part that is wrong), or null when it has none. */
  pointRefusal(t) {
    if (!/[-+*/×÷()]/.test(String(t).replace(/^\s*[@#]?\*?/, '').replace(/^\s*[-+]/, ''))) return null;
    const parts = String(t).trim().replace(/^([@#]?)\*/, '$1').replace(/^[@#]/, '').split(/[,<]/);
    for (const [i, part] of parts.entries()) {
      if (!isArithmetic(part)) continue;
      const r = i === 1 && /</.test(t) ? readAngle(part) : readLength(part, this.doc.meta.lunits, this.doc.meta.units);
      if (!r.ok) return r;
    }
    return null;
  }

  /** Typed point → {x, y} | null. Lengths in the drawing's format (units.js parseLength: 12'6", 6-1/2, 4+7/16); angles in degrees. */
  parsePoint(t) {
    let s = t.trim().replace(/\s*([,<@#])\s*/g, '$1');
    if (s === '@') return this.lastPoint ? xyz(this.lastPoint.x, this.lastPoint.y, this.lastPoint.z) : null;   // s-3289: @ alone is the last point
    // in the UCS (DR.8: x,y from its origin along its axes, d<a from its X axis); a * after @ / # or first = world coordinates
    let world = false;
    s = s.replace(/^([@#]?)\s*\*/, (_m, at) => { world = true; return at; });
    const u = world ? null : activeUcs(this.doc);
    const L = (x) => parseLength(x, this.doc.meta.lunits, this.doc.meta.units);
    const ang = (x) => { const r = readAngle(x); return r.ok ? r.value : null; };   // degrees, arithmetic allowed (0.6 DF.3)
    let m;
    // s-3341: x,y,z and d<a,z (cylindrical): the Z of a 3D point. @ = from the last point, its Z too (s-3341)
    if ((m = s.match(/^([@#])?([^,<@#]+),([^,<@#]+),([^,<@#]+)$/))) {
      const x = L(m[2]), y = L(m[3]), z = L(m[4]);
      if (x === null || y === null || z === null) return null;
      if (m[1] === '@') { const b = this.lastPoint || { x: 0, y: 0 }, d = vecToWorld(u, { x, y }); return xyz(b.x + d.x, b.y + d.y, (b.z || 0) + z); }
      const q = ucsToWorld(u, { x, y });
      return xyz(q.x, q.y, z);
    }
    if ((m = s.match(/^(@)?([^,<@#]+)<([^,<@#]+),([^,<@#]+)$/))) {
      const d = L(m[2]), a = ang(m[3]), z = L(m[4]);
      if (d === null || a === null || z === null) return null;
      const from = m[1] ? (this.lastPoint || { x: 0, y: 0 }) : ucsToWorld(u, { x: 0, y: 0 }), q = polar(from, rad(a) + (u ? u.ang : 0), d);
      return xyz(q.x, q.y, (m[1] ? from.z || 0 : 0) + z);
    }
    if ((m = s.match(/^([@#])?([^,<@#]+),([^,<@#]+)$/))) {
      const x = L(m[2]), y = L(m[3]);
      if (x === null || y === null) return null;
      if (m[1] === '@') { const b = this.lastPoint || { x: 0, y: 0 }, d = vecToWorld(u, { x, y }); return xyz(b.x + d.x, b.y + d.y, b.z); }
      return ucsToWorld(u, { x, y });
    }
    if ((m = s.match(/^(@)?([^,<@#]+)<([^,<@#]+)$/))) {
      const d = L(m[2]), a = ang(m[3]);
      if (d === null || a === null) return null;
      const from = m[1] ? (this.lastPoint || { x: 0, y: 0 }) : ucsToWorld(u, { x: 0, y: 0 });
      const q = polar(from, rad(a) + (u ? u.ang : 0), d);
      return m[1] ? xyz(q.x, q.y, from.z) : q;
    }
    const d = L(s);
    if (d !== null) {
      const base = this.waiting?.opts.base || this.base;
      const cur = this.host.cursor;
      // 0.12 (#1976): the pointer on an object snap tracking line: the distance runs along it from its acquired point (cadui-textedit.js)
      const tr = this.host.track;
      if (tr && d > 0 && this.waiting?.kind === 'point' && Number.isFinite(tr.ang)) return polar(tr.from, tr.ang, d);
      // 0.10.1 (#1971): a prompt for a radius (opts.radial: POLYGON, WALLPOLY) takes the number even while the pointer has not left the
      // centre (clicked, then typed): there is no direction to read, so the radius runs along the UCS X axis
      if (base && d > 0 && this.waiting?.opts.radial && (!cur || dist(base, cur) < 1e-12)) return polar(base, u ? u.ang : 0, d);
      if (!base || !cur || dist(base, cur) < 1e-12) return null;
      return polar(base, angleOf(base, cur), d);
    }
    return null;
  }

  /**
   * 0.9.1 (Imtaar): a typed x,y or d<a with no @ and no # at a NEXT-point prompt (one with a rubber-band base) counts from the last
   * point, as AutoCAD's dynamic input does; the first point of a command stays absolute, # is always absolute, @ always relative.
   * Returns the text to send instead ("@4,3"; "#*x,y" in world coordinates when the base is not the last point given), or null to
   * send the text as typed. Only typing at the command line asks this (cadcraft.js submit, setting "Typed coordinates"): scripts,
   * LISP (command …), macros and assistants call text() directly and keep absolute coordinates, as in AutoCAD.
   */
  typedRelative(typed) {
    const w = this.waiting;
    const measures = w && (w.kind === 'distance' || w.kind === 'angle' || (w.kind === 'number' && w.opts.fromClick));   // from its own base point (clickTyped)
    if (!w || (w.kind !== 'point' && !measures)) return null;
    const base = w.opts.base || (measures ? null : this.base);
    if (!base) return null;
    const s = String(typed ?? '').trim().replace(/\s*([,<@#])\s*/g, '$1');
    if (!/^\*?[^,<@#*]+[,<][^,<@#]+(,[^,<@#]+)?$/.test(s)) return null;
    const last = this.lastPoint;
    if (last && Math.abs(last.x - base.x) < 1e-9 && Math.abs(last.y - base.y) < 1e-9) return this.parsePoint('@' + s) ? '@' + s : null;
    let p;
    this.lastPoint = s.split(',').length === 3 || /<[^,]*,/.test(s) ? xyz(base.x, base.y, 0) : base;   // a typed Z is as typed
    try { p = this.parsePoint('@' + s); } finally { this.lastPoint = last; }
    const n = (v) => String(Number(v.toFixed(10)));
    return p ? '#*' + n(p.x) + ',' + n(p.y) + (p.z ? ',' + n(p.z) : '') : null;
  }

  /** An option as the prompt shows it: the person's own letters after it when they gave some (OPT.1), else as before. */
  optionText(o) {
    const mine = ownKey(this.running, o.key);
    if (mine) return o.label + ' (' + mine + ')';
    // a translated label may not start with the letters to type: then they follow it, 'Deshacer (U)'
    return String(o.label).toUpperCase().startsWith(String(o.key).toUpperCase()) ? o.label : o.label + ' (' + o.key + ')';
  }

  /** OPT.1: the options the person met lately, by command, for the OPTIONKEYS editor ("ARRAY.PO  Polar"). Newest first, 12 commands. */
  noteOptions(options) {
    const shown = (options || []).filter((o) => !o.hidden && o.key !== '?');
    if (!this.running || !shown.length) return;
    const seen = (this.optSeen ||= new Map());
    const m = seen.get(this.running) || new Map();
    for (const o of shown) m.set(String(o.key).toUpperCase(), o.label);
    seen.delete(this.running); seen.set(this.running, m);
    while (seen.size > 12) seen.delete(seen.keys().next().value);
  }
  optionPrompts() { return [...(this.optSeen || [])].reverse().map(([command, m]) => ({ command, options: [...m].map(([key, label]) => ({ key, label })) })); }

  /** FX (Imtaar 2026-11-21): a distance default in the drawing's units: 14'-10" in a feet-and-inches drawing, never 177.8259. Decimal and
   *  scientific drawings keep the short number. */
  fmtDistance(v) {
    const u = unitsOf(this.doc?.meta || {});
    return [3, 4, 5].includes(lunitCode(u.lunits)) ? formatLength(v, u) : fmt(v);
  }

  promptText() {
    const w = this.waiting;
    if (!w) return '';
    if (w.kind === 'raw') return '';   // MW.411: no prompt text of its own
    if (w.mid) return t(w.mid.length ? 'cmd.m2p.second' : 'cmd.m2p.first') + ':';   // s-3289
    if (w.filter) return (w.filter.have === undefined ? t('cmd.filter.of', { filter: '.' + w.filter.k.toUpperCase() }) : t(w.filter.k === 'x' ? 'cmd.filter.need_y' : 'cmd.filter.need_x')) + ':';   // MW.200
    if (w.tt) return t('cmd.tt.point') + ':';
    if (w.tk) return t(w.tk.pts.length ? 'cmd.tk.next' : 'cmd.tk.first') + ':';
    if (w.from) return w.from.stage === 'base' ? t('cmd.from.base') + ':' : t('cmd.from.offset') + ':';   // FROM (startFrom)
    const opts = (w.opts.options || []).filter((o) => !o.hidden).map((o) => this.optionText(o));
    this.noteOptions(w.opts.options);
    const dOpt = typeof w.opts.default === 'string' ? (w.opts.options || []).find((o) => o.en === w.opts.default && o.en !== o.key) : null;   // a default given as an English label shows translated
    const def = w.opts.default !== undefined && w.opts.default !== null && (w.kind !== 'point' || dOpt)   // a point prompt shows a default option (UCS <World>)
      ? ' <' + (w.kind === 'angle' ? fmt(deg(normAngle(w.opts.default - (w.opts.ucs ? activeUcs(this.doc)?.ang || 0 : 0)))) : typeof w.opts.default === 'number' ? (w.kind === 'distance' ? this.fmtDistance(w.opts.default) : fmt(w.opts.default)) : dOpt ? dOpt.label : w.opts.default) + '>' : '';
    // a prompt that already lists its options in the text ("… [LAyer/Block]", in any language) would show them twice, and a translator's letters can
    // disagree with the ones the command takes: the list built from the options is the one that is right (0.8 round 4, cad_PART_4)
    const text = opts.length ? w.prompt.replace(/(\s+or)?\s*\[[^\]\n]*\/[^\]\n]*\]/i, '') : w.prompt;
    return (this.isQuoted ? '>>' : '') + text + (opts.length ? ' [' + opts.join('/') + ']' : '') + def + ':';   // >>: a command run with an apostrophe (s-3287)
  }

  /** What Last means: the newest object that can be seen (its layer on and thawed), on a locked layer or not. */
  newest() {
    let last = null;
    for (const e of this.doc.all()) if (this.doc.visible(e)) last = e;
    return last;
  }

  /** MW.1216: objects added to (or in Remove mode taken out of) the set being collected by their handles (handle-find.js). */
  selectByHandle(text, set, remove, single = false) {
    const doc = this.doc, r = findByHandle(doc, text);
    for (const code of r.bad) this.host.print(t('sel.handle.bad', { code }));
    for (const code of r.none) this.host.print(t('sel.handle.none', { code }));
    for (const code of r.elsewhere) this.host.print(t('sel.handle.elsewhere', { code }));
    let n = 0, taken = 0;
    for (const id of r.ids) {
      const e = doc.get(id);
      if (!doc.editable(e)) { this.host.print(doc.lockedOnly(e) ? t('cmd.corner.err.locked') : t('sel.handle.hidden', { code: r.codes.get(id) })); continue; }
      taken++;
      for (const k of expandGroups(doc, [id])) if (remove ? set.delete(k) : !set.has(k) && set.add(k)) n++;   // its groups come with it, as with a click
    }
    if (!taken) return;
    this.host.setSelection(set);
    this.host.print(remove ? t('sel.removed', { n }) : t('sel.handle.found', { n }));
    if (single && this.waiting?.kind === 'select') this.resolve(set);
  }

  /** A selection option typed at "Select objects": → true when handled here. */
  async selectOption(key, set, remove) {
    const c = this.c, doc = this.doc;
    const take = (ids) => {
      let n = 0;
      for (const id of ids) { if (remove ? set.delete(id) : !set.has(id) && set.add(id)) n++; }
      this.host.setSelection(set);
      this.host.print(remove ? t('sel.removed', { n }) : n + ' found');
    };
    const keepPreview = this.previewFn;
    try {
      switch (key) {
        case 'P': {
          const ids = [...(this.prevSelection || [])].filter((id) => doc.get(id) && doc.editable(doc.get(id)));
          if (!ids.length) { this.host.print(t('sel.previous.none')); return true; }
          take(ids);
          return true;
        }
        case 'W': case 'C': {
          const a = await c.point(t('sel.window.first'));
          const tw = (this.host.pickLasso && this.host.viewTwist?.()) || 0;   // a turned view (PLAN, UCS): the window stays square to the screen, as a dragged one does (m-2451)
          c.preview((cur) => [rect(a, cur, tw)]);
          const b = await c.point(t('sel.window.second'), { base: a });
          const w = tw ? { poly: rect(a, b, tw).pts.map((q) => ({ x: q.x, y: q.y })) } : { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) };
          take(tw ? this.host.pickLasso(w.poly, key === 'C' ? 'crossing' : 'window') : this.host.pickWindow(w, key === 'C'));
          if (!remove) (set.windows ||= []).push(w);
          return true;
        }
        case 'F': {
          const pts = [];
          for (;;) {
            const last = pts[pts.length - 1];
            c.preview((cur) => (pts.length ? [{ type: 'poly', closed: false, pts: [...pts, cur].map((p) => ({ x: p.x, y: p.y, b: 0 })) }] : []));
            const p = await c.point(pts.length ? t('sel.fence.next') : t('sel.fence.first'), { base: last, none: true, options: pts.length ? [opt('U', t('opt.undo'))] : [] });
            if (!p) break;
            if (p.option === 'U') { pts.pop(); continue; }
            pts.push({ x: p.x, y: p.y });
          }
          if (pts.length < 2) return true;
          take(fenceHits(doc.all().filter((e) => doc.editable(e)), pts, doc.blocks));
          return true;
        }
        case 'WP': case 'CP': return polygonSelect(this, key, set, remove, take, opt);   // ORS3.5: window polygon, crossing polygon
        case 'Q': return quickSelectAtPrompt(this, set, remove, take);   // MW.190
        case 'H': { const code = await c.string(t('sel.handle.prompt')); if (code.trim()) this.selectByHandle(code, set, remove); return true; }   // MW.1216
        case '?': this.host.print(t('sel.help')); this.host.print(t('sel.help.poly')); this.host.print(t('sel.help.qselect')); this.host.print(t('sel.help.handle')); return true;   // ORS3.5
        default: return false;
      }
    } finally {
      this.previewFn = keepPreview;
      this.host.preview([]);
    }
  }

  // ---- the API commands use ----
  api() {
    const ask = (kind, prompt, opts = {}) => new Promise((resolve, reject) => {
      this.waiting = { kind, prompt, opts, resolve, reject, set: kind === 'select' ? (opts.set || new Set()) : null };
      this.base = opts.base || null;
      this.host.prompt(this.promptText());
      if (kind === 'raw') {   // MW.411
        this.rawMode = true; this.rawPress = !!opts.press;   // VX.4: press: true also reports 'down' and 'up'
        const w = this.waiting;
        if (this.rawCancel) { this.rawCancel = false; queueMicrotask(() => { if (this.waiting === w) this.escape(); }); }
        else if (this.rawQueue.length) { const ev = this.rawQueue.shift(); queueMicrotask(() => { if (this.waiting === w) this.resolve(ev); }); }
        else if (opts.track && this.rawLastMove) this.rawFlush();
      }
    });
    const c = {
      doc: this.doc,
      host: this.host,
      engine: this,
      print: (s) => this.host.print(s),
      preview: (fn) => { this.previewFn = fn; this.host.preview(fn && this.host.cursor ? this.preview(this.host.cursor) : []); },
      point: (prompt, opts) => ask('point', prompt, opts),
      distance: (prompt, opts) => ask('distance', prompt, opts),
      angle: (prompt, opts) => ask('angle', prompt, opts),
      number: (prompt, opts) => ask('number', prompt, opts),
      string: (prompt, opts) => ask('string', prompt, opts),
      keyword: (prompt, opts) => ask('keyword', prompt, opts),
      entity: (prompt, opts) => ask('entity', prompt, opts),
      /** MW.411: the next raw event: { type: 'move' | 'pick', point } | { type: 'key', code } | { type: 'enter' } | { type: 'menu' }; Esc rejects with Cancel. */
      raw: (opts = {}) => ask('raw', '', opts),
      /** VX.4: press, drag, release → { down: {x, y}, up: {x, y}, dragged, option? } (a click: dragged false, up = down). Options: base, options, none, default, snap is always on as for a point. c.preview(fn(cursor, drag)) gets drag = { down, dragged } while the button is held. */
      drag: (prompt, opts = {}) => ask('drag', prompt, opts),
      /** VX.4: the pointer tool's wait (pointer-grab.js): never resolves; Escape, another command or stop() ends it with Cancel. */
      grab: (opts = {}) => ask('grab', '', opts),
      /** Objects to work on: the current selection (noun-verb), else ask until Enter. */
      /**
       * Objects to work on: the current selection (noun-verb), else ask until Enter. Besides clicks and windows the
       * prompt takes ALL, L(ast), P(revious), F(ence), W(indow), C(rossing), R(emove) / A(dd) and ? (the list).
       */
      select: async (prompt = t('cmd.sim.select'), opts = {}) => {
        const pre = [...this.host.selection].filter((id) => this.doc.get(id) && this.doc.editable(this.doc.get(id)));
        if (pre.length && !opts.fresh) {
          this.host.print(pre.length + ' found'); this.prevSelection = new Set(pre);
          const s = new Set(pre);
          if (this.host.selection.windows?.length) s.windows = [...this.host.selection.windows];   // the windows that made it: STRETCH (0.6 DC.68)
          return s;
        }
        this.host.setSelection(new Set());
        const set = new Set();
        let remove = false;
        for (;;) {
          const r = await ask('select', remove ? t('sel.remove.prompt') : prompt, { ...opts, none: true, set, remove, options: [...(opts.options || []), ...selectOptions()] });
          if (r && r.option) {
            if ((opts.options || []).some((o) => o.key === r.option)) return r;   // the command's own option wins over a selection option with the same letter (CONSTRAINTBAR Hideall / Handle)
            if (r.option === 'R' || r.option === 'A') { remove = r.option === 'R'; continue; }
            if (await this.selectOption(r.option, set, remove)) continue;
            return r;   // an option selection does not take: the command's to answer
          }
          break;
        }
        if (set.size) this.prevSelection = new Set(set);
        return set;
      },
      // MW.280: on the 3D tab with the UCS on a face, what a command made is in the face's own coordinates: it goes onto the plane
      add: (e) => {
        const fr = faceDrawing(this.doc);
        const x = fr ? onFace(fr, e, { blocks: this.doc.blocks, say: (type) => this.host.print(t('cmd.face.flattened', { type })) }) : e;
        return this.doc.change('add', () => this.doc.add(x));
      },
    };
    return c;
  }
}

const INVALID = {   // language keys, read when printed (module top level runs before a catalog exists)
  point: 'cmd.invalid.point',
  distance: 'cmd.invalid.distance',
  number: 'cmd.invalid.number',
  angle: 'cmd.invalid.angle',
  keyword: 'cmd.invalid.keyword',
  select: 'cmd.invalid.select',
  entity: 'cmd.invalid.entity',
};

/** The option typed text answers (optionkeys.js: the person's own letters, then the built-in ones). */
function matchOption(typed, options = [], ctx = {}) { return matchOptionKeys(typed, options, ctx); }

/** An option: `label` is English; the prompt shows opt.<word> from the language file when it has one ("Close" → opt.close). */
const opt = (key, label) => {
  const k = 'opt.' + String(label).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const shown = k !== 'opt.' && has(k) ? t(k) : label;
  return { key, label: shown.toLowerCase() === String(label).toLowerCase() ? label : shown, en: label };   // same word: keep the casing that marks the letters (CLose)
};
/** What "Select objects" takes besides clicks (not shown in the prompt, as in AutoCAD; ? lists them). */
const selectOptions = () => [['P', 'sel.opt.previous'], ['F', 'sel.opt.fence'], ['W', 'sel.opt.window'], ['C', 'sel.opt.crossing'], ['WP', 'sel.opt.wpolygon'], ['CP', 'sel.opt.cpolygon'], ['R', 'sel.opt.remove'], ['A', 'sel.opt.add'], ['Q', 'sel.opt.qselect'], ['H', 'sel.opt.handle', 'Handle']]   // ORS3.5: WP, CP; MW.1216: H
  .map(([key, k, en]) => ({ key, label: t(k), hidden: true, ...(en ? { en } : {}) })).concat({ key: '?', label: '?', hidden: true });

// ---------------------------------------------------------------------------
// Commands

const COMMANDS = new Map();
const ALIASES = new Map();
function def(name, aliases, fn, extra = {}) {
  COMMANDS.set(name, { name, fn, aliases, ...extra });
  for (const a of aliases) ALIASES.set(a, name);
}
export function lookup(name) {
  const raw = String(name).trim().toUpperCase();
  if (/^[-_]/.test(raw) && COMMANDS.has(raw)) return COMMANDS.get(raw);   // the command-line form (-PARAMETERS), a hidden _COMMAND
  const dashed = raw.replace(/^[_.']+/, '');
  if (dashed.startsWith('-') && COMMANDS.has(dashed)) return COMMANDS.get(dashed);   // s-3253: _.-LAYER
  if (raw === '-PU') return COMMANDS.get('-PURGE');   // MW.1255: PU's dashed form asks nothing, unlike PU
  if (dashed === '-OS') return COMMANDS.get('-OSNAP');
  const u = raw.replace(/^[_.'-]+/, '');
  return COMMANDS.get(u) || COMMANDS.get(ALIASES.get(u));
}
// a command's help: `helpKey` (the language key, read when the list is asked for: 0.11 PERF.72, the commands' 151 `help: () => t(key)` closures),
// else `help` (a function, or words)
export function commandList() { return [...COMMANDS.values()].filter((c) => !c.hidden).map((c) => ({ name: c.name, aliases: c.aliases, help: (typeof c.help === 'function' ? c.help() : c.helpKey ? t(c.helpKey) : c.help) || '' })); }

const KIND_OF_TYPE = { dim: 'dimension', tolerance: 'dimension', mleader: 'leader', text: 'text', hatch: 'hatch' };   // MW.71: the kind a command's new object belongs to (kind-layers.js)
const sameXY = (a, b) => dist(a, b) < 1e-12 && Math.abs((a.z || 0) - (b.z || 0)) < 1e-12;
const zOf = (key, z) => (z ? { [key]: z } : {});   // a 2D object carries a Z only when it is not zero
const xyz = (x, y, z) => (z ? { x, y, z } : { x, y });
// s-3341: the commands that keep a typed Z. Any other says that it was not used
const Z_COMMANDS = new Set(['LINE', 'POINT', 'CIRCLE', 'PLINE', 'SPLINE', 'BOX', 'WEDGE']);
const lineOf = (a, b) => ({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...zOf('z1', a.z), ...zOf('z2', b.z) });
const ent = (c, e) => ({ layer: layerForNew(c.doc, e.attdef ? null : KIND_OF_TYPE[e.type]), color: c.doc.current.color, ...c.doc.currentStyle(), ...e });

// ---- draw ----

def('LINE', ['L'], async (c) => {
  let first = await c.point(t('cmd.mea.p1'), { none: true, defers: true });
  if (!first) { if (!c.engine.lastPoint) return; first = c.engine.lastPoint; }
  let start = first;
  let prev = first;
  let deferred = first.tan ? { tan: first.tan } : first.per ? { per: first.per } : null;   // DR.3, MW.200: the first point snapped Tangent or Perpendicular with nothing to measure from yet
  const made = [];
  const chainOf = () => (deferred ? null : [start, ...made.map((m) => ({ x: m.x2, y: m.y2 }))]);   // EG.54: the points so far, for the ghost of the next one
  for (;;) {
    c.engine.chain = chainOf();
    c.preview((cur) => { const a = deferred ? resolveDeferred(deferred, cur) : prev; return a && !Array.isArray(a) && !a.no ? [{ type: 'line', x1: a.x, y1: a.y, x2: cur.x, y2: cur.y }] : []; });
    const options = [opt('U', 'Undo')];
    if (made.length >= 2) options.push(opt('C', 'Close'));
    let p = await c.point(t('cmd.line.specify_next_point'), { base: deferred ? null : prev, options, none: true, defers: !!deferred });
    if (!p) return;
    if (deferred && !p.option) {   // the first end is known now: from this point, or the line fitting both deferred snaps
      const r = resolveDeferred(deferred, p);
      if (!r || r.no) { c.print(t(r?.no === 'parallel' ? 'cmd.line.perp_not_parallel' : deferred.tan && !p.per ? 'cmd.line.no_tangent' : 'cmd.line.no_perp')); continue; }
      if (Array.isArray(r)) { prev = r[0]; p = { x: r[1].x, y: r[1].y }; } else { prev = r; p = xyz(p.x, p.y, p.z); }
      start = prev; deferred = null;
      c.engine.lastPoint = p;
    } else if (p.tan) {   // this end snapped Tangent with the line's other end known: the snap already gave the touch point
      p = xyz(p.x, p.y, p.z);
    }
    if (p.option === 'U') {
      if (!made.length) { c.print(t('cmd.line.all_segments_already_undone')); continue; }
      const last = made.pop();
      c.doc.change('LINE', () => c.doc.remove(last.id));
      prev = made.length ? xyz(made[made.length - 1].x2, made[made.length - 1].y2, made[made.length - 1].z2) : start;
      c.engine.lastPoint = prev;
      continue;
    }
    if (p.option === 'C') { c.add(ent(c, lineOf(prev, start))); c.engine.lastPoint = start; return; }
    if (sameXY(prev, p)) continue;
    made.push(c.add(ent(c, lineOf(prev, p))));
    prev = p;
  }
}, { helpKey: 'cmd.line.straight_segments_each_own' });

/** PLINE's Width (half = 1) and Halfwidth (half = 2): the starting and the ending width, typed or picked from `base`. → [start, end], both full widths */
async function askWidths(c, half, base, now) {
  const ask = async (key, def) => { for (;;) { const v = await c.distance(t(key), { base, default: def / half }); if (v >= 0) return v * half; c.print(t('cmd.pline.width_negative')); } };
  const a = await ask(half === 2 ? 'cmd.pline.halfwidth_start' : 'cmd.pline.width_start', now);
  return [a, await ask(half === 2 ? 'cmd.pline.halfwidth_end' : 'cmd.pline.width_end', a)];
}

def('PLINE', ['PL'], async (c) => {
  let start;
  for (;;) {   // PLAN2D.6: Fill on the first prompt too (a closed polyline gets the fill; fill-edit.js)
    start = await c.point(t('cmd.pline.specify_start_point'), { options: [fillOption()] });
    if (start.option === 'F') { await askFillStyle(c); continue; }
    break;
  }
  const pts = [{ x: start.x, y: start.y, b: 0 }];
  let elevSaid = false;   // s-3341: a polyline lies flat, at the first point's height
  let mode = 'line';
  let closed = false;
  let sw = 0, ew = 0;   // Width, Halfwidth: the next segment's; the ones after it go on with its ending width
  const wide = (p) => { if (sw > 0 || ew > 0) { p.sw = sw; p.ew = ew; } else { delete p.sw; delete p.ew; } return p; };
  const tangent = () => {   // direction at the end of the last segment
    if (pts.length < 2) return null;
    const p = pts[pts.length - 2], q = pts[pts.length - 1];
    if (!p.b) return angleOf(p, q);
    const a = bulgeArc(p, q, p.b);
    const ang = Math.atan2(q.y - a.cy, q.x - a.cx);
    return ang + (p.b > 0 ? Math.PI / 2 : -Math.PI / 2);
  };
  const arcBulge = (p, q) => {
    const t = tangent() ?? 0;
    let phi = normAngle(angleOf(p, q) - t); if (phi > Math.PI) phi -= TAU;
    return Math.tan(phi / 2);
  };
  const shape = (extra) => ({ type: 'poly', closed: false, ...segmentWidths([...pts.slice(0, -1), wide({ ...pts[pts.length - 1], b: extra.b }), { x: extra.x, y: extra.y, b: 0 }], false) });
  const finish = () => { if (pts.length >= 2) addFilledShape(c, ent(c, { type: 'poly', ...segmentWidths(pts, closed), closed, ...zOf('z', start.z) }), 'PLINE'); };   // PLAN2D.6: a closed one takes the fill that was set
  try { for (;;) {
    const last = pts[pts.length - 1];
    c.engine.chain = mode === 'line' ? pts : null;   // EG.54: the points so far, for the ghost of the next one
    c.preview((cur) => [shape({ x: cur.x, y: cur.y, b: mode === 'arc' ? arcBulge(last, cur) : 0 })]);
    const options = mode === 'line'
      ? [opt('A', 'Arc'), ...(pts.length > 2 ? [opt('C', 'Close')] : []), opt('H', 'Halfwidth'), opt('U', 'Undo'), opt('W', 'Width'), fillOption()]
      : [opt('L', 'Line'), ...(pts.length > 2 ? [opt('CL', 'CLose')] : []), opt('H', 'Halfwidth'), opt('U', 'Undo'), opt('W', 'Width'), fillOption()];
    const p = await c.point(mode === 'line' ? t('cmd.line.specify_next_point') : t('cmd.pline.specify_endpoint_arc'), { base: last, options, none: true });
    if (!p) break;
    if (p.option === 'F') { c.preview(null); await askFillStyle(c); continue; }   // PLAN2D.6
    if (p.option === 'A') { mode = 'arc'; continue; }
    if (p.option === 'L') { mode = 'line'; continue; }
    if (p.option === 'W' || p.option === 'H') { [sw, ew] = await askWidths(c, p.option === 'H' ? 2 : 1, last, sw); continue; }
    if (p.option === 'U') { if (pts.length > 1) { pts.pop(); const q = pts[pts.length - 1]; q.b = 0; sw = q.sw || 0; ew = q.ew || 0; c.engine.lastPoint = q; } continue; }
    if (p.option === 'C' || p.option === 'CL') {
      if (mode === 'arc') last.b = arcBulge(last, pts[0]);
      wide(last); closed = true; break;
    }
    if (dist(last, p) < 1e-12) continue;
    if (p.z !== undefined && Math.abs(p.z - (start.z || 0)) > 1e-12 && !elevSaid) { elevSaid = true; c.print(t('cmd.point3.elevation')); }
    last.b = mode === 'arc' ? arcBulge(last, p) : 0;
    wide(last); sw = ew;
    pts.push(wide({ x: p.x, y: p.y, b: 0 }));
  } } catch (err) {
    if (err instanceof Cancel) finish();   // s-3283: Esc (or another command) keeps the segments already placed, as LINE does
    throw err;
  }
  finish();
}, { helpKey: 'cmd.pline.polyline_line_arc_segments' });

/** Pick one line, arc, circle or polyline segment (also inside a block) for a tangent circle → { o, at } (tancircle.js). */
async function pickTangent(c, prompt) {
  for (;;) {
    const pick = await c.entity(prompt);
    const o = curveAt(c.doc.get(pick.id), pick.point, c.doc.blocks);
    if (o) return { o, at: pick.point };
    c.print(t('cmd.circle.tan.not_curve'));
  }
}
async function circleTtr(c) {
  const A = await pickTangent(c, t('cmd.circle.tan.first'));
  const B = await pickTangent(c, t('cmd.circle.tan.second'));
  c.preview((cur) => { const k = circleTTR(A.o, A.at, B.o, B.at, Math.max(dist(A.at, cur), 1e-9)); return k ? [{ type: 'circle', ...k }] : []; });
  const r = await c.distance(t('cmd.circle.specify_radius_circle'), { base: A.at, default: c.engine.lastRadius });
  if (!(r > 0)) return;
  const k = circleTTR(A.o, A.at, B.o, B.at, r);
  if (!k) { c.print(t('cmd.circle.no_circle')); return; }
  c.engine.lastRadius = r;
  c.add(ent(c, { type: 'circle', ...k }));
}
async function circleTtt(c) {
  const A = await pickTangent(c, t('cmd.circle.tan.first'));
  const B = await pickTangent(c, t('cmd.circle.tan.second'));
  const C = await pickTangent(c, t('cmd.circle.tan.third'));
  const k = circleTTT(A.o, A.at, B.o, B.at, C.o, C.at);
  if (!k) { c.print(t('cmd.circle.no_circle')); return; }
  c.add(ent(c, { type: 'circle', ...k }));
}
def('TTR', [], (c) => circleTtr(c), { helpKey: 'cmd.ttr.help' });

def('CIRCLE', ['C'], async (c) => {
  const r0 = await c.point(t('cmd.circle.specify_center_point_circle'), { options: [opt('3P', '3P'), opt('2P', '2P'), opt('T', 'Ttr (tan tan radius)'), { key: 'TTT', label: 'TTT', hidden: true }] });   // i18n-ignore (English option labels: opt() shows opt.<word>)
  if (r0.option === 'T') return circleTtr(c);   // 0.5 DR.1
  if (r0.option === 'TTT') return circleTtt(c);   // 0.5 DR.2
  if (r0.option === '2P') {
    const a = await c.point(t('cmd.circle.specify_first_end_point'));
    c.preview((cur) => [{ type: 'circle', cx: (a.x + cur.x) / 2, cy: (a.y + cur.y) / 2, r: dist(a, cur) / 2 }]);
    const b = await c.point(t('cmd.circle.specify_second_end_point'), { base: a });
    c.add(ent(c, { type: 'circle', cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, r: dist(a, b) / 2, ...zOf('z', a.z) }));
    return;
  }
  if (r0.option === '3P') {
    const a = await c.point(t('cmd.circle.specify_first_point_circle'));
    const b = await c.point(t('cmd.circle.specify_second_point_circle'), { base: a });
    c.preview((cur) => { const k = circle3(a, b, cur); return k ? [{ type: 'circle', ...k }] : []; });
    const d = await c.point(t('cmd.circle.specify_third_point_circle'), { base: b });
    const k = circle3(a, b, d);
    if (!k) { c.print(t('cmd.circle.three_points_line')); return; }
    c.add(ent(c, { type: 'circle', ...k, ...zOf('z', a.z) }));
    return;
  }
  const center = r0;
  let diameter = false;
  for (;;) {
    c.preview((cur) => [{ type: 'circle', cx: center.x, cy: center.y, r: Math.max(dist(center, cur) / (diameter ? 2 : 1), 1e-9) }]);
    const r = await c.distance(diameter ? t('cmd.circle.specify_diameter_circle') : t('cmd.circle.specify_radius_circle'), { base: center, options: diameter ? [] : [opt('D', 'Diameter')], default: c.engine.lastRadius });
    if (r && r.option === 'D') { diameter = true; continue; }
    if (!r) return;
    const radius = diameter ? r / 2 : r;
    c.engine.lastRadius = radius;
    c.add(ent(c, { type: 'circle', cx: center.x, cy: center.y, r: radius, ...zOf('z', center.z) }));
    return;
  }
}, { helpKey: 'cmd.circle.center_radius_diameter_2' });

// ---- XLINE and RAY (0.5 DR.6): construction lines, infinite both ways / one way (geom.js UNBOUNDED). ----
/** The direction of a straight object at the pick (a line, construction line, or the polyline segment nearest it) → unit, or null. */
function straightDir(e, at) {
  if (!e) return null;
  if (e.type === 'line') return unitDir(e.x2 - e.x1, e.y2 - e.y1);
  if (e.type === 'xline' || e.type === 'ray') return { dx: e.dx, dy: e.dy };
  if (e.type === 'poly') {
    let best = null, bd = Infinity;
    for (const q of prims(e)) { if (q.k !== 'L') continue; const d = distToPrim(q, at || { x: q.x1, y: q.y1 }); if (d < bd) { bd = d; best = q; } }
    return best ? unitDir(best.x2 - best.x1, best.y2 - best.y1) : null;
  }
  return null;
}
async function pickStraight(c, prompt) {
  for (;;) {
    const pick = await c.entity(prompt);
    const e = c.doc.get(pick.id), u = straightDir(e, pick.point);
    if (u) return { e, u, at: pick.point };
    c.print(t('cmd.xline.not_straight'));
  }
}
/** Through points until Enter, each one more construction line of `type` from `base` (null: the point itself, direction u). */
async function throughPoints(c, type, make) {
  for (;;) {
    c.preview((cur) => { const x = make(cur); return x ? [{ type, ...x }] : []; });
    const p = await c.point(t('cmd.xline.through'), { none: true });
    if (!p) return;
    const x = make(p);
    if (x) c.add(ent(c, { type, ...x })); else c.print(t('cmd.xline.same_point'));
  }
}
def('XLINE', ['XL'], async (c) => {
  const first = await c.point(t('cmd.xline.first'), { options: [opt('H', 'Hor'), opt('V', 'Ver'), opt('A', 'Ang'), opt('B', 'Bisect'), opt('O', 'Offset')] });
  const fixed = (u) => (p) => ({ x: p.x, y: p.y, dx: u.dx, dy: u.dy });
  if (!first.option) {
    return throughPoints(c, 'xline', (p) => { const u = unitDir(p.x - first.x, p.y - first.y); return u && { x: first.x, y: first.y, ...u }; });
  }
  if (first.option === 'H') return throughPoints(c, 'xline', fixed({ dx: 1, dy: 0 }));
  if (first.option === 'V') return throughPoints(c, 'xline', fixed({ dx: 0, dy: 1 }));
  if (first.option === 'A') {
    const a = await c.angle(t('cmd.xline.angle'), { options: [opt('R', 'Reference')], default: activeUcs(c.doc)?.ang || 0, ucs: true });
    let ang = typeof a === 'number' ? a : 0;
    if (a && a.option === 'R') {
      const { u } = await pickStraight(c, t('cmd.xline.ref_line'));
      const r = await c.angle(t('cmd.xline.angle'), { default: 0 });
      ang = Math.atan2(u.dy, u.dx) + (typeof r === 'number' ? r : 0);
    }
    return throughPoints(c, 'xline', fixed({ dx: Math.cos(ang), dy: Math.sin(ang) }));
  }
  if (first.option === 'B') {
    const v = await c.point(t('cmd.xline.vertex'));
    const s = await c.point(t('cmd.xline.start'), { base: v });
    const u0 = unitDir(s.x - v.x, s.y - v.y);
    if (!u0) { c.print(t('cmd.xline.same_point')); return; }
    for (;;) {
      const half = (p) => {
        const u1 = unitDir(p.x - v.x, p.y - v.y);
        if (!u1) return null;
        const b = unitDir(u0.dx + u1.dx, u0.dy + u1.dy) || { dx: -u0.dy, dy: u0.dx };   // opposite rays: the perpendicular
        return { x: v.x, y: v.y, ...b };
      };
      c.preview((cur) => { const x = half(cur); return x ? [{ type: 'xline', ...x }] : []; });
      const p = await c.point(t('cmd.xline.end'), { base: v, none: true });
      if (!p) return;
      const x = half(p);
      if (x) c.add(ent(c, { type: 'xline', ...x })); else c.print(t('cmd.xline.same_point'));
    }
  }
  if (first.option === 'O') {
    const d0 = c.engine.xlineOffset;
    const d = await c.distance(t('cmd.xline.offset'), { options: [opt('T', 'Through')], default: d0 ?? 'Through' });
    const through = d === 'Through' || (d && d.option === 'T');
    if (!through) c.engine.xlineOffset = d;
    for (;;) {
      const pick = await c.entity(t('cmd.xline.offset_line'), { none: true });
      if (!pick) return;
      const e = c.doc.get(pick.id), u = straightDir(e, pick.point);
      if (!u) { c.print(t('cmd.xline.not_straight')); continue; }
      const on = e.type === 'line' ? { x: e.x1, y: e.y1 } : e.type === 'poly' ? pick.point : { x: e.x, y: e.y };
      // the picked line's own point nearest the pick, so the new line is parallel to the very segment picked
      const foot = (q) => { const k = (q.x - on.x) * u.dx + (q.y - on.y) * u.dy; return { x: on.x + u.dx * k, y: on.y + u.dy * k }; };
      if (through) {
        c.preview((cur) => [{ type: 'xline', x: cur.x, y: cur.y, ...u }]);
        const p = await c.point(t('cmd.xline.through'));
        c.add(ent(c, { type: 'xline', x: p.x, y: p.y, ...u }));
      } else {
        const f = foot(pick.point);
        c.preview((cur) => { const g = foot(cur), n = unitDir(cur.x - g.x, cur.y - g.y); return n ? [{ type: 'xline', x: f.x + n.dx * d, y: f.y + n.dy * d, ...u }] : []; });
        const side = await c.point(t('cmd.xline.side'));
        const g = foot(side), n = unitDir(side.x - g.x, side.y - g.y);
        if (!n) { c.print(t('cmd.xline.side_on_line')); continue; }
        c.add(ent(c, { type: 'xline', x: f.x + n.dx * d, y: f.y + n.dy * d, ...u }));
      }
    }
  }
}, { helpKey: 'cmd.xline.help' });

def('RAY', [], async (c) => {
  const a = await c.point(t('cmd.ray.start'));
  return throughPoints(c, 'ray', (p) => { const u = unitDir(p.x - a.x, p.y - a.y); return u && { x: a.x, y: a.y, ...u }; });
}, { helpKey: 'cmd.ray.help' });

// ---- ARC (0.9 FX.137): the eleven ways of drawing an arc, geometry in arcs.js (lib/arcs, shared by every drawing app) ----
const ARC_FAMILY = [['SCE', 'SCA', 'SCL'], ['CSE', 'CSA', 'CSL'], ['SEA', 'SED', 'SER']];
const ARC_KEY = { SCE: 'E', CSE: 'E', SCA: 'A', CSA: 'A', SCL: 'L', CSL: 'L', SEA: 'A', SED: 'D', SER: 'R' };
const ARC_WORD = { E: 'End', A: 'Angle', L: 'Length', D: 'Direction', R: 'Radius' };
const ARC_PROMPT = { start: 'cmd.arc.specify_start_point_arc', center: 'cmd.arc.specify_center_point_arc', second: 'cmd.arc.specify_second_point_arc', end: 'cmd.arc.specify_end_point_arc', angle: 'cmd.arc.angle', length: 'cmd.arc.length', direction: 'cmd.arc.direction', radius: 'cmd.arc.radius' };

/** Where Continue starts: the end of the last line, arc or open polyline drawn, and the way it was heading → { x, y, dir } or null. */
function arcContinueFrom(doc) {
  const ids = [...doc.entities.keys()];
  for (let k = ids.length - 1; k >= 0; k--) {
    const e = doc.get(ids[k]);
    if (!e || !doc.editable(e)) continue;
    if (e.type === 'line') { const u = unitDir(e.x2 - e.x1, e.y2 - e.y1); return u && { x: e.x2, y: e.y2, dir: Math.atan2(u.dy, u.dx) }; }
    if (e.type === 'arc') return Arcs.endTangent(e);
    if (e.type === 'poly' && !e.closed && e.pts.length > 1) {
      const a = e.pts[e.pts.length - 2], b = e.pts[e.pts.length - 1], chord = angleOf(a, b);
      return { x: b.x, y: b.y, dir: chord + 2 * Math.atan(a.b || 0) };   // the tangent at the end of a bulge leans half the included angle off the chord
    }
  }
  return null;
}

def('ARC', ['A'], async (c) => {
  const hidden = Arcs.METHOD_IDS.map((k) => ({ key: k, label: k, hidden: true }));   // the toolbar's "ARC SCE" feeds the method here
  const p0 = await c.point(t('cmd.arc.specify_start_point_arc'), { none: true, options: [opt('C', 'Center'), ...hidden] });
  let id, v = [], from = null;
  if (p0 === null || p0.option === 'CON') {   // Enter or Continue: on from the last line or arc
    from = arcContinueFrom(c.doc);
    if (!from) { c.print(t('cmd.arc.nothing_to_continue')); return; }
    id = 'CON';
  } else if (p0.option === 'C') id = 'CSE';
  else if (p0.option) id = p0.option;
  else {
    v = [p0];
    const p1 = await c.point(t('cmd.arc.specify_second_point_arc'), { base: p0, options: [opt('C', 'Center'), opt('E', 'End')] });
    if (p1.option === 'C') id = 'SCE';
    else if (p1.option === 'E') id = 'SEA';
    else { id = '3P'; v.push(p1); }
  }
  const solveOpt = { from };
  for (;;) {
    const roles = Arcs.ROLES[id], i = id === 'CON' ? 0 : v.length, role = roles[i];
    if (!role) break;
    const lastStep = i === roles.length - 1, fam = ARC_FAMILY.find((f) => f.includes(id));
    const options = lastStep && fam ? fam.filter((m) => m !== id).map((m) => opt(ARC_KEY[m], ARC_WORD[ARC_KEY[m]])) : [];
    const prev = v[i - 1] || (id === 'CON' ? from : undefined);
    const start = v[roles.indexOf('start')] || from, ctr = roles.includes('center') ? v[roles.indexOf('center')] : null;
    const at = { ...(from ? { from } : {}) };
    c.preview((cur) => {
      if (lastStep || id === 'CON') { const r = Arcs.drag(id, v, cur, at); return r ? [{ type: 'arc', ...r.arc }] : []; }
      return prev ? [{ type: 'line', x1: prev.x, y1: prev.y, x2: cur.x, y2: cur.y }] : [];
    });
    const fromClick = (pt) => Arcs.pointerValue(id, v, pt, at);
    const prompt = t(ARC_PROMPT[role]);
    let r;
    if (role === 'angle') r = await c.angle(prompt, { base: ctr || start, options, fromClick });
    else if (role === 'direction') r = await c.angle(prompt, { base: start, options, fromClick });
    else if (role === 'length' || role === 'radius') r = await c.number(prompt, { length: true, base: start, options, fromClick });
    else r = await c.point(prompt, { base: prev, options });
    if (r === null || r === undefined) return;
    if (r.option) { id = fam.find((m) => ARC_KEY[m] === r.option); continue; }
    v.push(r);
    if (id === 'CON') break;
  }
  const res = Arcs.solve(id, v, solveOpt);
  if (!res.arc) { c.print(t('cmd.arc.err.' + res.error)); return; }
  const a = res.arc;
  c.add(ent(c, { type: 'arc', cx: a.cx, cy: a.cy, r: a.r, a0: a.a0, a1: a.a1 }));
}, { helpKey: 'cmd.arc.help' });

/** MW.225: RECTANG Square. The second point gives the side, the larger of |dx| and |dy|, into the pointer's quadrant; a typed number is
 *  the side. With Angle the first side runs from the corner to the second point and the square lies to its left. */
async function squareFromCorner(c) {
  let a, angled = false;
  for (;;) {
    a = await c.point(t('cmd.rectang.square_first'), { options: [fillOption(), ...(angled ? [] : [opt('A', 'Angle')])] });
    if (a.option === 'F') { await askFillStyle(c); continue; }
    if (a.option === 'A') { angled = true; continue; }
    break;
  }
  const ua = (activeUcs(c.doc)?.ang || 0) + rectModes(c).turn;   // the sides follow the UCS (m-2451), turned by RECTANG's Rotation
  const toward = (p, side) => {
    const [w, h] = p ? spans(a, p, ua) : [side, side], x = w < 0 ? -side : side, y = h < 0 ? -side : side;
    return rect(a, { x: a.x + x * Math.cos(ua) - y * Math.sin(ua), y: a.y + x * Math.sin(ua) + y * Math.cos(ua) }, ua);
  };
  const make = (p) => (angled ? edgePolygon(a, p, 4) : toward(p, Math.max(...spans(a, p, ua).map(Math.abs))));
  for (;;) {
    c.preview((cur) => { const s = make(cur); return s ? [dressed(c, s).shape] : []; });
    const b = await c.point(t(angled ? 'cmd.rectang.square_side_end' : 'cmd.rectang.square_other'), angled
      ? { base: a, radial: true }
      : { base: a, options: [opt('A', 'Angle')], accept: (typed) => { const r = readLength(typed, c.doc.meta.lunits, c.doc.meta.units); return r.ok && r.value > 0 ? r.value : null; } });
    if (b.option === 'A') { angled = true; continue; }
    const shape = b.option === '_typed' ? toward(c.host.cursor, b.value) : make(b);
    if (!shape || dist(shape.pts[0], shape.pts[1]) < 1e-12) { c.print(t('cmd.rectang.rectangle_needs_width_height')); return; }
    addRectangle(c, shape);
    return;
  }
}

/** How RECTANG draws: corners cut off (d1, d2) or rounded (r), line width and turn. Set by its options, kept for the next rectangles. A LISP
 *  routine or a script starts plain and keeps its own to its end: it draws the same whatever the person had set, and leaves that alone. */
function rectModes(c) {
  const E = c.engine, plain = () => ({ d1: 0, d2: 0, r: 0, w: 0, turn: 0 }), of = E.running !== 'RECTANG' ? E.done : E.scripted > 0 ? E.scriptRun : null;
  if (!of) return (E.rectModes ||= plain());
  if (E.rectRun?.of !== of) E.rectRun = { of, modes: plain() };
  return E.rectRun.modes;
}
/** The rectangle with those corners and that width. big = the corners do not fit: they stay square. */
function dressed(c, shape) {
  const m = rectModes(c), cut = m.r > 0 || (m.d1 > 0 && m.d2 > 0);
  const k = cut ? polyCorners(shape, m.r > 0 ? 'fillet' : 'chamfer', m.r > 0 ? m.r : { method: 'D', d1: m.d1, d2: m.d2 }) : null, big = !!k && k.done < 4;
  return { shape: { ...(k && !big ? k.e : shape), ...(m.w > 0 ? { w: m.w } : {}) }, big };
}
function addRectangle(c, shape) {
  const r = dressed(c, shape);
  if (r.big) c.print(t('cmd.rectang.corners_large'));
  addFilledShape(c, ent(c, r.shape), 'RECTANG');   // PLAN2D.6: with the fill that was set, one undo step
}
/** RECTANG › Chamfer, Fillet and Width. */
async function askRectMode(c, option) {
  const m = rectModes(c);
  if (option === 'C') {
    const d1 = await c.distance(t('cmd.rectang.chamfer1'), { default: m.d1 }), d2 = await c.distance(t('cmd.rectang.chamfer2'), { default: d1 });
    Object.assign(m, { d1, d2, r: 0 });
  } else if (option === 'FI') Object.assign(m, { r: await c.distance(t('cmd.rectang.fillet'), { default: m.r }), d1: 0, d2: 0 });
  else m.w = await c.distance(t('cmd.rectang.width'), { default: m.w });
}
/** RECTANG › Area (one side is worked out, less what the corners take away) and Dimensions → { l, w }, or null. */
async function askRectSize(c, area) {
  const E = c.engine, m = rectModes(c), last = E.rectSize || { area: 100, l: 10, w: 10 };
  if (!area) {
    const l = await c.distance(t('cmd.rectang.length'), { default: last.l }), w = await c.distance(t('cmd.rectang.rwidth'), { default: last.w });
    if (!(l > 0 && w > 0)) return null;
    E.rectSize = { ...last, l, w };
    return { l, w };
  }
  const A = await c.number(t('cmd.rectang.area'), { default: last.area });
  if (!(A > 0)) return null;
  const byWidth = kw(await c.keyword(t('cmd.rectang.area_by'), { options: [opt('L', 'Length'), opt('W', 'Width')], default: 'L' }), 'L') === 'W';
  const one = await c.distance(t(byWidth ? 'cmd.rectang.rwidth' : 'cmd.rectang.length'), { default: byWidth ? last.w : last.l });
  if (!(one > 0)) return null;
  const fits = (loss) => { const o = (A + loss) / one, need = m.r > 0 ? 2 * m.r : m.d1 + m.d2; return Math.min(o, one) >= need - 1e-9 ? o : null; };
  const other = fits(m.r > 0 ? (4 - Math.PI) * m.r * m.r : 2 * m.d1 * m.d2) ?? A / one;
  E.rectSize = { area: A, l: byWidth ? other : one, w: byWidth ? one : other };
  return { l: E.rectSize.l, w: E.rectSize.w };
}

def('RECTANG', ['REC', 'RECTANGLE'], async (c) => {
  // PLAN2D.6 / PLAN2D.7: the first corner prompt also takes Fill (as WALL does) and 3Point (length and angle, then width; fill-edit.js)
  let a;
  const m = rectModes(c), modes = [m.r > 0 && t('cmd.rectang.mode.fillet', { v: fmtLen(c, m.r) }), m.d1 > 0 && m.d2 > 0 && t('cmd.rectang.mode.chamfer', { v: fmtLen(c, m.d1) + ' × ' + fmtLen(c, m.d2) }), m.w > 0 && t('cmd.rectang.mode.width', { v: fmtLen(c, m.w) }), m.turn && t('cmd.rectang.mode.turn', { v: fmt(deg(normAngle(m.turn))) })].filter(Boolean);
  if (modes.length) c.print(t('cmd.rectang.modes', { list: modes.join(', ') }));
  for (;;) {
    a = await c.point(t('cmd.area.first'), { options: [opt('C', 'Chamfer'), fillOption(), opt('FI', 'FIllet'), rect3Option(), opt('S', 'Square'), opt('W', 'Width')] });
    if (a.option === 'F') { await askFillStyle(c); continue; }
    if (a.option === 'C' || a.option === 'FI' || a.option === 'W') { await askRectMode(c, a.option); continue; }
    break;
  }
  if (a.option === 'S') return squareFromCorner(c);
  if (a.option === '3P') {
    const first = await c.point(t('cmd.area.first'));
    const shape = await rect3(c, first, (s) => dressed(c, s).shape);
    if (shape) addRectangle(c, shape);
    return;
  }
  const ua = activeUcs(c.doc)?.ang || 0;   // its sides follow the UCS (m-2451)
  let size = null;   // Dimensions: the point only says which way it goes
  for (;;) {
    const ang = ua + m.turn, far = (p) => {
      if (!size) return p;
      const [x, y] = spans(a, p, ang), l = x < 0 ? -size.l : size.l, w = y < 0 ? -size.w : size.w;
      return { x: a.x + l * Math.cos(ang) - w * Math.sin(ang), y: a.y + l * Math.sin(ang) + w * Math.cos(ang) };
    };
    c.preview((cur) => [dressed(c, rect(a, far(cur), ang)).shape]);
    let b = await c.point(t('cmd.rectang.specify_other_corner_point'), { base: a, options: [opt('A', 'Area'), opt('D', 'Dimensions'), opt('R', 'Rotation')] });
    if (b.option === 'R') { m.turn = await c.angle(t('cmd.rectang.turn'), { default: ang, ucs: true }) - ua; continue; }
    if (b.option) {
      c.preview(null);
      const s = await askRectSize(c, b.option === 'A');
      if (!s) { c.print(t('cmd.rectang.rectangle_needs_width_height')); continue; }
      size = s;
      if (b.option === 'D') continue;
      b = polar(a, ang + Math.PI / 4, 1);   // an area is complete: it goes to the right and up
    }
    b = far(b);
    if (spans(a, b, ang).some((v) => Math.abs(v) < 1e-12)) { c.print(t('cmd.rectang.rectangle_needs_width_height')); return; }
    addRectangle(c, rect(a, b, ang));
    return;
  }
}, { helpKey: 'cmd.rectang.closed_polyline_two_corners' });

/** MW.225: a regular polygon on the side a → b, counterclockwise from a to b (it lies to the left of that direction); null when a = b. */
function edgePolygon(a, b, sides) {
  const len = dist(a, b);
  if (!(len > 1e-12)) return null;
  const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len, apothem = len / 2 / Math.tan(Math.PI / sides), R = len / 2 / Math.sin(Math.PI / sides);
  const o = { x: (a.x + b.x) / 2 - dy * apothem, y: (a.y + b.y) / 2 + dx * apothem }, a0 = Math.atan2(a.y - o.y, a.x - o.x);
  const pts = Array.from({ length: sides }, (_, i) => ({ ...(i === 0 ? { x: a.x, y: a.y } : i === 1 ? { x: b.x, y: b.y } : polar(o, a0 + i * TAU / sides, R)), b: 0 }));
  return { type: 'poly', closed: true, pts };
}

/** The inner radius a star starts with: where the sides of the regular star polygon {n/2} cross (n ≥ 5), else half the outer. */
function starInnerRadius(n, outer) { return n >= 5 ? outer * Math.cos(2 * Math.PI / n) / Math.cos(Math.PI / n) : outer / 2; }

/** A star of n points as one closed polyline of 2n vertices, a tip at angle `tip`. */
function starShape(center, n, outer, inner, tip) {
  return { type: 'poly', closed: true, pts: Array.from({ length: 2 * n }, (_, i) => ({ ...polar(center, tip + i * Math.PI / n, i % 2 ? inner : outer), b: 0 })) };
}

async function edgeCommand(c, sides) {
  const a = await c.point(t('cmd.polygon.edge_first'));
  c.preview((cur) => { const s = edgePolygon(a, cur, sides); return s ? [s] : []; });
  const b = await c.point(t('cmd.polygon.edge_second'), { base: a });
  const shape = edgePolygon(a, b, sides);
  if (!shape) { c.print(t('cmd.polygon.edge_zero')); return; }
  c.add(ent(c, shape));
}

async function starCommand(c, sides) {
  if (sides > 512) { c.print(t('cmd.polygon.star_range')); return; }
  const center = await c.point(t('cmd.polygon.star_center'));
  c.preview((cur) => { const r = dist(center, cur); return r > 1e-12 ? [starShape(center, sides, r, starInnerRadius(sides, r), angleOf(center, cur))] : []; });
  // a point sets the size and where one tip is; a typed radius alone puts a tip straight up (in the UCS)
  const p = await c.point(t('cmd.polygon.star_outer'), { base: center, accept: (typed) => { const r = readLength(typed, c.doc.meta.lunits, c.doc.meta.units); return r.ok && r.value > 0 ? r.value : null; } });
  const typed = p.option === '_typed';
  const outer = typed ? p.value : dist(center, p), tip = typed ? Math.PI / 2 + (activeUcs(c.doc)?.ang || 0) : angleOf(center, p);
  if (!(outer > 1e-12)) { c.print(t('cmd.polygon.star_zero')); return; }
  c.preview((cur) => { const r = dist(center, cur); return r > 1e-12 ? [starShape(center, sides, outer, r, tip)] : []; });
  const inner = await c.distance(t('cmd.polygon.star_inner'), { base: center, default: starInnerRadius(sides, outer) });
  if (!(inner > 1e-12)) { c.print(t('cmd.polygon.star_zero')); return; }
  c.add(ent(c, starShape(center, sides, outer, inner, tip)));
}

def('POLYGON', ['POL'], async (c) => {
  const n = await c.number(t('cmd.polygon.enter_number_sides'), { default: c.engine.lastSides || 4 });
  const sides = Math.round(n);
  if (!(sides >= 3 && sides <= 1024)) { c.print(t('cmd.polygon.requires_whole_number_3')); return; }
  c.engine.lastSides = sides;
  const center = await c.point(t('cmd.polygon.specify_center_polygon'), { options: [opt('E', 'Edge'), opt('S', 'Star')] });
  if (center.option === 'E') return edgeCommand(c, sides);
  if (center.option === 'S') return starCommand(c, sides);
  const k = await c.keyword(t('cmd.mea.option'), { options: [opt('I', t('cmd.polygon.inscribed_circle')), opt('C', t('cmd.polygon.circumscribed_about_circle'))], default: c.engine.lastPolyMode || 'I' });
  const mode = (k && k.option) || (typeof k === 'string' ? k : 'I');
  c.engine.lastPolyMode = mode;
  // FX.529 (Imtaar 2026-11-20): the bottom side is always horizontal, as WALLPOLY (FX.389); the radius point only sets the size.
  // It used to turn the polygon to follow the point, so a clicked radius gave a tilted polygon.
  const make = (cur) => {
    const r = dist(center, cur);
    const R = mode === 'C' ? r / Math.cos(Math.PI / sides) : r, a0 = -Math.PI / 2 - Math.PI / sides + (activeUcs(c.doc)?.ang || 0);   // level in the UCS (m-2451)
    return { type: 'poly', closed: true, pts: Array.from({ length: sides }, (_, i) => ({ ...polar(center, a0 + i * TAU / sides, R), b: 0 })) };
  };
  c.preview((cur) => [make(cur)]);
  const p = await c.point(t('cmd.circle.specify_radius_circle'), { base: center, radial: true });
  c.add(ent(c, make(p)));
}, { helpKey: 'cmd.polygon.regular_polygon' });

def('ELLIPSE', ['EL'], async (c) => {
  const a = await c.point(t('cmd.ellipse.specify_axis_endpoint_ellipse'), { options: [opt('C', 'Center'), ...(isoState.on ? [opt('I', 'Isocircle')] : [])] });   // ORS.10
  if (a.option === 'I') return lookup('_ISOCIRCLE')?.fn(c);   // ORS.10: a circle on the current isometric plane (isodraft-cmd.js)
  let center, major;
  if (a.option === 'C') {
    center = await c.point(t('cmd.ellipse.specify_center_ellipse'));
    const e = await c.point(t('cmd.ellipse.specify_endpoint_axis'), { base: center });
    major = { x: e.x - center.x, y: e.y - center.y };
  } else {
    const b = await c.point(t('cmd.ellipse.specify_other_endpoint_axis'), { base: a });
    center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    major = { x: b.x - center.x, y: b.y - center.y };
  }
  const L = Math.hypot(major.x, major.y);
  if (L < 1e-12) return;
  const make = (half) => ({ type: 'ellipse', cx: center.x, cy: center.y, mx: major.x, my: major.y, ratio: Math.min(Math.max(half / L, 1e-6), 1), t0: 0, t1: TAU });
  c.preview((cur) => [make(Math.abs(((cur.x - center.x) * -major.y + (cur.y - center.y) * major.x) / L))]);
  const d = await c.distance(t('cmd.ellipse.specify_distance_other_axis'), { base: center });
  if (!d) return;
  if (d > L) {   // the other axis is the longer one: swap so the ratio stays ≤ 1
    const u = { x: -major.y / L * d, y: major.x / L * d };
    c.add(ent(c, { type: 'ellipse', cx: center.x, cy: center.y, mx: u.x, my: u.y, ratio: L / d, t0: 0, t1: TAU }));
  } else c.add(ent(c, make(d)));
}, { helpKey: 'cmd.ellipse.axis_endpoints_other_half' });

def('POINT', ['PO'], async (c) => {
  for (;;) {
    const p = await c.point(t('cmd.point.specify_point'), { none: true });
    if (!p) return;
    c.add(ent(c, { type: 'point', x: p.x, y: p.y, ...zOf('z', p.z) }));
  }
}, { helpKey: 'cmd.point.point_objects' });

def('TEXT', ['DT', 'DTEXT'], async (c) => {
  const p = await c.point(t('cmd.attdef.at'), { options: [opt('J', 'Justify')] });
  let ha = 'left', va = 'baseline', at = p;
  if (p.option === 'J') {
    // the nine corners and middles (TL … BR, as MTEXT's) besides Left, Center, Right and Middle on the baseline line
    const j = await c.keyword(t('cmd.mea.option'), { options: [opt('L', 'Left'), opt('C', 'Center'), opt('R', 'Right'), opt('M', 'Middle'), ...Object.keys(MTEXT_JUST).map((key) => opt(key, key))], default: 'L' });
    const k = String(j?.option || 'L').toUpperCase();
    [ha, va] = MTEXT_JUST[k] || [{ C: 'center', R: 'right', M: 'center' }[k] || 'left', k === 'M' ? 'middle' : 'baseline'];
    at = await c.point(t('cmd.text.specify_insertion_point_text'));
  }
  const sty = TS.newTextProps(c.doc), fixed = TS.fixedHeight(c.doc);   // MW.568: on paper when the style is annotative   // 0.9 FX.92: the current text style
  const h = fixed || await c.distance(t('cmd.mtext.height'), { base: at, default: c.doc.current.textHeight });
  if (!h) return;
  c.doc.current.textHeight = h;
  const rot = await c.angle(t('cmd.attdef.rot'), { base: at, default: activeUcs(c.doc)?.ang || 0, ucs: true });   // new text runs along the UCS (DR.8)
  let y = 0;
  for (;;) {
    const line = await c.string(t('cmd.text.enter_text'));
    if (!line) return;
    const pos = polar(at, (rot || 0) - Math.PI / 2, y);
    c.add(ent(c, { type: 'text', x: pos.x, y: pos.y, h, rot: normAngle(rot || 0), s: line, ha, va, wf: 1, ...sty }));
    y += h * 1.667;   // DTEXT line spacing
  }
}, { helpKey: 'cmd.text.help' });

// ---- HATCH: solid fills and the standard patterns (hatch.js) ----

def('HATCH', ['H', 'BH', 'BHATCH', '-HATCH'], async (c) => {
  const E = c.engine;
  E.hatch ??= { pattern: 'ANSI31', scale: 1, angle: 0 };
  E.hatchLib ??= new Map();   // patterns read from .pat files this session: NAME → { description, lines }
  const S = E.hatch;
  const label = () => (S.pattern === 'SOLID' ? t('cmd.hatch.solid') : S.pattern + ', ' + t('cmd.hatch.scaleangle', { scale: fmt(S.scale), angle: fmt(deg(S.angle)) }));
  c.print(t('cmd.hatch.current', { what: label() }));
  const picks = [];   // [{ loops }] — every area picked or object selected, one hatch at the end
  const make = (loops) => ({ ...withPanel(S.pattern === 'GRADIENT' ? withGradient(ent(c, { type: 'hatch', loops, solid: true }), S.grad) : makePlain(loops)), ...(S.own || {}) });   // ORS.7: a gradient fill (hatch-gradient.js); MW.238: S.own = a tool palette's layer and colour, over the panel's
  // the Hatch panel's settings (hatch-panel.js): colour and transparency (absent: the current ones), islands, the pattern's origin
  const withPanel = (h) => {
    const o = { ...h };
    if (S.color !== undefined) o.color = S.color;
    if (S.tr !== undefined) { if (S.tr > 0) o.tr = S.tr; else delete o.tr; }
    if (S.island) o.island = S.island;
    if (Number.isFinite(S.ox) && Number.isFinite(S.oy) && !o.solid) { o.ox = S.ox; o.oy = S.oy; }
    return o;
  };
  const makePlain = (loops) => ({ ...ent(c, { type: 'hatch', loops, solid: S.pattern === 'SOLID' }), ...(S.pattern === 'SOLID' ? {} : { pattern: S.pattern, pscale: S.scale, pangle: S.angle, piso: hatchIsMetric({}, c.doc), ...(E.hatchLib.has(S.pattern) ? { patdef: E.hatchLib.get(S.pattern).lines } : {}) }), ...(S.real && S.pattern === realName(S.real) ? { ...realHatchProps(S.real), pangle: S.angle } : {}) });   // PLAN2D.6: brick and timber at real size (sizes, not a scale)
  let panel = null;
  // the hatch drawn on what is picked so far, and while objects are being selected (S) on those too, before Enter ends the selection
  let selecting = false, ver = 0, memoKey = '', memo = [];
  const loopCache = new Map();
  const selSet = () => (selecting && E.waiting?.kind === 'select' && E.waiting.set ? E.waiting.set : null);
  const pending = () => { const set = selSet(), out = []; if (set) for (const id of set) { if (!loopCache.has(id)) loopCache.set(id, loopsOf(c.doc.get(id)) || null); const l = loopCache.get(id); if (l) out.push({ loops: l }); } return out; };
  const previewOf = () => {
    const all = [...picks, ...pending()];
    if (!all.length) return [];
    const key = ver + '|' + [...(selSet() || [])].join(',') + '|' + JSON.stringify(S);
    if (key !== memoKey) { memoKey = key; memo = S.separate ? all.map((p) => make(p.loops)) : [make(all.flatMap((p) => p.loops))]; }   // one hatch built per change, not per pointer move
    return memo;
  };
  const show = () => { panel?.update(); c.preview(previewOf); };
  if (c.host.hatchPanel && !String(E.invoked || '').startsWith('-')) panel = c.host.hatchPanel({ engine: E, refresh: () => show(), count: () => picks.length });
  let kept = false;
  try {
    for (;;) {
      show();
      const p = await c.point(t('cmd.hatch.pick'), { none: true, options: [opt('S', t('opt.selectobjects')), opt('P', t('opt.pattern')), { key: 'F', label: t('opt.patfile'), en: 'patFile' }, opt('SC', t('opt.scale')), opt('A', t('opt.angle')), { key: 'AS', label: t('plan2d.opt.assoc'), en: 'ASsociative' }, { key: 'G', label: t('gradient.opt.gradient'), en: 'Gradient' } /* ORS.7 */, { key: 'RS', label: t('sfill.opt.real'), en: 'RealSize' } /* PLAN2D.6 */, ...(c.host.hatchLibrary ? [{ key: 'LB', label: t('hatchlib.opt'), en: 'LiBrary' }] : []) /* sg-2172 */,{ key: 'O', label: t('cmd.hatch.opt.origin'), en: 'Origin' }, ...(picks.length ? [opt('U', t('opt.undo'))] : [])] });
      if (!p) break;
      if (p.option === 'U') { picks.pop(); ver++; continue; }
      if (p.option === 'O') { c.preview(null); const q = await c.point(t('cmd.hatch.origin'), { none: true }); if (q && Number.isFinite(q.x)) { S.ox = q.x; S.oy = q.y; } continue; }   // the pattern's origin (AutoCAD's Set Origin)
      if (p.option === 'G') { c.preview(null); S.grad = await askGradient(c, S.grad); S.pattern = 'GRADIENT'; continue; }   // ORS.7
      if (p.option === 'LB') { c.preview(null); if (c.host.hatchLibrary) { await c.host.hatchLibrary({ engine: c.engine }); c.print(t('cmd.hatch.current', { what: label() })); } else c.print(t('hatchlib.unavailable')); continue; }   // sg-2172: pick the pattern from pictures without leaving HATCH
      if (p.option === 'RS') { c.preview(null); await askRealHatch(c, S); continue; }   // PLAN2D.6
      if (p.option === 'AS') { S.assoc = S.assoc === false; c.print(t(S.assoc ? 'plan2d.hatch.assoc.on' : 'plan2d.hatch.assoc.off')); continue; }
      if (p.option === 'F') {
        if (!c.host.pickText) { c.print(t('cmd.hatch.pat.nofile')); continue; }
        const file = await c.host.pickText({ accept: '.pat' });
        if (!file) continue;
        const r = parsePat(file.text);
        if (!r.patterns.length) { c.print(t('cmd.hatch.pat.none', { name: file.name })); continue; }
        for (const q of r.patterns) E.hatchLib.set(q.name, { description: q.description, lines: q.lines });
        if (r.skipped) c.print(t('cmd.hatch.pat.skipped', { n: r.skipped }));
        c.print(t('cmd.hatch.pat.loaded', { n: r.patterns.length, name: file.name }));
        let pick = r.patterns[0].name;
        if (r.patterns.length > 1) {
          c.print(r.patterns.map((q) => q.name + (q.description ? ' — ' + q.description : '')).join('\n'));
          for (;;) {
            const v = (await c.string(t('cmd.hatch.pat.which'), { default: pick })).trim().toUpperCase();
            if (!v || E.hatchLib.has(v)) { if (v) pick = v; break; }
            c.print(t('cmd.hatch.unknown', { name: v }));
          }
        }
        S.pattern = pick;
        c.print(t('cmd.hatch.current', { what: label() }));
        continue;
      }
      if (p.option === 'P') {
        for (;;) {
          const v = (await c.string(t('cmd.hatch.pattern'), { default: S.pattern })).trim().toUpperCase();
          if (!v) break;
          if (v === '?') { c.print(['SOLID', ...patternNames(), ...[...E.hatchLib.keys()].filter((n) => !PATTERNS[n])].map((n) => n + ' — ' + (E.hatchLib.has(n) ? (E.hatchLib.get(n).description || t('cmd.hatch.pat.fromfile')) : PATTERNS[n] ? t('hatch.pat.' + n.toLowerCase()) : t('cmd.hatch.solid'))).join('\n')); continue; }
          if (v === 'SOLID' || v === 'S' || PATTERNS[v] || E.hatchLib.has(v)) { S.pattern = v === 'S' ? 'SOLID' : v; break; }
          c.print(t('cmd.hatch.unknown', { name: v }));
        }
        if (String(E.invoked || '').startsWith('-') && S.pattern !== 'SOLID' && S.pattern !== 'GRADIENT') {   // s-3259: -HATCH P name scale angle
          const s = await c.number(t('cmd.hatch.scale'), { default: S.scale }); if (s > 0) S.scale = s;
          const a = await c.angle(t('cmd.hatch.angle'), { default: S.angle, ucs: true }); S.angle = normAngle(a || 0);
        }
        continue;
      }
      if (p.option === 'SC') { const v = await c.number(t('cmd.hatch.scale'), { default: S.scale }); if (v > 0) S.scale = v; continue; }
      if (p.option === 'A') { const v = await c.angle(t('cmd.hatch.angle'), { default: S.angle, ucs: true }); S.angle = normAngle(v || 0); continue; }
      if (p.option === 'S') {
        panel?.mode('select');
        selecting = true; loopCache.clear(); show();
        let seen = '';
        const tick = setInterval(() => {   // a click adds an object without moving the pointer: draw it then
          const k = [...(selSet() || [])].join(',');
          if (k !== seen && E.previewFn === previewOf) { seen = k; c.host.preview(previewOf()); }
        }, 120);
        let ids;
        try { ids = await c.select(t('cmd.hatch.select'), { fresh: true }); } finally { clearInterval(tick); selecting = false; panel?.mode('pick'); }
        const loops = [];
        let skipped = 0;
        for (const id of ids) { const l = loopsOf(c.doc.get(id)); if (l) loops.push(...l); else skipped++; }
        if (skipped) c.print(t('cmd.hatch.notclosed', { n: skipped }));
        if (loops.length) { for (const id of ids) { const l = loopsOf(c.doc.get(id)); if (l) picks.push({ loops: l, ids: [id] }); } ver++; }   // one area per object: "One hatch per area" and Undo take them one by one
        continue;
      }
      const within = c.host.viewExtents?.() || null;
      const r = boundaryAt(c.doc.all().filter((e) => c.doc.visible(e)), p, c.doc.blocks, { within });
      if (r.error) { c.print(t('cmd.hatch.err.' + r.error)); continue; }
      ver++;
      picks.push({ ...r, seed: { x: p.x, y: p.y }, ids: sourcesOf(c.doc.all().filter((e) => c.doc.visible(e)), r.loops, c.doc.blocks) });   // 0.9 PLAN2D.1: what bounds it
    }
    c.preview(null);
    if (!picks.length) return;
    const groups = S.separate ? picks.map((p) => [p]) : [picks];   // the panel's "One hatch per area"
    const hs = groups.map((g) => make(g.flatMap((p) => p.loops)));
    if (!hs[0].solid && !hatchLines(hs[0], c.doc)) c.print(t('cmd.hatch.dense'));
    c.doc.change('HATCH', () => { hs.forEach((h, i) => { const a = c.doc.add(h); if (S.assoc !== false) linkHatch(c.doc, a, groups[i]); }); });
    kept = true;
  } finally { panel?.close(kept); }
}, { helpKey: 'cmd.hatch.help' });

// ---- STYLE: text styles (0.9 FX.92; textstyles.js) — the dialog, or -STYLE on the command line ----

/**
 * -STYLE answered with a name, the order scripts and routines use: font, height, width factor, oblique angle, backwards, upside down and, for an SHX
 * font (or none: the built-in face stands for txt), vertical. The style is made, or changed with its text, and becomes the current one. What a
 * routine leaves out keeps its value (`rest`); with nothing changed the style and its text stay as they are.
 */
async function textStyleInOrder(c, name) {
  const doc = c.doc, had = TS.styleOf(doc, name), s = had || TS.styleOf(doc, TS.currentName(doc));
  const font = String(await c.string(t('cmd.style.font.ask'), { default: s.font || undefined, rest: true }) ?? '').trim() || s.font || '';
  const first = font.split(',')[0].replace(/^.*[\\/]/, '').trim();
  const h = await c.distance(t('cmd.mtext.height'), { default: s.h, rest: true });
  let wf = null;
  while (!(wf >= 0.1 && wf <= 10) && (wf === null || wf !== s.wf)) {   // a file's style may have a factor past the limits: Enter keeps it
    if (wf !== null) c.print(t('cmd.style.width.range')); wf = await c.number(t('cmd.style.width.ask'), { default: s.wf, rest: true }); }
  const obl = await c.number(t('cmd.style.oblique.ask'), { default: +deg(s.obl).toFixed(8), rest: true });
  const yes = async (key) => kw(await c.keyword(t(key), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: 'N', rest: true }), 'N') === 'Y';
  const turned = [await yes('cmd.style.backwards'), await yes('cmd.style.upside'), (!first || isShapeFont(first)) && await yes('cmd.style.vertical')];
  if (turned.includes(true)) c.print(t('cmd.style.noturn'));
  if (!had) { const r = TS.newStyle(doc, name, TS.currentName(doc)); if (r.error) { c.print(t('tstyle.err.' + r.error)); return; } }
  const patch = { ...(font !== (s.font || '') ? { font: first } : {}), ...(h !== s.h ? { h } : {}), ...(wf !== s.wf ? { wf } : {}), ...(Math.abs(rad(obl) - s.obl) > 1e-9 ? { obl: rad(obl) } : {}) };
  const r = Object.keys(patch).length ? TS.modifyStyle(doc, name, patch) : null, now = TS.setCurrent(doc, name);
  c.print(!had ? t('tstyle.made', { name: now.name }) : r ? t('tstyle.modified', { name: r.name, n: r.n }) : t('tstyle.now_current', { name: now.name }));
}
async function textStyleLine(c) {
  const doc = c.doc;
  const show = () => { for (const r of TS.listStyles(doc)) c.print('  ' + (r.current ? '* ' : '  ') + r.name + '  ' + t('tstyle.summary', { font: r.font || t('tstyle.builtin'), h: r.h ? fmt(r.h) : t('tstyle.ask'), wf: fmt(r.wf), obl: fmt(deg(r.obl)) }) + '  ' + t('tstyle.uses', { n: r.uses })); };
  const fail = (r) => { if (r.error) c.print(t('tstyle.err.' + r.error, { uses: r.uses })); return !r.error; };
  show();
  for (;;) {
    const k = await c.keyword(t('cmd.style.option'), { options: [opt('C', t('cmd.style.current')), opt('N', t('cmd.style.new')), opt('F', t('cmd.style.font')), opt('H', t('opt.height')), opt('W', t('cmd.style.width')), opt('O', t('cmd.style.oblique')), opt('D', t('cmd.style.delete')), opt('L', t('cmd.style.list'))], none: true, accept: (x) => x });
    const o = k?.option;
    if (!o) return;
    if (o === '_typed') { await textStyleInOrder(c, k.value); return; }   // no option: a style's name
    if (o === 'L') { show(); continue; }
    const name = async (prompt, dflt) => (await c.string(prompt, dflt ? { default: dflt } : {})).trim();
    if (o === 'N') { const n = await name(t('cmd.style.name.new')); if (n && fail(TS.newStyle(doc, n, TS.currentName(doc)))) c.print(t('tstyle.made', { name: n })); continue; }
    const n = await name(t('cmd.style.name'), TS.currentName(doc));
    if (!n) continue;
    const s = TS.styleOf(doc, n);
    if (!s) { c.print(t('tstyle.err.missing')); continue; }
    if (o === 'C') { if (fail(TS.setCurrent(doc, n))) c.print(t('tstyle.now_current', { name: n })); continue; }
    if (o === 'D') { if (fail(TS.deleteStyle(doc, n))) c.print(t('tstyle.deleted', { name: n })); continue; }
    let patch = null;
    if (o === 'F') patch = { font: await c.string(t('cmd.style.font.ask'), { default: s.font || 'Arial' }) };
    else if (o === 'H') patch = { h: await c.distance(t('cmd.mtext.height'), { default: s.h }) };
    else if (o === 'W') patch = { wf: await c.number(t('cmd.style.width.ask'), { default: s.wf }) };
    else if (o === 'O') patch = { obl: rad(await c.number(t('cmd.style.oblique.ask'), { default: deg(s.obl) })) };
    const r = TS.modifyStyle(doc, n, patch);
    if (fail(r)) c.print(t('tstyle.modified', { name: r.name, n: r.n }));
  }
}
def('STYLE', ['ST', 'TEXTSTYLE', 'DDSTYLE'], async (c) => {
  if (c.host.textStyleManager) { await c.host.textStyleManager(); return; }
  await textStyleLine(c);
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.style.help' });
def('-STYLE', [], (c) => textStyleLine(c), { noRepeat: true, keepSelection: true, helpKey: 'cmd.style.help' });

// ---- MTEXT (paragraph text) and TEXTEDIT: the browser edits in place (host.editText), else the command line asks ----

const MTEXT_JUST = { TL: ['left', 'top'], TC: ['center', 'top'], TR: ['right', 'top'], ML: ['left', 'middle'], MC: ['center', 'middle'], MR: ['right', 'middle'], BL: ['left', 'bottom'], BC: ['center', 'bottom'], BR: ['right', 'bottom'] };

/**
 * Does the routine, script or button that runs this give the words? In a script a next line that starts with a command is that command, unless
 * an empty line follows it soon, as after words ("Line to be removed").
 */
function wordsGiven(c) {
  const button = !!c.engine.ahead?.button, next = (c.engine.ahead?.() || []).filter((a) => a !== null && a !== undefined), [a, b] = next;
  if (button && (a === '' || a === '\\')) return false;   // an Enter or a pause in a toolbar button is no word: the box opens
  if (!next.length || !(button || c.engine.fromScript) || typeof a !== 'string' || !(lookup(a) || c.engine.variableCommand?.(a))) return next.length > 0;
  if (button) return next.length === 2 && b === '';   // "…;Line;;": the word, and the Enter that ends the text. Anything more is the next command
  return !/^['._]/.test(a) && !/^([@#*]?-?[\d.]+[,<].*|_?(ALL|L|LAST|P|PREVIOUS))$/i.test(String(b)) && next.includes('');
}

/** The text's words: the host's in-place editor, or lines typed at the command line (an empty line ends), as a routine, script or button does. → patch | null */
async function textWords(c, e) {
  const given = wordsGiven(c);
  if (c.host.editText && !given) return c.host.editText(e);
  const lines = [];
  for (;;) {
    const line = await c.string(lines.length ? t('cmd.mtext.more') : t('cmd.mtext.enter'), { raw: true });
    if (!line) break;
    lines.push(line);
  }
  if (!lines.length) return null;
  const s = lines.join('\n');
  if (!given) return { s };
  return { s: plainOf(s), ...(hasFormatting(s) ? { mt: lines.join('\\P') } : {}) };   // the codes of a routine's text: \\P a new line, {\\C1;…} red
}
mleaderHooks.words = textWords;   // MW.1204: LEADER (leader-cmd.js) takes its note through the same entry

/** MW.1206: plain text from the system clipboard → a paragraph text object (current text style and height) that follows the pointer. */
export async function pasteTextObject(c, text) {
  const s = String(text).replace(/\r\n?/g, '\n').replace(/\n+$/, '').slice(0, 65536);
  if (!s.trim()) return false;
  const h = TS.fixedHeight(c.doc) || c.doc.current.textHeight;
  const e = ent(c, { type: 'text', x: 0, y: 0, h, rot: normAngle(activeUcs(c.doc)?.ang || 0), s, ha: 'left', va: 'top', wf: 1, ...TS.newTextProps(c.doc) });
  c.preview((cur) => (cur ? [{ ...e, x: cur.x, y: cur.y }] : []));
  const p = await c.point(t('clipin.text.point'));
  c.preview(null);
  if (!p || p.option) return false;
  c.add({ ...e, x: p.x, y: p.y });
  c.print(t('clipin.text.done', { n: s.split('\n').length }));
  return true;
}

def('MTEXT', ['MT', 'T'], async (c) => {
  const E = c.engine;
  const S = { h: TS.fixedHeight(c.doc) || c.doc.current.textHeight, ls: E.mtextLs ?? 1, rot: normAngle(activeUcs(c.doc)?.ang || 0), just: E.mtextJust || 'TL', width: null };   // along the UCS (DR.8)
  const a = await c.point(t('cmd.mtext.first'));
  const u = () => ({ x: Math.cos(S.rot), y: Math.sin(S.rot) }), n = () => ({ x: -Math.sin(S.rot), y: Math.cos(S.rot) });
  const frame = (b) => {   // the box from corner a to b, in the text's own direction
    const d = { x: b.x - a.x, y: b.y - a.y }, lx = d.x * u().x + d.y * u().y, ly = d.x * n().x + d.y * n().y;
    return { left: Math.min(0, lx), right: Math.max(0, lx), top: Math.max(0, ly), bottom: Math.min(0, ly) };
  };
  const boxPoly = (f) => ({ type: 'poly', closed: true, pts: [[f.left, f.top], [f.right, f.top], [f.right, f.bottom], [f.left, f.bottom]].map(([x, y]) => ({ x: a.x + u().x * x + n().x * y, y: a.y + u().y * x + n().y * y, b: 0 })) });
  let b = null;
  for (;;) {
    c.preview((cur) => [boxPoly(frame(cur))]);
    const p = await c.point(t('cmd.mtext.corner'), { base: a, options: [opt('H', t('opt.height')), opt('J', t('opt.justify')), opt('L', t('opt.linespacing')), opt('R', t('opt.rotation')), opt('W', t('opt.width'))] });
    if (p.option === 'H') { const h = await c.distance(t('cmd.mtext.height'), { base: a, default: S.h }); if (h > 0) S.h = h; continue; }
    if (p.option === 'J') {
      const k = await c.keyword(t('cmd.mtext.just'), { options: Object.keys(MTEXT_JUST).map((key) => opt(key, key)), default: S.just });
      const key = k?.option || k; if (MTEXT_JUST[key]) S.just = E.mtextJust = key; continue;
    }
    if (p.option === 'L') { const f = await c.number(t('cmd.mtext.ls'), { default: S.ls }); if (f >= 0.25 && f <= 4) S.ls = E.mtextLs = f; else c.print(t('cmd.mtext.ls.bad')); continue; }
    if (p.option === 'R') { const r = await c.angle(t('cmd.mtext.rot'), { base: a, default: S.rot, ucs: true }); S.rot = normAngle(r || 0); continue; }
    if (p.option === 'W') { const w = await c.distance(t('cmd.mtext.width'), { base: a, default: 0 }); S.width = w || 0; break; }
    b = p; break;
  }
  c.preview(null);
  const [ha, va] = MTEXT_JUST[S.just];
  let at = a, ww = S.width ?? 0;
  if (b) {
    const f = frame(b);
    ww = f.right - f.left;
    const lx = ha === 'left' ? f.left : ha === 'right' ? f.right : (f.left + f.right) / 2;
    const ly = va === 'top' ? f.top : va === 'bottom' ? f.bottom : (f.top + f.bottom) / 2;
    at = { x: a.x + u().x * lx + n().x * ly, y: a.y + u().y * lx + n().y * ly };
  }
  const e = ent(c, { type: 'text', x: at.x, y: at.y, h: S.h, rot: S.rot, s: '', ha, va, wf: 1, ...TS.newTextProps(c.doc), ...(ww > 1e-9 ? { ww } : {}), ...(S.ls !== 1 ? { ls: S.ls } : {}) });
  const r = await textWords(c, e);
  if (!r || !String(r.s ?? '').trim()) { c.print(t('cmd.mtext.empty')); return; }
  const made = { ...e, ...r };
  if (!(made.ww > 1e-9)) delete made.ww;
  if (!made.ls || made.ls === 1) delete made.ls;
  if (!made.mt) delete made.mt;
  c.doc.current.textHeight = made.h;
  c.add(made);
}, { helpKey: 'cmd.mtext.help' });

// ---- REVCLOUD: revision clouds ----

def('REVCLOUD', ['RC'], async (c) => {
  const E = c.engine;
  E.revcloud ??= { type: 'R' };
  const S = { get type() { return E.revcloud.type; }, set type(v) { E.revcloud.type = v; }, get arc() { return revcloudArc(c.doc); } };   // MW.230: the length is the drawing's own (revcloud-scale.js)
  const types = { R: 'opt.rectangular', P: 'opt.polygonal', F: 'opt.freehand' };
  const say = () => {
    const k = revcloudSetting(c.doc), n = revcloudRatio(c.doc);
    const arc = k.scale === 'a' ? t('cmd.rc.paperarc', { mm: fmt(k.paper), arc: fmtLen(c, S.arc), n: ratioName(n >= 1 ? 1 : 1 / n, n >= 1 ? n : 1) }) : fmtLen(c, S.arc);
    c.print(t('cmd.rc.now', { arc, type: t(types[S.type]) }) + '   ' + t('cmd.rc.scalenow', { scale: t(k.scale === 'a' ? 'cmd.rc.anno' : 'cmd.rc.fixed') }));
  };
  say();
  const cloud = (pts, closed, reverse = false) => ({ ...ent(c, { layer: layerForNew(c.doc, 'cloud'), ...revcloud(pts, closed, S.arc, reverse) }) });
  for (;;) {
    const p = await c.point(t('cmd.rc.first'), { options: [opt('A', t('opt.arclength')), opt('O', t('opt.object')), opt('R', t('opt.rectangular')), opt('P', t('opt.polygonal')), opt('F', t('opt.freehand')), opt('S', t('cmd.rc.opt.scale'))] });
    if (p.option === 'A') {
      const k = revcloudSetting(c.doc);
      if (k.scale === 'a') { const v = await c.number(t('cmd.rc.arcpaper'), { default: k.paper }); if (v > 0) setRevcloud(c.doc, { paper: v }); }
      else { const v = await c.distance(t('cmd.rc.arc'), { default: k.arc }); if (v > 0) setRevcloud(c.doc, { arc: v }); }
      continue;
    }
    if (p.option === 'S') {
      const cur = revcloudSetting(c.doc).scale === 'a' ? 'AN' : 'FI';
      const r = await c.keyword(t('cmd.rc.scaleask'), { options: [opt('FI', t('cmd.rc.opt.fixed')), opt('AN', t('cmd.rc.opt.anno'))], default: cur });
      const k = String(typeof r === 'string' ? r : r?.option || '').toUpperCase();
      if (k === 'FI' || k === 'AN') setRevcloud(c.doc, { scale: k === 'AN' ? 'a' : 'f' });
      say();
      continue;
    }
    if (p.option === 'R' || p.option === 'P' || p.option === 'F') { S.type = p.option; say(); continue; }
    if (p.option === 'O') {
      for (;;) {
        const pick = await c.entity(t('cmd.rc.object'));
        const e = c.doc.get(pick.id);
        const path = pathOf(e);
        if (!path || !c.doc.editable(e)) { c.print(t('cmd.rc.notobject')); continue; }
        c.host.setSelection(new Set([e.id]));
        const k = await c.keyword(t('cmd.rc.reverse'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: 'N' });
        c.host.setSelection(new Set());
        const made = { ...revcloud(path.pts, path.closed, S.arc, (k?.option || k) === 'Y'), layer: e.layer, ...colorFields(e) };
        c.doc.change('REVCLOUD', () => { c.doc.remove(e.id); c.doc.add(made); });   // as AutoCAD: the object becomes the cloud
        c.print(t('cmd.rc.done'));
        return;
      }
    }
    if (S.type === 'R') {
      const ua = activeUcs(c.doc)?.ang || 0, flat = (q) => spans(p, q, ua).some((v) => Math.abs(v) < 1e-9);
      c.preview((cur) => (flat(cur) ? [rect(p, cur, ua)] : [cloud(rect(p, cur, ua).pts, true)]));
      const q = await c.point(t('cmd.rc.corner'), { base: p });
      c.preview(null);
      if (flat(q)) { c.print(t('cmd.rc.flat')); return; }
      c.add(cloud(rect(p, q, ua).pts, true));
    } else if (S.type === 'P') {
      const pts = [P(p)];
      for (;;) {
        c.preview((cur) => (pts.length >= 2 ? [cloud([...pts, P(cur)], true)] : [{ type: 'line', x1: pts[0].x, y1: pts[0].y, x2: cur.x, y2: cur.y }]));
        const q = await c.point(t('cmd.rc.next'), { base: pts[pts.length - 1], none: true, options: pts.length > 1 ? [opt('U', t('opt.undo'))] : [] });
        if (!q) break;
        if (q.option === 'U') { pts.pop(); continue; }
        if (dist(q, pts[pts.length - 1]) > 1e-12) pts.push(P(q));
      }
      c.preview(null);
      if (pts.length < 3) { c.print(t('cmd.area.few')); return; }
      c.add(cloud(pts, true));
    } else {
      // freehand: the path follows the pointer; a point is taken every arc length
      const pts = [P(p)];
      c.preview((cur) => {
        if (dist(cur, pts[pts.length - 1]) >= S.arc) pts.push(P(cur));
        return pts.length >= 2 ? [cloud([...pts, P(cur)], false)] : [];
      });
      const q = await c.point(t('cmd.rc.freehand'), { none: true });
      c.preview(null);
      if (q) pts.push(P(q));
      if (pts.length < 3) { c.print(t('cmd.rc.short')); return; }
      c.add(cloud(pts, true));   // as AutoCAD, a freehand cloud closes back to its start
    }
    c.print(t('cmd.rc.done'));
    return;
  }
}, { helpKey: 'cmd.rc.help' });

// ---- MLEADER: an arrowhead, a leader, a landing and paragraph text, as one object (leader.js) ----

def('MLEADER', ['MLD', 'MLEAD'], async (c) => {
  const E = c.engine, dim = c.doc.current.dim, k = dim.scale || 1;
  E.mleader ??= {};
  const ms = mlStyleNow(c.doc), typed = new Set();   // MW.1204: the current multileader style (null = Standard, today's sizes)
  const st = ms ? { asz: ms.asz, dogleg: ms.land ? ms.dogleg : 0, gap: ms.gap, ...(ms.arrow ? { arrow: ms.arrow } : {}) } : { asz: E.mleader.asz ?? dim.asz * k, dogleg: E.mleader.dogleg ?? dim.asz * k, gap: (dim.gap ?? 0.625) * k };
  let tip, blockName = ms?.content === 'block' && ms.block && c.doc.blocks.has(ms.block) ? ms.block : null;   // ORS.15: blockName = a block as the content instead of text
  let asFrame = false;   // MW.1342: a feature control frame as the content
  for (;;) {
    const p = await c.point(t('cmd.mld.tip'), { options: [opt('A', t('opt.arrowsize')), opt('L', t('opt.landing')), ...(mleaderHooks.ask ? [opt('B', 'Block')] : []), ...(tolHooks.content ? [opt('T', t('cmd.tol.option'))] : [])] });
    if (p.option === 'T') { asFrame = true; blockName = null; c.print(t('cmd.tol.leader.on')); continue; }
    if (p.option === 'B') { blockName = await mleaderHooks.ask(c); continue; }   // ORS.15
    if (p.option === 'A') { const v = await c.distance(t('cmd.mld.asz'), { default: st.asz }); if (v >= 0) { st.asz = E.mleader.asz = v; typed.add('st.asz'); } continue; }
    if (p.option === 'L') { const v = await c.distance(t('cmd.mld.dogleg'), { default: st.dogleg }); if (v >= 0) { st.dogleg = E.mleader.dogleg = v; typed.add('st.dogleg'); } continue; }
    tip = p; break;
  }
  const make = (to) => ({ ...ent(c, { type: 'mleader', pts: [P(tip), P(to)], dir: to.x >= tip.x ? 1 : -1, s: '', h: ms ? ms.h : dim.txt * k, st: { ...st }, ...(ms ? { mls: ms.name, ...(typed.size ? { ov: [...typed] } : {}), ...(ms.color !== null ? { color: ms.color } : {}), ...(ms.lt ? { lt: ms.lt } : {}), ...(ms.lw !== null ? { lw: ms.lw } : {}), ...(ms.tstyle && !/^standard$/i.test(ms.tstyle) ? { tst: ms.tstyle } : {}) } : {}) }) });
  c.preview((cur) => (dist(tip, cur) > 1e-12 ? [make(cur)] : []));
  const land = await c.point(t('cmd.mld.landing'), { base: tip });
  c.preview(null);
  if (dist(tip, land) < 1e-12) { c.print(t('cmd.mld.same')); return; }
  const e = make(land);
  if (asFrame) { const tol = await tolHooks.content(c); c.add(tol ? { ...e, tol } : e); return; }   // MW.1342
  if (blockName) { const blk = await mleaderHooks.blockFor(c, e, blockName); if (blk) { c.add({ ...e, blk }); return; } }   // ORS.15: block content
  if (ms?.content === 'none') { c.add(e); return; }   // MW.1204: a style with no content
  const textPart = leaderGeometry({ ...e, s: ' ' }).find((x) => x.type === 'text');
  const r = await textWords(c, { ...textPart, s: '', layer: e.layer, color: e.color });
  const made = { ...e, ...(r ? { s: String(r.s ?? ''), h: r.h > 0 ? r.h : e.h, ...(r.ww > 0 ? { ww: r.ww } : {}), ...(r.ls && r.ls !== 1 ? { ls: r.ls } : {}) } : {}) };
  c.add(made);
  if (!String(made.s).trim()) c.print(t('cmd.mld.notext'));
}, { helpKey: 'cmd.mld.help' });

def('TEXTEDIT', ['ED', 'DDEDIT', 'MTEDIT'], async (c) => {
  const pre = [...c.host.selection].map((id) => c.doc.get(id)).filter((e) => (e?.type === 'text' || e?.type === 'mleader' || e?.type === 'tolerance') && c.doc.editable(e));
  const once = pre.length > 0;   // started on selected text (a double-click): edit that, then end
  c.host.setSelection(new Set());
  for (;;) {
    if (once && !pre.length) return;
    let e = pre.shift();
    if (!e) {
      const pick = await c.entity(t('cmd.textedit.pick'), { none: true });
      if (!pick) return;
      e = c.doc.get(pick.id);
      if (e.type !== 'text' && e.type !== 'mleader' && e.type !== 'tolerance') { c.print(t('cmd.textedit.only')); continue; }
    }
    c.host.setSelection(new Set([e.id]));
    if (e.type === 'tolerance' || e.tol) { await tolHooks.edit?.(c, e); c.host.setSelection(new Set()); continue; }   // MW.1342: a frame opens the Tolerance dialog
    // a multileader's text is edited as the text it draws
    const asText = e.type === 'mleader' ? { ...(leaderGeometry({ ...e, s: e.s || ' ' }).find((x) => x.type === 'text') || {}), s: e.s || '', layer: e.layer, color: e.color } : e;
    const r = c.host.editText ? await c.host.editText(asText) : await (async () => { const v = await c.string(t('cmd.textedit.enter'), { default: e.s, raw: true }); return v === '' || v === e.s ? null : { s: v }; })();
    if (r && e.type === 'mleader') { delete r.ha; delete r.va; }   // its text's place follows the landing
    c.host.setSelection(new Set());
    if (r && String(r.s ?? '').trim()) {
      const cur = c.doc.get(e.id);
      const next = e.type === 'text' ? ('mt' in r ? { ...cur, ...r } : withPlain(cur, { ...cur, ...r })) : { ...cur, ...r };   // the formatting codes stay (mtext.js); the formatted editor returns its own
      if (!next.mt) delete next.mt;
      if (!(next.ww > 1e-9)) delete next.ww;
      if (!next.ls || next.ls === 1) delete next.ls;
      c.doc.change('TEXTEDIT', () => c.doc.update(e.id, next));
    }
  }
}, { helpKey: 'cmd.textedit.help' });

// ---- modify ----

/** A change that erases: what it takes away, also what goes with the objects themselves, is kept for OOPS (oops-cmd.js). */
function erasing(doc, label, fn) {
  const last = doc.undoStack[doc.undoStack.length - 1], map = doc.space, out = doc.change(label, fn), step = doc.undoStack[doc.undoStack.length - 1];
  const gone = step && step !== last ? step.ops.filter((op) => op.map === map && op.before && !op.after && !map.has(op.id)) : [];
  // the block of a table or an array goes in the same step
  if (gone.length) doc.erased = { map, gone, blocks: step.ops.filter((op) => op.block !== undefined && op.before && !op.after).map((op) => op.before) };
  return out;
}

def('ERASE', ['E', 'DELETE'], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  erasing(c.doc, 'ERASE', () => { for (const id of ids) c.doc.remove(id); });
  c.host.setSelection(new Set());
  c.print(ids.size + ' erased');
}, { helpKey: 'cmd.erase.remove_objects' });

async function moveLike(c, copy) {
  const ids = await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  // mOde and Multiple: what routines and scripts write; COPY goes on making copies, unless mOde says Single
  const modes = copy && c.engine.ahead ? [{ key: 'M', label: 'Multiple', hidden: true }, { key: 'O', label: 'mOde', hidden: true }] : [];
  let b, once = false;
  for (;;) {
    b = await c.point(t('cmd.stretch.base'), { options: [opt('D', 'Displacement'), ...modes] });
    if (b.option === 'O') once = kw(await c.keyword(t('cmd.copy.mode'), { options: [{ key: 'S', label: 'Single' }, { key: 'M', label: 'Multiple' }], default: 'M' }), 'M') === 'S';   // not opt(): the Option letters list keeps M for Measure
    else if (b.option !== 'M') break;
  }
  let base = b;
  if (b.option === 'D') {
    const d = await c.point(t('cmd.stretch.disp'));
    apply(c, src, mTranslate(d.x, d.y), copy);
    return;
  }
  for (;;) {
    const solve = {};   // MW.530: this pick's solve state (warm start, timing)
    c.preview((cur) => [...followed(c, src.map((e) => ({ id: e.id, entity: txEntity(e, mTranslate(cur.x - base.x, cur.y - base.y)) })), solve, copy), ...moveAids(c, src, cur, base)]);   // PLAN2D.7: distance to the nearest parallel wall
    const p = await c.point(t('cmd.mea.p2'), { base, none: true, options: copy ? [opt('A', 'Array'), opt('M', 'Measure'), opt('D', 'Divide'), opt('U', 'Undo')] : [] });   // ORS.30: Array; MW.179: Measure, Divide
    if (!p) return;
    if (p.option === 'U') { undoInside(c); continue; }
    if (p.option === 'M' || p.option === 'D') { await copySpaced(c, src, base, p.option === 'D'); continue; }
    if (p.option === 'A') {   // ORS.30: a row of n items (the original is the first); the point is the first copy's place, or with Fit the last one's
      const n = await c.number(t('editdepth.copy.count'), {});
      if (!Number.isInteger(n) || n < 2 || n > COPY_ARRAY_MAX) { c.print(t('editdepth.copy.count_range', { max: COPY_ARRAY_MAX })); continue; }
      let fit = false, q;
      for (;;) {
        c.preview((cur) => copyArrayOffsets(base, cur, n, fit).flatMap((o) => src.map((e) => txEntity(e, mTranslate(o.dx, o.dy)))).slice(0, 2000));
        q = await c.point(t(fit ? 'editdepth.copy.fit_point' : 'editdepth.copy.second'), { base, options: fit ? [] : [opt('F', 'Fit')] });
        if (q.option === 'F') { fit = true; continue; }
        break;
      }
      c.doc.change('COPY', () => { for (const o of copyArrayOffsets(base, q, n, fit)) apply(c, src, mTranslate(o.dx, o.dy), true); });
      if (once) return;
      continue;
    }
    apply(c, src, mTranslate(p.x - base.x, p.y - base.y), copy);
    if (!copy || once) return;
  }
}
/** COPY › Measure (a typed spacing) and Divide (a number of equal parts), both toward an end point (0.13 MW.179). */
async function copySpaced(c, src, base, divide) {
  const max = COPY_ARRAY_MAX - 1;
  const v = divide ? await c.number(t('copyspaced.parts'), {}) : await c.distance(t('copyspaced.spacing'), {});
  if (divide ? !Number.isInteger(v) || v < 2 || v > max : !(v > 0)) { c.print(t(divide ? 'copyspaced.err.parts' : 'copyspaced.err.spacing', { max })); return; }
  let onEnd = true;
  const places = (p) => (divide ? copyDivideOffsets(base, p, v, onEnd) : copyMeasureOffsets(base, p, v));
  for (;;) {
    c.preview((cur) => (places(cur).offsets || []).slice(0, 2000).flatMap((o) => src.map((e) => txEntity(e, mTranslate(o.dx, o.dy)))).slice(0, 2000));
    const q = await c.point(divide ? t('copyspaced.end_divide', { yn: t(onEnd ? 'opt.yes' : 'opt.no') }) : t('copyspaced.end'), { base, options: divide ? [opt('E', 'End')] : [] });
    if (q.option === 'E') { onEnd = kw(await c.keyword(t('copyspaced.onend'), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: onEnd ? 'Y' : 'N' }), onEnd ? 'Y' : 'N') === 'Y'; continue; }
    const r = places(q);
    if (r.error) { c.print(t('copyspaced.err.' + r.error, { max })); continue; }
    c.doc.change('COPY', () => { for (const o of r.offsets) apply(c, src, mTranslate(o.dx, o.dy), true); });
    c.print(t('copyspaced.done', { n: r.offsets.length }));
    return;
  }
}

/** The right-button drag of a selection (0.13 MW.179; rightdrag-ui.js): MOVE's preview and point prompt for the release point only.
 *  Nothing is changed here: the menu that follows runs MOVE, COPY or the paste as a block. */
def('DRAGDROP', [], async (c) => {
  const d = c.host.rightDrag;
  if (!d) return;
  c.preview((cur) => [...d.src.map((e) => txEntity(e, mTranslate(cur.x - d.base.x, cur.y - d.base.y))), ...moveAids(c, d.src, cur, d.base)]);
  const p = await c.point(t('rdrag.release'), { base: d.base });
  d.drop = p;
}, { hidden: true, quiet: true, noRepeat: true, keepSelection: true, helpKey: 'rdrag.help' });

def('MOVE', ['M'], (c) => moveLike(c, false), { helpKey: 'cmd.move.move_objects_base_point' });
def('COPY', ['CO', 'CP'], (c) => moveLike(c, true), { helpKey: 'cmd.copy.copy_objects_many_times' });

// ---- ALIGN and Align and distribute (0.6 DF.2, align.js) ----

/** A keyword's answer: the option typed, or the default given back on Enter. */
const kw = (k, d) => (k && k.option) || (typeof k === 'string' ? k : d);

def('ALIGN', ['AL'], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  const pairs = [];
  for (let i = 0; i < 3; i++) {
    const s = await c.point(t('cmd.align.source.' + (i + 1)), i ? { none: true, base: pairs[i - 1].s } : {});
    if (!s) break;
    c.preview(() => []);
    const d = await c.point(t('cmd.align.dest.' + (i + 1)), { base: s });
    pairs.push({ s: { x: s.x, y: s.y }, d: { x: d.x, y: d.y } });
    // the objects follow what is known so far
    c.preview((cur) => { const m = alignMatrix(pairs); return m ? src.map((e) => txEntity(e, m)) : []; });
  }
  if (!pairs.length) return;
  let scale = false;
  if (pairs.length === 2) {
    scale = kw(await c.keyword(t('cmd.align.scale'), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: 'N' }), 'N') === 'Y';
  }
  const m = alignMatrix(pairs, { scale });
  if (!m) { c.print(t('cmd.align.same')); return; }
  apply(c, src, m, false);
  c.print(t('cmd.align.done', { objects: t('cmd.n.objects', { n: src.length }) }));
}, { helpKey: 'cmd.align.help' });

// ---- BESTFIT (MW.853, align.js bestFit): move a drawing onto surveyed points over any number of pairs ----
const fitNum = (n, places = 4) => (Math.abs(n) < 0.5 * 10 ** -places ? '0' : String(Number(n.toFixed(places))));

/** The objects an affine fit cannot keep exact, as "1 Circle, 2 Text"; '' when all can. */
function inexact(list) {
  const kinds = new Map();
  let n = 0;
  for (const e of list) {
    if (affineExact(e)) continue;
    const name = e.type === 'poly' && !e.ext ? t('cmd.bestfit.curvedpoly') : typeName(e);
    kinds.set(name, (kinds.get(name) || 0) + 1);
    n++;
  }
  return n ? t('cmd.bestfit.refuse', { n, kinds: [...kinds].map(([k, v]) => v + ' × ' + k).join(', ') }) : '';
}

/** A fit as words, for the command line and the panel. */
function fitState(src, pairs, method, unit, use) {
  const fit = bestFit(pairs, { method, unit, use });
  const st = { method, unit, fit, lines: [], refusal: '', rows: pairs.map((_, i) => ({ n: i + 1, used: use[i], dx: '', dy: '', d: '' })) };
  if (fit.error) { st.refusal = t('cmd.bestfit.err.' + fit.error); return st; }
  st.scale = method === 'affine' ? t('cmd.bestfit.scalexy', { x: fitNum(fit.scaleX, 8), y: fitNum(fit.scaleY, 8) }) : fitNum(fit.scale, 8);
  st.rotation = fitNum(deg(fit.rotation), 6) + '°';
  st.shear = method === 'affine' ? fitNum(deg(fit.shear), 6) + '°' : '';
  st.rms = fitNum(fit.rms);
  st.rows = fit.residuals.map((r, i) => ({ n: i + 1, used: r.used, dx: fitNum(r.dx), dy: fitNum(r.dy), d: fitNum(r.d) }));
  if (method === 'affine') st.refusal = inexact(src);
  st.lines = [
    t('cmd.bestfit.head', { method: t('cmd.bestfit.method.' + (method === 'affine' ? 'affine' : unit ? 'unit' : 'helmert')), used: fit.count, total: pairs.length }),
    t('cmd.bestfit.scale', { scale: st.scale }),
    t('cmd.bestfit.rotation', { angle: st.rotation }),
    ...(st.shear ? [t('cmd.bestfit.shear', { angle: st.shear })] : []),
    ...st.rows.map((r) => t(r.used ? 'cmd.bestfit.pair' : 'cmd.bestfit.pair.out', r)),
    t('cmd.bestfit.rms', { rms: st.rms }),
    ...(st.refusal ? [st.refusal] : []),
  ];
  return st;
}

def('BESTFIT', ['BFIT'], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  const moved = (m) => src.slice(0, 2000).map((e) => txEntity(e, m));
  const pairs = [];
  for (;;) {
    const i = pairs.length;
    const s = await c.point(t('cmd.bestfit.source', { n: i + 1 }), { none: true });
    if (!s) {
      if (i >= 2) break;
      if (!i) return;
      c.print(t('cmd.bestfit.two'));
      continue;
    }
    const twin = pairs.findIndex((p) => samePoint(p.s, s));
    if (twin >= 0) { c.print(t('cmd.bestfit.same', { n: twin + 1 })); continue; }
    c.preview(null);
    const d = await c.point(t('cmd.bestfit.dest', { n: i + 1 }), { base: s });
    pairs.push({ s: { x: s.x, y: s.y }, d: { x: d.x, y: d.y } });
    const f = bestFit(pairs);   // the objects follow what is known so far
    c.preview(f.error ? null : () => moved(f.matrix));
  }
  const use = pairs.map(() => true);
  let method = c.engine.fitMethod || 'helmert', unit = !!c.engine.fitUnit;
  const panel = c.host.bestFit;
  try {
    for (;;) {
      const st = fitState(src, pairs, method, unit, use);
      for (const line of st.fit.error ? [st.refusal] : st.lines) c.print(line);
      panel?.show(st);
      c.preview(st.refusal ? null : () => moved(st.fit.matrix));
      const r = await c.keyword(t('cmd.bestfit.ask'), {
        options: [opt('A', 'Apply'), opt('E', 'mEthod'), opt('H', 'Holdscale'), opt('C', 'Cancel')], default: 'A',
        accept: (s) => (/^\d+$/.test(s) && +s >= 1 && +s <= pairs.length ? +s : null),
      });
      if (r?.option === '_typed') { use[r.value - 1] = !use[r.value - 1]; continue; }
      const k = kw(r, 'A');
      if (k === 'E') { method = method === 'affine' ? 'helmert' : 'affine'; c.engine.fitMethod = method; continue; }
      if (k === 'H') { if (method === 'affine') c.print(t('cmd.bestfit.hold.affine')); else { unit = !unit; c.engine.fitUnit = unit; } continue; }
      if (k === 'C') { c.print(t('cmd.bestfit.cancelled')); return; }
      if (st.refusal) continue;   // nothing to apply: the reason is printed again above the next question
      c.preview(null);
      apply(c, src, st.fit.matrix, false);
      c.print(t('cmd.bestfit.done', { objects: t('cmd.n.objects', { n: src.length }) }));
      return;
    }
  } finally { panel?.close(); }
}, { helpKey: 'cmd.bestfit.help' });

/** Move each object by its vector (one undo step: the command's). */
function moveBy(c, moves, label) {
  if (!moves.size) return 0;
  c.doc.change(label, () => { for (const [id, v] of moves) { const e = c.doc.get(id); if (e && c.doc.editable(e)) c.doc.update(id, txEntity(e, mTranslate(v.x, v.y))); } });
  return moves.size;
}

const ALIGN_SIDES = { L: 'left', C: 'center', R: 'right', T: 'top', M: 'middle', B: 'bottom' };
const ALIGN_TO = { S: 'selection', F: 'first', L: 'last', P: 'point' };
def('ALIGNTO', [], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const side = kw(await c.keyword(t('cmd.alignto.side'), { options: [opt('L', 'Left'), opt('C', 'Center'), opt('R', 'Right'), opt('T', 'Top'), opt('M', 'Middle'), opt('B', 'Bottom')], default: c.engine.alignSide || 'L' }), 'L');
  const to = kw(await c.keyword(t('cmd.alignto.to'), { options: [opt('S', 'Selection'), opt('F', 'First'), opt('L', 'Last'), opt('P', 'Point')], default: c.engine.alignTo || 'S' }), 'S');
  c.engine.alignSide = side; c.engine.alignTo = to;
  const point = to === 'P' ? await c.point(t('cmd.alignto.point')) : null;
  const n = moveBy(c, alignMoves(c.doc, ids, { side: ALIGN_SIDES[side], to: ALIGN_TO[to], point, ucs: activeUcs(c.doc) }), 'ALIGNTO');
  c.print(n ? t('cmd.alignto.done', { objects: t('cmd.n.objects', { n }) }) : t('cmd.alignto.nothing'));
}, { keepSelection: true, helpKey: 'cmd.alignto.help' });

def('DISTRIBUTE', [], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  if (ids.size < 3) { c.print(t('cmd.distribute.three')); return; }
  const axis = kw(await c.keyword(t('cmd.distribute.axis'), { options: [opt('H', 'Horizontally'), opt('V', 'Vertically')], default: c.engine.distAxis || 'H' }), 'H');
  const mode = kw(await c.keyword(t('cmd.distribute.mode'), { options: [opt('C', 'Centers'), opt('G', 'Gaps')], default: c.engine.distMode || 'G' }), 'G');
  c.engine.distAxis = axis; c.engine.distMode = mode;
  const n = moveBy(c, distributeMoves(c.doc, ids, { axis: axis === 'H' ? 'h' : 'v', mode: mode === 'C' ? 'centers' : 'gaps', ucs: activeUcs(c.doc) }), 'DISTRIBUTE');
  c.print(n ? t('cmd.distribute.done', { objects: t('cmd.n.objects', { n }) }) : t('cmd.distribute.nothing'));
}, { keepSelection: true, helpKey: 'cmd.distribute.help' });

// ---- EXPORTPOINTS (0.6 DF.7; ptexport.js): points and block insertion points to a CSV / TXT for BIM and survey programs ----
def('EXPORTPOINTS', ['EXPPTS'], async (c) => {
  const doc = c.doc;
  const ids = await c.select(t('cmd.exportpoints.select'));
  const picked = [...ids].filter((id) => ['point', 'insert'].includes(doc.get(id)?.type));
  if (ids.size && !picked.length) { c.print(t('cmd.exportpoints.nothing')); return; }
  if (!picked.length && ![...doc.entities.values()].some((e) => e.type === 'point')) { c.print(t('cmd.exportpoints.none')); return; }
  let tag = null;
  const hasBlocks = picked.some((id) => doc.get(id).type === 'insert');
  if (hasBlocks) {
    const tags = blockTags(doc, picked);
    if (tags.length) {
      c.print(t('cmd.exportpoints.tags', { list: tags.join(', ') }));
      const v = String(await c.string(t('cmd.exportpoints.tag'), { default: c.engine.ptTag && tags.includes(c.engine.ptTag) ? c.engine.ptTag : tags[0] }) || '').trim().toUpperCase();
      tag = tags.includes(v) ? v : null;   // anything else: the block's name
      c.engine.ptTag = tag || c.engine.ptTag;
    }
  }
  const fmt = kw(await c.keyword(t('cmd.exportpoints.format'), { options: [opt('PNEZD', 'PNEZD'), opt('PENZD', 'PENZD'), opt('XYZ', 'XYZ')], default: c.engine.ptFormat || 'PNEZD' }), 'PNEZD');
  const per = mmPerDrawingUnit(doc.meta.lunits, doc.meta.units);
  const unitOpts = [opt('D', 'Drawing'), ...(per ? [opt('M', 'Meters'), opt('F', 'Feet')] : [])];
  const un = kw(await c.keyword(t(per ? 'cmd.exportpoints.units' : 'cmd.exportpoints.units.none'), { options: unitOpts, default: 'D' }), 'D');
  const factor = UNIT_FACTOR(per, un === 'M' ? 'metres' : un === 'F' ? 'feet' : 'drawing') ?? 1;
  const u = activeUcs(doc);
  const inUcs = u ? kw(await c.keyword(t('cmd.exportpoints.ucs'), { options: [opt('W', 'World'), opt('U', 'Ucs')], default: 'W' }), 'W') === 'U' : false;
  const ft = kw(await c.keyword(t('cmd.exportpoints.file'), { options: [opt('C', 'Csv'), opt('T', 'Txt')], default: c.engine.ptFile || 'C' }), 'C');
  const start = POINT_FORMATS[fmt].includes('P') ? await c.number(t('cmd.exportpoints.start'), { default: 1 }) : 1;
  c.engine.ptFormat = fmt; c.engine.ptFile = ft;
  const pts = collectPoints(doc, picked.length ? new Set(picked) : new Set(), { tag, ucs: inUcs ? u : null, factor, start: Number.isFinite(start) ? start : 1 });
  if (!pts.length) { c.print(t('cmd.exportpoints.none')); return; }
  const text = formatPoints(pts, { format: fmt, delimiter: ft === 'T' ? '\t' : ',' });
  const name = (doc.meta.name || 'Drawing1') + '-points.' + (ft === 'T' ? 'txt' : 'csv');
  if (!c.host.saveBlob) { c.print(text); return; }
  c.host.saveBlob(name, text, ft === 'T' ? 'text/plain' : 'text/csv');
  const nb = pts.filter((p) => p.from === 'block').length;
  c.print(t('cmd.exportpoints.done', { n: pts.length, blocks: nb, file: name, format: fmt, units: t(un === 'M' ? 'cmd.exportpoints.u.m' : un === 'F' ? 'cmd.exportpoints.u.ft' : 'cmd.exportpoints.u.drawing'), coords: t(inUcs ? 'cmd.exportpoints.c.ucs' : 'cmd.exportpoints.c.world') }));
}, { helpKey: 'cmd.exportpoints.help' });

def('ALIGNPANEL', ['ALP'], (c) => { if (c.engine.host.alignPanel) c.engine.host.alignPanel(); else c.print(t('cmd.alignpanel.none')); }, { keepSelection: true, noRepeat: true, helpKey: 'cmd.alignpanel.help' });
// LASER (0.7 SU.772): the Laser panel (laser-cad.js over lib/laser's panel): layers → cut / score / engrave / fill / picture, GRBL G-code, Web Serial
def('LASER', ['LASERCUT'], async (c) => { if (c.engine.host.laserPanel) await c.engine.host.laserPanel(); else c.print(t('cmd.laser.none')); }, { keepSelection: true, noRepeat: true, helpKey: 'cmd.laser.help' });

// ---- clipboard (COPYCLIP / CUTCLIP / COPYBASE / PASTECLIP / PASTEORIG) and DUPLICATE ----

const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

/** Put the objects on the clipboard. → true when something was copied. */
function toClipboard(c, ids, base = null, cut = false) {
  const clip = makeClip(c.doc, ids, { base, cut });
  if (!clip) { c.print(ids.size ? t('cmd.copy.nothing_there_can_copied') : t('cmd.copy.nothing_selected')); return false; }
  const { shared } = c.engine.clipboard.put(clip);
  c.host.systemCopy?.(c.doc, ids, clip);   // ORS2.5: also an SVG and a PNG on the system clipboard (clipexport-ui.js)
  const objects = t('cmd.n.objects', { n: clip.entities.length });
  const nBlocks = clip.blocks.filter((b) => !b.name.startsWith('*')).length;
  c.print([clip.blocks.length ? t('cmd.copy.copied.blocks', { objects, blocks: t('cmd.n.blockdefs', { n: nBlocks }) }) : t('cmd.copy.copied', { objects }),
    clip.skipped ? t('cmd.copy.viewports_stayed', { n: clip.skipped }) : '',
    shared ? '' : t('cmd.copy.too_big')].filter(Boolean).join(' '));
  return true;
}

def('COPYCLIP', [], async (c) => {
  const ids = await c.select(t('cmd.copyclip.select_objects_copy'));
  if (!ids.size) return;
  toClipboard(c, ids);
}, { keepSelection: true, helpKey: 'cmd.copyclip.help' });

def('CUTCLIP', [], async (c) => {
  const ids = await c.select(t('cmd.cutclip.select_objects_cut'));
  if (!ids.size) return;
  if (!toClipboard(c, ids, null, true)) return;
  c.doc.change('CUTCLIP', () => { for (const id of ids) if (c.doc.get(id)?.type !== 'viewport') c.doc.remove(id); });
  c.host.setSelection(new Set());
}, { helpKey: 'cmd.cutclip.cut_objects_clipboard_ctrl' });

def('COPYBASE', [], async (c) => {
  const base = await c.point(t('cmd.stretch.base'));
  const ids = await c.select(t('cmd.copyclip.select_objects_copy'));
  if (!ids.size) return;
  toClipboard(c, ids, base);
}, { keepSelection: true, helpKey: 'cmd.copybase.copy_objects_clipboard_base' });

def('CUTBASE', [], async (c) => {   // MW.190: CUTCLIP with COPYBASE's picked point
  const base = await c.point(t('cmd.stretch.base'));
  const ids = await c.select(t('cmd.cutclip.select_objects_cut'));
  if (!ids.size || !toClipboard(c, ids, base, true)) return;
  c.doc.change('CUTBASE', () => { for (const id of ids) if (c.doc.get(id)?.type !== 'viewport') c.doc.remove(id); });
  c.host.setSelection(new Set());
}, { helpKey: 'cmd.cutbase.help' });

/** The clipboard's contents, or null (and why). */
function fromClipboard(c) {
  const got = c.engine.clipboard.get();
  if (got.error) { c.print(t('cmd.paste.nothing', { why: got.error })); return null; }
  if (!got.clip) { c.print(t('cmd.copybase.clipboard_empty_copy_objects')); return null; }
  if (got.warning) c.print(t('cmd.paste.shared_unreadable', { why: got.warning }));
  return got.clip;
}
function finishPaste(c, clip, dx, dy, label) {
  const r = c.doc.change(label, () => pasteClip(c.doc, clip, dx, dy));
  c.host.setSelection(new Set(r.ids));
  c.print(r.layers.length ? t('cmd.paste.pasted.layers', { objects: t('cmd.n.objects', { n: r.ids.length }), n: r.layers.length, layers: r.layers.slice(0, 12).join(', ') + (r.layers.length > 12 ? ' …' : '') }) : t('cmd.paste.pasted', { objects: t('cmd.n.objects', { n: r.ids.length }) }));
  const renamed = [...r.renamed].filter(([a]) => !a.startsWith('*'));
  if (renamed.length) c.print(t('cmd.paste.renamed', { list: renamed.map(([a, b]) => t('cmd.renamed_as', { from: a, to: b })).join(', ') }));
  if (r.note) c.print(r.note);
  return r;
}

/** The paste that follows the pointer (PASTECLIP's second half; MW.1206 PASTESPEC and the system clipboard use it too). */
export async function pasteFollow(c, clip, label = 'PASTECLIP') {
  const base = basePoint(clip, c.host.settings?.pasteBase);
  const look = pastePreview(clip);
  c.engine.lastPoint = base;
  const s = pasteScale(c.doc, clip);
  c.preview((cur) => look.map((e) => txEntity(e, pasteMatrix(cur.x - s * base.x, cur.y - s * base.y, s))));
  const p = await c.point(t('cmd.pasteclip.specify_insertion_point'));
  c.preview(null);
  finishPaste(c, clip, p.x - s * base.x, p.y - s * base.y, label);
}

def('PASTECLIP', [], async (c) => {
  // an area copied in MarkupCraft since (0.8 D8.15, pictures-cmd.js PASTEAREA): the newer copy is what Ctrl+V pastes
  const area = lookup('PASTEAREA');
  if (area?.takesPaste?.(c, c.engine.clipboard.get().clip || null)) return area.fn(c);
  // MW.1206: what another window or program put on the system clipboard (clipin-cmd.js): objects (newer than our copy), a vector drawing, DXF text, text
  const sys = await c.host.systemPaste?.(c, { orig: false });
  if (sys?.handled) return;
  const clip = sys?.clip || fromClipboard(c);
  if (!clip) return;
  await pasteFollow(c, clip, 'PASTECLIP');
}, { keepSelection: true, helpKey: 'cmd.pasteclip.paste_clipboard_follows_cursor' });

def('PASTEORIG', [], async (c) => {
  const sys = await c.host.systemPaste?.(c, { orig: true });   // MW.1206: objects only
  const clip = sys?.clip || fromClipboard(c);
  if (!clip) return;
  finishPaste(c, clip, 0, 0, 'PASTEORIG');
}, { keepSelection: true, helpKey: 'cmd.pasteorig.paste_clipboard_coordinates_was' });

def('DUPLICATE', ['DUP'], async (c) => {
  const ids = await c.select(t('cmd.duplicate.select_objects_duplicate'));
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  // the copy starts on top of the original and moves with the pointer from where it is now
  let start = c.host.cursor && Number.isFinite(c.host.cursor.x) && Number.isFinite(c.host.cursor.y) ? { x: c.host.cursor.x, y: c.host.cursor.y } : null;
  if (!start) { const b = src.reduce((acc, e) => { const eb = entityBounds(e, c.doc.blocks); return validBounds(eb) ? { minX: Math.min(acc.minX, eb.minX), minY: Math.min(acc.minY, eb.minY), maxX: Math.max(acc.maxX, eb.maxX), maxY: Math.max(acc.maxY, eb.maxY) } : acc; }, { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }); start = validBounds(b) ? { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 } : { x: 0, y: 0 }; }
  c.engine.lastPoint = start;
  c.preview((cur) => src.map((e) => txEntity(e, mTranslate(cur.x - start.x, cur.y - start.y))));
  const p = await c.point(t('cmd.duplicate.specify_where_copy_goes'), { base: start });
  c.preview(null);
  const m = mTranslate(p.x - start.x, p.y - start.y);
  const made = c.doc.change('DUPLICATE', () => src.map((e) => { const t = txEntity(c.doc.get(e.id) || e, m); delete t.id; return c.doc.add(t).id; }));
  c.host.setSelection(new Set(made));
  c.print(t('cmd.duplicate.done', { objects: t('cmd.n.objects', { n: made.length }) }));
}, { keepSelection: true, helpKey: 'cmd.duplicate.copy_moves_pointer_click' });

def('SELECTALL', ['AI_SELALL'], async (c) => {
  const ids = c.doc.all().filter((e) => c.doc.editable(e)).map((e) => e.id);
  c.host.setSelection(new Set(ids));
  c.print(t('cmd.selectall.done', { n: ids.length }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.selectall.select_every_object_you' });

def('DESELECT', ['AI_DESELECT', 'SELECTNONE'], async (c) => {
  c.host.setSelection(new Set());
}, { noRepeat: true, helpKey: 'cmd.deselect.clear_selection_esc' });

// ---- QSELECT and SELECTSIMILAR (qselect.js) ----

const QS_TYPES = ['line', 'poly', 'circle', 'arc', 'ellipse', 'text', 'point', 'insert', 'hatch', 'dim', 'tolerance'];
export const qsTypeLabel = (type) => (type === 'any' ? t('qs.any') : TYPE_NAMES[type] || type);
export const qsPropLabel = (k) => t('qs.prop.' + k);

def('QSELECT', ['QS'], async (c) => {
  const doc = c.doc, pool = doc.all().filter((e) => doc.editable(e));
  const current = new Set([...c.host.selection].filter((id) => doc.get(id)));
  let spec;
  if (c.host.quickSelect) {
    spec = await c.host.quickSelect({ entities: pool, current });
    if (!spec) return;
  } else {
    // the command line: type, property, operator, value
    const types = ['any', ...QS_TYPES.filter((ty) => pool.some((e) => e.type === ty))];
    let type;
    for (;;) {
      const v = (await c.string(t('cmd.qs.type', { list: types.map(qsTypeLabel).join(', ') }), { default: qsTypeLabel('any') })).trim().toLowerCase();
      type = types.find((ty) => qsTypeLabel(ty).toLowerCase() === v || ty === v);
      if (type) break;
      c.print(t('cmd.qs.type.bad'));
    }
    const props = propsFor(type);
    let prop;
    for (;;) {
      const v = (await c.string(t('cmd.qs.prop', { list: props.map(qsPropLabel).join(', ') }), { default: qsPropLabel('layer') })).trim().toLowerCase();
      prop = props.find((k) => qsPropLabel(k).toLowerCase() === v || k === v);
      if (prop) break;
      c.print(t('cmd.qs.prop.bad'));
    }
    const k = await c.keyword(t('cmd.qs.op'), { options: [opt('=', '='), opt('<>', '<>'), opt('>', '>'), opt('<', '<'), opt('*', '*'), opt('ALL', t('qs.op.all'))], default: '=' });
    const op = (k?.option || k) === 'ALL' ? 'all' : (k?.option || k);
    let value = null;
    if (op !== 'all') {
      const raw = (await c.string(t('cmd.qs.value'))).trim();
      value = QS_PROPS[prop].kind === 'number' ? parseLength(readCommas(raw), doc.meta.lunits) ?? leadingNumber(raw) : QS_PROPS[prop].kind === 'color' ? (raw === '' || /^(bylayer|by layer)$/i.test(raw) ? null : /^(byblock|by block)$/i.test(raw) ? 0 : /^#/.test(raw) ? raw : parseInt(raw, 10)) : raw;
    }
    spec = { type, prop, op, value, exclude: false, within: null, append: false };
  }
  const found = quickSelect(pool, spec, doc);
  const next = spec.append ? new Set([...current, ...found]) : found;
  c.host.setSelection(next);
  c.print(t('cmd.qs.done', { n: found.size }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.qs.help' });

def('SELECTSIMILAR', ['SIM'], async (c) => {
  const E = c.engine;
  E.similarOn ??= { ...SIMILAR };
  let ids;
  for (;;) {
    ids = await c.select(t('cmd.sim.select'), { options: [opt('SE', t('opt.settings'))] });
    if (ids?.option !== 'SE') break;
    const keys = Object.keys(SIMILAR);
    for (;;) {
      c.print(t('cmd.sim.now', { list: keys.filter((k) => E.similarOn[k]).map((k) => t('sim.' + k)).join(', ') || t('cmd.ma.nothing') }));
      const k = await c.keyword(t('cmd.ma.toggle'), { options: keys.map((key) => opt(key.slice(0, 2).toUpperCase(), t('sim.' + key))), none: true });
      const key = keys.find((x) => x.slice(0, 2).toUpperCase() === k?.option);
      if (!key) break;
      E.similarOn[key] = !E.similarOn[key];
    }
  }
  if (!ids.size) return;
  const refs = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  const found = similarTo(c.doc.all().filter((e) => c.doc.editable(e)), refs, E.similarOn, c.doc);
  c.host.setSelection(found);
  c.print(t('cmd.sim.done', { n: found.size }));
}, { keepSelection: true, helpKey: 'cmd.sim.help' });

// ---- FIND: find and replace in text, attribute values and dimension text (findtext.js) ----

def('FIND', [], async (c) => {
  const doc = c.doc;
  const scope = () => { const sel = [...c.host.selection].filter((id) => doc.get(id)); return (sel.length ? sel.map((id) => doc.get(id)) : doc.all()).filter((e) => doc.editable(e)); };
  const pool = scope();
  let r;
  if (c.host.findDialog) {
    r = await c.host.findDialog({ entities: pool, preview: (spec) => findMatches(pool, spec), inSelection: c.host.selection.size > 0 });
    if (!r) return;
  } else {
    const find = await c.string(t('cmd.find.what'));
    if (!find) return;
    const rep = await c.string(t('cmd.find.with'));
    r = { action: rep === '' ? 'select' : 'replace', spec: { find, replace: rep === '' ? null : rep } };
  }
  const ms = findMatches(pool, r.spec);
  if (!ms.length) { c.print(t('cmd.find.none', { find: r.spec.find })); return; }
  if (r.action === 'replace') {
    const n = doc.change('FIND', () => applyMatches(doc, ms));
    c.print(t('cmd.find.replaced', { n: ms.reduce((a, m) => a + m.count, 0), m: n }));
    return;
  }
  c.host.setSelection(new Set(ms.map((m) => m.id)));
  c.print(t('cmd.find.found', { n: ms.reduce((a, m) => a + m.count, 0), m: new Set(ms.map((m) => m.id)).size }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.find.help' });

def('SELECT', [], async (c) => {
  const ids = await c.select(undefined, { fresh: true });
  c.host.setSelection(ids);
  c.print(t('sel.select.done', { n: ids.size }));
}, { noRepeat: true, keepSelection: true, helpKey: 'sel.select.help' });


/** MW.530: the moved copies, and with them what constrained geometry does as they go (the old preview when nothing is held or the setting is off). */
export function followed(c, moved, st, copy) {
  if (copy || c.host.settings?.solveDrag === 'off' || !c.doc.constraints?.length) return moved.map((m) => m.entity);
  const out = dragPreview(c.doc, moved, st, (s) => c.host.statusLine?.(s));
  return out || moved.map((m) => m.entity);
}

/** Move or copy objects through m, as one change. `after(pairs)` runs inside it, pairs = [[source id, result id]]. */
export function apply(c, src, m, copy, after = null) {
  let kept = 0;
  c.doc.change(copy ? 'COPY' : 'MOVE', () => {
    const pairs = [];
    for (const e of src) {
      const cur = c.doc.get(e.id) || e, t = txEntity(cur, m);
      // 2026-11-02: a Library item keeps its size along any axis its maker did not allow stretching (SCALE, ALIGN with scale …)
      if (stretchRefused(cur, t)) { kept++; continue; }
      if (copy) { delete t.id; pairs.push([e.id, c.doc.add(t).id]); } else { c.doc.update(e.id, t); pairs.push([e.id, e.id]); }
    }
    after?.(pairs);
  });
  if (kept) c.print(t('cmd.lib.stretch_kept', { n: kept }));
}

// ---- STRETCH and ARRAY ----

def('STRETCH', ['S'], async (c) => {
  c.print(t('cmd.stretch.hint'));
  const ids = await c.select(t('cmd.stretch.select'));
  if (!ids.size) return;
  const wins = ids.windows || [];
  const inside = (p) => wins.some((w) => (w.poly ? pointInPoly(p, w.poly) : p.x >= w.minX - 1e-9 && p.x <= w.maxX + 1e-9 && p.y >= w.minY - 1e-9 && p.y <= w.maxY + 1e-9));   // a lasso: its polygon
  if (!wins.length) c.print(t('cmd.stretch.nowindow'));
  const src = [...ids].map((id) => c.doc.get(id)).filter((e) => e && e.type !== 'viewport');
  const moved = (e, dx, dy) => (wins.length ? stretchEntity(e, inside, dx, dy) : txEntity(e, mTranslate(dx, dy)));
  const b = await c.point(t('cmd.stretch.base'), { options: [opt('D', t('opt.displacement'))] });
  let d;
  if (b.option === 'D') d = await c.point(t('cmd.stretch.disp'));
  else {
    c.preview((cur) => src.map((e) => moved(e, cur.x - b.x, cur.y - b.y)).filter(Boolean));
    const p = await c.point(t('cmd.stretch.second'), { base: b });
    d = { x: p.x - b.x, y: p.y - b.y };
  }
  c.preview(null);
  let n = 0;
  c.doc.change('STRETCH', () => { for (const e of src) { const cur = c.doc.get(e.id); const nx = cur && moved(cur, d.x, d.y); if (nx) { c.doc.update(e.id, nx); n++; } } });
  c.print(t('cmd.stretch.done', { n }));
}, { helpKey: 'cmd.stretch.help' });

/** The copies an array makes (not the originals): rectangular {cols, rows, dx, dy} or polar {center, items, fill, rotate}. */
function arrayCopies(src, a, limit = 20000) {
  const out = [];
  const bounds = src.reduce((acc, e) => { const b = entityBounds(e, null); return validBounds(b) ? { minX: Math.min(acc.minX, b.minX), minY: Math.min(acc.minY, b.minY), maxX: Math.max(acc.maxX, b.maxX), maxY: Math.max(acc.maxY, b.maxY) } : acc; }, { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
  if (a.kind === 'rect') {
    for (let r = 0; r < a.rows; r++) for (let k = 0; k < a.cols; k++) {
      if (!r && !k) continue;
      const m = mTranslate(k * a.dx, r * a.dy);
      for (const e of src) { out.push(txEntity(e, m)); if (out.length > limit) return null; }
    }
  } else {
    const full = Math.abs(Math.abs(a.fill) - TAU) < 1e-9;
    const step = full ? a.fill / a.items : a.fill / Math.max(1, a.items - 1);
    const mid = validBounds(bounds) ? { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 } : a.center;
    if (a.rows > 1) {   // rows (ring by ring): the same numbers the array that stays editable uses
      const d = cleanArray({ ...fromPlain(a), bx: mid.x, by: mid.y });
      if (!d) return out;
      const ms = itemMatrices(d);
      for (let i = 1; i < ms.length; i++) for (const e of src) { out.push(txEntity(e, ms[i])); if (out.length > limit) return null; }
      return out;
    }
    for (let i = 1; i < a.items; i++) {
      const turn = mAbout(a.center, mRotate(step * i));
      let m = turn;
      if (!a.rotate) { const p = mApply(turn, mid); m = mTranslate(p.x - mid.x, p.y - mid.y); }   // keep the objects upright
      for (const e of src) { out.push(txEntity(e, m)); if (out.length > limit) return null; }
    }
  }
  return out;
}

/** s-3259: -ARRAY, AutoCAD's prompts in AutoCAD's order, so a script's answers land: R rows columns row-spacing column-spacing; P center items angle rotate. */
async function arrayLine(c, engine, chosen = null) {
  const ids = chosen || await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id)).filter((e) => e && e.type !== 'viewport');
  const k = await c.keyword(t('cmd.array.type'), { options: [opt('R', t('opt.rectangular')), opt('P', t('opt.polar'))], default: 'R' });
  const whole = (v) => Number.isInteger(v) && v >= 1 && v <= 10000;
  const count = async (key, dflt) => { for (;;) { const v = await c.number(t(key), { default: dflt }); if (whole(v)) return v; c.print(t('cmd.array.whole')); } };
  const dist1 = async (key) => { for (;;) { const v = await c.number(t(key), { length: true }); if (Number.isFinite(v)) return v; c.print(t('cmd.array.number')); } };
  let a;
  if ((k?.option || k) === 'P') {
    const center = await c.point(t('cmd.array.center'));
    const items = await count('cmd.array.items', 6);
    const fill = await c.number(t('cmd.array.fill'), { default: 360 });
    const r = await c.keyword(t('cmd.array.rotate'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: 'Y' });
    if (!(Number.isFinite(fill) && fill !== 0 && Math.abs(fill) <= 360)) { c.print(t('cmd.array.fill.bad')); return; }
    a = { kind: 'polar', center, items, fill: rad(fill), rotate: (r?.option || r) !== 'N', rows: 1, dr: 0 };
  } else {
    const rows = await count('cmd.array.rows', 1), cols = await count('cmd.array.cols', 1);
    const dy = rows > 1 ? await dist1('cmd.array.dy') : 0, dx = cols > 1 ? await dist1('cmd.array.dx') : 0;
    a = { kind: 'rect', rows, cols, dx, dy };
  }
  if ((a.kind === 'rect' ? a.rows * a.cols : a.items) < 2) { c.print(t('cmd.array.one')); return; }
  const copies = arrayCopies(src, a);
  if (!copies) { c.print(t('cmd.array.toomany')); return; }
  c.doc.change('ARRAY', () => { for (const e of copies) { const x = { ...e }; delete x.id; c.doc.add(x); } });
  c.print(t('cmd.array.done', { n: copies.length }));
}

async function arrayCmd(c, kind) {
  const ids = await c.select();
  if (!ids.size) return;
  if (!kind && inRoutine(c, 'ARRAY') && oldArray(nextAnswers(c))) return lookup('-ARRAY').fn(c, c.engine, ids);   // a LISP routine in the older order (by name: the Option letters list keeps the two commands apart)
  const src = [...ids].map((id) => c.doc.get(id)).filter((e) => e && e.type !== 'viewport');
  if (!kind) {
    // 0.10.1 FIX-0101-ARRAY-P: only two types are offered here (no PAth), so a lone P is POlar too; hidden, the prompt stays "POlar"
    const k = await c.keyword(t('cmd.array.type'), { options: [opt('R', t('opt.rectangular')), opt('PO', t('opt.polar')), { key: 'P', label: t('opt.polar'), hidden: true }], default: 'R' });
    kind = ['PO', 'P'].includes(k?.option || k) ? 'polar' : 'rect';
  }
  let a;
  if (kind === 'rect') {
    const b = src.reduce((acc, e) => { const eb = entityBounds(e, c.doc.blocks); return validBounds(eb) ? { minX: Math.min(acc.minX, eb.minX), minY: Math.min(acc.minY, eb.minY), maxX: Math.max(acc.maxX, eb.maxX), maxY: Math.max(acc.maxY, eb.maxY) } : acc; }, { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
    const w = validBounds(b) ? Math.max(b.maxX - b.minX, 1e-6) : 1, h = validBounds(b) ? Math.max(b.maxY - b.minY, 1e-6) : 1;
    a = { kind, cols: 4, rows: 3, dx: w * 1.5, dy: h * 1.5 };   // AutoCAD's starting grid
  } else {
    const center = await c.point(t('cmd.array.center'));
    a = { kind, center, items: 6, fill: TAU, rotate: true, rows: 1, dr: 0 };
  }
  const count = (q) => (q.kind === 'rect' ? q.cols * q.rows : q.items * (q.rows || 1));
  const bb = boundsOf(src, c.doc.blocks), mid0 = bb ? { x: (bb.minX + bb.maxX) / 2, y: (bb.minY + bb.maxY) / 2 } : { x: 0, y: 0 }, size = bb ? Math.max(bb.maxX - bb.minX, bb.maxY - bb.minY, 1e-6) : 1;
  const whole = (q) => Number.isInteger(q) && q >= 1 && q <= 10000;
  for (;;) {
    c.preview(() => { const cp = arrayCopies(src, a, 3000); return cp || []; });
    c.print(a.kind === 'rect' ? t('cmd.array.rect.now', { cols: a.cols, rows: a.rows, dx: fmtLen(c, a.dx), dy: fmtLen(c, a.dy) }) : t('cmd.array.polar.now', { items: a.items, fill: fmt(deg(a.fill)), rotate: t(a.rotate ? 'opt.yes' : 'opt.no') }) + (a.rows > 1 ? '  ' + t('arrays.now.rows', { rows: a.rows, dr: fmt(a.dr) }) : ''));
    const options = a.kind === 'rect'
      ? [opt('COU', t('opt.count')), opt('S', t('opt.spacing')), opt('COL', t('opt.columns')), opt('R', t('opt.rows')), opt('AS', t('arrays.opt.assoc')), opt('X', t('opt.exit'))]   // ORS.2: AS
      : [opt('I', t('opt.items')), opt('F', t('opt.fill')), opt('R', t('opt.rows')), opt('ROT', t('opt.rotateitems')), opt('AS', t('arrays.opt.assoc')), opt('X', t('opt.exit'))];
    const k = await c.keyword(t('cmd.array.option'), { options, default: 'X' });
    const o = k?.option || k;
    if (o === 'X' || !o) break;
    if (o === 'AS') { c.print(t(setArrayAssoc(c.engine, !arrayAssocOn(c.engine)) ? 'arrays.assoc.on' : 'arrays.assoc.off')); continue; }   // ORS.2
    const ask = async (key, def, test, msg, extra = {}) => { const v = await c.number(t(key), { default: def, ...extra }); if (test(v)) return v; c.print(t(msg)); return def; };
    if (o === 'COU' || o === 'COL') a.cols = await ask('cmd.array.cols', a.cols, whole, 'cmd.array.whole');
    if (a.kind === 'polar' && o === 'R') {   // rows of rings: how many, then the distance along the radius
      const rows = await ask('cmd.array.rows', a.rows || 1, whole, 'cmd.array.whole');
      const dr = rows > 1 ? await ask('arrays.ask.dr.polar', a.dr || size * 1.5, (v) => Number.isFinite(v) && Math.abs(v) > 1e-12, 'cmd.array.number', { length: true }) : a.dr;
      if (cleanArray({ ...fromPlain({ ...a, rows, dr }), bx: mid0.x, by: mid0.y })) { a.rows = rows; a.dr = dr; } else c.print(t('arrays.rows.bad'));
    } else if (o === 'COU' || o === 'R') a.rows = await ask('cmd.array.rows', a.rows, whole, 'cmd.array.whole');
    if (o === 'S' || o === 'COL') a.dx = await ask('cmd.array.dx', a.dx, Number.isFinite, 'cmd.array.number', { length: true });
    if (a.kind === 'rect' && (o === 'S' || o === 'R')) a.dy = await ask('cmd.array.dy', a.dy, Number.isFinite, 'cmd.array.number', { length: true });
    if (o === 'I') a.items = await ask('cmd.array.items', a.items, whole, 'cmd.array.whole');
    if (o === 'F') { const v = await c.number(t('cmd.array.fill'), { default: deg(a.fill) }); if (Number.isFinite(v) && v !== 0 && Math.abs(v) <= 360) a.fill = rad(v); else c.print(t('cmd.array.fill.bad')); }
    if (o === 'ROT') { const r = await c.keyword(t('cmd.array.rotate'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: a.rotate ? 'Y' : 'N' }); a.rotate = (r?.option || r) !== 'N'; }
  }
  c.preview(null);
  if (count(a) < 2) { c.print(t('cmd.array.one')); return; }
  if (arrayAssocOn(c.engine)) { const made = c.doc.change('ARRAY', () => makeArray(c.doc, src, fromPlain(a))); if (made) { c.host.setSelection(new Set([made.id])); c.print(t('arrays.made', { n: count(a) })); return; } }   // ORS.2: one object that stays editable (arrays.js)
  const copies = arrayCopies(src, a);
  if (!copies) { c.print(t('cmd.array.toomany')); return; }
  c.doc.change('ARRAY', () => { for (const e of copies) { const x = { ...e }; delete x.id; c.doc.add(x); } });
  c.print(t('cmd.array.done', { n: copies.length }));
}
def('ARRAY', ['AR'], (c) => arrayCmd(c, null), { helpKey: 'cmd.array.help' });
def('ARRAYRECT', [], (c) => arrayCmd(c, 'rect'), { helpKey: 'cmd.arrayrect.help' });
def('-ARRAY', [], arrayLine, { helpKey: 'cmd.dasharray.help' });
def('ARRAYPOLAR', [], (c) => arrayCmd(c, 'polar'), { helpKey: 'cmd.arraypolar.help' });

// ---- BREAK and LENGTHEN ----

/** The point on e nearest q (where a break or a pick lands). */
function onEntity(e, q) {
  let best = null, bd = Infinity;
  for (const p of prims(e)) { const x = primPoint(p, closestT(p, q)); const d = dist(x, q); if (d < bd) { bd = d; best = x; } }
  return best || q;
}

async function breakCmd(c, atPoint) {
  for (;;) {
    const pick = await c.entity(t('cmd.break.select'));
    const e = c.doc.get(pick.id);
    if (!c.doc.editable(e)) { c.print(t('cmd.corner.err.locked')); continue; }
    if (!['line', 'arc', 'circle', 'poly', 'xline', 'ray'].includes(e.type)) { c.print(t('cmd.break.type')); continue; }
    c.host.setSelection(new Set([e.id]));
    let p1 = onEntity(e, pick.point), p2;
    // a routine that names the object without a point, then gives two: the first and the second break point
    const both = !atPoint && pick.named && nextAnswers(c).slice(0, 2).filter(isPoint).length === 2;
    if (atPoint) { const p = await c.point(t('cmd.break.at')); p1 = onEntity(e, p); p2 = p1; }
    else {
      const q = both ? { option: 'F' } : await c.point(t('cmd.break.second'), { options: [opt('F', t('opt.firstpoint'))] });
      if (q.option === 'F') { p1 = onEntity(e, await c.point(t('cmd.break.first'))); p2 = onEntity(e, await c.point(t('cmd.break.second'))); }
      else p2 = onEntity(e, q);
    }
    const r = breakEntity(e, p1, p2);
    if (r.error) { c.print(t(r.error === 'circle' ? 'cmd.break.circle' : 'cmd.break.type')); return; }
    c.doc.change('BREAK', () => { c.doc.remove(e.id); for (const piece of r) { const x = { ...piece }; delete x.id; c.doc.add(x); } });
    c.print(t('cmd.break.done', { n: r.length }));
    return;
  }
}
def('BREAK', ['BR'], (c) => breakCmd(c, false), { helpKey: 'cmd.break.help' });
def('BREAKATPOINT', [], (c) => breakCmd(c, true), { helpKey: 'cmd.breakat.help' });

def('LENGTHEN', ['LEN'], async (c) => {
  const E = c.engine;
  E.lengthen ??= { mode: 'T', delta: 0, dAngle: null, percent: 100, total: 1, tAngle: null };
  const S = E.lengthen;
  const modeOpts = [opt('DE', t('opt.delta')), opt('P', t('opt.percent')), opt('T', t('opt.total')), opt('DY', t('opt.dynamic'))];
  const setMode = async (m) => {
    if (m === 'DE') { const v = await c.number(t('cmd.len.delta'), { default: S.delta, length: true, options: [opt('A', t('opt.angle'))] }); if (v?.option === 'A') { const a = await c.number(t('cmd.len.dangle'), { default: deg(S.dAngle || 0) }); S.dAngle = rad(a); } else if (typeof v === 'number') { S.delta = v; S.dAngle = null; } }
    if (m === 'P') { const v = await c.number(t('cmd.len.percent'), { default: S.percent }); if (v > 0) S.percent = v; else c.print(t('cmd.len.percent.bad')); }
    if (m === 'T') { const v = await c.number(t('cmd.len.total'), { default: S.total, length: true, options: [opt('A', t('opt.angle'))] }); if (v?.option === 'A') { const a = await c.number(t('cmd.len.tangle'), { default: deg(S.tAngle || Math.PI / 2) }); if (a > 0 && a < 360) S.tAngle = rad(a); } else if (v > 0) { S.total = v; S.tAngle = null; } }
    S.mode = m; S.set = true;
  };
  /** The change for one object in the current mode. */
  const change = (e, pick, cur = null) => {
    const L = curveLength(e);
    if (L === null || (e.type === 'poly' && e.closed)) return { error: 'type' };
    switch (S.mode) {
      case 'DE': return lengthenEntity(e, pick, S.dAngle !== null && e.type === 'arc' ? { dAngle: S.dAngle } : { delta: S.delta });
      case 'P': return lengthenEntity(e, pick, { delta: L * (S.percent / 100 - 1) });
      case 'T': {
        if (S.tAngle !== null && e.type === 'arc') return lengthenEntity(e, pick, { dAngle: S.tAngle - (normAngle(e.a1 - e.a0) || TAU) });
        return lengthenEntity(e, pick, { delta: S.total - L });
      }
      default: {   // DY: the end follows the pointer
        if (!cur) return { error: 'type' };
        if (e.type === 'arc') { const c0 = { x: e.cx, y: e.cy }, atStart = dist(pick, polar(c0, e.a0, e.r)) < dist(pick, polar(c0, e.a1, e.r)); const a = normAngle(angleOf(c0, cur)); return { ...e, ...(atStart ? { a0: a } : { a1: a }) }; }
        let A, B;   // the end segment's fixed end and the end that moves
        if (e.type === 'line') { const atStart = dist(pick, { x: e.x1, y: e.y1 }) < dist(pick, { x: e.x2, y: e.y2 }); A = atStart ? { x: e.x2, y: e.y2 } : { x: e.x1, y: e.y1 }; B = atStart ? { x: e.x1, y: e.y1 } : { x: e.x2, y: e.y2 }; }
        else {
          const n = e.pts.length, atStart = dist(pick, e.pts[0]) < dist(pick, e.pts[n - 1]);
          if (Math.abs((atStart ? e.pts[0].b : e.pts[n - 2].b) || 0) > 1e-12) return { error: 'type' };
          A = atStart ? e.pts[1] : e.pts[n - 2]; B = atStart ? e.pts[0] : e.pts[n - 1];
        }
        const Ls = dist(A, B), along = ((cur.x - A.x) * (B.x - A.x) + (cur.y - A.y) * (B.y - A.y)) / (Ls || 1);
        return lengthenEntity(e, pick, { delta: along - Ls });
      }
    }
  };
  /** FX (customer report 2026-11-20): the mode and its value, shown in the change prompt so nobody shortens by a forgotten Total of 1. */
  const modeText = () => S.mode === 'DE' ? t('opt.delta') + ' ' + (S.dAngle !== null ? fmt(deg(S.dAngle)) + '°' : fmtLen(c, S.delta))
    : S.mode === 'P' ? t('opt.percent') + ' ' + fmt(S.percent) + '%'
    : S.mode === 'T' ? t('opt.total') + ' ' + (S.tAngle !== null ? fmt(deg(S.tAngle)) + '°' : fmtLen(c, S.total)) : t('opt.dynamic');
  const apply = (e, point) => {
    const r = change(e, point);
    if (r.error) { c.print(t('cmd.len.err.' + r.error)); return false; }
    c.doc.change('LENGTHEN', () => c.doc.update(e.id, r));
    return true;
  };
  // as in AutoCAD: picking here measures; an option (or Enter: the last one) leads on to changing objects. FX (customer report
  // 2026-11-20): after measuring, the new total length can be typed at once (the end nearest the pick moves, the other end stays)
  let chosen = false;
  for (;;) {
    const pick = await c.entity(t('cmd.len.measure'), { options: modeOpts, none: true });
    if (!pick) break;
    if (pick.option) { await setMode(pick.option); chosen = true; break; }
    const e = c.doc.get(pick.id);
    const L = curveLength(e);
    if (L === null) { c.print(t('cmd.len.type')); continue; }
    c.print(e.type === 'arc' ? t('cmd.len.current.arc', { l: fmtLen(c, L), a: fmt(deg(normAngle(e.a1 - e.a0) || TAU)) }) : t('cmd.len.current', { l: fmtLen(c, L) }));
    if (!c.doc.editable(e) || (e.type === 'poly' && e.closed)) continue;
    c.host.setSelection(new Set([e.id]));
    const v = await c.number(t('cmd.len.newtotal'), { default: L, length: true, options: modeOpts });
    c.host.setSelection(new Set());
    if (v?.option) { await setMode(v.option); chosen = true; break; }
    if (typeof v !== 'number' || Math.abs(v - L) < 1e-12) continue;   // Enter keeps the length
    if (!(v > 0)) { c.print(t('cmd.len.err.short')); continue; }
    S.mode = 'T'; S.total = v; S.tAngle = null; S.set = true; chosen = true;
    apply(e, pick.point);
  }
  if (!chosen && !S.set) await setMode(S.mode);   // never a silent Total of 1: the first time, the value is asked
  for (;;) {
    if (S.mode === 'DY') c.preview(null);
    const pick = await c.entity(t('cmd.len.change.in', { mode: modeText() }), { none: true, options: [opt('U', t('opt.undo')), ...modeOpts] });
    if (!pick) return;
    if (pick.option === 'U') { undoInside(c); continue; }
    if (pick.option) { await setMode(pick.option); continue; }
    const e = c.doc.get(pick.id);
    if (!c.doc.editable(e)) { c.print(t('cmd.corner.err.locked')); continue; }
    let r;
    if (S.mode === 'DY') {
      c.preview((cur) => { const x = change(e, pick.point, cur); return x.error ? [] : [x]; });
      const to = await c.point(t('cmd.len.dynamic'));
      c.preview(null);
      r = change(e, pick.point, to);
      if (r.error) { c.print(t('cmd.len.err.' + r.error)); continue; }
      c.doc.change('LENGTHEN', () => c.doc.update(e.id, r));
    } else apply(e, pick.point);
  }
}, { helpKey: 'cmd.len.help' });

// ---- JOIN and MATCHPROP ----

def('JOIN', ['J'], async (c) => {
  const one = c.host.selection?.size === 1;
  let ids = await c.select(t('cmd.join.select'));
  if (one && ids.size === 1) ids = new Set([...ids, ...await c.select(t('cmd.join.select'), { fresh: true })]);   // one object was already selected (the object menu's Join): ask what to join to it
  if (ids.size < 2) { if (ids.size) c.print(t('cmd.join.two')); return; }
  const ents = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  const r = joinEntities(ents);
  if (!r.results.length) { c.print(t('cmd.join.none')); return; }
  c.doc.change('JOIN', () => {
    for (const { from, to } of r.results) {
      for (const id of from) c.doc.remove(id);
      const x = { ...to }; delete x.id;
      c.doc.add(x);
    }
  });
  const n = r.results.reduce((a, x) => a + x.from.length, 0);
  c.print(t('cmd.join.done', { n, m: r.results.length }));
  if (r.left.length) c.print(t('cmd.join.left', { n: r.left.length }));
}, { helpKey: 'cmd.join.help' });

const MATCH_KEYS = [['C', 'color', 'opt.color'], ['LA', 'layer', 'opt.layer'], ['LT', 'lt', 'props.f.lt'], ['S', 'lts', 'props.f.lts'], ['LW', 'lw', 'props.f.lw'],
  ['TR', 'tr', 'props.f.tr'], ['TH', 'th', 'props.f.th'], ['T', 'text', 'opt.text'], ['D', 'dim', 'opt.dimension'], ['H', 'hatch', 'opt.hatch'], ['PL', 'poly', 'opt.polyline']];
const MATCH_ALL = Object.fromEntries(MATCH_KEYS.map(([, k]) => [k, true]));
/** a general property: the source's own value, or none (ByLayer) when it has none */
const copyKey = (out, src, k) => { if (src[k] === undefined || src[k] === null) delete out[k]; else out[k] = src[k]; };

/** dst with the source's properties that `on` allows (layer, colour, linetype and its scale, lineweight, transparency, thickness; text
 *  height and width; dimension style; hatch pattern; a polyline's width), as AutoCAD's MATCHPROP. */
export function matchProps(src, dst, on = MATCH_ALL) {
  const out = { ...dst };
  if (on.layer) out.layer = src.layer;
  if (on.color) { out.color = src.color ?? null; copyKey(out, src, 'bookColor'); }   // FX.860: a color book name goes with its color
  for (const k of ['lt', 'lts', 'lw', 'tr', 'th']) if (on[k]) copyKey(out, src, k);
  // a polyline's width: a constant one (global, or the same at every vertex) onto the other polyline; a varying width is not copied (as AutoCAD)
  if (on.poly && src.type === 'poly' && dst.type === 'poly') {
    const ws = (src.pts || []).flatMap((q) => [q.sw ?? src.w ?? 0, q.ew ?? src.w ?? 0]);
    if (ws.every((w) => w === ws[0])) {
      const w = ws.length ? ws[0] : (src.w || 0);
      out.pts = (dst.pts || []).map(({ sw, ew, ...q }) => q);
      if (w > 0) out.w = w; else delete out.w;
    }
  }
  if (on.text && src.type === 'text' && dst.type === 'text') { out.h = src.h; out.wf = src.wf || 1; }
  if (on.dim && src.type === 'dim' && dst.type === 'dim' && src.st) { out.st = { ...src.st }; delete out.block; }
  if (on.dim && (src.type === 'tolerance' || src.type === 'dim') && dst.type === 'tolerance' && src.st) { out.st = fcfStyle(src.st); if (src.dimstyle) out.dimstyle = src.dimstyle; else delete out.dimstyle; }   // MW.1342
  if (on.hatch && src.type === 'hatch' && dst.type === 'hatch') { out.solid = !!src.solid; for (const k of ['pattern', 'pscale', 'pangle', 'piso', 'patlines', 'patdef']) { if (src[k] !== undefined) out[k] = src[k]; else delete out[k]; } }
  return out;
}

def('MATCHPROP', ['MA', 'PAINTER'], async (c) => {
  const E = c.engine;
  E.matchOn = { ...MATCH_ALL, ...E.matchOn };   // settings added later start on
  const pick = await c.entity(t('cmd.ma.source'));
  const src = c.doc.get(pick.id);
  c.host.setSelection(new Set([src.id]));
  const say = () => c.print(t('cmd.ma.active', { list: MATCH_KEYS.filter(([, k]) => E.matchOn[k]).map(([, , l]) => t(l)).join(', ') || t('cmd.ma.nothing') }));
  say();
  for (;;) {
    const ids = await c.select(t('cmd.ma.dest'), { fresh: true, options: [opt('S', t('opt.settings'))] });
    if (ids?.option === 'S') {
      for (;;) {
        const k = await c.keyword(t('cmd.ma.toggle'), { options: MATCH_KEYS.map(([key, , l]) => opt(key, t(l))), none: true });
        const key = k?.option;
        if (!key) break;
        const m = MATCH_KEYS.find((x) => x[0] === key);
        E.matchOn[m[1]] = !E.matchOn[m[1]];
        say();
      }
      continue;
    }
    ids.delete(src.id);
    if (!ids.size) return;
    let n = 0;
    c.doc.change('MATCHPROP', () => { for (const id of ids) { const d = c.doc.get(id); if (d && c.doc.editable(d)) { c.doc.update(id, matchProps(src, d, E.matchOn)); n++; } } });
    c.print(t('cmd.ma.done', { n }));
    return;
  }
}, { helpKey: 'cmd.ma.help' });

/** ROTATE and SCALE › Reference › Points: the new angle or length between two points anywhere. */
async function twoPoints(c) {
  c.preview(null);
  const p = await c.point(t('cmd.mea.p1'));
  return [p, await c.point(t('cmd.mea.p2'), { base: p })];
}

def('ROTATE', ['RO'], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id));
  const base = await c.point(t('cmd.stretch.base'));
  let copy = false, a;
  const show = (from) => { const solve = {}; c.preview((cur) => followed(c, src.map((e) => ({ id: e.id, entity: txEntity(e, mAbout(base, mRotate(angleOf(base, cur) - from))) })), solve, copy)); };   // MW.530
  for (;;) {
    show(0);
    a = await c.angle(t('cmd.mtext.rot'), { base, default: c.engine.lastRotation ?? 0, options: [opt('C', 'Copy'), opt('R', 'Reference')] });
    if (a?.option === 'C') { copy = true; c.print(t('cmd.rotate.copying')); continue; }
    if (a?.option !== 'R') break;
    // an angle that is there now, and the one it is to have
    const zero = activeUcs(c.doc)?.ang || 0;
    c.preview(null);
    const from = await c.angle(t('cmd.rotate.reference'), { default: zero, ucs: true });
    show(from);
    let to = await c.angle(t('cmd.rotate.new'), { base, default: zero, ucs: true, options: [opt('P', 'Points')] });
    if (to?.option === 'P') { const [p, q] = await twoPoints(c); to = angleOf(p, q); }
    a = normAngle(to - from);
    break;
  }
  if (a === null || a === undefined) return;
  c.engine.lastRotation = a;
  apply(c, src, mAbout(base, mRotate(a)), copy);
}, { helpKey: 'cmd.rotate.rotate_objects_about_base' });

def('SCALE', ['SC'], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id));
  const base = await c.point(t('cmd.stretch.base'));
  let copy = false, s;
  const show = (from) => c.preview((cur) => { const k = Math.max(dist(base, cur) / from, 1e-9); return src.map((e) => txEntity(e, mAbout(base, mScale(k)))); });
  for (;;) {
    show(1);
    s = await c.distance(t('cmd.scale.specify_scale_factor'), { base, factor: true, options: [opt('C', 'Copy'), opt('R', 'Reference')] });
    if (s?.option === 'C') { copy = true; c.print(t('cmd.scale.copying')); continue; }
    if (s?.option !== 'R') break;
    // a length that is there now, and the one it is to have
    c.preview(null);
    const from = await c.distance(t('cmd.scale.reference'), { default: 1 });
    if (!(from > 0)) { c.print(t('cmd.scale.reference_zero')); continue; }
    show(from);
    let to = await c.distance(t('cmd.scale.new'), { base, default: 1, options: [opt('P', 'Points')] });
    if (to?.option === 'P') { const [p, q] = await twoPoints(c); to = dist(p, q); }
    s = to / from;
    break;
  }
  if (!s) return;
  apply(c, src, mAbout(base, mScale(s)), copy);
}, { helpKey: 'cmd.scale.scale_objects_about_base' });

def('MIRROR', ['MI'], async (c) => {
  const ids = await c.select();
  if (!ids.size) return;
  const src = [...ids].map((id) => c.doc.get(id));
  const a = await c.point(t('cmd.mirror.specify_first_point_mirror'));
  c.preview((cur) => (dist(a, cur) > 1e-12 ? src.map((e) => txEntity(e, mMirror(a, cur))) : []));
  const b = await c.point(t('cmd.mirror.specify_second_point_mirror'), { base: a });
  if (dist(a, b) < 1e-12) return;
  c.preview(null);
  const k = await c.keyword(t('cmd.mirror.erase_source_objects'), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: 'N' });
  const erase = (k?.option || k) === 'Y';
  // constraints come along: onto the copies (signs and sides worked out again), or kept on the mirrored objects (ckeep.js)
  let n = 0;
  apply(c, src, mMirror(a, b), !erase, (pairs) => { n = erase ? resignAmong(c.doc, new Set(pairs.map((p) => p[0]))) : mirrorConstraints(c.doc, pairs); });
  if (n) c.print(t('cmd.mirror.constraints', { n }));
}, { helpKey: 'cmd.mirror.mirror_objects_across_line' });

def('OFFSET', ['O'], async (c) => {
  const d = await c.distance(t('cmd.offset.specify_offset_distance'), { options: [opt('T', 'Through')], default: c.engine.lastOffset ?? 'Through' });
  const through = d === 'Through' || d?.option === 'T';
  if (!through) { if (!(d > 0)) return; c.engine.lastOffset = d; } else c.engine.lastOffset = 'Through';
  c.host.setSelection(new Set());
  const capName = () => t('cmd.offset.cap.' + (c.engine.offsetCap || 'none'));
  const stateText = () => t('cmd.offset.state', { both: t(c.engine.offsetBoth ? 'cmd.offset.on' : 'cmd.offset.off'), cap: capName() });
  let said = false;
  for (;;) {
    const both = !!c.engine.offsetBoth && !through;   // MW.31: with Through there is no Both (one point decides the distance and the side)
    if (c.engine.offsetBoth && through && !said) { c.print(t('cmd.offset.both_through')); said = true; }
    if (both) {   // the result under the pointer, before the click
      const tol = c.host.pickRadius?.() ?? 1;
      c.preview((cur) => {
        let best = null, bd = tol;
        for (const x of c.doc.all()) {
          if (!['line', 'circle', 'arc', 'poly'].includes(x.type) || !c.doc.visible(x)) continue;
          for (const q of prims(x)) { const k = dist(cur, primPoint(q, closestT(q, cur))); if (k <= bd) { bd = k; best = x; } }
        }
        return best ? (offsetBoth(best, d, c.engine.offsetGapType | 0, c.engine.offsetCap || 'none').entities) : [];
      });
    }
    const pick = await c.entity(t('cmd.offset.select_object_offset') + ' [' + stateText() + ']', { none: true, options: through ? [] : [opt('B', 'Both'), opt('C', 'Cap')] });
    if (both) c.preview(null);
    if (!pick) return;
    if (pick.option === 'B') { c.engine.offsetBoth = !c.engine.offsetBoth; c.print(stateText()); continue; }
    if (pick.option === 'C') {
      const k = await c.keyword(t('cmd.offset.cap.ask'), { options: [opt('N', 'None'), opt('F', 'Flat'), opt('R', 'Round')], default: ({ none: 'N', flat: 'F', round: 'R' })[c.engine.offsetCap || 'none'] });
      const v = typeof k === 'string' ? k.toUpperCase() : k?.option;
      if (v === 'N' || v === 'F' || v === 'R') { c.engine.offsetCap = { N: 'none', F: 'flat', R: 'round' }[v]; c.print(stateText()); }
      continue;
    }
    const e = c.doc.get(pick.id);
    if (!['line', 'circle', 'arc', 'poly'].includes(e.type)) { c.print(t('cmd.offset.cannot_offset_object')); continue; }
    if (both) {
      const r = offsetBoth(e, d, c.engine.offsetGapType | 0, c.engine.offsetCap || 'none');
      if (!r.ok) { c.print(t(r.why === 'far' ? 'cmd.offset.cannot_offset_far' : 'cmd.offset.cannot_offset_object')); continue; }
      if (r.short) c.print(t('cmd.offset.cannot_offset_far'));   // on the one side
      if (r.capsIgnored && !c.engine.offsetCapSaid) { c.print(t('cmd.offset.caps_closed')); c.engine.offsetCapSaid = true; }
      c.doc.change('OFFSET', () => { for (const o of r.entities) { const n = { ...o }; delete n.id; c.doc.add(n); } });
      continue;
    }
    c.host.setSelection(new Set([e.id]));
    const distFor = (p) => (through ? Math.min(...prims(e).map((q) => dist(p, primPoint(q, closestT(q, p))))) : d);
    const quick = through && e.pts?.length > 500;   // the distance changes at every move: a long outline shows its plain copy until the click
    c.preview((cur) => (quick ? [offsetGap(e, distFor(cur), cur, c.engine.offsetGapType | 0)].filter(Boolean) : offsetAll(e, distFor(cur), cur, c.engine.offsetGapType | 0)));   // ORS.30: the corner gap setting (OFFSETGAPTYPE)
    const side = await c.point(through ? t('cmd.offset.specify_through_point') : t('cmd.offset.specify_point_side_offset'), { none: true });
    c.preview(null);
    c.host.setSelection(new Set());
    if (!side) return;
    const made = offsetAll(e, distFor(side), side, c.engine.offsetGapType | 0);   // ORS.30
    if (!made.length) { c.print(t('cmd.offset.cannot_offset_far')); continue; }
    c.doc.change('OFFSET', () => { for (const o of made) { delete o.id; c.doc.add(o); } });
  }
}, { helpKey: 'cmd.offset.parallel_copies_distance' });

function closestT(p, q) { // local import-free helper (geom.primParam without the arc rev flag)
  if (p.k === 'L') { const dx = p.x2 - p.x1, dy = p.y2 - p.y1, L = dx * dx + dy * dy; return L ? Math.max(0, Math.min(1, ((q.x - p.x1) * dx + (q.y - p.y1) * dy) / L)) : 0; }
  const a = normAngle(Math.atan2(q.y - p.cy, q.x - p.cx) - p.a0), s = p.a1 - p.a0;
  return a <= s ? a / s : (a - s < TAU - a ? 1 : 0);
}

/** Entities whose bounds overlap e's (padded) — candidate cutting edges and boundaries. */
function near(c, e, pad = 0) {
  const usable = (o) => c.doc.visible(o) && o.type !== 'text' && o.type !== 'point';
  if (UNBOUNDED.has(e.type)) return c.doc.all().filter((o) => o.id !== e.id && usable(o));   // a construction line reaches everything (DR.6)
  const b = entityBounds(e, c.doc.blocks);
  if (!validBounds(b)) return [];
  const p = pad || Math.max(b.maxX - b.minX, b.maxY - b.minY) * 0.01;
  return c.doc.all().filter((o) => {
    if (!usable(o)) return false;
    if (UNBOUNDED.has(o.type)) return true;   // no bounds to compare: the intersection test decides
    const ob = c.host.boundsOf ? c.host.boundsOf(o) : entityBounds(o, c.doc.blocks);
    return ob.maxX >= b.minX - p && ob.minX <= b.maxX + p && ob.maxY >= b.minY - p && ob.minY <= b.maxY + p;
  });
}

// ---- TRIM and EXTEND (0.4 part 2, T.1–T.3) ----
// Quick mode (default; every object is a cutting edge or boundary) or Standard (the edges you choose). Click a piece, drag
// a freehand path through several (one undo step), click two empty points for a fence, or type F (fence) / C (crossing).
// Shift switches trim ↔ extend for that pick. While the pointer rests or drags, what will go (or be added) shows greyed
// and dashed (preview entities with `ghost`). Quick mode erases an object nothing crosses, as AutoCAD 2021+ does.

const TRIMMABLE = new Set(['line', 'arc', 'circle', 'poly', 'xline', 'ray']);

/** The session's TRIM/EXTEND settings (AutoCAD's TRIMEXTENDMODE and EDGEMODE), kept on the engine like FILLET's radius. */
function trimState(c) { const en = c.engine; en.trimMode ||= 'quick'; en.edgeMode ||= 0; return en; }

/** Cutting edges (or boundaries) for e: the chosen ones in Standard mode, else every visible object round it; with `meets` (trimReach, extendReach)
 *  only those whose box it takes, so a line across a drawing does not look into every object of it. */
function trimEdgesFor(c, edges, e, all = false, meets = null) {
  if (edges) return [...edges].map((id) => c.doc.get(id)).filter((o) => o && o.id !== e.id && c.doc.visible(o) && o.type !== 'text' && o.type !== 'point');
  const reached = (o) => { if (!meets || endless(o, c.doc.blocks)) return true; const b = c.host.boundsOf ? c.host.boundsOf(o) : entityBounds(o, c.doc.blocks); return !validBounds(b) || meets(b, o.r); };
  if (all) return c.doc.all().filter((o) => o.id !== e.id && c.doc.visible(o) && o.type !== 'text' && o.type !== 'point' && reached(o));
  return near(c, e).filter(reached);
}

/** e in pieces at its cutting edges (geom.trimSplit). `memo` keeps them while nothing changes: a pointer moving along one object asks again and again. */
function splitOf(c, s, edges, e, memo) {
  const edgeExtend = s.edgeMode === 1;
  return stillSo(memo, c, e, 'trim:' + edgeExtend, () => trimSplit(e, trimEdgesFor(c, edges, e, edgeExtend, edgeExtend ? null : trimReach(e)), c.doc.blocks, { edgeExtend }));   // implied edges can reach from far
}
/** make()'s answer for e, kept in `memo` (one per running command) until the drawing, what is hidden in it or the chosen edges change. */
function stillSo(memo, c, e, key, make) {
  if (!memo) return make();
  const v = c.doc.version + ':' + (c.doc.orsHiddenVersion || 0);   // hiding objects is no change of the drawing (objhide.js)
  if (memo.version !== v || memo.space !== c.doc.space) { memo.version = v; memo.space = c.doc.space; memo.map = new Map(); }
  const k = e.id + ':' + key, hit = memo.map.get(k);
  if (hit && hit.e === e) return hit.r;
  const r = make();
  memo.map.set(k, { e, r });
  return r;
}

/** Objects a path (open run of points) or a crossing window reaches: candidates for a multi-object trim or extend. */
function trimCandidates(c, how) {
  if (how.window) return c.host.pickWindow ? c.host.pickWindow(how.window, true).map((id) => c.doc.get(id)).filter(Boolean)
    : c.doc.all().filter((e) => c.doc.editable(e) && inWindow(e, how.window, true, c.doc.blocks));
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const p of how.path) { b.minX = Math.min(b.minX, p.x); b.minY = Math.min(b.minY, p.y); b.maxX = Math.max(b.maxX, p.x); b.maxY = Math.max(b.maxY, p.y); }
  return c.doc.all().filter((e) => {
    if (!c.doc.editable(e) || !TRIMMABLE.has(e.type)) return false;
    if (UNBOUNDED.has(e.type)) return true;   // crossings decide (DR.6)
    const eb = c.host.boundsOf ? c.host.boundsOf(e) : entityBounds(e, c.doc.blocks);
    return validBounds(eb) && eb.maxX >= b.minX && eb.minX <= b.maxX && eb.maxY >= b.minY && eb.minY <= b.maxY;
  });
}

/**
 * What a trim would remove, before anything changes: { list: [{ e, split, gone }] } (gone = piece indexes of
 * geom.trimSplit), or { refused: e } for an object TRIM does not cut. `how` is { pick: {id, point} } | { path: pts } |
 * { window: rect }. Standard mode leaves alone an object no chosen edge crosses; Quick mode removes it whole.
 */
function trimPlan(c, s, edges, how, memo = null) {
  const quick = s.trimMode !== 'standard';
  const usable = (split) => split && (quick || split.pieces.length > 1 || (split.closed && !split.pieces[0].whole));
  if (how.pick) {
    const e = c.doc.get(how.pick.id);
    if (!e || !TRIMMABLE.has(e.type) || !c.doc.editable(e)) return { refused: e || null, list: [] };
    const split = splitOf(c, s, edges, e, memo);
    return { list: usable(split) ? [{ e, split, gone: new Set([pieceAt(split, how.pick.point)]) }] : [] };
  }
  const list = [];
  for (const e of trimCandidates(c, how)) {
    if (!TRIMMABLE.has(e.type)) continue;
    const hits = how.path ? pathCrossings(e, how.path, c.doc.blocks) : null;
    if (hits && !hits.length) continue;
    const split = splitOf(c, s, edges, e, memo);
    if (!usable(split)) continue;
    const gone = new Set();
    if (hits) for (const x of hits) gone.add(pieceAt(split, x));
    else split.pieces.forEach((_, i) => { const pc = pieceEntity(split, i); if (pc && inWindow(pc, how.window, true, c.doc.blocks)) gone.add(i); });
    if (gone.size) list.push({ e, split, gone });
  }
  return { list };
}

/** Carry out a trimPlan in one undo step. → { n (objects changed), erased, kept (constraints kept) }. */
function applyTrim(c, list) {
  let n = 0, erased = 0, kept = 0;
  if (!list.length) return { n, erased, kept };
  c.doc.change('TRIM', () => {
    for (const { e, split, gone } of list) {
      if (!c.doc.get(e.id)) continue;
      const out = trimResult(split, gone);
      if (!out) continue;
      n++;
      // the first piece keeps the object's id, so its constraints can stay with it (ckeep.js)
      const pieces = [];
      out.forEach((piece, i) => {
        const p = { ...piece }; delete p.id;
        const id = i === 0 ? (c.doc.update(e.id, { ...p, id: e.id }), e.id) : c.doc.add(p).id;
        pieces.push({ id, e: c.doc.get(id), ...pieceRange(e, c.doc.get(id)) });
      });
      if (!out.length) { c.doc.remove(e.id); erased++; }
      kept += trimConstraints(c.doc, e, pieces)?.kept || 0;
    }
  });
  return { n, erased, kept };
}

/** What an extend would do: [{ e, nu }]. A pick extends the end nearest it; a path, the end nearest where it crosses. */
function extendPlan(c, s, edges, how, memo = null) {
  const opts = { edgeExtend: s.edgeMode === 1 };
  const one = (e, at) => {
    if (!e || !c.doc.editable(e) || !['line', 'arc', 'poly'].includes(e.type)) return null;
    const nu = stillSo(memo, c, e, 'extend:' + extendsStart(e, at) + opts.edgeExtend, () => extendEntity(e, trimEdgesFor(c, edges, e, true, opts.edgeExtend ? null : extendReach(e, at)), at, c.doc.blocks, opts));
    return nu ? { e, nu } : null;
  };
  if (how.pick) { const r = one(c.doc.get(how.pick.id), how.pick.point); return r ? [r] : []; }
  const out = [];
  for (const e of trimCandidates(c, how)) {
    let at;
    if (how.path) { const hits = pathCrossings(e, how.path, c.doc.blocks); if (!hits.length) continue; at = hits[0]; }
    else at = { x: (how.window.minX + how.window.maxX) / 2, y: (how.window.minY + how.window.maxY) / 2 };
    const r = one(e, at);
    if (r) out.push(r);
  }
  return out;
}

function applyExtend(c, list) {
  if (list.length) c.doc.change('EXTEND', () => { for (const { e, nu } of list) if (c.doc.get(e.id)) c.doc.update(e.id, nu); });
  return list.length;
}

/** Preview entities: the pieces a trim would remove, or the parts an extend would add, greyed and dashed. */
function trimGhosts(c, s, edges, cur, extend, memo, path = c.engine.dragPath) {
  let how;
  if (path && path.length > 1) how = { path };
  else { const id = cur && c.host.pickAt?.(cur); if (!id) return []; how = { pick: { id, point: cur } }; }
  const ghost = (e) => (e ? { ...e, ghost: true } : null);
  if (extend) return extendPlan(c, s, edges, how, memo).map(({ e, nu }) => ghost(extensionPart(e, nu))).filter(Boolean);
  return trimPlan(c, s, edges, how, memo).list.flatMap(({ split, gone }) => [...gone].map((i) => ghost(pieceEntity(split, i)))).filter(Boolean);
}

async function trimOrExtend(c, isTrim) {
  let s = trimState(c);
  const began = c.doc.undoStack.length;
  // a LISP routine that gives the edges first gets Standard mode; the person's own setting stays
  if (inRoutine(c, isTrim ? 'TRIM' : 'EXTEND') && edgesFirst(nextAnswers(c))) s = { trimMode: 'standard', edgeMode: s.edgeMode };
  let edges = null;   // Standard mode: the chosen cutting edges / boundaries (null = every object)
  let memo = {};      // what the preview found, for the next pointer move (stillSo); the trim itself always looks again
  const chooseEdges = async () => {
    memo = {};
    const ids = await c.select(t(isTrim ? 'cmd.trim.edges' : 'cmd.extend.edges'));
    edges = ids.size ? new Set(ids) : null;
    c.host.setSelection(new Set());
    c.print(edges ? t('cmd.trim.edges.n', { n: edges.size }) : t('cmd.trim.edges.all'));
  };
  // TRIMEXTENDMODE (0.6 DF.13) and how a drag on an empty spot picks (Settings › CadCraft: a path, or a window)
  const dragMode = () => (c.host.settings?.trimDrag === 'window' ? 'window' : 'path');
  const settingsLine = () => c.print(t('cmd.trim.settings2', { mode: t(s.trimMode === 'standard' ? 'opt.standard' : 'opt.quick'), var: s.trimMode === 'standard' ? 0 : 1,
    edge: t(s.edgeMode === 1 ? 'opt.extend' : 'opt.noextend'), drag: t(dragMode() === 'window' ? 'cmd.trim.drag.window' : 'cmd.trim.drag.path') }));
  settingsLine();
  if (s.trimMode === 'standard') await chooseEdges(); else c.host.setSelection(new Set());
  const run = (how, doTrim) => {
    if (doTrim && how.pick) { const hr = trimHatchAt(c.doc, how.pick.id, how.pick.point, edges); if (hr) { c.print(t(hr.error ? 'hatchtrim.err.' + hr.error : 'hatchtrim.done')); return; } }   // ORS.29: a picked hatch loses the piece on that side of the cutting edges (hatch-trim.js)
    if (doTrim) {
      const plan = trimPlan(c, s, edges, how);
      if (plan.refused !== undefined) { c.print(t('cmd.trim.cannot')); return; }
      if (!plan.list.length) { c.print(t(how.pick ? 'cmd.trim.nothing' : 'cmd.trim.nothing.path')); return; }
      const r = applyTrim(c, plan.list);
      if (!how.pick) c.print(t('cmd.trim.done', { n: r.n }));
      if (r.erased && s.trimMode !== 'standard' && plan.list.some(({ split }) => split.pieces.length === 1)) c.print(t('cmd.trim.erased', { n: r.erased }));
      if (r.kept) c.print(t('cmd.trim.constraints', { n: r.kept }));
    } else {
      const list = extendPlan(c, s, edges, how);
      if (!list.length) { c.print(t(how.pick ? 'cmd.extend.nothing' : 'cmd.extend.nothing.path')); return; }
      const n = applyExtend(c, list);
      if (!how.pick) c.print(t('cmd.extend.done', { n }));
    }
  };
  const options = isTrim
    ? [opt('T', t('opt.cuttingedges')), opt('F', t('sel.opt.fence')), opt('C', t('sel.opt.crossing')), opt('O', t('opt.mode')), opt('E', t('opt.edge')), opt('R', t('opt.erase')), opt('U', t('opt.undo'))]
    : [opt('B', t('opt.boundaryedges')), opt('F', t('sel.opt.fence')), opt('C', t('sel.opt.crossing')), opt('O', t('opt.mode')), opt('E', t('opt.edge')), opt('U', t('opt.undo'))];
  const flips = (shift) => isTrim !== !!shift;   // true = this one trims
  for (;;) {
    c.preview((cur) => trimGhosts(c, s, edges, cur, !flips(c.host.shift), memo));
    const r = await c.entity(t(isTrim ? 'cmd.trim.pick' : 'cmd.extend.pick'), { none: true, path: true, empty: true, options });
    if (!r) return;
    if (r.option) {
      switch (r.option) {
        case 'U': undoInside(c, began); break;
        case 'T': case 'B': s.trimMode = 'standard'; c.preview(null); await chooseEdges(); break;
        case 'O': {
          c.preview(null);
          const k = await c.keyword(t('cmd.trim.mode.ask'), { options: [opt('Q', t('opt.quick')), opt('S', t('opt.standard'))], default: s.trimMode === 'standard' ? 'S' : 'Q' });
          const v = typeof k === 'string' ? k.toUpperCase() : k?.option;
          if (v === 'S') { s.trimMode = 'standard'; await chooseEdges(); } else if (v === 'Q') { s.trimMode = 'quick'; edges = null; memo = {}; }
          settingsLine();
          break;
        }
        case 'E': {
          c.preview(null);
          const k = await c.keyword(t('cmd.trim.edge.ask'), { options: [opt('E', t('opt.extend')), opt('N', t('opt.noextend'))], default: s.edgeMode === 1 ? 'E' : 'N' });
          const v = typeof k === 'string' ? k.toUpperCase() : k?.option;
          if (v === 'E') s.edgeMode = 1; else if (v === 'N') s.edgeMode = 0;
          c.engine.edgeMode = s.edgeMode;
          settingsLine();
          break;
        }
        case 'R': {
          c.preview(null);
          const ids = [...await c.select(t('cmd.trim.erase.select'), { fresh: true })].filter((id) => c.doc.get(id) && c.doc.editable(c.doc.get(id)));
          if (ids.length) c.doc.change('ERASE', () => { for (const id of ids) c.doc.remove(id); });
          c.host.setSelection(new Set());
          break;
        }
        case 'F': {
          const pts = [];
          for (;;) {
            c.preview((cur) => [...(pts.length ? [{ type: 'poly', closed: false, pts: [...pts, cur].map((p) => ({ x: p.x, y: p.y, b: 0 })) }] : []), ...(pts.length ? trimGhosts(c, s, edges, cur, !isTrim, memo, [...pts, cur]) : [])]);
            const p = await c.point(pts.length ? t('sel.fence.next') : t('sel.fence.first'), { base: pts[pts.length - 1], none: true, options: pts.length ? [opt('U', t('opt.undo'))] : [] });
            if (!p) break;
            if (p.option === 'U') { pts.pop(); continue; }
            pts.push({ x: p.x, y: p.y });
          }
          if (pts.length >= 2) run({ path: pts }, isTrim);
          break;
        }
        case 'C': {
          c.preview(null);
          const a = await c.point(t('sel.window.first'));
          c.preview((cur) => [rect(a, cur)]);
          const b = await c.point(t('sel.window.second'), { base: a });
          run({ window: { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) } }, isTrim);
          break;
        }
        default: break;
      }
      continue;
    }
    if (r.path) { run({ path: r.path }, flips(r.shift)); continue; }
    if (r.window) { run({ window: r.window }, flips(r.shift)); continue; }   // a dragged window (Settings › CadCraft › Dragging to trim and extend: Window)
    if (r.empty) {
      // two clicks on empty spots: a fence between them
      const a = r.empty;
      c.preview((cur) => [{ type: 'line', x1: a.x, y1: a.y, x2: cur.x, y2: cur.y }, ...trimGhosts(c, s, edges, cur, !flips(c.host.shift), memo, [a, cur])]);
      const b = await c.point(t('cmd.trim.fence.second'), { base: a, none: true });
      if (b && typeof b.x === 'number') run({ path: [a, b] }, flips(c.host.shift));
      continue;
    }
    run({ pick: r }, flips(r.shift));
  }
}

def('TRIM', ['TR'], (c) => trimOrExtend(c, true), { helpKey: 'cmd.trim.help' });
// 0.6 DF.13: AutoCAD's variable: 1 Quick (every object is a cutting edge), 0 Standard (choose the edges first)
def('TRIMEXTENDMODE', [], async (c) => {
  const s = trimState(c);
  const n = await c.number(t('cmd.trimextendmode.ask'), { default: s.trimMode === 'standard' ? 0 : 1 });
  if (n !== 0 && n !== 1) { c.print(t('cmd.trimextendmode.range')); return; }
  s.trimMode = n === 0 ? 'standard' : 'quick';
  c.print(t('cmd.trimextendmode.set', { n, mode: t(n === 0 ? 'opt.standard' : 'opt.quick') }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.trimextendmode.help' });
def('EXTEND', ['EX'], (c) => trimOrExtend(c, false), { helpKey: 'cmd.extend.help' });

/** Where a trimmed piece lies along the original line or arc: { t0, t1 } (0…1). */
function pieceRange(orig, piece) {
  if (!piece || orig.type === 'circle' || orig.type === 'poly') return { t0: 0, t1: 1 };
  const ends = orig.type === 'line' ? [{ x: piece.x1, y: piece.y1 }, { x: piece.x2, y: piece.y2 }] : [polar({ x: piece.cx, y: piece.cy }, piece.a0, piece.r), polar({ x: piece.cx, y: piece.cy }, piece.a1, piece.r)];
  return { t0: paramOn(orig, ends[0]), t1: paramOn(orig, ends[1]) };
}

function undoInside(c, from = 0) {   // from: the steps there were when the command began (a routine's own go before it)
  if (c.doc.undoStack.length > Math.max(from, c.engine.cmdMark ?? 0)) { c.doc.undo(); c.doc.redoStack.length = 0; } else c.print(t('cmd.extend.nothing_undo_command'));
}

// ---- corners: FILLET and CHAMFER (geom.js filletPair / chamferPair / polyCorners) ----

const CORNER_ERR = {
  fillet: { type: 'cmd.fillet.err.type', large: 'cmd.fillet.err.large', none: 'cmd.fillet.err.none', parallel: 'cmd.chamfer.err.parallel' },
  chamfer: { type: 'cmd.chamfer.err.type', large: 'cmd.chamfer.err.large', none: 'cmd.chamfer.err.parallel', parallel: 'cmd.chamfer.err.parallel', angle: 'cmd.chamfer.err.angle' },
  both: { same: 'cmd.corner.err.same', collinear: 'cmd.corner.err.collinear', middle: 'cmd.corner.err.middle' },
};
const cornerError = (kind, code) => t(CORNER_ERR[kind][code] || CORNER_ERR.both[code] || 'cmd.corner.err.none');
const trimLabel = (c) => t(c.engine.cornerTrim === false ? 'cmd.corner.mode.notrim' : 'cmd.corner.mode.trim');

/** Pick an object for a corner: → { target } | { option } | null (Enter). Locked and unsupported picks ask again. */
async function cornerPick(c, prompt, options, none = true) {
  for (;;) {
    const a = await c.entity(prompt, { options, none });
    if (!a || a.option) return a;
    const e = c.doc.get(a.id);
    if (!c.doc.editable(e)) { c.print(t('cmd.corner.err.locked')); continue; }
    const target = cornerTarget(e, a.point);
    if (!target) return { target: null, e };
    return { target, shift: !!a.shift };
  }
}

/** Apply a corner result as one step; → true when it was made. */
function applyCorner(c, kind, r, label) {
  if (!r.ok) { c.print(cornerError(kind, r.error)); return false; }
  if (!r.edits.length && !r.add.length) { c.print(t('cmd.corner.nothing')); return true; }
  c.doc.change(label, () => {
    for (const e of r.edits) c.doc.update(e.id, e);
    for (const e of r.add) c.doc.add(e);
  });
  return true;
}

/** Preview of the corner with the object under the cursor as the second pick. */
function cornerPreview(c, first, make) {
  c.preview((cur) => {
    const id = c.host.pickAt?.(cur);
    const e = id && c.doc.get(id);
    if (!e || !c.doc.editable(e)) return [];
    const r = make(cornerTarget(e, cur));
    return r && r.ok ? [...r.edits, ...r.add] : [];
  });
}

/** The P option: every corner of one polyline. */
async function polyCornerCmd(c, kind, settings) {
  for (;;) {
    const p = await cornerPick(c, t('cmd.corner.poly'), settings.options, false);
    if (p.option) { await settings.ask(p.option); continue; }
    const e = p.target?.e || p.e;
    if (e?.type !== 'poly') { c.print(t('cmd.corner.notpoly')); continue; }
    const r = polyCorners(e, kind, settings.spec());
    if (r.done || r.removed) c.doc.change(kind === 'fillet' ? 'FILLET' : 'CHAMFER', () => c.doc.update(e.id, r.e));
    c.print(r.done ? t(kind === 'fillet' ? 'cmd.fillet.poly.done' : 'cmd.chamfer.poly.done', { n: r.done }) : t('cmd.corner.poly.none'));
    if (r.short) c.print(t('cmd.corner.poly.short', { n: r.short }));
    if (r.arcs) c.print(t('cmd.corner.poly.arcs', { n: r.arcs }));
    return;
  }
}

async function askTrimMode(c) {
  const k = await c.keyword(t('cmd.corner.trim'), { options: [opt('T', t('opt.trim')), opt('N', t('opt.notrim'))], default: c.engine.cornerTrim === false ? 'N' : 'T' });
  c.engine.cornerTrim = (k?.option || k) !== 'N';
}

def('FILLET', ['F'], async (c) => {
  const E = c.engine;
  E.filletR ??= 0;
  c.host.setSelection(new Set());
  let multiple = false;
  const askRadius = async () => { const r = await c.distance(t('cmd.fillet.radius'), { default: E.filletR }); if (typeof r === 'number') E.filletR = r; };
  const poly = { options: [opt('R', t('opt.radius'))], ask: askRadius, spec: () => E.filletR };
  c.print(t('cmd.fillet.settings', { mode: trimLabel(c), r: fmt(E.filletR) }));
  for (;;) {
    const a = await cornerPick(c, t('cmd.fillet.first'), [opt('U', t('opt.undo')), opt('P', t('opt.polyline')), opt('R', t('opt.radius')), opt('T', t('opt.trim')), opt('M', t('opt.multiple'))]);
    if (!a) return;
    if (a.option === 'U') { undoInside(c); continue; }
    if (a.option === 'R') { await askRadius(); continue; }
    if (a.option === 'T') { await askTrimMode(c); continue; }
    if (a.option === 'M') { multiple = true; continue; }
    if (a.option === 'P') { await polyCornerCmd(c, 'fillet', poly); if (multiple) continue; return; }
    if (!a.target) { c.print(t('cmd.fillet.err.type')); continue; }
    c.host.setSelection(new Set([a.target.e.id]));
    const opts = () => ({ trim: E.cornerTrim !== false, current: c.doc.current });
    cornerPreview(c, a.target, (tb) => filletPair(a.target, tb, E.filletR, opts()));
    let b;
    for (;;) {
      b = await cornerPick(c, t('cmd.fillet.second'), [opt('R', t('opt.radius'))], false);
      if (b.option === 'R') { await askRadius(); continue; }
      break;
    }
    c.preview(null);
    c.host.setSelection(new Set());
    if (!b.target) { c.print(t('cmd.fillet.err.type')); continue; }
    const r = filletPair(a.target, b.target, b.shift ? 0 : E.filletR, opts());
    if (r.ok && r.semicircle) c.print(t('cmd.fillet.parallel'));
    if (!applyCorner(c, 'fillet', r, 'FILLET')) continue;
    if (!multiple) return;
  }
}, { helpKey: 'cmd.fillet.help' });

def('CHAMFER', ['CHA'], async (c) => {
  const E = c.engine;
  E.chamfer ??= { method: 'D', d1: 0, d2: 0, len: 0, ang: 0 };
  const S = E.chamfer;
  c.host.setSelection(new Set());
  let multiple = false;
  const askDist = async () => {
    const d1 = await c.distance(t('cmd.chamfer.d1'), { default: S.d1 });
    if (typeof d1 === 'number') { S.d1 = d1; S.d2 = d1; }
    const d2 = await c.distance(t('cmd.chamfer.d2'), { default: S.d2 });
    if (typeof d2 === 'number') S.d2 = d2;
    S.method = 'D';
  };
  const askAngle = async () => {
    const len = await c.distance(t('cmd.chamfer.len'), { default: S.len });
    if (typeof len === 'number') S.len = len;
    const ang = await c.angle(t('cmd.chamfer.ang'), { default: S.ang });
    if (typeof ang === 'number') S.ang = normAngle(ang);
    S.method = 'A';
  };
  const askMethod = async () => {
    const k = await c.keyword(t('cmd.chamfer.method'), { options: [opt('D', t('opt.distance')), opt('A', t('opt.angle'))], default: S.method });
    S.method = (k?.option || k) === 'A' ? 'A' : 'D';
  };
  const askOpt = async (o) => { if (o === 'D') await askDist(); else if (o === 'A') await askAngle(); else if (o === 'E') await askMethod(); };
  const setOpts = [opt('D', t('opt.distance')), opt('A', t('opt.angle')), opt('E', t('opt.method'))];
  const poly = { options: setOpts, ask: askOpt, spec: () => ({ ...S }) };
  c.print(S.method === 'A'
    ? t('cmd.chamfer.settings.angle', { mode: trimLabel(c), len: fmt(S.len), ang: fmt(deg(S.ang)) })
    : t('cmd.chamfer.settings', { mode: trimLabel(c), d1: fmt(S.d1), d2: fmt(S.d2) }));
  for (;;) {
    const a = await cornerPick(c, t('cmd.chamfer.first'), [opt('U', t('opt.undo')), opt('P', t('opt.polyline')), ...setOpts, opt('T', t('opt.trim')), opt('M', t('opt.multiple'))]);
    if (!a) return;
    if (a.option === 'U') { undoInside(c); continue; }
    if (a.option === 'T') { await askTrimMode(c); continue; }
    if (a.option === 'M') { multiple = true; continue; }
    if (a.option === 'P') { await polyCornerCmd(c, 'chamfer', poly); if (multiple) continue; return; }
    if (a.option) { await askOpt(a.option); continue; }
    if (!a.target || a.target.prim.k !== 'L') { c.print(t('cmd.chamfer.err.type')); continue; }
    c.host.setSelection(new Set([a.target.e.id]));
    const opts = () => ({ trim: E.cornerTrim !== false, current: c.doc.current });
    cornerPreview(c, a.target, (tb) => chamferPair(a.target, tb, S, opts()));
    let b;
    for (;;) {
      b = await cornerPick(c, t('cmd.chamfer.second'), setOpts, false);
      if (b.option) { await askOpt(b.option); continue; }
      break;
    }
    c.preview(null);
    c.host.setSelection(new Set());
    if (!b.target) { c.print(t('cmd.chamfer.err.type')); continue; }
    const r = chamferPair(a.target, b.target, b.shift ? { method: 'D', d1: 0, d2: 0 } : S, opts());
    if (!applyCorner(c, 'chamfer', r, 'CHAMFER')) continue;
    if (!multiple) return;
  }
}, { helpKey: 'cmd.chamfer.help' });

/** The linked drawing (xref.js) a block belongs to — its root's name — or null for an ordinary block (read-only: C35). */
const linkOf = (doc, name) => {
  const b = doc.blocks.get(name);
  if (!b?.xref) return null;
  return isXrefRoot(b) ? b.name : b.xref.of;
};

def('EXPLODE', ['X'], async (c) => {
  const ids = await c.select();
  let n = 0;
  const linked = new Set();
  c.doc.change('EXPLODE', () => {
    for (const id of ids) {
      const e = c.doc.get(id);
      const link = e?.type === 'insert' ? linkOf(c.doc, e.block) : null;
      if (link) { linked.add(link); continue; }
      const parts = explodeArray(c.doc, e) || explodeEntity(e, c.doc.blocks);   // ORS.2: an array goes back to plain copies
      if (!parts) continue;
      c.doc.remove(id);
      for (const p of parts) c.doc.add(p);
      n++;
    }
  });
  c.host.setSelection(new Set());
  for (const name of linked) c.print(t('cmd.xref.readonly', { name }));
  const grouped = !n && [...(ids || [])].some((id) => clickGroups(c.doc.get(id)).length);   // FX.723 (m-1743): a group is not a block: say what takes it apart
  if (n || !linked.size) c.print(n ? n + ' exploded' : t(grouped ? 'cmd.explode.grouped' : 'cmd.explode.only_polylines_block_references'));
}, { helpKey: 'cmd.explode.break_polylines_blocks_dimensions' });

// ---- dimensions ----

const dimEnt = (c, e) => ent(c, { type: 'dim', text: '', st: { ...c.doc.current.dim }, ...(c.doc.current.dimstyle ? { dimstyle: c.doc.current.dimstyle } : {}), ...newDimAnno(c.doc), ...e });   // MW.568: an annotative dimension style makes annotative dimensions   // the current named style (dimstyles.js)
const P = (p) => ({ x: p.x, y: p.y });

/** Ask where the dimension line goes, previewing; options for text and (linear) direction. */
async function placeDim(c, make, { linear = false, zs = [], ties = null, chains = false } = {}) {
  let text = '', fixedRot = null;
  for (;;) {
    c.preview((cur) => { const d = make(cur, fixedRot, text); return d ? [d] : []; });
    const options = [opt('T', 'Text'), ...(linear ? [opt('H', 'Horizontal'), opt('V', 'Vertical'), opt('R', 'Rotated')] : []), ...(chains ? [dimContinuousOpt()] : [])];
    const p = await c.point(t('cmd.explode.specify_dimension_line_location'), { options });
    if (p.option === 'T') {
      const t = await c.string('Enter dimension text (<> is the measured value, Enter keeps it)');
      text = t.trim() === '' ? '' : t;
      continue;
    }
    if (p.option === 'C') { toggleDimContinuous(c); continue; }
    if (p.option === 'H') { fixedRot = normAngle(activeUcs(c.doc)?.ang || 0); continue; }   // along the UCS (DR.8)
    if (p.option === 'V') { fixedRot = normAngle((activeUcs(c.doc)?.ang || 0) + Math.PI / 2); continue; }
    if (p.option === 'R') { const a = await c.angle(t('cmd.explode.specify_angle_dimension_line'), { default: activeUcs(c.doc)?.ang || 0, ucs: true }); fixedRot = a ?? 0; continue; }
    const d = make(p, fixedRot, text);
    if (!d) { c.print(t('cmd.explode.pick_point_inside_angle')); continue; }
    c.preview(null);
    const made = c.doc.change('DIM', () => tieToSolids(c.doc, tieToWalls(c.doc, c.doc.add(d)), zs, ties));   // on wall centre lines: it follows the walls (#1973); on 3D solids: it follows them (MW.1528)
    c.engine.lastDim = made.id;
    c.print('Dimension text = ' + formatMeasure(made));
    return made;
  }
}

/** Horizontal or vertical, as AutoCAD picks it from where the dimension line goes. */
/** Horizontal or vertical by where the dimension line goes — in the UCS (DR.8): its X axis is "horizontal". */
function linearRot(p1, p2, cur, u = null) {
  const a = toUcs(u, p1), b = toUcs(u, p2), q = toUcs(u, cur), base = u ? u.ang : 0;
  const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x), minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
  const outX = q.x < minX ? minX - q.x : q.x > maxX ? q.x - maxX : 0;
  const outY = q.y < minY ? minY - q.y : q.y > maxY ? q.y - maxY : 0;
  return normAngle(base + (outY >= outX ? 0 : Math.PI / 2));
}

/** s-3371: DIMLINEAR / DIMALIGNED can go on from the end of the last dimension until Enter. Off unless switched on; remembered on this device. */
const DIM_CONTINUOUS_KEY = 'cc-dim-continuous';
let dimContinuousHeld = false;   // where there is no storage (tests, a browser that blocks it): for this session
function dimContinuous() {
  try { const v = globalThis.localStorage?.getItem(DIM_CONTINUOUS_KEY); if (v === '1' || v === '0') return v === '1'; } catch { /* blocked */ }
  return dimContinuousHeld;
}
const dimContinuousOpt = () => (!dimContinuous() ? opt('C', t('cmd.dim.continuous_off')) : opt('C', t('cmd.dim.continuous_on')));
function toggleDimContinuous(c) {
  const on = !dimContinuous();
  dimContinuousHeld = on;
  try { globalThis.localStorage?.setItem(DIM_CONTINUOUS_KEY, on ? '1' : '0'); } catch { /* blocked */ }
  c.print(t(on ? 'cmd.dim.continuous_now_on' : 'cmd.dim.continuous_now_off'));
}

/** Two extension line origins: picked points, or (Enter) an object's ends. */
async function twoOrigins(c) {
  let a;
  for (;;) {
    a = await c.point(t('cmd.explode.specify_first_extension_line'), { none: true, options: [opt('S', t('cmd.area.object')), dimContinuousOpt()] });
    if (a?.option !== 'C') break;
    toggleDimContinuous(c);
  }
  if (a && a.option !== 'S') {
    const b = await c.point(t('cmd.explode.specify_second_extension_line'), { base: a });
    return Object.assign([P(a), P(b)], { zs: [a.z, b.z] });   // the heights picked in 3D say which corner of a solid is meant
  }
  for (;;) {
    const pick = await c.entity(t('cmd.explode.select_object_dimension'));
    const e = c.doc.get(pick.id);
    if (e.type === 'line') return [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }];
    if (e.type === 'arc') return [polar({ x: e.cx, y: e.cy }, e.a0, e.r), polar({ x: e.cx, y: e.cy }, e.a1, e.r)];
    if (e.type === 'circle') return [{ x: e.cx - e.r, y: e.cy }, { x: e.cx + e.r, y: e.cy }];
    if (e.type === 'poly') {
      const ps = prims(e); let best = ps[0], bd = Infinity;
      for (const q of ps) { const d = dist(pick.point, primPoint(q, 0.5)); if (d < bd) { bd = d; best = q; } }
      return [primPoint(best, 0), primPoint(best, 1)];
    }
    c.print(t('cmd.explode.pick_line_arc_circle'));
  }
}

def('DIMLINEAR', ['DLI', 'DIMLIN'], async (c) => {
  const origins = await twoOrigins(c), [p1, p2] = origins;
  const made = await placeDim(c, (cur, rot, text) => dimEnt(c, { kind: 'linear', p1, p2, loc: P(cur), rot: rot ?? linearRot(p1, p2, cur, activeUcs(c.doc)), text }), { linear: true, zs: origins.zs, chains: true });
  if (made && dimContinuous()) await chain(c, false, made);
}, { helpKey: 'cmd.dimlinear.horizontal_vertical_distance_r' });

def('DIMALIGNED', ['DAL', 'DIMALI'], async (c) => {
  const origins = await twoOrigins(c), [p1, p2] = origins;
  if (dist(p1, p2) < 1e-12) { c.print(t('cmd.dimaligned.two_points_same')); return; }
  const made = await placeDim(c, (cur, _r, text) => dimEnt(c, { kind: 'aligned', p1, p2, loc: P(cur), text }), { zs: origins.zs, chains: true });
  if (made && dimContinuous()) await chain(c, false, made);
}, { helpKey: 'cmd.dimaligned.true_distance_between_two' });

async function radial(c, kind) {
  for (;;) {
    // MW.1528: no object under the pointer: the round edge of a 3D solid there, if any
    const pick = await c.entity(t('cmd.mea.arc'), { miss: (p, tol) => { const solid = c.doc.space === c.doc.model ? rimAt(c.doc, p, tol, p.z) : null; return solid ? { solid, point: p } : null; } });
    const e = pick.solid ? { type: 'circle', cx: pick.solid.c.x, cy: pick.solid.c.y, r: pick.solid.r } : c.doc.get(pick.id);
    if (e.type !== 'circle' && e.type !== 'arc') { c.print(t('cmd.mea.arc.only')); continue; }
    const cen = { x: e.cx, y: e.cy };
    const p1 = polar(cen, angleOf(cen, pick.point), e.r);
    await placeDim(c, (cur, _r, text) => dimEnt(c, { kind, c: cen, p1: dist(cen, cur) > 1e-12 ? polar(cen, angleOf(cen, cur), e.r) : p1, loc: P(cur), text }), { ties: pick.solid ? { o: pick.solid.link } : null });
    return;
  }
}
def('DIMRADIUS', ['DRA', 'DIMRAD'], (c) => radial(c, 'radius'), { helpKey: 'cmd.dimradius.radius_arc_circle' });
def('DIMDIAMETER', ['DDI', 'DIMDIA'], (c) => radial(c, 'diameter'), { helpKey: 'cmd.dimdiameter.diameter_arc_circle' });

/**
 * DIMANGULAR's pick on a polyline: the side nearest the pick point (polyPrims order; `seg` = the side's index).
 * angPrimAt → that primitive; angSegAt → a straight side as a line { x1, y1, x2, y2, i } (a LINE itself gives i -1), else null.
 */
function angPrimAt(e, q) {
  let best = null, bd = Infinity;
  for (const p of prims(e)) { const d = dist(q, primPoint(p, closestT(p, q))); if (d < bd) { bd = d; best = p; } }
  return best;
}
function angSegAt(e, q) {
  if (e.type === 'line') return { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, i: -1 };
  if (e.type !== 'poly' || !q) return null;
  const p = angPrimAt(e, q);
  return p && p.k === 'L' && Math.hypot(p.x2 - p.x1, p.y2 - p.y1) > 1e-12 ? { x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, i: p.seg } : null;
}

def('DIMANGULAR', ['DAN', 'DIMANG'], async (c) => {
  const pick = await c.entity(t('cmd.dimangular.select_arc_circle_line'), { none: true });
  let make;
  if (!pick) {
    const v = await c.point(t('cmd.mea.vertex'));
    const a = await c.point(t('cmd.mea.end1'), { base: v });
    const b = await c.point(t('cmd.mea.end2'), { base: v });
    make = (cur) => ({ c: P(v), p1: P(a), p2: P(b), loc: P(cur) });
  } else {
    let e = c.doc.get(pick.id);
    // a polyline's arc side (bulge) measures like an ARC
    const pa = e.type === 'poly' ? angPrimAt(e, pick.point) : null;
    if (pa && pa.k === 'A') e = { type: 'arc', cx: pa.cx, cy: pa.cy, r: pa.r, a0: normAngle(pa.a0), a1: normAngle(pa.a1) };
    if (e.type === 'arc') {
      const cen = { x: e.cx, y: e.cy }, p1 = polar(cen, e.a0, e.r), p2 = polar(cen, e.a1, e.r), mid = polar(cen, e.a0 + normAngle(e.a1 - e.a0) / 2, e.r);
      make = (cur) => ({ c: cen, p1, p2, loc: dist(cen, cur) > 1e-12 ? P(cur) : mid });
    } else if (e.type === 'circle') {
      const cen = { x: e.cx, y: e.cy }, p1 = polar(cen, angleOf(cen, pick.point), e.r);
      const b = await c.point(t('cmd.mea.end2'), { base: cen });
      make = (cur) => ({ c: cen, p1, p2: P(b), loc: P(cur) });
    } else if (e.type === 'line' || (e.type === 'poly' && angSegAt(e, pick.point))) {
      // Imtaar 2026-11-21: a polyline side (also a closed POLYGON / rectangle) is taken as directly as a LINE
      const s1 = angSegAt(e, pick.point);
      c.host.setSelection(new Set([e.id]));
      let f;
      for (;;) {
        const q = await c.entity(t('cmd.mea.line2'));
        const g = c.doc.get(q.id), s2 = g && angSegAt(g, q.point);
        if (s2 && !(g.id === e.id && s2.i === s1.i)) { f = s2; break; }
        c.print(t('cmd.dimangular.pick_second_different_line'));
      }
      c.host.setSelection(new Set());
      e = s1;
      const cross = (e.x2 - e.x1) * (f.y2 - f.y1) - (e.y2 - e.y1) * (f.x2 - f.x1);
      if (Math.abs(cross) < 1e-12 * Math.hypot(e.x2 - e.x1, e.y2 - e.y1) * Math.hypot(f.x2 - f.x1, f.y2 - f.y1)) { c.print(t('cmd.chamfer.err.parallel')); return; }
      make = (cur) => { const r = angularFromLines(e, f, cur); return r ? { ...r, loc: P(cur) } : null; };
    } else { c.print(t('cmd.dimangular.pick_arc_circle_line')); return; }
  }
  await placeDim(c, (cur, _r, text) => { const g = make(cur); return g && dist(g.c, g.loc) > 1e-12 ? dimEnt(c, { kind: 'angular', ...g, text }) : null; });
}, { helpKey: 'cmd.dimangular.angle_between_two_lines' });

/** The dimension DIMCONTINUE / DIMBASELINE start from: the last one made, else pick one. */
async function chainFrom(c) {
  let d = c.engine.lastDim && c.doc.get(c.engine.lastDim);
  if (!d || (d.kind !== 'linear' && d.kind !== 'aligned')) {
    for (;;) {
      const pick = await c.entity(t('cmd.dimangular.select_linear_aligned_dimension'));
      d = c.doc.get(pick.id);
      if (d.type === 'dim' && (d.kind === 'linear' || d.kind === 'aligned')) break;
      c.print(t('cmd.dimangular.pick_linear_aligned_dimension'));
    }
  }
  return d;
}
async function chain(c, baseline, from0 = null) {   // from0: the dimension just made (continuous mode), else the last or a picked one
  let d = from0 || await chainFrom(c);
  const first = d;
  let n = 0;
  for (;;) {
    const from = baseline ? first.p1 : d.p2;
    const st = d.st || c.doc.current.dim;
    const rot = d.kind === 'aligned' ? angleOf(d.p1, d.p2) : (d.rot || 0);
    const nrm = { x: -Math.sin(rot), y: Math.cos(rot) };
    const side = Math.sign((first.loc.x - first.p1.x) * nrm.x + (first.loc.y - first.p1.y) * nrm.y) || 1;
    const step = (st.dli ?? 3.75) * (st.scale || 1) * side;
    const loc = baseline ? { x: d.loc.x + nrm.x * step, y: d.loc.y + nrm.y * step } : P(d.loc);
    const make = (cur) => dimEnt(c, { kind: 'linear', p1: P(from), p2: P(cur), loc, rot, st: { ...st } });
    c.preview((cur) => [make(cur)]);
    const p = await c.point(t('cmd.explode.specify_second_extension_line'), { none: true, base: from, options: [opt('U', 'Undo')] });
    if (!p) return;
    if (p.option === 'U') { if (n) { undoInside(c); n--; d = c.doc.get(c.engine.lastDim) || first; } else c.print(t('cmd.extend.nothing_undo_command')); continue; }
    const made = c.doc.change('DIM', () => tieToSolids(c.doc, tieToWalls(c.doc, c.doc.add(make(p))), [undefined, p.z]));
    c.engine.lastDim = made.id;
    c.print('Dimension text = ' + formatMeasure(made));
    d = made; n++;
  }
}
def('DIMCONTINUE', ['DCO', 'DIMCONT'], (c) => chain(c, false), { helpKey: 'cmd.dimcontinue.chain_dimensions_each_end' });
def('DIMBASELINE', ['DBA', 'DIMBASE'], (c) => chain(c, true), { helpKey: 'cmd.dimbaseline.dimensions_stacked_one_base' });

// ---- DIMSTYLE, DIMEDIT, DIMTEDIT (0.7 D7.14; dimstyles.js) ----

/** The command-line form of DIMSTYLE: List / Set current / Save (the current settings under a name) / Delete / Apply / Compare. */
async function dimStyleLine(c) {
  const doc = c.doc;
  const show = () => { for (const r of listStyles(doc)) c.print('  ' + (r.current ? '* ' : '  ') + r.name + '  ' + t('dimstyle.uses', { n: r.uses })); };
  const nameOf = async (prompt, dflt) => { const v = (await c.string(prompt, dflt ? { default: dflt } : {})).trim(); return v; };
  const fail = (r) => { if (r.error) c.print(t('dimstyle.err.' + r.error, { uses: r.uses })); return !r.error; };
  show();
  for (;;) {
    const k = await c.keyword(t('cmd.dimstyle.option'), { options: [opt('R', t('cmd.dimstyle.restore')), opt('S', t('cmd.dimstyle.save')), opt('D', t('cmd.dimstyle.delete')), opt('A', t('cmd.dimstyle.apply')), opt('C', t('cmd.dimstyle.compare')), opt('N', t('cmd.dimstyle.rename')), opt('L', t('cmd.dimstyle.list'))], none: true });
    const o = k?.option;
    if (!o) return;
    if (o === 'L') { show(); continue; }
    if (o === 'R') { const n = await nameOf(t('cmd.dimstyle.name.current'), currentName(doc)); if (n && fail(setCurrent(doc, n))) c.print(t('dimstyle.now_current', { name: findName(doc, n) })); continue; }
    if (o === 'S') { const n = await nameOf(t('cmd.dimstyle.name.save')); if (n && fail(saveStyle(doc, n, doc.current.dim, { makeCurrent: true }))) c.print(t('dimstyle.saved', { name: n })); continue; }
    if (o === 'D') { const n = await nameOf(t('cmd.dimstyle.name')); if (n && fail(deleteStyle(doc, n))) c.print(t('dimstyle.deleted', { name: findName(doc, n) || n })); continue; }
    if (o === 'N') { const n = await nameOf(t('cmd.dimstyle.name')); if (!n) continue; const to = await nameOf(t('dimstyle.rename.name')); if (to && fail(renameStyle(doc, n, to))) c.print(t('dimstyle.renamed', { name: to })); continue; }
    if (o === 'A') {
      const ids = [...c.host.selection];
      const sel = ids.length ? new Set(ids) : await c.select(t('cmd.dimstyle.select'));
      const n = await nameOf(t('cmd.dimstyle.name.apply'), currentName(doc));
      if (sel.size && n) { const r = applyStyle(doc, sel, n); if (fail(r)) c.print(t('dimstyle.applied', { n: r.n, name: findName(doc, n) })); }
      continue;
    }
    if (o === 'C') {
      const a = await nameOf(t('cmd.dimstyle.name.compare1'), currentName(doc)), b = a && await nameOf(t('cmd.dimstyle.name.compare2'));
      const A = a && styleOf(doc, a), B = b && styleOf(doc, b);
      if (!A || !B) { c.print(t('dimstyle.err.missing')); continue; }
      const keys = differences(A, B);
      if (!keys.length) c.print(t('dimstyle.same'));
      for (const key of keys) c.print('  ' + t('dimstyle.diff', { key, a: String(A[key] ?? ''), b: String(B[key] ?? '') }));
    }
  }
}
def('DIMSTYLE', ['DST', 'DDIM', 'D'], async (c) => {
  if (c.host.dimStyleManager) { await c.host.dimStyleManager(); return; }
  await dimStyleLine(c);
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.dimstyle.help' });
def('-DIMSTYLE', [], (c) => dimStyleLine(c), { noRepeat: true, keepSelection: true, helpKey: 'cmd.dimstyle.help' });

/** The dimensions a DIMEDIT / DIMTEDIT acts on: the selection (noun-verb), else asked. */
async function pickDims(c, prompt) {
  const pre = [...c.host.selection].map((id) => c.doc.get(id)).filter((e) => e?.type === 'dim' && e.kind);
  const ids = pre.length ? new Set(pre.map((e) => e.id)) : await c.select(prompt);
  const list = [...ids].map((id) => c.doc.get(id)).filter((e) => e?.type === 'dim' && e.kind && c.doc.editable(e));
  if (!list.length) c.print(t('cmd.dimedit.none'));
  return list;
}
const changeDims = (c, label, list, fn) => { c.doc.change(label, () => { for (const e of list) { const n = fn(e); if (n) { delete n.block; c.doc.update(e.id, n); } } }); };

def('DIMEDIT', ['DED', 'DIMED'], async (c) => {
  const k = await c.keyword(t('cmd.dimedit.option'), { options: [opt('H', t('cmd.dimedit.home')), opt('N', t('cmd.dimedit.new')), opt('R', t('cmd.dimedit.rotate')), opt('O', t('cmd.dimedit.oblique'))], default: 'H' });
  const o = k?.option || k;
  if (o === 'N') {
    const text = await c.string(t('cmd.dimedit.new.text'), { raw: true });
    const list = await pickDims(c, t('cmd.dimedit.select'));
    if (!list.length) return;
    const v = text.trim() === '' || text.trim() === '<>' ? '' : text;
    changeDims(c, 'DIMEDIT', list, (e) => ({ ...e, text: v }));
    c.print(t('cmd.dimedit.done', { n: list.length }));
    return;
  }
  if (o === 'R') {
    const a = await c.angle(t('cmd.dimedit.rotate.angle'), { default: 0 });
    const list = await pickDims(c, t('cmd.dimedit.select'));
    if (!list.length) return;
    changeDims(c, 'DIMEDIT', list, (e) => { const n = { ...e }; if (a) n.trot = normAngle(a); else delete n.trot; return n; });
    c.print(t('cmd.dimedit.done', { n: list.length }));
    return;
  }
  if (o === 'O') {
    const list = await pickDims(c, t('cmd.dimedit.select'));
    if (!list.length) return;
    const lin = list.filter((e) => e.kind === 'linear' || e.kind === 'aligned');
    if (lin.length < list.length) c.print(t('cmd.dimedit.oblique.only', { n: list.length - lin.length }));
    if (!lin.length) return;
    const a = await c.angle(t('cmd.dimedit.oblique.angle'), { none: true });
    changeDims(c, 'DIMEDIT', lin, (e) => { const n = { ...e }; if (a === null || a === undefined || !Number.isFinite(a)) delete n.obl; else n.obl = normAngle(a); return n; });
    c.print(t('cmd.dimedit.done', { n: lin.length }));
    return;
  }
  // Home: the text goes back to where the style puts it (no rotation, no sideways move) and says what the measurement says
  const list = await pickDims(c, t('cmd.dimedit.select'));
  if (!list.length) return;
  changeDims(c, 'DIMEDIT', list, (e) => { const n = { ...e, st: { ...(e.st || {}) } }; delete n.trot; delete n.tp; delete n.st.just; return n; });   // tp: text put by hand (sg-1999)
  c.print(t('cmd.dimedit.done', { n: list.length }));
}, { helpKey: 'cmd.dimedit.help' });

def('DIMTEDIT', ['DIMTED'], async (c) => {
  const list = await pickDims(c, t('cmd.dimtedit.select'));
  if (!list.length) return;
  const k = await c.keyword(t('cmd.dimtedit.option'), { options: [opt('L', t('cmd.dimtedit.left')), opt('R', t('cmd.dimtedit.right')), opt('C', t('cmd.dimtedit.center')), opt('H', t('cmd.dimedit.home')), opt('A', t('cmd.dimtedit.angle'))], default: 'C' });
  const o = k?.option || k;
  if (o === 'A') {
    const a = await c.angle(t('cmd.dimedit.rotate.angle'), { default: 0 });
    changeDims(c, 'DIMTEDIT', list, (e) => { const n = { ...e }; if (a) n.trot = normAngle(a); else delete n.trot; return n; });
  } else if (o === 'H') {
    changeDims(c, 'DIMTEDIT', list, (e) => { const n = { ...e, st: { ...(e.st || {}) } }; delete n.trot; delete n.tp; delete n.st.just; return n; });   // tp: text put by hand (sg-1999)
  } else {
    const just = { L: 1, R: 2, C: 0 }[o] ?? 0;
    const lin = list.filter((e) => e.kind === 'linear' || e.kind === 'aligned');
    if (lin.length < list.length) c.print(t('cmd.dimtedit.linear.only', { n: list.length - lin.length }));
    changeDims(c, 'DIMTEDIT', lin, (e) => ({ ...e, st: { ...(e.st || {}), just } }));
  }
  c.print(t('cmd.dimedit.done', { n: list.length }));
}, { helpKey: 'cmd.dimtedit.help' });

/** Dimension settings typed at the command line, as in AutoCAD (DIMSCALE 100, DIMTXT 2.5 …). */
const DIMVARS = { DIMSCALE: 'scale', DIMTXT: 'txt', DIMASZ: 'asz', DIMDEC: 'dec', DIMGAP: 'gap', DIMEXE: 'exe', DIMEXO: 'exo', DIMFXL: 'fxl', DIMFXLON: 'fxlon' };   // ORS2.15 DIMFXL, DIMFXLON; help: cmd.dimvar.<key>
for (const [name, key] of Object.entries(DIMVARS)) {
  def(name, [], async (c) => {
    const cur = c.doc.current.dim[key];
    const v = await c.number(t('cmd.dimvar.enter', { name }), { default: cur });
    if (v === null || v === undefined || !(v >= 0) || (key === 'scale' && v === 0)) { c.print(t('cmd.dimvar.stays', { name, value: cur })); return; }
    c.doc.current.dim = { ...c.doc.current.dim, [key]: key === 'dec' ? Math.min(8, Math.round(v)) : key === 'fxlon' ? v !== 0 : v };   // ORS2.15: fxlon is a switch
    if (c.doc.current.dim[key] !== cur) c.doc.touch();
    c.print(t('cmd.dimvar.set', { name, value: c.doc.current.dim[key] }));
  }, { noRepeat: true, keepSelection: true, help: () => t('cmd.dimvar.help', { what: t('cmd.dimvar.' + key) }) });
}

def('DIMLUNIT', [], async (c) => {
  const cur = c.doc.current.dim.lunit || 2;
  const v = await c.number(t('cmd.dimlunit.ask'), { default: cur });
  if (!LUNITS[v] && v !== 6) { c.print(t('cmd.dimlunit.stays', { v: cur })); return; }
  c.doc.current.dim = { ...c.doc.current.dim, lunit: lunitCode(v) };
  if (lunitCode(v) !== cur) c.doc.touch();
  c.print(t('cmd.dimlunit.set', { v: lunitCode(v), format: lengthFormatName(v) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.dimlunit.help' });

/**
 * DIMTEXTUNIT (0.6 DC.72): the units dimension text is written in — mm, cm, m, km, or the drawing's own (dimstyle.js
 * withTextUnit: DIMLFAC + a DIMPOST suffix, so DWG / DXF keep it). Selected dimensions change (one undo step); with none
 * selected, new dimensions use it.
 */
def('DIMTEXTUNIT', ['DTU'], async (c) => {
  const { mm, assumed } = textUnitMm(c.doc.meta, c.doc.layout);
  const dims = [...c.host.selection].map((id) => c.doc.get(id)).filter((e) => e?.type === 'dim' && e.kind && e.kind !== 'angular' && c.doc.editable(e));
  const cur = textUnitOf(dims[0]?.st || c.doc.current.dim, mm);
  const keys = { D: '', MM: 'mm', CM: 'cm', M: 'm', KM: 'km' };
  const def0 = Object.keys(keys).find((k) => keys[k] === cur) || 'D';
  const k = kw(await c.keyword(t(dims.length ? 'cmd.dimtextunit.ask.sel' : 'cmd.dimtextunit.ask', { n: dims.length }), { options: [opt('D', t('cmd.dimtextunit.drawing')), opt('MM', 'mm'), opt('CM', 'cm'), opt('M', 'm'), opt('KM', 'km')], default: def0 }), def0);   // i18n-ignore: unit symbols (SI), the same in every language
  if (!Object.hasOwn(keys, k)) return;
  const unit = keys[k], name = unit || t('cmd.dimtextunit.drawing');
  if (assumed && unit) c.print(t('cmd.dimtextunit.assumed'));
  if (dims.length) {
    c.doc.change('DIMTEXTUNIT', () => { for (const e of dims) { const n = { ...e, st: withTextUnit(e.st || {}, unit, mm) }; delete n.block; c.doc.update(e.id, n); } });
    c.print(t('cmd.dimtextunit.done', { n: dims.length, unit: name }));
  } else {
    c.doc.current.dim = withTextUnit(c.doc.current.dim, unit, mm);
    if (unit !== cur) c.doc.touch();
    c.print(t('cmd.dimtextunit.set', { unit: name }));
  }
}, { noRepeat: true, helpKey: 'cmd.dimtextunit.help' });

/** PLOTSTYLES (0.6 DC.14): the plot style table editor (plotstyle-ui.js); the tables are kept with the drawing. */
def('PLOTSTYLES', ['STYLESMANAGER', 'PSTABLES'], async (c) => {
  if (!c.host.plotStyles) { c.print(t('plotstyle.cmd.browser')); return; }
  const name = await c.host.plotStyles(c.doc.layout?.plotStyle || c.doc.meta.plotStyles?.model || '');
  if (name) c.print(t('plotstyle.cmd.done'));
}, { noRepeat: true, keepSelection: true, helpKey: 'plotstyle.cmd.help' });

/** PAGESETUP (0.12 ORS3.1): named page setups: make, change, delete, set current per sheet, copy from another drawing, papers (pagesetup-ui.js). */
def('PAGESETUP', ['PSETUP'], async (c) => {
  if (!c.host.pageSetup) { c.print(t('pagesetup.cmd.browser')); return; }
  await c.host.pageSetup(c);   // c: "Pick <" takes the window in the drawing
}, { noRepeat: true, keepSelection: true, helpKey: 'pagesetup.cmd.help' });

def('POLARANG', [], async (c) => {
  const st = c.host.settings;
  if (!st) { c.print(t('cmd.polarang.browser')); return; }
  const v = await c.number(t('cmd.polarang.ask'), { default: st.polarInc ?? 90 });
  if (!(v > 0 && v <= 180)) { c.print(t('cmd.polarang.bad')); return; }
  st.polarInc = v;
  c.host.saveSettings?.();
  c.print(t('cmd.polarang.set', { v: fmt(v) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.polarang.help' });

// ---- COMPAREFILE (MW.230): the open drawing against a DWG or DXF from disk (compare-file-ui.js) ----
def('COMPAREFILE', ['DWGCOMPARE'], async (c) => {
  if (!c.host.compareFile) { c.print(t('cmpf.unavailable')); return; }
  c.host.compareFile();   // not awaited: the bar stays over the drawing while commands go on
}, { noRepeat: true, keepSelection: true, helpKey: 'cmpf.help' });

// ---- LINKVIEWS: pan and zoom move together in every pane (split screen, Q.5; for comparing two revisions tiled) ----
def('LINKVIEWS', ['SYNCVIEWS'], async (c) => {
  if (!c.host.linkViews) { c.print(t('cmd.vports.browser')); return; }
  const on = c.host.linkViews();
  const r = await c.keyword(t('cmd.linkviews.ask'), { options: [opt('ON', 'ON'), opt('OFF', 'OFF')], default: on ? 'OFF' : 'ON' });
  const k = String(typeof r === 'string' ? r : r?.option || '').toUpperCase();
  if (k !== 'ON' && k !== 'OFF') return;
  c.host.linkViews(k === 'ON');
  c.print(t(k === 'ON' ? 'cmd.linkviews.on' : 'cmd.linkviews.off'));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.linkviews.help' });

// ---- OPENIN3D: the drawing to the 3D modeling app in a new tab (handoff.js; only where that app takes a handoff) ----
def('OPENIN3D', [], async (c) => {
  if (!c.host.openIn3d) { c.print(t('cmd.open3d.none')); return; }
  try {
    const app = await c.host.openIn3d();
    c.print(t('cmd.open3d.done', { app }));
  } catch (err) {
    c.print(t(err?.code === 'blocked' ? 'cmd.open3d.blocked' : err?.code === 'storage' ? 'cmd.open3d.storage' : 'cmd.open3d.failed', { error: String(err?.message || err) }));
  }
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.open3d.help' });

// ---- LASSOMODE: press and drag draws a lasso (1, default) or a rectangle (0); Settings › CadCraft › Dragging to select ----
def('LASSOMODE', [], async (c) => {
  const st = c.host.settings;
  if (!st || !c.host.setLasso) { c.print(t('cmd.lassomode.browser')); return; }
  const n = await c.number(t('cmd.lassomode.ask'), { default: st.lasso === 'box' ? 0 : 1 });
  if (n === 0 || n === 1) c.host.setLasso(n === 1); else c.print(t('cmd.lassomode.range'));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.lassomode.help' });

// ---- CURSORSIZE: the crosshair's size, in AutoCAD's percent of the screen (0.8 D8.14; view.js CURSOR_SIZES) ----
// 100 runs the crosshair edge to edge (Settings › Cursor › Full screen); smaller values pick the nearest of Small, Medium, Large.
/** CURSORSIZE (percent of the screen, 1–100) for each size, and back: 100 is full screen, the rest the nearest size. */
export const CURSOR_PERCENT = { small: 3, medium: 5, large: 15, full: 100 };
export const cursorSizeOfPercent = (n) => n >= 100 ? 'full' : n >= 10 ? 'large' : n >= 5 ? 'medium' : 'small';
def('CURSORSIZE', [], async (c) => {
  const st = c.host.settings;
  if (!st || !c.host.setCursorSize) { c.print(t('cmd.cursorsize.browser')); return; }
  const n = await c.number(t('cmd.cursorsize.ask'), { default: CURSOR_PERCENT[st.cursor] ?? 5 });
  if (n == null) return;
  if (!(n >= 1 && n <= 100)) { c.print(t('cmd.cursorsize.range')); return; }
  const size = cursorSizeOfPercent(n);
  c.host.setCursorSize(size);
  c.print(t('cmd.cursorsize.set', { size: t(size === 'full' ? 'set.full_screen' : 'set.' + size) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.cursorsize.help' });

// ---- TOOLBAR / TOOLBARROWS (CP.1, GJoe2 getcadcraft/cadcraft#2): what the toolbar buttons show, and how many rows the bars use ----
// Ctrl+F1 steps through the first, Shift+Ctrl+F1 through the second; both are also in Settings.
def('TOOLBAR', [], async (c) => {
  if (!c.host.setToolbarDisplay) { c.print(t('cmd.toolbar.browser')); return; }
  const cur = c.host.getToolbarDisplay?.() || 'both';
  const k = await c.keyword(t('cmd.toolbar.ask'), { options: [opt('B', t('set.toolbar_display.both')), opt('I', t('set.toolbar_display.icons')), opt('T', t('set.toolbar_display.labels'))], default: cur === 'icons' ? 'I' : cur === 'labels' ? 'T' : 'B' });
  const key = String((k && k.option) || (typeof k === 'string' ? k : 'B')).toUpperCase();
  const mode = key === 'I' ? 'icons' : key === 'T' ? 'labels' : 'both';
  c.host.setToolbarDisplay(mode);
  c.print(t('status.toolbar.display', { mode: t('set.toolbar_display.' + mode) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.toolbar.help' });
def('TOOLBARROWS', [], async (c) => {
  if (!c.host.setToolbarRows) { c.print(t('cmd.toolbar.browser')); return; }
  const cur = c.host.getToolbarRows?.() || 'auto';
  const k = await c.keyword(t('cmd.toolbarrows.ask'), { options: [opt('A', t('set.toolbar_rows.auto')), opt('2', t('set.toolbar_rows.2')), opt('1', t('set.toolbar_rows.1'))], default: cur === 'auto' ? 'A' : cur });
  const key = String((k && k.option) || (typeof k === 'string' ? k : 'A')).toUpperCase();
  const mode = key === '1' ? '1' : key === '2' ? '2' : 'auto';
  c.host.setToolbarRows(mode);
  c.print(t('status.toolbar.rows', { rows: t('set.toolbar_rows.' + mode) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.toolbarrows.help' });

/** TOUR (0.7 D7.06): the six-step first drawing, again. */
def('TOUR', ['TUTORIAL'], async (c) => { if (c.host.startTour) c.host.startTour(); else c.print(t('cmd.toolbar.browser')); }, { noRepeat: true, keepSelection: true, helpKey: 'cmd.tour.help' });

/** TOOLBARDOCK (0.7 D7.02): the side the toolbar sits on — Top (as it always was), Bottom, Left or Right. Also in Settings › CadCraft. */
def('TOOLBARDOCK', ['TBDOCK'], async (c) => {
  if (!c.host.setToolbarDock) { c.print(t('cmd.toolbar.browser')); return; }
  const cur = c.host.getToolbarDock?.() || 'top';
  const k = await c.keyword(t('cmd.toolbardock.ask'), { options: [opt('T', t('set.toolbar_dock.top')), opt('B', t('set.toolbar_dock.bottom')), opt('L', t('set.toolbar_dock.left')), opt('R', t('set.toolbar_dock.right'))], default: { top: 'T', bottom: 'B', left: 'L', right: 'R' }[cur] });
  const key = String((k && k.option) || (typeof k === 'string' ? k : 'T')).toUpperCase();
  const side = { T: 'top', B: 'bottom', L: 'left', R: 'right' }[key] || 'top';
  c.host.setToolbarDock(side);
  c.print(t('status.toolbar.dock', { side: t('set.toolbar_dock.' + side) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.toolbardock.help' });

/** COMMANDLINE (0.9 SU.1083, cmdline.js): Dock it at the bottom, Float it, One line (the history in a pop-up, F2), Lines (how many history
 *  lines), History (the pop-up now). Also the command line's own … menu and Settings › CadCraft › Command line. */
def('COMMANDLINE', ['CMDLINE'], async (c) => {
  const cl = c.host.cmdline;
  if (!cl) { c.print(t('cmd.toolbar.browser')); return; }
  const k = await c.keyword(t('cmd.commandline.ask'), { options: [opt('D', t('set.cmdline.dock.bottom')), opt('F', t('set.cmdline.dock.float')), opt('O', t('cmdline.lines.one')), opt('L', t('set.cmdline.lines')), opt('H', t('ui.cmd.hist'))], default: cl.state().dock === 'float' ? 'D' : 'F' });
  const key = String((k && k.option) || (typeof k === 'string' ? k : '')).toUpperCase();
  if (key === 'D') cl.dock('bottom');
  else if (key === 'F') cl.dock('float');
  else if (key === 'O') cl.lines(0);
  else if (key === 'H') cl.history(true);
  else if (key === 'L') {
    const n = await c.number(t('cmd.commandline.lines'), { default: cl.state().lines ?? 4 });
    if (Number.isInteger(n) && n >= 0 && n <= 12) cl.lines(n); else c.print(t('cmd.commandline.lines.bad'));
  }
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.commandline.help' });
/** TOPAREA (0.9 SU.1083): Standard or Compact bars above the drawing (Settings › CadCraft › Top area). */
def('TOPAREA', [], async (c) => {
  if (!c.host.setTopArea) { c.print(t('cmd.toolbar.browser')); return; }
  const cur = c.host.getTopArea?.() || 'standard';
  const k = await c.keyword(t('set.top_area'), { options: [opt('S', t('set.top_area.standard')), opt('C', t('set.top_area.compact'))], default: cur === 'compact' ? 'S' : 'C' });
  const mode = String((k && k.option) || (typeof k === 'string' ? k : 'S')).toUpperCase() === 'C' ? 'compact' : 'standard';
  c.host.setTopArea(mode);
  c.print(t('status.top_area', { mode: t('set.top_area.' + mode) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.toparea.help' });

// ---- LWDISPLAY: lineweights on screen (the status bar's LWT; view.js + lwdisplay.js) ----
def('LWDISPLAY', ['LWT'], async (c) => {
  const st = c.host.settings;
  if (!st || !c.host.setToggle) { c.print(t('cmd.lwdisplay.browser')); return; }
  const cur = st.lwt ? 'ON' : 'OFF';
  const r = await c.keyword(t('cmd.lwdisplay.ask'), { options: [opt('ON', 'ON'), opt('OFF', 'OFF')], default: cur });
  const k = typeof r === 'string' ? r : r?.option;
  if (k === 'ON' || k === 'OFF') c.host.setToggle('lwt', k === 'ON');
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.lwdisplay.help' });

// ---- SHOWPLOTSTYLES (MW.849): the drawing on screen as its plot style table prints it (plotshow.js; status bar Plot styles) ----
def('SHOWPLOTSTYLES', ['PSSHOW'], async (c) => {
  if (!c.host.setPlotShow) { c.print(t('plotshow.browser')); return; }
  const r = await c.keyword(t('plotshow.ask'), { options: [opt('ON', 'ON'), opt('OFF', 'OFF')], default: c.host.plotShown() ? 'ON' : 'OFF' });
  const k = typeof r === 'string' ? r : r?.option;
  if (k === 'ON' || k === 'OFF') c.host.setPlotShow(k === 'ON');
}, { noRepeat: true, keepSelection: true, helpKey: 'plotshow.help' });

// ---- UNITS: how lengths are written and typed (units.js) ----

const LUNIT_OPTS = [['S', 1, 'opt.lunit.scientific'], ['D', 2, 'opt.lunit.decimal'], ['E', 3, 'opt.lunit.engineering'], ['A', 4, 'opt.lunit.architectural'], ['F', 5, 'opt.lunit.fractional']];

/** Set the drawing's length format (one undo step); new dimensions follow it. */
export function setLengthFormat(doc, lunits, luprec) {
  const code = lunitCode(lunits), prec = Math.max(0, Math.min(8, Math.round(luprec)));
  doc.change('UNITS', () => doc.setMeta({ lunits: code, luprec: prec }));
  doc.current.dim = { ...doc.current.dim, lunit: code, dec: prec };
  return { lunits: code, prec };
}
/** The format's name: "Architectural". */
export const lengthFormatName = (lunits) => t(LUNIT_OPTS.find((o) => o[1] === lunitCode(lunits))[2]);
/** "Architectural, to 1/16"" — the format as a phrase. */
export function lengthFormatLabel(lunits, prec) {
  const code = lunitCode(lunits), name = lengthFormatName(code);
  return code === 4 || code === 5 ? t('cmd.units.label.frac', { format: name, den: Math.pow(2, prec) }) : t('cmd.units.label.dec', { format: name, n: prec });
}

def('UNITS', ['UN', 'DDUNITS'], async (c) => {
  if (await unitsLine(c)) return;   // a script or a LISP routine, in -UNITS' order
  const cur = unitsOf(c.doc.meta);
  const curKey = LUNIT_OPTS.find((o) => o[1] === cur.lunits)[0];
  c.print(t('cmd.units.now', { format: lengthFormatLabel(cur.lunits, cur.prec), example: formatLength(150.5, cur) }));
  const k = await c.keyword(t('cmd.units.format'), { options: LUNIT_OPTS.map(([key, , label]) => opt(key, t(label))), default: curKey });
  const key = k?.option || k;
  const code = LUNIT_OPTS.find((o) => o[0] === key)?.[1] ?? cur.lunits;
  let prec;
  for (;;) {
    if (code === 4 || code === 5) {
      const den = await c.number(t('cmd.units.den'), { default: Math.pow(2, code === cur.lunits ? cur.prec : 4) });
      const p = Math.log2(den);
      if (Number.isInteger(p) && p >= 0 && p <= 8) { prec = p; break; }
      c.print(t('cmd.units.den.bad'));
    } else {
      const n = await c.number(t('cmd.units.dec'), { default: code === cur.lunits ? cur.prec : 4 });
      if (Number.isInteger(n) && n >= 0 && n <= 8) { prec = n; break; }
      c.print(t('cmd.units.dec.bad'));
    }
  }
  const r = setLengthFormat(c.doc, code, prec);
  c.print(t('cmd.units.set', { format: lengthFormatLabel(r.lunits, r.prec), example: formatLength(150.5, r) }));
  if (isImperialFormat(r.lunits)) {
    c.print(t('cmd.units.typing'));
    c.print(t('cmd.units.angles'));   // 2026-12-11 (m-1967): a person read the angle beside a length as "still in degrees"
    if (c.doc.meta.units && c.doc.meta.units !== 'inches') c.print(t('cmd.units.inches', { units: unitWord(c.doc.meta.units) }));
  }
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.units.help' });

// ---- LIMITS: the drawing limits (0.8 D8.2; limits.js) ----

def('LIMITS', [], async (c) => {
  const doc = c.doc, cur = limitsOf(doc.meta);
  const pair = (x, y) => fmtLen(c, x) + ',' + fmtLen(c, y);
  c.print(t(cur.set ? (cur.on ? 'cmd.limits.now.on' : 'cmd.limits.now.off') : 'cmd.limits.now.none', { ll: pair(cur.x0, cur.y0), ur: pair(cur.x1, cur.y1) }));
  const a = await c.point(t('cmd.limits.lower') + ' <' + pair(cur.x0, cur.y0) + '>', { options: [opt('ON', 'ON'), opt('OFF', 'OFF')], none: true });
  if (a && a.option) {
    const on = a.option === 'ON';
    const patch = limitsPatch(doc.meta, { on });
    if (!patch) { c.print(t('cmd.limits.bad')); return; }
    doc.change('LIMITS', () => doc.setMeta(patch));
    c.print(t(on ? 'cmd.limits.is.on' : 'cmd.limits.is.off', { ll: pair(patch.limits.x0, patch.limits.y0), ur: pair(patch.limits.x1, patch.limits.y1) }));
    return;
  }
  const ll = a || { x: cur.x0, y: cur.y0 };
  c.preview((p) => [rect(ll, p)]);
  const b = await c.point(t('cmd.limits.upper') + ' <' + pair(cur.x1, cur.y1) + '>', { base: ll, none: true });
  c.preview(null);
  const ur = b && !b.option ? b : { x: cur.x1, y: cur.y1 };
  const patch = limitsPatch(doc.meta, { x0: ll.x, y0: ll.y, x1: ur.x, y1: ur.y });
  if (!patch) { c.print(t('cmd.limits.bad')); return; }
  doc.change('LIMITS', () => doc.setMeta(patch));
  c.print(t('cmd.limits.set', { ll: pair(ll.x, ll.y), ur: pair(ur.x, ur.y), state: t(patch.limits.on ? 'cmd.limits.state.on' : 'cmd.limits.state.off') }));
  if (patch.limits.on) c.print(t('cmd.limits.zoomhint'));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.limits.help' });

// ---- GRID: the grid's own spacing and major lines (0.10.1 FIX-0101-GRID-SPEC; gridspec.js) ----

def('GRID', [], async (c) => {
  const doc = c.doc;
  const now = () => { const g = gridOf(doc.meta); return g.set ? t('cmd.grid.now', { step: fmtLen(c, g.step), major: g.major }) : t('cmd.grid.now.auto'); };
  c.print(now());
  for (;;) {
    const g = gridOf(doc.meta);
    const a = await c.number(t('cmd.grid.ask') + (g.set ? ' <' + fmtLen(c, g.step) + '>' : ''), { length: true, none: true, options: [opt('ON', 'ON'), opt('OFF', 'OFF'), opt('M', t('opt.major')), opt('A', t('opt.auto'))] });
    if (a === null || a === undefined || a === '') return;   // Enter: keep what is there
    if (a?.option === 'ON' || a?.option === 'OFF') { c.host.setToggle?.('grid', a.option === 'ON'); c.print(t(a.option === 'ON' ? 'cmd.grid.on' : 'cmd.grid.off')); return; }
    if (a?.option === 'A') { doc.change('GRID', () => doc.setMeta(gridPatch(doc.meta, { auto: true }))); c.host.saveSettings?.(); c.print(t('cmd.grid.auto')); return; }
    if (a?.option === 'M') {
      if (!g.set) { c.print(t('cmd.grid.needstep')); continue; }
      const n = await c.number(t('cmd.grid.major.ask') + ' <' + g.major + '>', { default: g.major });
      const patch = typeof n === 'number' ? gridPatch(doc.meta, { major: n }) : null;
      if (!patch) { c.print(t('cmd.grid.major.bad')); continue; }
      doc.change('GRID', () => doc.setMeta(patch));
      c.print(now());
      return;
    }
    const patch = typeof a === 'number' ? gridPatch(doc.meta, { step: a }) : null;
    if (!patch) { c.print(t('cmd.grid.bad')); continue; }
    doc.change('GRID', () => doc.setMeta(patch));
    c.host.setToggle?.('grid', true);
    c.print(now());
    c.print(t('cmd.grid.majorhint'));
    return;
  }
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.grid.help' });

// ---- AUNITS: how angles are shown and typed (0.8 SU.932; angles.js) ----

const AUNIT_OPTS = [['D', 0, 'opt.aunit.decimal'], ['M', 1, 'opt.aunit.dms'], ['S', 4, 'opt.aunit.surveyor']];

/** Set the drawing's angle format (one undo step): 0 decimal degrees, 1 degrees-minutes-seconds, 4 surveyor's bearings. */
export function setAngleFormat(doc, aunits, auprec) {
  const code = aunitCode(aunits), prec = Math.max(0, Math.min(8, Math.round(auprec)));
  doc.change('AUNITS', () => doc.setMeta({ aunits: code, auprec: prec }));
  return { aunits: code, prec };
}
export const angleFormatName = (aunits) => t((AUNIT_OPTS.find((o) => o[1] === aunitCode(aunits)) || AUNIT_OPTS[0])[2]);

def('AUNITS', ['ANGUNITS'], async (c) => {
  const m = c.doc.meta, cur = aunitCode(m.aunits ?? 0), curPrec = Number.isFinite(m.auprec) ? m.auprec : 4;
  c.print(t('cmd.aunits.now', { format: angleFormatName(cur), example: fmtAngle(m, 44.6083333) }));
  const k = await c.keyword(t('cmd.aunits.format'), { options: AUNIT_OPTS.map(([key, , label]) => opt(key, t(label))), default: (AUNIT_OPTS.find((o) => o[1] === cur) || AUNIT_OPTS[0])[0] });
  const key = k?.option || k;
  const code = AUNIT_OPTS.find((o) => o[0] === key)?.[1] ?? cur;
  let prec;
  for (;;) {
    const n = await c.number(t(code ? 'cmd.aunits.prec.dms' : 'cmd.aunits.prec'), { default: code === cur ? curPrec : 4 });
    if (Number.isInteger(n) && n >= 0 && n <= 8) { prec = n; break; }
    c.print(t('cmd.units.dec.bad'));
  }
  const r = setAngleFormat(c.doc, code, prec);
  c.print(t('cmd.aunits.set', { format: angleFormatName(r.aunits), example: fmtAngle({ aunits: r.aunits, auprec: r.prec }, 44.6083333) }));
  if (r.aunits) c.print(t('cmd.aunits.typing'));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.aunits.help' });

// ---- ANNOSCALE: the drawing's annotation scale (0.10 BK.10; anno-scale-cad.js, the rule is annoscale.js) ----
// Draw at 1:1; annotative text and dimensions are sized on paper and resized when this scale changes, in one undo step.
def('ANNOSCALE', ['CANNOSCALE'], async (c) => {
  const doc = c.doc, cur = annoScaleOf(doc), name = (n) => ratioName(n >= 1 ? 1 : 1 / n, n >= 1 ? n : 1);
  c.print(t('cmd.annoscale.now', { scale: name(cur), n: annotatives(doc).length }));
  const typed = (await c.string(t('cmd.annoscale.ask'), { default: name(cur) })).trim();
  if (!typed) return;
  const own = scalesOf(doc).find((s) => s.name.toLowerCase() === typed.toLowerCase());
  const r = own ? { paper: own.paper, drawing: own.drawing } : parseRatio(typed) || (/^\d+(?:\.\d+)?$/.test(typed) ? { paper: 1, drawing: Number(typed) } : null);
  const res = r ? setAnnoScale(doc, nOfScale(r)) : { error: 'scale' };
  if (res.error) { c.print(t('cmd.annoscale.err')); return; }
  c.print(t('cmd.annoscale.done', { scale: name(res.to), n: res.changed }));
  const h = annoTextHeight(doc);   // the office's paper height for new text (Default Policies), at this scale
  if (h) { doc.current.textHeight = h; c.print(t('cmd.annoscale.text', { h: formatLength(h, unitsOf(doc.meta)) })); }
}, { helpKey: 'cmd.annoscale.help' });

// ---- SCALELISTEDIT: the drawing's own scales for viewports and plots (0.7 D7.19; scales.js) ----

def('SCALELISTEDIT', ['SCALELIST'], async (c) => {
  const doc = c.doc;
  const list = () => {
    const own = scalesOf(doc);
    if (!own.length) c.print(t('cmd.scalelist.none'));
    else { c.print(t('cmd.scalelist.header', { n: own.length })); for (const s of own) c.print('  ' + scaleLine(s)); }
  };
  const find = async (prompt) => {
    const typed = (await c.string(prompt)).trim();
    const hit = scalesOf(doc).find((s) => s.name === typed) || scalesOf(doc).find((s) => s.name.toLowerCase() === typed.toLowerCase());
    if (!hit) c.print(t('cmd.scalelist.missing', { name: typed }));
    return hit || null;
  };
  const ask = async (cur = null) => {
    const name = (await c.string(t('cmd.scalelist.name'), cur ? { default: cur.name } : {})).trim();
    if (!name) return null;
    const r = parseRatio(name) || (cur ? { paper: cur.paper, drawing: cur.drawing } : { paper: 1, drawing: 1 });
    const paper = await c.number(t('cmd.scalelist.paper'), { default: r.paper });
    const drawing = await c.number(t('cmd.scalelist.drawing'), { default: r.drawing });
    return { name, paper, drawing };
  };
  const say = (r) => { if (r.error) c.print(t('cmd.scalelist.err.' + r.error)); return !r.error; };
  list();
  for (;;) {
    const k = await c.keyword(t('cmd.scalelist.option'), { options: [opt('A', t('cmd.scalelist.add')), opt('E', t('cmd.scalelist.edit')), opt('D', t('cmd.scalelist.delete')), { key: 'L', label: t('cmd.scalelist.list'), en: 'List' }, opt('R', t('opt.reset'))], none: true });
    const o = k?.option;
    if (!o) break;
    if (o === 'L') list();
    else if (o === 'A') { const s = await ask(); if (s && say(addScale(doc, s))) c.print(t('cmd.scalelist.added', { name: s.name })); }
    else if (o === 'E') { const cur = await find(t('cmd.scalelist.which')); if (cur) { const s = await ask(cur); if (s && say(editScale(doc, cur.name, s))) c.print(t('cmd.scalelist.edited', { name: s.name })); } }
    else if (o === 'D') { const cur = await find(t('cmd.scalelist.which')); if (cur && say(deleteScale(doc, cur.name))) c.print(t('cmd.scalelist.deleted', { name: cur.name })); }
    else if (o === 'R') {
      const y = await c.keyword(t('cmd.scalelist.reset'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: 'N' });
      if ((y?.option || y) === 'Y') { resetScales(doc); c.print(t('cmd.scalelist.reset.done')); }
    }
  }
}, { noRepeat: true, helpKey: 'cmd.scalelist.help' });

// ---- blocks ----

const validBlockName = (n) => n && !/^\*/.test(n) && !/[<>/\\":;?*|=`]/.test(n) && n.length <= 255;

def('BLOCK', ['B', 'BMAKE'], async (c) => {
  let name;
  for (;;) {
    name = (await c.string(t('cmd.block.enter_block_name'))).trim();
    if (!name) return;
    if (!validBlockName(name)) { c.print(t('cmd.block.badname')); continue; }
    const here = findBlock(c.doc, name);   // `CHAIR` is the block Chair
    if (here) {
      name = here;
      const k = await c.keyword(t('cmd.block.redefine', { name }), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: 'N' });
      if ((k?.option || k) !== 'Y') continue;
    }
    break;
  }
  const base = await c.point(t('cmd.block.specify_insertion_base_point'));
  const ids = await c.select();
  if (!ids.size) { c.print(t('cmd.block.noobjects')); return; }
  const src = [...ids].map((id) => c.doc.get(id)).filter(Boolean);
  if (src.some((e) => e.type === 'viewport')) { c.print(t('cmd.block.viewport_cannot_go_block')); return; }
  if (src.some((e) => e.type === 'insert' && (e.block === name || nests(c.doc, e.block, name)))) { c.print(t('cmd.block.block_cannot_contain_itself')); return; }
  const { entities: plain, attdefs } = splitAttdefs(src);
  erasing(c.doc, 'BLOCK', () => {
    const blk = c.doc.defineBlock({ name, base: P(base), entities: plain, attdefs });
    for (const e of src) c.doc.remove(e.id);
    c.doc.add(ent(c, { type: 'insert', block: name, x: base.x, y: base.y, sx: 1, sy: 1, rot: 0, ...(attdefs.length ? { attrs: defaultAttrs(blk) } : {}) }));
  });
  if (attdefs.length) c.print(t('cmd.attdef.inblock', { n: attdefs.length }));
  c.engine.lastBlock = name;
  c.print(t('cmd.block.made', { name, n: src.length }));
}, { helpKey: 'cmd.block.make_block_objects_they' });

// ---- WBLOCK: a block, objects or the whole drawing written out as a drawing of its own (0.7 D7.13) ----

def('WBLOCK', ['W', '-WBLOCK'], async (c) => {
  const doc = c.doc;
  const src = await c.keyword(t('cmd.wblock.source'), { options: [opt('B', t('opt.block')), opt('E', t('cmd.wblock.entire')), opt('O', t('cmd.wblock.objects'))], default: 'O' });
  const what = src?.option || src;
  let spec, name = doc.meta.name || 'Drawing', ids = null, base = { x: 0, y: 0 };
  if (what === 'B') {
    const names = namedBlocks(doc);
    if (!names.length) { c.print(t('cmd.wblock.noblocks')); return; }
    const typed = (await c.string(t('cmd.wblock.blockname'), { default: names[0] })).trim();
    const n = doc.blocks.has(typed) ? typed : names.find((x) => x.toLowerCase() === typed.toLowerCase());
    if (!n) { c.print(t('cmd.wblock.noblock', { name: typed })); return; }
    spec = { block: n }; name = n;
  } else if (what === 'E') {
    spec = { whole: true };
  } else {
    base = P(await c.point(t('cmd.block.specify_insertion_base_point')));
    ids = await c.select();
    if (!ids.size) { c.print(t('cmd.wblock.noobjects')); return; }
    spec = { ids, base };
  }
  const built = wblockDoc(doc, spec);
  if (built.error) { c.print(t('cmd.wblock.' + (built.error === 'empty' ? 'empty' : 'noobjects'))); return; }
  const fk = await c.keyword(t('cmd.wblock.format'), { options: [opt('D', 'DWG'), opt('X', 'DXF'), opt('R', 'DXF R12')], default: 'D' });
  const format = { D: 'dwg', X: 'dxf2000', R: 'dxf' }[fk?.option || fk] || 'dwg';
  const file = (await c.string(t('cmd.wblock.file'), { default: name })).trim();
  if (!file) return;
  let after = 'R';
  if (what === 'O') {
    const k = await c.keyword(t('cmd.wblock.after'), { options: [opt('R', t('cmd.wblock.retain')), opt('C', t('cmd.wblock.convert')), opt('D', t('cmd.wblock.delete'))], default: 'R' });
    after = k?.option || k;
  }
  built.doc.meta.name = file.replace(/\.(dwg|dxf)$/i, '');
  const r = await c.host.writeDrawing?.(built.doc, { name: built.doc.meta.name, format });
  if (!r?.ok) { c.print(t('cmd.wblock.failed', { why: r?.why || '' })); return; }
  c.print(t('cmd.wblock.done', { file: r.file, objects: t('cmd.n.objects', { n: built.count }) }));
  if (what === 'O' && (after === 'D' || after === 'C')) {
    const list = [...ids].map((id) => doc.get(id)).filter((e) => e && e.type !== 'viewport');
    const bname = validBlockName(built.doc.meta.name) ? built.doc.meta.name : 'WBLOCK';
    const clash = after === 'C' && doc.blocks.has(bname);
    erasing(doc, 'WBLOCK', () => {
      if (after === 'C' && !clash) {
        const { entities: plain, attdefs } = splitAttdefs(list);
        const blk = doc.defineBlock({ name: bname, base: P(base), entities: plain, attdefs });
        for (const e of list) doc.remove(e.id);
        doc.add(ent(c, { type: 'insert', block: bname, x: base.x, y: base.y, sx: 1, sy: 1, rot: 0, ...(attdefs.length ? { attrs: defaultAttrs(blk) } : {}) }));
      } else for (const e of list) doc.remove(e.id);
    });
    if (clash) c.print(t('cmd.wblock.clash', { name: bname }));
  }
}, { helpKey: 'cmd.wblock.help' });

// ---- ATTDEF and the block editor (BEDIT / BCLOSE) ----

/** An attribute definition drawn on its own (before it goes into a block): a text showing its tag, carrying `attdef`. */
export const isAttdefText = (e) => e?.type === 'text' && e.attdef && typeof e.attdef.tag === 'string';
/** Attribute-definition texts → block attdefs (the rest stays as the block's objects). */
export function splitAttdefs(list) {
  const entities = [], attdefs = [];
  for (const e of list) {
    if (!isAttdefText(e)) { entities.push(e); continue; }
    const a = e.attdef;
    attdefs.push({ tag: normTag(a.tag), prompt: a.prompt ?? '', def: a.def ?? '', x: e.x, y: e.y, h: e.h, rot: e.rot || 0, ha: e.ha || 'left', va: e.va || 'baseline', wf: e.wf || 1, invisible: !!a.invisible, constant: !!a.constant, preset: !!a.preset, layer: e.layer, ...colorFields(e) });
  }
  return { entities, attdefs };
}
/** A block attdef as an attribute-definition text, for the block editor. */
const attdefText = (d) => ({ type: 'text', layer: d.layer ?? '0', ...colorFields(d), x: d.x, y: d.y, h: d.h > 0 ? d.h : 2.5, rot: d.rot || 0, ha: d.ha || 'left', va: d.va || 'baseline', wf: d.wf || 1, s: d.tag, attdef: { tag: d.tag, prompt: d.prompt ?? '', def: d.def ?? '', invisible: !!d.invisible, constant: !!d.constant, preset: !!d.preset } });

def('ATTDEF', ['ATT', 'DDATTDEF', '-ATTDEF'], async (c) => {
  const E = c.engine;
  E.attModes ??= { invisible: false, constant: false, preset: false };
  const M = E.attModes;
  const yn = (b) => t(b ? 'opt.yes' : 'opt.no');
  for (;;) {
    c.print(t('cmd.attdef.modes', { i: yn(M.invisible), c: yn(M.constant), p: yn(M.preset) }));
    const k = await c.keyword(t('cmd.attdef.mode'), { options: [opt('I', t('opt.invisible')), opt('C', t('opt.constant')), opt('P', t('opt.preset'))], none: true });
    const o = k?.option;
    if (!o) break;
    if (o === 'I') M.invisible = !M.invisible; else if (o === 'C') M.constant = !M.constant; else if (o === 'P') M.preset = !M.preset;
  }
  let tag;
  for (;;) {
    tag = normTag(await c.string(t('cmd.attdef.tag')));
    if (!tag) return;
    if (/[<>/\\":;?*|=`]/.test(tag)) { c.print(t('cmd.attdef.badtag')); continue; }
    break;
  }
  const prompt = M.constant ? '' : (await c.string(t('cmd.attdef.prompt'), { raw: true })).trim();
  const def = oneLine((await c.string(t(M.constant ? 'cmd.attdef.value' : 'cmd.attdef.default'), { raw: true })).trim());
  const at = await c.point(t('cmd.attdef.at'));
  const h = await c.distance(t('cmd.attdef.height'), { base: at, default: c.doc.current.textHeight });
  if (!(h > 0)) return;
  const rot = await c.angle(t('cmd.attdef.rot'), { base: at, default: activeUcs(c.doc)?.ang || 0, ucs: true });   // new text runs along the UCS (DR.8)
  c.add(ent(c, { type: 'text', x: at.x, y: at.y, h, rot: normAngle(rot || 0), s: tag, ha: 'left', va: 'baseline', wf: 1, attdef: { tag, prompt, def, invisible: M.invisible, constant: M.constant, preset: M.preset } }));
  c.print(t('cmd.attdef.made', { tag }));
}, { helpKey: 'cmd.attdef.help' });

def('BEDIT', ['BE'], async (c) => {
  const doc = c.doc;
  if (doc.blockEdit) {
    if (doc.space !== doc.blockEdit.map) { doc.setSpace({ entities: doc.blockEdit.map }); c.host.onBlockEdit?.(doc.blockEdit); }
    c.print(t('cmd.bedit.already', { name: doc.blockEdit.name }));
    return;
  }
  const names = namedBlocks(doc);
  if (!names.length) { c.print(t('cmd.bedit.none')); return; }
  // FX.841: three ways to name the block, and they agree. Use selected (one block, however many references to it are selected), Name (any case, a
  // unique beginning is enough, several matches are listed and asked again), Pick (click a block). A dynamic reference opens its definition.
  const defOf = (e) => { const B = doc.blocks.get(e.block); return B?.dyn?.of && doc.blocks.has(B.dyn.of) ? B.dyn.of : e.block; };
  let name = null;
  const picked = [...new Set([...c.host.selection].map((id) => doc.get(id)).filter((e) => e?.type === 'insert' && doc.blocks.has(e.block)).map(defOf))];
  if (picked.length === 1) name = picked[0];
  const lastEdited = c.engine.lastBlockEdited && names.includes(c.engine.lastBlockEdited) ? c.engine.lastBlockEdited : null;
  let ask = t('cmd.bedit.prompt'), dflt = lastEdited;
  while (!name) {
    const v = (await c.string(ask, dflt ? { default: dflt } : {})).trim();
    if (!v) { if (dflt) { name = dflt; break; } return; }
    const exact = names.find((n) => n === v) || names.find((n) => n.toLowerCase() === v.toLowerCase());
    if (exact) { name = exact; break; }
    if (/^(n|name)$/i.test(v)) { ask = t('cmd.bedit.name'); continue; }
    if (/^(p|pick)$/i.test(v)) {
      for (;;) {
        const pick = await c.entity(t('cmd.bedit.pick'));
        const e = pick && doc.get(pick.id);
        if (e?.type === 'insert' && doc.blocks.has(e.block)) { name = defOf(e); break; }
        c.print(t('cmd.bedit.notblock'));
      }
      break;
    }
    const starts = names.filter((n) => n.toLowerCase().startsWith(v.toLowerCase()));
    if (starts.length === 1) { name = starts[0]; break; }
    if (starts.length > 1) { c.print(t('cmd.bedit.several', { name: v, list: starts.slice(0, 30).join(', ') + (starts.length > 30 ? ' …' : '') })); continue; }
    c.print(t('cmd.bedit.unknown', { name: v, list: names.slice(0, 30).join(', ') }));
  }
  c.engine.lastBlockEdited = name;
  const link = linkOf(doc, name);
  if (link) { c.print(t('cmd.xref.readonly', { name: link })); return; }
  const blk = doc.blocks.get(name);
  const map = new Map();
  const vis = openVis(doc, blk);   // DB.9: a block with visibility states opens on one of them, the others kept aside
  for (const e of vis ? vis.entities : blk.entities) { const x = e.id ? e : { color: null, ...e, id: doc.nextId++ }; map.set(x.id, x); }
  for (const e of (blk.attdefs || []).map(attdefText)) { const x = { color: null, ...e, id: doc.nextId++ }; map.set(x.id, x); }
  for (const e of openConstruction(blk)) { const x = { color: null, ...e, id: doc.nextId++ }; map.set(x.id, x); }   // ORS2.9: its construction geometry, flagged
  if (vis) delete vis.entities;
  const from = doc.layout ? doc.layout.name : null;
  c.host.setSelection(new Set());
  doc.blockEdit = { name, map, base: { ...blk.base }, mark: doc.mark(), from, attdefs0: (blk.attdefs || []).map((d) => ({ ...d })), ...(vis ? { vis } : {}) };
  if (vis) c.print(t('cmd.bvstate.open', { state: vis.cur, n: vis.states.length }));
  doc.setSpace({ entities: map });
  c.host.onBlockEdit?.(doc.blockEdit);
  c.host.zoomExtents?.();
  c.print(t('cmd.bedit.open', { name }));
}, { noRepeat: true, helpKey: 'cmd.bedit.help' });

/** Close the block editor: save the block (one undo step with everything done in it) or throw the edits away. */
export function closeBlockEdit(doc, save) {
  const be = doc.blockEdit;
  if (!be) return null;
  const { entities: entities0, attdefs } = splitAttdefs([...be.map.values()]);
  const { entities, constr } = splitConstruction(entities0);   // ORS2.9: construction geometry is kept apart: placed blocks never have it
  doc.blockEdit = null;
  doc.setSpace(be.from);
  if (save) {
    const vr = be.vis ? closeVis(doc, be, entities) : null;
    if (vr?.block) {   // DB.9: still dynamic, with its states as edited; references follow renamed / deleted states
      doc.change('BEDIT', () => doc.defineBlock({ ...vr.block, entities: vr.block.entities, ...(attdefs.length ? { attdefs } : {}), ...(constr.length ? { constr } : {}) }));
      followStates(doc, be.name, vr);
    } else {
      doc.change('BEDIT', () => doc.defineBlock({ name: be.name, base: be.base, entities, attdefs, ...(constr.length ? { constr } : {}), ...(be.bp ? { bp: pruneBp(be.bp, entities) } : doc.blocks.get(be.name)?.bp ? { bp: pruneBp(cloneBp(doc.blocks.get(be.name).bp), entities) } : {}) }));
      if (vr?.plain) be.note = 'cmd.bvstate.plain';
    }
    // 0.6 DF.5: attribute definitions changed → the references follow (values kept), in the same undo step
    if (attdefsDiffer(be.attdefs0 || [], attdefs)) doc.change('BEDIT', () => { be.synced = syncBlock(doc, be.name); });
    doc.squash(be.mark, 'BEDIT');
  } else {
    doc.undoTo(be.mark, true);
  }
  return be;
}

/** After the visibility states changed in the editor: references take renamed states, a deleted one → the first state. */
function followStates(doc, def, vr) {
  const maps = [doc.model, ...doc.layouts.map((l) => l.entities)];
  for (const map of maps) for (const e of [...map.values()]) {
    if (e.type !== 'insert' || !e.dyn) continue;
    const B = doc.blocks.get(e.block);
    if (!B?.dyn || !(B.name === def || B.dyn.of === def)) continue;
    const was = e.dyn.state ?? null;
    const now = was && vr.deleted.has(was) ? vr.first : was && vr.renamed.has(was) ? vr.renamed.get(was) : was;
    const gone = was && vr.deleted.has(was);   // its state is gone: back on the definition, then the first state (below)
    if (now !== was) doc.change('BEDIT', () => doc.update(e.id, { ...e, ...(gone ? { block: def } : {}), dyn: { ...e.dyn, state: now, values: (e.dyn.values || []).map((v) => (v.state === was ? { ...v, state: now } : v)) } }, map));
    // a reference whose block no longer shows its state's objects — on the definition (it now shows another state) or on
    // a copy made for the state before its objects changed — moves to a copy that does (setVisibility reuses or makes one)
    const cur = map.get(e.id), st = cur.dyn.state ?? (cur.block === def ? vr.current : null);
    const want = st !== null ? doc.blocks.get(def)?.dyn?.vis?.states.find((s) => s.name === st) : null;
    if (want && !showsState(doc.blocks.get(cur.block)?.dyn, want, doc.blocks.get(def))) setVisibility(doc, e.id, st, map);
  }
}

/** A dynamic block's shown flags are exactly a state's objects, its attribute definitions too (objects no state lists aside). */
function showsState(d, st, def) {
  if (!d || !Array.isArray(d.shown)) return true;   // nothing to compare: leave it
  const free = freeObjects(def?.dyn || d), on = new Set(st.show);
  return d.shown.every((v, i) => free.has(i) || !!v === on.has(i));
}

// ---- BVSTATE / BVHIDE / BVSHOW (0.5 DB.9; visedit.js): visibility states of a block that has them, in the block editor ----
function visEditor(c) {
  const be = c.doc.blockEdit;
  if (!be) { c.print(t('cmd.bvstate.no_editor')); return null; }
  if (!be.vis) { c.print(t('cmd.bvstate.no_states', { name: be.name })); return null; }
  return be;
}
const stateErr = (c, e, name) => c.print(t('cmd.bvstate.err.' + e, { name }));
def('BVSTATE', ['BVS'], async (c) => {
  const be = visEditor(c);
  if (!be) return;
  const v = be.vis;
  syncCurrent(v, be.map);
  c.print(t('cmd.bvstate.list', { list: v.states.map((s) => (s.name === v.cur ? '[' + s.name + ']' : s.name)).join(', ') }));
  const k = await c.keyword(t('cmd.bvstate.ask', { state: v.cur }), { options: [opt('S', 'Set current'), opt('N', 'New'), opt('R', 'Rename'), opt('D', 'Delete')], default: 'Set current' });   // i18n-ignore (English option labels: opt() shows opt.<word>)
  const o = k?.option || (k === 'Set current' ? 'S' : k);   // i18n-ignore (the default keyword comes back as its English label)
  const ask = async (key, def) => String(await c.string(t(key), def !== undefined ? { default: def } : {}) || '').trim();
  if (o === 'S') {
    const name = await ask('cmd.bvstate.which');
    if (!name) return;
    const e = switchState(c.doc, be, name);
    if (e) stateErr(c, e, name); else c.print(t('cmd.bvstate.current', { state: be.vis.cur }));
  } else if (o === 'N') {
    const name = await ask('cmd.bvstate.new_name');
    if (!name) return;
    const h = await c.keyword(t('cmd.bvstate.new_how'), { options: [opt('H', 'Hide all'), opt('S', 'Show all'), opt('K', 'Keep current')], default: 'Keep current' });   // i18n-ignore (English option labels: opt() shows opt.<word>)
    const how = { H: 'hide', S: 'show' }[h?.option] || 'keep';
    const e = newState(be, name, how);
    if (e) { stateErr(c, e, name); return; }
    switchState(c.doc, be, name);
    c.print(t('cmd.bvstate.made', { state: name }));
  } else if (o === 'R') {
    const from = await ask('cmd.bvstate.which', v.cur);
    const to = from && await ask('cmd.bvstate.new_name');
    if (!to) return;
    const e = renameState(be, from, to);
    if (e) stateErr(c, e, from); else c.print(t('cmd.bvstate.renamed', { from, to }));
  } else if (o === 'D') {
    const name = await ask('cmd.bvstate.which');
    if (!name) return;
    const e = deleteState(be, name);
    if (e) stateErr(c, e, name); else c.print(t('cmd.bvstate.deleted', { state: name }));
  }
  c.host.onBlockEdit?.(c.doc.blockEdit);
}, { noRepeat: true, helpKey: 'cmd.bvstate.help' });
def('BVHIDE', ['BVH'], async (c) => {
  const be = visEditor(c);
  if (!be) return;
  const ids = await c.select(t('cmd.bvhide.select'));
  if (!ids?.size) return;
  const n = hideIds(c.doc, be, [...ids]);
  c.print(n ? t('cmd.bvhide.done', { n, state: be.vis.cur }) : t('cmd.bvhide.none'));
}, { helpKey: 'cmd.bvhide.help' });
def('BVSHOW', ['BVSH'], async (c) => {
  const be = visEditor(c);
  if (!be) return;
  const fis = [];
  for (;;) {
    const hidden = hiddenParts(be).filter((h) => !fis.includes(h.fi));
    if (!hidden.length) { if (!fis.length) c.print(t('cmd.bvshow.none', { state: be.vis.cur })); break; }
    c.preview(() => hidden.flatMap((h) => h.parts.map((p) => ({ ...p, ghost: true }))));
    const p = await c.point(t('cmd.bvshow.pick'), { none: true });
    if (!p) break;
    const tol = c.host.pickRadius?.() ?? 1;
    let best = null, bd = Infinity;
    for (const h of hidden) for (const part of h.parts) for (const q of prims(part, c.doc.blocks)) { const d = distToPrim(q, p); if (d < bd) { bd = d; best = h.fi; } }
    if (best === null || bd > tol) { c.print(t('cmd.bvshow.miss')); continue; }
    fis.push(best);
  }
  if (!fis.length) return;
  const n = showFi(c.doc, be, fis);
  c.print(t('cmd.bvshow.done', { n, state: be.vis.cur }));
}, { helpKey: 'cmd.bvshow.help' });
def('BPARAMETER', ['BPARAM'], (c) => { c.print(t('cmd.bparameter.not_built')); }, { helpKey: 'cmd.bparameter.help' });

def('BCLOSE', [], async (c) => {
  const be = c.doc.blockEdit;
  if (!be) { c.print(t('cmd.bclose.none')); return; }
  const k = await c.keyword(t('cmd.bclose.ask', { name: be.name }), { options: [opt('S', t('opt.save')), opt('D', t('opt.discard'))], default: 'S' });
  const save = (k?.option || k) !== 'D';
  closeBlockEdit(c.doc, save);
  c.host.onBlockEdit?.(null);
  c.print(t(save ? 'cmd.bclose.saved' : 'cmd.bclose.discarded', { name: be.name, n: c.doc.blockUses(be.name) }));
  if (be.synced) c.print(t('cmd.attsync.done', { name: be.name, n: be.synced }));
  if (be.note) c.print(t(be.note, { name: be.name }));
}, { noRepeat: true, helpKey: 'cmd.bclose.help' });

// ---- attribute editing (0.6 DF.5; attedit.js): EATTEDIT, ATTEDIT, ATTSYNC, BATTMAN; REFEDIT / REFCLOSE ----

/** A block reference with attributes, picked (noun-verb: the selection's first one). */
async function attRef(c, prompt) {
  const pre = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e && hasAttributes(e, c.doc.blocks.get(e.block)));
  if (pre) return pre;
  for (;;) {
    const r = await c.entity(prompt, { none: true });
    if (!r) return null;
    const e = c.doc.get(r.id ?? r);
    if (e && hasAttributes(e, c.doc.blocks.get(e.block)) && c.doc.editable(e)) return e;
    c.print(t('cmd.eattedit.noattrs'));
  }
}

def('EATTEDIT', ['DDATTE'], async (c) => {
  const e = await attRef(c, t('cmd.eattedit.select'));
  if (!e) return;
  if (c.host.attEditor) { await c.host.attEditor(e.id); return; }   // the dialog (attedit-ui.js)
  await typedAttEdit(c, e);
}, { helpKey: 'cmd.eattedit.help' });

/** Each editable attribute's value asked in turn; Enter keeps it (ATTEDIT, and EATTEDIT without the dialog). */
async function typedAttEdit(c, e) {
  const blk = c.doc.blocks.get(e.block);
  const rows = attrRows(e, blk).filter((r) => !r.constant);
  if (!rows.length) { c.print(t('cmd.eattedit.noattrs')); return; }
  let cur = e, n = 0;
  for (const r of rows) {
    const v = await c.string(t('cmd.attedit.value', { tag: r.tag, prompt: r.prompt || r.tag }), { raw: true, default: r.value });
    const val = v === undefined || v === null || v === '' ? r.value : String(v);   // Enter keeps the value
    if (val === r.value) continue;
    cur = editedRef(cur, blk, r.tag, { value: val });
    n++;
  }
  if (n) c.doc.change('ATTEDIT', () => c.doc.update(e.id, cur));
  c.print(n ? t('cmd.attedit.done', { n }) : t('cmd.attedit.none'));
}
def('ATTEDIT', ['ATE', '-ATTEDIT'], async (c) => {
  const e = await attRef(c, t('cmd.eattedit.select'));
  if (e) await typedAttEdit(c, e);
}, { helpKey: 'cmd.attedit.help' });

// MW.1108: ATTOUT writes the attribute values of block references to a text file (a tab between cells), ATTIN reads a file back by handle (attio.js)
def('ATTOUT', [], async (c) => {
  const pre = [...(c.host.selection || [])].filter((id) => c.doc.get(id));
  let ids = pre.length ? pre : null;
  if (!ids) { const set = await c.select(t('cmd.attout.select'), { fresh: true }); ids = set instanceof Set && set.size ? [...set] : null; }   // Enter with nothing picked: every block in the open space
  const had = new Set(c.doc.all().filter((e) => e.type === 'insert' && e.handle).map((e) => e.id));
  const text = attOutText(c.doc, ids);
  const rows = text.split('\r\n').length - 2;
  if (rows < 1) { c.print(t('cmd.attout.none')); return; }
  if (!c.host.saveBlob) { c.print(t('tables.export.nohost', { rows })); return; }
  const name = (c.doc.meta.name || 'Drawing1').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 120) + '-attributes.txt';
  c.host.saveBlob(name, text, 'text/plain;charset=utf-8');
  const numbered = c.doc.all().filter((e) => e.type === 'insert' && e.handle && !had.has(e.id)).length;
  c.print(t('cmd.attout.done', { name, n: rows }) + (numbered ? ' ' + t('cmd.attout.numbered', { n: numbered }) : ''));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.attout.help' });

def('ATTIN', [], async (c) => {
  if (!c.host.pickText) { c.print(t('tables.file.nohost')); return; }
  const f = await c.host.pickText({ accept: '.txt,.csv,.tsv', maxBytes: ATTIN_MAX_BYTES });
  if (!f) return;
  if (f.tooBig || (f.text || '').length > ATTIN_MAX_BYTES) { c.print(t('cmd.attin.toobig', { mb: Math.round(ATTIN_MAX_BYTES / 1048576) })); return; }
  const plan = attInPlan(c.doc, f.text);
  const n = attInApply(c.doc, plan), blocks = new Set(plan.changes.map((x) => x.id)).size;
  c.print(n ? t('cmd.attin.done', { n, blocks }) : t('cmd.attin.nothing'));
  const lines = [];
  for (const h of plan.notFound) lines.push(t('cmd.attin.notfound', { handle: h }));
  for (const u of plan.unknownTags) lines.push(t('cmd.attin.unknowntag', { handle: u.handle, tag: u.tag }));
  for (const h of plan.locked) lines.push(t('cmd.attin.locked', { handle: h }));
  for (const w of plan.wrongBlock) lines.push(t('cmd.attin.wrongblock', { handle: w.handle, file: w.file, drawing: w.drawing }));
  if (plan.constants) lines.push(t('cmd.attin.constants', { n: plan.constants }));
  if (plan.badLines.length) lines.push(t('cmd.attin.badlines', { list: plan.badLines.slice(0, 20).join(', ') }));
  if (lines.length) { c.print(t('cmd.attin.skipped', { n: lines.length })); for (const l of lines.slice(0, 30)) c.print('  ' + l); if (lines.length > 30) c.print('  … ' + (lines.length - 30)); }
}, { noRepeat: true, helpKey: 'cmd.attin.help' });

def('ATTSYNC', [], async (c) => {
  const names = namedBlocks(c.doc).filter((n) => (c.doc.blocks.get(n).attdefs || []).length || refsOf(c.doc, n).some((r) => r.e.attrs));
  if (!names.length && !(c.engine.ahead && /^_?(N|NAME|S|SELECT|A|ALL)$/i.test(nextAnswers(c)[0]))) { c.print(t('cmd.attsync.none')); return; }   // a routine's answers are read all the same
  const k = await c.keyword(t('cmd.attsync.ask'), { options: [opt('N', 'Name'), opt('S', 'Select'), opt('A', 'All')], default: 'S' });
  const o = kw(k, 'S');
  let list;
  if (o === 'A') list = names;
  else if (o === 'N') {
    const v = String(await c.string(t('cmd.attsync.name')) || '').trim();
    list = names.filter((x) => x.toLowerCase() === v.toLowerCase());
    if (!list.length && c.engine.ahead) list = names.filter((x) => wcmatch(x.toUpperCase(), v.toUpperCase()));   // "*" or "A,B"
    if (!list.length) { c.print(t('cmd.attsync.unknown', { name: v })); return; }
  } else {
    const e = await attRef(c, t('cmd.attsync.select'));
    if (!e) return;
    list = [e.block];
    if (c.engine.ahead && isYesNo(nextAnswers(c)[0]) && kw(await c.keyword(t('cmd.attsync.sure', { name: e.block }), { options: [{ key: 'Y', label: t('opt.yes') }, { key: 'N', label: t('opt.no') }], default: 'Y' }), 'Y') === 'N') return;
  }
  let total = 0;
  c.doc.change('ATTSYNC', () => { for (const n of list) { const k2 = syncBlock(c.doc, n); total += k2; if (k2) c.print(t('cmd.attsync.done', { name: n, n: k2 })); } });
  if (!total) c.print(t('cmd.attsync.nothing'));
}, { helpKey: 'cmd.attsync.help' });

def('BATTMAN', [], async (c) => {
  const names = namedBlocks(c.doc).filter((n) => (c.doc.blocks.get(n).attdefs || []).length);
  if (!names.length) { c.print(t('cmd.battman.none')); return; }
  if (!c.host.attManager) { c.print(t('cmd.battman.browser')); return; }
  const sel = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e?.type === 'insert' && names.includes(e.block));
  await c.host.attManager(sel?.block || c.engine.lastBlock || names[0]);
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.battman.help' });

/** REFEDIT: the block's contents put where the reference shows them, as editable objects; the rest is faded. */
export function openRefEdit(doc, refId) {
  if (doc.refEdit) return { error: 'cmd.refedit.already' };
  if (doc.blockEdit) return { error: 'cmd.refedit.bedit' };
  const e = doc.get(refId), blk = e?.type === 'insert' ? doc.blocks.get(e.block) : null;
  if (!blk) return { error: 'cmd.refedit.noref' };
  if (blk.xref || linkOf(doc, e.block)) return { error: 'cmd.refedit.xref' };
  if (blk.dyn || e.dyn) return { error: 'cmd.refedit.dynamic' };
  if (Math.abs(Math.abs(e.sx ?? 1) - Math.abs(e.sy ?? 1)) > 1e-9 * Math.max(Math.abs(e.sx ?? 1), Math.abs(e.sy ?? 1))) return { error: 'cmd.refedit.nonuniform' };
  const m = insertMatrix(e, blk), mark = doc.mark(), ids = new Set(), map = doc.space;
  doc.refEdit = { ref: e.id, name: e.block, map, ids, m, mark, attdefs0: (blk.attdefs || []).map((d) => ({ ...d })) };
  doc.change('REFEDIT', () => {
    for (const x of [...blk.entities, ...(blk.attdefs || []).map(attdefText)]) doc.add(txEntity({ color: null, ...x }, m), map);   // doc.add puts each in the working set
  });
  return { ok: true, n: ids.size };
}
/** REFCLOSE: save the working set back into the block (one undo step with the whole edit) or throw it away. */
export function closeRefEdit(doc, save) {
  const re = doc.refEdit;
  if (!re || re.link) return null;   // MW.1335: a link's session ends in xref-edit-ui.js
  doc.refEdit = null;
  if (save) {
    const inv = mInverse(re.m);
    const work = [...re.ids].map((id) => re.map.get(id)).filter(Boolean);
    const { entities, attdefs } = splitAttdefs(work.map((x) => txEntity(x, inv)));
    doc.change('REFEDIT', () => {
      for (const id of re.ids) if (re.map.has(id)) doc.remove(id, re.map);
      doc.defineBlock({ ...doc.blocks.get(re.name), entities, attdefs });
      if (attdefsDiffer(re.attdefs0, attdefs)) re.synced = syncBlock(doc, re.name);
    });
    doc.squash(re.mark, 'REFEDIT');
  } else {
    doc.undoTo(re.mark, true);
  }
  return re;
}

def('REFEDIT', [], async (c) => {
  if (c.doc.refEdit) { c.print(t('cmd.refedit.already')); return; }
  const pre = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e?.type === 'insert');
  let e = pre;
  while (!e) {
    const r = await c.entity(t('cmd.refedit.select'), { none: true });
    if (!r) return;
    const x = c.doc.get(r.id ?? r);
    if (x?.type === 'insert') e = x; else c.print(t('cmd.refedit.noref'));
  }
  c.host.setSelection(new Set());
  if (c.doc.blocks.get(e.block)?.xref && c.host.linkEdit) { await c.host.linkEdit.open(e.id); return; }   // MW.1335: a linked drawing (xref-edit-ui.js)
  const r = openRefEdit(c.doc, e.id);
  if (r.error) { c.print(t(r.error, { name: e.block })); return; }
  c.host.onRefEdit?.(c.doc.refEdit);
  c.print(t('cmd.refedit.open', { name: e.block, n: r.n }));
}, { noRepeat: true, helpKey: 'cmd.refedit.help' });

def('REFCLOSE', [], async (c) => {
  const re = c.doc.refEdit;
  if (!re) { c.print(t('cmd.refclose.none')); return; }
  const k = await c.keyword(t('cmd.refclose.ask', { name: re.name }), { options: [opt('S', t('opt.save')), opt('D', t('opt.discard'))], default: 'S' });
  const save = kw(k, 'S') !== 'D';
  if (re.link) { await c.host.linkEdit.close(save); return; }   // MW.1335: Save writes the linked file
  closeRefEdit(c.doc, save);
  c.host.onRefEdit?.(null);
  c.print(t(save ? 'cmd.refclose.saved' : 'cmd.refclose.discarded', { name: re.name, n: c.doc.blockUses(re.name) }));
  if (re.synced) c.print(t('cmd.attsync.done', { name: re.name, n: re.synced }));
}, { noRepeat: true, helpKey: 'cmd.refclose.help' });

function nests(doc, inner, name, depth = 0) {
  const b = doc.blocks.get(inner);
  if (!b || depth > 16) return false;
  return b.entities.some((e) => e.type === 'insert' && (e.block === name || nests(doc, e.block, name, depth + 1)));
}
export const namedBlocks = (doc) => [...doc.blocks.keys()].filter((n) => !n.startsWith('*')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

def('INSERT', ['I', 'DDINSERT'], async (c) => {
  const line = String(c.engine.invoked || '').startsWith('-');   // -INSERT, and INSERT in a routine: the scales and the rotation come after the point
  const names = namedBlocks(c.doc);
  if (!names.length) c.print(t('cmd.insert.drawing_has_no_blocks'));
  let name, scale = null, attrs = null, libItem = null;
  for (;;) {
    const typed = (await c.string(t('cmd.insert.enter_block_name_file'), { default: c.engine.lastBlock && c.doc.blocks.has(c.engine.lastBlock) ? c.engine.lastBlock : undefined })).trim();
    name = typed || c.engine.lastBlock;
    if (name && c.doc.blocks.has(name)) {
      const more = typed ? names.filter((n) => n !== name && n.toLowerCase().startsWith(name.toLowerCase())) : [];   // FX: "1" is a block, "10" and "12" start the same way: say so
      if (more.length) c.print(t('cmd.insert.alsostarts', { name, list: more.slice(0, 12).join(', ') + (more.length > 12 ? ' …' : '') }));
      break;
    }
    if (!name) return;
    const near = names.find((n) => n.toLowerCase() === name.toLowerCase());
    if (near) { name = near; break; }
    if (/^(f|file)$/i.test(name)) {
      const r = await insertFromFile(c);
      if (!r) return;
      ({ name, scale } = r);
      break;
    }
    if (/^(l|lib|library)$/i.test(name)) {
      const r = await libraryBlock(c);
      if (!r) return;
      ({ name, attrs, item: libItem } = r);
      break;
    }
    const lc = name.toLowerCase();   // FX: names that start with or hold what was typed, so a number that is no block says which blocks are close
    const close = [...names.filter((n) => n.toLowerCase().startsWith(lc)), ...names.filter((n) => !n.toLowerCase().startsWith(lc) && n.toLowerCase().includes(lc))];
    if (close.length) c.print(t('cmd.insert.didyoumean', { name, list: close.slice(0, 12).join(', ') + (close.length > 12 ? ' …' : '') }));
    else c.print(t('cmd.insert.noblock', { name, list: (names.slice(0, 30).join(', ') || t('cmd.none')) + (names.length > 30 ? ' …' : '') }));
  }
  c.engine.lastBlock = name;
  const placed = await placeBlock(c, name, { scale, attrs, line });
  if (placed && libItem) c.host.libraryPlaced?.(libItem, placed);
}, { helpKey: 'cmd.insert.help' });

def('LIBRARY', ['LIB'], async (c) => {
  if (!c.host.openLibrary) { c.print(t('cmd.library.library_needs_browser')); return; }
  c.host.openLibrary();
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.library.library_panel_place_items' });

/**
 * Place a reference to `name`: preview, S/R options, then each attribute value the block asks for
 * (definitions that are not constant or preset), each with its default. → the new insert, or null.
 */
export const insertHooks = { suggest: null };   // ORS.24: (c, name) → null | { option, run() } — places where the block's neighbors repeat (smartblocks-cmd.js)
export async function placeBlock(c, name, { scale = null, attrs = null, rot: rot0 = 0, layer = null, line = false } = {}) {   // MW.238: a tool palette's own rotation and layer
  const blk = c.doc.blocks.get(name);
  const sug = insertHooks.suggest ? insertHooks.suggest(c, name) : null;   // ORS.24
  // FX.839: every INSERT starts at rotation 0 and scale 1 (a drafter does not keep a record of the last angle); what is typed with S / R lasts to the end of this command only
  let sc = scale ?? 1, rot = normAngle(rot0 || 0), scY = null, given = '';
  const values = { ...defaultAttrs(blk), ...(attrs || {}) };
  for (;;) {
    c.preview((cur) => [{ type: 'insert', layer: layer || c.doc.current.layer, block: name, x: cur.x, y: cur.y, sx: sc, sy: sc, rot, attrs: values }]);
    const p = await c.point(t('cmd.pasteclip.specify_insertion_point'), { options: [opt('S', 'Scale'), opt('R', 'Rotate'), ...(sug && sug.count() ? [sug.option] : [])] });
    if (sug && p.option === sug.option.key) { const made = await sug.run(); if (made) return made; continue; }   // ORS.24
    if (p.option === 'S') { const v = await c.number(t('cmd.scale.specify_scale_factor'), { default: sc }); if (v) sc = v; given += 'S'; continue; }
    if (p.option === 'R') { const a = await c.angle(t('cmd.mtext.rot'), { default: rot, ucs: true }); rot = normAngle(a ?? 0); given += 'R'; continue; }
    if (line) {   // in the order scripts and routines answer: X scale, Y scale, rotation; what S or R gave before the point is not asked again
      const show = () => c.preview(() => [{ type: 'insert', layer: layer || c.doc.current.layer, block: name, x: p.x, y: p.y, sx: sc, sy: scY ?? sc, rot, attrs: values }]);
      const factor = async (key, def) => { for (;;) { show(); const v = await c.number(t(key), { default: def, rest: true }); if (v) return v; c.print(t('dsmall.minsert.err.scale')); } };
      if (!given.includes('S')) {   // a file in other units: the factors count on top of its own scale
        const unit = sc, x = await factor('cmd.insert.xscale', 1);
        sc = x * unit; scY = (await factor('cmd.insert.yscale', x)) * unit;
      }
      if (!given.includes('R')) { rot = normAngle(rot0 || activeUcs(c.doc)?.ang || 0); show(); rot = normAngle((await c.angle(t('cmd.mtext.rot'), { default: rot, base: p, ucs: true, rest: true })) ?? 0); }   // 0 is along the UCS, typed or not
    }
    c.preview(null);
    for (const d of blk?.attdefs || []) {
      if (d.constant || d.preset || (line && c.engine.attreq === 0)) continue;   // a routine's (setvar "ATTREQ" 0): the defaults, unasked
      const shown = d.ml ? mlOut(values[d.tag] ?? '') : values[d.tag];   // MW.1462: a multiline value shows its breaks as \P
      const v = await c.string('Enter ' + (d.prompt || d.tag).replace(/[:\s]+$/, '') + ' (' + d.tag + ')', { default: shown || undefined });
      values[d.tag] = d.ml ? (v.trim() === '' || v === shown ? values[d.tag] ?? '' : mlIn(v.trim())) : oneLine(v.trim() === '' ? values[d.tag] ?? '' : v.trim());
    }
    const e = ent(c, { type: 'insert', block: name, x: p.x, y: p.y, sx: sc, sy: scY ?? sc, rot, ...(layer ? { layer } : {}) });
    if (blk?.attdefs?.length || Object.keys(values).length) e.attrs = values;
    return c.add(e);
  }
}

/** INSERT, File: a whole DWG/DXF as one block, or one of its blocks (nested ones come too). → { name, scale } */
export async function insertFromFile(c) {
  if (!c.host.pickDrawing && !c.engine.blocklibSource) { c.print(t('cmd.library.opening_another_drawing_needs')); return null; }   // ORS.23
  const given = c.engine.blocklibSource || null;   // ORS.23: the Blocks panel's libraries hand over a drawing already read (blocks-panel.js)
  c.engine.blocklibSource = null;
  const src = given || await c.host.pickDrawing();
  if (!src) return null;
  const { drawing, fileName } = src;
  const blockNames = (drawing.blocks || []).map((b) => b.name).filter((n) => !n.startsWith('*') && !/^CCLAYOUT_\d+$/i.test(n)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  let choice;
  if (given?.choice) choice = given.choice;   // ORS.23: { block } or { whole: true }, picked in the panel
  else if (c.host.chooseBlock) choice = await c.host.chooseBlock(fileName, blockNames);
  else {
    const k = blockNames.length ? await c.keyword(t('cmd.library.insert_whole_drawing_one'), { options: [opt('W', t('cmd.library.whole_drawing')), opt('B', t('opt.block'))], default: 'W' }) : 'W';
    if ((k?.option || k) === 'B') {
      c.print(t('cmd.insert.blocks_in', { file: fileName, list: blockNames.slice(0, 40).join(', ') + (blockNames.length > 40 ? ' … (' + blockNames.length + ')' : '') }));
      for (;;) {
        const bn = (await c.string(t('cmd.insert.name_from', { file: fileName }))).trim();
        if (!bn) return null;
        const hit = blockNames.find((n) => n === bn) || blockNames.find((n) => n.toLowerCase() === bn.toLowerCase());
        if (hit) { choice = { block: hit }; break; }
        c.print(t('cmd.insert.noblock_in', { name: bn, file: fileName }));
      }
    } else choice = { whole: true };
  }
  if (!choice) return null;
  const plan = planCopy(c.doc, drawing, choice.whole ? { whole: fileName } : { block: choice.block });
  let onClash = 'rename';
  if (plan.clashes.length && given?.onClash) onClash = given.onClash;   // ORS.23: the same definition is here already (blocklib.js clashPolicy): no question
  else if (plan.clashes.length) {
    const list = plan.clashes.slice(0, 8).join(', ') + (plan.clashes.length > 8 ? ' ' + t('cmd.and_more', { n: plan.clashes.length - 8 }) : '');
    const text = t('cmd.insert.clash', { n: plan.clashes.length, list }) + ' ' + t('cmd.insert.clash_ask');
    if (c.host.choose) {
      const k = await c.host.choose({ title: t('cmd.library.block_names_already_used'), text, buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['keep', t('cmd.library.keep_existing'), 'btn-line'], ['rename', t('opt.rename'), 'btn-plot']] });
      if (k === 'cancel') return null;
      onClash = k;
    } else {
      c.print(text);
      const k = await c.keyword(t('cmd.library.block_names_already_used'), { options: [opt('K', t('cmd.library.keep_existing')), opt('R', t('opt.rename'))], default: 'R' });
      onClash = (k?.option || k) === 'K' ? 'keep' : 'rename';
    }
  }
  const r = c.doc.change('INSERT', () => applyCopy(c.doc, drawing, plan, onClash));
  const renamedList = [...r.renamed].filter(([a]) => !a.startsWith('*')).map(([a, b]) => t('cmd.renamed_as', { from: a, to: b })).join(', ');
  const what = r.copied ? t('cmd.insert.brought_in', { n: r.copied, file: fileName }) : t('cmd.insert.using_own', { name: r.name });
  c.print(r.renamed.size ? t('cmd.insert.result.renamed', { what, list: renamedList }) : t('cmd.insert.result', { what }));
  if (r.layers.length) c.print(t('cmd.insert.layers_added', { n: r.layers.length, list: r.layers.slice(0, 12).join(', ') + (r.layers.length > 12 ? ' …' : '') }));
  if (plan.note) c.print(plan.note);
  return { name: r.name, scale: plan.scale !== 1 ? plan.scale : null };
}

/** INSERT, Library: the host's library panel hands back an item; it becomes a LIB_ block. */
async function libraryBlock(c) {
  if (!c.host.library) { c.print(t('cmd.library.library_needs_browser')); return null; }
  const pick = await c.host.library();
  if (!pick?.item) return null;
  const r = c.doc.change('INSERT', () => ensureLibraryBlock(c.doc, pick.item, { slug: pick.slug, stretch: pick.stretch || [] }));
  if (!r.reused) c.print(r.skipped ? t('cmd.library.made.skipped', { name: r.name, item: pick.item.name, n: r.skipped }) : t('cmd.library.made', { name: r.name, item: pick.item.name }));
  if (!r.units) c.print(t('cmd.library.drawing_has_no_units'));
  if (c.doc.blocks.get(r.name)?.bp?.grips?.length || c.doc.blocks.get(r.name)?.bp?.acts?.length) c.print(t('pb.say.placed'));   // 0.12 PB.1: a parametric block
  return { name: r.name, item: pick.item, attrs: libraryAttrs(c.doc.blocks.get(r.name), nextNumber(c.doc)) };
}

/** PURGE as it always was (-PURGE, scripts, macros): unused block definitions, no questions; a routine or script may say what to purge. */
async function purgeBlocks(c) {
  if (await purgeLine(c)) return;
  let n = 0;
  c.doc.change('PURGE', () => {
    // a block used only by unused blocks goes too: repeat until nothing changes
    for (let again = true; again;) {
      again = false;
      for (const name of [...c.doc.blocks.keys()]) if (!c.doc.blockUses(name)) { c.doc.removeBlock(name); n++; again = true; }
    }
  });
  c.print(n ? t('cmd.purge.removed', { n }) : t('cmd.purge.none'));
}
def('PURGE', ['PU'], async (c) => {   // MW.1255: typed or picked by a person = the list with a tick each (purge-ui.js)
  if (c.engine.fromScript || c.engine.ahead || !c.host.purgeDialog) { await purgeBlocks(c); return; }   // ahead: a LISP routine or a toolbar button
  await c.host.purgeDialog();
}, { noRepeat: true, keepSelection: true, helpKey: 'purgeui.help' });
def('-PURGE', ['-PU'], purgeBlocks, { noRepeat: true, keepSelection: true, helpKey: 'cmd.purge.remove_block_definitions_nothing' });

// ---- layouts and plotting ----

// NEWLAYOUT: a new sheet at once (the ribbon button and the + beside the tabs). LAYOUT typed at the command line asks for
// -LAYOUT's options first, Enter = New, so "LAYOUT Set A1" in a script opens the sheet A1 instead of making a sheet and
// reading "S" as STRETCH; a bare "LAYOUT" + Enter still makes a new sheet.
def('NEWLAYOUT', [], (c) => newSheet(c), { noRepeat: true, helpKey: 'cmd.layout.new_sheet_title_block' });
async function newSheet(c, named = '') {
  const doc = c.doc;
  let n = doc.layouts.length + 1;
  while (doc.layouts.some((l) => l.name === 'Layout' + n)) n++;
  const name = named || 'Layout' + n;
  const p = defaultPaper(doc);
  const { paper, entities, layers } = sheetContents(doc, makePaper(p.key), { sheetNo: doc.layouts.length + 1 });
  for (const l of layers) if (!doc.layers.has(l.name)) doc.addLayer(l);
  const layout = { name, paper, entities: new Map() };
  doc.change('LAYOUT', () => {
    doc.setLayouts([...doc.layouts, layout]);
    for (const e of entities) doc.add(e, layout.entities);
  });
  doc.setSpace(layout);
  c.print(t('cmd.layout.made', { name, paper: p.label }));
}

// ---- -LAYOUT (FX.606): the sheet tabs from the command line, as AutoCAD's -LAYOUT: New, Copy, Delete, Rename, Move, Set, ?
// (Enter = Set; LAYOUT asks the same with Enter = New.) layout-ops.js does the work.
def('-LAYOUT', ['LAYOUTOPT'], (c) => sheetOptions(c, 'S', '-LAYOUT'), { noRepeat: true, helpKey: 'cmd.layouts.help' });
def('LAYOUT', ['LO'], (c) => sheetOptions(c, 'N', 'LAYOUT'), { noRepeat: true, helpKey: 'cmd.layout.new_sheet_title_block' });

async function sheetOptions(c, dflt, self) {
  const doc = c.doc;
  let O = null;   // layout-ops.js, loaded once an option needs it (the question comes first, so typed-ahead answers meet it)
  const named = async (prompt) => {
    const cur = doc.layout;
    const s = String(await c.string(prompt, { default: cur?.name }) ?? '').trim();
    if (s === '?') { c.print(t('layoutops.list', { list: doc.layouts.map((l) => l.name).join(', ') || '-' })); return null; }
    const lay = s ? O.sheetNamed(doc, s) : cur;
    if (!lay) c.print(s ? t('layoutops.nosuch', { name: s }) : t('layoutops.none'));
    return lay;
  };
  const k = await c.keyword(t('cmd.layouts.ask'), { options: [opt('C', 'Copy'), opt('D', 'Delete'), opt('N', 'New'), opt('R', 'Rename'), opt('M', 'Move'), opt('S', 'Set'), { key: '?', label: '?' }], default: dflt });   // i18n-ignore (English option labels: opt() shows opt.<word>)
  const o = String(k?.option ?? k ?? '').toUpperCase() || dflt;
  if (o === '?') { c.print(doc.layouts.length ? t('layoutops.list', { list: doc.layouts.map((l) => l.name).join(', ') }) : t('layoutops.none')); return; }
  // what a script or a LISP routine gives comes as names, also when there is no such sheet: read them, so that no name is taken for a command
  const given = () => (c.engine.ahead && asName(c, nextAnswers(c)[0], self));
  O = await import('./layout-ops.js');
  if (o === 'N') {
    const name = given() ? String(await c.string(t('cmd.layouts.newsheet')) ?? '').trim() : '';
    if (name && O.nameProblem(doc, null, name)) { c.print(t('props.sheet.badname')); return; }
    return newSheet(c, name);
  }
  if (!doc.layouts.length && !given()) { c.print(t('layoutops.none')); return; }
  const pattern = o === 'D' && given() && /[*,]/.test(nextAnswers(c)[0]) && !O.sheetNamed(doc, nextAnswers(c)[0].trim()) ? String(await c.string(t('cmd.layouts.which'))).trim().toUpperCase() : null;
  if (pattern) {   // a routine: "*" or "A*,B*"
    const gone = doc.layouts.filter((l) => wcmatch(l.name.toUpperCase(), pattern));
    doc.change('DELETE SHEET', () => { for (const l of gone) O.deleteLayout(doc, l); });
    c.print(gone.length ? t('props.sheet.deleted', { name: gone.map((l) => l.name).join(', ') }) : t('layoutops.nosuch', { name: pattern }));
    c.host.applyCorner?.();
    return;
  }
  const lay = await named(t('cmd.layouts.which'));
  if (!lay) { if ('CRM'.includes(o) && given()) await c.string(t('cmd.layouts.rename')); return; }
  if (o === 'S') { doc.setSpace(lay); c.host.applyCorner?.(); c.print(t('layoutops.set', { name: lay.name })); return; }
  if (o === 'D') { const r = O.deleteLayout(doc, lay); c.print(r.ok ? t('props.sheet.deleted', { name: lay.name }) : t(r.error)); c.host.applyCorner?.(); return; }
  if (o === 'C') {
    const name = String(await c.string(t('cmd.layouts.newname', { name: O.uniqueName(doc, lay.name) }), { default: '' }) ?? '').trim();
    const r = O.copyLayout(doc, lay, name);
    if (!r.ok) { c.print(t(r.error)); return; }
    doc.setSpace(r.layout); c.host.applyCorner?.();
    c.print(t('layoutops.copied', { from: lay.name, name: r.layout.name }));
    return;
  }
  if (o === 'R') {
    const name = String(await c.string(t('cmd.layouts.rename'), { default: lay.name }) ?? '').trim();
    const r = O.renameLayout(doc, lay, name);
    c.print(r.ok ? t('layoutops.renamed', { name: r.layout.name }) : t(r.error));
    return;
  }
  if (o === 'M') {
    const n = doc.layouts.length;
    const raw = String(await c.string(t('cmd.layouts.pos', { name: lay.name, n }), { default: String(doc.layouts.indexOf(lay) + 1) }) ?? '').trim();
    const to = /^s/i.test(raw) ? 'start' : /^e/i.test(raw) ? 'end' : raw;
    const r = O.moveLayout(doc, lay, to);
    c.print(!r.ok ? t(r.error, { n }) : r.moved ? t('layoutops.moved', { name: lay.name, n: r.index + 1, total: n }) : t('layoutops.notmoved', { name: lay.name }));
  }
}

def('MVIEW', ['MV'], async (c) => {
  const lay = c.doc.layout;
  if (!lay) { c.print(t('cmd.mview.viewports_go_layout_open')); return; }
  const a = await c.point(t('cmd.mview.specify_corner_viewport'), { options: [{ key: 'P', label: t('vpclip.opt.polygonal'), en: 'Polygonal' }, { key: 'O', label: t('vpclip.opt.object'), en: 'Object' }] });   // ORS.16
  if (a?.option) return lookup(a.option === 'O' ? 'MVIEWOBJECT' : 'MVIEWPOLYGONAL')?.fn(c);   // ORS.16: a viewport with any outline (vpclip-cmd.js)
  c.preview((cur) => [rect(a, cur)]);
  const b = await c.point(t('cmd.mtext.corner'), { base: a });
  const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  if (w < 1e-9 || h < 1e-9) { c.print(t('cmd.mview.viewport_needs_width_height')); return; }
  const aim = aimViewport(c.doc, lay.paper.unit, w, h, modelExtents(c.doc));
  if (!c.doc.layers.has('Viewports') && layerForNew(c.doc, 'viewport', 'Viewports') === 'Viewports') c.doc.addLayer({ name: 'Viewports', color: 8, plot: false });
  const frz = [...c.doc.layers.values()].filter((l) => l.newVpFrozen).map((l) => l.name);   // layers frozen in new viewports (VP.2)
  c.doc.change('MVIEW', () => c.doc.add({ type: 'viewport', layer: layerForNew(c.doc, 'viewport', 'Viewports'), color: null, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w, h, cx: aim.cx, cy: aim.cy, s: aim.s, ...(frz.length ? { frz } : {}) }));
  c.print(t('cmd.mview.made', { scale: scaleLabel(c.doc, lay.paper.unit, aim.s) }));
}, { helpKey: 'cmd.mview.viewport_onto_model_layout' });

// ---- VPORTS: split the drawing area into panes, each with its own view (panes.js; 0.4 part 2 Q.1). On a sheet it is
// MVIEW (viewports on paper), as in AutoCAD. View › More holds the same choices.
const VPORT_LAYOUT = { SI: 'single', '2V': '2v', '2H': '2h', '3R': '3r', '3L': '3l', '4': '4' };
async function splitPanes(c) {
  if (!c.host.setPanes) { c.print(t('cmd.vports.browser')); return; }
  const hidden = (key) => ({ key, label: key, hidden: true });
  const k = await c.keyword(t('cmd.vports.ask'), { options: [opt('SI', t('opt.single')), opt('2', '2'), opt('3', '3'), opt('4', '4'), hidden('2V'), hidden('2H'), hidden('3R'), hidden('3L')], default: '3' });
  let key = String(typeof k === 'string' ? k : k?.option || '').toUpperCase();
  if (key === '2') {
    const r = await c.keyword(t('cmd.vports.two'), { options: [opt('H', t('opt.horizontal')), opt('V', t('opt.vertical'))], default: 'V' });
    key = '2' + String(typeof r === 'string' ? r : r?.option || 'V').toUpperCase().slice(0, 1);
  } else if (key === '3') {
    const r = await c.keyword(t('cmd.vports.three'), { options: [opt('L', t('opt.left')), opt('R', t('opt.right'))], default: 'R' });
    key = '3' + String(typeof r === 'string' ? r : r?.option || 'R').toUpperCase().slice(0, 1);
  }
  const layout = VPORT_LAYOUT[key];
  if (!layout) { c.print(t('cmd.vports.which')); return; }
  c.host.setPanes(layout);
  c.print(layout === 'single' ? t('cmd.vports.single') : t('cmd.vports.done', { n: { '2v': 2, '2h': 2, '3r': 3, '3l': 3, '4': 4 }[layout] }));
}
def('VPORTS', ['VIEWPORTS'], async (c) => (c.doc.layout ? lookup('MVIEW').fn(c) : splitPanes(c)), { noRepeat: true, keepSelection: true, helpKey: 'cmd.vports.help' });
// SPLIT: the same panes from a sheet too (View › More uses it, so its items never turn into MVIEW)
def('SPLIT', [], (c) => splitPanes(c), { noRepeat: true, keepSelection: true, helpKey: 'cmd.split.help' });

def('VPVIEW', [], async (c) => {
  const lay = c.doc.layout;
  if (!lay) { c.print(t('cmd.vpview.open_layout_viewport_first')); return; }
  let vp = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e?.type === 'viewport');
  while (!vp) {
    const pick = await c.entity(t('cmd.vpview.select_viewport'));
    const e = c.doc.get(pick.id);
    if (e.type === 'viewport') vp = e; else c.print(t('cmd.vpview.pick_viewport_border'));
  }
  if (vp.locked) { c.print(t('cmd.vpview.locked')); return; }   // display locked (Properties, P.7)
  // WL.11: a named view of the model (option View at the first corner) sets the viewport's view and its name
  const modelViews = c.doc.views.filter((v) => !v.layout);
  c.host.setSelection(new Set());
  c.doc.setSpace(null);
  let win, named = null;
  try {
    c.print(t('cmd.vpview.pick'));
    const a = await c.point(t('cmd.vpview.specify_first_corner_window'), modelViews.length ? { options: [opt('V', 'View')] } : {});
    if (a?.option === 'V') {
      const name = String(await c.string(t('cmd.vpview.view_name', { list: modelViews.map((v) => v.name).join(', ') })) || '').trim();
      named = modelViews.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!named) { c.print(t('cmd.nv.unknown', { name, list: modelViews.map((x) => x.name).join(', ') })); return; }
    } else {
      c.preview((cur) => [rect(a, cur)]);
      const b = await c.point(t('cmd.mtext.corner'), { base: a });
      win = { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) };
    }
  } finally { c.doc.setSpace(lay); }
  if (named) {
    const s = Math.min(vp.w / named.w, vp.h / named.h);
    c.doc.change('VPVIEW', () => c.doc.update(vp.id, { ...c.doc.get(vp.id), cx: named.cx, cy: named.cy, s, vname: named.name }));
    c.print(t('cmd.vpview.view_done', { name: named.name, scale: scaleLabel(c.doc, lay.paper.unit, s) }));
    return;
  }
  const aim = aimViewport(c.doc, lay.paper.unit, vp.w, vp.h, win);
  c.doc.change('VPVIEW', () => c.doc.update(vp.id, { ...c.doc.get(vp.id), cx: aim.cx, cy: aim.cy, s: aim.s }));
  c.print(t('cmd.vpview.done', { scale: scaleLabel(c.doc, lay.paper.unit, aim.s) }));
}, { helpKey: 'cmd.vpview.set_what_viewport_shows' });

// ---- UCS and PLAN (0.5 DR.8; ucs.js): a coordinate system of your own and a turned view. Neither is an edit (no undo
// step, no unsaved mark): objects keep their world coordinates. As with UCSFOLLOW 1, setting a UCS turns the active pane's
// view so its X axis is level; PLAN turns it back to the UCS or the world. Sheets work in paper coordinates. ----
const ucsLabel = (c, u) => {
  if (!u) return t('cmd.ucs.world');
  if (!u.frame) return t('cmd.ucs.is', { at: fmtLen(c, u.x) + ', ' + fmtLen(c, u.y), ang: fmt(deg(normAngle(u.ang))) });
  const axis = (v) => v.map((n) => fmt(n)).join(', ');
  return t('cmd.ucs.is_face', { at: u.frame.o.map((n) => fmtLen(c, n)).join(', '), x: axis(u.frame.x), z: axis(u.frame.z) });
};
export function afterUcs(c) {
  const u = c.doc.ucs;
  c.host.ucsChanged?.();
  c.host.turnView?.(u ? u.ang : 0);
  c.host.ws3d?.invalidate?.();   // the 3D tab's axis mark and grid (MW.280)
  c.print(ucsLabel(c, u));
  if (u?.frame) c.print(t(c.doc.faceDraw ? 'cmd.ucs.face.note3d' : 'cmd.ucs.face.note'));
}
/** The option letters a LISP routine may use at UCS, as other programs have them; a script all but N and O, which are short for NAmed and OBject there. */
const UCS_LINE = [['N', 'New'], ['O', 'Origin'], ['M', 'Move'], ['S', 'Save'], ['R', 'Restore'], ['D', 'Delete'], ['E', 'Entity']].map(([key, label]) => ({ key, label, hidden: true }));
def('UCS', [], async (c) => {
  if (!c.doc.inModel) {
    c.print(t('cmd.ucs.sheet'));
    if (c.engine.ahead && /^_?(W|WORLD|P|PREVIOUS)$/i.test(nextAnswers(c)[0])) await c.keyword(t('cmd.ucs.origin'), { options: [{ key: 'W', label: 'World' }, { key: 'P', label: 'Previous' }] });   // a routine goes on: a sheet is always in its own coordinates
    return;
  }
  const cur = c.doc.ucs;
  const ask = () => c.point(t('cmd.ucs.origin'), { options: [opt('NA', 'NAmed'), opt('OB', 'OBject'), opt('P', 'Previous'), opt('W', 'World'), opt('Z', 'Z'), opt('3', '3point'), opt('F', 'Face'), ...(inRoutine(c, 'UCS') ? UCS_LINE : c.engine.ahead ? UCS_LINE.filter((o) => !'NO'.includes(o.key)) : [])], default: 'World' });
  let r = await ask(), alone = false;   // alone: an origin, with no question for the X axis
  while (r?.option === 'N') { if (nextAnswers(c)[0] === '?') { r = { option: 'NA' }; break; } alone = true; r = await ask(); }   // _N ? is NAmed's list
  if (r?.option === 'O' && !isPoint(nextAnswers(c)[0]) && isObjects(nextAnswers(c)[0])) r = { option: 'OB' };   // (command "_.UCS" "_O" an object)
  if (r?.option === 'O' || r?.option === 'M') { alone = true; r = await c.point(t('cmd.ucs.p_origin')); }
  const key = r === 'World' ? 'W' : r?.option === 'E' ? 'OB' : r?.option;
  if (!key && alone && !(nextAnswers(c)[0] === '' || isPoint(nextAnswers(c)[0]))) { setUcs(c.doc, { x: r.x, y: r.y, ang: cur ? cur.ang : 0 }); return afterUcs(c); }
  if (!key) {   // a new origin, then (Enter keeps the angle) a point on the X axis
    const o = { x: r.x, y: r.y };
    c.preview((p) => [{ type: 'line', x1: o.x, y1: o.y, x2: p.x, y2: p.y }]);
    const px = await c.point(t('cmd.ucs.xaxis'), { base: o, none: true });
    setUcs(c.doc, px && dist(o, px) > 1e-12 ? threePoint(o, px) : { x: o.x, y: o.y, ang: cur ? cur.ang : 0 });
    return afterUcs(c);
  }
  if (key === 'W') { setUcs(c.doc, null); return afterUcs(c); }
  if (key === 'F') { if (await ucsFace(c, { opt })) afterUcs(c); return; }
  if (key === 'P') {
    if (!c.doc.ucsPrev?.length) { c.print(t('cmd.ucs.no_previous')); return; }
    setUcs(c.doc, c.doc.ucsPrev.pop(), { remember: false });
    return afterUcs(c);
  }
  if (key === 'Z') {
    const a = await c.angle(t('cmd.ucs.zangle'), { default: Math.PI / 2 });
    setUcs(c.doc, turnedUcs(cur, typeof a === 'number' ? a : Math.PI / 2));
    return afterUcs(c);
  }
  if (key === '3') {
    const o0 = ucsToWorld(cur, { x: 0, y: 0 });
    const o = (await c.point(t('cmd.ucs.p_origin'), { none: true })) || o0;
    c.preview((p) => [{ type: 'line', x1: o.x, y1: o.y, x2: p.x, y2: p.y }]);
    const px = await c.point(t('cmd.ucs.p_x'), { base: o, none: true });
    const u = px ? threePoint(o, px) : { x: o.x, y: o.y, ang: cur ? cur.ang : 0 };
    if (px && !u) { c.print(t('cmd.ucs.same_point')); return; }
    await c.point(t('cmd.ucs.p_y'), { base: o, none: true });   // in a flat drawing the Y side is the usual one: read, not used
    setUcs(c.doc, u);
    return afterUcs(c);
  }
  if (key === 'OB') {
    for (;;) {
      const pick = await c.entity(t('cmd.ucs.object'));
      const u = fromObject(c.doc.get(pick.id), pick.point, c.doc.blocks);
      if (!u) { c.print(t('cmd.ucs.object_no')); continue; }
      setUcs(c.doc, u);
      return afterUcs(c);
    }
  }
  if (key === 'NA' || UCS_LINE.some((o) => o.key === key)) {
    const k = key !== 'NA' ? { option: key } : await c.keyword(t('cmd.ucs.named'), { options: [opt('R', 'Restore'), opt('S', 'Save'), opt('D', 'Delete'), opt('?', '?')], default: 'Restore' });
    const kk = k === 'Restore' ? 'R' : k?.option;
    const list = (c.doc.ucsNamed ||= []);
    const find = (name) => findNamed(c.doc, name);
    if (kk === '?') { c.print(list.length ? list.map((x) => x.name + ': ' + ucsLabel(c, cleanUcs(x))).join('\n') : t('cmd.ucs.none_saved')); return; }
    const name = String(await c.string(t(kk === 'S' ? 'cmd.ucs.save_as' : kk === 'D' ? 'cmd.ucs.delete_which' : 'cmd.ucs.restore_which')) || '').trim();
    if (!name) return;
    if (kk === 'S') {
      if (find(name) >= 0 && c.engine.ahead && isYesNo(nextAnswers(c)[0]) && kw(await c.keyword(t('cmd.ucs.replace', { name }), { options: [{ key: 'Y', label: t('opt.yes') }, { key: 'N', label: t('opt.no') }], default: 'Y' }), 'Y') === 'N') return;
      const r = saveNamed(c.doc, name, cur);
      if (!r.ok) { c.print(t('cmd.ucs.bad_name')); return; }
      c.print(t('cmd.ucs.saved', { name }));
      return;
    }
    if (find(name) < 0) { c.print(t('cmd.ucs.no_such', { name })); return; }
    if (kk === 'D') { deleteNamed(c.doc, name); c.print(t('cmd.ucs.deleted', { name })); return; }
    restoreNamed(c.doc, name);
    return afterUcs(c);
  }
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.ucs.help' });
// View › More: turn the view a quarter (= UCS Z ∓90, then the view follows) or back to the world; their own names, so
// the aliases file can give them a key (ALIASEDIT: TL=TURNLEFT)
function quarterTurn(c, sign) {
  if (!c.doc.inModel) { c.print(t('cmd.ucs.sheet')); return; }
  const cur = c.doc.ucs;
  setUcs(c.doc, sign ? turnedUcs(cur, sign * Math.PI / 2) : null);
  afterUcs(c);
}
def('TURNLEFT', [], (c) => quarterTurn(c, -1), { noRepeat: true, keepSelection: true, helpKey: 'cmd.turnleft.help' });
def('TURNRIGHT', [], (c) => quarterTurn(c, 1), { noRepeat: true, keepSelection: true, helpKey: 'cmd.turnright.help' });
def('TURNWORLD', [], (c) => quarterTurn(c, 0), { noRepeat: true, keepSelection: true, helpKey: 'cmd.turnworld.help' });

def('PLAN', [], async (c) => {
  const k = await c.keyword(t('cmd.plan.ask'), { options: [opt('C', 'Current ucs'), opt('U', 'Ucs'), opt('W', 'World')], default: 'Current ucs' });   // i18n-ignore (English option labels: opt() shows opt.<word>)
  const kk = k === 'Current ucs' ? 'C' : k?.option;   // i18n-ignore (the default, as given)
  let ang = 0;
  if (kk === 'C') ang = activeUcs(c.doc)?.ang || 0;
  if (kk === 'U') {
    const name = String(await c.string(t('cmd.ucs.restore_which')) || '').trim();
    const rec = (c.doc.ucsNamed || []).find((x) => x.name.toUpperCase() === name.toUpperCase());
    if (!rec) { c.print(t('cmd.ucs.no_such', { name })); return; }
    ang = rec.ang;
  }
  if (!c.host.turnView) { c.print(t('cmd.plan.browser')); return; }
  c.host.turnView(ang);
  c.print(t(ang ? 'cmd.plan.turned' : 'cmd.plan.world', { ang: fmt(deg(normAngle(ang))) }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.plan.help' });

// ---- OPTIONKEYS (OPT.1): the person's own letters for command options (ARRAY.PO, P), beside the aliases file (optionkeys.js) ----
def('OPTIONKEYS', ['OPTKEYS'], async (c, engine) => {
  if (!c.host.optionKeysEdit) { c.print(t('optkeys.nodialog')); return; }
  await c.host.optionKeysEdit({ recent: engine.optionPrompts() });
}, { noRepeat: true, keepSelection: true, helpKey: 'optkeys.help' });

// ---- WORKSPACE (WSCURRENT), WSSAVE: the screen layouts by name (workspace-cmd.js) ----
installWorkspaceCommands(def, opt);

// ---- SHORTCUTS (0.5 WL.18): keys for any command, beside the aliases file ----
def('SHORTCUTS', ['KEYS'], async (c) => {
  if (!c.host.shortcuts) { c.print(t('keys.browser')); return; }
  await c.host.shortcuts.open();
}, { noRepeat: true, keepSelection: true, helpKey: 'keys.help' });

// ---- OSNAP / DDOSNAP / SHORTCUTMENU: the object snap menu by name (desktop report 2026-11-05) ----
def('OSNAP', ['OS', 'DDOSNAP', 'OSNAPSETTINGS', 'SHORTCUTMENU'], async (c) => {
  const line = COMMANDS.get('-OSNAP');
  if (line?.given?.(c.engine)) return line.fn(c);   // drafting-line-cmd.js
  if (!c.host.openSnapKinds) { c.print(t('cmd.osnap.browser')); return; }
  c.host.openSnapKinds();
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.osnap.help' });

// ---- COMPARESETTINGS (0.5 WL.12): dimension styles, text styles, layers, sheets and units side by side ----
def('COMPARESETTINGS', ['CMPSET'], async (c) => {
  if (!c.host.compareSettings) { c.print(t('cmd.cmp.browser')); return; }
  await c.host.compareSettings();
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.cmp.help' });

// ---- HISTORY (0.7 D7.31): the versions of this drawing, to open, restore and compare ----
def('HISTORY', ['HIST'], async (c) => {
  if (!c.host.history) { c.print(t('hist.cmd.unavailable')); return; }
  c.host.history();   // not awaited: the panel stays open beside the drawing while commands go on (Open, Restore need the command line free)
}, { noRepeat: true, keepSelection: true, helpKey: 'hist.cmd.help' });

// ---- VPLAYER (0.5 VP.2): freeze layers in some viewports only. The Layers panel's viewport column does the same for one
// viewport; the layer flag "frozen in new viewports" (Vpvisdflt) is what MVIEW starts a viewport with.
// MW.198: Color, Linetype, LWeight and TRansparency give some layers a look of their own in some viewports (vplayer-ovr.js). ----
const VP_OVR = { C: 'color', L: 'lt', LW: 'lw', TR: 'tr' };
const vpColorNames = () => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, t(['app.aci.red', 'app.aci.yellow', 'app.aci.green', 'app.aci.cyan', 'app.aci.blue', 'app.aci.magenta', 'app.ink_black_white', 'app.aci.gray', 'app.light_gray'][n - 1])]));
/** One value asked for until it is one that can be used; undefined = Enter, back to the option list. */
async function vpOverrideValue(c, key) {
  for (;;) {
    const s = String(await c.string(t('cmd.vplayer.value_' + key)) ?? '').trim();
    if (!s) return undefined;
    if (s === '?' && key === 'lt') { c.print(linetypeNames(c.doc).join(', ')); continue; }
    const v = parseOverride(c.doc, key, s, vpColorNames());
    if (v) return v.value;
    c.print(t('cmd.vplayer.bad_' + key, { text: s.slice(0, 60) }));
  }
}
const vpOverrideLine = (r) => t('cmd.vplayer.ovr_line', { name: r.layer, list: [
  r.color !== undefined ? t('cmd.vplayer.ovr_color', { v: String(r.color) }) : null,
  r.lt ? t('cmd.vplayer.ovr_lt', { v: ltLabel(r.lt) }) : null,
  Number.isFinite(r.lw) ? t('cmd.vplayer.ovr_lw', { v: lwLabel(r.lw) }) : null,
  Number.isFinite(r.tr) ? t('cmd.vplayer.ovr_tr', { v: r.tr }) : null].filter(Boolean).join(', ') });
const wildRe = (pat) => new RegExp('^' + String(pat).trim().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
function layerNames(c, text) {
  const pats = String(text || '').split(',').map((x) => x.trim()).filter(Boolean);
  const names = [...c.doc.layers.keys()];
  return [...new Set(pats.flatMap((p) => names.filter((n) => wildRe(p).test(n))))];
}
def('VPLAYER', [], async (c) => {
  const ev = c.host.viewportEntered?.();
  const map = ev ? (c.doc.layouts.find((l) => [...l.entities.values()].includes(ev)) || {}).entities : c.doc.layout ? c.doc.entities : null;
  if (!map) { c.print(t('cmd.vplayer.sheet_first')); return; }
  const allVps = () => [...map.values()].filter((e) => e.type === 'viewport');
  const current = () => ev || [...c.host.selection].map((id) => map.get(id)).find((e) => e?.type === 'viewport') || null;
  for (;;) {
    const k = await c.keyword(t('cmd.vplayer.ask'), { options: [opt('?', '?'), opt('F', 'Freeze'), opt('T', 'Thaw'), opt('R', 'Reset'), opt('V', 'Vpvisdflt'), opt('C', 'Color'), opt('L', 'Linetype'), opt('LW', 'LWeight'), opt('TR', 'TRansparency')], none: true });
    const key = k?.option;
    if (!key) return;
    if (key === '?') {
      const vp0 = current() || allVps()[0];
      const vp = vp0 && (map.get(vp0.id) || vp0);
      if (!vp) { c.print(t('cmd.vplayer.none')); continue; }
      c.print((vp.frz || []).length ? t('cmd.vplayer.list', { list: vp.frz.join(', ') }) : t('cmd.vplayer.list_none'));
      const rows = overridesOf(vp);
      c.print(t(rows.length ? 'cmd.vplayer.ovr_list' : 'cmd.vplayer.ovr_none'));
      for (const r of rows) c.print('  ' + vpOverrideLine(r));
      continue;
    }
    const ovrKey = VP_OVR[key];
    const value = ovrKey ? await vpOverrideValue(c, ovrKey) : undefined;
    if (ovrKey && value === undefined) continue;
    const raw = await c.string(t(ovrKey ? 'cmd.vplayer.names_ovr' : key === 'F' ? 'cmd.vplayer.names_freeze' : key === 'T' ? 'cmd.vplayer.names_thaw' : key === 'R' ? 'cmd.vplayer.names_reset' : 'cmd.vplayer.names_dflt'));
    const names = layerNames(c, raw);
    if (!names.length) { c.print(t('cmd.vplayer.no_layer', { text: String(raw || '').slice(0, 60) })); continue; }
    if (key === 'V') {
      const f = await c.keyword(t('cmd.vplayer.dflt'), { options: [opt('F', 'Frozen'), opt('T', 'Thawed')], default: 'Thawed' });
      const frozen = f?.option === 'F';
      c.doc.change('VPLAYER', () => {
        const st = c.doc.layerState();
        for (const l of st.list) if (names.includes(l.name)) { if (frozen) l.newVpFrozen = true; else delete l.newVpFrozen; }
        c.doc.setLayerState(st);
      });
      c.doc.emitLayers();
      c.print(t(frozen ? 'cmd.vplayer.dflt_frozen' : 'cmd.vplayer.dflt_thawed', { n: names.length }));
      continue;
    }
    const w = await c.keyword(t('cmd.vplayer.where'), { options: [opt('A', 'All'), opt('S', 'Select'), opt('C', 'Current')], default: 'Current' });
    const wk = w === 'Current' ? 'C' : w?.option;
    let vps = [];
    if (wk === 'A') vps = allVps();
    else if (wk === 'S') {
      for (;;) {
        const pick = await c.entity(t('cmd.vplayer.pick'), { none: true });
        if (!pick) break;
        const e = map.get(pick.id);
        if (e?.type === 'viewport') { if (!vps.includes(e)) vps.push(e); } else c.print(t('cmd.vpview.pick_viewport_border'));
      }
    } else { const v = current(); if (v) vps = [v]; }
    if (!vps.length) { c.print(t('cmd.vplayer.none')); continue; }
    let cleared = 0;
    c.doc.change('VPLAYER', () => {
      for (const vp0 of vps) {
        const vp = map.get(vp0.id);
        if (!vp) continue;
        if (ovrKey) { c.doc.update(vp.id, names.reduce((v, name) => setOverride(v, name, ovrKey, value), vp), map); continue; }
        let frz = (vp.frz || []).filter((n) => !names.some((x) => x.toUpperCase() === n.toUpperCase()));
        if (key === 'F') frz = [...frz, ...names];
        if (key === 'R') frz = [...frz, ...names.filter((n) => c.doc.layers.get(n)?.newVpFrozen)];
        let next = { ...vp, frz };
        if (!frz.length) delete next.frz;
        if (key === 'R') { cleared += countOverrides(next, names); next = clearOverrides(next, names); }
        c.doc.update(vp.id, next, map);
      }
    });
    if (ovrKey) c.print(t(value === null ? 'cmd.vplayer.done.ovr_off' : 'cmd.vplayer.done.ovr', { n: names.length, v: vps.length }));
    else c.print(t('cmd.vplayer.done.' + { F: 'freeze', T: 'thaw', R: 'reset' }[key], { n: names.length, v: vps.length }));
    if (cleared) c.print(t('cmd.vplayer.ovr_cleared', { n: cleared }));
  }
}, { helpKey: 'cmd.vplayer.help' });

// ---- MSPACE / PSPACE (0.5 VP.4): work on the model through a viewport of the open sheet, and back. The browser keeps
// the state (view.js enterViewport); double-clicking inside a viewport / outside it does the same. ----
def('MSPACE', ['MS'], async (c) => {
  if (!c.host.enterViewport) { c.print(t('cmd.mspace.browser')); return; }
  if (c.host.viewportEntered?.()) { c.print(t('cmd.mspace.already')); return; }
  const lay = c.doc.layout;
  if (!lay) { c.print(t('cmd.mspace.sheet_first')); return; }
  const vps = c.doc.all().filter((e) => e.type === 'viewport' && e.on !== false);
  if (!vps.length) { c.print(t('cmd.mspace.none')); return; }
  let vp = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e?.type === 'viewport' && e.on !== false) || (vps.length === 1 ? vps[0] : null);
  while (!vp) {
    const p = await c.point(t('cmd.mspace.pick'));
    vp = c.host.viewportAt?.(p) || null;
    if (vp && vp.on === false) vp = null;
    if (!vp) c.print(t('cmd.mspace.not_inside'));
  }
  c.host.setSelection(new Set());
  c.host.enterViewport(vp);
}, { noRepeat: true, helpKey: 'cmd.mspace.help' });
def('PSPACE', ['PS'], async (c) => {
  if (!c.host.viewportEntered?.()) { c.print(t('cmd.pspace.not_inside')); return; }
  c.host.leaveViewport();
  c.print(t('cmd.pspace.done'));
}, { noRepeat: true, helpKey: 'cmd.pspace.help' });
// VPMODEL (MW.1762): the Model tab, at the place, size and turn a viewport of the sheet shows.
def('VPMODEL', [], async (c) => {
  if (!c.host.openModelAt) { c.print(t('cmd.mspace.browser')); return; }
  let vp = c.host.viewportEntered?.() || null;
  if (!vp) {
    if (!c.doc.layout) { c.print(t('cmd.vpmodel.sheet_first')); return; }
    const vps = c.doc.all().filter((e) => e.type === 'viewport');
    if (!vps.length) { c.print(t('cmd.mspace.none')); return; }
    const picked = [...c.host.selection].map((id) => c.doc.get(id)).filter((e) => e?.type === 'viewport');
    vp = picked.length === 1 ? picked[0] : vps.length === 1 ? vps[0] : null;
    while (!vp) {
      vp = c.host.viewportAt?.(await c.point(t('cmd.vpmodel.pick'))) || null;
      if (!vp) c.print(t('cmd.mspace.not_inside'));
    }
  }
  c.host.openModelAt(vp);
}, { noRepeat: true, helpKey: 'cmd.vpmodel.help' });
// MODEL: open the model, as its tab does (a viewport entered on a sheet is left first; not an edit: not undone)
def('MODEL', [], async (c) => {
  if (c.host.viewportEntered?.()) c.host.leaveViewport();
  c.doc.setSpace(null);
  c.host.applyCorner?.();
  c.print(t('cmd.model.open'));
}, { noRepeat: true, helpKey: 'cmd.model.help' });

// ---- VIEWLABEL (0.5 WL.11): a view title or callout on a sheet that shows its viewport's view name as a live field: the text
// carries `field: { k: 'vpview', vp }` and an edit hook rewrites it in the same undo step whenever that viewport's name changes.
const viewLabelText = (vp) => (vp?.vname ? vp.vname : t('field.vpview.none'));
Doc.editHooks.add((doc, ops) => {
  for (const op of ops) {
    if (!op.map || !(op.before?.type === 'viewport' || op.after?.type === 'viewport')) continue;
    if (op.after && op.before && (op.after.vname || '') === (op.before.vname || '')) continue;
    for (const e of [...op.map.values()]) {
      if (e.type !== 'text' || e.field?.k !== 'vpview' || e.field.vp !== op.id) continue;
      const s2 = op.after ? viewLabelText(op.after) : e.s;
      if (s2 !== e.s) doc.update(e.id, { ...e, s: s2 }, op.map);
    }
  }
});
def('VIEWLABEL', ['VL'], async (c) => {
  if (!c.doc.layout) { c.print(t('cmd.viewlabel.sheet')); return; }
  let vp = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e?.type === 'viewport');
  while (!vp) {
    const pick = await c.entity(t('cmd.vpview.select_viewport'));
    const e = c.doc.get(pick.id);
    if (e.type === 'viewport') vp = e; else c.print(t('cmd.vpview.pick_viewport_border'));
  }
  c.host.setSelection(new Set());
  const h = c.doc.current.textHeight || 2.5;
  const s = viewLabelText(vp);
  c.preview((cur) => [{ type: 'text', x: cur.x, y: cur.y, h, rot: 0, s, ha: 'left', va: 'baseline', wf: 1 }]);
  const at = await c.point(t('cmd.viewlabel.where'), { none: true });
  const p = at || { x: vp.x - vp.w / 2, y: vp.y - vp.h / 2 - h * 1.6 };
  c.add(ent(c, { type: 'text', x: p.x, y: p.y, h, rot: 0, s, ha: 'left', va: 'baseline', wf: 1, field: { k: 'vpview', vp: vp.id } }));
  if (!vp.vname) c.print(t('cmd.viewlabel.unnamed'));
}, { helpKey: 'cmd.viewlabel.help' });

def('PLOT', ['PRINT', 'PUBLISH', 'EXPORTPDF'], async (c) => {
  if (!c.host.plot) { c.print(t('cmd.plot.plotting_needs_browser')); return; }
  await c.host.plot(c);
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.plot.plot_pdf_layout_model' });

// MW.49: the plotted drawing as one web page: the Plot dialog opens on the sheet or the model, and its Web page button saves the file
def('HTMLOUT', ['WEBPAGE'], async (c) => {
  if (!c.host.plot) { c.print(t('cmd.plot.plotting_needs_browser')); return; }
  c.print(t('cmd.htmlout.hint'));
  await c.host.plot(c);
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.htmlout.help' });

// ---- inquiry ----

def('DIST', ['DI'], async (c) => {
  const a = await c.point(t('cmd.mea.p1'));
  c.preview((cur) => [{ type: 'line', x1: a.x, y1: a.y, x2: cur.x, y2: cur.y }]);
  const b = await c.point(t('cmd.mea.p2'), { base: a });
  c.print(tAngle('cmd.mea.dist', { d: readOut(c, dist(a, b)), dx: readOut(c, b.x - a.x), dy: readOut(c, b.y - a.y) }, c.doc.meta, deg(normAngle(angleOf(a, b)))));
}, { helpKey: 'cmd.dist.distance_angle_between_two' });

// ---- AREA and MEASUREGEOM ----

/** A length / an area in the drawing's format (UNITS; units.js). */
const fmtLen = (c, n) => formatLength(n, unitsOf(c.doc.meta));
const fmtArea = (c, n) => formatArea(n, unitsOf(c.doc.meta));
/** What an inquiry (DIST, AREA, MEASUREGEOM) says: in a US survey feet drawing the number carries its unit, so it is not taken for
 *  international feet. Model space and a numeric format only (feet-and-inches formats read one drawing unit as one inch). */
const usSurvey = (c) => c.doc.meta.units === 'ussurveyfeet' && !c.doc.layout && !isImperialFormat(unitsOf(c.doc.meta).lunits);
const readOut = (c, n) => (usSurvey(c) ? t('units.usft.length', { v: fmtLen(c, n) }) : fmtLen(c, n));
const readArea = (c, n) => (usSurvey(c) ? t('units.usft.area', { v: fmtArea(c, n) }) : fmtArea(c, n));

/** Area and perimeter of points picked one by one (Enter closes the outline). → { area, perimeter } | null */
async function areaByPoints(c, first) {
  const pts = [first];
  for (;;) {
    c.preview((cur) => [{ type: 'poly', closed: true, pts: [...pts, cur].map((p) => ({ x: p.x, y: p.y, b: 0 })) }]);
    const p = await c.point(t('cmd.area.next'), { base: pts[pts.length - 1], none: true, options: pts.length > 1 ? [opt('U', t('opt.undo'))] : [] });
    if (!p) break;
    if (p.option === 'U') { pts.pop(); continue; }
    if (dist(p, pts[pts.length - 1]) > 1e-12) pts.push({ x: p.x, y: p.y });
  }
  c.preview(null);
  if (pts.length < 3) { c.print(t('cmd.area.few')); return null; }
  const m = polygonMeasure(pts);
  c.print(t('cmd.area.result', { area: readArea(c, Math.abs(m.area)), perimeter: readOut(c, m.perimeter) }));
  c.engine.areaResult = { area: Math.abs(m.area), perimeter: m.perimeter };
  return { area: Math.abs(m.area), perimeter: m.perimeter };
}

/** One object's area, printed. → number | null */
function areaOfObject(c, e) {
  const m = entityArea(e);
  if (!m) { c.print(t('cmd.area.noarea')); return null; }
  const key = m.kind === 'circle' ? 'cmd.area.result.circle' : m.kind === 'open' ? 'cmd.area.result.open' : 'cmd.area.result';
  c.print(t(key, { area: readArea(c, m.area), perimeter: readOut(c, m.perimeter) }));
  c.engine.areaResult = { area: m.area, perimeter: m.perimeter };   // AREA, PERIMETER (s-3259)
  return m.area;
}

def('AREA', ['AA'], async (c) => {
  let mode = null, total = 0;   // null, 'add' or 'sub' (a running total)
  const tally = (a) => { if (a === null || !mode) return; total += mode === 'add' ? a : -a; c.engine.areaResult = { ...c.engine.areaResult, area: total }; c.print(t('cmd.area.total', { area: readArea(c, total) })); };
  for (;;) {
    const options = [opt('O', t('opt.object')), ...(mode !== 'add' ? [opt('A', t('opt.addarea'))] : []), ...(mode !== 'sub' ? [opt('S', t('opt.subarea'))] : [])];
    const prompt = (mode ? '(' + t(mode === 'add' ? 'cmd.area.mode.add' : 'cmd.area.mode.sub') + ') ' : '') + t('cmd.area.first');
    const p = await c.point(prompt, { options, none: true, ...(mode ? {} : { default: 'O' }) });
    if (!p) return;
    if (p.option === 'A' || p.option === 'S') { mode = p.option === 'A' ? 'add' : 'sub'; continue; }
    if (p === 'O' || p.option === 'O') {
      for (;;) {
        const pick = await c.entity((mode ? '(' + t(mode === 'add' ? 'cmd.area.mode.add' : 'cmd.area.mode.sub') + ') ' : '') + t('cmd.area.object'), { none: true });
        if (!pick) break;
        c.host.setSelection(new Set([pick.id]));
        tally(areaOfObject(c, c.doc.get(pick.id)));
        if (!mode) return;
      }
      c.host.setSelection(new Set());
      if (!mode) return;
      continue;
    }
    const m = await areaByPoints(c, p);
    tally(m && m.area);
    if (!mode) return;
  }
}, { noRepeat: false, keepSelection: false, helpKey: 'cmd.area.help' });

def('MEASUREGEOM', ['MEA'], async (c) => {
  for (let first = true; ; first = false) {
    const k = await c.keyword(t('cmd.mea.option'), { options: [opt('D', t('opt.distance')), opt('R', t('opt.radius')), opt('A', t('opt.angle')), opt('AR', t('opt.area')), opt('Q', t('opt.quick')), ...(first ? [] : [opt('X', t('opt.exit'))])], default: first ? 'D' : 'X' });   // ORS.30: Quick
    const o = k?.option || k;
    if (o === 'X' || !o) return;
    if (o === 'Q') { await lookup('_MEAQUICK')?.fn(c); continue; }   // ORS.30: live distances and angles round the pointer (edit-depth-cmd.js)
    if (o === 'D') {
      const a = await c.point(t('cmd.mea.p1'));
      c.preview((cur) => [{ type: 'line', x1: a.x, y1: a.y, x2: cur.x, y2: cur.y }]);
      const b = await c.point(t('cmd.mea.p2'), { base: a });
      c.preview(null);
      c.print(t('cmd.mea.dist', { d: readOut(c, dist(a, b)), ang: fmt(deg(normAngle(angleOf(a, b)))), dx: readOut(c, b.x - a.x), dy: readOut(c, b.y - a.y) }));
    } else if (o === 'R') {
      for (;;) {
        const pick = await c.entity(t('cmd.mea.arc'));
        const e = c.doc.get(pick.id);
        if (e.type !== 'arc' && e.type !== 'circle') { c.print(t('cmd.mea.arc.only')); continue; }
        c.print(t('cmd.mea.radius', { r: readOut(c, e.r), d: readOut(c, 2 * e.r) }));
        break;
      }
    } else if (o === 'A') {
      const pick = await c.entity(t('cmd.mea.angle.pick'), { none: true });
      let ang = null;
      if (!pick) {
        const v = await c.point(t('cmd.mea.vertex'));
        const a = await c.point(t('cmd.mea.end1'), { base: v });
        const b = await c.point(t('cmd.mea.end2'), { base: v });
        ang = Math.abs(normAngle(angleOf(v, b) - angleOf(v, a))); if (ang > Math.PI) ang = TAU - ang;
      } else {
        const e = c.doc.get(pick.id);
        if (e.type === 'arc') ang = normAngle(e.a1 - e.a0) || TAU;
        else if (e.type === 'line') {
          const q = await c.entity(t('cmd.mea.line2'));
          const f = c.doc.get(q.id);
          if (f.type !== 'line') { c.print(t('cmd.mea.line2.only')); continue; }
          // between the two lines, each toward its end farther from where they meet
          const x = intersect({ k: 'L', ...e }, { k: 'L', ...f }, true, true)[0];
          if (!x) { c.print(t('cmd.chamfer.err.parallel')); continue; }
          const far = (l) => (dist(x, { x: l.x1, y: l.y1 }) > dist(x, { x: l.x2, y: l.y2 }) ? { x: l.x1, y: l.y1 } : { x: l.x2, y: l.y2 });
          ang = Math.abs(normAngle(angleOf(x, far(f)) - angleOf(x, far(e)))); if (ang > Math.PI) ang = TAU - ang;
        } else { c.print(t('cmd.mea.angle.only')); continue; }
      }
      c.print(t('cmd.mea.angle', { a: fmt(deg(ang)) }));
    } else if (o === 'AR') {
      const p = await c.point(t('cmd.area.first'), { options: [opt('O', t('opt.object'))], default: 'O' });
      if (p === 'O' || p?.option === 'O') { const pick = await c.entity(t('cmd.area.object')); areaOfObject(c, c.doc.get(pick.id)); }
      else await areaByPoints(c, p);
    }
  }
}, { helpKey: 'cmd.mea.help' });

def('ID', [], async (c) => {
  const p = await c.point(t('cmd.id.specify_point'));
  const q = toUcs(activeUcs(c.doc), p);   // in the UCS (DR.8)
  c.print(t('cmd.id.result', { x: fmtLen(c, q.x), y: fmtLen(c, q.y) }));
}, { helpKey: 'cmd.id.coordinates_point' });

// 0.6 DF.3: a calculation on the command line, as units.js reads typed lengths: 12'6"+3/4", (24'-0")/3, 2*450mm
def('CAL', [], async (c) => {
  const s = (await c.string(t('cmd.cal.expression'), { raw: true })).trim();
  if (!s) return;
  const r = readLength(s, c.doc.meta.lunits, c.doc.meta.units);
  if (!r.ok) { c.print(calcMessage(r)); return; }
  c.print(t('cmd.cal.result', { value: fmtLen(c, r.value), raw: String(Number(r.value.toPrecision(12))) }));
}, { helpKey: 'cmd.cal.help' });

def('LIST', ['LI', 'LS'], async (c) => {
  const { ids, solids, left } = await pickWithSolids(c);
  for (const id of ids) {
    const e = c.doc.get(id);
    c.print(t('cmd.list.line', { type: typeName(e), layer: e.layer, what: describe(e, unitsOf(c.doc.meta)) }));
    const code = handleOf(c.doc, e);   // MW.1216: what to type at "Select objects" to pick it again
    c.print('  ' + (code ? t('cmd.list.handle', { code }) : t('cmd.list.handle.none')));
    // arc segments of a polyline: the bulge at each vertex (tan of a quarter of the arc's angle)
    if (e.type === 'poly' && e.pts.some((p) => p.b)) c.print('  ' + t('cmd.list.bulges', { list: e.pts.slice(0, 200).map((p) => fmt(+(p.b || 0).toFixed(4))).join('; ') + (e.pts.length > 200 ? '; …' : '') }));
    if (e.type === 'insert') for (const a of attrRows(e, c.doc.blocks.get(e.block))) c.print('  ' + a.tag + ' = ' + (a.value === '' ? t('cmd.list.attr.empty') : a.value) + (a.invisible ? '  ' + t('cmd.list.attr.invisible') : a.hidden ? '  ' + t('cmd.list.attr.state_hidden') : '') + (a.constant ? '  ' + t('cmd.list.attr.constant') : ''));
  }
  for (const l of solidList(c.doc, solids, (v) => formatLength(v, unitsOf(c.doc.meta)))) c.print(l);
  if (left) c.print(t('massprop.solid.left', { n: left }));
}, { helpKey: 'cmd.list.describe_objects_history' });

export function describe(e, units = null) {
  const L = units ? (n) => formatLength(n, units) : fmt;   // lengths in the drawing's format; angles, ratios and scales stay plain
  const P = (p) => L(p.x) + ', ' + L(p.y);
  switch (e.type) {
    case 'line': return t('cmd.desc.line', { from: P({ x: e.x1, y: e.y1 }), to: P({ x: e.x2, y: e.y2 }), length: L(Math.hypot(e.x2 - e.x1, e.y2 - e.y1)) });
    case 'circle': return t('cmd.desc.circle', { center: P({ x: e.cx, y: e.cy }), r: L(e.r) });
    case 'arc': return t('cmd.desc.arc', { center: P({ x: e.cx, y: e.cy }), r: L(e.r), a0: fmt(deg(e.a0)), a1: fmt(deg(e.a1)) });
    case 'poly': return t(e.closed ? 'cmd.desc.poly.closed' : 'cmd.desc.poly', { n: e.pts.length });
    case 'text': return t('cmd.desc.text', { s: e.s, at: P(e), h: L(e.h) });
    case 'insert': { const na = e.attrs ? Object.keys(e.attrs).length : 0; return na ? t('cmd.desc.insert.attrs', { block: e.block, at: P(e), n: na }) : t('cmd.desc.insert', { block: e.block, at: P(e) }); }
    case 'point': return P(e);
    case 'ellipse': return t('cmd.desc.ellipse', { center: P({ x: e.cx, y: e.cy }), ratio: fmt(e.ratio) });
    case 'hatch': return t('cmd.desc.hatch', { n: e.loops.length });
    case 'dim': { const kind = (DIM_KINDS[e.kind] || t('cmd.desc.dim.imported')).toLowerCase(); return !e.kind ? t('cmd.desc.dim.block', { kind, block: e.block }) : e.text ? t('cmd.desc.dim.text', { kind, value: formatMeasure(e), text: e.text }) : t('cmd.desc.dim', { kind, value: formatMeasure(e) }); }
    case 'viewport': return t('cmd.desc.viewport', { w: L(e.w), h: L(e.h), at: P(e), view: P({ x: e.cx, y: e.cy }), s: fmt(e.s) });
    case 'xline': case 'ray': return t('cmd.desc.' + e.type, { at: P(e), angle: fmt(deg(normAngle(Math.atan2(e.dy, e.dx)))) });
    case 'mleader': return t('cmd.mld.describe', { s: oneLine(e.s || ''), at: P(e.pts[0]), n: e.pts.length });
    case 'tolerance': return t('cmd.tol.describe', { s: e.s, at: P(e) });
    default: return '';
  }
}

// ---- view and file ----

// a ZOOM scale factor as AutoCAD reads it: 2, 2x, 0.5x, a fraction (1/2x), and nXP: the scale of a viewport (1/100xp, or 1000/100xp
// for a drawing in metres on a sheet in millimetres): n paper units for one drawing unit → { f, xp } | null
const zoomFactor = (s) => {
  const m = String(s).trim().match(/^(\d+\.?\d*|\.\d+)(?:\s*\/\s*(\d+\.?\d*|\.\d+))?\s*(xp|x)?$/i);
  const f = m ? (m[2] ? +m[1] / +m[2] : +m[1]) : NaN;
  return f > 0 && Number.isFinite(f) ? { f, xp: (m[3] || '').toLowerCase() === 'xp' } : null;
};
/** ZOOM nXP: the viewport entered, or the one selected on the sheet, shows the model at n paper units per drawing unit (its centre kept). */
function zoomViewportScale(c, f) {
  const ev = c.host.enteredViewportInfo?.();
  let lay = ev?.lay || null, vp = ev?.vp || null;
  if (!vp && c.doc.layout) { lay = c.doc.layout; vp = [...c.host.selection].map((id) => c.doc.get(id)).find((e) => e?.type === 'viewport') || null; }
  if (!vp || !lay) { c.print(t('cmd.zoom.xp.where')); return; }
  if (vp.locked) { c.print(t('cmd.vpview.locked')); return; }
  c.doc.change(t('vp.view.undo'), () => c.doc.update(vp.id, { ...vp, s: f }, lay.entities));
  c.print(t('cmd.zoom.xp.done', { scale: scaleLabel(c.doc, lay.paper.unit, f) }));
}

def('ZOOM', ['Z'], async (c) => {
  const k = await c.point(t('cmd.zoom.prompt'), { options: [opt('E', t('opt.extents')), opt('A', t('opt.all')), opt('W', t('opt.window')), opt('P', t('opt.previous')), opt('S', t('opt.zscale')), opt('C', t('opt.center'))], none: true, accept: zoomFactor });
  if (k && k.option === 'A' && c.host.zoomAll) { c.host.zoomAll(); return; }
  if (!k || k.option === 'E' || k.option === 'A') { c.host.zoomExtents(); return; }
  if (k.option === 'P') { if (!c.host.zoomPrevious?.()) c.print(t('cmd.zoom.noprev')); return; }
  if (k.option === '_typed' || k.option === 'S') {
    let f = k.value;
    if (k.option === 'S') { const v = await c.string(t('cmd.zoom.factor')); f = zoomFactor(v); if (!f) { c.print(t('cmd.zoom.factor.bad')); return; } }
    if (f.xp) { zoomViewportScale(c, f.f); return; }
    c.host.zoomBy?.(f.f);
    return;
  }
  if (k.option === 'C') {
    const p = await c.point(t('cmd.zoom.center'));
    const cur = c.host.viewRect?.();
    const v = await c.string(t('cmd.zoom.height'), { default: cur ? fmt(cur.h) : undefined });
    const fx = /x$/i.test(v.trim()) ? zoomFactor(v)?.f : null, h = fx ? (cur ? cur.h / fx : null) : parseLength(v, c.doc.meta.lunits);
    if (!(h > 0)) { c.print(t('cmd.zoom.factor.bad')); return; }
    const aspect = cur ? cur.w / cur.h : 1;
    c.host.zoomWindow({ x: p.x - h * aspect / 2, y: p.y - h / 2 }, { x: p.x + h * aspect / 2, y: p.y + h / 2 }, { exact: true });
    return;
  }
  const a = k.option === 'W' ? await c.point(t('cmd.mtext.first')) : k;
  c.preview((cur) => [rect(a, cur)]);
  const b = await c.point(t('cmd.mtext.corner'), { base: a });
  c.host.zoomWindow(a, b);
}, { helpKey: 'cmd.zoom.extents_window', noRepeat: true, keepSelection: true });

// REGEN / REGENALL (0.7 CAD-REGEN): the pictures are rebuilt from the drawing (the drawing itself is not changed, no undo step)
def('REGEN', ['RE'], async (c) => { c.host.regen?.(false); c.print(t('cmd.regen.done')); }, { helpKey: 'cmd.regen.help', noRepeat: true, keepSelection: true });
// GLCARD: the graphics card draws the lines and fills, or the canvas does (for comparing the two where one is slow)
def('GLCARD', [], async (c) => {
  const v = globalThis.cadcraft?.view;
  if (!v) return;
  const off = !(v.gl === false || graphicsChoice() === 'plain');   // the same kept choice as Settings and About: off = plain, on = automatic
  v.gl = undefined; v.glSlowKey = null; v.slowKey = null; setGraphicsChoice(off ? 'plain' : 'auto'); v.invalidate(true);
  c.print(t('cmd.glcard.status', { state: off ? t('cmd.glcard.off') : v.glOn() ? t('cmd.glcard.on') : t('cmd.glcard.asked', { why: v.glWhyNot() || t('cmd.glcard.none') }) }));
  if (off) c.print(t('cmd.glcard.kept'));
}, { helpKey: 'cmd.glcard.help', noRepeat: true, keepSelection: true });
// CARDTEXT (MW.960): 1 = the graphics card draws the texts too, 0 = the canvas does; the same choice as Settings
def('CARDTEXT', [], async (c) => {
  const v = globalThis.cadcraft?.view;
  if (!v) return;
  const now = v.cardText === false ? 0 : 1;
  const r = await c.number(t('cmd.cardtext.prompt'), { default: now });
  const n = typeof r === 'number' ? r : now;
  if (n !== 0 && n !== 1) { c.print(t('cmd.cardtext.bad')); return; }
  if (globalThis.cadcraft.setTextCard) globalThis.cadcraft.setTextCard(n === 1); else { v.cardText = n === 1; v.invalidate(true); }
  c.print(t(n === 1 ? (v.glOn() ? 'cmd.cardtext.on' : 'cmd.cardtext.on_no_card') : 'cmd.cardtext.off'));
}, { helpKey: 'cmd.cardtext.help', noRepeat: true, keepSelection: true });
// RENDERSTATS: how the screen is being drawn here — the graphics card or the canvas (and why), and the redraws and long tasks since the last report
def('RENDERSTATS', [], async (c) => {
  const v = globalThis.cadcraft?.view;
  if (!v) { c.print(t('cmd.renderstats.no-view')); return; }
  const info = v.glInfo?.(), why = v.glWhyNot?.() || '';
  const onOff = (x) => t(x ? 'cmd.renderstats.on' : 'cmd.renderstats.off');
  c.print(t('cmd.renderstats.card', {
    state: v.glOn?.() ? t('cmd.renderstats.on') : t(why ? 'cmd.renderstats.off-why' : 'cmd.renderstats.off', { why }),
    info: info ? ' ' + t('cmd.renderstats.card-info', { renderer: info.renderer, multi: info.multiDraw, pages: info.pages, mb: (info.bytes / 1048576).toFixed(1) }) : '',
  }));
  const tx = info?.text;   // MW.960: how the last full redraw's texts were drawn
  if (v.cardText === false) c.print(t('cmd.renderstats.text-off'));
  else if (tx && v.glOn?.()) c.print(t('cmd.renderstats.text', { card: tx.card, canvas: tx.canvas, glyphs: tx.glyphs }));
  else c.print(t('cmd.renderstats.text-canvas'));
  c.print(t('cmd.renderstats.screen', {
    w: v.w, h: v.h, dpr: v.dpr, cw: v.base.width, ch: v.base.height, zoom: (+v.zoom).toPrecision(4), script: Math.round(v.lastBaseMs || 0), frame: Math.round(v.drawMs || 0), live: onOff(v.glMove !== false),
    slow: (v.slowKey ? ' ' + t('cmd.renderstats.texts-slow') : '') + (v.glSlowKey ? ' ' + t('cmd.renderstats.card-slow') : ''),
  }));
  const log = v.frameLog || [], by = new Map();
  for (const [, k, ms] of log) { const a = by.get(k) || []; a.push(ms); by.set(k, a); }
  for (const [k, a] of by) { const s2 = [...a].sort((x, y) => x - y); c.print('  ' + t('cmd.renderstats.kind', { kind: k, n: a.length, median: s2[s2.length >> 1], worst: s2[s2.length - 1] })); }
  const slow = log.filter(([, , ms]) => ms > 80).slice(-20);
  if (slow.length) c.print('  ' + t('cmd.renderstats.slow') + ' ' + slow.map(([t0, k, ms, part]) => t('cmd.renderstats.slow-item', {
    kind: k, ms, at: (t0 / 1000).toFixed(1),
    pick: part?.pick != null ? ' ' + t('cmd.renderstats.slow-pick', { ms: part.pick }) : '',
    parts: part && part.script != null ? ' ' + t('cmd.renderstats.slow-script', { ms: part.script, up: part.up ? t('cmd.renderstats.slow-up', { n: part.up[0], ms: part.up[1] }) : '', heap: part.heap != null ? t('cmd.renderstats.slow-heap', { mb: (part.heap >= 0 ? '+' : '') + part.heap }) : '' }) : '',
  })).join(', '));
  if (performance.memory) c.print(t('cmd.renderstats.heap', { used: Math.round(performance.memory.usedJSHeapSize / 1048576), limit: Math.round(performance.memory.jsHeapSizeLimit / 1048576) }));
  const lt = v.longTasks || [];
  c.print(t('cmd.renderstats.long-tasks', { n: lt.length, more: lt.length ? ' ' + t('cmd.renderstats.long-more', { worst: Math.max(...lt.map((x) => x[1])), total: lt.reduce((n, x) => n + x[1], 0), last: lt.slice(-10).map(([t0, d]) => t('cmd.renderstats.long-item', { ms: d, at: (t0 / 1000).toFixed(1) })).join(', ') }) : '' }));
  const lf = (v.longFrames || []).slice(-15);
  if (lf.length) { c.print(t('cmd.renderstats.long-frames')); for (const [t0, d, rs, sc] of lf) c.print('  ' + t('cmd.renderstats.long-frame', { at: (t0 / 1000).toFixed(1), ms: d, render: rs ? ' ' + t('cmd.renderstats.long-render', { rs }) : '', scripts: sc.join(' | ') || t('cmd.renderstats.no-script') })); }
  c.print(t('cmd.renderstats.now', { at: (performance.now() / 1000).toFixed(1) }));
  v.frameLog = []; v.longTasks = []; v.longFrames = [];
}, { helpKey: 'cmd.renderstats.help', noRepeat: true, keepSelection: true });
def('REGENALL', ['REA'], async (c) => { const n = c.host.regen?.(true) ?? 0; c.print(t('cmd.regenall.done', { n })); }, { helpKey: 'cmd.regen.help_all', noRepeat: true, keepSelection: true });

// ---- named views (NAMEDVIEW): kept in the drawing; the file's VIEW table once cad-files writes it ----

def('NAMEDVIEW', ['NV', 'VIEWS'], async (c) => {
  const doc = c.doc, here = doc.layout ? doc.layout.name : null;
  const mine = () => doc.views.filter((v) => (v.layout ?? null) === here);
  const find = (name) => mine().find((v) => v.name.toLowerCase() === name.toLowerCase());
  const k = await c.keyword(t('cmd.nv.option'), { options: [opt('?', t('opt.list')), opt('R', t('opt.restore')), opt('S', t('opt.save')), opt('W', t('opt.window')), opt('D', t('opt.delete'))], default: 'R' });
  const o = k?.option || k;
  if (o === '?') { const list = mine(); c.print(list.length ? list.map((v) => v.name + '  (' + fmtLen(c, v.w) + ' × ' + fmtLen(c, v.h) + ')').join('\n') : t('cmd.nv.none')); return; }
  const name = (await c.string(t(o === 'D' ? 'cmd.nv.delname' : o === 'R' ? 'cmd.nv.restname' : 'cmd.nv.name'))).trim();
  if (!name) return;
  if (o === 'R') {
    const v = find(name);
    if (!v) { c.print(t('cmd.nv.unknown', { name, list: mine().map((x) => x.name).join(', ') || t('cmd.nv.none') })); return; }
    c.host.zoomWindow({ x: v.cx - v.w / 2, y: v.cy - v.h / 2 }, { x: v.cx + v.w / 2, y: v.cy + v.h / 2 }, { exact: true });
    c.print(t('cmd.nv.restored', { name: v.name }));
    return;
  }
  if (o === 'D') {
    const v = find(name);
    if (!v) { c.print(t('cmd.nv.unknown', { name, list: mine().map((x) => x.name).join(', ') || t('cmd.nv.none') })); return; }
    doc.change('NAMEDVIEW', () => doc.setViews(doc.views.filter((x) => x !== v)));
    c.print(t('cmd.nv.deleted', { name: v.name }));
    return;
  }
  if (name.length > 255 || /[<>/\\":;?*|=`]/.test(name)) { c.print(t('cmd.nv.badname')); return; }
  let box;
  if (o === 'W') {
    const a = await c.point(t('sel.window.first'));
    c.preview((cur) => [rect(a, cur)]);
    const b = await c.point(t('sel.window.second'), { base: a });
    c.preview(null);
    box = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
  } else { const r = c.host.viewRect?.(); if (!r) { c.print(t('cmd.polarang.browser')); return; } box = { cx: r.cx, cy: r.cy, w: r.w, h: r.h }; }
  if (!(box.w > 0 && box.h > 0)) { c.print(t('cmd.nv.empty')); return; }
  const old = find(name);
  const v = { name: old ? old.name : name, ...box, ...(here ? { layout: here } : {}) };
  doc.change('NAMEDVIEW', () => doc.setViews([...doc.views.filter((x) => x !== old), v]));
  c.print(t(old ? 'cmd.nv.replaced' : 'cmd.nv.saved', { name: v.name }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.nv.help' });

def('UNDO', ['U'], async (c) => { if (c.doc.undoStack[c.doc.undoStack.length - 1]?.wall) { c.print(c.doc.undoStack[c.doc.undoStack.length - 1].wall); return; } const l = c.doc.undo(); c.print(l ? 'Undid ' + l : t('cmd.undo.nothing_undo')); }, { noRepeat: true, helpKey: 'cmd.undo.undo_last_command' });
def('REDO', [], async (c) => { const l = c.doc.redo(); c.print(l ? 'Redid ' + l : t('cmd.redo.nothing_redo')); }, { noRepeat: true, noSquash: true, helpKey: 'cmd.redo.redo_what_was_undone' });   // noSquash: the step put back keeps the name of the command that made it
def('LAYER', ['LA', 'DDLMODES', 'LAYERPALETTE', 'CLASSICLAYER'], async (c) => { if (c.host.layerManager) await c.host.layerManager(); else c.host.showLayers?.(); }, { noRepeat: true, keepSelection: true, helpKey: 'cmd.layer.manager' });   // 0.9.1: the Layer manager dialog
def('LAYERPANEL', [], async (c) => { c.host.showLayers?.(); }, { noRepeat: true, keepSelection: true, helpKey: 'cmd.layer.show_layers_panel' });
def('NEW', ['QNEW'], async (c) => { await c.host.newDrawing?.(); }, { noRepeat: true, helpKey: 'cmd.new.start_new_drawing' });
def('CLOSE', [], async (c) => { if (c.host.tabs) { if (await c.host.tabs.close(c.host.tabs.active)) c.print(t('cmd.close.done')); } }, { noRepeat: true, helpKey: 'cmd.close.help' });   // 0.12 FX.666 (m-1711): close the open drawing (asks about unsaved changes; the last one becomes a new empty drawing)
def('CLOSEALL', ['QUIT', 'EXIT'], async (c) => {   // MW.1215: close every open drawing (doctabs.js closeAll)
  if (!c.host.tabs) return;
  if (c.host.opening?.()) { c.print(t('cmd.closeall.opening')); return; }   // a file still being read is not closed half-read
  const r = await c.host.tabs.closeAll();
  if (r.cancelled) return;
  c.print(r.kept ? t('cmd.closeall.kept', { n: r.kept, count: r.kept, closed: r.closed }) : t('cmd.closeall.done', { n: r.closed, count: r.closed }));
}, { noRepeat: true, noSquash: true, helpKey: 'cmd.closeall.help' });   // noSquash: the drawing open at the end may not be the one the command started in
def('OPEN', [], async (c) => { await c.host.openFile?.(); }, { noRepeat: true, helpKey: 'cmd.open.open_dwg_dxf_computer' });
def('SAMPLES', ['SAMPLE'], async (c) => { if (c.host.openSamples) await c.host.openSamples(); else c.print(t('cmd.samples.browser')); }, { noRepeat: true, helpKey: 'cmd.samples.help' });   // 0.6 DF.9
def('SAVE', ['QSAVE'], async (c) => { await c.host.saveFile?.(); }, { noRepeat: true, helpKey: 'cmd.save.download_drawing_format_dwg' });
def('SAVEAS', [], async (c) => { await c.host.saveAs?.(); }, { noRepeat: true, helpKey: 'cmd.saveas.download_drawing_dwg_dxf' });
def('-SAVEAS', [], async (c) => {   // MW.1255: SAVEAS at the command line (scripts): format, then the DXF choices
  const doc = c.doc, chosen = [...(c.host.selection || [])].filter((id) => doc.get(id));
  const word = (k) => k?.option || k;
  const fmt = { W: 'dwg', X: 'dxf2000', B: 'dxf2000b', R: 'dxf' }[word(await c.keyword(t('dxfopt.cmd.format'), { options: [opt('W', 'DWG'), opt('X', 'DXF'), opt('B', t('dxfopt.cmd.binary')), opt('R', 'R12')], default: 'X' }))] || 'dxf2000';
  if (fmt === 'dwg') { await c.host.saveFile?.('dwg', true, true); return; }
  if (fmt !== 'dxf') {
    const now = dxfVersion(doc.meta.dxfVersion)?.key || '2000';
    const v = dxfVersion(String(await c.string(t('dxfopt.cmd.version'), { default: now })).trim());
    if (!v) { c.print(t('dxfopt.cmd.badversion')); return; }
    doc.meta.dxfVersion = v.key;
  }
  const dec = String(await c.string(t('dxfopt.cmd.decimals'), { default: '16' })).trim();
  if (!/^(\d|1[0-6])$/.test(dec)) { c.print(t('dxfopt.cmd.baddecimals')); return; }
  const scope = word(await c.keyword(t('dxfopt.cmd.objects'), { options: [opt('W', t('dxfopt.cmd.whole')), opt('S', t('dxfopt.cmd.selected'))], default: 'W' })) === 'S' ? 'selection' : 'all';
  let ids = chosen;
  if (scope === 'selection' && !ids.length) ids = [...await c.select()];
  if (scope === 'selection' && !ids.length) { c.print(t('dxfopt.nothing')); return; }
  let preview = null;
  if (fmt !== 'dxf') preview = word(await c.keyword(t('dxfopt.cmd.preview'), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: c.host.thumbnail?.enabled() ? 'Y' : 'N' })) === 'Y';
  await c.host.saveFile?.(fmt, true, true, { decimals: Number(dec), scope, ids, preview });
}, { noRepeat: true, helpKey: 'dxfopt.cmd.help' });
def('DXFOUT', [], async (c) => { await c.host.saveFile?.('dxf', false); }, { noRepeat: true, helpKey: 'cmd.dxfout.download_drawing_dxf_r12' });
def('HELP', ['?'], async (c) => {
  for (const k of commandList()) c.print(k.name + (k.aliases.length ? ' (' + k.aliases.join(', ') + ')' : '') + ' — ' + k.help);
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.help.list' });

// ---- parametric: GEOMCONSTRAINT / GC*, DIMCONSTRAINT / DC*, PARAMETERS, CONSTRAINTBAR, DELCONSTRAINT, AUTOCONSTRAIN (pcommands.js)
// The command registry add-ons use (0.4 part 2 A.3, docs/ADDONS-SPEC.md §5.4; addons/commands-api.js): CadCraft's own feature
// sets below register through it too, so our code proves it — a taken name is refused, never replaced.
export const commandRegistry = commandApi({ def, lookup, commands: COMMANDS, aliases: ALIASES }, 'core');
installParametric(commandRegistry.add, commandRegistry.option);

// ---- layers by pick: LAYISO LAYUNISO LAYOFF LAYFRZ LAYMCUR LAYON LAYTHW (layertools.js)
installLayerTools(commandRegistry.add, commandRegistry.option);
installLayerMove(commandRegistry.add);   // 0.15 VX.2

// ---- the Properties panel: PROPERTIES PROPERTIESCLOSE QPMODE _PROPPICK (propcmds.js, session cad-props)
installProps(def, opt);

// ---- APPLOAD, ALIASEDIT, REINIT, DELBLOCKS and the (defun c:…) commands of loaded routines (lisp/install.js, session cad-lisp;
// added by cad-lisp with the owner's go, 2026-10-13: it needs the two Maps to add and remove routines' commands and aliases)
installLisp({ def, lookup, commands: COMMANDS, aliases: ALIASES });

// ---- 3D: EXTRUDE PRESSPULL BOX CYLINDER WEDGE 3DORBIT VIEW VSCURRENT EXPORT3D; MOVE/COPY/ROTATE/ERASE on the 3D tab (commands3d.js)
install3d(def, opt, lookup);

// ---------------------------------------------------------------------------
// Construction helpers

/** The rectangle on the corners a and b with its sides at angle `ang` (the UCS or the turned view; 0 = the world axes). */
function rect(a, b, ang = 0) {
  if (!ang) return { type: 'poly', closed: true, pts: [{ x: a.x, y: a.y, b: 0 }, { x: b.x, y: a.y, b: 0 }, { x: b.x, y: b.y, b: 0 }, { x: a.x, y: b.y, b: 0 }] };
  const [w] = spans(a, b, ang), x = w * Math.cos(ang), y = w * Math.sin(ang);
  return { type: 'poly', closed: true, pts: [{ x: a.x, y: a.y, b: 0 }, { x: a.x + x, y: a.y + y, b: 0 }, { x: b.x, y: b.y, b: 0 }, { x: b.x - x, y: b.y - y, b: 0 }] };
}
/** b − a measured along those sides → [width, height], signed. */
function spans(a, b, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), dx = b.x - a.x, dy = b.y - a.y;
  return [dx * c + dy * s, dy * c - dx * s];
}

export function circle3(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  return { cx, cy, r: Math.hypot(a.x - cx, a.y - cy) };
}

/** Arc through start, a point on it and end. */
export function arc3(s, m, e) {
  const k = circle3(s, m, e);
  if (!k) return null;
  const c = { x: k.cx, y: k.cy };
  const ccw = (m.x - s.x) * (e.y - s.y) - (m.y - s.y) * (e.x - s.x) > 0;   // a left turn s→m→e travels CCW round the centre
  let a0 = angleOf(c, s), a1 = angleOf(c, e);
  if (!ccw) [a0, a1] = [a1, a0];
  return { ...k, a0: normAngle(a0), a1: normAngle(a1) };
}
