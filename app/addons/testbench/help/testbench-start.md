---
title: Test bench: getting started
summary: Talk SCPI to simulated instruments in a browser, or to a real one through Studio, run test sequences with limits and print a report, read TDMS and MDF4 files, analyze a channel, and try machine vision on a picture. An aid, not a calibration.
section: start
order: 1
keywords: test bench, SCPI, instrument, power supply, multimeter, oscilloscope, test sequence, limits, pass, fail, report, TDMS, MDF4, MF4, measurement file, statistics, spectrum, FFT, filter, machine vision, threshold, blobs, edges, template match, camera, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Test bench** tab.
2. Under **Instruments**, pick a simulated power supply, multimeter or oscilloscope and press a quick command such as `*IDN?`, or type your own. The three are wired together through a load you can change. **Read the oscilloscope waveform** plots a trace and sends it to Analysis.
3. Under **Test sequence**, press **Load the sample sequence**, then **Run the sequence**. Each step is a command, a measurement, a calculation or a wait. A measurement or calculation with limits passes when the value is between them. **Print the report** or **Save the report (HTML)** when it has run.
4. Under **Measurement files**, make a sample TDMS or MDF4 file, or open your own. Its channels go to **Analysis**: statistics, a spectrum with a window you pick, a filter, and arithmetic on channel names.
5. Under **Machine vision**, use the sample picture, a picture file or the camera. Find objects by a threshold, mark edges, measure the distance between the first and the last edge on a line, or find a part of the picture again.

## Real instruments

In CadCraft Studio the **Instrument on the network** entry sends your commands over one plain network connection to an instrument at a private address you type (port 5025 is the usual number). Studio runs the connection for you; nothing is bundled. In a browser that entry says it needs Studio, and the simulated instruments still work. The simulated instruments' command sets are generic, built from the public measurement and source subsystems: a real instrument's manual decides what it accepts. This path was run only against a stand-in instrument on the same computer.

## Files and what they hold

Both readers were written from public descriptions of the formats and tested only against files from our own writers. The **What is read and what is not** section on the Measurement files tab lists the features that are not read, such as DAQmx raw data in TDMS and compressed data or unsorted groups in MDF4. A file that uses them opens with a note and the channels that cannot be read say so.

## Pictures

The vision tools work on grey values. Distances are only as good as your pixel size; type the size of one pixel in your own unit to read lengths. They find shapes on a clean picture; they are basics, not an inspection system.

## In CadCraft

**Draw in the drawing** on the Analysis tab puts the channel into the open drawing as ordinary lines and text on `BENCH-PLOT-` layers, one step that Undo takes back.


## Addresses, stations, large sets, learning and codes (0.12)

- **Addresses**: type an instrument address the VISA way (for example GPIB0::22::INSTR) and see its parts and how it would be reached. Hosts named sim-psu, sim-dmm and sim-scope are stand-ins that work without hardware. Real instruments need CadCraft Studio; GPIB and modular instruments also need your own Python with the pyvisa package and a VISA library. Nothing is bundled and no real instrument was tried.
- **Stations**: run the sequence on many units on several stations at once. An instrument all stations share is used by one at a time. You get the yield and, for each measured step, the mean, spread, Cp and Cpk.
- **Large sets**: build an index over a very large channel, then ask about any slice, see the whole channel drawn from a few hundred numbers with its spikes kept, and find excursions over a level.
- **Learn**: add pictures from the Vision tab under labels, train, and read the accuracy measured on pictures the model did not train on. It learns pictures taken in the same light and place.
- **Codes and text**: read Code 128, EAN-13 and QR codes and printed capitals and digits from the Vision picture, or make a code to try. Text reading is a first reader, not a general one.
