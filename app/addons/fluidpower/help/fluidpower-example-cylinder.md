---
title: Fluid power example: a cylinder with a 4/3 valve and a relief valve
summary: A fixed pump and its motor, a relief valve, a closed-center 4/3 valve and a double-acting cylinder with a load. Press Run to see it extend, hold and retract, and the relief valve open when the pump is dead-headed.
section: tasks
order: 7
keywords: example, cylinder, 4/3 valve, relief valve, closed centre, pump, load, extend, retract, closed center
---

## The circuit

Place it with **Example circuits** in the Parts palette: **Cylinder with a 4/3 valve and relief valve**. The pump (20 cm3 per revolution, driven at 1500 rev/min by the prime mover M) feeds a pressure line with a relief valve set at 120 bar and a pressure gauge. The 4/3 valve has a closed center. The cylinder has a 50 mm bore, a 28 mm rod and a 300 mm stroke, with 100 kg and 3 kN of load. These are round made-up numbers, not any maker's parts.

## What happens

The valve starts in its closed center, so the pump is dead-headed and the relief valve opens at once (the first event). At 0.3 s the valve is commanded to extend: the cylinder leaves its end stop and runs out at the pump flow divided by the piston area. At the end of the stroke the cylinder reaches the stop, pressure rises and the relief valve opens again. At 1.9 s the valve returns to the center, and at 2.3 s it is commanded the other way and the cylinder retracts against a load that now opposes the retraction.

The cylinder has friction and viscous damping, so the oil spring does not make the pressure overshoot at start-up. Look at the plots: position, the pressure at the pump, and the pressure at the two cylinder ports. Open **Valve commands** in the Run palette to change when the valve moves, and **Loads** to change the load.

## Try

- Change the relief valve's **Set pressure** in Properties to 60 bar and run again. The pressure stops there while the pump flow goes over the valve.
- Set the **Center position** of the valve to **Tandem**: the pump now unloads to the tank in the center and the relief valve stays shut.
