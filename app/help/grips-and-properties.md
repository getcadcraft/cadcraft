---
title: Edit with grips and Properties
summary: Stretch, move and resize objects by their grips, and type exact lengths, radii, angles and coordinates in the Properties panel.
section: tasks
order: 60
keywords: grips, properties, stretch, length, radius, coordinates, edit, quick properties, properties palette, change, layer, colour, color, polyline, segment, vertex, add vertex, remove vertex, lengthen, convert to arc, grip menu
---

## What you will learn

Two quick ways to change an object without a command: drag its **grips**, or type new values in the **Properties** panel on the right.

## Grips

When you select objects (up to 200 at a time) with no command running, small squares appear on them. These are grips:

| Object | Grips |
|---|---|
| Line | Both ends, and the middle (moves the whole line) |
| Circle | The center (moves it) and four points on the circle (change the radius) |
| Arc | The center, and both ends (change where it starts and stops) |
| Polyline | Every vertex (square), and the middle of every segment (bar): see Polyline segments below |
| Text, point, block reference | The insertion point |
| Ellipse | The center |
| Dimension | Its defining points and the dimension line position |
| Viewport | The center (moves it) and the four corners (resize it) |

Grips, the grip under the pointer and the grip you picked can each have a color of your own: see [Settings, Highlight](topic:settings#highlight).

### Move a grip

1. Draw a line and click it. Three grips appear.
2. Click the grip at one end. The status bar says "Click where this grip goes (Esc to cancel). Snaps and Ortho apply."
3. Move the crosshair. A preview follows.
4. Click the new position, or snap to a point on another object and click.

The end moves and the rest of the line stays put. You can also press on a grip and drag it, then let go where it should go.

:::note
You cannot type a coordinate for a grip. For an exact position, snap to a point, or type the value in Properties. The two numbers a polyline grip does take (a radius and a length) are below.
:::

Press {{key:Esc}} or right-click to cancel a grip move.

An add-on can also read an object's grips and move them for you, for example from an entry it adds to the [right-click menu](topic:mouse-trackpad-touch) (in the lab). Each grip it moves is one step of {{cmd:UNDO}}, and a grip on a locked layer is not moved. Only that object changes: walls joined to it do not follow, as they would in a drag.

## Space: move, rotate, scale and mirror from a grip

In the lab build. Click a grip, then press {{key:Space}} or {{key:Enter}} to step through what it can do. The status bar names each one. The grip is the base point.

| Press | Action | Click | Or type |
|---|---|---|---|
| (grip just clicked) | Stretch | where the grip goes | |
| 1 | Move | where the grip goes | a distance, taken toward the pointer |
| 2 | Rotate | a point: the angle is the direction from the grip to it | an angle in degrees |
| 3 | Scale | a point: the factor is its distance from the grip in drawing units, as in {{cmd:SCALE}} | a factor above 0 |
| 4 | Mirror | the second point of the mirror line, the first being the grip | |

A fifth press is Stretch again.

- Stretch moves one grip of one object. The other four change **everything selected**, groups whole, and keep the selection. No copy is left behind.
- Each change is one undo step. {{key:Esc}} or a right-click lets go of the grip and changes nothing.
- Objects on locked layers are left as they are; the status bar counts them.
- A typed value is followed by {{key:Enter}} or {{key:Space}}. In a feet-and-inches drawing the space inside `4 1/2"` stays part of the distance. Letters go to the command line as usual.
- On a polyline, {{key:Ctrl}} still steps the grip's own choices while it is on Stretch, and does nothing on the other four.
- Hatch grips, wall grips, a dynamic or parametric block's grips and a dimension's text grip keep their own meaning, and Space does not step them.
- A tablet or phone has no Space step yet.

## Polyline segments

A selected polyline has a bar in the middle of each segment. Drag it, or click it and click again.

- **A straight segment** moves sideways, parallel to itself. A straight neighbor stays on its own line and gets longer or shorter, so the square corners of a rectangle stay square. An end of an open polyline simply moves with the segment. So does the corner shared with a neighbor that is parallel, or within one degree of parallel.
- **An arc next to the segment you move** keeps its bulge (how far it curves for its length) while the shared vertex moves. Its radius and the direction it leaves at can change.
- **An arc segment** takes the pointer as a point it passes through; its two ends stay. The radius is shown beside the pointer. Or type a radius and press {{key:Enter}}: the arc keeps the side it curves to, and stays less or more than a half circle as it was. A radius under half the distance between the ends is refused.

Widths, the closed setting, elevation and layer stay as they were. Each change is one undo step.

Polylines with more than 500 vertices show their vertex grips only; the command history says so.

### The grip menu

Rest the pointer on a polyline grip for a moment and a menu opens. Or click the grip and press {{key:Ctrl}} to step through the same choices; the status bar names each one, and your next click does it.

| Grip | Choices |
|---|---|
| Segment (bar) | Stretch, Add vertex, Convert to arc (or Convert to line) |
| Vertex (square) | Stretch vertex, Add vertex, Remove vertex |
| First or last vertex of an open polyline | Also Lengthen |

- **Add vertex**: click where it goes. On a straight segment the vertex goes where you click. On an arc it goes onto the arc, which becomes two arcs of the same circle. From a vertex grip, the new vertex goes into the segment after that vertex (before it, at the last end).
- **Convert to arc**: click a point the arc should pass through, or type a radius; with a typed radius the arc curves to the side the pointer is on.
- **Remove vertex**: the two segments that met there become one straight segment (at an end of an open polyline, the end segment goes). A closed polyline keeps at least three vertices, an open one at least two.
- **Lengthen**: click the new end, or type the length to add (a minus number shortens, but not back to the vertex before). A straight end keeps its direction; an arc end follows its own circle.

The menu opens with a mouse or pen, not with a finger. The side grips are not on 3D polylines or splines.

### Try it

1. Type `REC` and press {{key:Enter}}, then `0,0` {{key:Enter}} and `100,60` {{key:Enter}}.
2. Click the rectangle. Four squares and four bars appear.
3. Drag the top bar upward and let go. The sides get longer and the corners stay square.
4. Rest the pointer on the bottom bar and choose {{ui:Convert to arc}}. Move the pointer below the rectangle, type `80` and press {{key:Enter}}. The bottom side is now an arc of radius 80.
5. Rest the pointer on a top corner and choose {{ui:Remove vertex}}. Type `U` and press {{key:Enter}} to put it back.

## The length and angle at the end of a line

In the lab build. Select a line and rest the pointer on a grip at either end, without clicking. After a moment a tag beside the grip reads the length and the angle, for example `Length 500, angle 53.1301°`. It goes when the pointer leaves the grip.

- The angle is always the line's direction **from its start to its end**, as Properties shows it, on both grips. The tag writes lengths and angles in the drawing's formats, so a feet-and-inches drawing reads in feet and inches.
- Click the end grip (or drag it): the tag follows the pointer and reads the new length, the new angle and the change in length, `+25` or `-25`. With Ortho, polar tracking or a snap on, these are the values of the snapped point. A line of length zero has no angle. The status bar says the length and angle once as the grip goes hot.
- The last side of an open polyline does the same at its end grip, when that side is straight. An arc side shows its radius while you reshape it, as before.
- The middle grip moves the line without changing it, so it has no tag. Neither do walls, closed polylines, or the Move, Rotate, Scale and Mirror steps of {{key:Space}}.
- Resting on a grip needs a mouse or pen. With more than 200 objects selected there are no grips, and no tag.

## Properties

The right panel shows the properties of what is selected.

1. Click a line. The panel heading reads "Line".
2. Click in {{ui:Length}}, type `2500` and press {{key:Enter}}.

The line is now exactly 2500 long, keeping its start point and angle. {{key:Enter}} or clicking elsewhere applies a value; {{key:Esc}} puts the old value back. Every change is one undo step, also when many objects change at once.

Fields take expressions (`=2*45`) and lengths with units (`3'6"`, `900mm`), every point has X, Y and Z, and several objects can be changed together. All of it is in [The Properties panel](topic:properties-panel).

## Common mistakes

- **No grips appear.** A command is running (press {{key:Esc}}), or more than 200 objects are selected, or the object is on a locked layer.
- **The grip went to the wrong place.** A snap caught it. Hold {{key:Shift}} while you click to ignore snaps.
- **Typing in Properties did nothing.** Press {{key:Enter}} or click elsewhere to apply. A refused entry (zero or negative lengths and radii, text that is not a value) turns the field red and says why.
- **Typed letters went into a Properties field.** While a field has the cursor, keys type there. Press {{key:Enter}} or {{key:Esc}}, then type the command.
