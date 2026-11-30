---
title: Circuit Simulator: lessons and find-the-fault exercises
summary: Learn circuits step by step with checks that measure your own circuit, practice finding a hidden fault with the meter and Live mode, and write lesson files of your own.
section: tasks
order: 26
keywords: learn, lesson, tutorial, exercise, fault, find the fault, teacher, lesson file, check, truth table, Ohm's law, RC, rectifier, transistor, op-amp, timer, counter
---

## Open the lessons

Under the buttons at the top of the Circuit Simulator panel, unfold **Learn**. It lists twelve lessons in a sensible order, from Ohm's law to a counter with a display and a timer that blinks a lamp, and seven find-the-fault exercises. Pick one.

## A lesson

A lesson is a list of steps. Each step says in plain words what to build or do, and may switch **Live** mode on by itself when you need to watch the circuit run. Three buttons do the work:

- **Place this circuit** puts the circuit of the step on the sheet, in place of what is there. Use it when you are stuck or want to see the intended wiring. You can also build it yourself.
- **Check my circuit** measures the circuit that is on your sheet with the solver and compares each reading with the number the lesson expects. Each check shows what your circuit reads, what was expected and how close it had to be. A check that fails gives a hint.
- **Next step** opens when every check of the step has passed.

A step is passed by what your circuit does, never by how it is drawn. Draw it anywhere, with any wiring that works. A lesson that asks for about 10 mA through an LED is passed by any resistor that gives about 10 mA. The checks find parts by their **tag** (R1, R2, U1) and nets by their **name**, because those are what the lesson text tells you to set. If a check says there is no part tagged R2 or no net named out, change the tag in the inspector or name the net with the Name tool.

The expected numbers are not typed from memory. Each is a formula written in the lesson file from the lesson's own constants (Ohm's law, the divider, the RC charge, the timer period). The one helper that is not plain algebra is `diode_drop`, which solves the diode equation for a diode in series with a resistor.

Steps you have passed are remembered in this browser, so you can leave and come back.

## A find-the-fault exercise

Choose an exercise. A working circuit is placed on the sheet and one fault is chosen at random from the ones the exercise allows. The fault is not drawn: it lives in the solver's netlist, so the sheet looks healthy and every reading (the operating point table, a meter, a scope, a Transient run, Live mode) shows what the faulty circuit does.

Measure, then pick the faulty part and the kind of fault and press **Check my answer**:

- **Open**: the part carries no current (a broken wire, a burnt resistor, a lead that came away).
- **Shorted**: the part is a very small resistance.
- **Wrong value**: the part has the wrong typed value.
- **Dead**: the part has stopped working (a source at zero, a transistor that no longer conducts, an amplifier with no gain).

You are told whether you are right and why. If you are wrong, you are told what your guess would have read at the first place where it differs from what you measured. **Show me the fault** gives up and shows the fault with a table of healthy and faulty readings. **Another fault** draws a new one.

Every exercise lists readings that tell its faults apart (for example the output voltage and the current through each resistor); the exercises are checked so that no two faults give the same readings on that list. The fault is a change to the netlist only. While an exercise is on, every Live control (knobs, sliders, typed values in the list and the switch click) is locked on every part, so no control can repair the fault, and locking one part only would show which part it is. A value typed in the inspector starts the run again through the faulty circuit, so it does not repair the fault either. Go back to the list of lessons and the controls work again.

## Write a lesson of your own

Lessons are plain JSON files. Press **Open a lesson file** in Learn and choose one; it runs the same way as the built-in lessons. Problems in the file (a part type that does not exist, a formula that does not read, a step with no usable check) are listed, with where they are.

A lesson file:

```json
{
  "format": "cadcraft-lesson",
  "version": 1,
  "id": "my-divider",
  "title": "A divider of my own",
  "goal": "One sentence on what the learner will see.",
  "vars": { "V": "10", "R1": "2k", "R2": "3k" },
  "steps": [
    {
      "title": "Build it",
      "text": "What to build or do, in your own words.",
      "live": false,
      "circuit": {
        "parts": [
          { "id": "V1", "type": "V", "at": [80, 160], "values": { "dc": "$V" } },
          { "id": "R1", "type": "R", "at": [200, 120], "values": { "value": "$R1" } },
          { "id": "R2", "type": "R", "at": [320, 160], "rot": 1, "values": { "value": "$R2" } },
          { "id": "G1", "type": "GND", "at": [80, 240] },
          { "id": "G2", "type": "GND", "at": [320, 240] }
        ],
        "wires": [["V1.p", "R1.a"], ["R1.b", "R2.a"], ["R2.b", "G2.g"], ["V1.n", "G1.g"]],
        "names": { "R1.b": "out" }
      },
      "checks": [
        { "measure": "v(out)", "label": "Voltage at out", "expect": "V*R2/(R1+R2)", "tol": { "rel": 0.01 },
          "hint": "Vout = V x R2 / (R1 + R2)." }
      ]
    }
  ]
}
```

**Top level.** `format` is `cadcraft-lesson`, `version` is 1, `title` is required, `goal` is shown on the first step, `vars` are constants (letters and digits; a number or a number with a SPICE suffix such as 2k, 100n, 1meg). Up to 40 steps.

**A step.** `title`, `text`, `note` (extra text), `live` (true switches Live mode on when the step opens), `circuit` and `checks`. A step needs at least one check.

**The circuit.** `parts` have an `id` (letters and digits; it becomes the part's tag), a `type` (any part of the palette: R, C, L, SW, V, VAC, VPULSE, I, D, LED, NPN, PNP, NMOS, PMOS, OPAMP, GND, JUNCTION, METER, SCOPE, PLOT, and the logic and practical parts), `at` (x and y on the 20 unit grid; the first resistor in the example has its pins at x 160 and 240), `rot` (0 to 3, a quarter turn each) and `values` (the part's typed values; a value that begins with `$` takes the constant of that name). `wires` join two pins written `id.pin` (for a resistor `a` and `b`, for a source `p` and `n`, for a transistor `c`, `b`, `e`; the pin names are in the table below). `names` put a net name on a pin; pins with the same name are one net. A step may instead say `{ "from": "previous", "set": { "R1.value": "$R2" }, "add": { "parts": [], "wires": [], "names": {} }, "remove": ["R3"] }` to change the circuit of the step before it. A step with no circuit keeps the one before.

**A check** measures the learner's sheet:

| Measure | Reads |
|---|---|
| `v(net)` or `v(R1.b)` | voltage of a net by its name, or of a pin |
| `vd(R1)` | voltage across a part, first pin minus second |
| `i(R1)` | current through a part from its first pin to its second (operating point only) |
| `p(R1)` | power taken by a part (operating point only) |
| `logic(net)` | 1 if the net is above 2.5 V, else 0 |
| `bits(q3,q2,q1,q0)` | the nets read as a binary number, first one highest |
| `display(DS1)` | the digit a seven-segment display shows at the end of the run |
| `max(v(net), from)`, `min(...)`, `avg(...)` | over a transient run, from the time `from` on (optional) |
| `tcross(v(net), level, from)` | the first time the signal crosses the level |
| `period(v(net), level, from)` | the average time between rising crossings of the level |

Without `at` or `run` a check reads the operating point. With `at` (a time in seconds) it runs a transient to that time and reads there. `run` gives `tstop` and `tstep` for a transient (the step defaults to a four hundredth of the stop time); the functions that look at a whole run need a `run`. `set` changes part values on a copy of the sheet before measuring, for a truth table: `{ "SA.state": "yes" }` flips the logic switch tagged SA.

The reading is compared with `expect` and a tolerance `tol` of `abs` (the same units as the reading), `rel` (a fraction of the expected number), or both (the larger room wins); with no `tol` the room is 2 percent. Use `below` or `above` instead of `expect` for a limit. `expect`, `below`, `above`, `at`, `tol` and `run` are formulas: numbers (with SPICE suffixes), your constants, `pi`, `Vt`, the operators + - * / ^ and parentheses, and the functions exp, ln, log10, sqrt, abs, floor, ceil, round, sin, cos, atan, min, max, pow, mod, and, or, xor, not, nand, nor and diode_drop(V, R, Is, n). `hint` is shown when the check fails; `label` and `unit` are optional.

**A fault exercise** is a file with `"format": "cadcraft-fault-exercise"`: `title`, `story` (what the learner is told), `vars`, a `circuit` (the working circuit, same form as above), `kinds` (which kinds to offer, from open, short, value, dead), `probes` (readings to show on the reveal, each a `measure` with optional `at`, `run` and `label`) and `faults`. Each fault is `{ "part": "R2", "kind": "open", "why": "...", "reads": [ checks ] }`; a `value` fault also has a `value`, a fault on a transistor or an op-amp pin may name the `pin`, and a fault on a diode or transistor value may name the model `key` it changes. `reads` are checks written the same way, with the closed form of what the faulty circuit reads; the learner never sees them. One fault is drawn at random.

**Pin names and values of every part type** (the names a lesson file uses):

| Part type | Pins | Values you can set |
|---|---|---|
| R | a, b | value |
| C | a, b | value, ic |
| L | a, b | value, ic |
| SW | a, b | closed, ron, roff |
| V | p, n | dc, ac |
| VAC | p, n | off, amp, freq |
| VPULSE | p, n | v1, v2, td, tr, tf, pw, per, ac |
| I | p, n | dc, ac |
| D | a, k | Is, n, rs, bv, cjo, tt |
| LED | a, k | Is, n, imax |
| NPN | c, b, e | Is, bf, br, vaf, cje, cjc |
| PNP | c, b, e | Is, bf, br, vaf, cje, cjc |
| NMOS | d, g, s | kp, vto, lambda, cgs, cgd, rd |
| PMOS | d, g, s | kp, vto, lambda, cgs, cgd, rd |
| OPAMP | inp, inn, out | gain |
| GND | g |  |
| JUNCTION | j |  |
| METER | in |  |
| SCOPE | in |  |
| PLOT | in |  |
| AND | a, b, y | vhigh, vlow, vil, vih, rout, rin, tpd |
| OR | a, b, y | vhigh, vlow, vil, vih, rout, rin, tpd |
| NAND | a, b, y | vhigh, vlow, vil, vih, rout, rin, tpd |
| NOR | a, b, y | vhigh, vlow, vil, vih, rout, rin, tpd |
| XOR | a, b, y | vhigh, vlow, vil, vih, rout, rin, tpd |
| NOT | a, y | vhigh, vlow, vil, vih, rout, rin, tpd |
| DFF | d, clk, q, qn, rst | vhigh, vlow, vil, vih, rout, rin, tpd, init |
| JKFF | j, clk, k, q, qn, rst | vhigh, vlow, vil, vih, rout, rin, tpd, init |
| CNT4 | clk, rst, q0, q1, q2, q3 | vhigh, vlow, vil, vih, rout, rin, tpd, count0 |
| CLOCK | out | freq, duty, vhigh, vlow, rout, tr |
| LSW | out | state, vhigh, vlow, rout |
| LLAMP | in | vil, vih, rin |
| SEG7 | d0, d1, d2, d3 | vil, vih, rin |
| POT | a, b, w | value, pos |
| BAT | p, n | emf, rint |
| LAMP | a, b | vr, pr |
| FUSE | a, b | i2t, rcold, ropen |
| RELAY | c1, c2, com, no, nc | vnom, rcoil, lcoil, pull, drop, ron, roff |
| XFMR | p1, p2, s1, s2 | l1, n, k, rpri, rsec |
| ZENER | a, k | Is, n, bv, ibv, rs |
| TIMER | trig, thr, ctl, rst, out, dis, vcc, gnd | rdiv, rout, rdis, vrst, rin, rrst, init |
| MOTOR | m1, m2 | ra, la, kt, j, b, tl |
| PUSH | a, b | pressed, nc, ron, roff |
| BUZZER | a, b | r, von |

## What it does not do

- The lessons teach the textbook models in this add-on: the diode, transistor and op-amp are our own simple models with typed values, and the logic parts are generic. A reading from a lesson is not what a particular maker's part would do.
- Currents and power can be read at the operating point only; a check on a transient reads voltages and logic.
- A fault is a change to the circuit the solver sees, one at a time. Parts built from several solver elements (the potentiometer, battery, lamp, relay, transformer, timer, motor, gates) cannot be given a fault yet.
- The lesson text is written in English. A lesson file may be written in any language; only the buttons are the add-on's.
- The lessons are an aid for learning, not a course of study or a qualification.
