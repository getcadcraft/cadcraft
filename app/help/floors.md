---
title: Stack floors in one drawing
summary: Draw the first floor over the ground floor at the same coordinates and turn each floor off, with no Xrefs.
section: tasks
order: 73
keywords: floor, floors, FLOORS, FLR, FLOOR, FLOORLAYERS, storey, level, stack, design layer, model space, underlay, xref
---

Floors let you stack plans in one model space. Each floor has its own objects, and layers carry on working across all of them. A wall on `P-Walls` can be on any floor.

## Start

Type `FLOORS` (`FLR`), or choose {{ui:Floors…}} in the {{ui:More}} menu of the {{ui:View}} group, or click the {{ui:Floors}} heading in the left panel, then choose {{ui:Start with floors}}. What you've drawn so far goes on the ground floor.

## Draw on a floor

The Floors panel is in the left panel, under Layers, and the status bar names the floor you draw on: click that name to bring the panel to the front. Each floor is a row, like a layer, with three states:

- **On** is the floor you draw on. New objects go on it. Only one floor is on at a time.
- **Pass-through** shows the floor faded under it. You can snap to it, so the first floor lines up with the ground floor, but you can't change it until you turn it on.
- **Off** hides the floor.

Click a state button on a row to set it. The floor you draw on can't be passed through or turned off: turn another floor on first. Drag a row's handle to put the floor in another place in the list (or press {{key:Alt}} with {{key:Up}} or {{key:Down}} on the handle), and click a floor's name to rename it. Walls only join walls on their own floor.

To start a floor from the one below, select what you want, open {{ui:Elevation, move and copy, sending the file out}} in the panel, choose the floor and press {{ui:Copy there}}.

Copy and paste works across floors too: copy on any floor, make another floor the one you draw on, and paste. Everything you paste lands on the floor you are drawing on, whichever floor it was copied from, and a door or window stays in its pasted wall.

## Put floors on sheets

Select a viewport on a sheet and choose its floor under {{ui:Floor shown}} in Properties. A viewport with no floor chosen shows all the floors that are on.

## Send the file to someone else

Other CAD programs don't know about floors, so they show every floor together. Before sending a file, open {{ui:Elevation, move and copy, sending the file out}} in the panel and choose {{ui:Turn floors into layers}}, or type `FLOORLAYERS`. Each object moves to a layer named after its floor, such as `Ground floor-P-Walls`, so they can still turn each floor off. Undo takes it back. CadCraft keeps floors in the DWG or DXF file it saves.
