---
title: Circuit Simulator: logic and practical parts
summary: Gates, flip-flops, a counter, a clock, switches, lamps and a seven-segment display, and practical parts such as a potentiometer, battery, fuse, relay, transformer, Zener diode, timer circuit, motor, push button and buzzer. What each does, its typed values, and what it does not model.
section: reference
order: 11
keywords: logic, gate, AND, OR, NAND, NOR, XOR, NOT, flip-flop, counter, clock, seven-segment, potentiometer, battery, lamp, fuse, relay, transformer, Zener, timer, motor, push button, buzzer
---

## How logic meets the circuit

A logic part is a schematic part with pins, like a resistor. Its output pin is a source behind an **output resistance**; its input pin is an **input resistance** to ground. After every step of a transient the part reads the voltage on each input: **low at or below the low threshold, high at or above the high threshold**, and in between it keeps the bit it had. When its output has to change, the new level arrives after the **propagation delay**, as a short ramp. A change that reverses before the delay has passed does not show: a glitch shorter than the delay is swallowed, as in a real gate.

Levels are measured against the circuit's ground. Place a Ground symbol anywhere on the sheet; a logic-only sheet needs nothing else.

The typed values are **generic**: levels 0 V and 5 V, thresholds 1.5 V and 3.5 V (30 % and 70 % of 5 V), 50 Ω out, 10 MΩ in, 10 ns delay. They imitate a 5 V CMOS-style family in round numbers. They are not any maker's figures; type your own for a particular family.

Two things to know. The block sees the circuit once per transient step, so edge times are known to the step: choose a step of at most a tenth of the shortest pulse that matters. And the operating point does not clock anything: flip-flops and counters start from their typed start state, gates settle from their inputs.

## Logic parts

- **AND, OR, NAND, NOR, XOR gates (two inputs), NOT.** The Boolean function of the inputs.
- **D flip-flop.** Q takes D at the rising clock edge; QN is the opposite. A high on the optional reset pin clears Q at once and holds it. Start state is typed.
- **JK flip-flop.** At the rising edge: J and K low hold, K only clears, J only sets, both toggle. Optional reset and start state as above.
- **4-bit counter.** Counts up in binary on each rising clock edge and wraps from 15 to 0. Optional reset; the start count is typed.
- **Clock.** A square wave with a typed frequency, duty (measured at the 50 % points) and edge time.
- **Logic switch, logic lamp.** The switch puts the typed high or low level on its pin. The lamp is lit while its pin reads high.
- **Seven-segment display with decoder.** Four inputs, d0 the least significant bit, show 0 to 9. The 6 and the 9 have tails and the 7 has three segments. Codes 10 to 15 show nothing.

An open optional pin (reset) reads low. Any other open input is reported by the rule check, and two logic outputs on one net give a warning.

A gate here is a schematic part. For logic written as text, use the Chip design add-on.

## Practical parts

- **Potentiometer.** Two resistors that always add up to the track value, with a linear taper. The wiper position runs from 0 to 1.
- **Battery.** An ideal source behind an internal resistance (0.5 Ω by default, a generic value).
- **Lamp.** A fixed resistance V² ÷ P at its rating. It does not model the lower resistance of a cold filament.
- **Fuse.** A small resistance until the heat integral of the current squared over time reaches the typed I²t, then an open circuit. The operating point has no time, so it never blows a fuse; use a transient.
- **Relay.** A coil (resistance and inductance) and one changeover contact. It pulls in when the coil current reaches a typed share of the nominal current and drops out below a smaller share. There is no contact bounce and no flyback diode inside: add one.
- **Transformer.** Two inductors with a typed coupling coefficient (above 0, below 1), a turns ratio, and optional winding resistances. The dots are at p1 and s1. Core saturation and losses are not modeled.
- **Zener diode.** The diode with reverse breakdown at the typed voltage (the knee current is 1 mA unless you type one).
- **Timer circuit.** The classic arrangement built from simple pieces: three equal resistors, a threshold comparator, a trigger comparator, a flip-flop, an output stage and a discharge switch. It has no offsets or delays. If both comparators ask at once, reset wins. An open reset pin reads as high.
- **DC motor.** Armature resistance and inductance, a back-EMF, a torque constant (the same number in SI units), rotor inertia, friction and a load torque. The shaft speed is the voltage of an internal node in rad/s, so you can watch the motor speed up with a scope.
- **Push button.** Closed while pressed, or closed while not pressed if it is typed normally closed.
- **Buzzer.** A resistance that counts as sounding when the voltage across it, in either direction, reaches the typed level.

None of the values comes from a maker's data sheet. If you want a particular part, type its figures.
