---
title: Harness and cabinet wiring: a full-size formboard
summary: Turn a harness drawing into a nail board at full size, with a peg for every support, fork and end, a holder and pin-out table for every connector, and a drilling list.
section: tasks
order: 12
keywords: formboard, nail board, nailboard, pegs, fixtures, pin-out, connector face, bundle diameter, drilling list, HFORM, HFB
---

## What it makes

A harness drawing is a plan: its segments may be drawn shorter or longer than the length you typed. A formboard is the board the harness is built on, at 1:1. {{cmd:HFORM}} (`HFB`) lays every segment out again at its true length, keeping the direction you drew it in, and adds what a board is built with.

## Steps

1. Draw the harness (HHARN), tie devices to its nodes (HEND) and run HROUTE, so that the segments have wires and the bundles have a diameter.
2. Type {{cmd:HFORM}}, or pick **Formboard** in the {{ui:Wiring}} section. If the drawing has more than one harness, click the one you want.
3. Press Enter to put the board beside the harness drawing, or click its lower left corner.

The board is drawn on the layers HN-FORMBOARD and HN-FIXTURE, in one undo step.

## What is on the board

- **Supports**: a pair of pegs across the bundle every so many millimeters along a segment. The spacing is {{ui:Settings}} › {{ui:Harness and cabinet wiring}} › **Formboard: a support every (mm)**.
- **Forks**: a pair of pegs on every segment that leaves a branch point and each side of a bend, at **Formboard: fork pegs from a branch (mm)**.
- **Ends and holders**: a peg pair at a loose end, and a plate at every node where a device is tied. Each plate shows the connector's face, a grid of numbered cavities seen from the wire side, and its pin-out table.
- The gap of a peg pair is the bundle's diameter at that place plus a small clearance each side.

The pitch, offsets and clearances are plain rules of ours, settings you can change. They are not from a standard. The connector face is a numbered grid, not a maker's drawing: there is no connector library yet.

## Warnings

- A segment that closes a loop cannot be laid out by distance alone. It is drawn between its two ends and reported with both lengths. Check it by hand.
- Segments that cross on the board are reported. Draw the harness with other directions and run {{cmd:HFORM}} again.
- With no device tied to a node, or no wire routed, the board has no connector faces or no bundle sizes, and says so.

## Lists for the shop

In the Export dialog, **Formboard fixtures and pin-outs (CSV)** gives every peg's centre measured from the board's lower left corner (the drilling list) and the pin-out of each connector.

The board is a drawing aid. Check it against the real harness before you cut wire.
