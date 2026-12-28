---
title: Visual styles
summary: Make visual styles of your own for 3D solids (faces, edges, hidden edges, color, background), set one current, use them on sheet viewports and in the plot, and change the color and linetype of solids in one viewport only.
section: tasks
order: 129
keywords: visual style, visual styles, VISUALSTYLES, -VISUALSTYLES, VSSAVE, VSCURRENT, hidden edges, dashed hidden lines, see-through, opacity, edge color, edge width, cool to warm, visual style manager, viewport hidden line, layer changes win, solid layer
---

A visual style says how 3D solids are drawn. Six come ready: {{ui:Shaded}}, {{ui:Shaded with edges}}, {{ui:Hidden line}}, {{ui:Wireframe}}, {{ui:X-ray}} and {{ui:Conceptual}}. They cannot be changed; you can copy any of them and change the copy.

## Make a style

1. Type {{cmd:VISUALSTYLES}}, or open the {{ui:Visual style}} list on the {{ui:3D}} tab and choose {{ui:Visual styles…}}.
2. Pick the style to copy, for example {{ui:Hidden line}}, type a name and press {{ui:New}}.
3. Set it on the right. The sample (a box, a cylinder and a sphere) follows each change.
4. Press {{ui:Set current}}.

Your styles then stand in the {{ui:Visual style}} list and in {{cmd:VSCURRENT}}, after the ready ones, by name. A drawing holds up to 64. Each change, rename, delete and set current is one undo step. To delete the current style, choose which style becomes current instead.

| Setting | What it does |
|---|---|
| {{ui:Faces}} | Shaded, flat (no light), cool to warm, or none (a wire picture). |
| {{ui:Face color by}} | The object's own color, its layer's color, or one color. |
| {{ui:Opacity (0.1 to 1)}} | Below 1, faces let you see through them. |
| {{ui:Edges}} | Outline (the silhouette), creases (where faces meet at an angle), facet edges (on curved surfaces). |
| {{ui:Edge color by}}, {{ui:Edge width (pixels)}} | Object, layer or one color; 1 to 8 pixels. On a sheet 1 pixel stands for a 0.25 mm line. |
| {{ui:Show hidden edges}} | Draws covered edges too, in their own color and linetype. |
| {{ui:Background}} | The drawing's background or a color of its own (3D tab only; paper stays paper). |
| {{ui:Light}} | Off draws faces in their plain color. |

{{cmd:VSSAVE}} saves the settings shown now under a name. `-VISUALSTYLES` does the list (`?`), `New`, `Set` and `Delete` at the command line.

{{ui:Save to a file}} writes your styles to a small file; {{ui:Bring in…}} reads them from that file or from another DWG or DXF saved by CadCraft. A name the drawing already has keeps its own settings. Visual styles that another program made are not listed.

## On sheets and in the plot

Select a viewport with a 3D view and pick your style in {{ui:Properties}}, {{ui:Visual style}}. A hidden-line style plots and exports to PDF as vector lines, hidden edges as their own dashed lines; a style with face colors plots as a picture with its edges over it.

## Change solids in one viewport only

A solid is on the layer that was current when you made it (with layer `0` current, it counts as on `CC-3D`). In a viewport with a 3D view, the {{ui:Layers}} panel and the Layer manager change, per layer, the color, linetype and lineweight of the solids' edges, and a second pair: the color and linetype of their hidden edges. Setting either of the pair shows that layer's hidden edges in this viewport. The other viewports and the model stay as they are.

A solid that has a color of its own keeps it, unless you turn on {{ui:Layer changes win}} in the viewport's {{ui:Properties}}. See [Viewport class and layer overrides](topic:viewport-overrides).

## Files

Styles, the current one and the viewport changes are saved with the drawing in DWG and DXF and come back in CadCraft. Other programs see each viewport in the nearest ready style.
