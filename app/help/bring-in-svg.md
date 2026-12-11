---
title: Bring in an SVG drawing as objects you can edit
summary: SVGIN opens an SVG file (a logo, an icon, a drawing from an illustration program) and places it as lines, arcs, circles, polylines, splines and solid fills, loose or as one block.
section: tasks
order: 140
keywords: SVG, SVGZ, svg import, logo, icon, vector, illustration, import svg, bring in svg, SVGIN, spline, hatch fill, block
---

`SVGIN` brings an SVG file into the drawing as real objects, not a picture. Type `SVGIN` and press {{key:Enter}}, or choose {{ui:SVG drawing}} in the {{ui:More}} menu of the {{ui:Draw}} group. {{ui:Open}} and dragging an `.svg` or `.svgz` file onto the drawing do the same.

## Steps

1. Choose the file. The window shows the size found in the file. A file that gives no real size (it counts in pixels) is read at 96 pixels to the inch, and the window says so.
2. Type a {{ui:Width}} in drawing units, or a {{ui:Scale}} (1 is the size in the file); each fills the other.
3. Choose to place the objects {{ui:Loose}} or as {{ui:One block}} named after the file (a second time the block gets a new name). Tick {{ui:Make the groups of the file layers}} to put each named group on a layer of its own.
4. Choose {{ui:Place}} and click where the lower-left corner of the drawing goes. The whole bring-in is one undo step.

## What the objects are

- Lines and arcs that run on from each other become one polyline, with the arcs as true arcs.
- A circle is a circle, a lone arc is an arc, an ellipse or part of one is an ellipse.
- A curve is a spline you can edit by its control points.
- A fill becomes a solid hatch. A shape with a hole is one hatch with both outlines.
- The color of an object is the color of its line, or of its fill when it has no line. Black and white become color 7.

Left out of the file, and counted in the message: text, pictures, gradient and pattern fills and clipping. A zipped SVG (`.svgz`) opens the same way. A file larger than 20 MB, or with more than 50,000 pieces, is refused in words.
