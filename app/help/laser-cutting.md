---
title: Send a drawing to a laser
summary: Open the Laser panel, choose what each layer does (cut, score, engrave, fill, picture), preview the head's moves, save GRBL laser-mode G-code, or send it from the browser after framing the job.
section: tasks
order: 137
keywords: lead-in, lead-out, pierce, overcut, perforation, start point, cut direction, laser, laser cutter, laser engraver, GRBL, G-code, gcode, engrave, fill, dither, picture engraving, score, cut, Web Serial, frame the job, power, speed, passes, LASER, LASERCUT, CNC
---

The {{ui:Laser}} panel turns the layers of a drawing into a program for a laser that runs GRBL (most hobby and small-shop diode and CO2 controllers). Type `LASER` (or `LASERCUT`) and press {{key:Enter}}, or choose {{ui:Laser…}} in the {{ui:More}} menu of the {{ui:View}} group. In the ribbon styles it is in the {{ui:File}} menu and beside {{ui:Plot}}. The panel opens over the drawing and stays open while you draw: the preview follows every change.

:::warning
Test every setting on scrap first, wear eye protection that fits your laser, keep the lid closed where there is one, and never leave a running laser alone. The numbers a layer starts with are placeholders, not recommendations for any material.
:::

## What is sent

The panel reads the model (not the sheets), on layers that are on and thawed:

- Lines, arcs, circles, polylines (arc segments stay arcs), ellipses and splines. A shape that ends where it starts counts as closed.
- Blocks are taken apart: an object on layer 0 inside a block goes with the layer of the block reference.
- A hatch sends its boundary, so a hatched logo on a **Fill** layer is filled.
- A picture (`IMAGEATTACH`) is engraved on a layer set to **Engrave picture**, when it lies square (not turned or slanted) and its file is open in CadCraft.
- Text, dimensions, leaders, points and construction lines are not sent; the panel says how many it left out. To burn text, draw the letters as shapes or hatch them.

Sizes go out in millimeters from the drawing's units (`UNITS`): a drawing in inches is multiplied by 25.4. A drawing with no units set is sent one unit to one millimeter. Tick {{ui:Only the selected objects}} to send part of the drawing.

## Choose what each layer does

Every layer with something on it is a row. {{ui:Does}} sets it to **Cut**, **Score**, **Engrave lines**, **Fill shapes**, **Engrave picture** or **Not sent**, with a {{ui:Power %}}, a {{ui:Speed mm/min}} and a number of {{ui:Passes}}. Each change is one undo step and is saved in the drawing: DWG (every version CadCraft saves) and DXF keep the settings, so the drawing opens with them next time. Other programs open the file as before; they see one unused block named CADCRAFT_LASER (purging it there removes the settings).

- **Fill** burns the inside of closed shapes in lines, {{ui:Line spacing}} apart, at an {{ui:Angle}}, both directions or one, with an overscan so the head is at speed when the laser comes on; cross-hatch adds a second pass at 90°. A shape with a hole stays open at the hole.
- **Engrave picture** turns a picture into dots (Floyd–Steinberg, Atkinson, ordered, or plain black and white at a threshold) or, with *Gray levels*, into variable power.
- Order: pictures and fills first, then line engraving, then scores, then cuts, so a cut-out part does not move while it is engraved. Within one layer the paths run **inside-first** (a hole before the plate it is in), nearest next.

## Keep what worked: my settings

When you have found numbers that work, keep them under a name. On a layer's row, {{ui:Save as…}} asks for a name and a note and keeps that layer's mode, power, speed and passes (for fill and picture layers also the line spacing, angle, overscan and direction). The list {{ui:My settings}} on each row then offers it; choosing one copies its numbers into that layer, as one undo step. The entries that match the layer's kind come first.

- The app ships no values: the list is yours, and it starts empty. Test on scrap and write down what works.
- {{ui:My settings…}} under the table renames an entry, edits its note, deletes it, and exports or imports the list as a file. Importing a name that is already there asks whether to keep both (the new one gets "(2)") or replace.
- The list is kept in this browser, for every drawing and for both CadCraft and PartCraft here. It is not saved in a drawing: a drawing keeps its own layer numbers, so it opens the same on another computer. Move the list to another computer with export and import.
- Not yet tried: CadCraft Studio's windows, and a real laser.

## Find the numbers for a new material: test grids

A new sheet and no numbers? Press {{ui:Test grid…}} under the layers. The panel makes a small labeled grid of its own, to burn on scrap. Your drawing and its layers are not touched: the preview, {{ui:Save G-code…}}, {{ui:Frame the job}} and {{ui:Send job}} all work on the grid while the block is open, and {{ui:Close test grid}} brings your drawing's job back. Send stays off until the head has framed this grid, as for any job. The app ships no material values: every range starts empty and you type it. A power above 100 % or more than 20 rows or columns is limited, and the panel says so. The block shows the size the grid takes on the bed and warns when it is larger than the bed you entered under {{ui:Machine}}.

- **Power and speed**: rows step the power, columns step the speed (or the number of passes). Each square is cut, scored or filled, and the numbers beside the rows and columns are burnt as strokes at the label power and speed (they start at the lowest of your ranges). Look at the grid, pick the square that worked, then type its row and column in {{ui:Save a square as my setting}} to keep it under My settings.
- **Line spacing**: filled squares at one power and speed, from your closest to your widest spacing. Pick the widest that still fills evenly.
- **Kerf**: a strip with slots of stepped widths around a nominal width, and a strip of tabs of the nominal width, both numbered. Cut both, find the slot a tab fits snugly: the cut width is about (nominal − that slot's width) ÷ 2 for those settings. This only measures the kerf; it does not offset any path.
- **Focus**: numbered parallel lines at one power and speed. The head pauses before each line (`M0`): move it by hand to a new height, resume on the controller, and the thinnest, sharpest line shows the best focus. On a machine with a Z axis the grid can step the height by itself instead (see [A machine with a Z axis](topic:laser-cutting#a-machine-with-a-z-axis)).

Not tried yet: a real machine and the CadCraft Studio windows.

## Engrave a QR code

Draw it with {{cmd:QRCODE}} (see [QRCODE](topic:commands)), leave **Outline** off, and set the code's layer to **Fill shapes** in the {{ui:Laser}} panel: the preview shows the rows of the code, one line pass per row of squares. Give the code a Size or Module you have tested: a small code can fail to scan once it is burnt, and this has not been tested here with a phone. Put the code on a layer of its own so the other layers keep their settings.

## Several operations on one layer

A layer can run more than one operation on its own shapes, for example fill a logo and then cut round it, without copying the shapes to a second layer. Under a layer that is Cut, Score, Engrave lines or Fill shapes, press {{ui:Add operation}}: an indented row appears with its own {{ui:Does}}, {{ui:Power %}}, {{ui:Speed mm/min}} and {{ui:Passes}} boxes, the settings that go with that mode, and its own {{ui:My settings}} list. A layer can have up to three extra operations (four in all). A layer that is {{ui:Not sent}} or an {{ui:Engrave picture}} layer cannot take extra operations: if you switch such a layer to one of those, its extra operations are taken off and the panel says so; {{ui:Undo}} brings them back.

- {{ui:Remove}} takes an extra operation off. {{ui:Move up}} and {{ui:Move down}} swap an operation with its neighbor (the first extra swaps with the layer's own row).
- The preview draws every operation, for instance the fill lines and the cut outline together, and the time and the burn length add up.
- The saved G-code has a comment line for each one, such as `; layer A, operation 2 of 2: cut power 80% speed 300 x1`, and the S and F words change between them.
- Order: unless you tick {{ui:Keep this layer together}}, the whole job still runs fills first, then line engraving, then scores, then cuts, across all layers. With the tick, all of that layer's operations run one after another, in the order of the rows, before the next layer's; the group stands where its earliest mode would.
- Starts and ends (below): lead-ins, pierce, overcut and perforation are set on each Cut or Score operation; a start point or direction you choose in the preview applies to every cut or score operation of that layer.
- A fill operation needs closed shapes; open lines on the layer are left to the other operations, and the panel notes it.

Not tried yet: a real machine and the CadCraft Studio windows. Not built: extra operations on a picture layer, a kerf offset for each operation.

## Burn a picture only inside a shape

A picture layer can be masked with shapes. Draw closed shapes (a circle for a coaster, say) on a layer of their own. On the picture's row, under {{ui:Mask layer}}, choose that layer, then pick {{ui:Inside the shapes}} or {{ui:Outside the shapes}}. Only the chosen part burns, and the preview, the time and the saved G-code follow.

- A shape inside another shape is a hole, so two circles one in the other make a ring.
- {{ui:Soft edge (mm)}} fades the burn over that distance (0 to 20 mm) instead of stopping at the line. A soft edge is applied before the picture is dithered, so the fade shows as thinning dots.
- Only closed shapes count. Open lines on the mask layer are ignored, and the panel says how many. If the mask layer has no closed shape (or is gone), the picture burns whole, with a note.
- The mask layer is not cut unless you give it an operation (for example Cut), and then it is cut after the picture is engraved.

Not tried yet: a real machine and the CadCraft Studio windows. Not built: a second picture as the mask, a picture's see-through parts as the mask.

## Engrave depth in steps

A gray picture where dark means deep (a coin, a map, a face) can be engraved as stepped passes, so the dark parts are gone over more often than the light ones. On the picture's row, under {{ui:Depth passes (0 = off)}}, type the number of steps (2 to 32). Eight steps give eight burns, each smaller than the one before: step 1 covers everything that is not white, and every later step covers only the deeper part of the one before.

- {{ui:Deep where}} chooses {{ui:Dark is deep}} or {{ui:Light is deep}}.
- {{ui:Power, first step %}} and {{ui:Power, last step %}} give the power of step 1 and of the last step, rising evenly between. Equal values burn every step at the same power.
- {{ui:Pause between steps (s)}} stops the head with the laser off for that many seconds between steps (0 to 600), for example to refocus by hand.
- With depth passes on, the picture method and power levels are not used: each step is a plain burn. The layer's {{ui:Passes}} repeat each step. A mask on the layer applies to every step.
- {{ui:Preview step}} shows all steps stacked or just one. The G-code has a comment `; depth step k of n` before each step. A step with nothing to burn is skipped, and the panel says so.

**To try it:** place a picture (the gray ramp or a photo) in the drawing on its own layer, open the Laser panel from {{ui:View}} › {{ui:More}} › {{ui:Laser…}}, wait until the panel has read the picture, set the layer to {{ui:Engrave picture}}, type 4 under {{ui:Depth passes (0 = off)}}, and pick step 1, 2, 3 or 4 in {{ui:Preview step}} to see each smaller burn. Setting depth passes back to 0 gives the same G-code as before. The depth settings are saved with the drawing, and Undo takes them back.

The time is the sum of the steps and the pauses. This is in the lab. Not tried yet: a real machine, the depth reached in a material, and the CadCraft Studio windows. Not built: refocusing by itself between steps, a depth picture made from a 3D model.

## Where a cut starts and ends

Under each **Cut** or **Score** layer is a row, {{ui:Starts and ends}}, empty at first:

- {{ui:Lead-in}} and {{ui:Lead-out}}: **Straight** or **Arc**, with a length in mm. A lead sits on the scrap side: outside a part, inside a hole, so the pierce mark and the end nib fall on the waste. An arc is a quarter circle that joins the outline smoothly; a straight lead meets it at 45°. A lead that would cross another line, or run into the part (an arc too big for a small hole), is left off for that shape and the panel says how many.
- {{ui:Pierce delay (s)}}: the head stops at the start of each path and the laser stays on for that time. This is written as `M3`, `G4 P` and the mode word again, because in dynamic mode (`M4`) a standing head burns at zero power. It adds the delay to the time estimate for every path.
- {{ui:Overcut (mm)}}: the path runs on past its start by this much before the lead-out, so the join is burnt through.
- {{ui:Perforation: burn (mm)}} and {{ui:skip (mm)}}: the line is burnt for the first length, skipped (laser off) for the second, and so on; the last span is shortened. It works on open and closed paths. A perforated outline has no leads and no overcut.

With several passes, the leads and the pierce delay are on the first pass only; later passes start on the outline.

To choose where one outline starts and which way it runs, right-click it in the preview: {{ui:Start here}}, {{ui:Run clockwise}}, {{ui:Run counter-clockwise}}, {{ui:As drawn}} or {{ui:Reset this shape}}. A small purple dot with an arrow shows each start and its direction; leads are drawn in a darker gray. {{ui:Reset all starts}} clears every choice. The choices are saved with the job and found again by the nearest outline: if you change the drawing so that a start is no longer on a shape, the panel says it was left out. A long press on a touch screen does not open the menu yet.

Not tried yet: a real machine, kerf offset together with leads (there is no kerf offset), tabs, leads on open paths, the CadCraft Studio windows and touch screens.

## A machine with a Z axis

If your laser's head moves up and down by motor, tick {{ui:This machine has a Z axis}} under {{ui:Machine}}. Type the {{ui:Z feed (mm/min)}} and the {{ui:Lowest Z (mm)}} and {{ui:Highest Z (mm)}} the head may reach. Two fields then appear on each layer (and on each extra operation):

- {{ui:Focus offset (mm)}}: the Z the layer burns at, once, for example to focus on a thick board without shims.
- {{ui:Step down (mm)}}: the head goes down this much before each pass after the first, so a 6 mm plywood cut in three passes with a step down of 2 burns at Z 0, -2 and -4 and the beam stays in focus as the cut deepens. Under the layer the panel lists the Z of each pass.

Z 0 is where you set the work zero on the machine, and a negative Z is lower. The file never sets Z zero itself, and it moves Z only with the laser off (the controller is told `M5` first, and the feed of the next burn is written again). At the end the head goes back to Z 0 and then to X0 Y0. If a pass would go outside the lowest or highest Z you typed, the panel names the layer and the pass, and nothing is saved or sent until you change it. Framing never moves Z.

With depth steps on for a picture, the step down applies to the passes of each step. In {{ui:Test grid…}}, the focus grid offers {{ui:Step Z by itself}} with a {{ui:Z step (mm)}}: line 1 burns at Z 0, line 2 one step higher, and so on, with no pause. Try it on scrap first. Tried in the lab by reading the file; not tried on a real machine.

## A rotary attachment

A rotary attachment turns a round workpiece (a tumbler, a mug, a pen) under the laser. It is plugged in where one axis motor was, so the controller still counts travel on that axis, and the file has to ask for more or less of it. Tick {{ui:Rotary attachment (roller or chuck)}} under {{ui:Machine}} and the sizes in your drawing come out as the sizes on the surface: a name drawn 60 mm high is 60 mm high round the tumbler, not squashed or stretched.

- {{ui:Kind of attachment}}: a {{ui:Roller}} turns the workpiece by friction, so the workpiece moves as fast as the roller's surface and the {{ui:Roller diameter (mm)}} is the one that counts, whatever the workpiece is. A {{ui:Chuck}} holds the workpiece itself, so the {{ui:Workpiece diameter (mm)}} counts.
- {{ui:Replaces axis}}: the axis the attachment took over (usually Y). Only that axis is scaled.
- {{ui:Millimeters per turn (as the controller counts)}}: the travel the controller is sent on that axis for one full turn of the roller (roller) or the chuck (chuck). To find it, send a short test move on that axis, note how far you sent it and the angle the work turned, type both into {{ui:Work it out}} and press the button: the value is filled in (100 mm sent that turned 90° is 400 mm per turn).

The file writes the turning axis times the scale, and slows or speeds each move so the speed on the surface stays the speed you typed. The header of the file says what was used. A test grid goes through the same writer, so it is scaled too. The panel shows the scale, the way round the workpiece, and how many millimeters and degrees the job covers. If the job is longer than the way round, a warning says so (a full band is a wanted job, so saving and sending still work). With a roller, the workpiece diameter is optional and only used for this check.

Scan lines that run along the turning axis would swing the attachment back and forth at scan speed: the panel says so for a fill or picture layer; turn the scan angle by 90°. The bed length on the turning axis is not checked.

Setting the focus on a round surface is your job, as is checking the attachment's own settings in the controller. Try everything on scrap first. Not tried: a real rotary attachment and machine, and the CadCraft Studio windows. Not built: output as an angle on an A axis, cones, and a rotary with a plasma cutter (the tick is not offered there).

## Preview, then save

The preview draws what the head does: burning lines in color, fast moves in gray, and a green box round everything that burns. Below it are the size, the length of burn and a time estimate (without acceleration; a real machine takes longer). {{ui:Save G-code…}} writes GRBL laser-mode G-code: `$32=1`, `M4` (or `M3`) with S values, `G0` and `G1` moves, `M5` at the end. X0 Y0 is the job's lower left corner unless you choose the drawing's origin: set your machine's work zero there.

## Send from the browser

In Chrome and Edge, {{ui:Connect…}} asks you to choose the laser's USB port. Nothing connects or sends until you press a button. Press {{ui:Frame the job}} first: the head traces the box of the job with the laser **off** (or at the low power you set for a pointer) so you can see where it will burn. Only then does {{ui:Send job}} come on, and it goes off again if you change anything. {{ui:Pause}} holds the head, {{ui:Stop}} holds it, resets the controller (the laser goes off) and sends `M5`. Where Web Serial is missing (Firefox, Safari, and CadCraft Studio, which has no Web Serial yet) the panel offers saving only: save the G-code and send it with your laser's own program.

A plasma cutter needs a different file (torch on and off, a pierce pause, three heights): see [Save a drawing for a plasma cutter](topic:plasma-cutting).

## Not built yet

Not built yet: other controllers' formats (Ruida, Marlin lasers, vendor files), tabs, leads on open paths, kerf offset (the test grid measures kerf, it does not offset paths), material tables (the app ships none; keep your own under My settings), output as an angle on an A axis, cones, camera alignment, text as outlines.
