---
title: Harness in 3-D: getting started
summary: Route wires, bundles, hoses, ribbon cables and strips through an assembly in 3-D and send the lengths back to the wire list; describe a system with variants. A planning aid.
section: start
order: 1
keywords: harness, wire, hose, ribbon cable, flat cable, strip, 3-D, route, assembly, OBJ, STL, wire list, length, cut length, bend radius, variant, option, fuse, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Harness in 3-D** tab. Press **Load the example**.
2. Under **Assembly**, read the open model (in PartCraft) or an OBJ or STL file. A cell size splits a mesh into the cells it touches for a closer fit; 0 uses one box round each body. Boxes you type are obstacles too.
3. Under **Connectors**, give each connector a position in the model's millimeters. Under **Wires**, list the wires with a diameter or a cross-section. In CadCraft, **Read the wire list** takes them from the Harness add-on.
4. Set the clearance, the allowance at each end, the service loop, the slack and the bend rule, then press **Route**.
5. Read each bundle and each wire's length. **Send the lengths to the wire list** (CadCraft) or save them as a file or CSV.

## Points and clips

A point leads a bundle through a place you choose. A clip holds it on a face of a part. Both belong to one bundle: the wires between two connectors, picked under **Points and clips**.

### By clicking on the model (PartCraft and ModelCraft)

1. Pick the **Bundle**. For clips, pick the **Clip size** (5, 8, 10, 13, 16, 20, 25 or 32 mm).
2. Press **Click points**, then click the model where the bundle should pass, one point after another. The point stands off the face you click by half the bundle's thickness and the clearance. The route runs through the points in the order of the list.
3. Press **Click clips**, then click faces. The clip stands on the face and the bundle sits in it. A new clip takes its place in the order where it lengthens the way least.
4. Press **Esc** or **Enter**, or **Stop clicking**, when you have enough. A click beside the model does nothing.

**Move** on a row places that point or clip again with your next click. In PartCraft click in the 3-D view of the part; in ModelCraft the point snaps to corners, middles and edges as the drawing tools do.

PartCraft reads the open part as the obstacle: press **Read the open model** first. ModelCraft reads obstacles from an OBJ or STL file or from the boxes you type, so give the panel the same shapes you click on, in millimeters.

### By numbers (every app)

**Add a point** puts one above the bundle's middle. **Add a clip** puts one on the middle of the face of the part you pick. Change x, y, z to move them. CadCraft has no 3-D model to click on, so this is how it works there.

### In both cases

Use the arrows to change the order along the bundle, **Remove** to drop one, **Undo** to take back the last action (the last 30, also after you reload). A point inside a part is moved out and the panel says so. A bundle thicker than its clip is named as a problem. Clips are counted by size in the parts list (**Save the parts list** writes it as CSV). **Show in the view** draws the bundles and their clips. Points and clips are kept with the add-on's state in this browser.

## Tight turns

A turn that leaves too little straight run for the smallest bend radius is opened out where there is room: only the corners move, never the connectors, your points or your clips, and nothing is moved into a part. The panel says how much longer the way became. Where there is no room, the turn is reported and the route stays. A bend rule of 0 switches this off for wire bundles. Ribbon cables and strips lie on the faces and are not moved.

## Splices and inline devices

A splice joins or taps wires part way along a bundle; an inline device (a fuse, a diode, a resistor) sits in one wire. (In the lab.)

1. Press **Route**, then open **Splices and inline devices** and pick the **Bundle** (the wires between two connectors).
2. Press **Add splice**, then untick the wires it does not take. Or press **Add device** and choose its **Wire** and **Device length**.
3. Give it a **Name**, and place it with the slider or type the **Distance along the bundle**. It is measured from the first connector of the bundle's name. A marker moves along the bundle in the picture.
4. Under **Wires** in the results, each wire with an item shows its total and then its pieces, with their ends and lengths. The wire list CSV lists the pieces.

How the pieces are worked out: a cut is made at the end allowance plus the distance (with your slack). The service loop stays with the far end. A splice takes no length, so the pieces add up to the wire's length. A device sits centered on its place and takes its own length out, so the wire and its pieces are that much shorter. **Send the lengths to the wire list**, the saved lengths and **Use the routed lengths** carry one length per wire: its total, not the pieces.

Splices and devices are counted by name in the parts list. An item that does not fit where you put it, or overlaps another on the same wire, is named and that wire is not cut there. **Undo** takes back the last change to splices, devices, points or clips (the last 30), also after you reload. They are kept with the add-on's state.

## Hoses, ribbon cables and strips

A route is the wires between two connectors. Under **Route kinds** each one is a **Wire bundle** unless you choose otherwise. For a hose, ribbon cable or strip, one wire row between the two connectors is enough; it needs no diameter. (In the lab.)

1. Add the two connectors and one wire row between them.
2. Under **Route kinds**, pick **Hose**, **Ribbon cable** or **Strip** for that route, and change its sizes if yours differ.
3. Press **Route**. Changing a kind or a size clears the result, so press **Route** again after each change.
4. Read the problems, then **Lengths by kind**. In PartCraft, and in ModelCraft where this build allows it, **Show in the view** draws the hose or band in the 3-D view.

| Kind | You give | Starts at (mm) |
|---|---|---|
| Hose | outside diameter, smallest bend radius | 16, radius 80 |
| Ribbon cable | width, thickness, smallest bend radius | 40 x 1, radius 5 |
| Strip | width, thickness, smallest bend radius | 12 x 0.5, radius 10 |

- A hose is drawn at its diameter. It keeps the clearance to the model.
- A ribbon cable or a strip is drawn as a band lying on the faces it follows. The clearance is not applied to it. Put its connectors on those faces.
- A turn that leaves too little straight run for the smallest radius is reported, with the radius that does fit. The bend rule for bundles is not used.
- A ribbon cable or strip that would have to bend sideways, in its own plane, is reported. So is one whose width runs into a part.

**Lengths by kind** lists each route with its routed length and its cut length (routed length plus slack, loop and both end allowances). **Save the lengths by kind** writes that list as CSV, and the wire list CSV gains a **Kind** column. Kinds are kept with the add-on's state. Choosing **Wire bundle** again forgets that route's sizes.

## Systems with variants

Under **Electrical system with variants**, list the options, the variants and the components and wires with the condition under which each exists. Pick a variant to see what it has and what is wrong with it: a wire left hanging, a fuse over its rating, a supply that is too small. **Use the routed lengths** puts the 3-D lengths into the system's wires.

A planning aid, not a manufacturing drawing. Clearance, slack and the bend rule are your own figures.
