---
title: Board design: getting started
summary: Make a circuit board from a netlist, draw it, work out trace impedance on your stackup, run the rule check and manufacturing checks, write and check the Gerber and drill files, make a panel and keep a parts list. A design aid, not an approval.
section: start
order: 1
keywords: kicad_pcb, board file, open board, save as, draw track, hand routing, route by hand, via, delete track, 3D, 3D view, build the board, from a circuit, unrouted, board, circuit board, PCB, netlist, footprint, placement, routing, stackup, impedance, microstrip, stripline, differential pair, field solver, rule check, DRC, manufacturing checks, DFM, Gerber, drill, panel, tabs, score lines, parts list, BOM, lifecycle, obsolete, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Board design** tab.
2. Under **Board**, choose **Build the board** to turn the circuit open in Circuit Simulator into a board in one step (see below), or choose **Example board**, or **Open a netlist or a board**. A netlist names the parts with their footprints and the nets that join their pads. The parts are placed and the nets routed.
3. Choose **Draw the board**. The board is drawn on PCB layers. Each part has one reference text at its origin.
4. To move a part, move its shapes together with its reference text, then choose **Read the drawing back**. You can also type a position in the parts table. Tracks that no longer fit are taken off: choose **Route again**.
5. Under **Stackup and trace impedance**, type your board house's layer thicknesses and material figures, a trace width and, for a pair, the gap. Choose **Work out the impedance**. The solver's figure is shown with a closed form beside it where one fits.
6. Run the **Rule check**, then the **Manufacturing checks** with your board house's limits typed in.
7. Under **Gerber and drill files**, choose **Make the files and check them**, then **Save the files (zip)**.
8. Under **Panel of boards**, set how many across and up, the rails and how the boards come apart, then **Make the panel**.
9. Under **Parts list**, type each maker's part number, its lifecycle state and the date you looked it up.

## Build the board from your circuit

With Circuit Simulator added and a circuit drawn, choose **Build the board**. One click gives each part a footprint by its kind (a resistor is a chip 0805 as a start, a transistor is a SOT-23, an op-amp a SOT-23-5, a source a two-pin header), sizes the outline round the parts, places them, routes the nets, runs the rule check and draws the board in your drawing. Ground symbols and junction dots become nets; meters, scopes and plots stay on the sheet.

The statement under the board says how many nets were routed and, when some were not, how many were left and **their names**. The router tries each net in turn and does not always finish: make the board larger, use more copper layers, move parts and choose **Route again**, or finish those nets with **Draw track** (below). A part kind with no entry in the footprint table still lands on the board as a pin header with a gray box for a body, and is listed so that you pick its real footprint. Pad order on transistors and op-amps follows the order commonly drawn for small packages; it varies by maker, so check it against your part. The op-amp's two supply pads are on no net, because the symbol has no supply pins.

### Supply pads, picked packages, and the parts list

The symbols of op-amps and gates have no supply pins, so Build the board follows one stated rule. When the sheet has exactly one net named for a positive supply (VCC, VDD, V+ or like +5V and +3V3), each chip's positive supply pad goes on it; each chip's ground pad goes to GND; an op-amp's negative pad goes to the one net named VEE, V- or like -12V, else to GND. With no such net a supply pad stays on no net, and the statement lists it by designator and pad. Two positive names are reported and none is chosen. The supply pads of a flip-flop, counter or display, or of an op-amp in a picked package, are not known, so they are listed too. Nothing is invented. When a component was picked in Circuit Simulator, its package sets the footprint (a quad-gate chip in a 14 pin package puts its first gate on pins 1, 2 and 3 and the supply on 14 and 7; the timer keeps the usual eight-pin order); a package with no footprint here is named in the statement and the part keeps its own footprint; where the pad order is only a guess, the statement says so. Footprints and pad orders are examples: check them against the data sheet.

Under the board, **Send the parts list to TakeoffCraft** (with **Boards to build**) sends identical parts as one line with their designators times the number of boards, as count items with no prices (the count comes from the file, no marks needed). **Save the parts list as a file** does the same into a file to open in TakeoffCraft. It uses the list engine of Circuit Simulator, so that add-on has to be there.

## Open and save .kicad_pcb board files

This is in the lab. Opening a file replaces the board you have in the add-on, so save that one first if you want to keep it.

1. Under **Board**, choose **Open a netlist or a board** and pick a `.kicad_pcb` file. To have the rule check use the board's own limits, select its `.kicad_pro` project file together with it.
2. The picture shows the board's outline, parts, pads, tracks, vias, zones with their fills, and holes. The message gives the counts of footprints, track segments, vias and zones. Anything simplified is listed under the picture.
3. Work on it as on any board here: rule check, manufacturing checks, Gerber and drill files, hand tracks.
4. Choose **Save as .kicad_pcb**. Everything that did not change is written exactly as it was in the file you opened, including what this board model has no place for. Only what you changed, took off or added differs.

A board made here saves and opens again the same way.

What to know:

- **Route again** keeps the tracks and vias read from the file and routes only open nets. **Place and route again** takes them off, and asks you to choose it a second time first.
- Zone fills read from the file are used in the picture and the Gerber files while the copper is as it was read. After you change the copper, the saved file has no old fills: fill the zones again in your board program before you order. The Gerber files made here then pour each zone outline with your clearance, without thermal spokes, and do not sort out zones that overlap.
- Slotted holes stay in the board file, but the Gerber drill files get a round hole as wide as the slot. Blind and micro vias are treated as through vias. Text inside footprints stays in the file and is not drawn. An edge drawn inside a footprint is not rewritten when you change the outline. The board model holds even numbers of copper layers up to 12; boards with more than 6 have not been tried.
- Rule limits are mostly kept in the project file, which is read and not written. Without it, the check uses example limits and can report many findings that the board's own limits would not.
- The text of the opened file is kept in this browser so that saving can write over it. If the browser's storage was cleared, the file is written from the board alone, and the message says so.
- Files saved here have not been opened in another program yet. Check one there before you rely on it.

## Draw a track by hand

Under **Board**, the picture of the board takes the mouse.

1. Choose **Draw track**, then click a pad, a via or the end of a track. The new track takes that net.
2. Click to set each corner. The track runs straight and then at 45 degrees (the longer part first). Hold **Shift** for one straight piece at any angle. Corners are taken to 0.05 mm.
3. Click a pad, via or track of the same net to end it. The open nets listed under the board are read again from the copper.

The preview turns **red**, with the rule's words, while it would break the rule check: too near other copper, a short, too near the board edge or narrower than the limit. A red piece is not placed. It is the same rule check as under **Rule check**.

- **V** places a via where the pointer is and goes on in the next copper layer. On a two-layer board that is the other side.
- **Backspace** takes the last piece back. **Esc** ends the track and keeps the pieces placed so far; Esc again turns the tool off.
- While the tool is on, **Layer** picks the layer a new track starts on, and the width is the board's own track width unless you type another in **Track width (mm)**.
- The same steps are buttons under the picture: **Via and next layer (V)**, **Take back (Backspace)** and **Finish (Esc)**.
- The wheel zooms while the tool is on, and a middle-button drag moves the view. **Zoom in**, **Zoom out** and **Whole board** do the same.
- To remove copper, click a track or via (with the tool off, or on and not drawing) and press **Delete**. This works on the router's tracks as well as yours.
- **Undo** under the picture (or Ctrl+Z while the picture has the focus) takes back one finished track or one deletion. Undo is forgotten when the board is routed again, a part is moved or another board is made.

**Route again** keeps what you drew and routes only the nets still open. **Place and route again** removes what you drew, and asks you to choose it a second time first. Moving a part takes off every track of its nets, yours too. Choose **Draw the board** afterwards to bring your drawing up to date; the Gerber, drill and ODB++ files are made from the board and include your tracks.

### Try it: draw one net again

This takes the Example board, removes one track and puts it back by hand.

**1.** Under **Board**, choose **Example board**. Choose **Draw track**, turn the wheel over D1 to come closer, then choose **Draw track** again to switch the tool off.

**2.** Click the track that joins R3 to D1 (net LED_A) and press **Delete**. A thin gray line now joins the two pads: that connection is open.

**3.** Choose **Draw track** again.

![Step 3: the track between R3 and D1 is deleted and a thin gray line marks the open connection; choose Draw track](boards-start-hand-1.webp)

**4.** Click the upper pad of D1, then click once to the right of it to set a corner. Move to the right pad of R3: the preview follows the pointer.

![Step 4: one corner is set and the preview reaches the pad of R3; the line under the board says a click ends the track](boards-start-hand-2.webp)

**5.** Move over the left pad of R3 instead. The preview turns red and says why. A click here places nothing.

![Step 5: the preview over a pad of another net is red, with the words of the rule: a short](boards-start-hand-3.webp)

**6.** Click the right pad of R3. The track is added, no net is open, and **Route again** will keep it. Choose **Draw the board** to put it in your drawing.

![Step 6: the finished track from D1 to R3, and the tool ready for the next one](boards-start-hand-4.webp)

## The 3D view

Open **3D view** to see the finished board: the board, copper, silk-screen outlines, drilled holes and a simple body on every part. Drag to turn it, scroll or press plus and minus to zoom, use the arrow keys, or choose **Angle**, **Top**, **Bottom** or **Side**. **Save picture (PNG)** saves what you see. The bodies are look-alikes of each package family for fit and clearance, not models of a maker's part. Copper is drawn 35 micrometers thick; solder mask openings and reference text are not drawn. Board to enclosure still hands the board to PartCraft as bodies.

## A netlist as text

One line for each part and each net. A line that starts with `#` is a comment.

    part R1 R0805 10k
    part U1 SOIC-8 timer
    net GND U1:1 R1:2

Footprints in the example library: R0402, R0603, R0805, R1206, C0603, C0805, SOIC-8, SOIC-14, DIP-8, DIP-14, HDR-1x2, HDR-1x4, HDR-1x6, HDR-2x5, SOT-23, SOT-23-5, QFP-32, AXIAL-7.62. They are simple example land patterns, not from a standard.

## Find a part or a net: the browser

Open **Browser** under the panel. It lists the circuit sheets (when the board was built from a circuit), the parts, the nets, the net groups from length matching, the layers and the problems found by the last rule check, each with a count. Type in the search box to keep only the lines that match a reference, a value, a package or a net name; clear it and everything returns.

- **Click a line** to select what it stands for in the drawing and zoom to it. A net selects all its pads and traces. Hold **Ctrl** to add or remove lines, **Shift** to take a range.
- **Pick in the drawing** and the line for that trace, pad or part is marked in the list and scrolled into view.
- The tick beside a layer shows or hides that layer in the drawing.
- A line under **Problems** zooms to the place of the finding. Run the rule check first.
- **Right-click** a line: Zoom to, Copy name, and for a net **Show only this net**. That colors every other drawn object gray in the drawing (one undo step, and the page says so); **Clear** puts the colors back.
- With the keyboard: the arrow keys walk the list, Right and Left open and close a group, Enter selects and zooms, Space adds a line to the selection, Esc clears "only this net".

The list is matched to the drawing by the order the board was drawn in, so it keeps working after you save and reopen. If you add or remove objects on the board layers, or draw another board, the page says to draw the board again. Selecting a part on the circuit sheet from here is not built: the list names the sheet, and a click selects on the board only. You cannot rename nets or change values from the list.

## Good to know

- The stackup and the fabrication limits start as round example numbers. They are marked as examples until you type your own.
- The impedance is a quasi-static figure: no loss and no change with frequency, and the copper layers beside the trace are taken as unbroken planes.
- The files are read back by our own reader. That shows the files say what the board says; it is not a board house's acceptance.
- Lifecycle states are yours to type. Nothing is looked up.
- The rule check, the router and ODB++ follow a curved board edge as short straight pieces. Tracks drawn by hand do not push other copper aside, are not drawn as a pair and are not tuned for length as you draw.

## Curved edges and reference text in the Gerber files

Draw the board, erase the outline and draw a **circle**, or a closed polyline with arc segments, on the layer **PCB-OUTLINE**, then choose **Read the drawing back**. The Gerber outline (and the clearance round it in copper pours) is written with arcs. The parts stay where they are, so move any that fall outside first and route again.

Each part's reference is drawn on the legend layer of its side, 1 mm high, above the part, or below or beside it when that place would cross a pad or leave the board. Where no place is free it goes above and can cross a pad: look at the picture under **Gerber and drill files**, which draws the outline and legend from the files as read back. The ODB++ job does not carry the reference text.

## Test access, lengths and a shared parts library

- **Gerber and drill files** also has **Make the ODB++ job and check it**: the board as an ODB++ job read back with a separate reader, saved as an archive. It was written from the public format description and has not been opened by another program; check it in your board house's viewer.
- **Test access**: type your tester's limits (the ones shown are examples), then **Check test access**. A net with two reachable points can be tested for opens; with one, for shorts only. **Save the test points as CSV** gives the list.
- **Length matching**: add a group of nets with a tolerance, or start from **Groups for fast memory** or **Groups for serial links**. The templates only name the groups: set the tolerances from your part's data sheet or layout guide. A net that is too short gets an **Add … mm** button that lengthens it with a serpentine; run the rule check afterwards.
- **Shared parts library**: **Put this board's parts in the library**, **Save the library file** into a folder your team shares, and **Open a library file and merge** to take a teammate's. The newer entry wins; two edits at the same moment are shown as conflicts and yours stays.
