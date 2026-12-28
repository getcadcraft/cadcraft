---
title: Turn the view and use your own coordinates (UCS)
summary: Turn the view 90° or to any angle without moving anything in the drawing, and set a user coordinate system (UCS) so points, ortho, polar tracking, the grid and new text follow a building's own axes.
section: tasks
order: 48
keywords: ucs, ucsman, ucsicon, ucs manager, ucs icon, user coordinate system, plan, turn view, rotate view, view twist, ucs z, ucs 3point, ucs object, ucs world, named ucs, ucsfollow, turnleft, turnright, turnworld, angled building, rotated grid, ucs face, ucs on a face, sloped face, 3d solid
---

## What you will learn

How to look at a drawing turned, so a building drawn at an angle reads square on screen, and how to type points along its own axes. Nothing in the drawing moves while you do this: objects keep their coordinates, a turn is not an edit, and the drawing is not marked as changed.

## Turn the view a quarter

1. Click {{ui:View}} › {{ui:More}} › {{ui:Turn view 90° left}} or {{ui:Turn view 90° right}}.

The drawing turns on screen about the middle of the drawing area. Do it again to keep turning.

2. Click {{ui:View}} › {{ui:More}} › {{ui:Back to world}} to level it again.

The commands behind them are {{cmd:TURNLEFT}}, {{cmd:TURNRIGHT}} and {{cmd:TURNWORLD}}. To give one a key, add a line such as `TL=TURNLEFT` to your aliases with {{cmd:ALIASEDIT}}.

## Line up with an angled building

1. Type `UCS` and press {{key:Enter}}, then `OB` and {{key:Enter}}.
2. Click a wall line near the end that should be the origin.

The UCS now starts at that end with its X axis along the wall, and the view turns so the wall is level on screen. The axis icon in the lower-left corner shows where the UCS axes point.

3. Draw as usual. With the UCS set:
   - `x,y` and `@dx,dy` are measured along the UCS axes; `d<a` measures the angle from the UCS X axis.
   - {{ui:Ortho}}, polar tracking and the grid follow the UCS axes, and so does the crosshair.
   - {{cmd:RECTANG}} (two corners or Square), a rectangular revision cloud and {{cmd:POLYGON}} by center stand level on the UCS axes.
   - New text and new paragraphs run along the UCS X axis; {{cmd:DIMLINEAR}}'s horizontal and vertical follow it too.
   - The coordinates in the status bar and from {{cmd:ID}} are UCS coordinates.
4. To type a world point while a UCS is set, put `*` in front: `*0,0` or `@*100,0`.
5. Type `UCS`, {{key:Enter}}, then {{key:Enter}} again to go back to the world.

## Other ways to set a UCS

At the {{cmd:UCS}} prompt:

| You type | What it does |
|---|---|
| a point | A new origin; then click a point on the new X axis, or press {{key:Enter}} to keep the angle |
| `Z` | Turn the UCS about its origin by an angle you type (degrees, counter-clockwise) or pick |
| `3` (3point) | An origin, a point along the positive X axis, and a point on the positive-Y side |
| `OB` (OBject) | From a line, arc, circle, polyline segment, text, block reference, point or construction line |
| `F` (Face) | On the {{ui:3D}} tab: on a flat face of a solid |
| `P` (Previous) | The UCS before this one (the last ten are kept while the drawing is open) |
| `W` (World) | Back to the world |
| `NA` (NAmed) | `S` saves the current UCS under a name, `R` restores one, `D` deletes one, `?` lists them |

Every change turns the view so the new UCS X axis is level. {{cmd:PLAN}} turns the view without changing the UCS: {{key:Enter}} for the current UCS, `U` for a saved one, `W` for the world.

## On a face of a solid

On the {{ui:3D}} tab you can put the UCS on a flat face of a solid, a sloped one too.

1. Type `UCS` and press {{key:Enter}}, then `F` and {{key:Enter}}.
2. Move over the solid: the flat face under the pointer is outlined. Click it near the corner that should be 0,0.
3. A grid and the axis lines show on the face: X red, Y green, Z blue, pointing out of the solid. At the prompt:
   - `N` (Next) moves to a flat face beside the one you clicked.
   - `X` (Xflip) or `Y` (Yflip) turns the system half way round about its X or Y axis.
   - {{key:Enter}} accepts. {{key:Esc}} leaves the UCS as it was.

The corner is the one nearest your click, and X runs along the side that keeps positive X and Y on the face. `UCS` with `Z` turns it about the face's own Z, `P` goes back, `W` returns to the world, and `NA` saves and restores it by name. DWG and DXF files keep it.

:::note
Curved surfaces cannot be picked, and neither can solids inside blocks or faces the 3D tab does not draw.
:::

### Drawing on the face

While the {{ui:3D}} tab is open and a face system is current, what you draw lies on the face. Typed points are the face's own: with the system on the corner of the top of a box, `CIRCLE` with the center `20,20` and radius `10` puts the circle on the top, 20 in from that corner. Clicks land on the face's plane under the pointer, or on a corner, middle or edge of a solid, laid onto that plane. On a sloped face a polyline drawn by clicks lies on the slope: orbit to see it.

- **Lines, circles, arcs, polylines, rectangles, polygons, points and text** lie on the face. Any other object (a dimension, a hatch, a block reference, an ellipse) is put on the face's shadow on the ground, and a message says so.
- On a level face (up or down) an object keeps its place in the plan and its height. On a sloped face a circle, arc, polyline or text keeps its plane, as a DXF or DWG records it with the extrusion direction and the elevation, and a line or point keeps its three coordinates.
- The {{ui:Model}} tab shows the shadow of it on the plan: a circle on a slope is an ellipse there. Moving, turning or scaling such an object on a 2D tab turns it into that shadow. Edit it on the 3D tab with the face system current.
- With the 3D tab closed, a face system is again only its shadow on the plan, and objects you draw go to the ground.
- DXF and DWG files keep the plane of each object and read it back, and read it from other programs' files too (a circle in a sloped plane used to be flattened).

## The UCS manager and the UCS icon

{{cmd:UCSMAN}} (or {{ui:UCS manager…}} in the {{ui:More}} menu, after the UCS entries) opens a list: {{ui:World}}, {{ui:Previous}} when there is one, then every saved UCS with its origin and angle in the drawing's units; the one in force is marked. Point at a row, or move to it with the arrow keys, and its axes show in the drawing; leave the row and they go. {{ui:Set current}} (or a double-click) makes it current. Type a name and press {{ui:Save current as}} to keep the UCS in force; {{ui:Rename}} and {{ui:Delete}} (which asks once) work on the selected row. The dialog and `UCS NA` use the same list, so a UCS saved in one is there for the other.

{{cmd:UCSICON}} sets the icon: `ON`, `OFF`, `ORigin` (the icon sits at the UCS origin, turned to its X axis, when the whole icon fits on screen, else in the corner), `Noorigin` (always the corner) and `Selectable`. The Settings corner choice and the {{ui:UCS icon}} tick in the properties panel are the same switch. `ON` brings back the corner you had (axes or the view cube); with the cube showing, `Origin` has no icon to place. These choices are kept with the app's settings, not in the drawing file.

With `Selectable` on (the start value) and no command running, click the icon: it turns the action color and shows a square grip at its origin and a round grip at the end of each arm. The click selects nothing in the drawing. Drag the origin grip to move the UCS (object snaps apply; the angle stays); drag the X grip to turn the UCS so X points at the pointer (polar and ortho apply, or type an angle and press {{key:Enter}} while you drag); the Y grip does the same for Y. {{key:Esc}} during a drag cancels it, and {{key:Esc}} afterward lets go of the icon. Each drag is one UCS change, so `UCS` `P` brings the old one back. Right-click the icon for {{ui:World}}, {{ui:Previous}}, {{ui:Save as…}}, {{ui:UCS manager…}} and the icon's Origin / Corner choice. While a command runs, with `Selectable` off, on a sheet and on the {{ui:3D}} tab, a click on the icon is an ordinary click in the drawing.

## Good to know

- Each pane of a split screen keeps its own turn. The UCS belongs to the drawing.
- Sheets work in paper coordinates; set a UCS on the {{ui:Model}} tab, or inside a viewport.
- Selection windows dragged in a turned view select what lies inside them on screen, and so do windows typed with `W` or `C` at *Select objects*.
- LISP routines get points in the UCS from `getpoint`, can read `UCSORG`, `UCSXDIR`, `UCSYDIR` and `VIEWTWIST`, and `trans` converts between the world, the UCS and the display.

:::note
A DWG or DXF file keeps the current UCS, the saved ones and the view's turn.
:::
