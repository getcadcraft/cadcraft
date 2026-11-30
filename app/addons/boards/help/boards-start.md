---
title: Board design: getting started
summary: Make a circuit board from a netlist, draw it, work out trace impedance on your stackup, run the rule check and manufacturing checks, write and check the Gerber and drill files, make a panel and keep a parts list. A design aid, not an approval.
section: start
order: 1
keywords: 3D, 3D view, build the board, from a circuit, unrouted, board, circuit board, PCB, netlist, footprint, placement, routing, stackup, impedance, microstrip, stripline, differential pair, field solver, rule check, DRC, manufacturing checks, DFM, Gerber, drill, panel, tabs, score lines, parts list, BOM, lifecycle, obsolete, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Board design** tab.
2. Under **Board**, choose **Build the board** to turn the circuit open in Circuit Simulator into a board in one step (see below), or choose **Example board**, or **Open a netlist or a board**, or **Open a netlist or a board**. A netlist names the parts with their footprints and the nets that join their pads. The parts are placed and the nets routed.
3. Choose **Draw the board**. The board is drawn on PCB layers. Each part has one reference text at its origin.
4. To move a part, move its shapes together with its reference text, then choose **Read the drawing back**. You can also type a position in the parts table. Tracks that no longer fit are taken off: choose **Route again**.
5. Under **Stackup and trace impedance**, type your board house's layer thicknesses and material figures, a trace width and, for a pair, the gap. Choose **Work out the impedance**. The solver's figure is shown with a closed form beside it where one fits.
6. Run the **Rule check**, then the **Manufacturing checks** with your board house's limits typed in.
7. Under **Gerber and drill files**, choose **Make the files and check them**, then **Save the files (zip)**.
8. Under **Panel of boards**, set how many across and up, the rails and how the boards come apart, then **Make the panel**.
9. Under **Parts list**, type each maker's part number, its lifecycle state and the date you looked it up.

## Build the board from your circuit

With Circuit Simulator added and a circuit drawn, choose **Build the board**. One click gives each part a footprint by its kind (a resistor is a chip 0805 as a start, a transistor is a SOT-23, an op-amp a SOT-23-5, a source a two-pin header), sizes the outline round the parts, places them, routes the nets, runs the rule check and draws the board in your drawing. Ground symbols and junction dots become nets; meters, scopes and plots stay on the sheet.

The statement under the board says how many nets were routed and, when some were not, how many were left and **their names**. The router tries each net in turn and does not always finish: make the board larger, use more copper layers, move parts, choose **Route again**, or connect those nets by hand. A part kind with no entry in the footprint table still lands on the board as a pin header with a grey box for a body, and is listed so that you pick its real footprint. Pad order on transistors and op-amps follows the order commonly drawn for small packages; it varies by maker, so check it against your part. The op-amp's two supply pads are on no net, because the symbol has no supply pins.

### Supply pads, picked packages, and the parts list

The symbols of op-amps and gates have no supply pins, so Build the board follows one stated rule. When the sheet has exactly one net named for a positive supply (VCC, VDD, V+ or like +5V and +3V3), each chip's positive supply pad goes on it; each chip's ground pad goes to GND; an op-amp's negative pad goes to the one net named VEE, V- or like -12V, else to GND. With no such net a supply pad stays on no net, and the statement lists it by designator and pad. Two positive names are reported and none is chosen. The supply pads of a flip-flop, counter or display, or of an op-amp in a picked package, are not known, so they are listed too. Nothing is invented. When a component was picked in Circuit Simulator, its package sets the footprint (a quad-gate chip in a 14 pin package puts its first gate on pins 1, 2 and 3 and the supply on 14 and 7; the timer keeps the usual eight-pin order); a package with no footprint here is named in the statement and the part keeps its own footprint; where the pad order is only a guess, the statement says so. Footprints and pad orders are examples: check them against the data sheet.

Under the board, **Send the parts list to TakeoffCraft** (with **Boards to build**) sends identical parts as one line with their designators times the number of boards, as count items with no prices (the count comes from the file, no marks needed). **Save the parts list as a file** does the same into a file to open in TakeoffCraft. It uses the list engine of Circuit Simulator, so that add-on has to be there.

## The 3D view

Open **3D view** to see the finished board: the board, copper, silk-screen outlines, drilled holes and a simple body on every part. Drag to turn it, scroll or press plus and minus to zoom, use the arrow keys, or choose **Angle**, **Top**, **Bottom** or **Side**. **Save picture (PNG)** saves what you see. The bodies are look-alikes of each package family for fit and clearance, not models of a maker's part. Copper is drawn 35 micrometers thick; solder mask openings and reference text are not drawn. Board to enclosure still hands the board to PartCraft as bodies.

## A netlist as text

One line for each part and each net. A line that starts with `#` is a comment.

    part R1 R0805 10k
    part U1 SOIC-8 timer
    net GND U1:1 R1:2

Footprints in the example library: R0402, R0603, R0805, R1206, C0603, C0805, SOIC-8, SOIC-14, DIP-8, DIP-14, HDR-1x2, HDR-1x4, HDR-1x6, HDR-2x5, SOT-23, SOT-23-5, QFP-32, AXIAL-7.62. They are simple example land patterns, not from a standard.

## Good to know

- The stackup and the fabrication limits start as round example numbers. They are marked as examples until you type your own.
- The impedance is a quasi-static figure: no loss and no change with frequency, and the copper layers beside the trace are taken as unbroken planes.
- The files are read back by our own reader. That shows the files say what the board says; it is not a board house's acceptance.
- Lifecycle states are yours to type. Nothing is looked up.
- Tracks cannot be drawn by hand yet, and curved board edges are not written.

## Test access, lengths and a shared parts library

- **Gerber and drill files** also has **Make the ODB++ job and check it**: the board as an ODB++ job read back with a separate reader, saved as an archive. It was written from the public format description and has not been opened by another program; check it in your board house's viewer.
- **Test access**: type your tester's limits (the ones shown are examples), then **Check test access**. A net with two reachable points can be tested for opens; with one, for shorts only. **Save the test points as CSV** gives the list.
- **Length matching**: add a group of nets with a tolerance, or start from **Groups for fast memory** or **Groups for serial links**. The templates only name the groups: set the tolerances from your part's data sheet or layout guide. A net that is too short gets an **Add … mm** button that lengthens it with a serpentine; run the rule check afterwards.
- **Shared parts library**: **Put this board's parts in the library**, **Save the library file** into a folder your team shares, and **Open a library file and merge** to take a teammate's. The newer entry wins; two edits at the same moment are shown as conflicts and yours stays.
