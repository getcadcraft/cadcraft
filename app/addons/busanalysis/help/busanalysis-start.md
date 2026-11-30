---
title: Bus analysis: getting started
summary: Read a CAN or CAN FD database, decode a log file to signals and plot them, play the other nodes on a simulated bus, try diagnostic, XCP, charging-point and telecontrol messages, and listen on a real interface through Studio. An aid, not a conformance test.
section: start
order: 1
keywords: CAN, CAN FD, DBC, database, log, candump, asc, signals, plot, simulated bus, counter, checksum, CRC, UDS, ISO 14229, ISO 15765-2, diagnostics, XCP, calibration, OCPP, charging point, charging station, IEC 60870-5-104, DNP3, telecontrol, bus interface, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Bus analysis** tab.
2. Under **Database**, press **Open a database** and pick a DBC file, or press **Load the sample**. Pick a message in the table to see its signals: start bit and length, byte order, sign, factor and offset, and multiplexing.
3. Under **Log and plot**, press **Open a log** and pick a log file. Pick up to six signals to plot them against time, then press **Save signals (CSV)** for the numbers.
4. Press **Save the database** to write the DBC file back. The page checks that what it wrote reads back identical and says so.

## Which log files are read

Three text forms: the compact log that `candump -l` writes (with CAN FD flags), the screen form of `candump`, and the ASCII log with the `.asc` ending. Binary log forms are not read. **Save the log** writes the compact candump form or the ASCII form.

## The simulated bus

Under **Simulated bus**, pick the node you want to test (it stays silent) and press **Run the bus**. Every other node is played from the database: each message goes out on its cycle time, counters count and checksums are filled in. Counters and checksums are guessed from the signal names; change the guess if your database does it differently. The page checks the frames it made and reports counter jumps and wrong checksums. The same setup gives the same frames every time. **Use the simulated bus** on the log tab sends the result to the plot.

## Diagnostics, XCP, charging points and telecontrol

- **Diagnostics**: send a request to a simulated control unit and read the answer, with the transport frames (single, first, consecutive and flow control) that carry it. The unit is made up.
- **XCP packets**: build commands, read the answers of a simulated slave with a small memory.
- **Charging point**: run a charging session between a simulated station and a simulated back end for OCPP 1.6 or 2.0.1, or paste one message and see what is wrong with it.
- **Telecontrol**: paste IEC 60870-5-104 or DNP3 frames as hex and read them. The list of object types is on the tab.

None of these layouts was checked against the standards' own text. They are written from public descriptions, and every tab says so.

## A real bus interface

In CadCraft Studio, **Real interface** listens through the `candump` program that you installed yourself, for the seconds you choose, and brings the log to the plot. In a browser the button is off and the page says why. This path was run only against stand-in programs, never against a real bus interface.

## In CadCraft

With signals picked, **Draw in the drawing** puts the plot into the open drawing as ordinary lines and text on `BUS-PLOT-` layers, one step that Undo takes back. They do not follow the data: remove and draw again.


## Ethernet captures, checks and calibration (0.12)

- **Ethernet**: open a pcap or pcapng file, or make a capture with a few faults planted in it. SOME/IP (with service discovery), diagnostics over IP, the charging transfer header and discovery, and EtherCAT and PROFINET real-time frames are listed with what each one says. A charging message given as XML text can be pasted and read. The binary form real charging traffic uses (EXI) is decoded for ISO 15118-2, the handshake before it and ISO 15118-20: a picked row shows the message as a tree with the words "Decoded from EXI", the **Charging message in EXI (hex)** section decodes pasted bytes (all schemas tried, or one you choose), and **Encode the XML as EXI** goes the other way. **Charging session demo (EXI)** makes a made-up capture of two sessions. This reading was checked with bytes worked out by hand and round trips, not against a real car or charger; DIN 70121 is not read.
- **Capture checks**: Suggest checks builds a first suite from the capture itself; edit it and Run the checks. Cycle times, counters, sessions, answers to requests, working counters and malformed frames are checked and the findings are listed. Save the report as text, CSV or JUnit XML. This reads a capture after the fact; it is not a conformance test of a device.
- **Calibration**: open a description file (.a2l) or use the sample, pick measurements, read them once or poll and plot them, and calibrate a value: it is checked against the limits in the file, written and read back. This runs against a stand-in control unit built from the file; a real control unit needs a bus or network interface, which is not built.

None of these layouts was checked against the standards or the description-file specification.
