---
title: Electrical symbols
summary: The symbols Electrical draws in the IEC 60617 set and the ANSI / NFPA 79 set, what each connection is called, and how to switch sets.
section: reference
order: 60
keywords: electrical, symbols, iec 60617, ansi, jic, nfpa 79, elstandard, contact, coil, fuse, breaker, rcd, rcbo, residual current, motor, lamp, terminal, plc, earth, transformer, block, attributes
---

## Two sets

New symbols use the set chosen in {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Electrical}} › {{ui:Symbols}}, or with {{cmd:ELSTANDARD}}: **IEC 60617** (the default) or **ANSI / NFPA 79** (the "JIC" style). {{cmd:ELSTANDARD}} `C` redraws every symbol already in the drawing in the chosen set; tags, connections and values stay.

## The symbols

| Group | Symbols (default connection names) |
|---|---|
| Contacts | make contact 13-14, break contact 21-22, changeover 11-12-14, delayed make contact 67-68, three-pole main contact 1-2, 3-4, 5-6 |
| Switches and buttons | pushbutton make 13-14, pushbutton break 11-12, selector switch, manual switch, limit switch |
| Coils | relay or contactor coil A1-A2, timer coil on delay, timer coil off delay |
| Protection and switching | fuse, circuit breaker, three-pole breaker, motor protection breaker, thermal overload relay, disconnector, residual-current device (two or four poles), RCBO (residual current with overcurrent protection) |
| Motors, lamps and loads | three-phase motor U V W, DC motor, signal lamp X1-X2, horn, transformer |
| Terminals and earth | terminal (its number), protective earth |
| PLC | input and output points (with an address) |

## Three fields on a symbol

Select a symbol and {{ui:Properties}} has these (an old drawing gets them the first time one is used; nothing changes until then):

- {{ui:External}} (coils and contacts): the counterpart is outside this drawing; the checks accept it and its cross-reference reads External.
- {{ui:Second drawing}}: this repeats a device drawn in full elsewhere; it is counted once (see "Check a schematic").
- {{ui:Poles}} (1 to 9): shown above the tag as short slanted strokes (up to three) and the number. Empty shows nothing. A symbol that already draws several poles ignores it. The pole count is not read from the full drawing.

## Function text and bridges

A device's function text can have up to four lines: {{ui:Properties}} has {{ui:Function text}} and lines 2 to 4, shown one under the other beside the symbol (an attribute holds one line, so the lines are `DESC`, `DESC2`, `DESC3` and `DESC4`). Lists join them with " / ". An old block gets the extra lines the first time one is typed; nothing changes before.

To say what a whole group of current paths is for, type {{cmd:ELFUNCTEXT}} (`ELF`), the text (up to four lines, separated with `|`), then its left and right ends. A line is drawn between the ends and the text hangs under it. Every device and terminal that has no text of its own and stands in the paths under the line shows this text in the lists (the narrowest text over a path wins).

On a terminal, tick {{ui:Bridged to the next terminal of the strip}} when a bridge joins it to the next terminal in the terminal plan's order (strip, then number). The terminal shows a small `]` mark, the two terminals are one potential for wire numbers and checks, and the terminal plan draws the bridge. Bridges between two strips and bridges found from wires drawn between terminals are not made.

## What a symbol is in the file

Each symbol is a block named `EL_IEC_…` or `EL_ANSI_…` with attributes: `TAG`, `FUNC` (plant), `LOC` (location), `DESC` (function text), `MFR`, `PART`, `ORDER`, one per connection (`P1`, `P2` …, its name), `XREF` on contacts and `XREF1`…`XREF8` on coils, `ADDR` on PLC points, `DESC2`…`DESC4` (more lines of function text), `BRIDGE` and `BMARK` on terminals, `EXT`, `REP`, `POLES` and `PMARK` (the fields above), and one invisible constant attribute `EL` that says what the block is and where its connections are. Other programs see blocks with attributes; CadCraft without the add-on shows and saves them unchanged.
