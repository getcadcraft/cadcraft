---
title: Open a DWG, edit it and save a copy
summary: Open a drawing someone sent you, check what came in, make a change, and send back a copy as DWG or DXF.
section: tasks
order: 140
keywords: dwg, dxf, open, import, export, save, r12, round trip, consultant, xref, check drawing, saveas, save as, dwg save, format, objects of other programs, proxy objects, made by
---

## What you will do

Open a DWG from a consultant, check what CadCraft could and could not show, add a note, plot a sheet to PDF and save a copy to send back, as DWG or DXF.

## Open the file

1. Press {{key:Mod+O}}, or click {{ui:Open}}.
2. Choose the `.dwg` file.

If the drawing is damaged and you have its backup (`.bak`) or autosave file (`.sv$`), open that the same way: see [Opening a backup](topic:files#opening-a-backup).

The status line shows "Reading …" while the drawing is read. When it is done, the drawing fills the screen, and the history says, for example, "Opened plan.dwg: 18,240 objects on 64 layers", with how long it took.

:::offline
You are offline. If the {{ui:Save for offline}} button reads "Offline ready", DWG files open normally. If not, and no DWG has been opened in this tab yet, opening a DWG can fail because CadCraft's DWG reader is fetched with the first DWG: open a DXF instead, or save CadCraft for offline use next time you are online. See [Working offline](common:offline).
:::

## A big file: the card, Stop and Esc

A file that takes more than a moment to open shows a card in the middle of the window: **Opening** and the file's name, its size, the seconds so far, a line that says what it is doing (**Reading the file…**, **Reading the drawing…**, **Putting it in…**, **Building the picture…**), the number of objects read so far and a bar. A small drawing opens with no card.

Press **Stop**, or **Esc**, and the open ends. The command line says the open was stopped. The drawing you had is as it was: the same tabs, the same objects, and not marked as changed if it was not before. If the file was already going into a new tab, that tab is closed again; if it was going into an empty drawing, that drawing is empty again.

While the picture is built, and for a DWG that the page itself reads (a small one, or when the background reader is not available) and for {{cmd:RECOVER}}, the bar is a moving stripe and Stop is hidden, because the work cannot be ended part way. Open the file again at any time: it opens as it always did.

## Check what came in

1. Look at the {{ui:Drawing}} section of the left panel: format and version, units, number of objects and layers, and sheets.
2. Read the "About this file" box under it, if there is one.

The box lists:

- **Not shown yet:** objects CadCraft cannot draw yet, by kind and count. They are left out, not guessed at.
- **Layouts (sheets) came in:** open them with the tabs under the drawing.
- **Dimensions that could only be read as drawn.**

3. Click through the tabs under the drawing to see each sheet.
4. Check {{ui:Units}} in {{ui:Current settings}} (nothing selected, {{ui:Model}} tab). If it says {{ui:Unitless}} but you know the drawing is in millimeters, set it, so that sheet and plot scales read right.

:::tip
If you expected a part of the drawing and cannot see it, check the {{ui:Layers}} panel: the layer may be off or frozen in the file. Click its name to make it current; that turns it on.
:::

## Objects of other programs

Some drawings hold objects that only the program that made them understands, such as the walls, doors and fixtures of a building or plant program. Many of these carry a picture of how that program last drew them, and CadCraft shows that picture.

- Each one is **one object**: click it to select it, snap to the ends, middles and centers of its lines, plot it, and hide it by turning off or freezing its layer.
- {{ui:Properties}} shows its {{ui:Object type}} and, under {{ui:Made by}}, the program's name. Both are read only.
- You can move, copy, rotate, mirror, scale and erase it. {{cmd:EXPLODE}} turns it into ordinary lines, arcs and text.
- Saved as **DWG**, it is written as a block that looks the same. Its own data is not in that file, so the program that made it no longer treats it as its object. Keep the original file.
- Saved as **DXF**, an object you have not changed in a drawing you opened from a DXF is written back as it came. A changed or copied one is written as a block.

What is shown is the saved picture, not the object itself: it does not update when you move things around it. An object without a saved picture stays on the {{ui:Not shown yet}} list.

## Data records on objects

Other programs and add-ons can keep their own data on an object, in records called XRECORDs: a survey number on a point, for example. CadCraft does not show or use them, and in the lab build it keeps them with the object.

- Opening a **DWG** and saving a **DWG** keeps them. So do copy and paste, cut and paste (in the same drawing or another tab), and {{cmd:WBLOCK}}. Every copy gets records of its own.
- A record that points at other objects in the drawing is not kept, and neither are dictionaries inside dictionaries. When a drawing opens with such data, CadCraft says how many. Keep the original file if another program needs them.
- Saving as **DXF** does not write the records of a drawing you opened from a DWG.

## Make your change

1. Make a layer for your notes: click {{ui:New layer}}, type `NOTES` and press {{key:Enter}}.
2. Type `DT` and press {{key:Enter}}.
3. Click where the note goes.
4. Type a text height that suits the drawing (see [Add text and labels](topic:text)) and press {{key:Enter}}.
5. Press {{key:Enter}} to keep the rotation at 0.
6. Type your note and press {{key:Enter}}.
7. Press {{key:Enter}} again to finish.

Edits to imported dimensions are fine: as soon as you change one, CadCraft redraws it in its own style.

## Plot a sheet for review

1. Click the sheet's tab.
2. Press {{key:Mod+P}}.
3. Click {{ui:Download PDF}}.

See [Plot to PDF](topic:plot-pdf).

## A drawing as the start of every new drawing

{{cmd:NEWTEMPLATE}} keeps a drawing, or a DWG or DXF file you pick, as the template that {{cmd:NEW}} copies. Opening a file never uses it: a file you open shows its own layers and settings only. The file you picked as a template is kept as picked and is read at each {{cmd:NEW}}; the original on your computer is not touched. See [Your own template for new drawings](topic:getting-started).

## Save a copy

1. Press {{key:Mod+S}}, or click {{ui:Save}}.

You opened a DWG, so the browser downloads `<name>.dwg`, in the version the DWG came in. The history says, for example, "Saved a copy as Plan.dwg (DWG (AutoCAD 2018))." and lists, on the lines under it, anything that changed on the way.

2. Read those lines before you send the file. [What a DWG keeps and changes](topic:files#what-a-dwg-keeps-and-changes) explains each one.

Your original DWG is never changed. Every save is a new download.

## Save as DWG or DXF

To choose the format yourself:

1. Press {{key:Mod+Shift+S}}, or click {{ui:Save as}}.

The {{ui:Save a copy as}} dialog opens with five choices, each with the file name it will give: {{ui:DWG}}, with its {{ui:Version}} list, {{ui:DXF R12}}, {{ui:DXF 2000}}, {{ui:DXF 2000 (binary)}} and {{ui:DXF 2000 (CBOR)}}. The drawing's current format and version are already picked.

2. Click the format you want. For DWG, pick the version the other office uses, or an older one: AutoCAD 2018, 2013, 2010, 2007, 2004 or 2000.
3. Click {{ui:Save}}.

In Chrome, Edge, Opera and Brave, the browser then opens its own window where you type the file name and pick the folder, and the history says "Saved" with the name. In other browsers, such as Firefox and Safari, the copy downloads to your Downloads folder. From now on, {{key:Mod+S}} saves this drawing in that format, and new drawings start with it too, in this browser. {{ui:Cancel}} or {{key:Esc}} saves nothing, and the history says "Not saved."

Which one to pick:

- **DWG** keeps the most: sheets with their viewports, real dimensions, hatch patterns, layer and block names as you typed them, and multi-line text as multi-line text. The AutoCAD 2000 version opens in the most programs; 2004 and later also keep true colors.
- **DXF 2000** is a text file that keeps almost what a DWG keeps: every sheet as a layout with its viewports, real dimensions, hatch patterns, true colors, lineweights, linetypes, and names as you typed them. It opens in AutoCAD 2000 and later and most CAD programs. Multileaders become the lines, arrowheads and text they draw. A DXF opened in version 2000 or later saves as DXF 2000.
- **DXF 2000 (binary)** holds the same content as DXF 2000 in the binary form of the format: a smaller file that keeps every number exactly. Binary DXF files from other programs open like text ones, and a drawing opened from a binary DXF saves back as binary.
- **DXF 2000 (CBOR)** holds the same content as DXF 2000 in one `.cbor` file, a standard open binary data format that most programming languages read with a library. Pick it when a script or a tool of your own will read the drawing. CadCraft opens it again with {{ui:Open}} like any drawing, and a drawing opened from a `.cbor` file saves back as CBOR. Other CAD programs do not open it, so send a DWG or DXF to another office.
- **DXF R12** opens in almost any CAD program. It keeps the first sheet with its viewports, and CadCraft's other sheets. It simplifies newer things, such as multi-line text and hatches.

## DXF choices: decimals, objects, preview picture

When a DXF format is picked, the dialog shows **{{ui:DXF choices}}** under the list (0.16 lab build):

- **{{ui:Decimals}}**: 16 (the start) writes the numbers in full. A smaller number, down to 0, rounds coordinates and lengths in the file. Angles, scale factors and your drawing itself are not changed.
- **{{ui:Objects}}**: {{ui:Whole drawing}}, or {{ui:Selected objects}} (select them first, then save). A selection is saved as a copy named "… selection", with only the layers, blocks (nested ones too) and styles those objects use. Your drawing keeps its own file and stays as it was. Sheets are not part of a selection: objects selected on a sheet go into the model of the copy.
- **{{ui:Preview picture}}**: puts a small picture of the view in the file (DXF 2000 and later, text or binary). It starts as {{ui:Settings}} › {{ui:Save a preview picture in the file}} says. DXF R12 and CBOR carry no picture.

The choices stay as you left them until you close the page. {{key:Mod+S}} afterwards writes the drawing in full again.

At the command line, `-SAVEAS` asks the same things one at a time (format, DXF version, decimals, objects, preview), so a script can give them: `-SAVEAS`, `X`, `2018`, `3`, `W`, `N`.

## What the other office will see

In a DWG:

- Lines, arcs, circles, ellipses, polylines, text, multi-line text, blocks with their attributes, solid fills, hatch patterns and layers as you see them.
- Real dimensions: the other program re-measures them when they are stretched.
- Every sheet, with its paper and its viewports.
- Multileaders as multileaders. In the AutoCAD 2000 version, true colors become the nearest standard color.

In a DXF R12:

- Lines, arcs, circles, polylines, text, block references and dimensions as you see them. Dimensions stay real dimensions.
- Layer names in capitals, with spaces turned into `_`.
- The first sheet as the drawing's paper space, with its viewports. Further sheets arrive as blocks named `CCLAYOUT_1` and so on; if they need every sheet as a layout, plot PDFs of each sheet for them as well.
- Multi-line text as separate lines, ellipses as polylines, hatches as outlines.

Either way, anything listed as "Not shown yet" when you opened the DWG is **not** in the copy, unless the history says it was kept: a DWG's OLE objects and its 3D solids, in model space and in blocks, are written back when you save as DWG. Tell them, and send a PDF as well.

## Common mistakes

- **"CadCraft opens DWG and DXF drawings."** The file has another extension. Check it is a `.dwg` or `.dxf`.
- **"This drawing could not be read."** The DWG is damaged or in a version the reader does not handle. Ask for a DXF, or for the DWG saved in an older version.
- **"This CBOR drawing ends in the middle of a value."** The `.cbor` file is cut short or damaged. Ask for the file again; RECOVER does not read CBOR files.
- **"This binary DXF ends in the middle of an object."** The file is cut short or damaged. Type RECOVER to open what can be read, or ask for the file again.
- **The saved file is called `name (1).dwg` or `name (1).dxf`.** The browser does that when a file with the same name is already in the folder.
- **They have an older program that cannot open the DWG.** Save as DWG with {{ui:Version}} {{ui:AutoCAD 2000}}, or as {{ui:DXF R12}}: almost any CAD program opens it.
- **Parts of the drawing are missing.** Linked drawings (xrefs) are not loaded until you pick their files ({{cmd:XREF}}, `R`), and pictures show as frames with their file names.
