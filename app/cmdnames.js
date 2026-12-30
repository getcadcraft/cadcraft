/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — command names and language keys; the words the person sees are the loaded language file's own. */
/**
 * cmdnames.js — a command typed by its name in the interface language (MW.859). DOM-free.
 *
 * No translations of its own: a command's translated name is the label it already has in the loaded language file, on its toolbar or menu
 * button (UI_LABELS, the label keys of ui.inc) and in the menu styles (input-cadcraft.js, `input.cmd.<id>`). A command with no such label
 * keeps English only, and an English interface has no translated names at all.
 *
 *   foldName(text)                        → the form names are compared in: no case, no accents, no spaces or punctuation
 *   buildNames(pairs, deps)               → [{ key, name, label }]   (name = the English command)
 *   translatedNames({ lookup, size })     → the table of the loaded language, built once per language (and again when commands are added)
 *   matchLocal(typed, table)              → { exact: [..], prefix: [..] }: one entry per command; exact first in prefix
 *   resolveLocal(typed, table)            → { name, label } | { ambiguous: [names] } | null
 *   resolveTyped(typed, lookup, table)    → the same, or null when the word is an English name or short name (what Enter may run)
 *   primaryLabel(name, table)             → the label shown beside the English name, or ''
 *
 * The order between English and translated names is the caller's: an exact English name or short name (the person's own included) wins.
 * Scripts, LISP, SCR files and names typed with a leading _ are English only (none of them goes through the command line's submit).
 */
import { t, has, locale } from './i18n.js';
import { COMMANDS } from './input-cadcraft.js';

// command:key of every button label in ui.inc (tools/cadcraft-test/test-cmdnames-1214.mjs keeps the two the same)
const UI = `
  NEW:ui.new OPEN:ui.open SAVE:ui.save SAVEAS:ui.save_as CLOSE:ui.close_drawing PLOT:ui.plot LINE:ui.line PLINE:ui.polyline CIRCLE:ui.circle ARC:ui.arc
  RECTANG:ui.rectangle POLYGON:ui.polygon ELLIPSE:ui.ellipse SVGIN:toolbar.svgin READYOUTLINE:toolbar.readyoutline TEXT:ui.text MTEXT:toolbar.mtext QRCODE:toolbar.qr
  TEXTPATH:toolbar.textpath MLINE:toolbar.mline STYLE:toolbar.style HATCH:toolbar.hatch MOVE:ui.move MOCORO:toolbar.mocoro COPY:ui.copy ROTATE:ui.rotate SCALE:ui.scale
  MIRROR:ui.mirror STRETCH:toolbar.stretch OFFSET:ui.offset MLEDIT:toolbar.mledit TRIM:ui.trim EXTEND:ui.extend FILLET:ui.fillet CHAMFER:toolbar.chamfer
  EXPLODE:ui.explode ERASE:ui.erase WALL:plan2d.toolbar.wall WALLRECT:plan2d.walls.btn.rect WALLSPLIT:plan2d.walls.btn.split WALLOFFSET:plan2d.walls.btn.offset
  DIMLINEAR:ui.linear DIMALIGNED:ui.aligned DIMANGULAR:ui.angle DIMRADIUS:ui.radius DIMDIAMETER:ui.diameter MLEADER:toolbar.mleader CHAMFERNOTE:toolbar.chamfernote
  AUTOCONSTRAIN:ui.auto GEOMCONSTRAINT:ui.constrain DIMCONSTRAINT:ui.dimension PARAMETERS:ui.parameters BLOCK:ui.make INSERT:ui.insert LIBRARY:ui.library
  LAYOUT:ui.new_sheet MVIEW:ui.viewport UNDO:ui.undo REDO:ui.redo COPYCLIP:ui.copy PASTECLIP:ui.paste DOOR:plan2d.toolbar.door WINDOW:plan2d.toolbar.window
  OPENING:plan2d.toolbar.opening OPENINGMODE:plan2d.toolbar.openingmode POINT:toolbar.point GRADIENT:toolbar.gradient HATCHLIB:toolbar.hatchlib
  SHAPEFILL:toolbar.shapefill CONIC:toolbar.conic XLINE:toolbar.xline RAY:toolbar.ray SKETCHLIVE:input.cmd.draw.sketchlive SKETCHFIX:input.cmd.draw.sketchfix
  DIVIDE:toolbar.divide MEASURE:toolbar.measurealong BOUNDARY:toolbar.boundary WRAPOUTLINE:toolbar.wrapoutline BLEND:toolbar.blend REGION:toolbar.region DIMCONTINUE:toolbar.dimcontinue
  DIMBASELINE:toolbar.dimbaseline DIMORDINATE:toolbar.dimordinate DIMARC:toolbar.dimarc DIMJOGGED:toolbar.dimjogged DIMJOGLINE:toolbar.dimjogline QDIM:toolbar.qdim
  DIMBREAK:toolbar.dimbreak DIMSPACE:toolbar.dimspace DIMINSPECT:toolbar.diminspect DIMOVERRIDE:toolbar.dimoverride DIMREASSOCIATE:toolbar.dimreassociate
  DIMREBUILD:toolbar.dimrebuild DIMDISASSOCIATE:toolbar.dimdisassociate CENTERMARK:toolbar.centermark CENTERLINE:toolbar.centerline MLEADEREDIT:toolbar.mleaderedit LEADER:toolbar.leader MLEADERSTYLE:toolbar.mleaderstyle TOLERANCE:toolbar.tolerance
  MLEADERALIGN:toolbar.mleaderalign MLEADERCOLLECT:toolbar.mleadercollect OBJECTSCALE:toolbar.objectscale ANNOALLVISIBLE:toolbar.annoallvisible REVCLOUD:toolbar.revcloud
  TXT2MTXT:toolbar.txt2mtxt TXTRECOVER:toolbar.txtrecover BREAKLINE:toolbar.breakline LEGACYTEXT:toolbar.legacytext TABLE:toolbar.table LEGEND:toolbar.legend TABLEDIT:toolbar.tabledit TABLESTYLE:toolbar.tablestyle
  TABLEEXPORT:toolbar.tableexport TABLEPASTE:toolbar.tablepaste DATALINK:toolbar.datalink DATALINKUPDATE:toolbar.datalinkupdate FIELD:toolbar.field
  UPDATEFIELD:toolbar.updatefield DWGPROPS:toolbar.dwgprops REDLINE:input.cmd.annotate.redline REVIEWLINK:rlink.toolbar REVNOTES:rnote.toolbar BEDIT:toolbar.bedit BCONSTRUCTION:input.cmd.blocks.bconstruction
  ATTDEF:toolbar.attdef BURST:toolbar.burst NCOPY:toolbar.ncopy COUNT:toolbar.count BOMZONE:input.cmd.blocks.bomzone BOMTABLE:input.cmd.blocks.bomtable
  BOMEDIT:input.cmd.blocks.bomedit BOMUPDATE:input.cmd.blocks.bomupdate CREDITS:input.cmd.blocks.credits BOMEXPORT:input.cmd.blocks.bomexport XATTACH:toolbar.xattach
  XREFPANEL:toolbar.xref DELBLOCKS:toolbar.delblocks BLOCKSPALETTE:toolbar.blockspalette CONTENT:content.title TOOLPALETTES:toolpal.title BCONVERT:toolbar.bconvert
  BSEARCH:toolbar.bsearch BREPLACE:toolbar.breplace PASTEBLOCK:toolbar.pasteblock BLOCKREPLACE:toolbar.blockreplace MINSERT:toolbar.minsert EATTEDIT:toolbar.eattedit
  BATTMAN:toolbar.battman TAGS:input.cmd.blocks.tags DATAEXTRACTION:toolbar.dataextraction COUNTTABLE:toolbar.counttable DIAGRAM:input.cmd.blocks.diagram
  GDSIN:input.cmd.blocks.gds OLELIST:input.cmd.blocks.ole REFEDIT:toolbar.refedit EXPORTPOINTS:toolbar.exportpoints DIST:toolbar.measure AREA:toolbar.area
  MEASUREGEOM:toolbar.measuregeom FILL:toolbar.fill ISODRAFT:toolbar.isodraft ISOPLANE:toolbar.isoplane MASSPROP:toolbar.massprop XDLIST:toolbar.xdlist
  XDATA:toolbar.xdata REGAPP:toolbar.regapp ISOLATEOBJECTS:toolbar.isolateobjects HIDEOBJECTS:toolbar.hideobjects UNISOLATEOBJECTS:toolbar.unisolateobjects
  LAYLOCKFADE:toolbar.laylockfade EDITFADE:toolbar.editfade LAYERSTATE:toolbar.layerstate UCS:toolbar.ucs UCSMAN:toolbar.ucsman UCSICON:toolbar.ucsicon TURNLEFT:toolbar.turn.left TURNRIGHT:toolbar.turn.right
  TURNWORLD:toolbar.turn.world COMPARESETTINGS:toolbar.compare HISTORY:toolbar.history MAPLAYERS:toolbar.maplayers AUTOSHEET:input.cmd.view.autosheet
  POINTCLOUDATTACH:toolbar.pcattach POINTCLOUD:toolbar.pointcloud LINKVIEWS:toolbar.linkviews TOUCHCROSSHAIR:toolbar.touchcrosshair MODELBG:toolbar.modelbg
  ORIGINMARK:toolbar.originmark WHOHAS:toolbar.whohas ETRANSMIT:toolbar.etransmit SVGOUT:toolbar.svgout AIOUT:toolbar.aiout WMFOUT:toolbar.wmfout PSDOUT:toolbar.psdout PREVIEWFILE:toolbar.previewfile
  GISIMPORT:toolbar.gisimport AUDIT:toolbar.audit CHECKSTANDARDS:stds.toolbar.check STANDARDS:stds.title REVIEWCHANGES:rev.toolbar RECOVER:toolbar.recover CLOSEALL:toolbar.closeall
  OPENIN3D:toolbar.open3d APPLOAD:toolbar.appload SCRIPT:toolbar.script ALIASEDIT:toolbar.aliasedit LISPEDIT:toolbar.lispedit SHORTCUTS:toolbar.shortcuts
  OPTIONKEYS:input.cmd.tools.optionkeys LASER:toolbar.laser BOXJOINT:toolbar.boxjoint FLOORS:plan2d.toolbar.floors CLASSES:sx.classes.toolbar DOCUMENTS:sx.vault.toolbar
  WALLROT:input.cmd.wall.rectrot WALLPOLY:input.cmd.wall.polygon WALLARC:input.cmd.wall.arccentre WALLTAN:input.cmd.wall.arctangent WALLPICK:input.cmd.wall.pick
  WALLTRACE:input.cmd.wall.trace WALLSPLITGAP:input.cmd.wall.splitgap WALLDELSEG:input.cmd.wall.delsegment WALLREJOIN:input.cmd.wall.connect
  WALLJOIN:input.cmd.wall.corner WALLDIM:input.cmd.wall.editdim WALLSTRETCH:input.cmd.wall.boxstretch WALLHOLD:input.cmd.wall.alignlock WALLHOLDDIM:input.cmd.wall.lockdim
  WALLGRID:input.cmd.wall.gridlock WALLUNHOLD:input.cmd.wall.unlock WALLHOLDS:input.cmd.wall.locks WALLJOINSTYLE:input.cmd.wall.joinstyle
  WALLDISJOIN:input.cmd.wall.disallow WALLJOINS:input.cmd.wall.joins VPCLIP:toolbar.vpclip VPHIDE:toolbar.vphide VPSHOW:toolbar.vpshow MAKEVIEWPORT:toolbar.makeviewport
  PAGESETUP:toolbar.pagesetup PLOTSTYLES:toolbar.plotstyles ARRAY:toolbar.array ARRAYPATH:toolbar.arrays.path ARRAYEDIT:toolbar.arrays.edit
  ARRAYCLOSE:toolbar.arrays.close TWEEN:toolbar.tween ARRAYASSOCIATIVITY:toolbar.arrays.assoc HATCHGENERATEBOUNDARY:toolbar.hatchgb JOIN:toolbar.join
  MATCHPROP:toolbar.matchprop.long BREAK:toolbar.break LENGTHEN:toolbar.lengthen OVERKILL:toolbar.overkill CLEANUP:toolbar.geomclean DRAWORDER:toolbar.draworder
  TEXTTOFRONT:toolbar.texttofront HATCHTOBACK:toolbar.hatchtoback FLATTEN:toolbar.flatten ALIGN:toolbar.align ALIGNPANEL:toolbar.alignpanel BESTFIT:toolbar.bestfit
  CHSPACE:toolbar.chspace EXTRIM:toolbar.extrim BOUNDARYCUT:bcut.title OFFSETGAPTYPE:toolbar.offsetgaptype GROUP:toolbar.group UNGROUP:toolbar.ungroup GROUPEDIT:toolbar.groupedit
  PICKSTYLE:toolbar.pickstyle CUTCLIP:ui.cut CUTBASE:ui.cut_base PASTEORIG:ui.paste_place PASTEAREA:ui.paste_area PASTESPEC:ui.paste_special DUPLICATE:ui.duplicate_move ERASE:ui.delete
  SELECTALL:ui.select_all DESELECT:ui.select_none QSELECT:toolbar.qselect SELECTIONSET:ui.selection_sets SELECTSIMILAR:toolbar.similar FIND:toolbar.find
  GCHORIZONTAL:ui.horizontal GCVERTICAL:ui.vertical GCPARALLEL:ui.parallel GCPERPENDICULAR:ui.perpendicular GCCOINCIDENT:ui.coincident GCTANGENT:ui.tangent
  GCEQUAL:ui.equal GCFIX:ui.fix GCCOLLINEAR:ui.collinear GCCONCENTRIC:ui.concentric GCSYMMETRIC:ui.symmetric DCLINEAR:ui.linear_dimensional
  DCALIGNED:ui.aligned_dimensional DCANGULAR:ui.angular_dimensional DCRADIUS:ui.radius_dimensional DCDIAMETER:ui.diameter_dimensional DCCONVERT:ui.convert_dimensions
  DELCONSTRAINT:ui.delete_constraints DCDISPLAY:ui.show_hide_dimensional_constraints SWBOUT:ui.macro_solidworks_swb EXTRUDE:ui.extrude PRESSPULL:ui.presspull BOX:ui.box
  CYLINDER:ui.cylinder WEDGE:ui.wedge 3DORBIT:ui.orbit REVOLVE:toolbar.revolve SWEEP:toolbar.sweep UNION:toolbar.bool.union SUBTRACT:toolbar.bool.subtract
  INTERSECT:toolbar.bool.intersect GLBOUT:ui.glb_gltf_viewers_web OBJOUT:ui.obj STLOUT:ui.stl_3d_printing_millimeters
`;
export const UI_LABELS = UI.trim().split(/\s+/).map((p) => p.split(':'));

/** Every [command, label key] pair: the toolbar's and menus' first (their label is the one shown beside the English name), then the menu styles'. */
export function labelPairs() {
  // the Walls toolbar's short words ("Rectangle", "Offset", "Split") are read under its "Walls" heading; typed alone they mean the plain tools,
  // so a wall tool keeps its full name from the menu styles ("Wall rectangle")
  const out = UI_LABELS.filter(([, key]) => !key.startsWith('plan2d.walls.btn.'));
  for (const c of COMMANDS) { const m = /data-cmd="([^" ]+)"\]/.exec(c.sel || ''); if (m) out.push([m[1], c.label]); }   // a button that runs a name with an option (ARC 3P) names no command
  return out;
}

export function foldName(text) {
  return String(text ?? '').normalize('NFKD').toLowerCase()
    .replace(/([\p{Script=Latin}\p{Script=Greek}])[̀-ͯ]+/gu, '$1')   // accents of Latin and Greek letters; other scripts keep their vowel signs
    .replace(/[֑-ׇً-ٰٟ]/g, '')   // Hebrew and Arabic points, which are not typed
    .replace(/ё/g, 'е')   // ё = е
    .replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/[đð]/g, 'd').replace(/ħ/g, 'h').replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ς/g, 'σ')
    .normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

// a typed word that may be a translated name: it starts with a letter (never a number, a point, "(…", "!…", _NAME or -NAME)
const WORD = /^\p{L}[^\s,@<>()!;=*]*$/u;
const keyOf = (typed) => { const s = String(typed ?? '').trim(); return s.length <= 120 && WORD.test(s) ? foldName(s) : ''; };

/** A label's name part: without the explanation after it, "Measure (radius, angle …)", "Intersect: keep what overlaps", and without the "…" of a button. */
const nameOf = (label) => String(label).replace(/\s*[(（][^()（）]*[)）]\s*(…|\.\.\.)?$/, '').replace(/\s*[:：]\s.*$/, '').replace(/\s*(…|\.\.\.)\s*$/, '').trim();
export function buildNames(pairs, { lookup, tr = t, known = has } = {}) {
  const out = [], seen = new Set();
  for (const [cmd, labelKey] of pairs) {
    const c = lookup(cmd);
    if (!c || c.hidden || !known(labelKey)) continue;
    const label = nameOf(tr(labelKey)), key = foldName(label), id = key + ' ' + c.name;
    if (!key || key === foldName(c.name) || seen.has(id)) continue;   // the label is the English name: nothing to add
    seen.add(id);
    out.push({ key, name: c.name, label });
  }
  return out;
}

let made = { of: null, table: [] };
/** `size` = how many commands there are now: an add-on that brings commands makes the table again. */
export function translatedNames({ lookup, size = 0 }) {
  const loc = locale();
  if (/^en\b/i.test(loc)) return [];
  const of = loc + ':' + size;
  if (made.of !== of) made = { of, table: buildNames(labelPairs(), { lookup }) };
  return made.table;
}

export function matchLocal(typed, table) {
  const k = keyOf(typed), exact = new Map(), prefix = new Map();
  if (k && table.length) {
    const hits = table.filter((e) => e.key.startsWith(k)).sort((a, b) => a.key.length - b.key.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of hits) { if (e.key === k && !exact.has(e.name)) exact.set(e.name, e); if (!prefix.has(e.name)) prefix.set(e.name, e); }
  }
  return { exact: [...exact.values()], prefix: [...prefix.values()] };
}

export function resolveLocal(typed, table) {
  const { exact } = matchLocal(typed, table);
  if (!exact.length) return null;
  return exact.length === 1 ? { name: exact[0].name, label: exact[0].label } : { ambiguous: exact.map((e) => e.name) };
}

/** What Enter does with a typed word at the Command: prompt: an exact English name or short name is left alone (null), else the translated name. */
export const resolveTyped = (typed, lookup, table) => (!String(typed ?? '').trim() || lookup(typed) ? null : resolveLocal(typed, table));

export const primaryLabel = (name, table) => table.find((e) => e.name === name)?.label || '';
