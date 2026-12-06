---
title: Fluid power: what the models leave out
summary: The limits of the engine and of the drawing: no wave propagation, no temperature, no cavitation, no spool dynamics; what is checked and what is not; an aid, not an approval.
section: reference
order: 6
keywords: limits, assumptions, model, lumped, cavitation, temperature, spool, ISO 6358, ISO 1219, standard, approval
---

## An aid, not an approval

Results are for study and for screening a design. They are not an approval, a certificate or a safety case. Have a licensed engineer review the circuit and the results before anything is built from them.

## Not checked against a standard

The symbols follow the usual ISO 1219-1 conventions and the pneumatic flow follows the usual ISO 6358 conventions (sonic conductance C and critical pressure ratio b). **We have not read either standard in the original, so neither is checked against the standard.** The port names of the 5/2 valve are also not checked against ISO 5599.

## What the engine leaves out

- No temperature: oil viscosity and air temperature are constants. No heat transfer.
- No cavitation or air release. A net that falls below the oil's vapor pressure is reported and the run after that point is not reliable.
- No wave propagation in lines: a line has resistance, oil compliance and inertance, lumped.
- No spool dynamics or flow forces: a spool follows its command table exactly. No leakage of closed valves.
- Cylinders: Coulomb friction with breakaway, viscous friction, leakage across the piston, inelastic end stops. No seal friction that depends on pressure, no cushioning, no rod buckling, no compliance in the load.
- No electrical or controller side: valves move only by their command tables.
- Each part's own limits are shown in Properties and in the Parts palette.

## Speed

The engine is dense: the cost of a step grows with the square of the number of states. About 30 parts take roughly 15 s for 5 s of simulated time at a 1 ms step; 100 states take over a minute. The run is in the background and can be stopped; use **Quick** accuracy and a larger step to screen a large circuit.

## The drawing

Only the current space of the open drawing is read. A mirrored part is read where its ports lie, but its text is mirrored; turn parts instead of mirroring them. A part moved on its own does not take its lines along. The picture of a valve that is open at rest or has a different 4/3 center follows the parameter; the other parameters change the simulation only.
