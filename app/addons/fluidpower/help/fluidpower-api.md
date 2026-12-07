---
title: Fluid power: the module for other add-ons
summary: How another add-on reads the circuit from the drawing, runs it elsewhere and shows a result in the Results palette next to ours.
section: reference
order: 10
keywords: API, module, add-on, read circuit, showResult, overlay, OpenModelica, neutral circuit description, globalThis
---

## Reaching it

While the Fluid power add-on is on, the page has **globalThis.ccFluidPower**. An add-on that needs it lists `fluidpower` under `needs` in its catalog row and looks the object up when it runs; when it is missing the add-on says so plainly.

## What it offers

- **readCircuitFromDrawing(api)** returns `{ circuit, problems, notes, info }`: the neutral circuit description of the open drawing (`format: cadcraft-fluidpower`, version 1, as `lib/fluidpower/README.md` defines it, everything in SI), the reader's problems, notes (a shaft coupling it made, a tag it gave) and `info` with the maps from part ids and nets to drawing objects. The drawing is not changed.
- **showResult(api, result, { source, label, id })** puts a result in the Results palette. `result` has the shape the engine returns (`{ ok, t[], series: { "C1.x": [...] }, units, events, problems }`). It is labeled with `source` and drawn dashed over ours; the same series key on both is one pair of lines. Returns the id; **removeResult(id)** takes it out.
- **results()** returns every result in the palette, ours (the last run on this drawing) first, each with its data as plain arrays: `{ id, label, source, ok, stale, ms, t, series, units, events, problems, stats }`. Before a run, and after another drawing is opened, it returns an empty array. **result(id)** returns one of them (`'ours'` by default) or `null`. A run's data stays until the next run replaces it, so a script can read it later without running again. The arrays are copies.
- **cursor.get() / cursor.set(t)** and **onResults(fn)** read the palette's state.
- **units** holds the conversions the panels use (`toDisplay`, `toSI`, `unitOf`, `fmt`, `parseNumber`).
- **run(circuit, options)** runs the engine in the background and returns `{ ok, result, ms }`. **validate(circuit)** is the engine's check. **PARTS** is the engine's part catalog.

The drawing's blocks and attributes are described in the header of `core/blocks.js` of the add-on; a circuit kept as a DXF file is readable by anything that reads blocks and attributes.
