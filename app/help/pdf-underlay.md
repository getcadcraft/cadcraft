---
title: PDF underlays and PDF import
summary: Put a PDF page under your drawing to trace and plot it, or turn the page's lines and text into drawing objects.
section: tasks
order: 135
keywords: geospatial pdf, location, georeferenced, pdf, pdfattach, pdfimport, pdfclip, pdfadjust, pdflayers, underlay, trace, import pdf, scan, floor plan, fade, clip, layers, snap, open pdf
---

## Two ways to bring in a PDF page

- **Attach** ({{cmd:PDFATTACH}}) keeps the PDF as a picture under your drawing. You trace it, snap to its lines, fade it, clip it, and it prints with the sheet. The drawing keeps only the file's name.
- **Import** ({{cmd:PDFIMPORT}}) turns the page's lines, curves, fills and text into ordinary drawing objects, on layers named after the PDF. They are yours to edit, and the PDF is not needed afterwards.

Opening a PDF with {{ui:Open}} asks which of the two you want.

## Attach a page

1. Type `PDFATTACH` (or `PDFATT`) and choose the PDF. If it has several pages, type the page number.
2. Click the insertion point (the page's lower-left corner).
3. Press {{key:Enter}} for the page's true size, or type the scale: drawing units per PDF point (a point is 1/72 inch, so 0.3528 in a millimeter drawing).
4. Press {{key:Enter}} for no turn, or type an angle.

The page is an object like a block reference: move, rotate, scale, copy, erase and put it on a layer. Switch its layer off and it disappears. Zoom in and the page is drawn again sharply.

## Place by the PDF's location

Some PDFs say where on the earth their page is (a geospatial PDF, such as a plot made with [the location ticked](topic:plot-pdf#put-the-location-in-the-pdf)). When the drawing has a location too, `PDFATTACH` asks, after the page: {{ui:Place by the PDF's location?}} Press {{key:Enter}} for {{ui:Yes}}: the insertion point, scale and turn are worked out from the file, and you are not asked for them. Choose {{ui:No}} to give them yourself. {{key:Mod+Z}} takes the attach back in one step.

If the drawing has no location, or the file's location cannot be used, one line says so and the usual questions follow. CadCraft reads the standard form with an EPSG number or WKT text, one area to a page, on a page that is not rotated, and only where the file stores that part plainly (not packed into compressed objects): many PDFs from map programs store it packed, and are then attached by point without a word about a location. If the PDF's coordinate system differs from the drawing's, its corners are converted; CadCraft applies no more datum accuracy than its coordinate-system list has. `PDFIMPORT` does not use the location.

## Trace it

With {{ui:Snap}} on, the cursor snaps to the PDF's own lines: end points, midpoints and crossings (and {{ui:Nearest}} when that snap is on). Text drawn as letters on the page is not snapped to.

## Adjust it

Select one or several underlays by their frames. The {{ui:PDF underlay}} section of the Properties panel has a {{ui:Fade}} slider (0 to 80), a {{ui:Contrast}} slider (0 to 100; 50 shows the page as it is) and a {{ui:Monochrome}} tick. The page changes while you drag, and one drag is one step of {{key:Mod+Z}}. A plot shows the same fade, contrast and monochrome. A DWG file keeps a contrast of at least 20: a lower value comes back as 20.

The commands:

- `PDFADJUST`: **Fade** (0 to 80 percent), **Contrast** (0 to 100), **Monochrome**, and **Onoff** to hide it without erasing it.
- `PDFCLIP`: show only a rectangle or polygon of the page; **Delete** removes the clip.
- `PDFLAYERS`: a PDF can have its own layers. The command lists them; type a number to switch that layer on or off for this underlay. The layers the file has off start off.

## Plot and save

PLOT prints the page as its lines, fills and text (so it stays sharp and searchable). Pictures inside the PDF are shown on screen but are not printed yet.

A DWG or DXF 2000 keeps the underlay as a link: the file's name, the page, where it lies, its scale, turn, clip, fade and contrast. The PDF itself is not in the drawing. Reopen the drawing, type `PDF` and pick the file again; the pages are shown as frames until you do, and take their true size when you do. Older DXF (R12) has no underlays: it keeps the frame and the name. How other programs read the saved clip and scale has not been checked in them yet.

## Import a page

1. Type `PDFIMPORT` (or `PDFIM`) and choose the PDF and page.
2. Click where the page's lower-left corner goes.
3. Press {{key:Enter}} for true size, type a scale, or choose **Two points**: the page is drawn at true size, then you click two points of a distance you know and type the real distance; everything is scaled to match.

Lines become lines and polylines, circles and arcs are recognized, curves become ellipses, splines or polylines with arc segments (below), filled shapes become solid hatches (pattern fills and color gradients become hatches, below), and text becomes text on a layer ending in `-TEXT`. It is one undo step. When it is done, a line counts what it made: lines, polylines, arcs, fills, texts, pictures, linetypes made, blocks and their references, and what was left out.

### Curves

- Lines and circular arcs that follow each other become **one polyline with arc segments**: a slot or a rounded rectangle comes in as one closed outline. {{cmd:LIST}} shows the bulge at each vertex.
- A smooth run of curves that lies on an ellipse becomes an **ELLIPSE**, whole or as an elliptical arc.
- Any other smooth curve becomes a **SPLINE** with the same control points as in the file. A corner ends one curve and starts the next.

### Color gradients

A straight or round color gradient becomes a **gradient hatch** over its outline, with the first and last color and the angle of the file (a round one: the middle color and the rim color). A gradient with more colors, one that covers only part of its shape, or an off-center round one keeps them as color stops. Some gradient kinds (meshes, for example) cannot be read this way: a patterned one comes in with a standard hatch and is counted, and one painted straight onto the page is left out.

At the scale question, choose **Options** to switch these on or off (the choice stays for the session):

- **Pictures** (on): every picture on the page comes in as a picture object at its place, size and turn, kept inside the drawing. Pictures the page cannot give as plain pixels, stencil masks and pictures clipped away entirely are left out and counted. A picture under a clip path (a rectangle, a polygon or a curve) comes in with that clip, as `IMAGECLIP` would make it, and you can change or remove it with `IMAGECLIP`. A clip made of several pieces, or one too complex to keep exactly, is simplified and the line says so. DWG and DXF 2000 and later keep each picture's place, size and clip, but not its pixels: the file holds only a picture name, and saving does not write the picture files. When you reopen such a drawing, the pictures show as frames with their names. Keep the PDF: to have the pictures again, import the page again.
- **Dashed lines** (on): a path with a dash pattern becomes one line or polyline with the nearest standard linetype (dashed, hidden, center, dot…), at its own linetype scale; a pattern none of them fits is made as a linetype named `PDF-1`, `PDF-2`…
- **Lineweights** (on): the stroke width becomes the nearest standard lineweight. A hairline keeps its layer's weight.
- **Join drawn dashes and center lines** (on): short lines on one straight line, with even dashes and even gaps, the same colour and width (at least four of them), become one line with a dashed linetype. Pieces drawn long, short, long, short with even gaps become one line with a center linetype. Uneven gaps, other colours or widths, and other patterns are left as they are.
- **Text styles** (on): text keeps its font as a text style named `PDF-` and the font's name, when this computer has that font; otherwise it is drawn in the usual face.
- **Line patterns as hatches** (on): a closed outline filled with evenly spaced parallel lines that end on it (at least four, spacing equal within 4 %, the spacing under a third of the outline's short side) becomes one hatch you can pick and edit: ANSI31 when the lines run at 45°, otherwise LINE turned to their angle; two sets across each other become NET or ANSI37. The pattern lines are folded into the hatch and the outline stays. Anything else stays lines. A fill the PDF holds as a repeating pattern of straight, unbroken lines (one set, or two equal sets across each other) becomes one hatch with the same angle and spacing inside the filled outline. Other patterns are read from the pattern's repeating cell: dots (and a small picture repeated in each cell) become a DOTS hatch at their spacing; curves, dashes and other lines become a pattern of their own, named `PDF-CELL1`, `PDF-CELL2`…, made from the cell's lines on a grid, so small details are simplified. A cell that cannot be read (a large picture, too much detail, a pattern too dense for its outline) comes in as the outline with a standard ANSI31 hatch, and the line says how many: check those. With this option off, pattern fills come in as outlines only.
- **Find repeated shapes** (off): groups of lines, arcs, circles and polylines that touch each other and have the same shape, moved or turned (not mirrored), at three or more places, become one block `PDF-B1`, `PDF-B2`… with a reference at each place. A group needs two or more objects made of at least three pieces. Shapes that touch other lines are part of that bigger group. A page with more than 60 000 objects is not searched, and the line says so.

A scan (a page that is only a picture) comes in as the picture; the line says no vector objects were found.

PDFs are read as untrusted files: no scripts run, and a very large page is cut short and said so.

If the page's lettering came in as loose lines and arcs rather than text, select it and use {{cmd:TXTRECOVER}}: see [Turn lettering drawn as lines back into text](topic:text-from-lines). It cannot read joined script, or hatched or overlapping lettering.

In the lab build (0.16), lettering that the PDF holds as outlines comes in as solid fills, and {{cmd:TXTRECOVER}} reads those too. The import says when many small outlines look like lettering. Lines in a font CadCraft does not know are read by text recognition on your computer: see [Fonts CadCraft does not know](topic:text-from-lines#fonts-cadcraft-does-not-know).

The sizes on an imported page are loose lines, arrow heads and numbers. {{cmd:DIMREBUILD}} turns them into dimensions again, with a list to check first (linear, aligned, radius, diameter, angular and ordinate; angles must carry a degree sign, and ordinates come as a set of three or more): see [Make dimensions again from loose pieces](topic:dimensions#make-dimensions-again-from-loose-pieces).
