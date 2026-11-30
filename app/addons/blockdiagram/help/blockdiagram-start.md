---
title: Block diagram: getting started
summary: Draw a system as blocks and wires, run it in continuous or discrete time, study a control loop (Bode, Nyquist, root locus, margins, PID tuning, pole placement), look at a spectrum, design a filter and make C code from a discrete diagram. A study aid, not an approval.
section: start
order: 1
keywords: block diagram, system model, simulation, control, transfer function, state space, Bode, Nyquist, root locus, gain margin, phase margin, PID, tuning, pole placement, discrete, sample time, spectrum, FFT, window, filter, FIR, IIR, Butterworth, Chebyshev, C code, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Block diagram** tab.
2. Under **Diagram**, pick an **Example** and press **Load**, or build your own: choose a **Block to add** and press **Add block**.
3. Drag blocks to place them. Click the dot on the right of a block (its output), then a dot on the left of another (an input), to draw a wire. Click a block to change its values; click a wire to remove it.
4. Set the **End time**, the **Step** and the **Method**, then press **Run**. Every scope and output is plotted, with its last, lowest and highest value.

## Continuous, discrete, or both

Continuous blocks (integrator, transfer function, PID, time delay) are integrated between steps. Discrete blocks (unit delay, discrete transfer function, discrete integrator, discrete PID, sample and hold) each have a **Sample time** and change only at their samples; between samples their output is held. Every sample time must be a whole number of steps. Both kinds can be in one diagram: put a **Sample and hold** where a continuous signal enters the discrete part.

A ring of blocks that all read each other at once (an algebraic loop) is reported, not solved. Put a block with memory in the ring.

## Control design

Under **Control design**, type a transfer function as its numerator and denominator, highest power first (`1, 6, 5, 0` is s³ + 6s² + 5s), or select a transfer function block and press **Study this block**. You get the poles and zeros, the gain and phase margins, and a **Bode plot**, **Nyquist plot**, **Root locus** or **Step response**.

- **PID tuning** gives Kp, Ti and Td by a named rule. **Build this loop as a diagram** makes the loop and runs it.
- **Pole placement** takes the closed-loop poles you want (`-2+4j, -2-4j, -10`) and gives the state feedback gains.
- **Continuous to discrete** converts the function for a sample time, and can add it to the diagram as a block.

## Signals and filters

**Signals and filters** shows the amplitude spectrum of a test signal or of a scope from the last run, with the window you choose, and designs a filter: Butterworth, Chebyshev type I, or a windowed FIR filter, as low-pass, high-pass, band-pass or band-stop. **Add the filter to the diagram** puts it in as a block.

## C code

When every block is discrete or has no memory, and there is one sample time, **Make the C code** writes a `.c` and a `.h` file: an init function and a step function. **Save the check program** adds a small program that runs the code and compares it with the values the page computed. This page does not run a compiler: build the files on your own computer.

## State machines

Open **State machine**. Pick an example and press **Load the example**, or build a chart in the tables: add states (put one inside another with the **Inside** column and mark one **First** at each level), transitions with an event and a condition, and variables. The chart is drawn above the tables. Write steps in the **Steps to run** box, one per line like `press; temp=70`, and press **Run the steps**; drag the slider to see each state light up. **Make C code** gives code that does the same steps, and **Save a test program** gives a program that replays your steps and compares the state and every variable.

## Fixed-point code

Open **Fixed-point code**. Type the range of each input (`u = -1..1`), pick a word size and press **Find the formats**. Each signal gets a number of whole and fraction bits. **Compare with double precision** shows how far the integer arithmetic is from the double-precision run on a test signal you choose. **Make fixed-point C code** gives integer code with no floating point. Results stop at the largest or smallest value instead of wrapping.

## Run on a target

Open **Run on a target**. In CadCraft Studio, **Run through Studio** builds the code you pick with your own C compiler and make, runs it on your computer and compares what it prints with the simulation. In a browser, **Save the package** gives you a zip you can run with `make run`. **Save a microcontroller skeleton** gives a starting point that is not built for any chip. Real-time targets and hardware-in-the-loop benches are not built.

## What it is not

It is a study aid. It does not prove a loop is safe, and nothing here is an approval or a certificate.
