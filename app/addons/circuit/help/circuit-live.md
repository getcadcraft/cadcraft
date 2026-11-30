---
title: Circuit Simulator: Live mode
summary: Run the circuit continuously, flip switches and turn values while it runs, and watch voltage as wire color and current as moving dots, with readings on hover.
section: tasks
order: 25
keywords: live, real time, switch, knob, slider, voltage color, current, hover, speed, pause, step, animation
---

## Turn it on

Press **Live** under the sheet. The circuit is solved from its operating point and then moves forward in small time steps, on the same transient solver as the Transient button, so a live run and a transient run with the same step give the same numbers. Press **Pause** to stop the clock, **Step** to move it one step, **Restart** to begin again from the operating point.

## What you see

- **Wire color is voltage.** Each wire takes the color of its net: cold for the low end of the scale, hot for the high end. The legend under the buttons gives the volts at each end. The scale only widens, in 1, 2, 5 steps, so a held circuit does not flicker.
- **Moving dots are current.** They travel the way the current flows. A wire that carries more current is thicker and its dots move faster; below a nanoampere there are no dots. The current in a wire is worked out from the currents of the parts at each pin, by Kirchhoff's current law over the wires of the net.
- **Hover** a part for the voltage at each pin, the voltage across it, the current through it and the power it takes or gives; hover a wire for its net and its current.
- **A rolling scope** appears under the controls for each scope on the sheet.

## Change things while it runs

- **Click a switch** on the sheet to flip it.
- **Drag a knob** under a part (right or up turns it up), or move its slider in the list, or type a value in the list. Resistors, capacitors, inductors, source levels, an AC source's amplitude and frequency, and the switch are controls today. A part that marks a value as live gets a control too.
- The change takes effect at the next step. Capacitor charges and inductor currents stay as they were. A change to a source or a switch is followed by one backward Euler step, which is how SPICE starts the history again at a jump.
- **Draw or delete** a wire or a part and the run starts again from the operating point, and says so. A value the solver cannot take in place (for example a series resistance in a device model) does the same.

## Speed

The slider says how much circuit time passes per second of your time, from a nanosecond to a thousand seconds. It starts near twice the time scale of the circuit. **Real time** sets one second per second. The time step is a fiftieth of the circuit's fastest time scale unless you type one. Each capacitor and inductor sets its own time scale from the resistance it actually works against (the resistance seen across its two terminals, with sources counted as shorts), so a high-value resistor elsewhere on the sheet, such as a logic input, does not shrink the step of a relay coil.

When the circuit cannot be solved as fast as the speed you chose, the clock slows down and the panel says so, with the speed it really reached. The step does not get larger and nothing is skipped to catch up, so the numbers are as accurate as at a slower speed.

## Lamps and displays that light

In Live, the parts that show something show it on the sheet. The logic lamp is lit while its input reads high. The lamp is lit by its power against its rated power (V squared over R, as the part is built), and turns red-orange past 1.2 times the rating. The LED is lit by the current into its anode against its **Rated current** (20 mA when the field is empty; the model gives the LED no brightness curve, the glow is a picture of that fraction). The seven-segment display lights the segments of the digit its four inputs hold (0 to 9; larger values are blank). The buzzer shows waves while the voltage across it is at least its turn-on voltage. The relay shows its coil filled and its contact on the normally open pin while it is pulled in. A fuse shows a cross once its I squared t has been reached. Hover a part for the same facts in words. The lamp has no filament warm-up, and none of this is a photometric figure.

## What it does not do

- Pause holds the clock; a value changed while paused is used when you press Step or Run, not before.
- The step is fixed while it runs. A very fast edge between two steps is not seen, as in the Transient analysis with the same step.
- The currents drawn in the wires of a loop of wires on one net are one possible split; the currents in the parts are exact.
- Only the current through the parts' resistive and storage elements is shown. Current into the small capacitances of a transistor or diode model is not drawn.
- It is a teaching and checking aid, not a sign-off. Logic parts and the learner parts run in Live through the same solver, at the step you see; edge times are known only to that step.
