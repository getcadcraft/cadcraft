---
title: Draw a schematic
summary: Place symbols, draw wires between their connections, and let junctions, cross-references and tags follow as you work.
section: tasks
order: 10
keywords: protective, PE, PEN, earth, dash-dot, line type, elprotect, electrical, schematic, continuation arrow, ellink, continue on another sheet, symbol, elsymbol, els, elwire, elw, wire, junction, dot, contact, coil, connection, pin, rotate, terminal, elupdate, elcable, cable
---

## Sheets and paths

A schematic sheet ({{cmd:ELSHEET}}) is a layout with a frame. The numbers across the top and bottom are its **paths**: every symbol and wire is on a sheet and a path, written `2.5` for sheet 2, path 5. Tags, wire numbers and cross-references are made from them. The title block's {{ui:Plant}} (`=`) and {{ui:Location}} (`+`) apply to everything on the sheet.

## Place symbols

1. Type {{cmd:ELSYMBOL}} (`ELS`), or click a symbol in the right panel's {{ui:Electrical}} section.
2. Choose a group (contacts, switches, coils, protection, loads, terminals, PLC) and a symbol. You can also type a symbol's name at the first prompt, for example `coil` or `contact.no`.
3. Type `R` to turn it 90°, then click where it goes. On a sheet it lands on the 2.5 mm grid, so connections line up.

A contact asks for the tag of its coil. Coils, buttons, lamps, motors and protection devices get a tag at once (see [Wire numbers and tags](topic:electrical-numbers-tags)).

Placed on a wire, a symbol cuts the wire under itself, so it sits in the circuit instead of being shorted by it.

## Draw wires

1. Type {{cmd:ELWIRE}} (`ELW`) and click the first connection.
2. Click the next points. With {{ui:Wires go straight across and down}} on (the default) a corner is added for you.
3. The wire ends by itself when you click a connection or another wire; press {{key:Enter}} to end it anywhere else. `U` takes the last point back.

How wires connect:

- A wire ending on a connection, on another wire's end or on another wire's middle is connected. Where three or more meet, a junction dot appears.
- Two wires that only cross are **not** connected.
- A terminal joins its top and bottom.

Junction dots and cross-references update by themselves after every change, inside the same undo step. {{cmd:ELUPDATE}} does it on demand (for a drawing edited elsewhere, or with {{ui:Update cross-references as you draw}} switched off).

## Continue a potential on another sheet

A line such as L1 often runs along the top of one sheet and on along the top of the next. Give each end a continuation arrow with the same name, and it is one potential.

1. Draw the wire on each sheet to the edge.
2. Type {{cmd:ELLINK}} (`ELL`), click the wire end, and type the name (`L1`). The names already used are listed. The arrow points on, away from the wire.
3. Do the same at the other end, on the other sheet, with the same name.
4. {{cmd:ELUPDATE}} fills each arrow's second line with where the others are (`2.4`: sheet 2, path 4). A third arrow of that name on a third sheet lists the other two.

Arrows join when plant, location and name are the same, compared without regard to case (`L1` and `l1` are one). The plant and location are the sheet frame's, unless the arrow's own FUNC and LOC attributes are set; the same name under another plant is a different potential. An arrow on a wire end is not an open end. Wire numbers, the terminal plan, the cable list and {{cmd:ELCHECK}} read the joined potential as one. Wires are not joined by their number alone, and arrows do not reach into another drawing file.

## Protective conductors

Wires of a protective earth (PE) or PEN potential can be drawn dash-dot (PE) or dashed (PEN) without picking a line type for each piece, so a reader sees which conductor is protective. {{cmd:ELUPDATE}} does it.

A potential counts as PE when it touches an earth symbol, or a pin, terminal number, wire number or continuation arrow is named PE, or one of its wires lies on a wire layer with PE in its name (`EL-WIRE-PE`; `EL-WIRE-GNYE`, green-yellow, counts too). PEN works the same by the name PEN. Names are read as whole words without regard to case: `PE` and `PE1` count, `OPEN` and `SPEED` do not; `EL-WIRE-BU-1.5` is not PE.

- A new drawing (first {{cmd:ELSHEET}}) starts with this on. A drawing made before keeps its wires as they are until you switch it on: the Electrical panel shows one line with an {{ui:On}} button, or type {{cmd:ELPROTECT}} (`ELPE`) and choose {{ui:On}}. The same command sets the line type for PE and PEN (the drawing's standard types, such as DASHDOT, DASHED, CENTER) and switches off. The setting is kept with the drawing, on its first sheet frame (not the cover sheet), so a drawing needs a sheet first.
- Update changes every wire piece of the potential, across T junctions, and says how many it changed. A wire whose line type you set by hand is left alone and counted ("1 left as set by hand").
- A wire Update changed goes back to ByLayer when its potential is no longer PE or PEN, or when the setting is switched off. Undo of Update restores every line type.
- A potential named both PE and PEN is a warning in {{cmd:ELCHECK}}; its wires take the PEN line type.

Not built: a line type for the neutral, and setting the green-yellow color by itself. Line type scale on very small sheets is not checked.

## Function text

The function text of a device is on its symbol; {{cmd:ELFUNCTEXT}} puts one text over several paths. See "Electrical symbols" for both and for bridged terminals.

## Cross-references

Everything with one designation (`=A1+S1-K1`) is one device. The coil lists its contacts beneath itself (`NO 13-14 /2.5`: a make contact, connections 13-14, on sheet 2 path 5), and every contact says where its coil is (`/1.2`). Move a contact to another sheet and both change. A coil shows eight lines; more contacts end with "and n more", and {{cmd:ELCHECK}} says so.

## Cables

{{cmd:ELCABLE}} draws a cable mark across the wires it carries: click either side of the wires, then give the cable's tag (`-W1`) and type. The cable list shows a core for every wire the mark crosses.

The command also asks how the cores are named (the last choice is the default):

- **Number**: 1, 2, 3 in the order the mark crosses the wires.
- **Conductor**: L, N, PE for three cores; L1, L2, L3, PE for four; L1, L2, L3, N, PE for five.
- **Color**: the letter codes of the harmonized cable core colors (IEC 60757): BN brown, BK black, GY gray, BU blue, GNYE green-yellow. Three cores are BN, BU, GNYE; four BN, BK, GY, GNYE; five BN, BK, GY, BU, GNYE. The order is ours, to check against the cable maker's own table.
- **Own** names: the names start as numbers; type over them.
- **None**: an older mark: numbered by crossing, no marks.

The name of each core is drawn as a small text beside the slash where a wire crosses it. The marks are redrawn when wires are added or removed under the slash (and by {{cmd:ELUPDATE}}), and removed with the mark. Select the mark and open {{ui:Properties}} › Electrical to change the scheme, hide the marks, or type over the name and color of any core; the list and the marks follow. Two cores with the same name, or more wires than named cores, show in {{cmd:ELCHECK}}. A sixth wire under a five-core mark has no name until you type one. Changing the scheme names the cores again, so typed names are lost.
