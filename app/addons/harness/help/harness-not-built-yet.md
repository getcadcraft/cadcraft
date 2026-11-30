---
title: Harness and cabinet wiring: what it does not cover
summary: What the Harness and cabinet wiring add-on does not cover, so you know before you plan a job around it.
section: reference
order: 90
keywords: limits, nailboard, formboard, connector image, duct fill, connector library
---

## What it does not cover

- **A formboard with connector images.** {{cmd:HFORM}} makes the full-size board with pegs, connector faces and pin-outs, but a connector face is a numbered grid, not the maker's drawing, and loops and crossings are only reported.
- **A connector and terminal library.** Devices come from the schematic's symbols; the wire end is a choice from a short list (ferrule, ring, fork …), not a part number.
- **Duct fill.** The ducts are drawn and listed, but how full they are is not calculated.
- **Routing in 3D.** Lengths in the cabinet are the distance between centres along the duct grid, times a slack factor you set; wires are not laid out one by one.
- **Wires between two sheets of a cable.** A multi-core cable is listed as separate wires; cable markers from the Electrical add-on are not read.
