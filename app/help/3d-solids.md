---
title: Model in 3D
summary: See the drawing in 3D on the 3D tab and make simple solids from it: extrude (with a taper or along a path), revolve, push and pull faces, boxes, cylinders and wedges, join, subtract and intersect them, split their faces along curves, take their edges as lines and arcs, then move, copy, rotate and erase them, and place flat 2D views of them on a sheet.
section: tasks
order: 128
keywords: 3d, three d, solid, solids, 3dsolid, volume of a solid, massprop, center of gravity, centroid, region, body, acis, sat, sab, solids from other programs, open 3d drawing, extrude, ext, revolve, rev, sweep, taper, path, presspull, press pull, push pull, box, cylinder, cyl, wedge, 3dorbit, orbit, view, vscurrent, visual style, shaded, hidden line, wireframe, x-ray, xray, iso, perspective, parallel, glb, gltf, obj, stl, export3d, stlout, objout, glbout, 3dface, imprint, xedges, solidedit, split a face, edges of a solid, edge extraction, face color, blind hole, view cube, union, uni, subtract, su, intersect, in, boolean, combine, join solids, viewbase, flatshot, flat view, 2d view, drawing view, front view, top view, side view, hidden lines
---

## What you will make

A 1000 × 600 room footprint extruded into a block 400 high, a face pulled up, and a cylinder beside it — then the model saved with the drawing and exported for a 3D viewer or a printer.

The {{ui:3D}} tab sits beside {{ui:Model}} under the drawing. It shows the model-space drawing lying on the ground in its layer colors (layers that are off or frozen stay hidden) and the solids you make. The first time it opens, the 3D view loads; after that it switches at once.

To draw the solids your own way (colors, edges, dashed hidden edges), see [Visual styles](topic:visual-styles).

## Extrude a shape

1. On the {{ui:Model}} tab, type `REC` and press {{key:Enter}}. Type `0,0`, {{key:Enter}}, `@1000,600`, {{key:Enter}}.
2. Click the {{ui:3D}} tab. The toolbar shows the {{ui:3D}} group in place of the drawing groups.
3. Click {{ui:Extrude}} (or type {{cmd:EXTRUDE}}, `EXT`). Click inside the rectangle, then press {{key:Enter}}.
4. Type `400` and press {{key:Enter}}. The history says "Extruded 1 solid, 400 high" with its volume.

Closed polylines (arcs included), rectangles, polygons, circles and ellipses extrude; lines and open polylines do not, and the history says why. You can also select the shapes on the {{ui:Model}} tab first and type `EXTRUDE` there. Instead of typing the height you can click it: the outline follows the cursor up and down. A negative height goes down. Type `D` at the height prompt to delete the 2D shapes after extruding (`D` again keeps them).

At the height prompt, `T` (Taper angle) asks for an angle in degrees: the sides lean in by it, so the top is smaller (a negative angle makes it larger); an angle too steep for the shape is refused. `P` (Path) sweeps the shapes along a path instead (see below).

The solid is drawn with flat steps where the shape has arcs or is a circle or an ellipse, but the volume in the history is worked out from the curves, with a taper too, and the history says "from the true curves". The same goes for {{cmd:SWEEP}}. The volume of the flat steps is given instead, without those words, for a taper of a shape where an arc meets the next side at a corner, for a path with such a corner, and for a solid that runs into itself (a path that bends tighter than the shape is wide, or a taper that closes a narrow part).

## Revolve and sweep

- {{cmd:REVOLVE}} (`REV`, or {{ui:More}} › {{ui:Revolve about an axis}}): select closed shapes, press {{key:Enter}}, then click the two ends of the axis (or type `X` or `Y` for the drawing's axis through 0,0), then type an angle or press {{key:Enter}} for all the way round. The shape turns about the axis and stands up out of the ground: draw half a vase's outline beside a line, revolve it about the line. The shape may touch the axis but not cross it. A full turn has 48 steps.
- {{cmd:SWEEP}} (or {{ui:More}} › {{ui:Sweep along a path}}, or `P` at EXTRUDE's height prompt): select closed shapes (the profile), press {{key:Enter}}, then click the path: a line, polyline, arc, circle or ellipse. The profile stands up across the path, its middle on it, and runs along it; corners are mitered, and a closed path makes a ring. A small rectangle swept along a room's outline makes a skirting; a circle along a polyline makes a pipe.

## Push and pull a face

1. Click {{ui:Press/pull}} (or type {{cmd:PRESSPULL}}).
2. Click the top face of the block.
3. Type `100` and press {{key:Enter}}, or move the cursor and click. The block is 500 high.

## Boxes, cylinders and wedges

- {{cmd:BOX}}: click or type two corners, then a height.
- {{cmd:CYLINDER}} (`CYL`): the center, the radius, then a height. Cylinders and extruded circles have 48 sides, shaded smooth.
- {{cmd:WEDGE}} (`WE`): two corners and a height. It is full height at the first corner and slopes to nothing at the other.

Each size must be more than a thousandth of a millimeter (0.001 in a drawing in millimeters). A smaller one is refused, and the history says the least that works in the drawing's units.

On the 3D tab a click lands on the face or edge under the cursor, else on the ground, so a box can stand on another solid.

To put the coordinate system on a face of a solid, type `UCS` and then `F`: [On a face of a solid](topic:ucs-and-turned-view). With it current, lines, circles, arcs, polylines and text you draw on the 3D tab lie on that face.

## Move, copy, rotate and erase solids

On the 3D tab, a click selects a solid; drag left to right for a window, right to left for a crossing. Then:

- {{cmd:MOVE}}: click a base point and where it goes, or type `<100,0,0>` (or `@100,0`) for a distance along X, Y and Z.
- {{cmd:COPY}}: the same, leaving the original.
- {{cmd:ROTATE}}: type an angle (it turns about the middle of the selection, around Z), or click the center, a start point and the angle.
- {{cmd:ERASE}} or {{key:Delete}}.
- {{cmd:SCALE}}: click a base point, then type the factor.

## Give a solid a material

Select a solid on the 3D tab and pick a material under {{ui:3D solid}} in the Properties panel; its color, shine, see-through and texture show in the Shaded and Realistic styles. See [Materials and textures](topic:materials-and-textures).

## Join, subtract and intersect solids

Open {{ui:More}} in the 3D toolbar, or type the command:

- {{cmd:UNION}} (`UNI`): select the solids, press {{key:Enter}}: they become one solid.
- {{cmd:SUBTRACT}} (`SU`): select the solids to keep and press {{key:Enter}}, then the ones to take away and press {{key:Enter}}. A hole through a block: draw a cylinder through it, then subtract the cylinder.
- {{cmd:INTERSECT}} (`IN`): select the solids, press {{key:Enter}}: only what they all have in common is left.

The history says the volume of the result. Each is one undo step. The first one you run loads the 3D boolean engine (about 0.5 MB; included in {{ui:Save for offline}}). Only closed solids can be combined: a solid with open edges (from another program's loose 3D faces) is refused with that reason. The result is one solid; curved faces stay made of flat facets, as the cylinder was. The volume of a cylinder, an extruded circle, and a round hole or boss that comes through a boolean whole is worked out from the true circle, and the history says "from the true curves". A boolean that cuts into a circle (half a hole at an edge, a cylinder with a flat on it) works the true volume out too, also on a solid that came from another boolean, and keeps it with the solid until you change a corner. A boolean on a solid with any other curve (an arc, an ellipse, a revolved shape, a round solid from another program), or a further one on a very detailed solid with a cut circle, gives the volume of its flat facets.

Double-click a solid to edit its faces and edges on their own; {{key:Esc}} closes it again. Every 3D change is one undo step in the same history as the drawing: {{key:Mod+Z}} undoes the last thing you did on either tab.

## Draw a curve onto a face (IMPRINT)

{{cmd:IMPRINT}} splits a flat face of a solid along a curve, so that each part can be pushed, moved, colored or erased on its own. For a blind hole in the top of a box:

1. Draw a circle on the top face: type `UCS`, `F`, click the top face, then draw the circle there.
2. Type {{cmd:IMPRINT}} and click the box (a solid you have already selected is used).
3. Click the circle (or type `L` for the last object drawn).
4. `Erase the source object? [Yes/No]`: type `Y`. Press {{key:Enter}} to finish.
5. Run {{cmd:PRESSPULL}}, click inside the circle and type `-2`.

You can imprint a line, arc, circle, ellipse, polyline or spline that lies on a flat face. A curve has to cross the face from edge to edge, or close inside it; where it runs past the face it is cut off at the edge. A curve that ends inside a face is refused (a solid here cannot hold a loose edge), and so is one that does not lie on a face. Flat faces only: the side of a cylinder or another rounded surface cannot be split, and {{cmd:IMPRINT}} says so.

Pick another solid instead of a curve (or type `S` for the last one) to draw the curves where the two meet, for example the circle where a cylinder stands on a box. Each imprint is one undo step. The new lines are saved with the solid in DWG and DXF.

## Take a solid's edges (XEDGES)

Select solids and type {{cmd:XEDGES}}: every edge becomes a line, arc, circle, ellipse or spline on the current layer, where the edge is, and the command line counts them. The round rim of a cylinder is one circle, not the flat pieces it is drawn with. A box gives 12 lines. To take only some edges, double-click the solid, click faces or edges ({{key:Mod}}-click adds more), then type {{cmd:XEDGES}}; an edge shared by two picked faces is made once. One {{key:Mod+Z}} takes them all away.

An ellipse or a spline lying on a sloped or upright face is made as a polyline on that face, because those two objects lie level.

## Edit faces and edges (SOLIDEDIT)

{{cmd:SOLIDEDIT}} asks what to work on, then what to do:

- **Face**: Extrude (the same as {{cmd:PRESSPULL}}), Move, Offset (the outline of a face, inward or outward), Delete (takes the faces away, which leaves the solid open) and Color (a number from 1 to 255, or a color such as `#ff8800`).
- **Edge**: Copy (the picked edges as lines and arcs where they are, as {{cmd:XEDGES}} makes them).
- **Body**: Imprint.

Click faces or edges one at a time ({{key:Mod}}-click adds), then press {{key:Enter}}.

## Flat views on a sheet

1. Open a sheet tab (or stay on {{ui:Model}}), then type {{cmd:VIEWBASE}} (or `FLATSHOT`).
2. Choose the view: {{key:Enter}} for the front, or `T` (top), `R` (right), `L` (left), `BA` (back), `BO` (bottom), `I` (isometric).
3. {{key:Enter}} shows hidden lines, dashed; `H` leaves them out.
4. {{key:Enter}} takes the scale CadCraft suggests: on a sheet, the largest standard scale (such as 1:20) at which the view fits in under half the paper. Or type one: `1:50`, `2:1`.
5. Click, or type, where the view's center goes.

The view is one block reference, `VIEW-FRONT-1` and so on: visible edges on layer VIEW-VISIBLE (0.5 mm), hidden ones on VIEW-HIDDEN (dashed, 0.25 mm). Move it, dimension it and plot it like any other drawing. It is a picture of the solids when you made it: after changing them, erase the view and run {{cmd:VIEWBASE}} again. For more views, run it once per view.

## Look around

Drag with the wheel to orbit, {{key:Shift}} + wheel drag or the right button to pan, and turn the wheel to zoom at the cursor. On a trackpad, two fingers orbit and a pinch zooms. A right click without dragging is {{key:Enter}}, as on the other tabs. `3DORBIT` lets the left button orbit until you press {{key:Enter}} or {{key:Esc}}.

- {{ui:Views}} (or {{cmd:VIEW}}): Iso, Top, Bottom, Front, Back, Left, Right, Perspective or Parallel, and Zoom to everything.
- {{ui:Style}} (or {{cmd:VSCURRENT}}, `VS`): Shaded, Shaded with edges, Hidden line, Wireframe, X-ray or Conceptual (faces go from a cool blue where they turn away from the light to a warm tone where they face it, with dark edges, each solid keeping a tint of its colour, so the form reads where plain shading goes dark).

Points you click snap to the solids (corners, edges, faces) and to the 2D drawing on the ground: the ends and middles of its lines and arcs, and points along them. The 2D lines are never selected on the 3D tab. When a command asks for 2D objects (EXTRUDE, REVOLVE, SWEEP), a click picks one, a drag left to right takes what is wholly inside the window, and a drag right to left takes what it crosses, as on the {{ui:Model}} tab. {{cmd:MASSPROP}} and {{cmd:LIST}} take the solids as well.

A view cube sits at the top right of the 3D tab: click a face, edge or corner to look from there, drag it to orbit, and the house button goes back to the iso view. That is {{ui:Automatic}}, the start of {{ui:Corner indicator}} in [CadCraft settings](topic:settings). Set to {{ui:View cube}}, the {{ui:Model}} tab shows a cube too, looking from the top; clicking any other side opens the 3D tab looking from there. Set to {{ui:Axis icon}}, both tabs show the axis marker instead.

## Dimension a solid

A dimension made on a solid stays with it.

1. Make a box, then type {{cmd:DIMLINEAR}} (or {{cmd:DIMALIGNED}}) and pick two of its corners, on the 3D tab or the drafting tab. Snap works on corners, the middles of edges and the centers of round edges. The drafting tab does not draw CadCraft's own solids, but the snap marker shows where a corner is.
2. For a cylinder or a hole, type {{cmd:DIMDIAMETER}} or {{cmd:DIMRADIUS}} and click the round edge.
3. Move, turn, scale or press-pull the solid: the dimension follows and measures again, in the same undo step. When the whole solid moves or turns, the dimension line goes with it.

{{cmd:DIMCONTINUE}} and {{cmd:DIMBASELINE}} tie the same way. {{cmd:DIMREASSOCIATE}} ties a dimension you already have, {{cmd:DIMDISASSOCIATE}} releases it. When a union, subtract or other edit removes a tied corner, the dimension stays where it was and the command line says how many points lost their tie. Moving a dimension point by hand also ends that tie.

Lengths are measured in the drawing plane (X and Y), as every dimension is: an edge that runs straight up reads as zero. Where a top and a bottom corner sit one above the other, the one you picked on the 3D tab is used, and on the drafting tab the top one. A radius or diameter needs a round edge that lies flat, parallel to the drawing plane. A dimension copied together with a copy of its solid (copy the solid, then copy the dimension by the same distance) is tied to the copy.

## Read a solid's volume

1. Type {{cmd:MASSPROP}}, or {{cmd:LIST}} for the same figures beside the solid's name and layer.
2. On the 3D tab click the solids, or drag a window around them; Shift+click takes one out again. On either tab, type `ALL` for every solid and flat object in the drawing. Solids already selected on the 3D tab are used without asking.
3. Press Enter.

Each solid gets its volume, its centroid and its bounding box, in drawing units, and {{cmd:MASSPROP}} adds up several solids. The volume is worked out as the commands that make solids do it. It says "from the true curves" when it was worked out from the true circles (a cylinder, a plate with drilled holes), or "of its flat faces" when it is the volume of the model as it is drawn: exact for a solid with flat sides only, a little off where it has curved faces. The centroid and the bounding box follow the same circles; when they are those of the flat faces instead, a line says so. Solids that overlap are each counted in full.

A solid with open edges has no volume, and the command says that. Solids from other programs cannot be selected, so they are not measured; after `ALL` the command line says how many were left out.

## Solids from other programs

A drawing from another program can hold 3D solids, regions and bodies (3DSOLID, REGION, BODY: the other program keeps their shape as ACIS data). CadCraft shows the ones in model space, and the ones inside blocks placed there, on the 3D tab, in their layer's color and with their own edges, the first time you open the tab; the command line then says how many were drawn.

- They show as they are: you cannot select, move or change them. Layers that are off or frozen hide them.
- A solid inside a block is drawn once for every reference to the block in model space, nested blocks included, turned, scaled, mirrored and raised as the reference is. On layer 0 it takes the reference's layer, and with color ByBlock the reference's color. Turning off a reference's layer hides what is in it. Move or erase the reference on the {{ui:Model}} tab and its solid follows; to change a solid's shape, edit it in the program that made it. A dimension tied to a point of such a solid follows when its block reference is moved, turned, scaled or mirrored (tie it with {{cmd:DIMREASSOCIATE}}). Solids placed directly in model space cannot be moved, so there is nothing to follow.
- A clipped reference (XCLIP) is not clipped on the 3D tab. A very heavily repeated block stops at a limit (200,000 faces or 5 million triangles of copies), and the command line says how many copies are left out.
- Saving as DWG writes each one back unchanged, in any DWG version, so the other program gets them again. DXF files do not keep them: CadCraft writes them into DWG only, and says so when you save as DXF.
- Drawn: flat faces, and faces on cylinders, cones, spheres, tori and simple spline surfaces, with straight, round and spline edges. A face on any other kind of surface, or one CadCraft cannot lay out, is not guessed at: it is left out and listed, for example "Not drawn yet (3D solids): 2 faces on spline-surface (sweepsur), a surface not drawn yet."

Curved faces are drawn as small flat pieces, so a curved solid can look a little faceted up close; you choose how fine below.

### How finely curved faces are drawn

Curved faces are drawn as small flat pieces. The choice is {{ui:Curved faces of solids from other programs}} in [CadCraft settings](topic:settings): **Coarse** (15° between pieces, fewer triangles, a lighter drawing), **Normal** (7.5°, as before), **Fine** (3.75°, rounder, heavier) or **Custom**, where you set three limits and the finest one wins on each face:

- the angle between neighboring pieces, in degrees;
- the distance from the true face, in the file's units (0 means no limit): a small round gets few pieces under this limit and many under the angle limit;
- the longest edge of a piece, in the file's units (0 means no limit).

Flat faces never change. Neighboring faces always meet without gaps, at every setting.

When a drawing with such solids opens, the open options ask the same question and say about how many triangles the choice comes to. On the 3D tab, {{ui:Draw solids again}} changes it without reopening and shows the triangles before and after. The plan lines, hidden-line views on a sheet and the STL, OBJ and GLB you export from the 3D group use the same choice (the solids from other programs are in those files too). If a very fine choice would pass 2 million triangles for one solid, CadCraft says "Limit reached", names the setting it used instead and leaves no face out.

The choice is kept in this app's settings, not in the drawing; a finer choice makes a heavier drawing that is slower to open, draw and export. It is not offered for STEP or other 3D formats, and not per solid.

## Save and export

To see the solids on a plotted sheet, give a sheet viewport a 3D view: see [Show the 3D solids in a viewport](topic:sheets-and-viewports). The viewport can take the direction the {{ui:3D}} tab looks in with {{ui:Use the 3D tab's view}}, and shows flat objects at their height as lines.

Saving keeps the 3D model, in DWG and in DXF. Every face goes in as a 3D face on the layer `CC-3D`, so other programs show the solids, and CadCraft keeps its own exact copy in the file, which it reads back when you open the drawing again, with the 3D view as it was (camera, projection and visual style). 3D faces made by other programs come in on the 3D tab as loose faces, kept together as one group. A 3D face inside a block comes in once for each reference to that block in the model, placed and turned as the reference is; in the block itself, and on a sheet, a 3D face is drawn flat, as its outline.

{{ui:Export}} in the 3D group downloads the solids alone: GLB for viewers and the web ({{cmd:GLBOUT}}), OBJ ({{cmd:OBJOUT}}) or STL for 3D printing, in millimeters ({{cmd:STLOUT}}). {{cmd:EXPORT3D}} asks which.

:::note
The 3D model is real size. A drawing without units counts as millimeters, so `1000` is one meter. If you change the drawing's units later (Properties, with nothing selected), the solids are scaled with them so they stay on the drawing, and the history says so. One {{key:Mod+Z}} undoes the change of units and the scaling together.
:::
