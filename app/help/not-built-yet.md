---
title: Not built yet
summary: What this build of the CadCraft drafting app does not do yet, and what to do instead today.
section: trouble
order: 20
keywords: missing, limitations, ctb, stb, plot style, properties, ucs, annotative, dynamic block, spline, roadmap, not supported, dwg save, hatch, stretch, array, join, matchprop, break, lengthen, linetype, lineweight, xref, cloud, 3d, solids, booleans, multileader, wipeout
---

CadCraft is in development. This page lists what the current build does not do, so you do not hunt for it. Each item says what to do instead today.

## Files and saving

| Not built yet | Instead, today |
|---|---|
| Editing another program's own object (its settings or parts), or keeping it as that object when you save a DWG | It is drawn from the picture saved with it and saved as a block: see [Objects of other programs](topic:open-dwg-save-dxf#objects-of-other-programs). Keep the original file for the program that made it. |
| A CadCraft DWG checked in AutoCAD itself | Every saved version is read back by three other programs' DWG readers and by CadCraft. See [What a DWG keeps and changes](topic:files#what-a-dwg-keeps-and-changes). |
| Counterbore and countersink notes found from circles; a tolerance written in a hole note; inch threads in the thread list | Type the text of the note or thread yourself in {{cmd:THREADNOTE}}; draw the counterbore as its own circle and note it by hand. |
| Multileaders in a saved DXF | A DXF has no multileader here: it is saved as the lines, arrowhead and text it draws, in every version. Save as DWG to keep it as a multileader. |
| Saving over the opened file in the browser | Every save downloads a new copy; replace the old file yourself if you want to. In CadCraft Studio, {{key:Mod+S}} writes back to the file you opened. |
| Cloud saving and sync between computers | CadCraft does not send its saves to the cloud yet: keep your DWG and DXF files in your own folders. In CadCraft Studio, [History](topic:history) lists the cloud versions of a drawing saved from elsewhere and copies of your own saves on this computer. |
| Pictures in DXF | DXF keeps a picture as its frame with the file name; DWG keeps it as a picture — see [Pictures in a drawing](topic:pictures). |
| Wipeouts with curved sides | A wipeout has straight sides, as the file form requires: a curved polyline becomes short straight sides when you make a wipeout from it. See [Wipeouts](topic:text#hide-what-is-under-a-note-with-a-wipeout). |
| Editing multileaders with curved leader lines, with leader lines on both sides of the content, or with a block that is turned or scaled unevenly | They are drawn as the other program drew them and move as one. Multileaders with straight leader lines to one landing, and text or a block as content, come in editable ({{cmd:MLEADEREDIT}}). |
| In tables from other programs: a cell that holds a block, text formatting inside a cell, per-cell borders and colors of a DXF's table, a table broken into columns | The table opens as an editable table ({{cmd:TABLEDIT}}) and is shown as the other program drew it until you edit it; then CadCraft redraws it from its cells: plain text, formulas such as `=G3*H3` and `=Sum(I3:I9)`, alignment and text heights. A block cell is then empty. An untouched DWG table is saved back with the cell data it came with. |
| A real table object in a saved DXF | A DWG keeps a table as a table other programs can edit. A DXF keeps it as the block that draws it, with CadCraft's own record: CadCraft opens it as a table again; other programs see a block. A mirrored or unevenly scaled table is saved that way in a DWG too. |
| Pasting a desktop CAD program's own objects into CadCraft, and CadCraft objects into such a program as objects | In the lab build, CadCraft objects travel between CadCraft windows and profiles as objects, and SVG, DXF text and text from other programs paste too (see [Copy, paste and duplicate](topic:copy-paste#objects-between-windows-and-programs)). A desktop CAD program's own clipboard format is not open to a web page: copy as DXF text or save a file instead. |

## Drawing and editing

| Not built yet | Instead, today |
|---|---|
| Hatch patterns CadCraft does not have, and gradient fills exactly as other programs paint them | Opened hatches with patterns CadCraft does not have show as a tone. A gradient fill ({{cmd:GRADIENT}}) is painted CadCraft's own way for each type: like other programs' in kind, not point for point. DWG and DXF 2004 and later keep it as a real gradient hatch; in a DXF 2000 or DWG 2000 file only CadCraft reads it back, and other programs see a solid fill. Patterns load from a `.pat` file, and a hatch can be linked to its boundary and then follows it: see [Hatch and fill areas](topic:hatch). |
| Lineweights in a saved DXF R12, and linetypes with shapes or text in a DXF R12 | A DXF R12 holds a linetype as plain dashes. Save as DWG or DXF 2000 to 2018 to keep lineweights and the letters and shapes of a linetype. Editing the shapes themselves is not built. |
| Editing what a DXF holds that CadCraft does not draw | Those objects (surfaces, helixes, dictionaries, records) are kept and written back by Save as DXF, but cannot be selected or edited. In the lab build, {{cmd:BOUNDARYCUT}} can [cut the surfaces it can read](topic:commands#boundarycut). |
| The Korean Johab code page | A DXF in the Johab code page opens with its text from that page shown as Western characters. |
| Patterned hatches in a saved DXF | R12 has no hatch: they are saved as their outlines. Save as DWG to keep the pattern. |
| A hatch pattern library kept inside the drawing file | The hatch library ({{cmd:HATCHLIB}}) keeps your own patterns in this browser. A drawing file keeps a pattern only through the hatches that use it, so a pattern no hatch uses is not in the file. Timber at real size has gaps and boards but no board lengths or end joints. |
| Arrays another program made or can edit; levels in arrays | An array made with ASsociative ({{cmd:ARRAY}}, {{cmd:ARRAYPATH}}; changed with {{cmd:ARRAYEDIT}}) is saved as a block reference with CadCraft's own numbers: other programs show, move, plot and explode it but cannot change its counts, and an array made in another program opens here as a plain block reference. Levels (a third direction) are not built. |
| Clipped sheet viewports to and from other programs | A viewport clipped with {{cmd:VPCLIP}} or made with {{cmd:MVIEW}} Polygonal or Object is saved with CadCraft's own outline: other programs open it as the rectangle round it, and a viewport clipped in another program opens here as its rectangle. DXF R12 keeps the rectangle only. |
| {{cmd:PEDIT}} Edit vertex (one vertex at a time at the command line) | Grips and their menu (see [Edit with grips and Properties](topic:grips-and-properties)), and the vertex browser in Properties (every vertex, its widths and bulge). The rest of PEDIT is built: see [Splines and polylines](topic:splines). |
| {{cmd:BREAK}}, {{cmd:LENGTHEN}}, {{cmd:OFFSET}}, {{cmd:TRIM}}, {{cmd:EXTEND}}, {{cmd:FILLET}} and {{cmd:JOIN}} on ellipses and splines | {{cmd:EXPLODE}} a spline (or {{cmd:PEDIT}} it) to get a polyline these commands take. |
| Fillet and chamfer between an arc segment of a polyline and the segment next to it; fillet joining a line into a polyline | {{cmd:EXPLODE}} the polyline, then fillet the pieces. The fillet arc is added as its own object. |
| Trim and extend: the Project option (3D) and extending a polyline's arc end | Trim in the plane of the drawing; for the arc end of an open polyline, use {{ui:Lengthen}} on its end grip (see [Edit with grips and Properties](topic:grips-and-properties)). |
| OLE objects: inserting them, running or editing them; showing the ones in a DWG where the file puts them; metafile pictures | See [Pictures](topic:pictures#objects-from-other-programs-ole). A DXF's objects show as their bitmap or a labeled frame; a DWG's are kept, not drawn in place (OLELIST lists them and places a copy of a picture where you say). |
| Typing formatting codes (bold, stacked fractions, colors per word) in paragraph text; fonts other than the one Helvetica-style font; columns | Formatting that came in a file is kept, drawn and saved (see Text); new paragraph text has one height and color. |
| Paragraph text edited at its rotation | The editor opens level; the text keeps its rotation. |
| Multileaders saved as multileader objects in a DXF | A DWG keeps them as multileaders, with every leader line and a block as content; a DXF keeps what they draw (lines, arrowheads, and the text or the block). |
| In tables ({{cmd:TABLE}}): text that wraps inside a cell, tables that break into parts, a table style's own text style and colors per row kind in a dialog, a data link to a spreadsheet file (`.xlsx`) or one that reads the file by itself | A cell's text breaks only where you break it ({{key:Alt+Enter}}); widen the column. {{cmd:DATALINK}} reads a `.csv` file, and {{cmd:DATALINKUPDATE}} asks you to choose the file again. {{cmd:DATAEXTRACTION}} and {{cmd:COUNTTABLE}} make a table that does not follow the drawing by itself: run them again (a live count: {{cmd:BOMTABLE}}). |
| Attribute definitions kept on their own in a saved file (outside a block), defining a multiple-line attribute with {{cmd:ATTDEF}} | Put attribute definitions into a block before saving: on their own they save as text showing the tag. In the lab build {{cmd:BCONVERT}} makes a multiple-line attribute from paragraph text that differs between copies (see [Block attributes](topic:attributes)). |
| Layer states in the form other programs read (a state file, and the layer state records of a DWG or DXF): another program's states are not listed here, and a DWG drops them when saved | {{cmd:LAYERSTATE}} keeps your states in CadCraft's own record, in DXF and DWG; another program's states in a DXF are carried through unchanged. |
| Review rules written as scripts | The ten rules in {{cmd:REVIEWCHANGES}} have settings you can change, and a rule set is a file you can share. See [Review what changed between two drawings](topic:review-changes). |
| Review across a sheet set | Run the review on one sheet or the model at a time; the findings of each are kept. |

## The Properties panel

| Not built yet | Instead, today |
|---|---|
| Drawing the Fit choices, and the horizontal text position and text below the line on dimensions other than linear and aligned | They are kept on the object, shown in Properties and saved; CadCraft places the text by its own rule. |
| Materials of another program's DWG | Listed by name with the default look. A DXF from 2007 on carries [materials](topic:materials-and-textures) both ways. |
| Transparency in DWG 2000 and DXF files | Other programs show those objects solid; CadCraft keeps the transparency. Save as DWG 2004 or later for everyone. |
| A hatch link made in another program | CadCraft saves its own link in DWG and DXF 2000 files; links made in other programs are not read. Use `HATCHEDIT` and Link: see [Hatch and fill areas](topic:hatch). |
| The Annotative tick of a text style or dimension style in DWG and DXF files | The tick works in the drawing and in CadCraft's own session copies. DWG and DXF keep the annotative flag of each object, not of the style: after saving and opening as DWG or DXF, tick the style again (text and dimensions already made stay annotative). |
| Coordinates in Properties in the UCS | Properties shows world coordinates; the status bar and {{cmd:ID}} show UCS ones. See [Turn the view and use your own coordinates](topic:ucs-and-turned-view). |
| A separate position for an annotative object at each of its scales; reading the per-scale records other programs keep | An annotative text or dimension keeps a list of scales ({{cmd:OBJECTSCALE}}) and each viewport shows it at the size for its scale, in the same place. The list is saved as CadCraft's own data: another program sees the object at the one scale it is sized for, and a list made in another program is not read. See [Units, papers and scales](topic:units-papers-scales#annotate-by-scale). |
| Choosing a lookup row from a list for a dynamic block's lookup parameter (distances, angles, points, flips, arrays and polar stretches are built: Properties › Custom and the grips change them); dynamic blocks kept dynamic when you save in another DWG version or as DXF | The lookup text shows in Properties › {{ui:Custom}} read only. A dynamic block stays dynamic when you save it as DWG in the version the drawing came in. See [Dynamic blocks](topic:dynamic-blocks). |
| Spline fit tolerance, spline degree 6 and above, 3D splines | Fit and control points, degree 1 to 5 and weights are built: see [Splines and polylines](topic:splines). A spline's height (Z) is not kept. |
## Precision aids

| Not built yet | Instead, today |
|---|---|
| Tracking from points across commands, and the tracking settings dialog (relative polar angles, extra angles) | {{cmd:POLARANG}} sets the step; acquire the points again in the next command. |
| Snap to grid | Type coordinates; the grid is a visual guide only. |
| Arc and Length options while picking an area's corners, and MEASUREGEOM Volume | Draw the outline with {{cmd:PLINE}} (arcs included), then {{cmd:AREA}} `O`. |
| Dynamic input for grips, and its options list (the down arrow) | The command line shows the options. |
| Angles in degrees-minutes-seconds, grads or surveyor's bearings | Type decimal degrees: `30.5` for 30°30'. |
| A view manager dialog; named views of a sheet that come back on that sheet | {{cmd:NAMEDVIEW}} lists and restores views. A saved file keeps them, but a sheet's views come back on the first sheet. |

## Sheets, dimensions and plotting

| Not built yet | Instead, today |
|---|---|
| Fields for a named object such as a layer or a block, a hyperlink, and sheet set fields beyond the sheet number and name and a view's number, title, scale and sheet (see [Sheet sets](topic:sheet-sets)); fields written as field objects other programs update | {{cmd:FIELD}} has the date, the file name, the sheet number, name and count, the drawing's properties ({{cmd:DWGPROPS}}), an object's area, length and other properties, and formulas, in text, attributes and table cells. Another program shows a CadCraft field as the text it last read; CadCraft reads another program's date, file name, property, sheet and expression fields and leaves the other kinds as text. A view's scale in a sheet set label is read from its viewport. |
| Saving which dimension style is current; dimension text dragged to a free place | A drawing opens with Standard current. Text sits on the dimension line (DIMTEDIT Left / Right / Center). See [Set dimension sizes](topic:dimension-settings). |
| Editable two-line angular dimensions from opened files that CadCraft cannot work out | They are shown as drawn in the file. Ordinate, arc length and jogged radius dimensions open as dimensions you can edit. |
| Pen numbers, linetypes and fill styles read from a CTB or STB file, dither, adaptive linetype adjustment, and end, join and fill styles in a named table | Make the table in {{ui:Plot style tables}} (color, gray, ink, lineweight, linetype, line end and join, and fill style per color): see [Plot style tables](topic:plot-pdf#plot-style-tables). |
| Reading a plotter definition (PC3) and choosing a real printer's paper list from a page setup | Name the paper in {{ui:PAGESETUP}} (add your own sizes with margins); the printer is chosen when you print. |
| Hindi and other scripts that need complex shaping in PDFs, and rare ideographs (European scripts, Cyrillic, Greek, Hebrew, Arabic, Persian, Urdu, Thai, Chinese, Japanese and Korean print) | They print as "?". |
| Embedding an OpenType font with PostScript outlines (.otf), a font collection (.ttc) or a font that forbids embedding, in a plotted PDF | The text prints in the standard font; the history names the font and its text style. TrueType fonts are embedded as a subset: see [What the PDF carries](topic:plot-pdf#what-the-pdf-carries). |
| Arabic-script and Chinese, Japanese or Korean text in the same plotted PDF | A plot carries one font: one of the two scripts prints as "?". |
| Explicit direction marks in text (embeddings, overrides, isolates) | They are ignored: each line is ordered by its letters alone. |
| Pictures inside an attached PDF page, in a plot | The page's lines, fills and text print. A page that is only a picture goes in with {{cmd:SCANATTACH}}, and pictures print. See [PDF underlays](topic:pdf-underlay#plot-and-save). |
| Checks of bends and of 3D parts in CadCraft, and sending a job to a cutting shop | PartCraft's {{ui:Cut check}} reads bent sheet metal STEP files (lab build). CadCraft's tests the flat cut lines against limits you choose or type: see [Check a job against a shop's limits](topic:laser-cutting#check-a-job-against-a-shops-limits). Save the file and send it to the shop yourself. |
| Sending a job to a laser from CadCraft Studio (Studio has no Web Serial) | Save the G-code and send it with your laser's own program, or send it from Chrome or Edge. See [Send a drawing to a laser](topic:laser-cutting#send-from-the-browser). |

## Constraints and parameters

| Not built yet | Instead, today |
|---|---|
| Constraints on sheets, in blocks, on ellipses, splines or text | Constrain on the {{ui:Model}} tab, on lines, polylines, circles, arcs and points. |
| Smooth (G2), and constraining a polyline's arc bulge directly | Tangent and equal; an arc segment follows its two ends. |
| Reference (driven) dimensional constraints, and `3Point` in {{cmd:DCANGULAR}} | A plain dimension (DIMLINEAR …) shows a value without driving it. |
| Dimensional constraints of a fixed size on paper, and plotting them | They show on screen only; add plain dimensions for the plot. |
| Constraints kept through EXPLODE, BREAK, JOIN and other commands that make new objects, and on trimmed polylines | Constrain them again (AUTOCONSTRAIN helps). {{cmd:MIRROR}} and {{cmd:TRIM}} of lines, arcs and circles keep them. |
| Design tables (configurations) in CadCraft | Change parameters in the panel. |
| A tested round trip with SolidWorks | Check the sketch the macro builds before you rely on it. |

## 3D

| Not built yet | Instead, today |
|---|---|
| Fillets, chamfers, shells and lofts; sweeps along a path that rises (3D paths) | Extrude outlines with arcs, push and pull faces, revolve and sweep along flat paths. |
| Extrude in another direction than up | Draw the shape on the ground and extrude it up or down (with a taper or along a path if you like); rotate the solid afterwards. |
| Elevation and thickness of 2D objects | The drawing lies on the ground (height 0) on the 3D tab. |
| Editing solids, regions and bodies from other programs; their faces on swept, lofted or other freeform surfaces; polyface and polygon meshes | Solids in model space and inside blocks placed there show on the 3D tab as they are and are saved back unchanged in DWG; what is not drawn is listed when the 3D tab opens. In the lab build, {{cmd:BOUNDARYCUT}} can [cut surfaces, bodies, solids and polygon meshes](topic:commands#boundarycut) in model space. Otherwise ask for meshes as 3D faces in model space. See [Solids from other programs](topic:3d-solids#solids-from-other-programs). |
| Copy and paste of solids | On the 3D tab, use {{cmd:COPY}}. The clipboard holds 2D objects only. |
| Sections, dimensions, perspective, flat objects hidden behind solids, and per-viewport colour or linetype overrides for the solids in a 3D view of a sheet viewport (freezing a layer, `CC-3D` included, does work) | A viewport can show the solids from a side or an isometric corner, hidden line or shaded ({{cmd:VP3D}}); {{cmd:VIEWBASE}} places flat views (a snapshot) you can dimension. |
| Photo-real rendering and lighting settings | [Materials with textures](topic:materials-and-textures) show on the 3D tab; the visual styles are the six ready ones and [styles of your own](topic:visual-styles). |
| Map layers plotted, on sheets' viewports and in the 3D tab; pictures from files saved with the drawing; a drawing's location written for other programs in DWG 2000–2007 and DXF R12 | Map layers show under the model space on screen; the system and the layer list are saved with the drawing: see [Map layers under the drawing](topic:map-layers) |
| E57 scans over 6 million points or 512 MB, scanner makers' own files (RCP, RCS, FLS, LGS, TZF, ZFS), a point cloud saved with the drawing or plotted, snapping to a cloud on the 3D tab, upright (section) slices on the Model tab | Export big or makers' own scans as LAS or LAZ ([Point cloud formats](topic:point-cloud-formats)); attach the cloud each time you open the drawing; trace from a plan slice on the Model tab: see [Trace as-built lines over a point cloud](topic:point-clouds) |
| Registering scans: finding targets (spheres, checkerboards) in a scan by itself, solving all scans together (bundle adjustment), scale, registering against a model | Pick matching points or type target coordinates, then refine one scan at a time with ICP: see [Register several scans into one](topic:register-scans) |

## Routines and customizing

| Not built yet | Instead, today |
|---|---|
| Compiled or protected LISP (.fas, .vlx), native programs (.arx, .crx, .dbx) and VBA (.dvb) | Load a routine's .lsp source with {{cmd:APPLOAD}}. |
| LISP's `grtext`, reactors other than command, database and object reactors, dictionaries, the Express Tools' `acet-…` | The rest of the language runs: see [Run LISP routines](topic:run-lisp). The command line names a missing function when a routine reaches one. |
| Images and slides in a routine's dialog | They show as blank frames; the rest of the dialog works. |
| CraftScript (.craft), Lua and Python in CadCraft | Run them in PartCraft's Script workspace. |
| Layer, color and linetype lists inside the ribbon menu styles | Use the {{ui:Layers}} panel and {{ui:Properties}}. |
| The Startup Suite and aliases kept on your computer or synced | They are kept in this browser; the desktop app and the cloud service will keep them for you. In Studio, `acad.lsp` and `acaddoc.lsp` are read from a support folder you choose (Load applications). A sheet set can name a support folder, inside its own folder or anywhere on the computer or a shared drive, and Options holds a folder of your own, with fonts, line types, patterns, plot styles, palettes, aliases and scripts: see [Sheet sets](topic:sheet-sets). A folder kept on a server for the whole company is not built. |

## Help

The help describes this build. When something is added, it moves out of this page and into the walkthroughs.
