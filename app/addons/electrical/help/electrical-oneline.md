---
title: Electrical: a single-line diagram from the schematic
summary: Draw each power device once and each run of parallel conductors as one line with its count, on a new sheet, and send boards, circuits, cables and loads to other add-ons as one exchange file.
section: tasks
order: 40
keywords: single-line, one-line, oneline, diagram, ELONELINE, ELOL, power devices, busbar, exchange, elecx, boards, circuits, export
---

## Make the diagram

1. Draw the schematic with the Electrical add-on and give the devices their tags ({{cmd:ELTAG}}).
2. Type {{cmd:ELONELINE}} (`ELOL`), or pick **Single-line diagram** from the Electrical menu.

A new sheet gets one box for each power device: breakers, fuses, disconnectors, main contacts, motors and transformers. Devices that carry the same tag count once, so a contactor's main contact is the contactor. Coils, auxiliary contacts, lamps, buttons and PLC points are control and are left out.

## How lines are drawn

- A net that touches exactly two power devices is a conductor between them. Nets between the same two devices become one line with the number of conductors beside it: three for a three-phase run.
- A net that touches three or more devices is drawn as a busbar.
- A net that touches one power device and nothing above it is an incoming supply.
- A net that also reaches control devices is a short stub to the control circuit.
- Which end is up comes from the symbol's pins: the pin above the insertion point is the line side. Where the pins do not say, the device higher on the sheet is upstream.

The glyphs are lines, circles and text on the layer EL-ONELINE. They are not Electrical symbols, so the devices are not counted twice in the lists and checks. The diagram does not follow later changes: run {{cmd:ELONELINE}} again.

## Exchange file

In the Export dialog, **Boards, circuits, cables and loads (electrical exchange, JSON)** writes one file (`.elecx.json`) with the boards and circuits of the drawing and their stable ids. Other add-ons read it: the Low-voltage calculation add-on takes it directly from the open drawing and can send sizes back. The file format is the same one BimCraft's circuits use, so nothing is doubled.

A drawing aid, not an approval: the engineer of record checks it.
