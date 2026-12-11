---
title: Circuit Simulator: getting started
summary: Draw a circuit as a schematic in CadCraft and simulate it with the Circuit Simulator add-on: an operating point, a transient and an AC sweep, read on a meter, a scope and a plotter.
section: start
order: 1
keywords: circuit, schematic, simulation, spice, resistor, capacitor, op-amp, transistor, scope, add-on, wire, route, autoroute
---

## What it is

Circuit Simulator is an add-on for CadCraft. It is free and off until you switch it on in Settings, in the add-ons list. Your circuit is drawn on the main drawing, as ordinary blocks and wires on the layers CR-PART, CR-WIRE and CR-NET, so you move, turn, copy, erase and undo it with CadCraft's own commands. A solver of our own works out the voltages and currents of what is drawn.

The panels are palettes: **Parts**, **Pick**, **Simulate**, **Results**, **Checks**, **Learn**, **Tools** and **Parts list**. In a layout with palettes (such as PRO-cad1) they dock like the app's own palettes, and the Add-ons menu lists each one so you can show it again. Learn, Tools and Parts list start closed. In the classic layout each palette is a section of the side panel. The older, separate editor window is still there: type {{cmd:CIRCUITWINDOW}}. It has one line telling you that the circuit is now drawn on the drawing, and a button, **Put this circuit on the drawing**, for a circuit you made in it.

## Your first circuit

1. In **Parts**, press **Example**. It draws a pulse source, a 1 kΩ resistor and a 1 µF capacitor, with a scope and a plotter on the output net.
2. In **Simulate**, press **Operating point**. **Results** shows the voltage of every net and the current in every part. Press **Transient** to see the capacitor charge on the scope, **AC sweep** for the low-pass response on the plotter: the level falls 3 dB at 159 Hz.
3. Click a part on the drawing. **Properties** shows its name and its values with their units. Change one there (one undo step) and run again. Results says when the drawing has changed since the run.

## Drawing your own

- **Place a part.** Click a part in **Parts**, then click the drawing: one part is placed and the tool goes back to select. Double-click the part button to keep placing; Esc stops. Parts snap to the grid.
- **Wire.** Press **Wire** (or type {{cmd:CRWIRE}}), click the points, and end on a pin or on another wire.
- **Move, turn, delete.** Select and use CadCraft's own Move, Rotate and Erase. Undo is CadCraft's Undo.
- **Name a net.** Press **Net name**, click a wire or a pin, and type the name. Two pins with the same name are on one net. A net named 0 or gnd is ground.
- **Ground.** Every circuit needs one. Place a Ground part on the net that is your zero volts.
- **Switch.** Tick Closed in Properties, or press it in Live.
- **Values from a maker's data sheet.** Select a part and use **Pick**.

## Let the add-on draw the wires

- **Route.** Press **Route** (or type {{cmd:CRROUTE}}), click two or more pins or wires, and press Enter. Square-cornered wires join them: round the parts, never along a wire of another net, crossing one only at a right angle. Three or more are joined into one net, with a junction dot where that is shorter. One Undo takes the whole run back.
- **Route again.** Move a part and its wires stay behind. Select the part and press **Route again** (or type {{cmd:CRREROUTE}}): all the wires on that part's nets are taken away and drawn afresh to its pins. Select wires instead to have only those drawn again. This replaces the way you had laid those wires out. A net name that sat on a replaced wire moves to the new one. A pin that the move itself put on another wire is taken off it and joined to what it had before.
- **When there is no way.** The command line names the pins, for example "R1.b to C1.a". The rest is drawn and that connection is left as it was; with Route again, the whole net it belongs to keeps its old wires. Before anything is written, the add-on checks that no net would gain or lose a pin it should not; if one would, nothing is changed.

Route again knows where a moved part was joined only for moves made while the add-on was running. After you reopen a drawing, click the pins with Route.

Route and Route again change no setting. They only add, replace and remove wires, and move a net name that sat on a replaced wire.

### Try it

1. Place a resistor, an op-amp and a capacitor in a row from left to right, with a gap of a few grid squares between them.
2. Press **Route**. Click the right-hand pin of the resistor, then the left-hand pin of the capacitor, and press Enter. The command line says "1 connection routed." and the wire goes round the op-amp.
3. Move the resistor on its own with CadCraft's Move. The wire stays where it was.
4. Select the resistor and press **Route again**. The wire is drawn afresh to the resistor's new place.
5. Undo once to take the new wire back; the resistor stays where you moved it.

Files: **New circuit** takes the circuit off the drawing (one undo step; it asks first). **Open** and **Save** (CROPEN, CRSAVE) carry the circuit to and from a .circuit.json, .asc or .kicad_sch file, and **Export netlist** writes a SPICE deck. A drawing that already holds a circuit takes a second one only where you point, clear of the first. **Checks** lists what is wrong with the circuit on the drawing; click a row to select the part, and Problems lists the same rows.

What is not done: meter readings are listed in Results, not drawn on the drawing; the palettes read the current space of the current drawing only; a part moved alone does not take its wires with it (use **Route again**, above).
