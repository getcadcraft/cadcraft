---
title: Pictures in a drawing
summary: Place a PNG, JPEG, BMP, GIF, TIFF, JPEG 2000 or layered .psd picture, clip it to a rectangle or a polygon, show the pictures a DWG uses, and plot them sharp.
section: tasks
order: 87
keywords: large tiff, tiled tiff, bigtiff, big picture, orthophoto, imagecache, memory, psd, psb, layered picture, layers, blend mode, opacity, psdout, save as psd, pastearea, parea, copy area, copied area, markupcraft, true size, real size, overlay, ole, ole2frame, embedded object, paste picture, paste screenshot, ctrl+v, clipboard image, screenshot, picture, image, imageattach, iat, image, imageclip, clip, png, jpeg, jpg, logo, photo, raster, imagedef, xref, plot, pdf, resolution, jpeg 2000, jp2, j2k, jpx, geojp2, world file, at its location, embed
---

## What you will make

A company logo placed in a title block, clipped to the part you want, and a PDF in which it prints at its own resolution.

## Place a picture

1. Type {{cmd:IMAGEATTACH}} (or `IAT`) and press {{key:Enter}}. Pick a PNG or JPEG file.
2. `Specify the lower-left corner`: click, or type a point.
3. `Specify its width`: the width in drawing units. {{key:Enter}} keeps the offered width: one unit per pixel, or the width you gave this file last time (the prompt says which).
4. `Specify its rotation angle`: {{key:Enter}} for none.

The picture is one object: select it by its frame, and move, copy, rotate, scale or erase it like any block.

To use a picture that another drawing places, see [Content from a drawing](topic:content-from-a-drawing).

:::note
The picture file stays with the drawing while it is open. A saved DWG names the file, as other programs do; it does not hold the pixels. Keep the picture next to the drawing.
:::

## JPEG 2000 pictures

{{cmd:IMAGEATTACH}} takes JPEG 2000 files (`.jp2`, `.j2k`, `.jpx`) of up to 256 MB: color and grayscale, 8 or 16 bits (16 is shown as 8). A color picture keeps its see-through parts; a gray picture with a see-through channel is not read and stays a frame. You can also drop one on the drawing. {{cmd:IMAGE}} and the list of missing files take them too.

1. Type {{cmd:IMAGEATTACH}} and choose the file. If it has a world file (`.j2w`, `.jpw` or `.wld`) and a `.prj`, choose them in the same window.
2. Choose `Link` (the drawing names the file, as for other pictures) or `Embed` (the picture is kept inside the drawing, so no file is needed to see it again). An embedded picture holds the decoded pixels, at most 9 million of them; a larger one is made smaller, and see-through parts become white. The original file is not kept inside. A picture whose pixels are not square, or that is placed mirrored, stays linked.
3. If the file carries its place on the map, choose `At its location` or `Pick`. Otherwise give the corner, the width and the angle.

**At its location** reads the place from the file's georeferencing (GeoJP2), else from the world file, else from a map grid written inside the file. The corner, size and turn go through the drawing's map position (see [Map layers under the drawing](topic:map-layers)), so a meter drawing and a millimeter drawing both get true sizes. A file in another coordinate system has its corners converted. If the drawing has no map position, the file's coordinates are taken as drawing units. A file that does not name its coordinate system is taken to be in the drawing's. A `.prj` counts only together with a world file. A slanted (sheared) place, or a conversion that would bend the picture, is refused and you pick the place instead.

**Very large files.** A picture of more than 64 million pixels is shown at a reduced resolution, each step halving both sides. The command line and Properties give the true and the shown size; the drawing keeps the true size. This needs smaller copies inside the file, which most JPEG 2000 files have.

A file that cannot be decoded stays a frame, and the command line and Properties say why. Saved as DWG or DXF, a linked picture keeps its `.jp2` name and place; other programs need their own JPEG 2000 reader to show it.

## Large TIFF pictures

A TIFF of more than 40 million pixels, or one stored in tiles with smaller copies of itself inside, is read by its tiles. It attaches without being read whole, and you use it like any picture: move, turn, clip, fade, adjust, snap to its frame and plot it.

- **On screen** only the part you see is read, at the detail the zoom needs. While more detail is on its way you see a coarser version of the picture, so panning never waits.
- **In a plot** (PDF, SVG, PNG and the other picture files) only the plotted window is read, at the plot's dots per inch on the paper and never finer than the file. A PDF with {{ui:Pictures}} left at full resolution uses 300 dpi for these pictures.
- **Smaller copies** inside the file (often called overviews or a pyramid) are used when the zoom or the plot is coarse. A file without them works too: CadCraft averages the pixels as it reads them, so the first far-out view takes longer.
- **Memory.** Read tiles are kept up to a limit, 256 MB to begin with. Type {{cmd:IMAGECACHE}} to set it from 64 to 4096 MB; a higher limit re-reads less and uses more of your computer's memory. It is a setting of this browser, not of the drawing.
- **What is held.** A file you pick that is over 64 MB stays on your disk and is read piece by piece. A picture CadCraft gets as a whole (found in a folder you chose, or a smaller file) is held in memory as the packed file it is, not as its pixels.

TIFF forms CadCraft reads: strips or tiles; uncompressed, PackBits, LZW, CCITT Group 4 and baseline JPEG; 64-bit offsets (BigTIFF); separate color planes; several pages (the first is shown). It refuses the old JPEG form, progressive JPEG, Group 3 fax, CMYK and Deflate: save those again with LZW or JPEG compression.

Saving a DWG or DXF names the picture's file and never re-encodes it. {{cmd:PSDOUT}} leaves out a picture that is too large to hold whole (over 100 million pixels).

## Paste a screenshot or a copied picture

1. Copy the picture (a screenshot with {{pick:windows=Windows key+Shift+S|mac=Cmd+Ctrl+Shift+4|linux=your screenshot tool}},
   or Copy image in another program or a browser).
2. Point at where it should go on the drawing and press {{key:Mod+V}}.

The picture's lower-left corner lands at the pointer (or the middle of the view), 40 % as wide as what you see; move,
scale and clip it like any picture. Its name is the drawing's with `-picture-1.png` (then `-2`, …), and the history says so.
{{ui:Edit}} › {{ui:More}} › {{ui:Paste a picture}} does the same from the menu (the browser may ask first).

A DWG keeps only the name of a picture's file, so saving the drawing also saves the picture as its own file. Keep the two in
the same folder: the drawing shows the picture from there. In the browser that is a second download, and the history says so.
With nothing but CadCraft objects on the clipboard, {{key:Mod+V}} pastes those, as before.

## Paste an area copied in MarkupCraft

{{ui:Copy area}} in MarkupCraft copies part of a sheet as a picture that knows how big it is. CadCraft pastes it at that size.

1. In MarkupCraft, copy the area (a rectangle, a circle or a freeform shape; {{ui:Copy as overlay}} if you want to see your drawing through it).
2. In CadCraft, press {{key:Mod+V}}, or type {{cmd:PASTEAREA}} (or `PAREA`), or choose {{ui:Edit}} › {{ui:More}} › {{ui:Paste a copied area}}.
3. `Specify the lower-left corner of the copied area`: click, or type a point. A frame of the area's size follows the pointer.

How big it lands:

- **The sheet had a drawing scale:** at its real size, in the drawing's units (a 1:50 detail of a 2 m stair is 2 m long in a meter drawing, 78.74 in an inch drawing). Nothing more is asked.
- **The sheet had no scale:** CadCraft says its size on paper and asks for a scale: type `100` for a 1:100 sheet, press {{key:Enter}} for the paper size, or type `P`, click two points on the pasted picture and type how far apart they really are (as {{cmd:SCANSCALE}} does). The lower-left corner stays where you put it.

A drawing with no units takes millimeters, as a PDF underlay does. An overlay keeps its paper see-through and starts as faded as it was copied; outside a circle or a freeform shape is see-through too. The pasted area is a picture like any other: move, rotate, scale, clip or erase it, and the whole paste is one undo step. Saved as a DWG it is an IMAGE with its fade and transparency.

{{key:Mod+V}} pastes the area when the picture on the clipboard is the area's, or when the area was copied after anything you copied in CadCraft (and in the last 6 hours). Otherwise it pastes as before. {{cmd:PASTEAREA}} pastes the last copied area at any time.

## Show the pictures a DWG uses

A DWG stores only where its pictures were on the computer that made it, so CadCraft shows each one as a frame with its file name until it has the file.

When you open such a drawing, CadCraft lists the missing picture files by name and asks for them: {{ui:Choose files}} (several at once) or {{ui:Choose folder}} that holds them (CadCraft looks by file name, also in the folders inside it). {{ui:Not now}} leaves the frames; you can ask again at any time:

1. Type {{cmd:IMAGE}} (or `IM`). The command line lists each picture file and whether it shows.
2. Choose `Files` or `Folder`, then pick them. A file whose name contains the one the drawing names also counts, because exports often add a project prefix.

A picture in PCX, TGA, MrSID or another format CadCraft does not read stays a frame, and the list says so: save it as PNG or JPEG under the same name and give CadCraft that file. In Studio, a picture file next to the drawing in a folder you have already given Studio is found by itself.

In a PDF, SVG or PNG the pictures print at the place they have on screen. If a picture's file cannot be read as a picture, the PDF says so after it is made.

## Clip a picture

1. Type {{cmd:IMAGECLIP}} (or `ICL`) and select the picture.
2. Choose `R` and click two corners, or `P` and click the points of a polygon, then {{key:Enter}}. `D` removes the clip.

## Adjust a picture

Select one or more pictures and type {{cmd:IMAGEADJUST}} (or `IAD`). Choose **Brightness**, **Contrast**, **Fade**, **Saturation** or **Hue**, type a value and press Enter; press Enter on an empty line to finish.

| Setting | Range | Unchanged |
|---|---|---|
| Brightness | 0 to 100 | 50 |
| Contrast | 0 to 100 | 50 |
| Fade | 0 to 100 | 0 |
| Saturation | 0 to 200 % | 100 |
| Hue | -180 to 180 degrees | 0 |

A value outside its range is refused with a line that says the range; nothing changes. **Reset** puts one setting, or **All**, back to the picture as it came. Several pictures are set together. Each change is one undo step.

Brightness and contrast follow CadCraft's own curve: another program may show the same numbers slightly lighter or darker. A DWG keeps brightness, contrast and fade in the picture's own fields; saturation and hue are kept as CadCraft's own data, which other programs ignore. A drawing with no adjustments saves as it did before.

With one or more pictures selected, the {{ui:Properties}} panel has an **Adjust picture** part: five rows, each with a slider, a typed value and its own **Reset**, and **Reset all**. The picture follows the slider while you drag, and the whole drag is one undo step. When pictures have different values, the row shows **Mixed** until you set it.

A picture with an adjustment is plotted to PDF as you see it on screen (it is stored again with the colors changed); a picture without one is plotted exactly as before. A picture with an adjustment keeps it when clipped, see-through or pasted.

In a saved DXF, 2000 and later writes the picture with its settings as a DWG does; R12 has no pictures and saves the frame only. The same five settings work on what a sheet viewport shows: see [Set up a sheet with a title block and viewports](topic:sheets-and-viewports). Curves, levels and sharpening are not part of this. PDF underlays keep their own Fade and Contrast.

## Layered picture files

{{ui:Open}}, {{cmd:IMAGEATTACH}} and dropping a file on the drawing take layered picture files (`.psd`, and `.psb`, the large form). Every layer becomes a picture of its own on the current layer for pictures, stacked in the file's order, in its place on the page, with its name, opacity, blend mode and visibility. The page is as large as the file's resolution says (a 1440 pixel page at 144 pixels per inch is 254 mm wide).

1. Open or drop the file. With more than one layer CadCraft asks: **A picture per layer** (the usual answer) or **One picture** (the file as it looks, flattened). {{cmd:IMAGEATTACH}} asks the same, then the lower-left corner, the width of the page and the angle.
2. {{ui:Open}} puts it in a drawing of its own; a file dropped on the drawing lands with its lower-left corner where you dropped it.
3. The history says what did not come across as it was.

Select a picture and the {{ui:Properties}} panel has a **Picture layer** part: **Name**, **Opacity %**, **Blend mode** and **Visible**. A hidden layer shows only a faint frame, so you can select it and show it again; it is not plotted. Folders in the file become groups (spaces and some signs in their names become `_`), so a click selects a whole folder; {{cmd:PICKSTYLE}} turns that off.

| In the file | In the drawing |
|---|---|
| Opacity | The picture's see-through value (also **Fade** in Adjust picture) |
| Multiply, Screen, Overlay, Darken, Lighten, Color dodge, Color burn, Hard light, Soft light, Difference, Exclusion, Hue, Saturation, Color, Luminosity | Drawn on screen, in the PDF, SVG and PNG |
| Linear dodge | Drawn on screen and in PNG; plotted to PDF and SVG as Normal |
| Other blend modes | Kept and saved; drawn and plotted as Normal (the history lists them) |
| Layer mask | Applied to the picture |
| Folder opacity or visibility | Applied to the pictures in the folder |
| Adjustment and fill layers, layer effects, clipping to the layer below, a folder's blend mode | Not applied (the history says so) |
| Text and shape layers | As the picture stored for them |
| 16 and 32 bit, gray, indexed, CMYK and Lab files | Converted to 8-bit RGB, without color profiles |

The pictures of one file may hold up to 120 million pixels in all; a larger file is refused. A damaged or cut file is refused too, and nothing is brought in.

### Save as .psd

Type {{cmd:PSDOUT}}, or choose {{ui:View}} › {{ui:More}} › {{ui:Save as .psd}}. The selected pictures (all the pictures, when none is selected) are written in draw order as the layers of one 8-bit RGB file, with their names, opacity, blend modes, visibility and groups, and the flattened picture other programs preview. The page is the one the layers came from, else the space the pictures cover, at the finest resolution among them. A turned, scaled or clipped picture is drawn into its layer as it looks; a picture's brightness, contrast, saturation and hue are written into its pixels. Lines, text and other objects are not part of the file. A page over 40 million pixels is made smaller; a side over 30,000 pixels writes a `.psb`.

:::note
A saved DWG or DXF names each picture's file and does not hold the pixels, so saving also saves every layer as its own PNG next to the drawing. Keep them together.
:::

## Plot pictures

Pictures go into the PDF as pictures, at their own resolution and under the lines. In the {{ui:Plot}} dialog, {{ui:Pictures}} can cap them at 600, 300 or 150 dpi to make the file smaller. A JPEG goes in as it is.

## What is saved where

| Format | Pictures |
|---|---|
| DWG (every version) | As pictures (IMAGE), with their clip |
| DXF 2000 and later | As pictures (IMAGE), with their clip |
| DXF R12 | As their frames with the file name; the save says so |

## Objects from other programs (OLE)

A drawing can hold objects another program made, such as a picture from a paint program or a spreadsheet range (OLE objects). CadCraft doesn't run or edit them, and can't insert new ones. What it does:

- **On screen and in the PDF**, an OLE object opens as a frame at the place its data gives, in a DXF and in a DWG (also inside a block; AutoCAD 2018 files too). If the object saved a picture of itself, that picture is drawn inside the frame. If the picture is a Windows metafile that draws (what Word, Excel and Visio objects usually save), CadCraft draws it itself: lines, shapes, fills, text and the bitmaps inside it, on screen, in the PDF and in the SVG. Features it cannot draw (clipping, gradients, patterned brushes) are left out and the history says how many. An object with no picture shows a label with its type, such as "Microsoft Excel Worksheet (OLE)". You can move, copy and erase the frame like a block.
- **Saving** with {{cmd:SAVEAS}} to a DWG or DXF 2000 writes each object back as an OLE object with its data unchanged (the frame's new place is written into it). An object whose data does not say where it sits is kept as it is and is not shown. Type {{cmd:OLELIST}} to see what the objects are (type, size, whether each saved a picture) and to put a copy of a picture where you choose: **Place** asks for the number, the lower left corner and the width, and draws a frame with the picture in it. That copy is a frame you can move or erase; the object itself stays in the drawing and is still written back when you save.
- An object that came from a DXF is saved in a DWG as its frame and label only; the history says so. Save as DXF 2000 to keep the object itself.
- A metafile that holds only one bitmap shows that bitmap. A metafile that cannot be read at all, or draws nothing CadCraft can show, leaves the frame and label.

## Common mistakes

| You see | Why | Fix |
|---|---|---|
| A frame with a file name | CadCraft does not have the file | {{cmd:IMAGE}}, then pick the file |
| "That is not a picture" | The object picked is not a picture | Pick the picture's frame |
