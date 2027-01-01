---
title: Coordinate and distance entry
summary: Every way to type a point, a distance, an angle or a number at the CadCraft command line, with examples.
section: reference
order: 30
keywords: dynamic input, dyn, f12, tab, coordinates, absolute, relative, polar, @, direct distance, angle, degrees, last point, lastpoint, typing points, input, arithmetic, calculation, calculator, cal, plus, fraction, expression
---

A command is typed by its English name or an alias, or, with CadCraft in another language, by the name its button shows: see [Command names in your language](topic:command-aliases).

## Points

When the prompt asks for a point, type one of these and press {{key:Enter}}:

| You type | Meaning | Example |
|---|---|---|
| `x,y` | The first point of a command: measured from the origin 0,0. For the next points, from the last point (the default; see below) | `2500,1200` |
| `#x,y` | Always absolute: measured from the origin 0,0, whatever the setting | `#2500,1200` |
| `@dx,dy` | Relative: across and up from the last point | `@600,0` |
| `@d<a` | Relative polar: distance and angle from the last point | `@1500<45` |
| `d<a` | Polar, like `x,y`: from the origin for a first point, from the last point after it by default; `#d<a` is always from the origin | `3000<90` |
| a single number | Direct distance: that far from the base point, toward the crosshair | `1200` |
| `*x,y`, `@*dx,dy` | World coordinates while a UCS is set | `*0,0` |

With a UCS set ({{cmd:UCS}}), `x,y`, `@dx,dy` and the angle in `d<a` are measured along the UCS axes. See [Turn the view and use your own coordinates](topic:ucs-and-turned-view).

Or click in the drawing; object snaps and Ortho apply to clicks.

Rules:

- A comma separates X from Y. Decimals use a period: `1250.75,300`.
- Negative values go left and down: `@-600,0`.
- Do not type spaces: {{key:Space}} sends the line, like {{key:Enter}}.
- Numbers may use exponents: `1e3` is 1000.
- No units are typed, and no feet-and-inch notation. Type plain numbers in drawing units.

## Typed `x,y` after the first point

By default a plain `x,y` (or `d<a`) typed for the second and later points of a command is measured from the **last point**, and the command history shows it as `@x,y`. Type `#` first to measure from the origin (`#2500,1200`). Scripts, LISP and macros always use the origin.

You can change this in {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Keys and commands}}, {{ui:Typed coordinates after the first point}}:

- {{ui:From the last point}}: the default, as described above.
- {{ui:From the origin}}: a plain `x,y` is always absolute; use `@` for the last point.
- {{ui:Follow dynamic input}}: with {{ui:Dyn}} on, from the last point; with Dyn off, from the origin.

Example, with the default: {{cmd:LINE}}, `1000,1000`, `2000,1000` draws a line from 1000,1000 to 3000,2000. Type `#2000,1000` for the second point to end it at 2000,1000.

A point typed where a distance or an angle is asked, such as the radius of a {{cmd:CIRCLE}}, is measured from the base point, as a click is. The command line says what it came to. So type one and a half as `1.5`: `1,5` is a point there, unless the decimal comma is on.

## The last point

`@` on its own is that point itself. `@` with numbers counts from the **last point you gave at any point prompt**, in any command: a click, a snap or a typed point. It is remembered between commands, so you can start a new line `@0,500` away from where the last one ended. Before you have given any point, `@` counts from 0,0.

Some places where this matters:

- In {{cmd:COPY}}, after the first copy the last point is that copy's point. `@600,0` twice places copies 600 and 1200 from the original.
- After you place a dimension, the last point is where you placed the dimension line, not the dimension's end.

When in doubt, use an absolute point, a snap, or a direct distance.

## Midway between two points

At any point prompt, type `M2P` (or `MTP`), then give two points by clicking, snapping or typing. The point midway between them is used. Enter at either of the two prompts goes back to the question you were asked.

## Direct distance entry

A bare number is a distance from the command's **base point** (the point the rubber band starts from) toward the crosshair:

1. Move the crosshair in the direction you want.
2. Type the distance and press {{key:Enter}}.

With {{ui:Ortho}} on, the direction snaps to straight across or straight up and down, which makes this the fastest way to draw square walls. If there is no base point, or the crosshair sits exactly on it, the number is refused with "Point or option keyword required."

## Angles

- In degrees, as a plain number: `30`, `-45`, `112.5`.
- Measured counterclockwise from the positive X direction (pointing right): 0 is right, 90 up, 180 left, 270 or -90 down.
- Where an angle is asked for (rotation, text angle), you can also click: the angle is measured from the base point to the click. Before a base point exists, the first click sets it and the prompt asks for a second point.

## Distances

Where a distance is asked for (radius, offset, text height, scale factor):

- type a positive number (in a feet-and-inch drawing also `12'6"` or `6-1/2`: see [Feet and inches](topic:units-papers-scales#feet-and-inches-and-fractions)), or
- click a point: the distance from the command's base point to it, or
- click two points when there is no base point: the prompt changes to `Specify second point`.

"Requires a positive number or two points." means the value was not a number, or was negative.

## Arithmetic in a typed value

Anywhere a length, a coordinate, an angle or a number is typed (the command line, dynamic input, Properties boxes and
dialogs), you can type a calculation with `+`, `-`, `*`, `/` and brackets instead of working it out first:

| Type | Gives |
|---|---|
| `4+7/16` | 4.4375 |
| `12'6"+3/4"` | 12'-6 3/4" (in a feet-and-inch drawing) |
| `(24'-0")/3` | 8'-0" |
| `2*450mm` | 900 mm, in the drawing's units (when its units are set) |
| `@4+7/16,0` | a point 4.4375 to the right of the last one |
| `360/7` | an angle of 51.43 degrees |

- A dash written into a length is still part of it: `4-7/16` is 4 7/16 and `24'-6"` is 24 feet 6 inches. To subtract after
  a foot mark, finish the length first, `24'-0"-6"`, or put the calculation in brackets with spaces round the dash,
  `(24' - 6")` (inside brackets a space is a space; elsewhere it presses {{key:Enter}}).
- A plain number added to a length is in drawing units; multiplying or dividing by one scales the length. Two lengths
  multiplied make an area, so `2'*3'` is refused.
- `abs`, `round`, `ceil` and `floor` work too: `round(10/3)`.
- A calculation that cannot be read is refused with where it went wrong, for example "The calculation ends too soon
  (character 3): a value is missing." Nothing is ever read as 0. {{cmd:CAL}} prints a calculation's value.

## Dynamic input

{{ui:Dyn}} ({{key:F12}}, in the status bar) puts the values by the crosshair while a command asks for a point.

- With no base point yet (a line's first point), the two fields are **X** and **Y**.
- After that, they are the **distance** and the **angle** from the last point. For **X** and **Y** boxes here too, choose {{ui:X and Y}} under {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Keys and commands}} › {{ui:Dynamic input boxes after the first point}}, or type {{cmd:DYNPIFORMAT}} and `1`. They count from the last point, or from the origin when {{ui:Typed coordinates after the first point}} is {{ui:From the origin}} ({{cmd:DYNPICOORDS}} `1`).

Typing still goes to the command line; the field by the crosshair shows it, and the rubber band follows it.

1. Type a value: it goes into the highlighted field.
2. Press {{key:Tab}} (or a comma after X). The value is locked (shown bold) and the next field is highlighted. A locked distance keeps the rubber band that long while you aim with the mouse.
3. Type the second value, or just aim, and press {{key:Enter}}. `50`, {{key:Tab}}, `90`, {{key:Enter}} draws 50 straight up from the last point.

Pressing {{key:Enter}} after one value without {{key:Tab}} works as direct distance entry. Feet and inches work in the fields too (`12'6"`). Distance and angle prompts (a circle's radius, a rotation) show their value by the crosshair as well.

### Command names by the crosshair

With {{ui:Dyn}} on, nothing running and the pointer over the drawing, a command name typed at the command line also shows by the crosshair, with up to eight matches under it, best first and the first one marked. They are the same names, in the same order, as the suggestions under the command line (translated names and a non-Latin keyboard layout match there too). Words that are not command names (`12,5`, `@3<45`, `(setq`) show no box; a word that matches nothing shows the typed text and the words for "no such command". The pointer outside the drawing, or {{ui:Dyn}} off: no box, and the command line works as before.

- {{key:Down}} and {{key:Up}} move the mark, going round the list.
- {{key:Tab}} completes the line to the marked name.
- {{key:Enter}} or {{key:Space}} runs the marked command; its first prompt then shows its value fields in the same box.
- {{key:Esc}} empties the box and the command line; {{key:Backspace}} to nothing hides the box.
- With {{ui:Enter runs the closest command}} off (Settings › Command line), the box still lists the matches, but Enter or Space runs only a name typed whole, or a row you moved to with {{key:Down}} or {{key:Up}}.
- Enter or Space on an empty line still repeats the last command.

## Options and defaults

- Options appear in square brackets. Type the capital letters of an option (`D` for `[Diameter]`, `CL` for `CLose`) and press {{key:Enter}}. Longer beginnings of the word also work (`DIA`).
- A default appears in angle brackets, such as `<500>`. Press {{key:Enter}} or right-click to use it.

You can also click an option in the prompt.

## A mistyped name

A beginning of a command name runs the command when only one fits. When the name you typed could only be meant another way (a letter wrong, two letters swapped, letters left out), CadCraft asks `Did you mean CIRCLE? [Yes/No] <No>` and runs nothing until you answer Yes. You can also just type the right command there.

## Settings by name

Type a setting's name, such as `CLAYER`, `OSMODE`, `ORTHOMODE`, `FILLETRAD`, `INSUNITS` or `DIMZIN`. CadCraft shows its value and asks for a new one; Enter keeps it. A read-only setting only shows its value. Some settings are kept so that scripts and LISP routines can read them back, and CadCraft says so when you set one.

{{cmd:SETVAR}} does the same, and `SETVAR`, then `?`, then a pattern such as `DIM*`, lists settings with their values. A few names are also commands of their own (`LTSCALE`, `DIMSCALE`, `UCSICON`): those run the command.

## A command inside a command

While a command is asking for a point, a number or objects, type an apostrophe before `ZOOM` (`'Z`), `PAN`, `OSNAP`, `SETVAR` or a setting's name. Its prompts begin with `>>`, and when it is done the first command goes on where it was. At a prompt that asks for text, the apostrophe is part of the text.

## Layers by typed prompts

`-LAYER` makes and changes layers at the command line, with no window: `?` lists, `Make` creates a layer and makes it current, `Set`, `New`, `ON`, `OFF`, `Color`, `Ltype`, `LWeight`, `Freeze`, `Thaw`, `LOck` and `Unlock`. Where a list of layers is asked for, separate names with commas; `*` and `?` work. Enter at the first question ends the command. Scripts and LISP routines can use it: `(command "_.-LAYER" "_M" "WALLS" "_C" "3" "" "")`.

## Points on objects

Where a command asks you to select an object, a typed point such as `#100,0` or `@5<45` picks what is there.

## A decimal comma

Where `2,5` means two and a half you can turn on {{ui:Typed decimal comma}} in {{ui:Settings}} (it is off to start with, and it only changes what you type: scripts, LISP and command files always use the point form). Then:

- At a distance, number or angle prompt, and in a cursor box (dynamic input), the comma is a decimal mark: `2,5` is 2.5, `22,5` is 22.5.
- At a point prompt, separate x and y with a semicolon: `2,5;3,5` is the point (2.5, 3.5), and `@1,5;2` moves 1.5 across and 2 up. `2,5<90` stays a distance and an angle (2.5 at 90 degrees).
- In the cursor boxes, press {{key:Tab}} to go from the X box to the Y box (or the distance box to the angle box); the comma no longer jumps to the next box.
- With the cursor boxes off (F12), a single comma without a semicolon is still x,y: `10,20` is the point (10, 20). With them on, a lone `2,5` is the value for the box you are in, so type points as `2;3`.

A box in a panel or a dialog that asks for one number reads the comma whether the setting is on or off, because no point is typed there: `1,5` is 1.5 and `0,25` is 0.25. Commas in groups of three are thousands: `1,234.5` is 1234.5, and `1,200` is 1200. With the setting on, or with CadCraft in a language that writes a decimal comma, `1,200` is 1.2 (a browser set to such a language reads number boxes its own way). A text that is neither, such as `1.234,5` or `1,2,3`, is not taken as a number. A box that also takes a calculation, as in Properties, still wants a point: `1,5` is refused there. How the cells of a table are read is under {{cmd:TABLEDIT}}.

## Other keyboard layouts and the keypad

Command names, short names and option letters are Latin letters. With a Greek, Cyrillic (Russian, Ukrainian, Belarusian, Serbian, Macedonian, Bulgarian), Hebrew, Arabic, Persian, Thai or Korean layout active you do not need to switch layouts: when the word you typed is not a command, short name or option as it stands, CadCraft reads it by the keys you pressed. The key marked `L` on a Latin keyboard still starts `LINE`, and the `C` key still answers `Close`, whatever letter the layout puts on it. The list of matching commands above the command line follows the same rule. Text you type where a command asks for text (the content of {{cmd:TEXT}}, a name) is never changed.

On layouts whose keypad decimal key gives a comma, that key types a point in the command line and in number boxes, so `12.5` can be typed on the keypad. The comma key of the main keyboard still separates `x,y`.

Both can be turned off in {{ui:Settings}}: {{ui:Commands on a non-Latin keyboard layout}} and {{ui:Keypad decimal key}}.


## The coordinate display

The status bar shows the crosshair's X and Y (in the UCS when one is set), after snaps and Ortho. While a command has a base point it adds `Δ` with the distance and angle from that point, for example `Δ 1500 < 30°`: the numbers you would type as `@1500<30`.

Use {{cmd:ID}} to print a point's coordinates and {{cmd:DIST}} to measure between two points.
