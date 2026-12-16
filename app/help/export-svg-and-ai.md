---
title: Send a drawing to a vector drawing program (SVG and .ai)
summary: SVGOUT writes the selected objects, the open layout or the whole drawing as an SVG picture; AIOUT writes a PDF-compatible .ai file with one layer per drawing layer.
section: tasks
order: 141
keywords: SVG, export svg, AI, .ai, ai export, layers, vector art, illustration, curves, gradient, paper scale, layout, selection, SVGOUT, AIOUT, vector drawing program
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

## What is not here

CorelDRAW (`.cdr`) files cannot be written; use SVG or the PDF from {{ui:Plot}} for those programs. See also [Bring in an SVG drawing as objects you can edit](topic:bring-in-svg) for the other way round.
