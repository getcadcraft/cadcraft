---
title: Send a drawing to other programs (SVG, .ai, WMF, EMF)
summary: SVGOUT writes the selected objects, the open layout or the whole drawing as an SVG picture; AIOUT writes a PDF-compatible .ai file with one layer per drawing layer; WMFOUT writes the selected objects as a Windows metafile.
section: tasks
order: 141
keywords: SVG, export svg, AI, .ai, ai export, layers, vector art, illustration, curves, gradient, paper scale, layout, selection, SVGOUT, AIOUT, vector drawing program, WMF, EMF, WMFOUT, Windows metafile, enhanced metafile, export selection, save selection
---

`SVGOUT` and `AIOUT` make a copy of your drawing for a vector drawing program. Nothing in your drawing changes, the selection stays, and the file you Save keeps its own format. Find them in {{ui:Save as}} (choose {{ui:SVG (vector picture)}} or {{ui:AI (vector art, layered)}}), in the {{ui:More}} menu of the {{ui:View}} group ({{ui:Export SVG}}, {{ui:Export .ai}}), or type `SVGOUT` or `AIOUT` and press {{key:Enter}}.

## What gets written

- **Objects selected in the model:** just those objects, at true size in millimeters, on a sheet 5 mm bigger than they are on every side.
- **A layout open:** the whole sheet at its paper size, with each viewport's content clipped to its frame.
- **Nothing selected in the model:** the whole drawing, fitted to an A3 sheet (the Plot window does the same with more choices).

The message in the command line says which of the three was written, and how many layers, curves and text lines are in the file.

## SVG

- Arcs and circles are SVG arcs. Ellipses and splines are real curves (cubic Bezier pieces), not many short lines. A spline with weights, a spline of a degree other than 2 or 3, or any object drawn in a dashed linetype is written as short lines.
- Line weights and colors are the ones a plot prints (colors by layer, the plot style of the layout if it has one).
- A solid hatch is a solid fill. A gradient hatch is a gradient fill. A pattern hatch is written as its lines, the way it plots; a pattern with no lines is written as a light tone of its color with its outline.
- Text stays text (the letters are not turned into outlines), in a sans-serif font; open the file where that font exists, or the program will substitute its own.
- Each drawing layer is one group (`<g>`) whose id is the layer's name and whose label is the exact name, so programs that read groups as layers list them. Names with spaces or symbols get a safe id and keep the real name as the label.
- Pictures and PDF underlays are not in the SVG; the command line says how many were left out.

## .ai

The file is a PDF with one optional-content group (a layer) for each drawing layer, even when there is only one. It takes the same objects as the SVG, at the same paper scale, with the text embedded. A program that reads the layers of a PDF lists them as layers; CadCraft opens the file again with {{ui:Open}}. The file carries no program-specific data beyond the PDF, so a program that opens it as a plain PDF still sees the layers. Curves in the .ai are the PDF's own, as in a plot.

## WMF and EMF (Windows metafiles)

`WMFOUT` (also `EMFOUT`, `EXPORTWMF`, `EXPORTEMF`) writes the selected objects as a Windows metafile, the picture format word processors and many Windows programs take. Select the objects first, or run the command and select them when asked; in the {{ui:View}} group it is under {{ui:More}} ({{ui:Export WMF / EMF}}), and it is in the File menu where the menu bar is shown. A small window asks for the file name and the type. With nothing selected, no file is written. Nothing in your drawing changes.

- The picture is the selection at its true size in millimeters: its edges are the edges of the selected objects. In a layout, paper-space objects are written at their size on the paper. A viewport itself is left out.
- **EMF** (the default) keeps arcs, ellipses and splines as curves, full circles as circles, solid fills with their holes, and text as text with its height, rotation and font name. A program that does not have the font shows another one.
- **WMF** is the older 16-bit format. Curves become short straight lines (within 1/20 of the line weight or 0.01 mm), and text becomes filled letter shapes, so no font is needed. A selection longer than about 760 meters on paper is written smaller, and the command line says by how much.
- Colors and line weights are the ones a plot prints. Pattern hatches go out as their lines. A gradient fill is written in its first color. Blocks and dimensions are written as the objects they draw.
- Raster pictures in the selection are left out; the command line says how many. Transparency, blend modes and clipping masks are not carried over.

Opening an EMF again in CadCraft brings in its lines, curves and fills; the text in it is listed as left out. A WMF comes back with its letters as filled shapes.

## What is not here

CorelDRAW (`.cdr`) files cannot be written; use SVG or the PDF from {{ui:Plot}} for those programs. See also [Bring in an SVG drawing as objects you can edit](topic:bring-in-svg) for the other way round.
