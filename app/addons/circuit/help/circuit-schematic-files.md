---
title: Circuit Simulator: opening and saving .asc and .kicad_sch files
summary: Open and save schematic files of two other kinds in the Circuit Simulator add-on, which symbols become which parts, what is kept as a note, and what has not been checked.
section: reference
order: 35
keywords: asc, kicad_sch, schematic file, import, export, interchange, open, save, spice, notes, symbols
---

## Open and save

Under the schematic, open **Open and save schematic files**. **Open an .asc file** and **Open a .kicad_sch file** read a schematic and draw it as a circuit of ours. **Save as .asc** and **Save as .kicad_sch** write the circuit you have drawn. The **Analysis to write into the file** list picks the card saved in the file (transient, AC sweep, operating point or none); the numbers come from the inputs above the results, and opening a file with such a card fills those inputs.

## What is read

Resistor, capacitor, inductor, diode, LED, NPN and PNP transistor, N and P MOSFET, voltage source (DC, AC, pulse, sine), current source, op-amp (ideal), ground, wires, net names, text and the analysis card. Wires join pins where they meet, as in the file. Pins, positions and turns are read; a part that is mirrored is drawn turned the nearest way.

The Zener diode is mapped in both kinds of file. In .kicad_sch files these are also mapped, by the names in the project's published symbol listing: battery with an internal resistance, potentiometer, transformer (one primary, one secondary), switch, push button, lamp, fuse and buzzer. Our own typed values go into a hidden field of the symbol; a file from another program gives only its value, and the rest are typed defaults, which the list below says. That listing gives no pin numbers, so the pin order of those symbols is what we believe, not checked in the other program. The potentiometer is read with pin 2 as the wiper, and says so; a transformer whose pins are not named AA, AB, SA and SB is kept as a note. In .asc files only the Zener is mapped, because it is the only new symbol whose pins were seen in example files. Logic gates, the relay, the timer, the seven-segment display and the motor are not mapped in either kind: they are listed, and left out of a saved file with a message.

Values are read the way SPICE reads them: in an .asc file `M` is milli and `MEG` is mega. In a .kicad_sch value field `M` is mega and `m` is milli. We write `Meg` and `m` so neither reader can take one for the other. `4k7` and `4R7` are read as 4.7k and 4.7.

Model cards (`.model`) for diodes, transistors and MOSFETs are applied to the parts that name them. Values we have no field for are listed.

## What is kept as a note

Anything we have no part for is listed under the buttons with its original text: other symbols, drawing lines, comments, cards such as `.lib` or `.param`, sub-sheets. When you save the same kind of file, these items are written back unchanged. They stay with the circuit in this browser and in our own `.circuit.json` file, so you can open a file here, save it as `.circuit.json`, open that later and save the `.asc` or `.kicad_sch` again with the same items. The wires that ended on a symbol we have no part for end open here. Saving as the other kind of file carries comments and cards and names what could not be written. Our file keeps the notes within limits (at most 2,000 items, 500 cards and 600,000 characters in all; a larger set is left out whole), and a file that has been altered by hand is read item by item, so a malformed item is dropped.

## What this does not do

The .asc reader was written from example files, not from a published specification, and does not cover every symbol: only the symbols seen in those files are mapped. The .kicad_sch reader is written from the project's published file description, which does not state the direction of the turn or the mirror rule; those were checked only against files we wrote ourselves. Neither kind of file has been opened in the other program yet, so we do not know that they open there. Supply pins of an op-amp, a model's own name, hierarchy and buses are not used.
