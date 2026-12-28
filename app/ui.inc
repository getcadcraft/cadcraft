<?php
// SPDX-License-Identifier: Apache-2.0
/**
 * CadCraft drafting UI (rendered inside app-shell.inc; $app, $__area, $__build and $__manifest are set).
 * Server-rendered: toolbar, panels, command line and status bar. cadcraft.js runs the drawing.
 * Drawings open and save on this computer; nothing here posts anywhere.
 *
 *   top     toolbar: file · draw · modify · annotate · blocks · sheets · edit · view (each button runs a typed command);
 *           while the 3D tab shows: file · 3D (from <template data-tools-3d>, ws3d.js) · edit
 *           Edit = Undo, Redo, Copy (COPYCLIP), Paste (PASTECLIP) + a "More" menu (details.cc-menu, items run commands too)
 *   left    layers · blocks · drawing facts
 *   stage   the drawing (two canvases: drawing + live overlay) · Model / layout tabs
 *   right   properties of the selection (or the current settings, or the open sheet's) · Parameters (params-panel.js; PARAMETERS)
 *   bottom  command history + command line · status bar (coordinates, Grid/Ortho/Snap)
 *   dialog  Plot (to PDF); the library panel is built by libpanel.js
 */
Lang::use($__build); echo Lang::bootTag();   // language files (docs/LANG.md); harmless once app-shell.inc does it
// "Open in 3D" (0.4 part 2): hand the drawing to the 3D modeling app — only when it is open in this area AND the build it
// runs here takes a handed-over file (manifest "accepts": ["handoff"]; handoff.js), as BimCraft's "Edit in CadCraft".
$__3dApp = Catalog::app('modelcraft');
$__3dBuild = $__3dApp && Catalog::openIn($__3dApp, $__area['key']) ? AppBuilds::resolve($__3dApp['slug'], $__area['key']) : null;
$__3dUrl = $__3dBuild && in_array('handoff', $__3dBuild['manifest']['accepts'] ?? [], true) ? $__area['path'] . '/' . $__3dApp['slug'] : '';
// an Archicad project opened here (0.4 part 2, N.4) can go on to BimCraft by the same rule
$__bimApp = Catalog::app('bimcraft');
$__bimBuild = $__bimApp && Catalog::openIn($__bimApp, $__area['key']) ? AppBuilds::resolve($__bimApp['slug'], $__area['key']) : null;
$__bimUrl = $__bimBuild && in_array('handoff', $__bimBuild['manifest']['accepts'] ?? [], true) ? $__area['path'] . '/' . $__bimApp['slug'] : '';
$__tools = [
    'File' => [   // i18n-ignore: group id (label toolbar.group.file; data-tb-key keeps arranged toolbars)
        ['NEW', 'file-earmark-plus', Lang::t('ui.new'), Lang::t('ui.new_drawing')],
        ['OPEN', 'folder2-open', Lang::t('ui.open'), Lang::t('ui.open_dwg_dxf_ctrl')],
        ['SAVE', 'download', Lang::t('ui.save'), Lang::t('ui.save_copy_drawing_s')],
        ['SAVEAS', 'file-earmark-arrow-down', Lang::t('ui.save_as'), Lang::t('ui.save_copy_dwg_dxf')],
        ['CLOSE', 'x-square', Lang::t('ui.close_drawing'), Lang::t('ui.close_drawing.title')],   // 0.12 FX.666 (m-1711)
        ['PLOT', 'printer', Lang::t('ui.plot'), Lang::t('ui.plot_pdf_ctrl_p')],
    ],
    'Draw' => [   // i18n-ignore: group id (label toolbar.group.draw; data-tb-key keeps arranged toolbars)
        ['LINE', 'slash-lg', Lang::t('ui.line'), Lang::t('ui.line.title')],
        ['PLINE', 'vector-pen', Lang::t('ui.polyline'), Lang::t('ui.polyline_pl')],
        ['CIRCLE', 'circle', Lang::t('ui.circle'), Lang::t('ui.circle.title')],
        ['ARC', 'bezier2', Lang::t('ui.arc'), Lang::t('ui.arc.title')],
        ['RECTANG', 'square', Lang::t('ui.rectangle'), Lang::t('ui.rectangle_rec')],
        ['POLYGON', 'hexagon', Lang::t('ui.polygon'), Lang::t('ui.polygon_pol')],
        ['ELLIPSE', 'egg', Lang::t('ui.ellipse'), Lang::t('ui.ellipse_el')],
        ['SVGIN', 'filetype-svg', Lang::t('toolbar.svgin'), Lang::t('svgin.help')],   // MW.310 (svgin-cmd.js)
        ['READYOUTLINE', 'star', Lang::t('toolbar.readyoutline'), Lang::t('outline.help')],   // MW.307 (outlines-cmd.js)
        ['TEXT', 'type', Lang::t('ui.text'), Lang::t('toolbar.text.title')],
        ['MTEXT', 'text-paragraph', Lang::t('toolbar.mtext'), Lang::t('toolbar.mtext.title')],
        ['QRCODE', 'qr-code', Lang::t('toolbar.qr'), Lang::t('toolbar.qr.title')],   // MW.32 (qr-cmd.js)
        ['TEXTPATH', 'bezier2', Lang::t('toolbar.textpath'), Lang::t('toolbar.textpath.title')],   // suggestion 2177 (textpath-cmd.js)
        ['MLINE', 'list', Lang::t('toolbar.mline'), Lang::t('toolbar.mline.title')],
        ['STYLE', 'fonts', Lang::t('toolbar.style'), Lang::t('toolbar.style.title')],
        ['HATCH', 'grid-3x3', Lang::t('toolbar.hatch'), Lang::t('toolbar.hatch.title')],
    ],
    'Modify' => [   // i18n-ignore: group id (label toolbar.group.modify; data-tb-key keeps arranged toolbars)
        ['MOVE', 'arrows-move', Lang::t('ui.move'), Lang::t('ui.move.title')],
        ['MOCORO', 'boxes', Lang::t('toolbar.mocoro'), Lang::t('mocoro.help'), 'mocoro'],   // mocoro-cmd.js
        ['COPY', 'copy', Lang::t('ui.copy'), Lang::t('ui.copy_objects_base_point')],
        ['ROTATE', 'arrow-repeat', Lang::t('ui.rotate'), Lang::t('ui.rotate_ro')],
        ['SCALE', 'arrows-angle-expand', Lang::t('ui.scale'), Lang::t('ui.scale_sc')],
        ['MIRROR', 'symmetry-vertical', Lang::t('ui.mirror'), Lang::t('ui.mirror_mi')],
        ['STRETCH', 'arrows-expand-vertical', Lang::t('toolbar.stretch'), Lang::t('toolbar.stretch.title')],
        ['OFFSET', 'distribute-vertical', Lang::t('ui.offset'), Lang::t('ui.offset.title')],
        ['MLEDIT', 'intersect', Lang::t('toolbar.mledit'), Lang::t('mledit.help'), 'mledit'],   // mledit-cmd.js
        ['TRIM', 'scissors', Lang::t('ui.trim'), Lang::t('ui.trim_tr')],
        ['EXTEND', 'arrow-up-right', Lang::t('ui.extend'), Lang::t('ui.extend_ex')],
        ['FILLET', 'bezier', Lang::t('ui.fillet'), Lang::t('ui.fillet.title')],
        ['CHAMFER', 'triangle-half', Lang::t('toolbar.chamfer'), Lang::t('toolbar.chamfer.title')],
        ['EXPLODE', 'asterisk', Lang::t('ui.explode'), Lang::t('ui.explode.title')],
        ['ERASE', 'eraser', Lang::t('ui.erase'), Lang::t('ui.erase_e_delete')],
    ],
    // 0.9 WT.1 (walls-plan-10): the plan wall tools. The fifth entry names the tool's drawing in the CadCraft icon set (walls-ui.js puts it in
    // place of the Bootstrap icon once the set has loaded); the rest of the tools are in this group's More menu below.
    'Walls' => [   // i18n-ignore: group id (label toolbar.group.walls; data-tb-key keeps arranged toolbars)
        ['WALL', 'bricks', Lang::t('plan2d.toolbar.wall'), Lang::t('plan2d.walls.title.wall'), 'wallplan'],
        ['WALLRECT', 'square', Lang::t('plan2d.walls.btn.rect'), Lang::t('plan2d.walls.title.rect'), 'wallrect'],
        ['WALLSPLIT', 'scissors', Lang::t('plan2d.walls.btn.split'), Lang::t('plan2d.walls.title.split'), 'wallsplit'],
        ['WALLOFFSET', 'distribute-vertical', Lang::t('plan2d.walls.btn.offset'), Lang::t('plan2d.walls.title.offset'), 'walloffset'],
    ],
    'Annotate' => [   // i18n-ignore: group id (label toolbar.group.annotate; data-tb-key keeps arranged toolbars)
        ['DIMLINEAR', 'arrow-left-right', Lang::t('ui.linear'), Lang::t('ui.linear_dimension_horizontal_vertical')],
        ['DIMALIGNED', 'arrows-angle-contract', Lang::t('ui.aligned'), Lang::t('ui.aligned_dimension_dal')],
        ['DIMANGULAR', 'triangle', Lang::t('ui.angle'), Lang::t('ui.angular_dimension_dan')],
        ['DIMRADIUS', 'record-circle', Lang::t('ui.radius'), Lang::t('ui.radius_dimension_dra')],
        ['DIMDIAMETER', 'slash-circle', Lang::t('ui.diameter'), Lang::t('ui.diameter_dimension_ddi')],
        ['MLEADER', 'arrow-up-left', Lang::t('toolbar.mleader'), Lang::t('toolbar.mleader.title')],
        ['LEADER', 'arrow-up-left', Lang::t('toolbar.leader'), Lang::t('toolbar.leader.title')],   // MW.1204 (leader-cmd.js)
        ['CHAMFERNOTE', 'triangle-half', Lang::t('toolbar.chamfernote'), Lang::t('chamfer.help')],   // MW.336 (chamfernote-cmd.js)
        ['TOLERANCE', 'layout-three-columns', Lang::t('toolbar.tolerance'), Lang::t('toolbar.tolerance.title')],   // MW.1342 (fcf-cmd.js)
    ],
    'Parametric' => [   // i18n-ignore: group id (label toolbar.group.parametric; data-tb-key keeps arranged toolbars)
        ['AUTOCONSTRAIN', 'magic', Lang::t('ui.auto'), Lang::t('ui.add_coincident_horizontal_vertical')],
        ['GEOMCONSTRAINT', 'bounding-box', Lang::t('ui.constrain'), Lang::t('ui.geomconstraint.title')],
        ['DIMCONSTRAINT', 'bounding-box-circles', Lang::t('ui.dimension'), Lang::t('ui.dimensional_constraint_linear_aligned')],
        ['PARAMETERS', 'sliders', Lang::t('ui.parameters'), Lang::t('ui.parameters_panel_user_parameters')],
    ],
    'Blocks' => [   // i18n-ignore: group id (label toolbar.group.blocks; data-tb-key keeps arranged toolbars)
        ['BLOCK', 'box', Lang::t('ui.make'), Lang::t('ui.make_block_objects_b')],
        ['INSERT', 'box-arrow-in-down', Lang::t('ui.insert'), Lang::t('ui.insert.title')],
        ['LIBRARY', 'collection', Lang::t('ui.library'), Lang::t('ui.library_place_items_check')],
    ],
    'Sheets' => [   // i18n-ignore: group id (label toolbar.group.sheets; data-tb-key keeps arranged toolbars)
        ['LAYOUT', 'layout-text-window', Lang::t('ui.new_sheet'), Lang::t('ui.new_layout_title_block')],
        ['MVIEW', 'window', Lang::t('ui.viewport'), Lang::t('ui.add_viewport_onto_model')],
    ],
    'Edit' => [   // i18n-ignore: group id (label toolbar.group.edit; data-tb-key keeps arranged toolbars)
        ['UNDO', 'arrow-counterclockwise', Lang::t('ui.undo'), Lang::t('ui.undo_ctrl_z')],
        ['REDO', 'arrow-clockwise', Lang::t('ui.redo'), Lang::t('ui.redo_ctrl_y')],
        ['COPYCLIP', 'clipboard', Lang::t('ui.copy'), Lang::t('ui.copy_selection_clipboard_ctrl')],
        ['PASTECLIP', 'clipboard-plus', Lang::t('ui.paste'), Lang::t('ui.paste_copy_follows_cursor')],
    ],
    'View' => [   // i18n-ignore: group id (label toolbar.group.view; data-tb-key keeps arranged toolbars)
        ['ZOOM E', 'arrows-fullscreen', Lang::t('ui.extents'), Lang::t('ui.zoom_whole_drawing_double')],
        ['ZOOM W', 'zoom-in', Lang::t('ui.window'), Lang::t('ui.zoom_window_z_w')],
        ['ZOOM 2X', 'plus-circle', Lang::t('toolbar.zoomin'), Lang::t('toolbar.zoomin.title')],   // 0.9 D9.9: a click to see the detail bigger
        ['ZOOM 0.5X', 'dash-circle', Lang::t('toolbar.zoomout'), Lang::t('toolbar.zoomout.title')],
        ['ZOOM P', 'skip-backward', Lang::t('toolbar.zoomprev'), Lang::t('toolbar.zoomprev.title')],
    ],
];
// Less-used tools of a group, in its "More" menu: [command, label, alias shown as the key]
$__more = [
    'Draw' => [   // i18n-ignore (the group's key in $__tools, not shown); Point moved here for XLINE / RAY (0.5 DR.6): two rows at 1440 px
        ['WALL', Lang::t('plan2d.toolbar.wall'), 'WA'],   // 0.9 PLAN2D.4: 2D smart walls, doors and windows
        ['DOOR', Lang::t('plan2d.toolbar.door'), 'DR'],
        ['WINDOW', Lang::t('plan2d.toolbar.window'), 'WN'],
        ['OPENING', Lang::t('plan2d.toolbar.opening'), 'OPENING'],   // 0.12 PLAN2D.5: pick a door or window on its own
        ['OPENINGMODE', Lang::t('plan2d.toolbar.openingmode'), 'OPENINGMODE'],   // 0.12 PLAN2D.5: openings follow or stay when a wall is stretched
        ['POINT', Lang::t('toolbar.point'), 'PO'],
        ['GRADIENT', Lang::t('toolbar.gradient'), 'GD'],   // ORS.7 (hatch-extras-cmd.js)
        ['HATCHLIB', Lang::t('toolbar.hatchlib'), 'HPAL'],   // PLAN2D.6: the hatch library and pattern editor (hatchlib-cmd.js)
        ['SHAPEFILL', Lang::t('toolbar.shapefill'), 'SFILL'],   // PLAN2D.6: a closed shape that owns its fill (fill-cmd.js)
        ['CONIC', Lang::t('toolbar.conic'), 'CON'],   // 0.12 DC.122 (conic-cmd.js)
        ['ARC 3P', Lang::t('toolbar.arc.3p'), 'A 3P'],
        // i18n-ignore-start: command names the toolbar runs, not words (words-11)
        ['ARC SCE', Lang::t('toolbar.arc.sce'), 'A SCE'],
        ['ARC SCA', Lang::t('toolbar.arc.sca'), 'A SCA'],
        ['ARC SCL', Lang::t('toolbar.arc.scl'), 'A SCL'],
        ['ARC SEA', Lang::t('toolbar.arc.sea'), 'A SEA'],
        ['ARC SED', Lang::t('toolbar.arc.sed'), 'A SED'],
        ['ARC SER', Lang::t('toolbar.arc.ser'), 'A SER'],
        ['ARC CSE', Lang::t('toolbar.arc.cse'), 'A CSE'],
        ['ARC CSA', Lang::t('toolbar.arc.csa'), 'A CSA'],
        ['ARC CSL', Lang::t('toolbar.arc.csl'), 'A CSL'],
        ['ARC CON', Lang::t('toolbar.arc.con'), 'A CON'],
        // i18n-ignore-end
        ['CIRCLE T', Lang::t('toolbar.circle.ttr'), 'C T'],   // 0.5 DR.1
        ['CIRCLE TTT', Lang::t('toolbar.circle.ttt'), 'C TTT'],   // 0.5 DR.2
        ['XLINE', Lang::t('toolbar.xline'), 'XL'],
        ['RAY', Lang::t('toolbar.ray'), 'RAY'],
        ['SKETCHLIVE', Lang::t('input.cmd.draw.sketchlive'), 'SKL'],   // 0.8 EG.55: a pen stroke becomes precise geometry as the pen lifts
        ['SKETCHFIX', Lang::t('input.cmd.draw.sketchfix'), 'SKF'],
        ['DIVIDE', Lang::t('toolbar.divide'), 'DIV'],   // ORS.9 (draft-small-cmd.js)
        ['MEASURE', Lang::t('toolbar.measurealong'), 'ME'],   // ORS.9
        ['BOUNDARY', Lang::t('toolbar.boundary'), 'BO'],   // ORS.9
        ['WRAPOUTLINE', Lang::t('toolbar.wrapoutline'), 'WRAPOUTLINE'],   // MW.1287
        ['BLEND', Lang::t('toolbar.blend'), 'BLEND'],   // ORS.9
        ['REGION', Lang::t('toolbar.region'), 'REG'],   // ORS.13 (region2d-cmd.js)
    ],
    'Annotate' => [   // i18n-ignore (the group's key in $__tools, not shown)
        ['DIMCONTINUE', Lang::t('toolbar.dimcontinue'), 'DCO'],
        ['DIMBASELINE', Lang::t('toolbar.dimbaseline'), 'DBA'],
        ['DIMORDINATE', Lang::t('toolbar.dimordinate'), 'DOR'],   // ORS.6 (dims-ors-cmd.js)
        ['DIMARC', Lang::t('toolbar.dimarc'), 'DAR'],   // ORS.6
        ['DIMJOGGED', Lang::t('toolbar.dimjogged'), 'DJO'],   // ORS.6
        ['DIMJOGLINE', Lang::t('toolbar.dimjogline'), 'DJL'],   // ORS.6
        ['QDIM', Lang::t('toolbar.qdim'), 'QDIM'],   // ORS.6
        ['DIMBREAK', Lang::t('toolbar.dimbreak'), 'DIMBREAK'],   // ORS.6
        ['DIMSPACE', Lang::t('toolbar.dimspace'), 'DIMSPACE'],   // ORS.6
        ['DIMINSPECT', Lang::t('toolbar.diminspect'), 'DIMINSPECT'],   // ORS.6
        ['DIMOVERRIDE', Lang::t('toolbar.dimoverride'), 'DOV'],   // ORS.6
        ['DIMREASSOCIATE', Lang::t('toolbar.dimreassociate'), 'DRE'],   // ORS.6 (dims-assoc.js)
        ['DIMREBUILD', Lang::t('toolbar.dimrebuild'), 'DIMRB'],   // MW.155 (dim-rebuild-cmd.js)
        ['DIMDISASSOCIATE', Lang::t('toolbar.dimdisassociate'), 'DDA'],   // ORS.6
        ['CENTERMARK', Lang::t('toolbar.centermark'), 'CM'],   // ORS.6
        ['CENTERLINE', Lang::t('toolbar.centerline'), 'CL'],   // ORS.6
        ['MLEADEREDIT', Lang::t('toolbar.mleaderedit'), 'MLE'],   // ORS.15 (mleader-edit-cmd.js)
        ['MLEADERALIGN', Lang::t('toolbar.mleaderalign'), 'MLA'],   // ORS.15
        ['MLEADERCOLLECT', Lang::t('toolbar.mleadercollect'), 'MLC'],   // ORS.15
        ['MLEADERSTYLE', Lang::t('toolbar.mleaderstyle'), 'MLS'],   // MW.1204 (mleaderstyle-cmd.js)
        ['OBJECTSCALE', Lang::t('toolbar.objectscale'), 'OBJSCALE'],   // ORS.26 (objectscale-cmd.js)
        ['ANNOALLVISIBLE', Lang::t('toolbar.annoallvisible'), 'ANNOALL'],   // ORS.26
        ['REVCLOUD', Lang::t('toolbar.revcloud'), 'RC'],
        ['TXT2MTXT', Lang::t('toolbar.txt2mtxt'), 'T2M'],   // ORS.12 (cleanup-tools-cmd.js)
        ['TXTRECOVER', Lang::t('toolbar.txtrecover'), 'TXTREC'],   // MW.868 (textrecover-cmd.js)
        ['BREAKLINE', Lang::t('toolbar.breakline'), 'BREAKLINE'],   // ORS.12
        ['LEGACYTEXT', Lang::t('toolbar.legacytext'), 'LEGACYTEXT'],   // ORS.21: old Vietnamese font text to Unicode (legacy-text-cmd.js)
        ['TABLE', Lang::t('toolbar.table'), 'TB'],   // ORS.1 (tables-cmd.js)
        ['LEGEND', Lang::t('toolbar.legend'), 'LEG'],   // legend-cmd.js
        ['TABLEDIT', Lang::t('toolbar.tabledit'), 'TABLEDIT'],   // ORS.1
        ['TABLESTYLE', Lang::t('toolbar.tablestyle'), 'TS'],   // ORS.1
        ['TABLEEXPORT', Lang::t('toolbar.tableexport'), 'TABLEEXPORT'],   // ORS.1
        ['TABLEPASTE', Lang::t('toolbar.tablepaste'), 'TABLEPASTE'],   // ORS.1
        ['DATALINK', Lang::t('toolbar.datalink'), 'DL'],   // ORS.1
        ['DATALINKUPDATE', Lang::t('toolbar.datalinkupdate'), 'DLU'],   // ORS.1
        ['FIELD', Lang::t('toolbar.field'), 'FIELD'],   // ORS.22 (fields-cmd.js)
        ['UPDATEFIELD', Lang::t('toolbar.updatefield'), 'UPDATEFIELD'],   // ORS.22
        ['DWGPROPS', Lang::t('toolbar.dwgprops'), 'DWGPROPS'],   // ORS.22
        ['REDLINE', Lang::t('input.cmd.annotate.redline'), 'RDL'],   // 0.8 EG.19: a MarkupCraft redline package → revision clouds and a log
        ['REVIEWLINK', Lang::t('rlink.toolbar'), 'REVIEWLINK'],   // MW.961 (reviewlink-cmd.js)
        ['REVNOTES', Lang::t('rnote.toolbar'), 'REVNOTES'],   // MW.1338 (reviewnotes-cmd.js): the Review notes panel
    ],
    'Blocks' => [   // i18n-ignore (the group's key in $__tools, not shown)
        ['BEDIT', Lang::t('toolbar.bedit'), 'BE'],
        ['BCONSTRUCTION', Lang::t('input.cmd.blocks.bconstruction'), 'BCONS'],   // 0.12 ORS2.9 (bconstruct-cmd.js)
        ['ATTDEF', Lang::t('toolbar.attdef'), 'ATT'],
        ['BURST', Lang::t('toolbar.burst'), 'BURST'],   // ORS.12 (cleanup-tools-cmd.js)
        ['NCOPY', Lang::t('toolbar.ncopy'), 'NCOPY'],   // ORS.12
        ['COUNT', Lang::t('toolbar.count'), 'COUNT'],
        ['BOMZONE', Lang::t('input.cmd.blocks.bomzone'), 'BOMZONE'],   // 0.9.1: live bills of materials by zone (bomzones-cmd.js)
        ['BOMTABLE', Lang::t('input.cmd.blocks.bomtable'), 'BOM'],
        ['BOMEDIT', Lang::t('input.cmd.blocks.bomedit'), 'BOMEDIT'],
        ['BOMUPDATE', Lang::t('input.cmd.blocks.bomupdate'), 'BOMUPDATE'],
        ['CREDITS', Lang::t('input.cmd.blocks.credits'), 'CREDITS'],   // FX.750: had no button anywhere (ribbon-only); the Library credits table
        ['BOMEXPORT', Lang::t('input.cmd.blocks.bomexport'), 'BOMEXPORT'],
        ['XATTACH', Lang::t('toolbar.xattach'), 'XA'],
        ['XREFPANEL', Lang::t('toolbar.xref'), 'LINKS'],   // 0.14 MW.242: the Linked drawings panel (xref-panel.js); XREF is typed
        ['DELBLOCKS', Lang::t('toolbar.delblocks'), 'DELBLOCKS'],
        ['BLOCKSPALETTE', Lang::t('toolbar.blockspalette'), 'BLOCKSPAL'],   // ORS.23 (blocks-panel.js)
        ['CONTENT', Lang::t('content.title'), 'ADC'],   // content-ui.js: blocks, layers and styles from another drawing
        ['TOOLPALETTES', Lang::t('toolpal.title'), 'TP'],   // 0.14 MW.238 (toolpalettes-ui.js)
        ['BCONVERT', Lang::t('toolbar.bconvert'), 'BCONVERT'],   // ORS.24 (smartblocks-cmd.js)
        ['BSEARCH', Lang::t('toolbar.bsearch'), 'BSEARCH'],   // ORS.24
        ['BREPLACE', Lang::t('toolbar.breplace'), 'BREPLACE'],   // ORS.24
        ['PASTEBLOCK', Lang::t('toolbar.pasteblock'), 'PASTEBLOCK'],   // ORS.9 (draft-small-cmd.js)
        ['BLOCKREPLACE', Lang::t('toolbar.blockreplace'), 'BLOCKREPLACE'],   // ORS.9
        ['MINSERT', Lang::t('toolbar.minsert'), 'MINSERT'],   // ORS.9
        ['EATTEDIT', Lang::t('toolbar.eattedit'), 'EATTEDIT'],   // 0.6 DF.5
        ['BATTMAN', Lang::t('toolbar.battman'), 'BATTMAN'],
        ['TAGS', Lang::t('input.cmd.blocks.tags'), 'TAGS'],   // 0.8 SU.915: block attributes as tags that feed schedules
        ['DATAEXTRACTION', Lang::t('toolbar.dataextraction'), 'DX'],   // ORS.11 (dataextract-cmd.js)
        ['COUNTTABLE', Lang::t('toolbar.counttable'), 'COUNTTABLE'],   // ORS.11
        ['DIAGRAM', Lang::t('input.cmd.blocks.diagram'), 'DIAGRAM'],   // 0.8 SU.883
        ['GDSIN', Lang::t('input.cmd.blocks.gds'), 'GDS'],   // 0.8 SU.752
        ['OLELIST', Lang::t('input.cmd.blocks.ole'), 'OLES'],   // 0.8 D7.23: OLE objects a drawing carries (ole-cmd.js)
        ['REFEDIT', Lang::t('toolbar.refedit'), 'REFEDIT'],
        ['EXPORTPOINTS', Lang::t('toolbar.exportpoints'), 'EXPPTS'],   // 0.6 DF.7
    ],
    'View' => [   // i18n-ignore (the group's key in $__tools, not shown)
        ['DIST', Lang::t('toolbar.measure'), 'DI'],
        ['AREA', Lang::t('toolbar.area'), 'AA'],
        ['MEASUREGEOM', Lang::t('toolbar.measuregeom'), 'MEA'],
        ['FILL', Lang::t('toolbar.fill'), 'FILL'],   // ORS2.6 (fillmode-cmd.js)
        ['ISODRAFT', Lang::t('toolbar.isodraft'), 'ISODRAFT'],   // ORS.10 (isodraft-cmd.js)
        ['ISOPLANE', Lang::t('toolbar.isoplane'), 'ISOPLANE'],   // ORS.10
        ['MASSPROP', Lang::t('toolbar.massprop'), 'MASSPROP'],   // ORS.13 (region2d-cmd.js)
        ['XDLIST', Lang::t('toolbar.xdlist'), 'XDL'],   // ORS2.11 (xdata-cmd.js)
        ['XDATA', Lang::t('toolbar.xdata'), 'XDATA'],
        ['REGAPP', Lang::t('toolbar.regapp'), 'REGAPP'],
        ['ISOLATEOBJECTS', Lang::t('toolbar.isolateobjects'), 'ISOLATE'],   // ORS.5 (objhide-cmd.js)
        ['HIDEOBJECTS', Lang::t('toolbar.hideobjects'), 'HIDEOBJECTS'],
        ['UNISOLATEOBJECTS', Lang::t('toolbar.unisolateobjects'), 'UNISOLATE'],
        ['LAYLOCKFADE', Lang::t('toolbar.laylockfade'), 'LAYLOCKFADE'],
        ['EDITFADE', Lang::t('toolbar.editfade'), 'EDITFADE'],   // MW.90 (inside-rest-cmd.js)   // ORS.28 (lockedlayers-cmd.js)
        ['LAYERSTATE', Lang::t('toolbar.layerstate'), 'LAS'],   // ORS3.8 (layerstates-cmd.js)
        ['SPLIT 2V', Lang::t('toolbar.split.2v'), 'SPLIT'],
        ['SPLIT 2H', Lang::t('toolbar.split.2h'), 'SPLIT'],
        ['SPLIT 4', Lang::t('toolbar.split.4'), 'SPLIT'],
        ['SPLIT SI', Lang::t('toolbar.split.1'), 'SPLIT'],
        // a turned view (0.5 DR.8): UCS Z ∓90, which turns the view with it (as UCSFOLLOW 1); nothing in the drawing moves
        ['UCS', Lang::t('toolbar.ucs'), 'UCS'],   // 0.9 D9.5: the UCS commands were only on the command line
        // i18n-ignore: command name (words-11)
        ['UCS OB', Lang::t('toolbar.ucs.object'), 'UCS'],
        ['UCS W', Lang::t('toolbar.ucs.world'), 'UCS'],
        ['UCSMAN', Lang::t('toolbar.ucsman'), 'UCSMAN'],   // MW.1203: the UCS manager, after the UCS entries
        ['TURNLEFT', Lang::t('toolbar.turn.left'), 'TURNLEFT'],
        ['TURNRIGHT', Lang::t('toolbar.turn.right'), 'TURNRIGHT'],
        ['TURNWORLD', Lang::t('toolbar.turn.world'), 'TURNWORLD'],
        ['COMPARESETTINGS', Lang::t('toolbar.compare'), 'CMPSET'],   // 0.5 WL.12
        ['HISTORY', Lang::t('toolbar.history'), 'HIST'],   // 0.7 D7.31
        ['MAPLAYERS', Lang::t('toolbar.maplayers'), 'ML'],   // 0.5 SG.3
        ['AUTOSHEET', Lang::t('input.cmd.view.autosheet'), 'ASH'],   // 0.8 EG.56: put the views on sheets at a scale that fits
        ['POINTCLOUDATTACH', Lang::t('toolbar.pcattach'), 'PCATTACH'],   // 0.5 SG.1
        ['POINTCLOUD', Lang::t('toolbar.pointcloud'), 'PC'],
        ['LINKVIEWS', Lang::t('toolbar.linkviews'), 'LINKVIEWS'],
        ['TOUCHCROSSHAIR', Lang::t('toolbar.touchcrosshair'), 'TCX'],   // ORS.20: the offset crosshair for fingers (touch-crosshair-cmd.js)
        ['MODELBG', Lang::t('toolbar.modelbg'), 'MBG'],   // PLAN2D.7: the model space background color (drawaids-cmd.js)
        ['ORIGINMARK', Lang::t('toolbar.originmark'), 'OMK'],   // PLAN2D.7: a marker at the drawing's 0,0 (drawaids-cmd.js)
        ['WHOHAS', Lang::t('toolbar.whohas'), 'WHOHAS'],   // ORS.27: who has a drawing open (drawing-lock-cmd.js); here, since File has no More menu
        ['ETRANSMIT', Lang::t('toolbar.etransmit'), 'ETRANSMIT'],   // ORS2.1: pack the drawing with what it uses into one zip (etransmit-cmd.js)
        ['SVGOUT', Lang::t('toolbar.svgout'), 'SVGOUT'],   // FX.1270: the selection, layout or drawing as an SVG picture (svgout-cmd.js)
        ['AIOUT', Lang::t('toolbar.aiout'), 'AIOUT'],   // FX.1270: the same as a layered PDF-compatible .ai file
        ['WMFOUT', Lang::t('toolbar.wmfout'), 'WMFOUT'],   // MW.1326: the selected objects as a Windows metafile (wmfout-cmd.js)
        ['PSDOUT', Lang::t('toolbar.psdout'), 'PSDOUT'],   // MW.1344: the picked pictures (or all) as a layered picture file (psd-cad.js)
        ['PREVIEWFILE', Lang::t('toolbar.previewfile'), 'PREVIEWFILE'],   // ORS.19 step 1: look at the pictures saved in DWG / DXF files (thumbnail-cmd.js)
        ['GISIMPORT', Lang::t('toolbar.gisimport'), 'GISIMPORT'],   // ORS2.3: bring a shapefile or GeoJSON file in (gis-import-cmd.js)
        ['AUDIT', Lang::t('toolbar.audit'), 'AUDIT'],   // ORS.14: check and repair the drawing (audit-cmd.js); here, since File has no More menu
        ['CHECKSTANDARDS', Lang::t('stds.toolbar.check'), 'CHECKSTANDARDS'],   // MW.240: the drawing against a standards file (standards-cmd.js)
        ['STANDARDS', Lang::t('stds.title'), 'STANDARDS'],   // MW.240: save, attach and detach standards files
        ['REVIEWCHANGES', Lang::t('rev.toolbar'), 'REVIEWCHANGES'],   // MW.449: review rules on what changed between two drawings (review-cmd.js)
        ['RECOVER', Lang::t('toolbar.recover'), 'RECOVER'],   // ORS.14: open a damaged file
        ['CLOSEALL', Lang::t('toolbar.closeall'), 'CLOSEALL'],   // MW.1215: every open drawing (here, since File has no More menu)
        ...($__3dUrl ? [['OPENIN3D', Lang::t('toolbar.open3d', ['app' => $__3dApp['name']]), 'OPENIN3D']] : []),
        // customizing (session cad-lisp): here, since a File "More" would push the toolbar to three rows at 1440 px
        ['APPLOAD', Lang::t('toolbar.appload'), 'AP'],
        ['SCRIPT', Lang::t('toolbar.script'), 'SCRIPT'],   // s-2849: run a .scr command script (script-cmd.js)
        ['ALIASEDIT', Lang::t('toolbar.aliasedit'), 'ALIASEDIT'],
        ['LISPEDIT', Lang::t('toolbar.lispedit'), 'VLIDE'],   // ORS.31 (lispedit-ui.js)
        ['SHORTCUTS', Lang::t('toolbar.shortcuts'), 'KEYS'],   // 0.5 WL.18
        ['OPTIONKEYS', Lang::t('input.cmd.tools.optionkeys'), 'OPTKEYS'],   // FX.750: had no button anywhere (ribbon-only); OPT.1 option letters
        ['LASER', Lang::t('toolbar.laser'), 'LASER'],   // 0.7 SU.772: the Laser panel (laser-cad.js)
        ['BOXJOINT', Lang::t('toolbar.boxjoint'), 'BOXJOINT'],   // MW.241 (boxjoint-cmd.js)
        ['FLOORS', Lang::t('plan2d.toolbar.floors'), 'FLR'],   // 0.9 PLAN2D.3: stacked floors (floors-ui.js)
        ['CLASSES', Lang::t('sx.classes.toolbar'), 'CLS'],   // 0.8 SU.912: the Classes panel (classes-ui.js)
        ['DOCUMENTS', Lang::t('sx.vault.toolbar'), 'DOCS'],   // 0.8 SU.1058: the Documents panel (vault-ui.js)
    ],
    // the wall tools not on the toolbar itself: [command, label, what to type, the drawing in the CadCraft icon set, the Bootstrap icon until it loads]
    'Walls' => [   // i18n-ignore (the group's key in $__tools, not shown)
        ['WALLROT', Lang::t('input.cmd.wall.rectrot'), 'WALLROT', 'wallrectrot', 'diamond'],
        ['WALLPOLY', Lang::t('input.cmd.wall.polygon'), 'WP', 'wallpoly', 'hexagon'],
        ['WALLARC', Lang::t('input.cmd.wall.arccentre'), 'WARC', 'wallarcc', 'circle-half'],
        ['WALLTAN', Lang::t('input.cmd.wall.arctangent'), 'WALLTAN', 'walltan', 'bezier'],
        ['WALLPICK', Lang::t('input.cmd.wall.pick'), 'WALLPICK', 'wallpick', 'cursor'],
        ['WALLTRACE', Lang::t('input.cmd.wall.trace'), 'WALLTRACE', 'walltrace', 'magic'],
        ['WALLSPLITGAP', Lang::t('input.cmd.wall.splitgap'), 'WALLSPLITGAP', 'wallsplitgap', 'distribute-horizontal'],
        ['WALLDELSEG', Lang::t('input.cmd.wall.delsegment'), 'WALLDELSEG', 'walldelseg', 'eraser'],
        ['WALLREJOIN', Lang::t('input.cmd.wall.connect'), 'WALLREJOIN', 'walljoin', 'link'],
        ['WALLJOIN', Lang::t('input.cmd.wall.corner'), 'WJ', 'wallcorner', 'bounding-box-circles'],   // FX.530
        ['WALLDIM', Lang::t('input.cmd.wall.editdim'), 'WALLDIM', 'walleditdim', 'arrow-left-right'],
        ['WALLSTRETCH', Lang::t('input.cmd.wall.boxstretch'), 'WALLSTRETCH', 'wallbox', 'bounding-box'],
        ['WALLHOLD', Lang::t('input.cmd.wall.alignlock'), 'WALLHOLD', 'wallalignlock', 'lock'],
        ['WALLHOLDDIM', Lang::t('input.cmd.wall.lockdim'), 'WALLHOLDDIM', 'walllockdim', 'lock-fill'],
        ['WALLGRID', Lang::t('input.cmd.wall.gridlock'), 'WALLGRID', 'grid', 'grid-3x3'],
        ['WALLUNHOLD', Lang::t('input.cmd.wall.unlock'), 'WALLUNHOLD', '', 'unlock'],
        ['WALLHOLDS', Lang::t('input.cmd.wall.locks'), 'WALLHOLDS', 'checklist', 'list-check'],
        ['WALLJOINSTYLE', Lang::t('input.cmd.wall.joinstyle'), 'WALLJOINSTYLE', 'walljoinstyle', 'bounding-box-circles'],   // 0.9 WT.5
        ['WALLDISJOIN', Lang::t('input.cmd.wall.disallow'), 'WALLDISJOIN', 'walldisjoin', 'slash-circle'],
        ['WALLJOINS', Lang::t('input.cmd.wall.joins'), 'WALLJOINS', 'walljoinsw', 'link-45deg'],
    ],
    'Sheets' => [   // i18n-ignore (the group's key in $__tools, not shown)
        ['VPCLIP', Lang::t('toolbar.vpclip'), 'VPCLIP'],   // ORS.16 (vpclip-cmd.js)
        ['VPHIDE', Lang::t('toolbar.vphide'), 'VPHIDE'],   // MW.306 (vphide-cmd.js)
        ['VPSHOW', Lang::t('toolbar.vpshow'), 'VPSHOW'],   // MW.306
        ['MAKEVIEWPORT', Lang::t('toolbar.makeviewport'), 'MKVP'],   // 0.12 PLAN2D.9 (makeviewport-cmd.js)
        ['PAGESETUP', Lang::t('toolbar.pagesetup'), 'PSETUP'],   // 0.12 ORS3.1 (pagesetup-ui.js)
        ['PLOTSTYLES', Lang::t('toolbar.plotstyles'), 'PSTABLES'],   // 0.12 DC.14 / ORS3.2 (plotstyle-ui.js)
    ],
    'Modify' => [   // i18n-ignore (the group's key in $__tools, not shown)
        ['ARRAY', Lang::t('toolbar.array'), 'AR'],
        ['ARRAYPATH', Lang::t('toolbar.arrays.path'), 'ARRAYPATH'],   // ORS.2 (arrays-cmd.js)
        ['ARRAYEDIT', Lang::t('toolbar.arrays.edit'), 'ARRAYEDIT'],
        ['ARRAYCLOSE', Lang::t('toolbar.arrays.close'), 'ARRAYCLOSE'],
        ['TWEEN', Lang::t('toolbar.tween'), 'TW'],   // 0.12 DC.131 (tween-cmd.js)
        ['ARRAYASSOCIATIVITY', Lang::t('toolbar.arrays.assoc'), 'ARRAYASSOCIATIVITY'],
        ['HATCHGENERATEBOUNDARY', Lang::t('toolbar.hatchgb'), 'HGB'],   // ORS.29 (hatch-extras-cmd.js)
        ['JOIN', Lang::t('toolbar.join'), 'J'],
        ['MATCHPROP', Lang::t('toolbar.matchprop.long'), 'MA'],
        ['BREAK', Lang::t('toolbar.break'), 'BR'],
        ['MLEDIT', Lang::t('toolbar.mledit'), 'MLEDIT'],   // mledit-cmd.js
        ['LENGTHEN', Lang::t('toolbar.lengthen'), 'LEN'],
        ['OVERKILL', Lang::t('toolbar.overkill'), 'OVERKILL'],   // ORS.3 (overkill-cmd.js)
        ['CLEANUP', Lang::t('toolbar.geomclean'), 'CLEANUP'],   // MW.25 (geomclean-cmd.js)
        ['DRAWORDER', Lang::t('toolbar.draworder'), 'DRAWORDER'],   // ORS.4 (draworder-cmd.js)
        ['TEXTTOFRONT', Lang::t('toolbar.texttofront'), 'TEXTTOFRONT'],
        ['HATCHTOBACK', Lang::t('toolbar.hatchtoback'), 'HATCHTOBACK'],
        ['FLATTEN', Lang::t('toolbar.flatten'), 'FLATTEN'],   // ORS.12 (cleanup-tools-cmd.js)
        ['ALIGN', Lang::t('toolbar.align'), 'AL'],   // 0.6 DF.2
        ['ALIGNPANEL', Lang::t('toolbar.alignpanel'), 'ALP'],
        ['BESTFIT', Lang::t('toolbar.bestfit'), 'BFIT'],   // MW.853
        ['CHSPACE', Lang::t('toolbar.chspace'), 'CHSPACE'],   // ORS.9 (draft-small-cmd.js)
        ['EXTRIM', Lang::t('toolbar.extrim'), 'EXTRIM'],   // ORS.30 (edit-depth-cmd.js)
        ['OFFSETGAPTYPE', Lang::t('toolbar.offsetgaptype'), 'OFFSETGAPTYPE'],   // ORS.30
        ['GROUP', Lang::t('toolbar.group'), 'G'],   // ORS.8 (groups-cmd.js)
        ['UNGROUP', Lang::t('toolbar.ungroup'), 'UNGROUP'],   // ORS.8
        ['GROUPEDIT', Lang::t('toolbar.groupedit'), 'GROUPEDIT'],   // ORS.8
        ['PICKSTYLE', Lang::t('toolbar.pickstyle'), 'PICKSTYLE'],   // ORS.8
    ],
];
// 0.9.1 (FX.155): a small drawing for each way to draw an arc or circle (start / centre / end marked, as the classic drafting menus do). 20 x 20, stroke and fill from the page's colours.
$__ico = static function (string $body): string { return '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">' . $body . '</svg>'; };
$__d = static fn (float $x, float $y, float $r = 1.4): string => '<circle cx="' . $x . '" cy="' . $y . '" r="' . $r . '" fill="currentColor" stroke="none"/>';
$__l = static fn (string $path): string => '<path d="' . $path . '" stroke-width="1" stroke-dasharray="1.6 1.6" opacity=".7"/>';
$__arc = '<path d="M3 17A14 14 0 0 1 17 3" stroke-width="1.8"/>';
$__splitIcons = [
    'ARC 3P'  => $__ico($__arc . $__d(3, 17) . $__d(12.9, 12.9) . $__d(17, 3)),
        // i18n-ignore-start: command names the toolbar runs, not words (words-11)
    'ARC SCE' => $__ico($__arc . $__l('M3 3V17M3 3H17') . $__d(3, 17, 2.2) . $__d(3, 3) . $__d(17, 3)),
    'ARC SCA' => $__ico($__arc . $__l('M3 3V17') . '<path d="M3 8A5 5 0 0 0 8 3" stroke-width="1"/>' . $__d(3, 17, 2.2) . $__d(3, 3)),
    'ARC SCL' => $__ico($__arc . $__l('M3 3V17M3 17L17 3') . $__d(3, 17, 2.2) . $__d(3, 3)),
    'ARC SEA' => $__ico($__arc . $__l('M3 17L17 3') . '<path d="M8 17A5 5 0 0 0 6.5 13.5" stroke-width="1"/>' . $__d(3, 17, 2.2) . $__d(17, 3)),
    'ARC SED' => $__ico($__arc . $__l('M3 17H12') . '<path d="M10.5 15.5L12.5 17L10.5 18.5" stroke-width="1.2"/>' . $__d(3, 17, 2.2) . $__d(17, 3)),
    'ARC SER' => $__ico($__arc . $__l('M3 3L12.9 12.9') . $__d(3, 17, 2.2) . $__d(17, 3)),
    'ARC CSE' => $__ico($__arc . $__l('M3 3V17M3 3H17') . $__d(3, 3, 2.2) . $__d(3, 17) . $__d(17, 3)),
    'ARC CSA' => $__ico($__arc . $__l('M3 3V17') . '<path d="M3 8A5 5 0 0 0 8 3" stroke-width="1"/>' . $__d(3, 3, 2.2) . $__d(3, 17)),
    'ARC CSL' => $__ico($__arc . $__l('M3 3V17M3 17L17 3') . $__d(3, 3, 2.2) . $__d(3, 17)),
    'ARC CON' => $__ico('<path d="M3 19.5V17" stroke-width="1.8"/>' . $__arc . $__d(3, 17, 2)),
        // i18n-ignore-end
    'CIRCLE T'   => $__ico('<circle cx="10" cy="10" r="5" stroke-width="1.8"/><path d="M1 5H19M5 1V19" stroke-width="1"/>'),
    'CIRCLE TTT' => $__ico('<path d="M10 1.5L18.5 17H1.5Z" stroke-width="1"/><circle cx="10" cy="12" r="4.4" stroke-width="1.8"/>'),
];
// 0.9.1 (FX.155): the toolbar's Arc and Circle buttons each carry a drop-down of their ways to draw (they sat only under Draw › More)
$__splits = ['Draw' => ['ARC' => [], 'CIRCLE' => []]]; $__inSplit = ['Draw' => []];   // i18n-ignore: group id
// i18n-ignore: array key naming the Draw group, not shown (words-11)
foreach ($__more['Draw'] as $__m) {
    $__w = explode(' ', $__m[0], 2)[0];
    // i18n-ignore: array key naming the Draw group, not shown (words-11)
    if (isset($__splits['Draw'][$__w]) && str_contains($__m[0], ' ')) { $__splits['Draw'][$__w][] = $__m; $__inSplit['Draw'][$__m[0]] = true; }
}

?>
<main id="main" class="cc" data-cadcraft
      data-pdf-worker="<?= e($__manifest['pdfWorker'] ?? '') ?>"
      data-pdf-cmaps="<?= e($__manifest['pdfCmaps'] ?? '') ?>"
      data-pdf-fonts="<?= e($__manifest['pdfFonts'] ?? '') ?>"
      data-pdf-wasm="<?= e($__manifest['pdfWasm'] ?? '') ?>"
      data-pdf-icc="<?= e($__manifest['pdfIcc'] ?? '') ?>"<?php if ($__3dUrl): ?> data-open3d-url="<?= e($__3dUrl) ?>" data-open3d-app="<?= e($__3dApp['name']) ?>"<?php endif; ?><?php if ($__bimUrl): ?> data-bim-url="<?= e($__bimUrl) ?>"<?php endif; ?>>
  <h1 class="visually-hidden"><?= Lang::e('ui.h1', ['app' => $app['name']]) ?></h1>

  <div class="cc-tools" role="toolbar" aria-label="<?= Lang::e('ui.tools') ?>">
    <?php $__tools = array_merge(array_flip(['File', 'Edit', 'View']), $__tools); // ORS4 menu (owner 2026-11-27): File first, then Edit and View; each group keeps its key ?>
    <?php foreach ($__tools as $__group => $__items): ?>
      <?php $__glabel = Lang::t('toolbar.group.' . strtolower($__group)); ?>
      <div class="cc-tool-group" role="group" data-tb-key="<?= e($__group) ?>" data-words="toolbar.group.<?= e(strtolower($__group)) ?>" aria-label="<?= e($__glabel) ?>">
        <span class="cc-tool-label" aria-hidden="true"><?= e($__glabel) ?></span>
        <div class="cc-tool-row">
          <?php foreach ($__items as $__it): [$__cmd, $__icon, $__label, $__title] = $__it; $__cc = $__it[4] ?? ''; /* the tool's drawing in the CadCraft icon set (wall tools) */ ?>
            <?php $__sp = $__splits[$__group][$__cmd] ?? []; /* 0.9.1: Arc and Circle carry a drop-down of their ways to draw, next to the button */ ?>
            <?php if ($__sp): ?><div class="cc-split" data-split="<?= e($__cmd) ?>"><?php endif; ?>
            <button type="button" class="cc-tool" data-cmd="<?= e($__cmd) ?>" title="<?= e($__title) ?>">
              <i class="bi bi-<?= e($__icon) ?>" aria-hidden="true"<?php if ($__cc): ?> data-ccic="<?= e($__cc) ?>"<?php endif; ?>></i><span><?= e($__label) ?></span>
            </button>
            <?php if ($__sp): ?>
              <details class="cc-menu cc-split-menu" data-split-menu="<?= e($__cmd) ?>">
                <summary class="cc-tool cc-split-arrow" title="<?= Lang::e('toolbar.split.more', ['tool' => $__label]) ?>" aria-label="<?= Lang::e('toolbar.split.more', ['tool' => $__label]) ?>"><i class="bi bi-caret-down-fill" aria-hidden="true"></i></summary>
                <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('toolbar.split.more', ['tool' => $__label]) ?>">
                  <?php foreach ($__sp as [$__scmd, $__slabel, $__skey]): ?>
                    <button type="button" role="menuitem" data-cmd="<?= e($__scmd) ?>"><span class="cc-menu-lab"><span class="cc-menu-ico" aria-hidden="true"><?= $__splitIcons[$__scmd] ?? '' ?></span><?= e($__slabel) ?></span> <kbd><?= e($__skey) ?></kbd></button>
                  <?php endforeach; ?>
                </div>
              </details>
            </div><?php endif; ?>
          <?php endforeach; ?>
          <?php if (!empty($__more[$__group])): ?>
            <details class="cc-menu" data-group-menu="<?= e($__group) ?>">
              <summary class="cc-tool" title="<?= Lang::e('toolbar.more.title', ['group' => $__glabel]) ?>"><i class="bi bi-three-dots" aria-hidden="true"></i><span><?= Lang::e('toolbar.more') ?></span></summary>
              <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('toolbar.more.title', ['group' => $__glabel]) ?>">
                <?php foreach ($__more[$__group] as $__m): [$__cmd, $__label, $__key] = $__m; ?>
                  <?php if (isset($__inSplit[$__group][$__cmd])) continue; ?>
                  <?php if (!empty($__m[4])): /* a wall tool: its icon beside its name */ ?>
                  <button type="button" role="menuitem" data-cmd="<?= e($__cmd) ?>"><span class="cc-menu-lab"><span class="cc-menu-ico" aria-hidden="true"><i class="bi bi-<?= e($__m[4]) ?>"<?php if (!empty($__m[3])): ?> data-ccic="<?= e($__m[3]) ?>"<?php endif; ?>></i></span><?= e($__label) ?></span> <kbd><?= e($__key) ?></kbd></button>
                  <?php else: ?>
                  <button type="button" role="menuitem" data-cmd="<?= e($__cmd) ?>"><?= e($__label) ?> <kbd><?= e($__key) ?></kbd></button>
                  <?php endif; ?>
                <?php endforeach; ?>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'Edit'): /* i18n-ignore: group id */ ?>
            <details class="cc-menu" data-edit-menu>
              <summary class="cc-tool" title="<?= Lang::e('ui.more_editing_cut_paste') ?>"><i class="bi bi-three-dots" aria-hidden="true"></i><span><?= Lang::e('ui.more') ?></span></summary>
              <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('ui.more_editing') ?>">
                <button type="button" role="menuitem" data-cmd="CUTCLIP"><?= Lang::e('ui.cut') ?> <kbd>Ctrl+X</kbd></button>
                <button type="button" role="menuitem" data-cmd="COPYCLIP"><?= Lang::e('ui.copy') ?> <kbd>Ctrl+C</kbd></button>
                <button type="button" role="menuitem" data-cmd="CUTBASE"><?= Lang::e('ui.cut_base') ?> <kbd>CUTBASE</kbd></button><?php /* i18n-ignore: a command name */ ?>
                <button type="button" role="menuitem" data-cmd="PASTECLIP"><?= Lang::e('ui.paste') ?> <kbd>Ctrl+V</kbd></button>
                <button type="button" role="menuitem" data-cmd="PASTEORIG"><?= Lang::e('ui.paste_place') ?> <kbd>Ctrl+Shift+V</kbd></button>
                <button type="button" role="menuitem" data-paste-picture><?= Lang::e('ui.paste_picture') ?></button><?php /* 0.6 DF.6: from the system clipboard */ ?>
                <button type="button" role="menuitem" data-cmd="PASTEAREA"><?= Lang::e('ui.paste_area') ?></button><?php /* 0.8 D8.15: an area copied in MarkupCraft, at its true size */ ?>
                <button type="button" role="menuitem" data-cmd="PASTESPEC"><?= Lang::e('ui.paste_special') ?></button><?php /* MW.1206: pick which form of the system clipboard to paste */ ?>
                <button type="button" role="menuitem" data-cmd="DUPLICATE"><?= Lang::e('ui.duplicate_move') ?> <kbd>Ctrl+D</kbd></button>
                <button type="button" role="menuitem" data-cmd="ERASE"><?= Lang::e('ui.delete') ?> <kbd>Delete</kbd></button>
                <hr>
                <button type="button" role="menuitem" data-cmd="SELECTALL"><?= Lang::e('ui.select_all') ?> <kbd>Ctrl+A</kbd></button>
                <button type="button" role="menuitem" data-cmd="DESELECT"><?= Lang::e('ui.select_none') ?> <kbd>Esc</kbd></button>
                <button type="button" role="menuitem" data-cmd="QSELECT"><?= Lang::e('toolbar.qselect') ?> <kbd>QS</kbd></button><?php /* i18n-ignore: a command alias */ ?>
                <button type="button" role="menuitem" data-cmd="SELECTIONSET"><?= Lang::e('ui.selection_sets') ?> <kbd>NAMEDSEL</kbd></button><?php /* i18n-ignore: a command alias */ ?>
                <button type="button" role="menuitem" data-cmd="SELECTSIMILAR"><?= Lang::e('toolbar.similar') ?> <kbd>SIM</kbd></button><?php /* i18n-ignore: a command alias */ ?>
                <?php /* ORS2.8: the one-word select commands */ foreach (['SELLINE', 'SELCRV', 'SELARC', 'SELCIRCLE', 'SELPOLY', 'SELHATCH', 'SELBLOCK', 'SELPOINT', 'SELDIM', 'SELTEXT', 'SELCOLOR', 'SELLAYER', 'SELDUP', 'SELALL', 'SELNONE', 'SELINVERT', 'SELLAST', 'SELPREV'] as $__sw): ?>
                <button type="button" role="menuitem" data-cmd="<?= $__sw ?>"><?= Lang::e('toolbar.' . strtolower($__sw)) ?> <kbd><?= $__sw ?></kbd></button>
                <?php endforeach; ?>
                <button type="button" role="menuitem" data-cmd="FIND"><?= Lang::e('toolbar.find') ?> <kbd>FIND</kbd></button><?php /* i18n-ignore: a command alias */ ?>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'Parametric'): /* i18n-ignore: group id */ ?>
            <details class="cc-menu" data-param-menu>
              <summary class="cc-tool" title="<?= Lang::e('ui.more_constraints_dimensional_constraints') ?>"><i class="bi bi-three-dots" aria-hidden="true"></i><span><?= Lang::e('ui.more') ?></span></summary>
              <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('ui.more_constraints') ?>">
                <button type="button" role="menuitem" data-cmd="GCHORIZONTAL"><?= Lang::e('ui.horizontal') ?></button>
                <button type="button" role="menuitem" data-cmd="GCVERTICAL"><?= Lang::e('ui.vertical') ?></button>
                <button type="button" role="menuitem" data-cmd="GCPARALLEL"><?= Lang::e('ui.parallel') ?></button>
                <button type="button" role="menuitem" data-cmd="GCPERPENDICULAR"><?= Lang::e('ui.perpendicular') ?></button>
                <button type="button" role="menuitem" data-cmd="GCCOINCIDENT"><?= Lang::e('ui.coincident') ?></button>
                <button type="button" role="menuitem" data-cmd="GCTANGENT"><?= Lang::e('ui.tangent') ?></button>
                <button type="button" role="menuitem" data-cmd="GCEQUAL"><?= Lang::e('ui.equal') ?></button>
                <button type="button" role="menuitem" data-cmd="GCFIX"><?= Lang::e('ui.fix') ?></button>
                <button type="button" role="menuitem" data-cmd="GCCOLLINEAR"><?= Lang::e('ui.collinear') ?></button>
                <button type="button" role="menuitem" data-cmd="GCCONCENTRIC"><?= Lang::e('ui.concentric') ?></button>
                <button type="button" role="menuitem" data-cmd="GCSYMMETRIC"><?= Lang::e('ui.symmetric') ?></button>
                <hr>
                <button type="button" role="menuitem" data-cmd="DCLINEAR"><?= Lang::e('ui.linear_dimensional') ?></button>
                <button type="button" role="menuitem" data-cmd="DCALIGNED"><?= Lang::e('ui.aligned_dimensional') ?></button>
                <button type="button" role="menuitem" data-cmd="DCANGULAR"><?= Lang::e('ui.angular_dimensional') ?></button>
                <button type="button" role="menuitem" data-cmd="DCRADIUS"><?= Lang::e('ui.radius_dimensional') ?></button>
                <button type="button" role="menuitem" data-cmd="DCDIAMETER"><?= Lang::e('ui.diameter_dimensional') ?></button>
                <button type="button" role="menuitem" data-cmd="DCCONVERT"><?= Lang::e('ui.convert_dimensions') ?></button>
                <hr>
                <button type="button" role="menuitem" data-cmd="DELCONSTRAINT"><?= Lang::e('ui.delete_constraints') ?></button>
                <button type="button" role="menuitem" data-cmd="CONSTRAINTBAR S"><?= Lang::e('ui.show_constraint_bars') ?></button>
                <button type="button" role="menuitem" data-cmd="CONSTRAINTBAR H"><?= Lang::e('ui.hide_constraint_bars') ?></button>
                <button type="button" role="menuitem" data-cmd="DCDISPLAY"><?= Lang::e('ui.show_hide_dimensional_constraints') ?></button>
                <hr>
                <button type="button" role="menuitem" data-cmd="SWBOUT"><?= Lang::e('ui.macro_solidworks_swb') ?></button>
              </div>
            </details>
          <?php endif; ?>
        </div>
      </div>
    <?php endforeach; ?>
    <input type="file" class="visually-hidden" accept=".dwg,.dxf,.lbrn,.lbrn2,.json,.ccsheets,.pln,.pla,.tpl,.bpn,.ccbundle,.zip,.psd,.psb,.las,.laz,.xyz,.pts,.geojson,.gpkg,.shp,.shx,.dbf,.prj,.cpg" multiple tabindex="-1" aria-hidden="true" data-file>
  </div>

  <?php
  // The 3D group: ws3d.js puts it in the toolbar (after File) when the 3D tab first opens, and shows it only while that
  // tab shows, in place of the 2D-only groups — so the toolbar keeps its rows. Buttons run typed commands (commands3d.js).
  $__tools3d = [
      ['EXTRUDE', 'box-arrow-up', Lang::t('ui.extrude'), Lang::t('ui.extrude_closed_2d_objects')],
      ['PRESSPULL', 'arrows-vertical', Lang::t('ui.presspull'), Lang::t('ui.push_pull_face_solid')],
      ['BOX', 'box', Lang::t('ui.box'), Lang::t('ui.box_two_corners_height')],
      ['CYLINDER', 'database', Lang::t('ui.cylinder'), Lang::t('ui.cylinder_centre_radius_height')],
      ['WEDGE', 'triangle-half', Lang::t('ui.wedge'), Lang::t('ui.wedge_two_corners_height')],
      ['MOVE', 'arrows-move', Lang::t('ui.move'), Lang::t('ui.move_solids_faces_edges')],
      ['COPY', 'copy', Lang::t('ui.copy'), Lang::t('ui.copy_solids_co')],
      ['ROTATE', 'arrow-repeat', Lang::t('ui.rotate'), Lang::t('ui.rotate_solids_ro')],
      ['ERASE', 'eraser', Lang::t('ui.erase'), Lang::t('ui.erase_solids_faces_edges')],
      ['3DORBIT', 'globe', Lang::t('ui.orbit'), Lang::t('ui.3dorbit.title')],
  ];
  ?>
  <template data-tools-3d>
    <div class="cc-tool-group" role="group" aria-label="3D">
      <span class="cc-tool-label" aria-hidden="true">3D</span>
      <div class="cc-tool-row">
        <?php foreach ($__tools3d as [$__cmd, $__icon, $__label, $__title]): ?>
          <button type="button" class="cc-tool" data-cmd="<?= e($__cmd) ?>" title="<?= e($__title) ?>">
            <i class="bi bi-<?= e($__icon) ?>" aria-hidden="true"></i><span><?= e($__label) ?></span>
          </button>
        <?php endforeach; ?>
        <details class="cc-menu" data-bool3d-menu>
          <summary class="cc-tool" title="<?= Lang::e('toolbar.bool.title') ?>"><i class="bi bi-intersect" aria-hidden="true"></i><span><?= Lang::e('toolbar.bool') ?></span></summary>
          <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('toolbar.bool') ?>">
            <button type="button" role="menuitem" data-cmd="REVOLVE"><?= Lang::e('toolbar.revolve') ?> <kbd>REV</kbd></button><?php /* i18n-ignore: command aliases */ ?>
            <button type="button" role="menuitem" data-cmd="SWEEP"><?= Lang::e('toolbar.sweep') ?> <kbd>SWEEP</kbd></button><?php /* i18n-ignore: command aliases */ ?>
            <hr>
            <button type="button" role="menuitem" data-cmd="UNION"><?= Lang::e('toolbar.bool.union') ?> <kbd>UNI</kbd></button><?php /* i18n-ignore: command aliases */ ?>
            <button type="button" role="menuitem" data-cmd="SUBTRACT"><?= Lang::e('toolbar.bool.subtract') ?> <kbd>SU</kbd></button><?php /* i18n-ignore: command aliases */ ?>
            <button type="button" role="menuitem" data-cmd="INTERSECT"><?= Lang::e('toolbar.bool.intersect') ?> <kbd>IN</kbd></button><?php /* i18n-ignore: command aliases */ ?>
          </div>
        </details>
        <details class="cc-menu" data-view3d-menu>
          <summary class="cc-tool" title="<?= Lang::e('ui.standard_views_perspective_parallel') ?>"><i class="bi bi-badge-3d" aria-hidden="true"></i><span><?= Lang::e('ui.views') ?></span></summary>
          <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('ui.views') ?>">
            <button type="button" role="menuitem" data-cmd="VIEW I"><?= Lang::e('ui.iso') ?></button>
            <button type="button" role="menuitem" data-cmd="VIEW T"><?= Lang::e('ui.top') ?></button>
            <button type="button" role="menuitem" data-cmd="VIEW BO"><?= Lang::e('ui.bottom') ?></button>
            <button type="button" role="menuitem" data-cmd="VIEW F"><?= Lang::e('ui.front') ?></button>
            <button type="button" role="menuitem" data-cmd="VIEW BA"><?= Lang::e('ui.back') ?></button>
            <button type="button" role="menuitem" data-cmd="VIEW L"><?= Lang::e('ui.left') ?></button>
            <button type="button" role="menuitem" data-cmd="VIEW R"><?= Lang::e('ui.right') ?></button>
            <hr>
            <button type="button" role="menuitemradio" aria-checked="true" data-proj="persp" data-cmd="VIEW P"><?= Lang::e('ui.perspective') ?></button>
            <button type="button" role="menuitemradio" aria-checked="false" data-proj="parallel" data-cmd="VIEW PA"><?= Lang::e('ui.parallel') ?></button>
            <hr>
            <button type="button" role="menuitem" data-cmd="VIEW E"><?= Lang::e('ui.zoom_everything') ?></button>
          </div>
        </details>
        <details class="cc-menu" data-style3d-menu>
          <summary class="cc-tool" title="<?= Lang::e('ui.visual_style_shaded_edges') ?>"><i class="bi bi-circle-half" aria-hidden="true"></i><span><?= Lang::e('ui.style') ?></span></summary>
          <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('ui.visual_style') ?>">
            <button type="button" role="menuitemradio" aria-checked="false" data-style-key="shaded" data-cmd="VSCURRENT S"><?= Lang::e('ui.shaded') ?></button>
            <button type="button" role="menuitemradio" aria-checked="true" data-style-key="edges" data-cmd="VSCURRENT E"><?= Lang::e('ui.shaded_edges') ?></button>
            <button type="button" role="menuitemradio" aria-checked="false" data-style-key="hidden" data-cmd="VSCURRENT H"><?= Lang::e('ui.hidden_line') ?></button>
            <button type="button" role="menuitemradio" aria-checked="false" data-style-key="wire" data-cmd="VSCURRENT W"><?= Lang::e('ui.wireframe') ?></button>
            <button type="button" role="menuitemradio" aria-checked="false" data-style-key="xray" data-cmd="VSCURRENT X"><?= Lang::e('ui.x_ray') ?></button>
            <button type="button" role="menuitemradio" aria-checked="false" data-style-key="concept" data-cmd="VSCURRENT C"><?= Lang::e('ui.conceptual') ?></button>
          </div>
        </details>
        <details class="cc-menu" data-export3d-menu>
          <summary class="cc-tool" title="<?= Lang::e('ui.export_3d_model_glb') ?>"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i><span><?= Lang::e('ui.export') ?></span></summary>
          <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('ui.export_3d_model') ?>">
            <button type="button" role="menuitem" data-cmd="GLBOUT"><?= Lang::e('ui.glb_gltf_viewers_web') ?></button>
            <button type="button" role="menuitem" data-cmd="OBJOUT"><?= Lang::e('ui.obj') ?></button>
            <button type="button" role="menuitem" data-cmd="STLOUT"><?= Lang::e('ui.stl_3d_printing_millimeters') ?></button>
          </div>
        </details>
      </div>
    </div>
  </template>

  <aside class="cc-panel cc-left" aria-label="<?= Lang::e('ui.layers_drawing') ?>">
    <section class="cc-sec" data-layers-sec>
      <div class="cc-sec-head">
        <h2 class="cc-h"><?= Lang::e('ui.layers') ?></h2>
        <span class="cc-sec-tools">
          <button type="button" class="cc-linkbtn" data-cmd="LAYER" data-layer-manager title="<?= Lang::e('layermgr.open.title') ?>" aria-label="<?= Lang::e('layermgr.title') ?>"><i class="bi bi-layers-half" aria-hidden="true"></i></button>
          <button type="button" class="cc-linkbtn" data-layer-new title="<?= Lang::e('ui.new_layer') ?>"><i class="bi bi-plus-lg" aria-hidden="true"></i> <?= Lang::e('ui.new_layer') ?></button>
          <details class="cc-menu" data-layer-menu>
            <summary class="cc-linkbtn" title="<?= Lang::e('layers.tools.title') ?>"><i class="bi bi-sliders" aria-hidden="true"></i> <?= Lang::e('layers.tools') ?></summary>
            <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('layers.tools.title') ?>">
              <?php foreach ([['LAYISO', 'layers.tools.iso'], ['LAYUNISO', 'layers.tools.uniso'], ['LAYOFF', 'layers.tools.off'], ['LAYFRZ', 'layers.tools.frz'], ['LAYMCUR', 'layers.tools.mcur'], ['LAYMCH', 'layers.tools.mch'], ['COPYTOLAYER', 'layers.tools.copych'], ['LAYDUP', 'layers.tools.dup'], ['LAYWALK', 'layers.tools.walk'], null, ['LAYERSTATE', 'layerstate.tools'], null, ['LAYON', 'layers.tools.on'], ['LAYTHW', 'layers.tools.thw'], null, ['LAYGROUP N', 'plan2d.tools.group.new'], ['LAYGROUP S', 'plan2d.tools.group.std'], ['LAYGROUP P', 'plan2d.tools.group.prefix'], null, ['LAYMRG', 'layers.tools.mrg'], ['LAYTRANS', 'layers.tools.trans'], ['LAYDEL', 'layers.tools.del'], ['RENAME', 'layers.tools.ren']] as $__lt): ?>
                <?php if (!$__lt): ?><hr><?php continue; endif; ?>
                <button type="button" role="menuitem" data-cmd="<?= e($__lt[0]) ?>"><?= Lang::e($__lt[1]) ?> <kbd><?= e($__lt[0]) ?></kbd></button>
              <?php endforeach; ?>
            </div>
          </details>
        </span>
      </div>
      <form class="cc-layer-form" data-layer-form hidden>
        <label class="visually-hidden" for="cc-layer-name"><?= Lang::e('ui.layer_name') ?></label>
        <input type="text" id="cc-layer-name" class="cc-input" maxlength="255" placeholder="<?= Lang::e('ui.layer_name') ?>" autocomplete="off" data-layer-name>
        <button type="submit" class="btn-plot btn-sm-cc"><?= Lang::e('ui.add') ?></button>
      </form>
      <p class="cc-note cc-vpfrz-note" data-vpfrz-note hidden><?= Lang::e('vp.frz.note') ?></p>
      <input type="search" class="cc-input cc-layer-filter" placeholder="<?= Lang::e('plan2d.layer.filter') ?>" aria-label="<?= Lang::e('plan2d.layer.filter') ?>" autocomplete="off" data-layer-filter>
      <label class="cc-layer-groupline" hidden><span><?= Lang::e('plan2d.group.current') ?></span> <select class="cc-select" data-layer-group-pick></select></label>
      <ul class="cc-layers" data-layer-list></ul>
      <p class="cc-note"><?= Lang::e('ui.filled_dot_current_layer') ?></p>
    </section>
    <?php /* 0.12 PLAN2D.8: the Floors panel, docked under Layers (floors-ui.js) */ ?>
    <section class="cc-sec" data-floors-sec>
      <div class="cc-sec-head">
        <h2 class="cc-h"><?= Lang::e('plan2d.floors.title') ?></h2>
        <button type="button" class="cc-linkbtn" data-floors-add hidden title="<?= Lang::e('plan2d.floors.add.title') ?>"><i class="bi bi-plus-lg" aria-hidden="true"></i> <?= Lang::e('plan2d.floors.add') ?></button>
      </div>
      <div class="cc-cls-body" data-floors-body></div>
    </section>
    <section class="cc-sec" data-blocks-sec>
      <div class="cc-sec-head">
        <h2 class="cc-h"><?= Lang::e('ui.blocks') ?></h2>
        <button type="button" class="cc-linkbtn" data-library title="<?= Lang::e('ui.library_2') ?>"><i class="bi bi-collection" aria-hidden="true"></i> <?= Lang::e('ui.library_2') ?></button>
        <button type="button" class="cc-linkbtn" data-content-open title="<?= Lang::e('content.title') ?>"><i class="bi bi-file-earmark-arrow-down" aria-hidden="true"></i> <?= Lang::e('content.open') ?></button>
      </div>
      <ul class="cc-blocks" data-block-list></ul>
      <p class="cc-note" data-blocks-empty><?= Lang::e('ui.no_blocks_yet_select') ?> <strong><?= Lang::e('ui.make') ?></strong> <?= Lang::e('ui.or_type') ?> <kbd>B</kbd><?= Lang::e('ui.turn_them_into_block') ?> <kbd>I</kbd> <?= Lang::e('ui.then') ?> <kbd>F</kbd> <?= Lang::e('ui.brings_one_another_drawing') ?> <strong><?= Lang::e('ui.library_2') ?></strong> <?= Lang::e('ui.places_library_items') ?></p>
    </section>
    <?php /* 0.14 MW.238: Tool palettes (toolpalettes-ui.js), shown by TOOLPALETTES */ ?>
    <section class="cc-sec" data-toolpal-sec hidden>
      <div class="cc-sec-head">
        <h2 class="cc-h"><?= Lang::e('toolpal.title') ?></h2>
        <button type="button" class="cc-linkbtn" data-tp-import title="<?= Lang::e('toolpal.import.title') ?>"><i class="bi bi-upload" aria-hidden="true"></i> <?= Lang::e('toolpal.import') ?></button>
        <button type="button" class="cc-linkbtn" data-tp-export title="<?= Lang::e('toolpal.export.title') ?>"><i class="bi bi-download" aria-hidden="true"></i> <?= Lang::e('toolpal.export') ?></button>
        <button type="button" class="cc-linkbtn" data-tp-close title="<?= Lang::e('toolpal.close') ?>"><i class="bi bi-eye-slash" aria-hidden="true"></i> <?= Lang::e('toolpal.hide') ?></button>
      </div>
      <div data-tp-body></div>
    </section>
    <section class="cc-sec cc-ss" data-sheetset-sec aria-labelledby="cc-ss-head">
      <div class="cc-sec-head">
        <h2 class="cc-h" id="cc-ss-head"><?= Lang::e('sheetset.h') ?></h2>
        <span class="cc-sec-tools">
          <details class="cc-menu" data-sheetset-menu>
            <summary class="cc-linkbtn" title="<?= Lang::e('sheetset.menu.title') ?>"><i class="bi bi-list-ul" aria-hidden="true"></i> <?= Lang::e('sheetset.menu') ?></summary>
            <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('sheetset.menu.title') ?>">
              <?php foreach ([['open', 'sheetset.m.open'], ['new', 'sheetset.m.new'], null, ['add', 'sheetset.m.add'], ['newsheet', 'sheetset.m.newsheet'], ['subset', 'sheetset.m.subset'], ['rename', 'sheetset.m.rename'], ['remove', 'sheetset.m.remove'], ['move', 'sheetset.m.move'], ['renumber', 'sheetset.m.renumber'], ['numbering', 'sheetset.m.numbering'], ['props', 'sheetset.m.props'], null, ['publish', 'sheetset.m.publish'], ['publishsel', 'sheetset.m.publishsel'], ['publishdwg', 'sx.classes.ss.publishdwg'], ['update', 'sheetset.m.update'], ['list', 'sheetset.m.list'], ['archive', 'sheetset.m.archive'], null, ['views', 'sheetviews.m.views'], ['viewblocks', 'sheetviews.m.blocks'], ['placelabel', 'sheetviews.m.label'], ['placecallout', 'sheetviews.m.callout'], ['refreshviews', 'sheetviews.m.refresh'], ['pageset', 'sheetset.ps.m'], null, ['support', 'support.menu.set'], ['supportreload', 'support.menu.reload'], ['supportask', 'support.menu.ask'], null, ['undo', 'sheetset.m.undo'], ['redo', 'sheetset.m.redo'], ['download', 'sheetset.m.download'], ['close', 'sheetset.m.close']] as $__ss): ?>
                <?php if (!$__ss): ?><hr><?php continue; endif; ?>
                <button type="button" role="menuitem" data-ss="<?= e($__ss[0]) ?>"><?= Lang::e($__ss[1]) ?></button>
              <?php endforeach; ?>
            </div>
          </details>
        </span>
      </div>
      <div data-sheetset-tree></div>
      <p class="cc-note" data-sheetset-foot aria-live="polite" hidden></p>
      <p class="cc-note" data-sheetset-empty><?= Lang::e('sheetset.empty') ?></p>
    </section>
    <?php /* MW.1440: the Linked drawings panel docked in the side panel (xref-panel.js builds the body) */ ?>
    <section class="cc-sec" data-xref-sec aria-labelledby="cc-xrefsec-h">
      <div class="cc-sec-head">
        <h2 class="cc-h" id="cc-xrefsec-h"><?= Lang::e('toolbar.xref') ?></h2>
      </div>
      <div data-xref-holder></div>
    </section>
    <section class="cc-sec">
      <div class="cc-sec-head">
        <h2 class="cc-h"><?= Lang::e('ui.drawing') ?></h2>
        <button type="button" class="cc-linkbtn" data-cmd="SAMPLES" title="<?= Lang::e('toolbar.samples') ?>"><i class="bi bi-journal-richtext" aria-hidden="true"></i> <?= Lang::e('toolbar.samples') ?></button><?php /* 0.6 DF.9 */ ?>
      </div>
      <dl class="cc-dl" data-info></dl>
      <div data-report></div>
    </section>
  </aside>

  <section class="cc-stage" aria-label="<?= Lang::e('ui.drawing_area') ?>" data-stage>
    <nav class="cc-doctabs" data-doctabs hidden aria-label="<?= Lang::e('doctabs.label') ?>"></nav>
    <div class="cc-canvases">
      <canvas class="cc-canvas" data-base aria-hidden="true"></canvas>
      <canvas class="cc-canvas cc-over" data-over aria-label="<?= Lang::e('ui.canvas.aria') ?>"></canvas>
    </div>
    <div class="cc-hint" data-hint>
      <div class="cc-hint-head">
        <p class="cc-hint-h"><?= Lang::e('ui.start_drawing') ?></p>
        <button type="button" class="cc-x cc-hint-close" data-hint-close aria-label="<?= Lang::e('ui.hint.close') ?>" title="<?= Lang::e('ui.hint.close') ?>"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <ul>
        <li><?= Lang::e('ui.type') ?> <kbd>L</kbd> <?= Lang::e('ui.and_press') ?> <kbd>Enter</kbd> <?= Lang::e('ui.line_click_points_type') ?> <kbd>@100,0</kbd><?= Lang::e('ui.press') ?> <kbd>Enter</kbd> <?= Lang::e('ui.to_finish') ?></li>
        <li><kbd>C</kbd> <?= Lang::e('ui.circle_2') ?> <kbd>REC</kbd> <?= Lang::e('ui.rectangle_2') ?> <kbd>TR</kbd> <?= Lang::e('ui.trim_2') ?> <kbd>O</kbd> <?= Lang::e('ui.offset_type') ?> <kbd>HELP</kbd> <?= Lang::e('ui.every_command') ?></li>
        <li><?= Lang::e('ui.wheel_zoom_drag_wheel') ?> <kbd>Enter</kbd>.</li>
        <li><kbd>DLI</kbd> <?= Lang::e('ui.dimensions') ?> <kbd>B</kbd> <?= Lang::e('ui.makes_block') ?> <strong>+</strong> <?= Lang::e('ui.under_drawing_makes_sheet') ?> <kbd>Ctrl</kbd>+<kbd>P</kbd> <?= Lang::e('ui.plots_pdf') ?></li>
        <li><?= Lang::e('ui.drop_dwg_dxf_here') ?></li>
      </ul>
      <p class="cc-hint-tour d-flex flex-wrap gap-2"><button type="button" class="btn-line btn-sm-cc" data-hint-sample><i class="bi bi-lightning-charge" aria-hidden="true"></i> <?= Lang::e('ui.hint.trysample') ?></button><button type="button" class="btn-line btn-sm-cc" data-hint-tour><?= Lang::e('ui.hint.tour') ?></button></p>
      <div data-recent-files data-max="6"></div>
    </div>
    <div class="cc-drop" data-drop hidden><span><i class="bi bi-box-arrow-in-down-right" aria-hidden="true"></i> <?= Lang::e('ui.drop_dwg_dxf_open') ?></span></div>
    <div class="cc-busy" data-busy hidden><span data-busy-text><?= Lang::e('ui.working') ?></span></div>
    <nav class="cc-tabs" aria-label="<?= Lang::e('ui.model_layouts') ?>">
      <div class="cc-tablist" role="tablist" data-tabs></div>
      <button type="button" class="cc-tab-add" data-cmd="LAYOUT" title="<?= Lang::e('ui.new_sheet_layout_title') ?>"><i class="bi bi-plus-lg" aria-hidden="true"></i><span class="visually-hidden"><?= Lang::e('ui.new_sheet') ?></span></button>
    </nav>
  </section>

  <aside class="cc-panel cc-right" aria-label="<?= Lang::e('ui.properties') ?>">
    <section class="cc-sec">
      <h2 class="cc-h" data-props-h><?= Lang::e('ui.properties') ?></h2>
      <div data-props></div>
    </section>
    <section class="cc-sec cc-params" data-params-sec hidden aria-labelledby="cc-params-h">
      <div class="cc-sec-head">
        <h2 class="cc-h" id="cc-params-h"><?= Lang::e('ui.parameters') ?></h2>
        <button type="button" class="cc-x" data-params-close aria-label="<?= Lang::e('ui.close_parameters_panel') ?>"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <div data-params></div>
    </section>
  </aside>

  <?php /* The command line (0.9 SU.1083, cmdline.js): docked at the bottom or floating, its height in history lines (one line = the
         history in a pop-up, F2). The grip, the height and width handles and the options menu are cmdline.js's. */ ?>
  <div class="cc-cmd" data-cmd-bar data-cmd-dock="bottom" data-cmd-lines="std">
    <div class="cc-cmd-size" role="separator" aria-orientation="horizontal" tabindex="0" aria-valuemin="0" aria-valuemax="12" aria-label="<?= Lang::e('ui.cmd.size') ?>" title="<?= Lang::e('ui.cmd.size.title') ?>" data-cmd-size></div>
    <ol class="cc-history" id="cc-history" data-history aria-live="polite" aria-label="<?= Lang::e('ui.command_history') ?>"></ol>
    <div class="cc-cmd-peek" aria-hidden="true" data-cmd-peek hidden></div>
    <form class="cc-cmdline" data-cmd-form autocomplete="off">
      <button type="button" class="cc-cmd-grip" aria-label="<?= Lang::e('ui.cmd.grip') ?>" title="<?= Lang::e('ui.cmd.grip.title') ?>" data-cmd-grip><i class="bi bi-grip-vertical" aria-hidden="true"></i></button>
      <label for="cc-cmd" class="cc-prompt" data-prompt><?= Lang::e('ui.command') ?></label>
      <input type="text" id="cc-cmd" class="cc-cmd-input" data-cmd-input spellcheck="false" autocapitalize="off" aria-describedby="cc-suggest">
      <span class="cc-suggest" id="cc-suggest" data-suggest></span>
      <button type="button" class="cc-cmd-btn" aria-controls="cc-history" aria-expanded="false" aria-label="<?= Lang::e('ui.cmd.hist') ?>" title="<?= Lang::e('ui.cmd.hist') ?>" data-cmd-hist><i class="bi bi-clock-history" aria-hidden="true"></i></button>
      <details class="cc-menu cc-cmd-more" data-cmd-more>
        <summary class="cc-cmd-btn" aria-label="<?= Lang::e('ui.cmd.more') ?>" title="<?= Lang::e('ui.cmd.more') ?>"><i class="bi bi-three-dots" aria-hidden="true"></i></summary>
        <div class="cc-menu-list" role="menu" aria-label="<?= Lang::e('ui.cmd.more') ?>">
          <button type="button" role="menuitem" data-cmd-opt="float"><?= Lang::e('ui.cmd.opt.float') ?></button>
          <button type="button" role="menuitem" data-cmd-opt="dock"><?= Lang::e('ui.cmd.opt.dock') ?></button>
          <button type="button" role="menuitem" data-cmd-opt="one"><?= Lang::e('ui.cmd.opt.one') ?></button>
          <button type="button" role="menuitem" data-cmd-opt="lines"><?= Lang::e('ui.cmd.opt.lines') ?></button>
          <button type="button" role="menuitem" data-cmd-opt="history"><?= Lang::e('ui.cmd.hist') ?> <kbd>F2</kbd></button>
          <hr>
          <button type="button" role="menuitem" data-cmd-opt="settings"><?= Lang::e('ui.cmd.opt.settings') ?></button>
        </div>
      </details>
    </form>
    <div class="cc-cmd-wsize" role="separator" aria-orientation="vertical" tabindex="0" aria-label="<?= Lang::e('ui.cmd.width') ?>" data-cmd-wsize hidden></div>
  </div>

  <dialog class="cc-dialog" data-plot data-popout aria-labelledby="cc-plot-h">
    <form method="dialog" class="cc-plot" data-plot-form>
      <div class="cc-plot-head dlg-head-cc">
        <h2 class="cc-h" id="cc-plot-h"><?= Lang::e('ui.plot_pdf') ?></h2>
        <button type="button" class="cc-x" data-plot-close aria-label="<?= Lang::e('ui.close') ?>"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <div class="cc-plot-body">
        <div class="cc-plot-opts">
          <p class="cc-note" data-plot-what></p>
          <div class="cc-props" data-plot-model>
            <label for="cc-plot-area"><?= Lang::e('ui.area') ?></label>
            <div class="cc-row">
              <select id="cc-plot-area" class="cc-select" data-plot-area>
                <option value="extents"><?= Lang::e('ui.everything_extents') ?></option>
                <option value="display"><?= Lang::e('ui.what_screen') ?></option>
                <option value="window"><?= Lang::e('ui.a_window') ?></option>
                <option value="windows"><?= Lang::e('plot.windows.area') ?></option>
              </select>
              <button type="button" class="btn-line btn-sm-cc" data-plot-pick hidden><?= Lang::e('ui.pick') ?></button>
            </div>
            <div class="cc-plot-windows" data-plot-windows hidden>
              <div class="cc-row">
                <button type="button" class="btn-line btn-sm-cc" data-plot-winpick><?= Lang::e('plot.windows.pick') ?></button>
                <button type="button" class="btn-line btn-sm-cc btn-danger" data-plot-winclear><?= Lang::e('plot.windows.clear') ?></button>
              </div>
              <select class="cc-select" data-plot-winlayer aria-label="<?= Lang::e('plot.windows.layer') ?>"></select>
              <select class="cc-select" data-plot-winblock aria-label="<?= Lang::e('plot.windows.block') ?>"></select>
              <ol class="cc-plot-winlist" data-plot-winlist></ol>
              <p class="cc-note"><strong data-plot-wincount></strong> <?= Lang::e('plot.windows.note') ?></p>
            </div>
            <label for="cc-plot-paper"><?= Lang::e('ui.paper') ?></label>
            <select id="cc-plot-paper" class="cc-select" data-plot-paper></select>
            <label for="cc-plot-orient"><?= Lang::e('ui.orientation') ?></label>
            <select id="cc-plot-orient" class="cc-select" data-plot-orient>
              <option value="landscape"><?= Lang::e('ui.landscape') ?></option>
              <option value="portrait"><?= Lang::e('ui.portrait') ?></option>
            </select>
            <label for="cc-plot-scale"><?= Lang::e('ui.scale') ?></label>
            <select id="cc-plot-scale" class="cc-select" data-plot-scale></select>
          </div>
          <div class="cc-props" data-plot-tilebox hidden>
            <label for="cc-plot-tile"><?= Lang::e('plot.tile.label') ?></label>
            <div class="cc-row">
              <input id="cc-plot-tile" type="checkbox" data-plot-tile title="<?= Lang::e('plot.tile.title') ?>">
              <label for="cc-plot-overlap"><?= Lang::e('plot.tile.overlap') ?></label>
              <input id="cc-plot-overlap" class="cc-input" type="number" min="0" max="100" step="1" value="10" size="4" inputmode="decimal" data-plot-overlap>
              <label class="cc-ds-check" for="cc-plot-skipempty"><input id="cc-plot-skipempty" type="checkbox" data-plot-skipempty> <?= Lang::e('plot.tile.skip_empty') ?></label>
            </div>
          </div>
          <div><!-- MW.1338 -->
            <label class="cc-ds-check" for="cc-plot-notes"><input id="cc-plot-notes" type="checkbox" data-plot-notes> <?= Lang::e('rnote.plot') ?></label>
          </div>
          <div><!-- MW.834 -->
            <label class="cc-ds-check" for="cc-plot-blockprops"><input id="cc-plot-blockprops" type="checkbox" data-plot-blockprops aria-describedby="cc-plot-blockprops-note"> <?= Lang::e('plot.blockprops.tick') ?></label>
            <p class="cc-note" id="cc-plot-blockprops-note"><?= Lang::e('plot.blockprops.note') ?></p>
          </div>
          <div data-plot-geobox hidden>
            <label class="cc-ds-check" for="cc-plot-geo"><input id="cc-plot-geo" type="checkbox" data-plot-geo aria-describedby="cc-plot-geo-note"> <?= Lang::e('plot.geo.tick') ?></label>
            <p class="cc-note" id="cc-plot-geo-note"><?= Lang::e('plot.geo.note') ?></p>
          </div>
          <div class="cc-props">
            <label for="cc-plot-style"><?= Lang::e('plotstyle.plot.label') ?></label>
            <div class="cc-row">
              <select id="cc-plot-style" class="cc-select" data-plot-style title="<?= Lang::e('plotstyle.plot.title') ?>"></select>
              <button type="button" class="btn-line btn-sm-cc" data-plot-style-edit><?= Lang::e('plotstyle.plot.edit') ?></button>
            </div>
            <label for="cc-plot-pen"><?= Lang::e('ui.line_weight') ?></label>
            <select id="cc-plot-pen" class="cc-select" data-plot-pen></select>
            <label for="cc-plot-dpi"><?= Lang::e('ui.plot.pictures') ?></label>
            <select id="cc-plot-dpi" class="cc-select" data-plot-dpi>
              <option value="0"><?= Lang::e('ui.plot.pictures.own') ?></option>
              <option value="600"><?= Lang::e('ui.plot.dpi', ['n' => 600]) ?></option>
              <option value="300"><?= Lang::e('ui.plot.dpi', ['n' => 300]) ?></option>
              <option value="150"><?= Lang::e('ui.plot.dpi', ['n' => 150]) ?></option>
            </select>
          </div>
          <div class="cc-props" data-plot-picbox>
            <label for="cc-plot-pickind"><?= Lang::e('plot.picture.kind') ?></label>
            <select id="cc-plot-pickind" class="cc-select" data-plot-pickind>
              <option value="png">PNG</option><!-- i18n-ignore: format name -->
              <option value="jpg">JPG</option><!-- i18n-ignore: format name -->
              <option value="bmp">BMP</option><!-- i18n-ignore: format name -->
              <option value="tiff">TIFF</option><!-- i18n-ignore: format name -->
            </select>
            <label for="cc-plot-picdpi"><?= Lang::e('plot.picture.dpi') ?></label>
            <input id="cc-plot-picdpi" class="cc-input" type="number" min="72" max="1200" step="1" value="300" inputmode="numeric" data-plot-picdpi>
            <label for="cc-plot-quality" data-plot-qualityrow hidden><?= Lang::e('plot.picture.quality') ?></label>
            <input id="cc-plot-quality" class="cc-input" type="number" min="1" max="100" step="1" value="90" inputmode="numeric" data-plot-qualityrow data-plot-quality hidden>
          </div>
          <div class="cc-props" data-plot-printbox hidden>
            <label for="cc-plot-printer"><?= Lang::e('plot.printer') ?></label>
            <select id="cc-plot-printer" class="cc-select" data-plot-printer></select>
            <label for="cc-plot-printpaper"><?= Lang::e('plot.print.paper') ?></label>
            <select id="cc-plot-printpaper" class="cc-select" data-plot-printpaper></select>
            <label for="cc-plot-copies"><?= Lang::e('plot.copies') ?></label>
            <input id="cc-plot-copies" class="cc-input" type="number" min="1" max="99" step="1" value="1" inputmode="numeric" data-plot-copies>
          </div>
          <p class="cc-note" data-plot-info></p>
        </div>
        <div class="cc-plot-preview"><canvas data-plot-canvas aria-label="<?= Lang::e('ui.preview_plotted_sheet') ?>"></canvas></div>
      </div>
      <div class="cc-plot-foot dlg-foot-cc">
        <span class="cc-note" data-plot-status></span>
        <button type="button" class="btn-line btn-sm-cc" data-plot-publish hidden title="<?= Lang::e('plot.publish.title') ?>"><?= Lang::e('plot.publish') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-plot-dwf title="<?= Lang::e('plot.dwf.title') ?>"><?= Lang::e('plot.dwf') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-plot-png title="<?= Lang::e('plot.picture.title') ?>"><?= Lang::e('plot.png') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-plot-svg title="<?= Lang::e('plot.svg.title') ?>"><?= Lang::e('plot.svg') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-plot-html title="<?= Lang::e('plot.html.title') ?>"><?= Lang::e('plot.html') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-plot-open><?= Lang::e('ui.open_print') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-plot-print><?= Lang::e('plot.print') ?></button>
        <button type="button" class="btn-plot btn-sm-cc" data-plot-save><?= Lang::e('ui.download_pdf') ?></button>
      </div>
    </form>
  </dialog>

  <?php /* DWF6 ePlot properties (dwf.js): resolutions, fonts, format and what the viewer shows; the file is kept under a size */ ?>
  <dialog class="cc-dialog" data-dwf aria-labelledby="cc-dwf-h">
    <form method="dialog" class="cc-dwf" data-dwf-form>
      <div class="cc-plot-head dlg-head-cc">
        <h2 class="cc-h" id="cc-dwf-h"><?= Lang::e('plot.dwf.props') ?></h2>
        <button type="button" class="cc-x" data-dwf-close aria-label="<?= Lang::e('ui.close') ?>"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <div class="cc-dwf-body">
        <fieldset>
          <legend><?= Lang::e('plot.dwf.vector') ?></legend>
          <div class="cc-props">
            <label for="cc-dwf-vdpi"><?= Lang::e('plot.dwf.vector_dpi') ?></label>
            <input id="cc-dwf-vdpi" class="cc-input" type="number" min="150" max="40000" step="1" list="cc-dwf-vlist" inputmode="numeric" data-dwf-vdpi>
            <label for="cc-dwf-gdpi"><?= Lang::e('plot.dwf.gradient_dpi') ?></label>
            <input id="cc-dwf-gdpi" class="cc-input" type="number" min="50" max="2400" step="1" list="cc-dwf-rlist" inputmode="numeric" data-dwf-gdpi>
          </div>
        </fieldset>
        <fieldset>
          <legend><?= Lang::e('plot.dwf.raster') ?></legend>
          <div class="cc-props">
            <label for="cc-dwf-cdpi"><?= Lang::e('plot.dwf.color_dpi') ?></label>
            <input id="cc-dwf-cdpi" class="cc-input" type="number" min="200" max="2400" step="1" list="cc-dwf-rlist" inputmode="numeric" data-dwf-cdpi>
            <label for="cc-dwf-bdpi"><?= Lang::e('plot.dwf.bw_dpi') ?></label>
            <input id="cc-dwf-bdpi" class="cc-input" type="number" min="300" max="2400" step="1" list="cc-dwf-rlist" inputmode="numeric" data-dwf-bdpi>
          </div>
        </fieldset>
        <datalist id="cc-dwf-vlist" data-dwf-vlist></datalist>
        <datalist id="cc-dwf-rlist" data-dwf-rlist></datalist>
        <fieldset class="cc-dwf-fonts">
          <legend><?= Lang::e('plot.dwf.fonts') ?></legend>
          <label class="cc-ds-check"><input type="radio" name="cc-dwf-fonts" value="none" data-dwf-fonts> <?= Lang::e('plot.dwf.fonts.none') ?></label>
          <label class="cc-ds-check"><input type="radio" name="cc-dwf-fonts" value="some" data-dwf-fonts> <?= Lang::e('plot.dwf.fonts.some') ?></label>
          <div class="cc-dwf-list" data-dwf-fontlist role="group" aria-label="<?= Lang::e('plot.dwf.fonts.list') ?>"></div>
          <label class="cc-ds-check"><input type="radio" name="cc-dwf-fonts" value="all" data-dwf-fonts> <?= Lang::e('plot.dwf.fonts.all') ?></label>
          <label class="cc-ds-check"><input type="checkbox" data-dwf-geom> <?= Lang::e('plot.dwf.geometry') ?></label>
        </fieldset>
        <fieldset>
          <legend><?= Lang::e('plot.dwf.other') ?></legend>
          <div class="cc-props">
            <label for="cc-dwf-format"><?= Lang::e('plot.dwf.format') ?></label>
            <select id="cc-dwf-format" class="cc-select" data-dwf-format>
              <option value="compressed"><?= Lang::e('plot.dwf.format.compressed') ?></option>
              <option value="uncompressed"><?= Lang::e('plot.dwf.format.uncompressed') ?></option>
              <option value="ascii"><?= Lang::e('plot.dwf.format.ascii') ?></option>
            </select>
            <label for="cc-dwf-bg"><?= Lang::e('plot.dwf.background') ?></label>
            <input id="cc-dwf-bg" class="cc-input" type="color" data-dwf-bg>
            <label for="cc-dwf-max"><?= Lang::e('plot.dwf.max') ?></label>
            <input id="cc-dwf-max" class="cc-input" type="number" min="0" max="2000" step="0.5" inputmode="decimal" data-dwf-max title="<?= Lang::e('plot.dwf.max.title') ?>">
            <label class="cc-ds-check"><input type="checkbox" data-dwf-layers> <?= Lang::e('plot.dwf.layers') ?></label>
            <label class="cc-ds-check"><input type="checkbox" data-dwf-boundary> <?= Lang::e('plot.dwf.boundary') ?></label>
            <label class="cc-ds-check"><input type="checkbox" data-dwf-preview> <?= Lang::e('plot.dwf.preview') ?></label>
          </div>
        </fieldset>
        <p class="cc-note" data-dwf-note><?= Lang::e('plot.dwf.note') ?></p>
      </div>
      <div class="cc-plot-foot dlg-foot-cc">
        <span class="cc-note" data-dwf-status></span>
        <button type="button" class="btn-line btn-sm-cc" data-dwf-reset><?= Lang::e('plot.dwf.reset') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-dwf-cancel><?= Lang::e('plot.dwf.cancel') ?></button>
        <button type="button" class="btn-plot btn-sm-cc" data-dwf-save><?= Lang::e('plot.dwf.save') ?></button>
      </div>
    </form>
  </dialog>

  <footer class="cc-status" aria-label="<?= Lang::e('ui.status') ?>">
    <span class="cc-addons-banner" data-addons-banner hidden></span>
    <output class="cc-coords" data-coords>0, 0</output>
    <span class="cc-status-msg" data-status></span>
    <span class="cc-seltotals" data-seltotals hidden aria-live="polite"></span>
    <?php /* ORS.5: objects hidden for the session (objhide.js, cleanup-ui.js); a click shows them again */ ?>
    <button type="button" class="cc-toggle" data-ors-hidden hidden aria-pressed="true" title="<?= Lang::e('objhide.status.title') ?>"><i class="bi bi-eye-slash" aria-hidden="true"></i> <span data-ors-hidden-n></span></button>
    <?php /* 0.12 PLAN2D.8: names the floor you draw on; a click brings the Floors panel to the front */ ?>
    <button type="button" class="cc-toggle" data-floors-status hidden title="<?= Lang::e('plan2d.floors.status.title') ?>"><i class="bi bi-layers" aria-hidden="true"></i> <span data-floors-status-name></span></button>
    <?php /* the layout switcher (wsswitch.js): shown by Settings › Layout switcher on the status bar; a layout's own bar uses its layout name instead */ ?>
    <button type="button" class="cc-toggle cc-ws-switch" data-ws-status hidden aria-haspopup="menu" aria-expanded="false"><i class="bi bi-window-desktop" aria-hidden="true"></i> <span data-ws-status-name></span></button>
    <div class="cc-toggles">
      <button type="button" class="cc-toggle" data-toggle="grid" aria-pressed="true" title="<?= Lang::e('ui.grid_f7') ?>"><?= Lang::e('ui.grid') ?></button>
      <button type="button" class="cc-toggle" data-toggle="gsnap" aria-pressed="false" title="<?= Lang::e('ui.gridsnap_f9') ?>"><?= Lang::e('ui.gridsnap') ?></button>
      <button type="button" class="cc-toggle" data-toggle="ortho" aria-pressed="false" title="<?= Lang::e('ui.ortho_f8') ?>"><?= Lang::e('ui.ortho') ?></button>
      <button type="button" class="cc-toggle" data-toggle="polar" aria-pressed="false" title="<?= Lang::e('status.polar.title') ?>"><?= Lang::e('status.polar') ?></button>
      <button type="button" class="cc-toggle" data-toggle="osnap" aria-pressed="true" title="<?= Lang::e('ui.object_snap_f3') ?>"><?= Lang::e('ui.snap') ?></button>
      <button type="button" class="cc-toggle" data-toggle="otrack" aria-pressed="false" title="<?= Lang::e('status.otrack.title') ?>"><?= Lang::e('status.otrack') ?></button>
      <button type="button" class="cc-toggle" data-toggle="dyn" aria-pressed="false" title="<?= Lang::e('status.dyn.title') ?>"><?= Lang::e('status.dyn') ?></button>
      <button type="button" class="cc-toggle" data-toggle="lwt" aria-pressed="false" title="<?= Lang::e('status.lwt.title') ?>"><?= Lang::e('status.lwt') ?></button>
      <button type="button" class="cc-toggle" data-toggle="rulers" aria-pressed="false" title="<?= Lang::e('status.rulers.title') ?>"><?= Lang::e('status.rulers') ?></button><?php /* VX.1 */ ?>
      <button type="button" class="cc-toggle" data-toggle="guides" aria-pressed="true" title="<?= Lang::e('status.guides.title') ?>"><?= Lang::e('status.guides') ?></button>
      <button type="button" class="cc-toggle" data-plotshow aria-pressed="false" title="<?= Lang::e('status.plotshow.title') ?>"><?= Lang::e('status.plotshow') ?></button>
      <button type="button" class="cc-toggle" data-qp aria-pressed="false" title="<?= Lang::e('status.qp.title') ?>"><?= Lang::e('status.qp') ?></button>
      <button type="button" class="cc-toggle" data-objmenu-toggle aria-pressed="false" title="<?= Lang::e('status.obj.title') ?>"><?= Lang::e('status.obj') ?></button>
      <details class="cc-snapkinds">
        <summary title="<?= Lang::e('ui.choose_snaps') ?>"><i class="bi bi-chevron-up" aria-hidden="true"></i><span class="visually-hidden"><?= Lang::e('ui.choose_snaps') ?></span></summary>
        <fieldset data-snap-kinds>
          <legend><?= Lang::e('ui.object_snaps') ?></legend>
        </fieldset>
      </details>
    </div>
  </footer>
</main>
