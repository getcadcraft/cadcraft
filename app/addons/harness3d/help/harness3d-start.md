---
title: Harness in 3-D: getting started
summary: Route wires and bundles through an assembly in 3-D and send the lengths back to the wire list; describe a system with variants. A planning aid.
section: start
order: 1
keywords: harness, wire, 3-D, route, assembly, OBJ, STL, wire list, length, bend radius, variant, option, fuse, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Harness in 3-D** tab. Press **Load the example**.
2. Under **Assembly**, read the open model (in PartCraft) or an OBJ or STL file. A cell size splits a mesh into the cells it touches for a closer fit; 0 uses one box round each body. Boxes you type are obstacles too.
3. Under **Connectors**, give each connector a position in the model's millimeters. Under **Wires**, list the wires with a diameter or a cross-section. In CadCraft, **Read the wire list** takes them from the Harness add-on.
4. Set the clearance, the allowance at each end, the service loop, the slack and the bend rule, then press **Route**.
5. Read each bundle and each wire's length. **Send the lengths to the wire list** (CadCraft) or save them as a file or CSV.

## Points and clips

Under **Points and clips**, pick a bundle (the wires between two connectors), then **Add a point** to lead it through a place you choose, or **Add a clip** to hold it on a face of a part: pick the part, the face and a clip size (5, 8, 10, 13, 16, 20, 25 or 32 mm). Change the x, y, z of a point or clip to move it; a clip rests on its face and the bundle sits on its saddle. Use the arrows to change the order along the bundle, **Remove** to drop one, **Undo** to take back the last action. Route again to see the new length. A point inside a part is moved out and the panel says so. A bundle thicker than its clip is named as a problem. Clips are counted by size in the parts list (**Save the parts list** writes it as CSV). Points and clips are kept with the add-on's state.

## Systems with variants

Under **Electrical system with variants**, list the options, the variants and the components and wires with the condition under which each exists. Pick a variant to see what it has and what is wrong with it: a wire left hanging, a fuse over its rating, a supply that is too small. **Use the routed lengths** puts the 3-D lengths into the system's wires.

A planning aid, not a manufacturing drawing. Clearance, slack and the bend rule are your own figures.
