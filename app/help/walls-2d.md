---
title: Draw smart walls, doors and windows in 2D
summary: Draw walls like a polyline, join them cleanly, and drop in doors and windows, each with its own design. All 2D, with no 3D model.
section: tasks
order: 72
keywords: wall, walls, WALL, WA, door, DOOR, DR, window, WINDOW, WN, DELOPENING, OPENING, OPENINGMODE, pocket door, frame, mullion, transom, sill, swing, smart wall, floor plan, swing, hinge, opening
---

Walls here are 2D drafting objects. They make no 3D model, so a plan stays as light as a line drawing. For a building model, use BimCraft.

## Draw walls

Type `WALL` (`WA`), or choose {{ui:Wall}} in the {{ui:More}} menu of the {{ui:Draw}} group, then click points as you would for a polyline. Press {{key:Enter}} to finish, or type `C` to close the room.

- `T` sets the thickness.
- `J` says what your clicks follow: the center of the wall, or its left or right face.
- `F` sets the fill: none, solid or hatch.

The wall you are drawing shows its own length beside it on the preview. When you move a wall with {{cmd:MOVE}}, the preview shows the clear distance to the nearest wall that runs parallel to it; type a distance (for example `500`) to move that far in the direction the pointer is in.

Corners miter by themselves. A wall that ends within another wall's thickness joins it in a clean T, and walls that cross open up to each other. The joins are saved with the walls. For rectangles, polygons, arcs, splitting, locks and the rest, see "Wall shapes, cuts, offsets and locks for 2D walls".

## Add doors and windows

Type `DOOR` (`DR`) or `WINDOW` (`WN`) and click on a wall. A door swings to the side of the wall you click. `W` sets the width, `Y` the type and `H` the hinge side. Keep clicking to place more, and press {{key:Enter}} to finish. Doors can be single, double, sliding, pocket or an open doorway: after `Y`, type `S` for single, `D` for double, `SL` for sliding, `P` for pocket or `O` for an open doorway, or type the word. Windows can be fixed (`F`), casement (`C`) or sliding (`S`). A pocket door's leaf slides into the wall: the pocket is drawn as a dashed box inside the wall and the leaf is solid. It needs room in the wall as long as the door, on the hinge side.

## Change them

Select a wall to see its grips:

- The end grips stretch the wall. Walls joined to it follow.
- The middle grip moves the wall.
- A grip on an opening slides it along the wall. Pick one opening (above) to see only its grips.
- The arrows flip a door's hinge and swing.

Properties shows the wall's thickness, fill and joins, and one line saying how many doors and windows it has. `DELOPENING` takes out the opening nearest where you click.

## Pick a door or window on its own

Click a door or window (its jambs, leaf, swing line or sill), or type `OPENING` and click it. The wall stays selected, the opening is picked, and Properties changes to a page for that opening alone. Click the solid part of the wall to go back to the wall's page.

The opening's page has its design:

- **Type**, **Width** and **Position along the wall**.
- **Frame width** and **Frame depth**. A frame is drawn as a box at each side of the opening, and the leaf fits the clear width between them. A depth of 0 means the whole wall.
- **Leaf thickness** (doors and casement windows). 0 draws the leaf as one line.
- **Handing** (which end the leaf is hinged at), **Swing side**, **Opening angle** in degrees, and **Swing drawn as**: an arc, a dashed arc, a dashed line from the closed leaf tip to the open one, or none.
- For a pocket door, whether the leaf is slid into the pocket.
- For windows, **Mullions across** (0 to 20, evenly spaced), **Transom** (a dashed line across the opening, because it is above the cut) and **Sill projection** (a sill that stands out of the wall face on the swing side).
- **Remove this opening**.

With an opening picked, the wall's end grips and that opening's grips (slide along the wall, flip hinge and swing) are shown. Everything is saved with the wall.

## Stretch a wall

By default the doors and windows of a wall keep their distance from the wall's start, so they go with it when you drag the start end. Type `OPENINGMODE` and choose `Stay` to make them keep their place in the drawing instead: when you stretch a wall or type a new length, its openings stay where they are (and are held inside the wall if it gets shorter). An opening that you picked together with the wall moves with the wall. Moving, turning or scaling a whole wall always takes its openings along.

`MOVE`, `ROTATE`, `MIRROR`, `SCALE`, `COPY` and `ERASE` work as usual. Doors and windows go with their wall, joined walls keep their joins, and one Undo takes it all back.

## In other programs

Each wall is saved as an ordinary block, so other CAD programs show it correctly and can move it, but they can't edit it as a wall. The dashed parts (pocket, transom, dashed swing) are drawn with the standard dashed linetype. The frame, leaf, mullion and sill settings are kept with the wall for CadCraft. `EXPLODE` turns a wall into plain lines and arcs, and it stops being a wall.
