---
title: Save a drawing for a plasma cutter
summary: Choose Plasma cutter in the Laser panel to save torch-on and torch-off G-code with a pierce pause and travel, pierce and cut heights, holes first, optional touch-off.
section: tasks
order: 138
keywords: plasma cutter, plasma, torch, pierce, pierce height, cut height, travel height, touch-off, kerf, kerf offset, G38.2, G92, M3, M5, G-code, gcode, CNC, laser panel, sheet metal
---

A plasma cutter burns through sheet metal with an arc, so the file it needs is different from a laser's: the torch comes down, fires, waits, cuts, goes out and rises. Choose {{ui:Plasma cutter}} as the {{ui:Kind of machine}} under {{ui:Machine and file}} in the Laser panel and the panel writes that kind of file. It only saves the file: nothing is sent to a machine from the panel.

:::warning
The numbers the panel starts with are our starting values, not a cut chart. Test every setting on scrap first. A plasma torch is hot and bright: wear the eye and skin protection your cutter's maker asks for and never leave a running cutter alone.
:::

## What is written, in what order

For each path the file has: a rapid move to the start, `G0 Z` to the pierce height, `M3` (torch on), `G4 P` the pierce time, `G1 Z` down to the cut height, the path at the layer's speed, `M5` (torch off), an optional pause, and `G0 Z` up to the travel height. There is no `S` word, no `M4` and no `$32` setting. Between `M3` and `M5` the file holds only the pierce pause, the drop to cut height and the moves of that one path. `M8` and `M9` (air) are written only when you tick {{ui:Air assist (M8 / M9)}}.

Holes are cut before the shape that holds them, across all cut layers. A lead-in you set on a layer is used: the torch fires at the start of the lead, off the outline, so the pierce mark falls in the scrap. Cut direction and chosen start points work as for the laser. The laser's pierce delay and perforation are not used (the pierce time replaces the delay), and a path is cut once whatever the passes say; the panel notes both.

## The three heights

Heights are in millimeters from the plate surface (Z 0), up is positive. The small side view shows them.

- {{ui:Travel height (mm)}}: where the torch moves between paths (20 to start).
- {{ui:Pierce height (mm)}}: where it fires (3.8 to start).
- {{ui:Cut height (mm)}}: where it cuts (1.5 to start).
- {{ui:Pierce time (s)}} (0.5 to start) and {{ui:Pause after each cut (s)}} (0 to start).

The panel refuses to save, and says why, if the cut height is above the pierce height, the pierce height is above the travel height, a height is outside the lowest and highest Z under {{ui:Machine and file}}, or a path is shorter than its lead-in. A pierce time of 0 is only a note. {{ui:Start values for a sheet}} fills the heights, the pierce time and the speed of the Cut layers for a sheet of 1.5, 3, 6 or 10 mm: each is a rough start to test on scrap, not any maker's table.

## Touch-off

Tick {{ui:Touch-off before each pierce}} and each path is preceded by `G38.2 Z-` the probe distance at the probe feed, then `G92 Z` the value you type. `G38.2` probes down until the torch touches the plate and `G92` then **changes the work zero for Z on purpose**: the plate surface becomes the Z you typed (0 to start) for the rest of the job. Your controller must understand `M3`, `M5`, `G4` and `G38.2` (and `G92`); check what it supports before you run the file.

## Kerf

The arc takes away a strip of metal, and the panel does offset the cut for it. Under a **Cut** layer, {{ui:Kerf (mm)}} is the width of that strip (0 is off, 2 at most; a wider value goes back to 0). Closed paths in the saved file are moved half of it into the waste: with {{ui:Kerf side}} at {{ui:By nesting}}, an outline moves outward and a hole inward. The preview shows the drawn outline dashed beside the path that is cut. A hole too small for the kerf is not cut, and an open path is cut as drawn; the panel says both.

**Correct for the kerf once.** If you type it here, do not also draw parts oversize or holes undersize for it, and do not let other software or the controller add it again. A kerf typed while the job was a laser job stays on the layer when you choose {{ui:Plasma cutter}}: look at the field before you save.

## Layers

A plasma layer is {{ui:Cut}} or {{ui:Not sent}}. A layer set to anything else is named in the panel as not cut by a plasma cutter and nothing is saved until you change it. Power, dynamic power, the laser test grids and the Connect and Send part are hidden; a line says a plasma job is saved as a file. The preview marks each pierce point with a dot. The choice and the heights are kept in the drawing; a drawing saved before this opens as a laser job.

## Not built yet

Torch height control settings, bevel cuts and plasma in PartCraft's Manufacture. Tried in the lab by reading the saved file; not tried on a real machine or controller or in the Studio windows.
