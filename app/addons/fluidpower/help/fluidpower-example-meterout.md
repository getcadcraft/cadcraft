---
title: Fluid power example: a meter-out speed control with a load
summary: A 4/2 valve, a one-way flow control on the rod side and a cylinder pulled by its load. The throttle holds the load back; the free-flow check lets the oil back in when the cylinder retracts.
section: tasks
order: 8
keywords: example, meter-out, flow control, throttle, check valve, overrunning load, speed control, 4/2 valve
---

## The circuit

Place it with **Example circuits**: **Meter-out speed control with a load**. A pump of 16 cm3 per revolution at 1500 rev/min, a relief valve at 80 bar, a 4/2 valve and a cylinder, as in the first example, but with a **one-way flow control valve** between the valve's port B and the cylinder's rod side. The flow control is drawn with its throttled side toward the cylinder: oil leaving the rod side on the way out has to pass the throttle (**meter-out**), and oil going in on the way back passes the free-flow check.

The load is a force of 2 kN that pulls the cylinder out (a negative force), with 200 kg to move. Without the throttle the cylinder would run away from the pump; with it the rod-side pressure rises and holds the load back, so the speed follows the throttle area instead of the load.

## What happens

At 0.3 s the valve is actuated, the load comes on and the cylinder extends at a speed set by the throttle. Most of the pump flow goes over the relief valve at the set pressure. At 3.2 s the valve returns, the check opens and the cylinder retracts.

## Try

Change the throttle's **Flow area** in Properties and run again: the extension time changes about in proportion. Make the load force smaller or zero and see how much the speed depends on it.
