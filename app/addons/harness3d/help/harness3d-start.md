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

## Systems with variants

Under **Electrical system with variants**, list the options, the variants and the components and wires with the condition under which each exists. Pick a variant to see what it has and what is wrong with it: a wire left hanging, a fuse over its rating, a supply that is too small. **Use the routed lengths** puts the 3-D lengths into the system's wires.

A planning aid, not a manufacturing drawing. Clearance, slack and the bend rule are your own figures.
