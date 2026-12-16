---
title: Blend modes and clipping masks
summary: Make a color multiply, screen or overlay with what is under it, and clip objects to a shape with a clipping mask, on the screen, in plots, PDF and SVG.
section: tasks
order: 72
keywords: blend, blend mode, multiply, screen, overlay, darken, lighten, color dodge, hard light, difference, clipping mask, clip, mask, CLIPMASK, BLENDMODE, illustration, transparency, opacity
---

## What you will make

Three overlapping squares that mix their colors, and a picture clipped to a circle.

## Blend modes

A blend mode says how an object's colors combine with what is **already drawn under it**. Normal just covers it. **Multiply** darkens (like two sheets of tinted film), **Screen** lightens, **Overlay** makes light areas lighter and dark areas darker. The others (Darken, Lighten, Color dodge, Color burn, Hard light, Soft light, Difference, Exclusion, Hue, Saturation, Color, Luminosity) are the same set an illustration program offers.

Because a mode works on what lies under the object, **draw order matters**: bring an object to the front with {{cmd:DRAWORDER}} and it blends with more.

1. Draw three overlapping squares and give each a different color.
2. Select the middle one and open {{ui:Properties}}. The **Blend mode** row sits right under **Transparency**. Choose `Multiply`.
3. Where it overlaps the first square the colors multiply. Choose `Screen` for the third square and watch the overlaps change.

By layer (the first choice) means the object follows its layer's mode; By block, for an object inside a block, means it follows the block reference.

To set it from the command line, type `BLENDMODE`, choose `Objects` (or `Layer`), select, and type a mode name such as `multiply`. `normal` takes it away. The Layer manager shows a **Blend** column: a layer's mode is used by every object on it that has none of its own.

Blend modes show on the screen, in plots, in PDF (as `/BM`) and in SVG (as `mix-blend-mode`), and are kept in DXF and DWG files as extended data. Another program opens the file and shows the drawing in normal mode.

## Clipping masks

A clipping mask hides everything of some objects outside one closed shape, like a window cut in a card.

1. Draw a circle over a picture made of hatches and lines.
2. Select the circle **and** the objects to clip (a window around all of them).
3. Type `CLIPMASK` and press {{key:Enter}}, choose `Make`. The top-most closed object in the draw order is the shape; choose `Pick shape` to name another.
4. Only the part inside the circle shows. The circle itself is not drawn; choose `Show shape` to draw its own fill and outline.

You can also right-click the selection and choose **Make clipping mask**.

- The mask is one thing: a click on any object of it selects them all, and move, rotate, scale and copy work on the whole. A copy is a new mask of its own.
- Any closed object can be the shape: a closed polyline (with arcs), circle, ellipse, closed spline or a hatch. A hatch with holes clips with its holes. An object that is in a group (an illustration object is a hatch and splines tied together) clips by the outline of the group's fill.
- A mask inside a mask works: select a whole masked set together with a new shape and make another mask.
- {{cmd:CLIPMASK}} `Edit contents` shows everything of the mask faintly, unclipped, so you can pick and edit what is hidden; `Done` ends it. `Release` (or **Release clipping mask** in the right-click menu and the Properties panel) takes the mask apart: the objects stay.
- Clicking and object snap only reach the part you can see.

## In files and in other programs

CadCraft keeps the mask in DXF and DWG as extended data, so a round trip keeps it. Other programs have no such thing for loose objects: they show every object **whole** (and the shape too). PDF and SVG made by CadCraft carry the clip.
