---
title: Fluid power example: a pneumatic 5/2 valve and cylinder with flow controls
summary: Compressed air at 6 bar, a 5/2 valve with two exhaust ports, a double-acting cylinder and two one-way flow controls set to meter out. Press Run to see the stroke times and the pressures in the two chambers.
section: tasks
order: 9
keywords: example, pneumatic, air, 5/2 valve, exhaust, cylinder, flow control, ISO 6358, sonic conductance
---

## The circuit

Place it with **Example circuits**: **Pneumatic 5/2 valve and cylinder with flow controls**. An air supply at 6 bar (gauge) feeds the pressure port of a 5/2 valve. Its work ports A and B go through two one-way flow controls to the cylinder (32 mm bore, 12 mm rod, 150 mm stroke), and its exhaust ports EA and EB are open to atmosphere. Each flow control throttles the air leaving the cylinder (meter-out) and lets the supply air in freely.

Flow through the valves and throttles follows the ISO 6358 curve with a sonic conductance C and a critical pressure ratio b, set per part in Properties (**not checked against the standard**: we have not read it in the original). Air is an ideal gas at 20 C; choose isothermal or polytropic behavior under **Run settings**.

## What happens

At 0.3 s the valve is actuated: the cap side fills and the rod side exhausts through its throttle, so the stroke time is set by that throttle. At 2 s the valve returns and the cylinder retracts, exhausting through the other throttle. Look at the two chamber pressures: the meter-out throttle holds the exhausting chamber above atmosphere while the piston moves.

## Try

Change the **Sonic conductance C** of one flow control and see how the stroke time follows it; compare **Isothermal** with **Polytropic**.
