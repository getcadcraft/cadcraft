---
title: CadCraft settings
summary: The settings that belong to the drafting app: cursor size, where a pasted copy hangs from the cursor, what a click does to the selection, how many rows the toolbar uses, where the command line sits and how tall it is, a compact top area, and the corner indicator.
section: reference
order: 5
keywords: command line, floating command line, float, dock, one line, f2, command history, commandline, cmdline, toparea, top area, compact, cursorsize, full screen crosshair, full-screen cursor, edge to edge, toolbar rows, toolbar display, ctrl f1, settings, preferences, options, corner indicator, view cube, axis icon, ucs icon, cursor, crosshair, pick box, paste point, base point, clicking objects, selection, pickadd, shift, reset, search settings, find a setting, highlight, highlight color, selection color, selected objects color, hover color, rollover, grip color, grip size, halo, highlight width, highlight strength, soft edge, hatch highlight, drawing is drawn by, graphics card, plain drawing, safe graphics, glcard, slow pointer, lines vanish, text on the graphics card, cardtext, gpu text, slow text, many texts
---

Open {{ui:Settings}} with the gear in the app bar or {{key:Mod+,}}. The first tab, {{ui:CadCraft}}, holds the settings that belong to this app; {{ui:General}} holds the ones every app in the family shares (theme, panel text size and widths, the toolbar's look and order). CadCraft's settings exist only in the app: you change them here, and this browser remembers them. {{ui:Reset CadCraft settings}} puts every one back to the start.

{{ui:General}} › {{ui:At start: reopen the last session}} (off) brings back what was open when the app was closed. In a browser it changes little: the start card lists {{ui:Last session}} first either way, and each file still needs a click, because a browser asks before it lets a page read a file again. In Studio the files open by themselves at start, after the recovery offer is answered; a file that is gone is skipped. It is kept for every app.

## Cursor

**Small**, **Medium** (the start), **Large** or **Full screen**: the size of the crosshair and of the pick box in the drawing. A bigger pick box also picks objects from a little farther away, which helps on a touch screen or a very fine drawing.

**Full screen** runs the crosshair's two lines edge to edge across the drawing, also when no command is running, so you can check by eye that two things line up across the whole view. With the view split, the lines stay in the pane you are working in. The same as AutoCAD's {{cmd:CURSORSIZE}} 100: type {{cmd:CURSORSIZE}} and 100 for full screen; a smaller number picks the nearest size (under 5 Small, 5 to 9 Medium, 10 to 99 Large).

## Paste point

Where a pasted copy hangs from the cursor after {{key:Mod+V}} ({{cmd:PASTECLIP}}), until you click:

- **Lower-left corner** (the start): the lower-left corner of the copied objects' extents, as in AutoCAD.
- **Center**: the middle of their extents. Handy for placing a symbol by eye.

A copy made with `COPYBASE` always hangs from the base point you picked. {{ui:Paste in place}} ({{key:Mod+Shift+V}}) ignores this setting: it keeps the original coordinates. See [Copy, paste and duplicate](topic:copy-paste).

## Clicking objects

What a click in the drawing does to the selection when no command is running:

- **Adds to the selection** (the start): each click or window adds objects; {{key:Shift}}+click, or a {{key:Shift}}+window, takes them out.
- **Replaces the selection**: a click or window selects only what it picks. {{key:Shift}}+click adds an object, or takes out one that is already selected; a {{key:Shift}}+window adds.

At a `Select objects:` prompt inside a command, clicks always add (and {{key:Shift}} removes), whatever this setting says. See [Select objects](topic:select-objects).

## Clicking an empty spot

What a click where there is no object does when no command is running. Either way it starts a selection window (a second click finishes it).

- **Clears the selection** (the start): what was selected is let go. Hold {{key:Shift}} as you click to keep it. If the second click then finishes a window, what was selected comes back and the window adds to it, so you can select with several windows one after another.
- **Keeps the selection**: the selection stays, as in other drafting programs; the window adds to it. Press {{key:Esc}} to clear the selection.

## Highlight

{{ui:Highlight}} sets how the object under the pointer, the selected objects and their grips are drawn. It is in {{ui:Settings}} › {{ui:CadCraft}}, in the {{ui:Selecting}} group; type {{cmd:HIGHLIGHT}} to open it there, or search Settings for it. In the model, on a sheet or while editing a block, the same choices apply.

- **Colors**: {{ui:Under the pointer}}, {{ui:Selected objects}}, {{ui:Grips}}, {{ui:Grip under the pointer}} and {{ui:Picked grip}} (the one you clicked and are moving). Click a swatch to choose any color; {{ui:As the theme}} goes back to the color theme's own. For {{ui:Grip under the pointer}}, {{ui:As the theme}} means the same color as the other grips. A grip takes that color only when a click would pick it.
- **Highlight width** (1 to 14 px, standard 2) and **Highlight strength** (10 to 100%, standard 45%) set the halo around the object under the pointer. When you change either, or turn on the soft edge, selected objects get the same halo in their own color under the dashed line. At a high strength the halo hides much of the dashes.
- **Soft edge** adds a wider, fainter stroke around the halo.
- A highlighted hatch shows its boundary and a faint fill. A patterned hatch counts as under the pointer on its lines and edge, not in the gaps between them.

{{ui:Reset highlight}} puts the section back to the standard look. The choices are kept in this browser (not in the drawing) and apply at once. Drawings, plots, prints and 3D views are not changed. In Windows high contrast the theme's colors are used.

## Dragging to select

What pressing and dragging on an empty spot draws:

- **Lasso** (the start): a freehand outline. Moving right first selects what lies wholly inside it, left first what it touches; {{key:Space}} while dragging switches between window, crossing and fence.
- **Rectangle**: the box, as a click and a second click draw it.

{{cmd:LASSOMODE}} `1` or `0` sets the same. See [Lasso selection](topic:lasso-selection).

## Right-button drag on selected objects

- **Show a menu** (the start): press the right button on a selected object, drag and release, then choose {{ui:Move here}}, {{ui:Copy here}}, {{ui:Paste as block}} or {{ui:Cancel}}. A drag that starts anywhere else is not changed.
- **Pan**: the drag on a selected object pans too, where your menu style pans with the right button.

See [Mouse, trackpad and touch](topic:mouse-trackpad-touch#drag-selected-objects-with-the-right-button).

## Dragging to trim and extend

What pressing on an empty spot and dragging does in {{cmd:TRIM}} and {{cmd:EXTEND}}:

- **A path** (the start): a freehand path; every piece it crosses is trimmed (or extended).
- **A window**: a box; every piece it touches is trimmed, as the `C` option does.

See [Trim and extend](topic:trim-and-extend).

## Toolbar position

{{ui:CadCraft}} › {{ui:Toolbar position}}: **Top** (the start, how it has always been), **Bottom**, **Left** or **Right**. On the left or the right the tool groups stack in a column that scrolls when it is taller than the window, and the buttons wrap two or three to a line. The choice is saved with your settings, and {{cmd:TOOLBARDOCK}} (`TBDOCK`) sets it from the command line. {{ui:General}} › {{ui:Reset the layout}} puts the toolbar back on top.

The menu styles' bars sit inside the toolbar and move with it, but the {{ui:Ribbon}} style is made to run across the top or the bottom: on a side it gets a narrow column that scrolls. On a phone the toolbar stays where the phone layout puts it.

## Toolbar rows

How many lines the tools use above the drawing, in the CadCraft toolbar and in the {{ui:Drafting classic}} and {{ui:Ribbon}} styles:

- **Wrap to fit** (the start): the tools wrap to the width of the window.
- **2 rows**: at most two lines. When the tools wrap to two lines or fewer at this width they just wrap; otherwise they sit in two rows that scroll sideways.
- **1 row**: one line that scrolls sideways, which leaves the drawing the most room.

{{key:Shift+Ctrl+F1}} steps through the three, and {{cmd:TOOLBARROWS}} sets one. What the buttons show (icons and text, just icons, or just text) is a setting of {{ui:General}} › {{ui:Toolbar}}; {{key:Ctrl+F1}} steps through it and {{cmd:TOOLBAR}} sets it.

## Command line

The command line can stay docked under the drawing, as it always was, or float over it, and it can be as thin as one line.

- **Float it.** Drag the grip at its left end into the drawing, or choose {{ui:Float over the drawing}} in its {{ui:Command line options}} menu (the three dots at its right end). Drag the grip again to move it; its place is kept when the window changes size. Drag its right edge to make it wider or narrower. Drop it on the status bar, or choose {{ui:Dock at the bottom}}, to dock it again.
- **Make it thinner or taller.** Drag its top edge: each step is one line of history. Down to zero lines it is a **one-line command line**: only the prompt and what you type, and a new message shows above it for a moment. A double-click on the top edge goes between one line and the height you had.
- **The history.** {{key:F2}}, or the clock button on the command line ({{ui:Command history (F2)}}), opens the whole history above the line (below it when the line floats near the top of the window). Typing still goes to the command line; {{key:PageUp}} and {{key:PageDown}} scroll the history, and {{key:Esc}}, {{key:F2}} or a click elsewhere closes it. A key of your own on F2 wins over this.
- **From the keyboard.** The grip is a button: with it focused, the arrow keys move a floating command line (with {{key:Shift}}, in bigger steps); {{key:Up}} floats a docked one and {{key:Down}} at the bottom edge docks it. The top edge is a separator: {{key:Up}} and {{key:Down}} add or take away a line, {{key:Home}} makes it one line, {{key:End}} the tallest. Screen readers still hear every message, also in the one-line command line.

{{ui:CadCraft}} › {{ui:Command line}} has the same choices: {{ui:Docked at the bottom}} or {{ui:Floating}}, {{ui:History lines shown}} (0 to 12) and {{ui:Standard height}}. {{cmd:COMMANDLINE}} (`CMDLINE`) sets them from the command line. The place and the height are kept for CadCraft in this browser with the rest of the layout, so a saved work environment carries them; {{ui:General}} › {{ui:Reset the layout}} docks the command line at its standard height again. On a phone the command line stays docked with one line of history; the history button works there too.

{{ui:CadCraft}} › {{ui:Option letters}} keeps the letters you chose for command options: {{ui:Edit…}} opens the file, {{ui:Import…}} replaces it with a file you choose and {{ui:Export}} saves it. See [Give command options your own letters](topic:option-letters).

When the window is short and the layout check offers a tighter layout, its {{ui:Yes}} also turns the command line to one line if the drawing is still short after the toolbars.

## Layer by kind

{{ui:Settings}} › {{ui:Drawing}} › {{ui:Layer by kind}}: the layer new dimensions, hatches, tables, revision clouds, viewports and other kinds of object go on, whatever layer is current. It is kept in the drawing. See [A layer for each kind of object](topic:layers#a-layer-for-each-kind-of-object). {{cmd:KINDLAYER}} sets it from the command line.

## Drawing is drawn by

{{ui:CadCraft}} › {{ui:Drawing is drawn by}} chooses what draws the drawing on screen. This is in the lab version of CadCraft.

- **Automatic** (the start): the graphics card when the computer has a real one, else plain drawing.
- **Graphics card**: the card even where the browser only imitates one with the processor. That can be slow; a line under the choice warns you.
- **Plain drawing**: no graphics card. This is the same as {{ui:Safe graphics for 2D drawing}} in {{ui:About}}. Try it if the pointer is slow or lines vanish over the drawing.

The line under the choice says how the drawing is drawn now, and why. The change shows at once and is kept in this browser. The About switch and {{cmd:GLCARD}} change the same choice: off is Plain drawing, on is Automatic. {{ui:Reset CadCraft settings}} goes back to Automatic. With Plain drawing, **Text on the graphics card** below is greyed, because the canvas draws all the text. The 3D tab has its own choice, {{ui:Drawn with}} under {{ui:3D graphics}}; see [When the 3D view does not start](topic:3d-view-will-not-start).

## Text on the graphics card

{{ui:CadCraft}} › {{ui:Text on the graphics card}}: **Graphics card** (the start) or **Canvas**. With the graphics card, the text of a drawing is drawn by the card, as the lines already are, so a sheet with very many texts pans and zooms without waiting for the text. The letters stay sharp as you zoom in. This is in the lab version of CadCraft.

The canvas still draws what the card path does not handle, text by text: letters very large on screen, right-to-left and other shaped scripts, emoji and joined letters, and all text while a viewport has its own picture adjustment or a plot style is shown. Stroke fonts (SHX) are lines and are drawn as lines. Plots and PDFs are the same either way. With the choice on **Canvas** the screen is drawn as before.

{{cmd:CARDTEXT}} sets it from the command line: 1 is the graphics card, 0 the canvas. {{cmd:RENDERSTATS}} says how many texts each of the two drew. Without a graphics card (or after {{cmd:GLCARD}} turns it off) the canvas draws everything.

## Top area

{{ui:CadCraft}} › {{ui:Top area}}: **Standard** (the start) or **Compact**. Compact keeps the bars above the drawing small in every menu style: the group names and the words under the icons go (the tooltips and screen readers still have them) and the buttons are tighter. It works with [Toolbar rows](topic:settings#toolbar-rows): Compact and **1 row** leave the drawing the most room. {{cmd:TOPAREA}} sets it.

## Corner indicator

What sits in the corner of the drawing:

- **Automatic** (the start): the axis icon on the {{ui:Model}} tab and the view cube on the {{ui:3D}} tab.
- **Axis icon**: the X and Y marker at the bottom left of the {{ui:Model}} tab, and a small X, Y and Z marker on the {{ui:3D}} tab.
- **View cube**: a cube at the top right of both tabs. On the {{ui:Model}} tab it shows the drawing from the top, and clicking another face, edge or corner opens the {{ui:3D}} tab looking from there. On the 3D tab it turns with the view: click to look from a side, drag to orbit, and the house goes back to the iso view. See [Model in 3D](topic:3d-solids).
- **None**: nothing in the corner.

Sheets show neither.

## Length and area of the selection

- **In the status bar** (the start): with objects selected, the status bar shows their total length and the total area of
  the closed ones. See [Totals of a selection](topic:properties-panel#totals-of-a-selection).
- **Hidden**: the status bar leaves them out. Properties still shows them for several objects.

## Layout switcher on the status bar

{{ui:CadCraft}} › {{ui:Layout switcher on the status bar}}, in the lab (0.16).

- **Off** (the start): the status bar is unchanged.
- **On**: the status bar names the screen layout in use, and a click on the name lists the layouts to switch to, with {{ui:Save this layout...}} and {{ui:Layout settings...}} at the end. On a layout with its own status bar, the click then opens this list instead of the {{ui:Settings}} page.

See [Layouts by name](topic:workspace#layouts-by-name).

## Grid, Ortho and snaps

These are not in the dialog: the {{ui:Grid}}, {{ui:Ortho}} and {{ui:Snap}} buttons in the status bar (or {{key:F7}}, {{key:F8}}, {{key:F3}}) and the list of object snaps beside them are remembered as you leave them. See [Snap to points on objects](topic:object-snaps).

## Your own words

{{ui:Settings}} › {{ui:Support folder}} also reads a words file, `words.json`, from your folder, which replaces the app's words with yours; {{ui:Save words file}} writes the file to start from. See [Your own words for the interface](topic:your-own-words).

## Search the settings

Type in the **Search settings** box at the top of {{ui:Settings}} (or press {{key:Ctrl+F}} while Settings is open) to find a setting without knowing which tab or section it is in. The search looks at the setting's name, its help text and the name of the section it sits in, on both tabs. Each word you type narrows the list; a section whose own name matches shows everything in it. While you search, the list of sections steps aside and every match is shown one after the other, with folded parts that hold a match opened. If nothing matches, Settings says "No settings match". Press {{key:Esc}} to clear the box (press it again to close Settings), or pick a tab to go back to the normal view.
