---
title: Fluid power: parameters, units and tables
summary: Select a part to edit its parameters in Properties, in bar, L/min, mm and kg or the US units, with each range and meaning; valve command tables and loads in the Run palette.
section: tasks
order: 4
keywords: parameters, properties, units, bar, psi, L/min, gpm, range, command table, schedule, load, mass, force, medium, oil, air, viscosity
---

## Properties

Select one part, by clicking on its lines or anywhere inside its symbol, and the Properties panel shows a **Fluid power** section at the top. Each field has the parameter's name and its unit, and a tooltip with its one-line meaning and its range. A value outside the range is kept as you typed it, and **Check** names the part and the value, so a typed value is never changed behind your back. **What the model leaves out** shows the part's limits.

The drawing keeps every number in SI (pascals gauge, m3/s, m3 per radian) as attribute text; the panels convert. Choose SI or US units under **Run settings**, **Units**: SI shows bar, L/min, cm3 per revolution, mm, kg and rev/min; US shows psi, gpm, in3 per revolution, in, lb and rev/min. The conversions are exact (1 in is 25.4 mm, 1 lb is 0.45359237 kg, 1 bar is 100 000 Pa).

Pressures are gauge pressures: above atmospheric. Oil flows are volume flows; air flows are mass flows (g/s in the plots).

## The medium

Under **Run settings** pick **Oil** or **Air**. Oil: density, kinematic viscosity, bulk modulus and the free air share. Air: temperature, isothermal or polytropic behavior and the index. A field you leave empty uses the engine's default, shown in the box. Parts that work in one medium only are refused in the other.

## Valve commands and loads

In the Run palette, **Valve commands** has a small table for each valve and throttle: time and position. Position 0 is the rest position and 1 the actuated one; a 4/3 valve goes from -1 to 1 (its center is 0). A table is flat before its first row and after its last and straight between rows. **Loads** has the mass or inertia each actuator moves and a table of force (cylinder) or torque (motor) over time. **A positive force pulls the cylinder toward retracting.**

These tables are written to the part's attributes on the drawing, in one undo step each.
