---
title: Select objects
summary: Pick objects one by one, with a window or a crossing, before or during a command, and take objects back out of a selection.
section: tasks
order: 30
keywords: select, selection, window, crossing, noun-verb, pick, all, last, previous, fence, remove, add, tab, cycle, overlapping, qselect, quick select, filter, saved filter, selection set, named selection, selectionset, namedsel, reveal, isolate, select similar, selectsimilar, shift, deselect, ctrl+a, pickfirst, handle, pick by handle, object id, entity handle
---

## What you will learn

How to choose the objects a command works on. CadCraft has two ways to work, and both are fine:

- **Select first, then the command** (noun-verb). Select objects, then type `M` for Move. The command takes your selection and goes straight on to its next question.
- **Command first, then select** (verb-noun). Type `M`; the command asks `Select objects:`; you select, then press {{key:Enter}}.

## Pick one object at a time

1. With no command running, click a line. It is highlighted and its grips (small squares) appear. The right panel shows its properties.
2. Click another object. It is added to the selection.
3. Hold {{key:Shift}} and click a selected object. It is taken out of the selection.
4. Press {{key:Esc}}. Nothing is selected.

The colors and strength of the highlight are yours to set: see [Settings, Highlight](topic:settings#highlight).

:::note
If one click selects a whole drawing or several objects at once, the object is a block or a member of a group. The status line says which, and the right panel offers {{ui:Explode}} (block) or {{ui:Ungroup}} (group) to break it up. See [Make and insert blocks](topic:blocks#when-one-click-selects-a-whole-drawing).
:::

## Window and crossing

Click once on empty space, move, and click again: a rectangle. Pressing and dragging draws a freehand lasso instead, with the same two kinds (see [Lasso selection](topic:lasso-selection); Settings can make a drag draw the rectangle). Which objects you get depends on the direction:

| You move | Box | Selects |
|---|---|---|
| Left to right | Window | Only objects **fully inside** the box |
| Right to left | Crossing | Objects inside the box **and** objects it touches |

1. Draw a few overlapping lines and circles.
2. Click empty space to the left of some objects, move right, and click again. Only the objects completely inside are selected.
3. Press {{key:Esc}}.
4. Click empty space to the right, move left across some objects, and click again. Everything the box touches is selected.
5. Hold {{key:Shift}} and draw a box or a lasso over some selected objects. They come out of the selection.

## Select, then run a command

1. Select two circles.
2. Type `M` and press {{key:Enter}}.

The history says `2 found`, and the prompt goes straight to `Specify base point`. Finish the move (see [Move, copy, rotate, scale and mirror](topic:modify-objects)).

When a command ends, the selection is cleared, so the next command starts fresh.

Commands that take a selection this way: {{cmd:ERASE}}, {{cmd:MOVE}}, {{cmd:COPY}}, {{cmd:ROTATE}}, {{cmd:SCALE}}, {{cmd:MIRROR}}, {{cmd:EXPLODE}}, {{cmd:BLOCK}} and {{cmd:LIST}}. {{cmd:OFFSET}}, {{cmd:FILLET}} and {{cmd:CHAMFER}} always ask you to pick objects one at a time instead; {{cmd:TRIM}} and {{cmd:EXTEND}} take a pick or a path you drag through the pieces (see [Trim and extend](topic:trim-and-extend)).

## Run a command, then select

1. Make sure nothing is selected ({{key:Esc}}).
2. Type `E` and press {{key:Enter}}. The prompt reads `Select objects:`.
3. Click objects, or drag windows and crossings. The history counts each pick (`1 found`, `3 found`).
4. Press {{key:Enter}}, press {{key:Space}} or right-click to finish selecting.

The objects are erased and the history says how many.

At a `Select objects:` prompt you can also type:

- `ALL`, then {{key:Enter}}: every object you can edit in the open tab.
- `L` (or `LAST`), then {{key:Enter}}: the most recently drawn object.
- `P` (Previous): the objects the last command worked on, if they are still there.
- `F` (Fence): click or type points along a line; every object the line crosses is added. Press {{key:Enter}} to end the fence; `U` takes back its last point.
- `W` (Window) or `C` (Crossing): two corners, whichever way you drag.
- `WP` (Window polygon) or `CP` (Crossing polygon): click the corners of a polygon with any number of sides, then {{key:Enter}} to close it; `U` takes back the last corner. `WP` adds objects wholly inside the polygon, `CP` adds objects inside it or touching it. They work at every `Select objects:` prompt. At {{cmd:STRETCH}}, a `CP` is the crossing polygon: what is inside it moves, line ends and vertices inside it move, the rest stays. <!-- ORS3.5 -->
- `R` (Remove): from now on, clicks, windows and fences take objects **out**. The prompt reads `Remove objects:`. `A` (Add) switches back.
- `Q` (Quick select): the {{ui:Quick select}} dialog opens; the objects its rule or a saved filter matches join what the command is collecting (after `R`, they come out of it).
- `H` (Handle): type one object's handle, or several separated by commas. See [Pick an object by its handle](topic:select-objects#pick-an-object-by-its-handle).
- `?`: the list of these in the history.

These options are not shown in the prompt.

## Pick an object by its handle

A handle is the short code that names one object in the drawing, such as `2F4`. It is made of digits and the letters A to F. It helps when a report, a list or a colleague names an object and you want exactly that one.

**Read it with {{cmd:LIST}}.** Select the object (or run {{cmd:LIST}} and pick it). The listing has a `Handle:` line.

**Type it at `Select objects:`** in one of two ways:

1. Type `H`, press {{key:Enter}}, type the handle and press {{key:Enter}}. The history says `1 found`, the object is highlighted and the prompt goes on.
2. Or type the handle straight away, when it has at least one digit (`2F4`). Several at once go with commas: `2F4,2F5`.

Capital or small letters are the same, and zeros in front are ignored. After `R` (Remove), a handle takes the object out. An object picked by its handle brings its group with it, as a click does.

**Words win over handles.** Some handles spell a word of the prompt. The word is then read, not the handle: `ALL`, `L` or `LAST`, `P` or `Previous`, `F` or `Fence`, `W` or `Window`, `C` or `Crossing`, `WP`, `CP`, `R` or `Remove`, `A`, `ADD`, `Q`, `H`, `?`, a shorter or full form of such a word, and the letters of a command's own options. A handle made of letters only is always typed after `H`. In another language the prompt's words are that language's (the English ones still work).

**What is refused.** Something that is not a handle, a handle no object has, an object on another tab, and an object on a locked, off or frozen layer each give one line in the history. The selection stays as it was. A part inside a block has no handle of its own here: use the block reference's handle.

**Which code an object has.** In a drawing opened from a DXF file, the handle is the file's own. An object drawn since the file was opened has none yet: {{cmd:LIST}} says so, and it gets one when the drawing is saved as DXF. In a drawing with no file handles (a new drawing, or one opened from a DWG), {{cmd:LIST}} shows CadCraft's own number for the object. That number is not the handle another program shows for a DWG, and it can change when the drawing is opened again.

A script or a LISP routine types `H` first; a bare handle is read only when you type it yourself.

## Pick one of several objects on top of each other

Where objects overlap or touch, a click takes the nearest one. To get another:

1. Hold the pointer still over the spot.
2. Press {{key:Tab}}. The next object there is highlighted, and the status bar says which one it is ("2 of 3: Line on layer Walls").
3. Press {{key:Tab}} again until the one you want is highlighted, then click without moving.

Moving the pointer starts over. This works with no command running, at `Select objects:` and wherever a command asks you to pick one object.

In {{ui:Settings}}, Selection cycling can be set to {{ui:List at the pointer}} (it is Tab only until you change it). Then a click where several objects lie on top of each other also opens a small list at the pointer, each row an object with its layer. Click a row, or press {{key:Tab}} or the arrow keys to move down it and {{key:Enter}} to pick; {{key:Esc}} closes the list without picking. The row you are on is highlighted in the drawing. <!-- ORS3.5 -->

## Select by a rule: Quick select

{{cmd:QSELECT}} (`QS`, or {{ui:Edit}} › {{ui:More}} › {{ui:Quick select}}) selects every object that matches a rule, such as every circle with a radius under 50, or every block reference called DOOR-900.

1. Open {{ui:Quick select}}.
2. Choose {{ui:Object type}} (the list counts each type), then {{ui:Property}}: {{ui:Layer}}, {{ui:Color}}, and for some types {{ui:Length}}, {{ui:Radius}}, {{ui:Area}}, {{ui:Text height}}, {{ui:Text contents}}, {{ui:Block name}} or {{ui:Hatch pattern}}.
3. Choose {{ui:Operator}} and {{ui:Value}}. `*` matches with wildcards (`DOOR-*`); {{ui:Select all}} takes every object of the type. The count at the bottom shows how many match as you choose.
4. {{ui:How to apply}}: include the matches, or everything else. {{ui:Apply to}} {{ui:Current selection}} narrows what you had selected; {{ui:Append to current selection}} adds to it.
5. Click {{ui:Select}}. Then run the command you want: it uses the selection.

## Keep a rule: saved filters

A rule you use again can be kept with the drawing.

1. In {{ui:Quick select}}, set the rule, type a name under {{ui:Saved filters}} and click {{ui:Save as}}. A name already used is replaced.
2. Later, open {{ui:Quick select}}, pick the name in the list (the count at the bottom shows how many match now) and click {{ui:Run}}, or double-click the name.
3. {{ui:Rename}}: pick the filter, type the new name in the name field, then click {{ui:Rename}}. {{ui:Delete}} removes the filter, not any object.

From the command line, `-QSELECT` asks for a filter's name (`?` lists them). A filter saved with {{ui:Apply to}} {{ui:Current selection}} looks inside whatever is selected when it runs. A filter holds one rule.

## Keep a selection: selection sets

A selection set is a name for particular objects, kept with the drawing. Open the panel with {{cmd:SELECTIONSET}} (`NAMEDSEL`), or {{ui:Edit}} › {{ui:More}} › {{ui:Selection sets…}}.

1. Select the objects, type a name in the panel and click {{ui:Save current selection}}. Saving under a name already used gives that set the objects selected now.
2. {{ui:Select}} on a row selects its objects: those on the open tab that can be selected, and the command line says how many it left out. With a row picked (click its name), {{ui:Add to selection}} and {{ui:Remove from selection}} add them to, or take them out of, what is selected.
3. To change the set itself without saving it again, pick its row, select objects in the drawing, and press {{ui:Add selection to set}} or {{ui:Take selection out of set}}. Each is one undo step; the objects stay in the drawing either way. On the command line, `-SELECTIONSET` has the options AddTo and RemoveFrom. Object ids dropped on a row join that set.
4. {{ui:Hide}}, {{ui:Show}}, {{ui:Isolate}} and {{ui:End isolate}} work as {{cmd:HIDEOBJECTS}} and {{cmd:ISOLATEOBJECTS}} do: they last until the drawing is closed and change no layer. {{ui:End isolate}} shows everything hidden this way.
5. {{ui:Reveal}} draws for a few seconds the members you cannot see or pick (hidden, on a layer that is off or frozen, or on a locked layer) in a highlight color, and says how many of each. Nothing changes.
6. To rename a set, pick its row, click {{ui:Rename}}, type the new name and press {{key:Enter}}. {{ui:Rename}} and {{ui:Delete}} change the set only; the objects stay.

You can also drag a row of the layer list onto a row of the panel: the objects on that layer join the set (one undo step; the ones already in it are not added twice).

The row shows how many objects the set has. An erased object drops out (undo brings it back). Copies of a member, and objects pasted from the clipboard, do not join. The set's name is stored on each member, so cutting and pasting a member also takes it out of the set. `-SELECTIONSET` does the same from the command line.

Filters and sets are saved in DWG and DXF files and in the browser's copy of the drawing. Another program ignores them, and may drop them if it purges what it does not use. They are not shared between drawings.

## Select all of a kind, in one word

Type {{cmd:SELLINE}}, {{cmd:SELCRV}}, {{cmd:SELDIM}}, {{cmd:SELTEXT}}, {{cmd:SELCOLOR}}, {{cmd:SELLAYER}} or {{cmd:SELDUP}} (also {{cmd:SELARC}}, {{cmd:SELCIRCLE}}, {{cmd:SELPOLY}}, {{cmd:SELHATCH}}, {{cmd:SELBLOCK}}, {{cmd:SELPOINT}}, {{cmd:SELALL}}, {{cmd:SELNONE}}, {{cmd:SELINVERT}}, {{cmd:SELLAST}}, {{cmd:SELPREV}}). Each adds to the selection and says how many it added, so you can chain them: `SELTEXT` then `SELLINE` selects the text and the lines. They are listed under Edit and work in scripts. <!-- ORS2.8 -->

## Select similar

Select one or more objects and type {{cmd:SELECTSIMILAR}} (`SIM`), or choose {{ui:Edit}} › {{ui:More}} › {{ui:Select similar}}. Every object of the same type on the same layer and with the same color is selected; block references also need the same block, hatches the same pattern. Type `SE` at its `Select objects` prompt to choose what must match.

## Select now, use later

Type `SELECT` and press {{key:Enter}}, choose objects with any of the ways above, and press {{key:Enter}}. They stay selected for the next command, and `P` picks them again at a later `Select objects:` prompt.

## Select everything

With no command running, press {{key:Mod+A}}, or choose {{ui:Select all}} in the toolbar's {{ui:Edit}} › {{ui:More}} menu, to select every object you can edit on the open tab. If you have typed something at the command line, {{key:Mod+A}} selects that text instead: press {{key:Esc}} to clear it first. At a `Select objects:` prompt, type `ALL`. {{ui:Select none}} in the same menu, or {{key:Esc}}, clears the selection.

:::tip
If you would rather have each click replace the selection (and {{key:Shift}} add to it), set {{ui:Clicking objects}} to {{ui:Replaces the selection}} in [CadCraft settings](topic:settings).
:::

## What cannot be selected

- Objects on a layer that is **off**, **frozen** or **locked**. Locked objects stay visible, and you can still snap to them, but you cannot select or change them.
- On a sheet tab, the model shown inside a viewport. You select the sheet's own objects (the title block, notes, the viewport frames). To edit the model, go to the {{ui:Model}} tab.

## Erase quickly

Select objects, then press {{key:Delete}} (or {{key:Backspace}} when the command line does not have the cursor). On a Mac keyboard, the key labeled delete works once you have clicked in the drawing; while the command line has the cursor, press fn and delete together. This runs {{cmd:ERASE}} on the selection. If nothing happens, you have typed something at the command line: press {{key:Esc}}, or type `E` and press {{key:Enter}} instead.

## Common mistakes

- **The window took too little.** You dragged left to right, which only takes what is fully inside. Drag right to left for a crossing.
- **A click on empty space started a box.** One click on empty space starts a window; the second click finishes it. Press {{key:Esc}} or right-click to drop it.
- **A click on empty space let go of the selection.** It does, unless you hold {{key:Shift}}. To keep the selection on such a click and clear it with {{key:Esc}} only, set {{ui:Clicking an empty spot}} to {{ui:Keeps the selection}} in [CadCraft settings](topic:settings#clicking-an-empty-spot).
- **The command used objects you did not mean.** Something was still selected when you started it. Press {{key:Esc}} before a command to start with nothing selected.
- **Nothing is selected after a command.** That is on purpose: a finished command clears the selection.
