---
title: Circuit Simulator: netlists, power converters and buffer files
summary: Run a SPICE netlist, work out a switching converter with its losses and junction temperature, and check a driver from an IBIS file on a line, in the Circuit Simulator add-on.
section: reference
order: 30
keywords: spice, netlist, subcircuit, model, buck, boost, rectifier, converter, switching loss, conduction loss, junction temperature, thermal, ibis, signal integrity, overshoot, termination
---

## Netlist (SPICE)

Under the schematic, open **Netlist (SPICE)**. Type a netlist, press **Open a netlist** for a file, or press **From the schematic** to write the circuit you drew as a netlist. A deck cannot carry everything a sheet does: logic parts are written only as fixed level sources and load resistors, a fuse at its cold resistance, a relay with its contact released and a timer circuit in its start state. The panel lists these parts beside the deck, and the deck carries the same list as comment lines, so a run of it is never mistaken for what the sheet does. **Run the netlist** runs the analyses it names; with none it works out the operating point. **Save the netlist** saves the text.

What is read: resistors, capacitors and inductors (R, C, L), voltage and current sources (V, I) with DC, AC, SIN, PULSE and PWL, controlled sources (E, G), diodes (D), bipolar transistors (Q), MOSFETs (M), switches (S), `.model`, `.param` with `{name}`, `.subckt` with X parts, and `.op`, `.dc`, `.ac`, `.tran`. Any other line is named with its line number and left out. A parameter must be a plain number: expressions are not worked out.

Device models: a diode has a saturation current and emission factor, and may have a series resistance (rs), a breakdown voltage (bv), a junction capacitance (cjo, vj, m) and a transit time (tt). A bipolar transistor may have an Early voltage (vaf), terminal resistances and junction capacitances. A MOSFET is the first-order model with fixed gate capacitances (cgs, cgd). The same extra values can be typed on a part in the schematic; left empty, the part behaves as before.

## Power converter

Open **Power converter**, pick the circuit (buck, boost, buck-boost, half-wave or bridge rectifier), type its values and press **Work out the converter**. You get the output voltage and ripple, the inductor current, whether the inductor current reaches zero, and one period of the waveforms in its steady state.

Switches and diodes change state at once. Between two switching instants the circuit is solved exactly, so the answer does not depend on a time step, and the instant a diode stops or starts conducting is found exactly.

**Losses and heating.** Type the tables from the data sheet of your parts: the on-state voltage against current, and the turn-on, turn-off and recovery energy against current, each at one or more temperatures. Type the thermal path from the junction to the ambient as a chain of stages. The add-on looks the losses up at every switching instant and finds the junction temperature at which the loss and the temperature agree. The figures filled in at the start are made up to show the format: they are not any real part.

## Buffer file check (IBIS)

Open **Buffer file check (IBIS)**, press **Open an IBIS file**, pick an output model, type the line impedance and delay, and press **Check the line**. You get the driver's resistance, the first step on the line, the overshoot and ringing at the receiver, when the receiver crosses its threshold, and the series resistor that would match the line.

It is a first check. The driver is its current-voltage tables blended over the ramp time; the line has no loss; the voltage-time tables, the package and neighboring lines are not used.

## How far to trust it

Each of these is an aid for checking an idea, not an approval. The netlist reader takes a subset of SPICE. The converter engine was checked against textbook formulas for the buck, boost and buck-boost converters and for rectifiers, not against a measured converter. The IBIS reader was written from the public format and has not been tried with a maker's file.
