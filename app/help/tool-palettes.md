---
title: Tool palettes: your blocks, hatches and commands on tabs
summary: Keep the blocks, hatches and one-click commands you use every day on tabs at the side, fill them by dragging from a drawing, and share them as one file.
section: tasks
order: 112
keywords: tool palettes, tool palette, toolpalettes, tp, block palette, hatch palette, macro button, drag block, symbols, office standard, cctoolpalette, share blocks, folder of drawings
---

## What you will learn

How to put your own blocks, hatches and commands on tabs, use them with a click, and hand the set to a colleague.

## Open the panel

Type `TP` ({{cmd:TOOLPALETTES}}) and press {{key:Enter}}, or choose {{ui:Blocks}} › {{ui:More}} › {{ui:Tool palettes}}. The {{ui:Tool palettes}} section appears in the left panel with one empty tab. {{ui:Hide}} puts it away; it comes back as you left it.

## Fill a tab from the drawing

- **Drag it.** Click a block or a hatch to select it (a hatch: click inside its area), then drag it out of the drawing and drop it on the panel, or on a tab's name. The drawing does not change.
- **Right-click it.** While the panel is open, a right click on a block or a hatch offers {{ui:Add to a tool palette}} with your tabs, and {{ui:Repeat the last command}}, which is what a right click does otherwise. With the panel hidden, a right click is as before.
- **A folder of drawings.** {{ui:Folder of drawings}} reads every DWG and DXF in the folder you pick (not its subfolders) and makes one block tool from each, the whole file as one block. The panel says which one it is reading and how many tools it made; {{ui:Stop reading}} keeps what is done. A file that states no units is placed at its own numbers.
- **A command.** {{ui:Command tool}} asks for a name and a command line, written as a [My tools](topic:my-tools) macro: `circle 0,0 5` draws a circle of radius 5 at the origin.

A block tool remembers the reference's layer, scale and rotation; a hatch tool its pattern, scale, angle, layer and color. A block tool carries the whole definition, with attributes and the blocks inside it.

## Use a tool

- **A block:** click it, then click the insertion point; or drag it onto the drawing. It is placed on the tool's layer, which is added if the drawing lacks it. If the drawing already has a different block of that name, you are asked {{ui:Keep existing}} or {{ui:Rename}}, as {{cmd:INSERT}} asks.
- **A hatch:** click it, click inside an area (more than one if you like), then press {{key:Enter}}; or drag it into an area. It runs {{cmd:HATCH}} with the tool's values. What {{cmd:HATCH}} was set to before, and your current layer, stay as they were.
- **A command:** click it and it runs.

## Change tools and tabs

Right-click a tool for {{ui:Tool properties}} (name, layer, scale, angle, explode, pattern, color or the command line), to move it earlier or later, to another tab, or to remove it. You can also drag a tool onto another tool or tab. Right-click a tab's name, or use {{ui:Tab actions}}, to rename, move, export or delete it; {{ui:New tab}} adds one. The three buttons under the tabs choose small pictures, large pictures or a list.

## Share them as a file

{{ui:Export}} saves every tab as one `.cctoolpalette` file with the blocks inside; {{ui:Export this tab}} saves one. {{ui:Import}} reads such a file and asks whether to add its tabs to yours or replace yours. Adding puts tools into a tab of the same name, leaves out ones you have already, and gives a different tool of the same name "(2)". A file saved by a newer version of CadCraft is refused and nothing changes.

:::warning
A command tool types whatever its line says. Point at one to read the line. The first time you click a command tool that came from a file, CadCraft says how many that file has and shows the line; run them only if you trust where the file came from. A file you import from a folder listed in {{ui:Options}} › {{ui:Trusted folders}} asks no question (see [Run LISP routines](topic:run-lisp#trusted-folders)).
:::

A sheet set can point at a support folder: its `.cctoolpalette` files are added to yours when the set's first sheet opens (see [Sheet sets](topic:sheet-sets)).

## Good to know

- Palettes are kept in this browser (or this desktop app), not in drawings and not in your account. Clearing the browser's site data removes them: {{ui:Export}} keeps a copy.
- A browser gives a page limited room. If the palettes grow past it, the panel says so; they stay until the app closes, and {{ui:Export}} saves them.
- Dragging from the drawing and right-clicking need a mouse or a pen.
- Palette files of other programs are not read, and there are no tools for dimensions or tables.
