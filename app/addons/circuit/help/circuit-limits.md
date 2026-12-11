---
title: Circuit Simulator: what it does not do
summary: What the Circuit Simulator add-on does not do and how far to trust it, including that Multisim files and part models are not read.
section: trouble
order: 90
keywords: limits, not built, multisim, spice, models, accuracy
---

## What is not there

- **Other programs' files.** Multisim files are not read, and nothing here is promised about them. The add-on has its own file (Save and Open). SPICE netlists are read and written as text, as a subset (coupled inductors are read from K cards): current-controlled sources, transmission lines, behavioral sources, `.include`, `.lib` and expressions are named and left out. A netlist is run as text; it is not turned into a drawn schematic.
- **Power converters.** Five ready-made circuits. Your own switching circuit, control loops, thyristors, three-phase bridges and transformers are not in the panel. Losses come from the tables you type and do not change the waveforms.
- **IBIS.** A first check of one driver on one line without loss. Voltage-time tables, package models, crosstalk, eye diagrams and algorithmic models are not used. The reader was not tried with a maker's file.
- **Real part models.** There is no library of real transistors, op-amps or diodes. You type the figures of the part you mean. The op-amp has no supply rails, so it never saturates, and no bandwidth limit.
- **More analyses.** No noise, temperature sweep, Monte Carlo, Fourier or DC sweep in the panel yet.
- **Other instruments.** The meter reads DC voltage; there is no wattmeter, signal generator window or logic analyzer.
- **Boards.** Printed circuit boards are not part of this add-on.
- **Automatic wires.** Route joins what you click. It does not route every unwired net of a net list in one go, does not draw buses, does not reroute while a part is dragged, and is not in the other schematic add-ons. It has not been tried on drawings above 500 parts.

## How far to trust it

The solver is our own, written from the published method (modified nodal analysis with Newton iteration). It has been checked against closed forms: a divider, an RC step, a series RLC resonance, a half-wave rectifier, an op-amp gain stage, a MOSFET, a transistor bias and an LED. Each is a small case. A circuit with sharp switching or a very wide range of time constants may fail to converge; then it says so and does not give a guess.

It is for learning, checking an idea and designing small circuits. It is not a sign-off tool, and the answers are only as good as the values you typed.
