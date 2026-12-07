---
title: MEP drafting: legend, schedule and limits
summary: The legend of what the drawing uses, the count schedule as a table and a CSV file, and what the add-on does not do yet.
section: reference
order: 30
keywords: legend, schedule, count, quantity, table, csv, export, limits, not built, 3d, bimcraft
---

## Legend

{{cmd:MEPLEGEND}} places a legend: a sample line of each service drawn in (on the service's own layer, so it shows its color and linetype), then each symbol and each kind of equipment the drawing uses, with its name. It is one block, `MEP_LEGEND`. Run the command again and choose {{ui:Update}} after the drawing changed.

## Schematic

{{cmd:MEPSCHEM}} makes a single-line schematic of the equipment and runs you have selected (nothing selected: everything this add-on drew). Equipment is drawn as boxes with its plan symbol, left to right by how they are connected, starting at the source (boiler, wall-hung boiler, air handling unit, chiller or heat exchanger). Runs are straight horizontal and vertical lines labeled with their service and size, with their valves on them; a flow and a return between the same two items run side by side, and a manifold's outlets fan out in outlet order. A main with branches is drawn as one junction.

The diagram is built from what each run was snapped to when you drew it (the equipment's connection point or another run), never from where lines happen to lie. Items no run reaches, runs with an end on nothing and runs drawn before version 0.9.3 (which did not record their ends) are listed on the command line and in a note under the diagram, and are not drawn. Pick a point to put it on a clear area or on another sheet, or press Enter for beside the selection. It is ordinary geometry on layer `M-SCHEM` and the service layers; it does not follow the plan once drawn: run the command again for a new one.

## Schedule

{{cmd:MEPSCHED}} counts the symbols and equipment by kind, size and service, prints the count at the command line and places it as a table (block `MEP_SCHEDULE`). It does not follow the drawing by itself: run the command again and choose {{ui:Update}}. {{cmd:EXPORT}} writes the same count as a CSV file. {{cmd:COUNT}} and its attribute export work on the symbols too, since they are ordinary blocks with attributes.

## Not built yet

- Run lengths are not in the schedule.
- A run's size or service cannot be changed after it is drawn.
- Pipe sizes come from one table, steel pipe; other pipes are drawn at the outside diameter you type.
- A branch opening in a double-line run is not closed again when the branch is erased.
- Symbols do not go on flexible ducts.
- No sanitary fixtures, no fittings placed by themselves (tees and reducers at size changes), no slopes, no sizing or pressure-loss calculation. The Piping and HVAC add-ons do sizing and 3D solids for their own run objects.
- Nothing is written to a BimCraft model by this add-on. Every item and run keeps the data a 3D reader needs (kind, size, height, connection points); the format is in docs/apps/mepdraft-format.md. CadCraft's own "Open in 3D" sends the drawing to ModelCraft, not to BimCraft, so there is no command here to open it in BimCraft.
- The schematic is not kept in step with the plan, and a connection is recorded when the run is drawn: moving equipment afterwards does not change it.
- The legend and schedule are placed in the space that is open (the model or a sheet) and list that space.
