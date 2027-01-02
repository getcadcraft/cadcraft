---
title: Run LISP routines
summary: What CadCraft's LISP runs (functions, prompts, commands, objects, dialogs, vla objects), how to type LISP on the command line, and what it does not have yet.
section: reference
order: 48
keywords: reactor, reactors, vlr, event, when a command ends, object changed, vlax-curve, curve, distance along, lisp, routine, lsp, dcl, dialog, command, defun, entget, ssget, vla, vlax, vl, getpoint, error, compatibility, what works
---

## What you will learn

What to expect when you load a LISP routine written for another CAD program: which parts run in CadCraft, and what it does not have yet.

CadCraft has its own LISP. It was written from the public AutoLISP reference, not from anyone else's program, so most routines written for AutoCAD run unchanged. Where something is missing, the command line names the function, so you can tell a gap in CadCraft from a mistake in the routine.

## Type LISP on the command line

Type an expression that starts with `(` and press {{key:Enter}}: `(+ 1 2)` prints `3`. `!name` prints the value of a variable. An expression that doesn't close yet waits for the next line.

At a prompt, an expression answers it: at "Specify radius" type `(* 2 12.5)` for 25.

## What runs

- **The language:** `defun` (with locals after `/`), `setq`, `lambda`, `if`, `cond`, `while`, `repeat`, `foreach`, `progn`, `and`, `or`, `quote`, `apply`, `mapcar`, `eval`, `read`, `load`, and `*error*` (a local `*error*` works). Names are not case-sensitive; integers and reals differ, as you expect (`(/ 7 2)` is 3).
- **Built-in functions:** math, lists (`car`, `cdr` and their family, `assoc`, `nth`, `member`, `subst`, `append`…), strings (`strcat`, `substr`, `strcase`, `wcmatch`…), conversions (`rtos`, `atof`, `itoa`, `angtos`, `distof`, `cvunit`), geometry (`polar`, `distance`, `angle`, `inters`) and files (`open`, `read-line`, `write-line`, `close`, `findfile`).
- **Commands:** `(defun c:NAME …)` makes a command. `(command …)` and `(command-s …)` drive CadCraft's own commands, with `pause` for your answer.
- **Prompts:** `getpoint`, `getcorner`, `getdist`, `getangle`, `getreal`, `getint`, `getstring`, `getkword` with `initget` keywords, `entsel`, `nentsel` and `ssget` (`W`, `C`, `F`, `WP`, `CP`, `P`, `L`, `X`, with filter lists and `-4` tests).
- **Objects as lists:** `entget`, `entmod`, `entmake` (blocks too), `entdel`, `entlast`, `entnext` (a block reference's attributes come after it as ATTRIBs, then a SEQEND, so attribute routines work), `handent`, selection sets, `tblsearch` and `tblnext`, `layoutlist`, `regapp`, `getvar` and `setvar` for the settings CadCraft has. `(tblsearch "STYLE" "Notes")` and `"DIMSTYLE"` find the drawing's text and dimension styles, and `(setvar "TEXTSTYLE" "Notes")` makes a text style current. `entmake` also makes a layer (with its linetype, lineweight and plot setting), a text style and a linetype without texts or shapes; for a style or linetype the drawing already has it gives `nil` and changes nothing. What `tblobjname` gives can be read with `entget`, a layer and a text style can be changed with `entmod`, and `entnext` goes into a block. A dimension's list has group 42, what it measures (radians for an angle). After `AREA`, `(getvar "AREA")` and `(getvar "PERIMETER")` give its result.
- **Commands that ask in a script's order:** `-ARRAY` (`R` rows, columns, row spacing, column spacing; or `P` center, items, angle, rotate) and `-HATCH` (`P` pattern, scale, angle).
- **Editing commands in a routine** also take the older order of answers. {{cmd:TRIM}} and {{cmd:EXTEND}} take the edges first, then `""`, then the pieces, whatever `TRIMEXTENDMODE` is. {{cmd:BREAK}} takes an object by name, then two points. {{cmd:ARRAY}} takes the answers of `-ARRAY`. {{cmd:COPY}} takes `_M` (Multiple) and `_O` (mOde).
- **Settings in a routine** also take the answers of other programs: `UCS` with `_N` (New), `_O` (Origin), `_S` (Save), `_R` (Restore) and `_D` (Delete); `-VIEW` with `_S`, `_R`, `_W` and `_D` and a view's name, or `_TOP` (in the flat drawing: the view from above with the World UCS); `-LAYOUT` with `_N` and a name, or `_D` and a pattern such as `*`; `-UNITS`; `-GROUP` with `_C`, `_A`, `_R`, `_E`, `_REN` and `_S` and a group's name; `AUDIT` with `_Y`.
- **UNDO in a routine:** `(command "_.UNDO" "_BEgin")` and `"_End"` make one step of what lies between them, `"_Mark"` and `"_Back"` go back to a place, and a number undoes that many steps. A routine as a whole is always one step for {{key:Ctrl+Z}}.
- **Ends by itself in a routine:** `TEXT` after one line, `POINT` after one point and `EXPLODE` after one object, with or without a last `""`. `LAYER`, `LINETYPE` and `DIMSTYLE` with answers after them ask on the command line, as `-LAYER` does. A `FILLET` or `CHAMFER` that was only given its radius or distances ends when the routine starts the next command.
- **A loaded file runs once.** After you stop a routine with {{key:Esc}}, earlier files' functions are defined again without drawing anything.
- **Text in a routine:** `MTEXT`, `LEADER`, `QLEADER` and `MLEADER` take their words from the routine, a line at a time, with `""` after the last one. Give no words and the typing box opens for you; that is so when nothing follows, in a script also when the next line is another command. `QLEADER` takes at most three points, then a text width, then the words.
- **Dialogs:** `.dcl` files with `load_dialog`, `new_dialog`, `action_tile`, `set_tile`, `get_tile`, `start_list`, `start_dialog`, `done_dialog`. Buttons, edit boxes, list boxes, popup lists, toggles, radio buttons, rows, columns and boxes all show. A routine that writes its dialog to a temporary file works too.
- **Objects:** `vl-load-com` (it does nothing; nothing needs loading), the `vl-` list and string functions, `vl-catch-all-apply`, and `vla-get-…` / `vla-put-…` properties, `vla-…` methods and `vlax-for` over the Blocks, Layers and Layouts collections, model space and block definitions, with variants and safe arrays.

## Curve functions

A routine can ask a curve about itself, for example to number manholes along a pipe line or to place a block every 25 units along a polyline. They work on lines, arcs, circles, polylines (with arc segments), ellipses and splines. Give the object by its name (`(car (entsel))`) or as a `vla` object.

| Function (all start with `vlax-curve-`) | What you get |
|---|---|
| `getStartPoint`, `getEndPoint`, `getStartParam`, `getEndParam` | the ends of the curve |
| `getPointAtParam`, `getPointAtDist` | the point at a parameter, or at a distance from the start |
| `getParamAtPoint`, `getParamAtDist` | the parameter at a point on the curve, or at a distance |
| `getDistAtPoint`, `getDistAtParam` | the distance from the start along the curve |
| `getClosestPointTo` (point, optional extend), `getClosestPointToProjection` (point, direction, optional extend) | the point of the curve nearest yours, the second as seen along a direction |
| `getFirstDeriv`, `getSecondDeriv` | how the point moves as the parameter grows |
| `getArea` | the area; an open curve counts as closed by a straight side, a line is 0 |
| `isClosed`, `isPeriodic`, `isPlanar` | `T` or `nil` |

**What the parameter means:** on a line it is the distance from the start; on an arc or circle the angle in radians (an arc's end angle is always larger than its start); on an ellipse its own parameter angle; on a polyline the vertex number, so `1.5` is halfway along the second segment; on a spline its knot value. Points are in world coordinates, with the object's elevation as z. A distance, parameter or point that is not on the curve gives `nil`; an object that is not a curve (text, a block, a ray or an infinite line) gives an error that `vl-catch-all-apply` can catch. With extend, lines and arcs run on, as do an elliptical arc round its ellipse and the first and last segment of an open polyline. A point you picked is seldom exactly on the curve: pass it through `getClosestPointTo` before you ask for its parameter or distance.

Distances on splines and ellipses are measured the way {{cmd:MEASURE}} measures them, so a routine's marks land where MEASURE puts its own. A polyline saved by another program as a 3D polyline is flat in CadCraft, and an arc that was drawn from below starts at its other end. The functions need no setting and change none.

### Try it: a point every 25 units

1. Save this as a text file named `every25.lsp`:

```
(defun c:EVERY25 ( / pick en total d)
  (if (setq pick (entsel "\nPick a curve: "))
    (progn
      (setq en (car pick)
            total (vlax-curve-getDistAtParam en (vlax-curve-getEndParam en))
            d 0.0)
      (while (<= d total)
        (entmake (list '(0 . "POINT") (cons 10 (vlax-curve-getPointAtDist en d))))
        (setq d (+ d 25.0)))))
  (princ))
```

2. Draw a line from `0,0` to `100,0`.
3. Run {{cmd:APPLOAD}} and load the file.
4. Type `EVERY25` and pick the line. Five points appear, at 0, 25, 50, 75 and 100. One undo ({{key:Ctrl+Z}}) takes them all back.

It works the same on an arc, a circle, a polyline, an ellipse or a spline.

## Follow the pointer in a routine

`(grread)` waits for the next thing the person does and returns it as a list. `(grread T)` also returns every move of the pointer, at most one for each screen frame, so a loop of `grread` never runs ahead of the person.

| The person | `grread` returns |
|---|---|
| moves the pointer (only with `T`) | `(5 (x y z))` |
| clicks | `(3 (x y z))`: the point under the pointer, no object snap (call `osnap` on it if you want one) |
| types a character | `(2 code)`: `(2 97)` for `a`. The character does not reach the command line |
| presses Enter or Space | `(11 0)` |
| right-clicks | `(25 0)` |

Esc stops the routine as at every prompt. Points are in the current UCS, as `getpoint` gives them. Bit 1 of the second argument returns moves like `T` does; bits 4 and 8 (cursor shapes) are accepted and ignored.

`(grdraw from to color)` and `(grvecs list)` draw temporary lines: `color` is an index (1 is red), and -1, a number over 255 or a fourth argument of `T` draws in the preview colour. `grvecs` takes `(color from to color from to …)`, a pair of points with no colour in front keeps the one before it, and an optional 4 x 4 matrix moves the points. These lines are never in the drawing: they are not saved or plotted, a window selection does not select them, and `(redraw)` removes them. They also go when the routine ends, fails or is cancelled.

DRAGBOX follows the pointer with a rectangle from a first corner and makes the polyline on the click:

```lisp
(defun c:DRAGBOX ( / p1 g p2 x1 y1 x2 y2 done)
  (setq p1 (getpoint "\nFirst corner: "))
  (if p1
    (progn
      (setq x1 (car p1) y1 (cadr p1))
      (while (not done)
        (setq g (grread T))
        (cond
          ((= 5 (car g))                       ; the pointer moved: draw the rectangle again
           (setq p2 (cadr g) x2 (car p2) y2 (cadr p2))
           (redraw)
           (grvecs (list 1 (list x1 y1) (list x2 y1)
                           (list x2 y1) (list x2 y2)
                           (list x2 y2) (list x1 y2)
                           (list x1 y2) (list x1 y1))))
          ((= 3 (car g))                       ; a click: this is the other corner
           (setq p2 (cadr g) x2 (car p2) y2 (cadr p2) done T))))
      (redraw)
      (entmake (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") '(100 . "AcDbPolyline")
                     (cons 90 4) (cons 70 1)
                     (list 10 x1 y1) (list 10 x2 y1) (list 10 x2 y2) (list 10 x1 y2)))))
  (princ))
```

Not built: `grtext`. Not tried: more than 2,000 temporary lines in one move, a pen or touch as the pointer, and `grread` while a dialog of the routine is open.

## Extended data

A routine can keep its own data on an object, under its application name, the way other programs' routines do. The same data is what {{cmd:XDLIST}} lists and {{cmd:XDATA}} changes.

- `(regapp "MYAPP")` registers the name (it returns the name, or `nil` when it was already registered or is not a usable name). `(tblsearch "APPID" "MYAPP")` tells whether a name is registered.
- `(entget en '("MYAPP"))` returns the object's list with a `-3` group holding that application's items: `(-3 ("MYAPP" (1000 . "text") (1040 . 2.5) (1070 . 7) (1010 1.0 2.0 3.0)))`. The application list may hold several names and wildcards (`"MY*"`, `"*"`). Without the list there is no `-3` group, as before.
- `(entmod …)` and `(entmake …)` write a `-3` group: each application in it replaces its own data, applications not named stay as they are, and an application with no items, `("MYAPP")`, removes its data. An application that is not registered, items that do not fit their code (an integer over 32767, a handle that is not hex, unbalanced `1002` braces), data over the limit, and CadCraft's own and the other program's own names (CADCRAFT…, ACAD) are refused: the function returns `nil` and the object is left as it was.
- `(xdroom en)` is how many bytes of extended data the object can still take (16,384 in all). `(xdsize list)` is how many bytes a list takes, with or without the application name in front.
- The item codes are 1000 text, 1002 a brace (`"{"` or `"}"`), 1003 a layer name, 1005 a handle, 1010 to 1013 a point, 1040 to 1042 a real, 1070 an integer and 1071 a long integer. A handle is kept while the drawing is open and not in a saved file (handles are renumbered): store a name or a key if the routine must find an object again.

The data is saved with the drawing in DWG and DXF.

## Reactors

A reactor is a function of your routine that runs by itself when a command starts or ends, or when objects are added, changed or erased.

```
(defun done (reactor names) (princ (strcat "\nFinished: " (car names))))
(vlr-command-reactor nil '((:vlr-commandEnded . done)))
```

- **Commands:** `(vlr-command-reactor data callbacks)` with `:vlr-commandWillStart`, `:vlr-commandEnded`, `:vlr-commandCancelled` and `:vlr-commandFailed`. The function gets the reactor and a list with the command's name, such as `("LINE")`.
- **Any object:** `(vlr-acdb-reactor data callbacks)` with `:vlr-objectAppended`, `:vlr-objectModified` and `:vlr-objectErased`. The function gets the reactor and a list with the object's entity name.
- **Chosen objects:** `(vlr-object-reactor owners data callbacks)` with `:vlr-modified` and `:vlr-erased`. `owners` is a list of objects (from `vlax-ename->vla-object`, or entity names). The function gets the object, the reactor and `nil`.
- **Managing them:** `vlr-remove`, `vlr-add`, `vlr-added-p`, `vlr-data`, `(vlr-reactors)` and `(vlr-remove-all)`. Both of the last two take reactor types such as `:vlr-command-reactor` if you want only those.

How CadCraft runs them:

- Every function runs **after** the command has finished, never in the middle of it. That includes `:vlr-commandWillStart`: you see it together with the end line.
- An object is reported once for each command, whatever the command did to it. A change made without a command, such as dragging a grip, is reported too.
- What a function changes is not reported again, so there is no loop. It is undone together with the command that caused it.
- Change objects with `entmod`, `entmake` or `entdel`. A reactor function cannot use `(command …)`.
- A function that fails prints its error. The other functions still run and you keep drawing.
- **Undo and redo run nothing.** A command reactor also does not report a routine's own commands or typed LISP, only CadCraft's commands (also the ones a routine runs with `(command …)`).
- The routine that adds a reactor does not have its own changes reported in that run.
- Reactors last until you close the page. They are not saved in the drawing. Stopping a routine with {{key:Esc}} removes them all: load the routine again.

Other `vlr-` functions are not built.

## Routines tested

CadCraft's tests run a set of routines written for these checks (selection filters, prompts, commands, objects, error handlers), and one popular routine people asked for by name: Lee Mac's DelBlocks, by name through its dialog and by picking a block. CadCraft also has its own {{cmd:DELBLOCKS}}, so you don't need a routine for that.

A sheet set's support folder can hold start-up `.lsp` files; they run after you say yes the first time for that folder (see [Sheet sets](topic:sheet-sets)).

## Trusted folders

A folder you trust is one where code files run without the question. Open {{ui:Options}} and find {{ui:Trusted folders}}: {{ui:Add a folder}} picks one, and each row has a choice, {{ui:This folder only}} (the start) or {{ui:This folder and every folder inside it}}, and {{ui:Remove}}.

- **A sheet set's support folder** that is a trusted folder runs its start-up `.lsp` files with no question, and the history line says they ran because the folder is trusted. A subfolder such as `trust/deep` is asked about while the row says {{ui:This folder only}}. A folder that only starts with the same letters, such as `trust2`, is not inside `trust`.
- **The question has a fourth answer, {{ui:Trust this folder}}.** It adds the support folder to the list (this folder only) and runs the files. An old {{ui:Leave them out}} kept for a folder stays until you add the folder to the list.
- **A tool palette file** read with {{ui:Import}} from a trusted folder keeps its command tools free of the first-click question (see [Tool palettes](topic:tool-palettes)). From any other folder it asks as before.
- **{{ui:Load applications}} and a dropped `.lsp` file never ask**, so trusted folders change nothing there: loading a file is your own choice each time.

Trust is only about the question. A routine still cannot reach your files or other sites. The list stays on this computer: it is not written into a drawing, a set file or your account. Folders are kept in Chrome and Edge, and by path in Studio; another browser shows the section with a note that it needs Chrome, Edge or Studio.

## Example routines

Routines to load, read and change, each with a picture of what it does: [github.com/getcadcraft/examples](https://github.com/getcadcraft/examples). BOXAREA draws a rectangle and prints its area, NTAG places numbered tags, LAYSPLIT moves every object to a layer named after its type, and TIDY puts a drawing in line with an office standard. They are Apache-2.0: copy them into your own routines.

## Not built yet

- `grtext`, the cursor shapes of `grread`'s third argument, tablet and menu codes, the other kinds of reactor (`vlr-…` other than the three above), dictionaries (`dictsearch`, `dictadd`), and the Express Tools' `acet-…` functions.
- Images and slides in dialogs show as blank frames.
- Running another program, the Windows registry, and files outside the ones you load: a routine can write and read its own temporary files, which last until you close the page.

When a routine reaches one of these, the command line shows "no function definition" and the name, and says CadCraft does not have it yet.

## Mistakes to avoid

- **A command with the same name as one of CadCraft's.** CadCraft's own command stays. Run the routine's as `(c:NAME)` on the command line.
- **Running LISP you don't trust.** A routine can change anything in the drawing, but nothing outside it: it can't reach your files, other sites or other apps.
