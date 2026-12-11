---
title: Draw a star, heart, arrow, gear outline, slot, cross, ring or tag
summary: READYOUTLINE draws a ready outline from a few typed sizes, with rounded corners if you want them, as an ordinary closed polyline you can cut on a laser or a router.
section: tasks
order: 139
keywords: star, heart, arrow, gear outline, slot, cross, ring, tag, ready outline, shape, sign, laser, router, corner radius, rounded corners, READYOUTLINE, closed polyline
---

`READYOUTLINE` (alias `ROL`) draws a closed outline from a few sizes, for signs, tags and parts cut on a laser or a router. Type `READYOUTLINE` and press {{key:Enter}}, or choose {{ui:Ready outlines}} in the {{ui:More}} menu of the {{ui:Draw}} group.

## Steps

1. Choose the shape: {{ui:Star}}, {{ui:Heart}}, {{ui:Arrow}}, {{ui:Gear outline}}, {{ui:Slot}}, {{ui:Cross}}, {{ui:Ring}} or {{ui:Tag with hole}}.
2. Type the sizes. The preview under the fields follows what you type. The last sizes of each shape are remembered.
3. For a shape with corners, type a {{ui:Corner radius}}. Every sharp corner, the inner ones too, is replaced by an arc that touches both sides. If the radius is too large for the shape the dialog says so and tells you the largest radius that fits.
4. Choose {{ui:Place}}, then click where the shape goes. The preview follows the pointer; the click is the center of the shape.

The result is an ordinary closed polyline on the current layer (a ring, and the hole of a tag, are a second closed polyline) that every other command edits. Corner arcs are real arcs, so a DWG or DXF keeps them exactly. It is one undo step.

## The shapes

- **Star**: whole number of points, outer and inner diameter.
- **Heart**: width and height.
- **Arrow**: length, head width, head length and shaft width.
- **Gear outline**: teeth, outer diameter and root diameter. A simple tooth for decoration, not a cut gear.
- **Slot**: length and width, with round ends. It has no sharp corners, so the corner radius is not used.
- **Cross**: overall size and arm width.
- **Ring**: outer and inner diameter, two circles.
- **Tag with hole**: width, height, a corner cut at the hole end (0 for none), the hole diameter (0 for no hole) and the distance of the hole center from the left end.

`-READYOUTLINE` does the same at the command line: the shape, each size, the corner radius, then the point. Shapes of your own are made once and kept as a block or in the Library.
