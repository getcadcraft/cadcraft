---
title: Copy, paste and duplicate
summary: Copy objects to CadCraft's clipboard (and as a picture for other programs), paste them where you click or in place, duplicate with the pointer, and bring work across from another drawing or tab.
section: tasks
order: 45
keywords: cutbase, cut with base point, copy, cut, paste, paste in place, duplicate, clipboard, copyclip, cutclip, pasteclip, pasteorig, copybase, ctrl c, ctrl v, ctrl x, ctrl d, between drawings, another tab, base point, table cells, copy cells, paste cells, tabledit
---

## What you will learn

How to copy objects to the clipboard and paste them where you click, paste them at their own coordinates, duplicate them with the pointer, cut them, and carry them into another drawing. Everything here is also in the toolbar's {{ui:Edit}} group: {{ui:Copy}}, {{ui:Paste}} and the {{ui:More}} menu.

## Copy and paste where you click

1. Select the objects: click them, or drag a window.
2. Press {{key:Mod+C}}, or click {{ui:Copy}} in the {{ui:Edit}} group. The command line says how many objects were copied. They stay selected.
3. Press {{key:Mod+V}}, or click {{ui:Paste}}. The copy appears on the cursor, hanging from the lower-left corner of the copied objects.
4. Click where that corner goes, or type a point such as `2000,500` and press {{key:Enter}}. Object snaps and Ortho work as usual.

The pasted objects are selected, so you can move or change them straight away. One {{key:Mod+Z}} takes the whole paste away.

:::tip
Want the copy to hang from a point you choose, such as the corner of a wall? Type `COPYBASE`, click the base point, select the objects, and press {{key:Enter}}. Pasting then places that point where you click. To hang every copy from its center instead of its lower-left corner, change {{ui:Paste point}} in [CadCraft settings](topic:settings).
:::

## Paste in place

Press {{key:Mod+Shift+V}}, or choose {{ui:Paste in place}} in the {{ui:More}} menu. The copy goes in at exactly the coordinates it was copied from, with no click. Use it to carry objects into another drawing at the same place, or from a sheet into another sheet.

## Duplicate and move

1. Select the objects.
2. Press {{key:Mod+D}}, or choose {{ui:Duplicate and move}} in the {{ui:More}} menu.
3. A copy sits on top of the original and moves with the pointer. Click where it goes. You can also type a displacement such as `@0,-600`, or a distance toward the cursor.

{{key:Esc}} before the click leaves nothing behind. The duplicate is one undo step and does not touch the clipboard.

## Drag a copy with the right button

Select the objects, press the right mouse button on one of them, drag, and release. Choose {{ui:Copy here}} for a copy, or {{ui:Paste as block}} for one block of the selection with the originals kept. Neither touches the clipboard. See [Drag selected objects with the right button](topic:mouse-trackpad-touch#drag-selected-objects-with-the-right-button).

## Cut

Press {{key:Mod+X}}, or choose {{ui:Cut}} in the {{ui:More}} menu. The objects go on the clipboard and are erased from the drawing, in one undo step. Paste them back with {{key:Mod+V}} or {{key:Mod+Shift+V}}.

To cut with a base point you choose, type {{cmd:CUTBASE}} (or choose {{ui:Cut with base point}} in the {{ui:More}} menu), click the point, select the objects and press {{key:Enter}}. Pasting then places that point where you click. One {{key:Mod+Z}} brings the objects back. Viewports stay on their sheet.

## Between drawings and tabs

The clipboard keeps its copy when you open another drawing, and it is shared by every CadCraft tab in this browser. Copy in one tab, then press {{key:Mod+V}} in another.

- Blocks the objects use come with them. If the drawing you paste into already has a block of the same name, its own definition is used, as AutoCAD does.
- Layers the objects use are added, with the color and settings they had.
- When the two drawings use different units, a copy pasted from model space into model space is rescaled so it keeps its real size, and CadCraft states the scale. Both drawings need their units set. {{ui:Paste in place}} then puts it at the converted coordinates. A rescaled copy arrives without its constraints.
- A paste from or into a sheet keeps its numbers: use {{cmd:SCALE}} if you need to convert it.
- Viewports stay on their sheet; they are left out of a copy.

## Into other programs

A PartCraft sketch takes a copy made here: press {{key:Mod+V}} in an open sketch and the lines, arcs, circles, polylines, splines and ellipses come in at their real size. <!-- MW.1322 -->

Each copy and cut also puts a vector picture (SVG) and an image (PNG) of the objects on the system clipboard, beside CadCraft's own data. Paste into an office, drawing or illustration program and you get the drawing as it looks: lines in their colors and widths, dashes, hatch lines, solid fills, and text, with the drawing's draw order. The picture is made the way a plot is, so layers that are off or set not to show are left out, and with {{cmd:FILL}} off fills are outlines. It takes at most 20,000 objects (the command line says how many it left out); pictures and PDF pages in the copy are not in it. Pasting back into CadCraft still gives the objects, not the picture. <!-- ORS2.5 -->

:::note
What the system clipboard takes depends on the browser. CadCraft asks it which of PNG, SVG and text it accepts and writes those; if it refuses the picture the command line says so and CadCraft's own copy works as before. The browser may ask your permission the first time. In CadCraft Studio the same call goes to Studio's own web view, which may take fewer types than a browser (PNG is the most widely taken); it has not been checked on every system. To paste from another program into CadCraft, copy a picture and use {{ui:Paste a picture}}; objects from another program come in by saving as DWG or DXF. A very large copy may be too big to share between tabs; the command line then says only this tab can paste it.
:::

## Copy cells from one table to another <!-- MW.1261 -->

In the lab build. You can copy a block of cells from a table and paste it into the same table or another one.

1. Double-click a cell of the table. A box opens over the cell.
2. Before you type anything, drag across the cells you want, or hold {{key:Shift}} and press an arrow key. The block is shaded, and it always takes whole merged cells.
3. Press {{key:Mod+C}} to copy, or {{key:Mod+X}} to copy and empty the cells.
4. Click the cell that is to be the top left corner, in this table or another.
5. Press {{key:Mod+V}}.

Text, formulas, fills, text styles and merged cells arrive together. Cell names in formulas move with the block, as in a spreadsheet; a name written `$A$1` stays. The table gains rows or columns when the block runs past its edge. One {{key:Mod+Z}} takes the whole paste back.

**Keep row heights and column widths**, the box under the cell, also gives the rows and columns you paste on the sizes of the ones you copied. CadCraft remembers your choice for later pastes. While it is on, the other cells in those rows and columns change size too.

A spreadsheet program takes the copied block as tab-separated text, and cells copied in a spreadsheet paste into a table the same way. When no cell box is open, {{key:Mod+V}} works as described above.

Without the pointer, type {{cmd:TABLEDIT}}, select the table, then `CO` with a range such as `A2:C3`, and `P` with the cell for the top left corner (`S` at that prompt switches keeping the sizes). A paste that would cut a merged cell in two is refused: unmerge it first, or paste somewhere else.

## Common mistakes

- **{{key:Mod+V}} pasted text into the command line.** You had typed something there, so the keys worked on the text. Press {{key:Esc}} to clear it, then press {{key:Mod+V}} again.
- **Nothing happened, and the status bar says to finish the current command.** Another command is running. Press {{key:Esc}} first.
- **The paste landed far away.** It hangs from the lower-left corner of what you copied, which may be a distant object you selected by accident. Use {{ui:Paste in place}}, or copy with `COPYBASE`.
- **"Nothing pasted" with a reason.** What another tab left on the clipboard could not be read (it was damaged, or changed by hand). Copy the objects again.

See the full list of keys in [Keyboard and mouse](topic:keyboard), and every prompt in the [Command reference](topic:commands#clipboard).

## Objects between windows and programs <!-- MW.1206 -->

Copy writes three or four things to the system clipboard in one go: your objects (a form only CadCraft reads), a vector picture with **one group per layer**, a PNG, and plain text. The objects also ride inside the vector picture as hidden data, so they still travel where a browser or a window refuses the custom form.

- **Another CadCraft window or profile.** Press {{key:Mod+V}} there. The copy follows the pointer; click to place it. You get real objects: blocks with their definitions and attribute values, layers with their colors, dimensions that are still dimensions. The command line says "from the system clipboard". {{cmd:COPYBASE}}'s base point and {{ui:Paste in place}} work the same way across windows. The first paste may make the browser ask once for permission to read the clipboard; say yes.
- **The same window.** Nothing changes: {{key:Mod+V}} pastes CadCraft's own clipboard. When both hold objects, the newer copy wins and a tie goes to CadCraft's own.
- **A text editor** gets the plain text it always got. **A program that takes SVG** gets the vector picture with a group per layer.
- **A copy over 2 MB** keeps its objects on CadCraft's own clipboard only; the picture and text go out as usual, and one line in the command line says so.
- **A browser that refuses the custom form** still copies; the objects ride in the SVG. If it refuses both, the paste in another window is the picture, and the command line says the objects could not travel in this browser.

### What else you can paste

With CadCraft's own clipboard empty, or after something was copied in another program, {{key:Mod+V}} takes:

- **A vector drawing** (SVG, as a picture type or as text starting `<svg`): the same small dialog as {{cmd:SVGIN}} (size found, width or scale, loose objects or one block), then the curves at the pointer.
- **DXF text** (a full file or just the entities): the objects follow the pointer and are placed, with their layers added and blocks and names handled as for any paste.
- **Several lines of plain text**, with the pointer over the drawing and the command line empty: one paragraph text object in the current text style and height follows the pointer. One line typed or pasted at the command line still goes into the command line.
- **Spreadsheet cells** still paste as a table, a **PNG or JPEG** as a picture, and a **file** copied in a file manager still goes to the add-on that reads it.

Text over 5 MB is not read. Everything that comes from outside is checked first: a clip is validated like a file, an SVG is read with the same limits as {{cmd:SVGIN}} (scripts and web addresses are ignored and nothing is fetched), and a DXF with an absurd entity count is cut. If a form is refused, the command line says why.

**The order of a plain {{key:Mod+V}}:** (1) a field elsewhere on the page keeps its paste; (2) XML at a text prompt, and text at the command line; (3) a picture: CadCraft's own picture of its copy pastes the objects, another picture is a picture; (4) a file for an add-on; (5) cells; (6) one line of text into the empty command line; (7) objects from the system clipboard when they are newer than CadCraft's own copy, then an SVG, DXF text, several lines of text; (8) CadCraft's own clipboard.

### Paste special

Type {{cmd:PASTESPEC}} (or `PA`), or choose {{ui:Paste special}} in the {{ui:More}} menu of {{ui:Edit}}. A small dialog lists what the clipboard holds now, by plain names: {{ui:CadCraft objects}}, {{ui:Vector drawing}}, {{ui:DXF drawing}}, {{ui:Text}}, {{ui:Table cells}}, {{ui:Picture}}, best first. Choose one and click {{ui:Paste}}. With one form only, it says which and pastes it. The browser may ask once for permission to read the clipboard.

:::note
A copy made in a desktop CAD program arrives as that program's picture or text, because its own clipboard format is not open to a web page. To bring its objects across, save or copy them as DXF text, or use a file.
:::

