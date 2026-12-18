---
title: Circuit Simulator: the electrical rules check
summary: Run ERC on the circuit on the drawing, jump to each finding, accept what is meant, and save the report.
section: reference
order: 21
keywords: ERC, electrical rules check, pin types, rule table, floating input, outputs tied, accept, report
---

The electrical rules check is in the lab build of the add-on.

## Run it

Type **ERC** (or CRERC), or open the Checks palette and choose **Electrical rules check…**. The ERC palette lists the findings of the circuit on the drawing and updates when you change the drawing.

## What it finds

- **A floating input**: an input or power input with nothing on it. An error.
- **A pin that is not connected**: any other open pin. A warning. Optional pins of logic parts may stay open.
- **Pins that do not go together**: two pins on one net whose types the rule table does not allow, for example two outputs tied together.
- **A net with nothing to drive it**: only inputs share it. A warning.

Click a finding to select the parts and zoom to them.

## Pin types

Each pin has an electrical type: input, output, two-way, passive, power input, power output or not connected. Logic parts and op-amps say which pins are inputs and outputs; the + end of a voltage source is a power output; everything else starts as passive. Change a pin's type under **Pin types**. This changes the check only, not the simulation.

## Rule table

**Rule table** shows what each pair of types gives: allowed, warning or error. Click a cell to step it through allowed, warning and error. **Restore the rule table** goes back to the delivered table.

## Accept a finding

**Accept** puts a finding aside; it moves to **Accepted**, where **Show again** brings it back. Accept marks, pin types and the rule table are kept in the drawing, so they are still there when you open it again, and each change is one undo step. They are also written to a circuit file (.circuit.json) that you save from the drawing. To bring them back from such a file, open it with the Circuit Simulator's **Open** (CROPEN); the app's own Open command does not bring the check settings. When another pin joins an accepted net, or a part is renamed, the finding comes back.

## Report

**Save report** writes the open and the accepted findings to a text file named after the drawing, ending in -erc.txt.

The check reads pin types and connections. It does not check values or ratings, and it is an aid, not a sign-off.

## Try it

This takes the Example circuit and adds one gate that nothing is wired to.

**1.** In **Parts**, press **Example**. Type **ERC**. The palette says "No findings."

**2.** In **Parts**, click **AND gate**, click an empty place under the circuit, then press Esc. The list now has two errors, one for each floating input, and one warning for the open output.

**3.** Click the first finding. The drawing zooms to the gate.

![Step 3: a finding is clicked, the drawing shows the new AND gate, and the ERC palette lists two floating inputs and one unconnected output](circuit-erc-1.webp)

**4.** Press **Accept** beside the warning. The count reads two errors, no warnings and one accepted; **Show again** under **Accepted** brings it back.

**5.** Wire both inputs to the net named **out**. The check runs again by itself and the two errors go.
