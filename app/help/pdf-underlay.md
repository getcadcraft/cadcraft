---
title: PDF underlays and PDF import
summary: Put a PDF page under your drawing to trace and plot it, or turn the page's lines and text into drawing objects.
section: tasks
order: 135
keywords: pdf, pdfattach, pdfimport, pdfclip, pdfadjust, pdflayers, underlay, trace, import pdf, scan, floor plan, fade, clip, layers, snap, open pdf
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

## Trace it

With {{ui:Snap}} on, the cursor snaps to the PDF's own lines: end points, midpoints and crossings (and {{ui:Nearest}} when that snap is on). Text drawn as letters on the page is not snapped to.

## Adjust it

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

Lines become lines and polylines, circles and arcs are recognized, filled shapes become solid hatches, and text becomes text on a layer ending in `-TEXT`. It is one undo step. When it is done, a line counts what it made: lines, polylines, arcs, fills, texts, pictures, linetypes made, blocks and their references, and what was left out.

At the scale question, choose **Options** to switch these on or off (the choice stays for the session):

- **Pictures** (on): every picture on the page comes in as a picture object at its place, size and turn, kept inside the drawing. Pictures the page cannot give as plain pixels, and stencil masks, are left out and counted. A clip on a picture is not kept.
- **Dashed lines** (on): a path with a dash pattern becomes one line or polyline with the nearest standard linetype (dashed, hidden, center, dot…), at its own linetype scale; a pattern none of them fits is made as a linetype named `PDF-1`, `PDF-2`…
- **Lineweights** (on): the stroke width becomes the nearest standard lineweight. A hairline keeps its layer's weight.
- **Join drawn dashes and center lines** (on): short lines on one straight line, with even dashes and even gaps, the same colour and width (at least four of them), become one line with a dashed linetype. Pieces drawn long, short, long, short with even gaps become one line with a center linetype. Uneven gaps, other colours or widths, and other patterns are left as they are.
- **Text styles** (on): text keeps its font as a text style named `PDF-` and the font's name, when this computer has that font; otherwise it is drawn in the usual face.
- **Line patterns as hatches** (on): a closed outline filled with evenly spaced parallel lines that end on it (at least four, spacing equal within 4 %, the spacing under a third of the outline's short side) becomes one hatch you can pick and edit: ANSI31 when the lines run at 45°, otherwise LINE turned to their angle; two sets across each other become NET or ANSI37. The pattern lines are folded into the hatch and the outline stays. Anything else stays lines. Patterned fills the PDF holds as a pattern (not as lines) are not turned into hatches yet; they come in as solid.
- **Find repeated shapes** (off): groups of lines, arcs, circles and polylines that touch each other and have the same shape, moved or turned (not mirrored), at three or more places, become one block `PDF-B1`, `PDF-B2`… with a reference at each place. A group needs two or more objects made of at least three pieces. Shapes that touch other lines are part of that bigger group. A page with more than 60 000 objects is not searched, and the line says so.

A scan (a page that is only a picture) comes in as the picture; the line says no vector objects were found.

PDFs are read as untrusted files: no scripts run, and a very large page is cut short and said so.

The sizes on an imported page are loose lines, arrow heads and numbers. {{cmd:DIMREBUILD}} turns them into dimensions again, with a list to check first: see [Make dimensions again from loose pieces](topic:dimensions#make-dimensions-again-from-loose-pieces).
