---
title: PLC programming: getting started
summary: Write controller programs in ladder, structured text and function block diagram, run them on a simulated controller with watch and force, drive an operator screen and simulated axes, exchange PLCopen XML, and plan a building automation system. A design and learning aid, not a tool that loads a real controller.
section: start
order: 1
keywords: PLC, ladder, structured text, function block diagram, FBD, soft PLC, simulation, watch, force, PLCopen XML, operator screen, HMI, motion, axis, trapezoid, building automation, group address, lighting line, object list, MQTT, topic, payload, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **PLC programming** tab. It opens with a sample project: a conveyor in ladder, a filler as a function block diagram and a lift axis in structured text.
2. Under **Project**, pick a program unit to edit it, or add one: give it a name, choose program, function block or function, and choose the language.
3. Under **Program unit**, type the declarations and the body. Ladder and block diagrams are drawn under the text as you type.
4. Under **Check and simulate**, press **Check**, then **Start**. Watch the values change, and tick **Force** to hold one.
5. Use the **Operator screen** while the simulation runs: press Start, flip the bottle switch, raise the lift.

## The three languages

- **Structured text** is written as the standard writes it: `IF`, `CASE`, `FOR`, `WHILE`, `REPEAT`, calls with named inputs. Arrays, structures and pointers are not supported and are reported when met.
- **Ladder** is typed one rung per line and drawn as a ladder: `Motor := (Start OR Motor) AND NOT Stop`. `AND` puts contacts in series, `OR` in parallel, `NOT` is a normally closed contact, `P(x)` and `N(x)` are edge contacts. `SET Lamp := ...` and `RESET Lamp := ...` are latching coils. A block sits in the rung: `Done := Run AND TON(T1, PT := T#2s)`. A line starting with `//` is the comment of the rung under it.
- **Function block diagram** is typed one block per line and drawn as blocks and wires: `n1 = AND(Start, NOT Stop)` is a function, `T1 : TON(IN := n1, PT := T#2s)` is a function block, `Lamp := T1.Q` writes a variable.

Timers, counters, edge detectors and latches the diagrams call are declared for you when the declarations leave them out. All three languages run on the same simulated controller, scan by scan, with a simulated clock.

## Tasks

A task runs one program on its interval. Tasks due at the same moment run in priority order, 0 first. Programs share the global variables and the input and output addresses (`AT %IX0.0`).

## Motion blocks

List the axes under **Motion axes**. A block names its axis by number: `Move(Axis := 1, Execute := Go, Position := 250.0, Velocity := 100.0, Acceleration := 200.0, Deceleration := 200.0);`. There are blocks for power, home, move absolute, move relative, move velocity, stop, reset, and reading position and velocity. Speeds follow a trapezoid profile. The blocks follow the published names as commonly documented and were not checked against the specification.

## Building automation plan

Under **Building automation plan**, list the group addresses, the bus lines with their devices, and the objects each device offers, then press **Check the plan**. Every limit says which standard it belongs to and where we read it; a limit we could not read at its source is marked "not checked against the standard". Device currents you leave empty use starting figures that are not from any standard.

## Messages for edge data

Under **Messages for edge data**, say which variables go out on which topic. **Check the messages** applies the topic rules of MQTT 3.1.1 and names the rule. With the simulation running you see each payload with live values. Nothing is sent: **Save the definitions** writes a file for your own gateway.

## Files

**Save as PLCopen XML** writes the program units, variables and tasks in all three languages; **Open PLCopen XML** reads them. **Save the project** also keeps the axes, the screen, the plan and the messages. In CadCraft, **Draw in the drawing** puts the ladder or block diagram on PLC- layers.

## Limits

It simulates; it does not connect to or load a real controller. Sequential function chart and instruction list are not supported. Diagrams are typed, not dragged. It is an aid, not an approval or a certificate: test every program on the real machine, with its safety functions, before use.

## Download, control room, process control, network, drives and G-code

Six more folds sit under **Files**:

- **Download to a controller** packs the project and loads it into a simulated bench controller: **Download to the bench controller**, **Start**, **Run 100 cycles**. **Change while running** keeps the values of variables that stay; a change of type is refused. **Save the package files** writes the PLCopen XML and the manifest. Download to a real controller is not built.
- **Control room** reads tags from the running bench controller. Press **Fill from the project**, add limits to a line (`h=80 hh=90 delay=200 db=2`), **Start the control room** and **Run one second**. Alarms must be acknowledged; the overview screen and the alarm log come from the same tags.
- **Process control** places motor and valve objects (one line each, a type and a name), checks and runs recipes with limits and phases, and runs a pair of controllers where the second takes over when the first fails.
- **Plant network** takes lines for devices, links and cyclic flows and shows the load on every link and the delay of every flow.
- **Drive sizing** gives speed, torque, rms torque and peak power for a move, and picks from your own table of motors.
- **Machine control with G-code** estimates the time of a G-code program and streams it to a simulated machine controller.

All of it is an aid: nothing here reaches a real controller, network or machine.
