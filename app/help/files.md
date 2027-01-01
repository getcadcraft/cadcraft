---
title: Files: what opens, what saves
summary: The formats CadCraft opens, saves and exports, what is kept or converted, and where the files go.
section: start
order: 30
keywords: bak, sv$, backup, autosave file, keep a backup, backup folder, xclip, clip, xclip boundary, bind clipped, dwg, dxf, pdf, r12, open, save, export, import, formats, conversion, download, saveas, dxfout, save as, dwg save, format, qsave, xref, xattach, linked drawing, external reference, bind, reload, detach, overlay, nested, linked drawings panel, find in a folder, repair links, moved files, xrefpanel, ifc, building model, floor plan from a model, level, cut height, plan settings
---

## At a glance

| Format | Open | Save | Notes |
|---|---|---|---|
| DXF (text or binary, any version) | Yes | Yes, as DXF R12, or as DXF 2000, 2004, 2007, 2010, 2013 or 2018, text or binary | A binary DXF opens like a text one and saves back as binary. A DXF saves back in the version it came in. |
| DWG | Yes | Yes, as DWG (AutoCAD 2000, 2004, 2007, 2010, 2013 or 2018) | Read and written by CadCraft's own DWG library (AutoCAD R13 to 2018 files). Your DWG is never changed. Damaged files, or versions the reader does not handle, are refused with a message. |
| Laser project file (`.lbrn`, `.lbrn2`) | Yes, in the 0.16 lab build | No: save as DWG or DXF | Shapes, groups, curves, text, pictures and each layer's speed, power and passes: see [Open a laser project file](topic:laser-cutting#open-a-laser-project-file). |
| Layered picture file (`.psd`, `.psb`) | Yes, in the 0.16 lab build: a picture per layer, or one picture ([Pictures](topic:pictures)) | Pictures only, with {{cmd:PSDOUT}} | Layer names, opacity, blend modes, visibility and folders are kept |
| PDF | Brings a page in: as an underlay or as objects ([PDF underlays](topic:pdf-underlay)) | Yes, by plotting | Vector PDF of a sheet, or of the model at a scale. |
| Web page (HTML) | No | Yes, by plotting | One `.html` file of a sheet or the model that opens offline in any browser, with pan, zoom, a layer list and a distance measure ([Plot to PDF](topic:plot-pdf#save-as-a-web-page)). |

A drawing can also be shown, or edited, inside another web page with one frame or one script line: see [CadCraft in a web page](topic:embed-in-a-web-page) (lab build).

Each drawing you open (or start with {{ui:New}}) gets its own tab over the drawing area; a new drawing nobody has touched yet is used instead of adding a tab. Click a tab to switch, its {{ui:×}} to close it (CadCraft asks first if there are unsaved changes), or tile the open drawings side by side: see [Split the screen](topic:split-screen).

In the 0.16 lab build a **middle click** on a tab closes that drawing, as its {{ui:×}} does. A **right click** on a tab (or the menu key) opens its menu: {{ui:Save}}, {{ui:Save as…}}, {{ui:Close}}, {{ui:Close the others}}, {{ui:Close all}}, {{ui:Copy the file path}} and tiling side by side. {{ui:Copy the file path}} is greyed for a drawing never saved; a web browser does not tell a page where a file is, so there it copies the file name. {{ui:Settings}} › {{ui:Drawing tabs}} puts the tabs {{ui:Above the ribbon}} or {{ui:Below the ribbon}} (the start: over the drawing area).

`SAVEAS` also offers choices for DXF files: decimals, the selected objects only, and the preview picture ([Open a DWG and save](topic:open-dwg-save-dxf#dxf-choices-decimals-objects-preview-picture)).

## Opening a drawing

- Press {{key:Mod+O}}, click {{ui:Open}}, or type `OPEN`, then choose the file.
- Or drag a `.dwg` or `.dxf` file onto the drawing area.
- A backup or autosave file (`.bak`, `.sv$`) opens the same way: see [Opening a backup](topic:files#opening-a-backup).

The file is read inside your browser. It is not uploaded anywhere. The history reports how many objects and layers came in and how long it took, and the {{ui:Drawing}} section of the left panel shows the format, for example "DWG 2018 (AC1032)".

The DWG reader is part of CadCraft and is fetched with the first DWG you open after the page loads (a few hundred KB), so there is no separate download to wait for. It reads the file in the background, so the page keeps responding while a big DWG opens.

A DXF is read in pieces of about 4 MB, never as one block of text, so a DXF over 512 MB opens too. What limits it is your computer's memory: while a DXF opens, expect it to use roughly 16 to 20 times the file's size (a 100 MB DXF with about 690,000 objects used about 1.5 GB in our test).

### What comes in

- Lines, arcs, circles, polylines (with arc segments), ellipses, points, text and multi-line text, solids, hatches (the standard patterns drawn as their lines, others as a flat tone), block references with their attributes (values you can edit; see [Block attributes](topic:attributes)), dimensions, and layouts with their viewports.
- Splines come in as splines (degree, control points, knots, weights, fit points); see [Splines and polylines](topic:splines).
- Multileaders with one leader line and text come in as CadCraft multileaders you can edit (see {{cmd:MLEADER}}). Others (with a block, several leader lines or curved lines) are drawn as the other program drew them and move as one; the history says how many.
- Pictures (images) show as a frame with the picture's file name until you give CadCraft the file with {{cmd:IMAGE}}: see [Pictures in a drawing](topic:pictures#show-the-pictures-a-dwg-uses). Wipeouts hide what is under them, in the draw order the file gives: see [Wipeouts](topic:text#hide-what-is-under-a-note-with-a-wipeout).
- Tables in a DWG come in as the other program drew them.
- 3D faces in model space come in on the {{ui:3D}} tab, not as 2D objects; so do those inside blocks, once per block reference in the model. In a block and on a sheet they are also drawn flat, as outlines. See [Model in 3D](topic:3d-solids).
- Layers keep their color, on, frozen, locked and plot settings. DEFPOINTS never plots.
- Dimensions become real, editable CadCraft dimensions where their points can be read. They are first shown exactly as the other program drew them; as soon as you change one, CadCraft redraws it in its own style.
- Each layout becomes a sheet tab. In the other program every layout has a hidden first viewport that is the sheet itself; CadCraft leaves that one out.

### What does not come in yet

Anything CadCraft cannot draw is counted, not guessed at. The "About this file" box in the left panel lists it as "Not shown yet:" followed by each kind of object and how many. Typical cases are tables in a DXF, meshes, and 3D solids inside blocks. 3D solids, regions and bodies in model space show on the 3D tab (see [Model in 3D](topic:3d-solids#solids-from-other-programs)). Viewports twisted in the file show turned, as there, and keep their twist when you save; so do the current UCS, the named UCSs and a turned view.

Text is drawn in one Helvetica-style font. A label that fits on one line in the original program's narrower font can wrap onto two lines in CadCraft.

## Bringing in a text document

A `.docx` file opened or dropped here becomes paragraph text, tables and pictures: see [Bring in a text document](topic:bring-in-a-text-document) (0.16 lab build).

## Opening a backup

A `.bak` or `.sv$` file is a drawing under another name, so there is no need to rename it. Choose it with {{ui:Open}} (the kind {{ui:Backup and autosave files}}) or drag it onto the drawing area. CadCraft looks at what is inside: a DWG or a DXF opens; anything else is refused with "This backup is not a drawing". If the drawing inside is damaged and will not open, {{cmd:RECOVER}} takes a `.bak` or `.sv$` file too. This is in the 0.14 lab build.

- The drawing is named after the file without its extension (`plan.bak` opens as `plan`) and counts as unsaved.
- The first {{ui:Save}} asks for a name, so the backup you opened is not written over. In a browser without a save window (Firefox, Safari), the drawing downloads as a new file instead.
- In Chrome, Edge and other browsers of that family, the browser's file window cannot list `.sv$` by type: choose {{ui:All files}} in it, or drag the file in.

## Keep a backup when saving

In the 0.14 lab build, {{ui:Settings}} › {{ui:Keep a backup when saving}} (with the file settings) is {{ui:Off}} until you choose where. On each save, the drawing **as it was before that save** is written as a `.bak` file, replacing the backup from the save before. The first save of a drawing you opened keeps it as it was when opened. A new drawing has nothing to back up until it has been saved once, and a {{ui:Save as}} to a new name starts afresh.

- {{ui:Beside the drawing}}: `plan.bak` next to `plan.dwg`, replacing any `plan.bak` there. The first time, CadCraft asks for the folder the drawing is in (a folder above it will do, and covers everything inside). The drawing must have been opened from a file there.
- {{ui:One folder for all}}: every backup goes into the folder you pick with {{ui:Choose folder}}. Two drawings with the same name get two backups: in the desktop app the name carries the drawing's folder (`plan [Site A 1a2b3c4d].bak`), in a browser, which does not tell a page where a file is, a number (`plan (2).bak`).

**In a browser** this needs folder access (Chrome, Edge, Opera, Brave); the browser may ask you to allow the folder again after a restart. {{ui:Save}} still downloads the drawing itself; only the backup is written into your folder. In Firefox and Safari the setting says it is not offered.

The history names each backup written. If one cannot be written, the drawing is still saved and the history says why. CadCraft keeps one backup per drawing, not a series of older ones.

## Saving

{{ui:Close}} in the {{ui:File}} group (or the command {{cmd:CLOSE}}) closes the open drawing, asking first when it has unsaved changes; closing the last drawing leaves a new, empty one.

{{cmd:CLOSEALL}} closes every open drawing in one step ({{ui:Close all drawings}} under {{ui:Close}} in the File menu of the ribbon layouts, or under {{ui:View}}, {{ui:More}}). One new, empty drawing is left, and the history says how many were closed. Drawings without unsaved changes close without a question. When some have changes, one question names them: {{ui:Cancel}} leaves everything as it is, {{ui:Close all without saving}} loses those changes, and {{ui:Ask for each}} shows each changed drawing in turn and asks the same question as closing its tab. {{ui:Cancel}} there stops: that drawing and every drawing not yet closed stay open. While a file is still being read, run the command again once it has opened. {{cmd:CLOSEALL}} closes the drawings of this window only. Like {{ui:Close}}, its menu entry is greyed out when the only drawing is a new one you have not touched. It has no settings. This is in the 0.16 lab build.

There are three ways to save. Each one downloads a copy.

- **Save**: press {{key:Mod+S}}, click {{ui:Save}}, or type `SAVE` (also `QSAVE`). It saves in the drawing's format: DWG if you opened a DWG, DXF if you opened a DXF. A DWG keeps the version it came in (a 2018 file saves as 2018). A new drawing uses the format and DWG version you last chose in Save as in this browser; if you never chose one, DWG in the AutoCAD 2000 format.
- **Save as**: press {{key:Mod+Shift+S}}, click {{ui:Save as}}, or type `SAVEAS`. The {{ui:Save a copy as}} dialog offers {{ui:DWG}}, with a {{ui:Version}} list (AutoCAD 2018, 2013, 2010, 2007, 2004 or 2000), {{ui:DXF R12}}, {{ui:DXF 2000}} (a {{ui:Version}} list for the text and one for the binary: 2018, 2013, 2010, 2007, 2004 or 2000) and the CBOR form, each with the file name it will give, and the drawing's current format and version already picked. Click {{ui:Save}} to download, or {{ui:Cancel}} (or {{key:Esc}}) to save nothing; the history then says "Not saved." What you choose sticks: {{key:Mod+S}} uses it for this drawing from then on, and new drawings in this browser start with it.
- **DXFOUT**: type `DXFOUT`. It always downloads a DXF R12 copy, and the next {{key:Mod+S}} still saves in the drawing's own format.

**Which DXF version.** The version changes what the file holds, not only its label. From 2004 a gradient hatch is a real gradient and transparency is the file's own (a 2000 file cannot carry it, and the save says so). From 2007 the text is UTF-8, so every language is written as it is; before that, characters outside the file's code page are written as `\U+` escapes, which every program reads. Newer files also carry the header settings of their version. A DXF opened here keeps what CadCraft does not draw (see below), so a version older than the one it came in drops only what that older version cannot hold.

**Kept from Open to Save.** When you open a DXF, the objects CadCraft has no use for stay with the drawing and go back into the file when you save it as DXF: entities of types it does not draw (tolerances, surfaces, helixes, lights and the like), their extension dictionaries, records such as XRECORD, the other program's own dictionaries, classes, named viewports, linetypes with shapes or text, header settings, and tables it does not know. Each keeps its handle and its owner. They cannot be selected or edited here. If you delete the thing a kept object belonged to, it goes with it, and a kept object that needs a newer version than the one you save is left out; the save says how many.

**Names in other capitals.** In a DXF, `Walls` and `WALLS` are the same layer, and some programs write a name one way in the list of layers and another way on an object. The object opens on the layer of the list, and a block reference finds its block the same way. Two layers or blocks that the file itself lists apart stay apart. A name with letters that an older DXF writes as `\U+` escapes, such as `Wände`, opens as it was typed.

**Old code pages.** A DXF in an old code page (the DOS pages 437, 850, 852, 855, 857, 860, 861, 863, 864, 865, 866 and 869, the Windows pages 1250 to 1258, the Cyrillic, Greek, Turkish, Baltic, Thai, Chinese, Japanese and Korean pages, ISO 8859 and Mac Roman) opens with its text right. The Korean Johab page is not read.

**The view.** A drawing saved here opens on the view you left it at, in CadCraft and in other programs: the file keeps the center and height of the view in its active viewport record. Each sheet's own view is kept apart from the model's. {{ui:Settings}} › {{ui:When a saved drawing opens}} switches to {{ui:Zoom to the whole drawing}}. A file whose saved view does not show its drawing always opens zoomed to the whole drawing.

The browser downloads `<drawing name>.dwg` or `<drawing name>.dxf`. Every save is a **new download**; the file you opened is never overwritten or changed. The history confirms it, for example "Saved a copy as Plan.dwg (DWG (AutoCAD 2018)). Your original Plan.dxf is unchanged." For a DXF it says "(DXF R12, opens in any CAD program)". The lines under it list anything that changed on the way.

When CadCraft runs in the desktop app, saving works the way it does in other desktop programs: {{key:Mod+S}} writes the drawing back to the file you opened, in its own format and version, and the history says where it was saved. {{ui:Save as}} and the exports show the system's save dialog, and a `.dwg`, `.dxf` or `.ccsheets` file you double-click opens in CadCraft.

For a PDF, plot instead (see below).

### If the file changed on disk

In CadCraft Studio, the desktop app, {{ui:Save}} writes into the file you opened. If another program or computer has written that file since you opened or last saved it, Studio asks before it writes anything and gives the time of the change: {{ui:Save over it}} writes your drawing over the changed file, {{ui:Save as a new file}} keeps the changed file and asks where to save yours (suggested: the name with " (2)"), and {{ui:Cancel}} writes nothing and leaves your drawing unsaved. A file that nobody else touched saves without a question. In a browser {{ui:Save}} downloads a copy, so the file you opened is never written over. This is in the 0.16 lab build.

## What a DWG keeps and changes

CadCraft writes the DWG itself, inside your browser, with the same DWG library it reads with. Pick the version in Save as: the AutoCAD 2000 format (file version AC1015) opens in the most programs, old ones included; the newer formats (2004, AC1018, up to 2018, AC1032) also keep true colors. Nothing is uploaded, and saving a DWG works offline.

Each version is checked by reading the saved files back with three other programs' DWG readers and with CadCraft itself. A CadCraft DWG has not been opened in AutoCAD itself yet.

### What a DWG keeps

- Lines, arcs, circles, ellipses, points, and polylines with their arc segments.
- Single-line text with its alignment and width factor.
- Multi-line and wrapped text, as multi-line text. The other program wraps it again from the same width.
- Object colors: by layer, by block, the 255 standard colors, and true colors in the 2004 format and later.
- Layers with their color, linetype, lineweight and their on, frozen, locked and plot settings; objects' own linetypes, lineweights and linetype scales, the linetype patterns and the drawing's linetype scale.
- The drawing units and the length format (decimal, feet and inches, fractions…).
- Blocks with their base point and attribute definitions, including invisible, constant and preset ones.
- Block references with their scale, rotation and attribute values.
- Solid fills, and patterned hatches with their pattern, scale and angle (the pattern's own lines, so other programs draw the same lines CadCraft does).
- Dimensions, as real dimensions: other programs re-measure them when they are stretched. Each keeps its own settings (text height, arrow size, decimals, length format) and its text, and carries the drawn copy every DWG dimension has.
- Dimensions CadCraft can only show as drawn (an angular dimension between two lines, for example), as the dimensions they were. You can move them, and copy them with COPY; one that is turned, scaled, changed or pasted from the clipboard is saved as a block, and the history says so.
- Leaders, as leaders. A leader stays tied to its note for other programs while you change neither of them.
- Sheets (layouts): each sheet with its paper size and units, what is drawn on it, and its viewports with their view and scale.
- Named views.
- Multileaders, as multileaders.
- Layer and block names as you typed them, in upper and lower case. (DXF R12 writes them in capitals.)

### What a DWG changes

Each of these is listed in the history after you save, when it applies to your drawing.

| In CadCraft | In the saved DWG |
|---|---|
| True colors (picked with the color picker), in the 2000 format | The nearest standard color: the 2000 format has only the 255. Save as 2004 or later to keep them |
| Named views of a sheet | Paper-space views: a DWG does not say which sheet, so when CadCraft opens the file again they belong to the first sheet |
| Multi-line text with a width factor | Normal letter width: in a DWG the width factor applies only to single-line text |
| Layer or block names with characters DWG does not allow | Changed: a name from a linked drawing such as `Base\|Walls` becomes `Base$0$Walls` (the way binding a linked drawing names it), and other characters become `_` |

### Why R12, and what converts

When you save as DXF, CadCraft writes DXF R12, the version every CAD program can open. It is older than some features, so a few things are written in a simpler form:

| In CadCraft | In the saved R12 file |
|---|---|
| Multi-line text | One text object per line |
| Ellipses | Polylines that follow the ellipse |
| Hatches (from opened files) | Their outlines only |
| True colors (picked with the color picker) | The nearest standard color |
| Lineweights, and objects' own linetype scales | Left out: R12 has neither (linetypes are kept) |
| Layer and block names | Written in capitals; spaces and other characters become `_`, and names are cut to 31 characters ("Title block" becomes `TITLE_BLOCK`) |
| Layers set not to plot | Other programs will plot them (CadCraft remembers the setting when the drawing has a sheet) |
| Dimensions | Real dimensions with their own drawn block, so other programs show them as you see them |
| Multileaders | The lines, arrowhead and text they draw |
| Named views | Kept, with names in capitals; a sheet's views come back on the first sheet |
| Several sheets | The first sheet is the paper space every program shows; the others are kept as blocks named `CCLAYOUT_1`, `CCLAYOUT_2` … which CadCraft turns back into sheets when it opens the file |

The history lists each of these that applied to your drawing.

:::tip
To keep working on a drawing over several days, save as DXF and open that DXF next time. Everything CadCraft can draw survives the round trip, including dimensions, blocks and all sheets.
:::

## Linked drawings (external references)

{{cmd:XATTACH}} (`XA`, or {{ui:Blocks}} › {{ui:More}} › {{ui:Link a drawing (xref)}}; in the PRO-cad1 Ribbon layout {{ui:Insert}} › {{ui:Reference}} › {{ui:Link a drawing}}) links another DWG or DXF: pick the file, answer `Kind [Attach/Overlay] <Attach>` ({{key:Enter}} for attach), then click where it goes ({{key:Enter}} puts it at 0,0). It comes in as one block named after the file, at the right scale when the two drawings have different units. Its layers and blocks keep their names with the link's name in front — `Plan|Walls`, `Plan|Door` — so they never mix with yours: turn the linked layers on and off, freeze or lock them like your own. Outside an [edit in place](topic:files#edit-a-linked-drawing-in-place) a link is read-only: change it there, or change the other drawing and reload it. What you set on a link's layers (color, linetype, lineweight, on/off, freeze, lock, plot) is kept when you reload it, when you save and open the drawing, and when another drawing links this one.

**Several drawings at once** (0.15 lab build): choose more than one file in the picker. Attach or overlay is asked once, you give one insertion point, and each drawing goes there at its own scale. The command line has a line for each file linked. A file that cannot be read, that would link your drawing back to itself, or whose name a linked drawing already has (`Plan.dwg` and `Plan.dxf`) is named with the reason, and the others are still linked. One Undo takes all of them back. The {{ui:Linked drawings}} panel does the same with its {{ui:Attach…}} button.

{{cmd:XREF}} (`XR`): `?` lists the links (loaded or not, which file, how many references); `A` attaches; `R` reloads one from its file (pick the file again: the browser cannot reach your folders on its own); `B` binds one when you want it inside the drawing (it becomes ordinary blocks and layers named `Plan$0$Walls`); `D` detaches one (its references and layers go); `K` changes its kind. Each is one undo step.

### An IFC building model as a link

{{cmd:XATTACH}} and the panel's {{ui:Attach…}} also take an IFC file (.ifc, lab build). One level of the building comes in as a flat plan. After you pick the file, choose:

- **Level.** Each level is listed with its height and its number of elements.
- **Cut height above the level**, in the drawing's units (1200 mm to start). The plan is cut there, so a wall is open where a door or window crosses that height and closed where it does not.
- **Show what lies below the cut.** Floors, stairs and other elements under the cut show their edges.
- For a model whose coordinates are very large: **Place the model at the picked point**. Unticked, the model keeps the coordinates in the file, counted from the point you pick.

Then answer Attach or Overlay and give the point, as for a drawing. The link is named after the file and the level (`House-Level 1`), so one model can be linked at two levels. The linework is in millimeters and is scaled to the drawing's units. It lies on layers by element kind: `IFC-Wall`, `IFC-Column`, `IFC-Beam`, `IFC-Slab`, `IFC-Stair`, `IFC-Door`, `IFC-Window`, `IFC-Furniture`, `IFC-Roof`, `IFC-Railing`, `IFC-Other`, and `-below` layers with thinner lines for what lies under the cut. A door that the file says swings to the left or right is drawn as its leaf and swing arc; other doors show their cut shape. Runs of points on a circle become arcs.

What a plan link does not have: no 3D, no element properties, and no hidden line removal below the cut, so an edge under a slab still shows. Elements belong to the level the file puts them on; an element on no level is taken by its height.

{{ui:Plan settings}} in the {{ui:Linked drawings}} panel changes the level or the cut height and reads the file again. Reload, Detach, Bind, XCLIP, layer control and the note about a changed file work as for a linked drawing. The drawing keeps the level and cut height when you save it as DWG or DXF. The saved drawing points to the IFC file, so bind the link before you hand the drawing to someone who works in another program. A file over 200 MB, or a level with more than 2 million triangles, asks before it is read.

### Attach or overlay

Overlays, links inside a linked drawing and the Linked drawings panel are in the 0.14 lab build.

An **attached** link goes along: a drawing that links yours sees it too. An **overlay** stays with your drawing: you see it, and a drawing that links yours does not. Use an overlay for a background you only need while you draw. The kind is saved in DWG and DXF.

### Links inside a linked drawing

When a linked drawing links other drawings, those show as well, except its overlays. Their names carry the whole way: `Base|Survey`, layer `Base|Survey|Spot levels`. A browser cannot open them by itself, so after you pick the file (and, with {{cmd:XATTACH}}, answer the kind) it lists the other files and you choose them ({{ui:Choose files…}}; {{ui:Leave not loaded}} goes on without). When CadCraft Studio opens a drawing it reads them from their saved path, then from beside the drawing that links them. Links that go in a circle (A links B, B links A) are not followed round: the command line names the files in order and everything else loads. Links load up to 16 deep. In a browser two files with the same name count as the same file.

A link inside a linked drawing is read-only here: its kind and path are kept by the drawing that holds it.

### The Linked drawings panel

{{ui:Blocks}} › {{ui:More}} › {{ui:Linked drawings}} (PRO-cad1 Ribbon: {{ui:Insert}} › {{ui:Reference}} › {{ui:Linked drawings}}; or {{cmd:XREFPANEL}}, `LINKS`) lists every link and what is inside it: name, kind, state (loaded, not loaded, file not found), saved path, found path and the number of references. {{ui:Attach…}} links one or several more drawings. Select a line, then {{ui:Reload}}, {{ui:Change path}} (type the new path, or choose the file), {{ui:Make overlay}} or {{ui:Make attached}}, {{ui:Detach}} or {{ui:Bind}}. {{ui:Bind}} here takes the whole link; to keep only the clipped parts use {{cmd:XREF}} `B`.

**Tree or list** (0.16 lab build). {{ui:Tree}} shows each link with what is inside it underneath. {{ui:List}} shows one row per link at any depth, with an {{ui:Inside}} column naming the link that holds a nested one; click a column heading to sort by it, and click again to turn the order. Sorting by {{ui:State}} puts the files not found and the links not used first. The row you picked stays picked when you change the view or the order, and CadCraft remembers your choice of view and sort in this browser.

**Links not used** (0.16 lab build). A link whose references you have all erased stays in the drawing, and its state reads {{ui:not used}} (with {{ui:file not found}} or {{ui:not loaded}} too, when that is also so). Place it again ({{cmd:INSERT}} and the link's name) and it is in use again. A link referenced inside a block definition that may still be used counts as used. A link inside a linked drawing reads not used when that drawing no longer refers to it; change that in the drawing that holds it. When at least one link of your drawing is not used, {{ui:Detach all not used}} appears: it asks once with the names and detaches them in one undo step.

{{ui:Find in a folder…}} repairs a project that has moved: pick one folder, and every link that is not loaded whose file name is in that folder or below it is loaded; the panel says how many of them were repaired. The new paths are written into your drawing, so save it to keep them. A browser does not tell a page where a folder is, so there the new path is written relative to the folder you picked (`.\Survey\Site.dwg`): pick your drawing's own folder to keep the paths right for other programs. Where the browser has no folder picker, choose the files themselves (several at once). CadCraft Studio writes the full path.

### At the side of the drawing, or as a window

(0.16 lab build) The same panel is also the {{ui:Linked drawings}} section of the side panel, so it can stay open while you draw. Open it with its heading, or choose {{ui:Dock}} in the window; {{ui:Open as a window}} goes back. {{cmd:XREFPANEL}} goes to the place you used last. The picked row, {{ui:Tree}} or {{ui:List}} and the sort are the same in both, and the section follows every attach, detach, bind, reload, erase, insert, Undo and Redo. With nothing linked it offers {{ui:Attach…}}. While a command is waiting for input, the section does not change links: finish or cancel the command first.

### Columns

(0.16 lab build) Drag the right edge of a column heading to widen or narrow it, and double-click the edge to fit what is in it. With the keyboard, put the focus on a heading and press {{key:Alt+Left}} or {{key:Alt+Right}}. To choose which columns show, right-click a heading (or press the menu key), or use the {{ui:Columns}} button at the end of the heading row; {{ui:Name}} always shows, and {{ui:Reset columns}} brings everything back. The window and the side panel each keep their own widths and columns in this browser. A narrow side panel starts without {{ui:Saved path}}, {{ui:Found path}} and {{ui:Changed since loaded}}, and shows each link's state and path under its name.

### When a linked drawing changes

CadCraft looks at every linked file when you come back to its window and every 30 seconds. When a file has been saved since it was loaded, a note says "B.dwg has changed since it was loaded" with {{ui:Reload}} and {{ui:Later}}. {{ui:Reload}} reads the file again at once (one undo step) and the {{ui:Changed since loaded}} mark in the {{ui:Linked drawings}} panel goes. {{ui:Later}} keeps the note away until the file changes again; the panel keeps showing {{ui:Changed}}. In a browser a file can be watched only when it was picked with the browser's file picker; a link picked any other way shows {{ui:cannot check here}}, and {{ui:Reload}} asks you to pick the file. {{ui:Open to edit}} opens the linked file in CadCraft Studio's new window; in a browser it tells you to open the file in another window or tab. Either way, when you come back and the file has changed, the note offers {{ui:Reload}}.

### Edit a linked drawing in place

You can change a linked drawing without leaving yours. Select a reference of the link and type {{cmd:REFEDIT}}, choose {{ui:Edit in place}} on its right-click menu, or pick the link in the {{ui:Linked drawings}} panel and click {{ui:Edit in place}}. The link's objects become ordinary objects where the reference shows them, turned, scaled or mirrored with it, and the rest of your drawing is faded, shown or hidden as {{cmd:EDITFADE}} says. Every other reference of the link shows each change as you make it. Undo takes back the steps of the edit, as far as its start.

New objects go on the link's layers. An object drawn on your layer `Walls` goes on `Plan|Walls`, and in the linked file on `Walls`; the layer is made in the link when it has none of that name. The colors, freeze and other settings you gave the link's layers in your drawing stay yours and are not written into the linked file. A block of yours that you insert during the edit is copied into the linked file.

{{cmd:REFCLOSE}} (or the bar at the top) ends the edit:

- **Discard** leaves your drawing and the linked file as they were.
- **Save** writes the linked file in its own format and version: a DWG stays a DWG of the version it was, a DXF stays a DXF. Your own drawing is marked as changed only when something of yours changed too. Once the file is written, Undo in your drawing does not go back past this point.

How the file is written depends on how it was picked. A file picked with the browser's file picker is written directly; the browser asks for permission to write the first time. CadCraft Studio writes a link it found by its path. Where neither is possible, or you refuse the permission, the file comes as a download with the same name: put it in place of the old file, then {{ui:Reload}} the link.

The edit does not start, and a line says why, when the link is not loaded, is reached only through another link, is an IFC model, is open by someone else, or has changed since it was loaded ({{ui:Reload}} it first). It also does not start when the reference is scaled differently across and up (pick another reference of the link), or when the file holds objects that could not be kept when it is written again. Reload a link first when your drawing no longer has its file at hand, for example after you closed and reopened the drawing in a browser.

### Who has it open

The {{ui:Who has it open}} column reads the lock files beside the linked drawing (CadCraft's own and the ones other DWG programs leave) and says, for example, "open by Ada Park on DRAFT-07 since 09:12", "stale lock" (nobody has refreshed it for minutes: the other window may have closed without saving) or "not open". It only reads: CadCraft never writes a lock for a link. A browser cannot read lock files, so there it says "not visible here"; CadCraft Studio shows them.

{{cmd:XCLIP}} (`XC`) clips block references and links: select them, `N` for a new boundary, then `R` and two corners or `P` and the points of a polygon ({{key:Enter}} closes it); `D` removes the clip. Only what lies inside shows and plots, and the clip moves with the reference. DWG and DXF 2000 keep clips; DXF R12 saves the reference whole and says so. When you bind a link that has clipped references, {{cmd:XREF}} `B` asks: `A` binds everything, `C` keeps only each reference's clipped part (lines and arcs are cut at the boundary; texts and nested blocks stay when their insertion point is inside).

A drawing you save keeps each link as a link: the file names the other drawing, each reference keeps its place, scale, turn and {{cmd:XCLIP}} boundary, and what you set on the link's layers (color, linetype, lineweight, on and off, freeze, lock, plot) is stored with them as the layers of an external reference (`Plan|Walls`). The other drawing's own objects are not written into your file, so the file stays as small as your own work. DWG (every version CadCraft writes) and DXF 2000 keep all of it; DXF R12 keeps the link, its references and its layers' colors, linetypes, on, freeze and lock, and says in the save notes that it cannot keep clips, plot flags or lineweights.

In the web app, links load again when you open the drawing on the computer where you attached or reloaded them (Chrome and Edge remember the files you picked). If the browser still allows reading them, they load by themselves. After the browser was closed it may ask first: click {{ui:Load linked drawings}} on the card over the drawing, and allow it. A link the browser has not seen on this computer is listed on the card with {{ui:Choose files…}}: pick the files once, including the ones linked inside them. Firefox and Safari cannot keep access to a file, so there the card asks each time. {{ui:Later}} leaves the links not loaded; {{cmd:XREF}}, `R`, still loads one. The references, clips and layer settings are in place the moment it loads. In CadCraft Studio the links of a drawing you open load themselves when their files can be read: the saved path first, then the folder of your drawing; the command line says, for each link, whether it was loaded or could not be. Studio reads only files and folders you have opened or chosen, so a link beside your drawing may still ask for {{cmd:XREF}}, `R`. If your session stops and you recover the drawing, its links come back loaded.

To send a drawing with everything inside it, use {{cmd:ETRANSMIT}}, which packs the drawing and the files of its links (and of the links inside them, but not their overlays) into one zip with relative paths, or bind a link ({{cmd:XREF}}, `B`) so its objects become part of the drawing. Saving never binds a link by itself. A file that an earlier version saved already has its links bound: they are ordinary blocks and layers named `Plan$0$Walls`; they stay as they are. To link the drawing again, delete those blocks and layers if you no longer want them and attach the file with {{cmd:XATTACH}}.

## Open in 3D

{{ui:View}} › {{ui:More}} › {{ui:Open in ModelCraft}} ({{cmd:OPENIN3D}}) opens the drawing in the 3D modeling app in a new tab, as a DWG, without uploading it. Changes made there stay there; save them there. The menu item shows only where that app can take a handed-over drawing.

## Plotting a PDF

Press {{key:Mod+P}}, click {{ui:Plot}}, or type `PLOT`. The PDF is made inside the browser and downloaded, or opened in a new tab for printing. See [Plot to PDF](topic:plot-pdf).

## Sheet lists (.dsd)

{{cmd:PUBLISH}} saves and reads a sheet list as a `.dsd` text file: the sheets with their drawing, layout and page setup, the output choice, bookmarks and links. See [.dsd files](topic:plot-pdf#keeping-the-list-dsd-files).

## Where the files go

Every save and every plot is a download, so files land wherever your browser puts downloads: usually the Downloads folder. To choose a folder each time, change the download setting in your browser; [Browsers and computers](common:browsers) shows where.

The exception is a drive of your own: in the 0.16 lab build, with {{ui:Outside file sources}} switched on, a drawing can be opened from a WebDAV drive and saved back to it. See [Open from a drive of your own](topic:open-from-a-drive).

Nothing you open or save is sent to us. See [Where your files go](common:your-files).

## PLN and PLA project files

CadCraft opens DWG and DXF drawings, not Archicad's own files (`.pln`, `.pla`, `.tpl`, `.bpn`). Opening one tells you what it is. In Archicad, save the views or layouts you need as DWG and open those here, or export the model as IFC and open it in BimCraft. Where BimCraft can take the file over, CadCraft offers {{ui:Open in BimCraft}}.

## If the page closes before you save

CadCraft keeps a copy of every drawing you change, in this browser only, a moment after you stop editing. If the tab closes, the browser stops or the computer restarts before you save, CadCraft asks **Recover your work?** the next time it starts: {{ui:Recover}} opens the drawing again, unsaved, in its own tab. Saving the drawing removes its copy. See [Recover your work](common:recover).

### Autosave interval

In the 0.14 lab build, {{ui:Settings}} › {{ui:Global}} › {{ui:Sizes and panels}} › {{ui:Autosave interval}} sets two times, in whole seconds. {{ui:Seconds after the last change}} is how long CadCraft waits for you to stop editing before it writes the copy (2 by default). {{ui:Longest wait while you keep working}} is the most that unsaved changes may wait while you keep going without a pause (30 by default). Each runs from 1 second to 10 minutes, and the longest wait is never shorter than the first time. {{ui:Reset to 2 and 30 seconds}} brings the defaults back.

- It takes effect at once, also for a copy that is already waiting to be written.
- It is kept on this computer and is the same for every app and every open window: change it in one and the others follow.
- A short time on a very large drawing writes copies more often, which can slow editing; a long one means more work to redo if the browser stops.

## Online and offline

Opening, drawing, saving (DWG and DXF) and plotting all happen on your computer, so they work with no connection once CadCraft has loaded.

To use CadCraft with no connection at all, click {{ui:Save for offline}} in the bar at the top while you are online. The label counts up ("Saving 40 of 212") and ends at "Offline ready". The saved copy includes the DWG reader, about 5 MB in all, so **DWG files open offline too** once it is saved. Click the button again for {{ui:Save again (get the newest version)}} or {{ui:Remove the offline copy}}. "Could not save" means some files did not download: check the connection and click to try again. "Offline not available" means this browser window cannot keep a copy (private windows and some managed computers).

Without a saved copy, the DWG reader is fetched the first time you open a DWG after the page loads, so opening a DWG offline can fail; DXF files never need it. Don't reload the page while offline unless CadCraft is saved.

See [Working offline](common:offline) for the details.

:::offline
You are offline now. Drawings save as DWG or DXF and plot normally, and DXF files open. DWG files open if CadCraft shows "Offline ready", or if the DWG reader already loaded in this tab.
:::

## Constraints in files

Constraints and parameters (see [Constrain a drawing](topic:constraints)) are saved in both DWG and DXF. Each constrained object carries a small CadCraft note (extended data), and an unused block named `CADCRAFT_PARAMETRIC` holds the constraints and the parameter table. Other programs open the drawing normally and ignore both; they may delete the unused block when they purge. The notes refer to objects by their own key, not by the file's handles, so a program that renumbers handles does not break them. When another program has deleted or changed a constrained object, CadCraft drops the constraints on it when it opens the file and says how many. A file without them opens without constraints.

Extended data a routine or another program keeps on an object (text, numbers, points, layer names, control braces) is kept in DWG and DXF and written back, with the application names the file registered. {{cmd:XDLIST}} shows it and {{cmd:XDATA}} changes it. Handles inside extended data are not kept in a saved file, because handles are renumbered.

A sketch exported from a part modeler (`.json`) opens too: see [Move sketches to and from other part modelers](topic:solidworks-sketches).

## Not available yet

- Multileaders as multileader objects in a saved DXF (R12 has none: they are saved as what they draw).
- Pictures in a saved R12 DXF (they save as their frames; DXF 2000 and later, and DWG, keep them as pictures).
- Saving a newer DXF version than 2000.
- Cloud saving and sync between computers.

See [Not built yet](topic:not-built-yet) for the full list.

## Packing a drawing, bringing in GIS data, and saved previews

{{cmd:ETRANSMIT}} packs the open drawing with the drawings it links, its pictures, PDF underlays, fonts and plot style table into one zip, with relative paths, to send a job on. {{cmd:GISIMPORT}} brings a shapefile or GeoJSON file in as points, polylines and closed polylines, with the attributes on layers, extended data or block attributes. Save puts a small preview picture in DWG files (not version 2007) and DXF 2000 and later files, and {{cmd:PREVIEWFILE}} shows the pictures saved in files before you open them; Settings, Files turns the picture off. Studio also writes the `.dwl` and `.dwl2` lock files other DWG programs use beside a DWG it opens, and tells you when another program has the drawing ({{cmd:WHOHAS}}).
