---
title: Circuit Simulator: parts libraries, loss maps, converters, loop gain and spread
summary: Read your own SPICE model libraries, map inverter losses from data-sheet tables, work out a traction inverter and an on-board charger, check a converter's loop, and run Monte Carlo or worst-case spreads, in the Circuit Simulator add-on.
section: reference
order: 40
keywords: model library, lib, mod, subcircuit, wide bandgap, silicon carbide, gallium nitride, loss map, traction inverter, charger, dual active bridge, averaged model, loop gain, phase margin, monte carlo, worst case, tolerance, spread
---

## Parts library files

Open **Parts library files** and press **Open library files**. Pick the .lib, .mod, .sub or .cir files your parts maker gave you. The add-on lists the models and subcircuits in them, with the parameters it will use and the parameters it leaves out. Nothing is bundled and nothing is sent anywhere.

Write your netlist in the **Netlist (SPICE)** section, then press **Add the parts to the netlist**. The models and subcircuits the netlist refers to are found in the open libraries and added at the end of the netlist, together with any subcircuit they need. A name that no library holds is listed as not found. A file with sections (a corner or option block between `.lib name` and `.endl`) shows the section names; type one to use that section. A MOSFET model above level 1 is read as the simple level 1 model, and the page says so.

## Loss map of an inverter leg

Open **Loss map of an inverter leg**. Type the tables of your part (on-state voltage against current, turn-on and turn-off energy, the reverse path, at one or more temperatures), the thermal resistance, dead time and gate charge, and the operating point. You get the inverter's loss, efficiency and hottest junction temperature for every combination of the currents and switching frequencies you list. A "!" marks a junction above your limit. **Save as CSV** writes the grid.

The tables filled in at the start are invented to show the format. Energies are scaled to the DC voltage by the exponent you set; 1 is the usual rule of thumb.

## Traction inverter and on-board charger

**Traction inverter** works out a permanent-magnet machine at a torque and speed: the d and q currents, the voltage, field weakening when the voltage limit is reached, the inverter losses from the loss-map tables, the DC-link current and the capacitor's RMS current. **Point and efficiency map** repeats it over a grid. Iron loss and friction are not counted.

**On-board charger** covers a single-phase power-factor stage and a dual-active-bridge isolated stage: line current, inductor ripple, DC-link ripple, the phase shift for the power, soft switching and an efficiency estimate from the resistances you type.

## Averaged model and loop gain

Pick a buck, boost or buck-boost converter. You get the output voltage, the poles and zeros of the duty-to-output transfer function (a boost and a buck-boost have a right-half-plane zero), and the loop gain with a compensator: none, an automatic type II placed for a crossover you choose, or typed zeros and poles. The crossover frequency and the phase and gain margins are read from the plot. Continuous conduction only.

## Spread

Open **Spread: Monte Carlo and worst case** after writing a netlist. Type rules such as `R 5%`, `C 10% gauss` or `R2 1% group=x track=0.5`. Choose to measure a DC voltage, an AC gain at one frequency or a transient value at a node. **Monte Carlo** gives the mean, spread, percentiles, a histogram and the share inside limits you type; the same seed gives the same runs. **Worst case** runs every corner (up to 14 varying parts) and shows which parts matter most.

These are aids to checking an idea, not approvals.
