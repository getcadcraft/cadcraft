---
title: Check a schematic
summary: Find duplicate tags, open wire ends, contacts with no coil, shorted symbols and overloaded circuits, and go to each one.
section: tasks
order: 50
keywords: electrical, continuation arrow, ellink, elcheck, elc, check, error, warning, duplicate tag, open end, unconnected, contact without coil, external, second drawing, overload, breaker, circuit, cores
---

Type {{cmd:ELCHECK}} (`ELC`). The history lists every finding, errors first, each with where it is. Type a finding's number to go to it (its sheet opens and its objects are selected); press {{key:Enter}} to end.

| Finding | Means |
|---|---|
| used twice | two coils (or motors, lamps, PLC points) with one designation, or one terminal number twice in a strip |
| PLC address used twice | two PLC points with one address |
| has no tag | a symbol that needs a tag has none; a contact without a tag is an error |
| connected to nothing | a wire end that reaches no connection and no other wire |
| shorts it | a wire runs through a symbol's connection instead of ending on it |
| contacts have no coil | contacts carry a tag no coil has |
| no contact drawn | a coil none of whose contacts is on a sheet (a warning) |
| second drawing has no full drawing | a symbol ticked {{ui:Second drawing}} whose tag is drawn in full nowhere (a warning) |
| continuation arrow has no other arrow | an arrow whose name no other arrow has (an error); an arrow with no name is an error too |
| continuation arrow sits on no wire | an arrow with no wire end on it (a warning) |
| different locked wire numbers | one potential joined by arrows carries two kept numbers (a warning) |
| named both PE and PEN | one potential carries both names, from an earth symbol, a terminal number, a wire number or a layer (a warning; its wires take the PEN line type) |
| mirror shows 8 | more contact lines than the coil can list |
| draws … on a … breaker | a circuit's current is over its breaker rating (over 80 % is a warning) |
| on no circuit | an installation device without a circuit |
| no breaker rating | a circuit with loads and no defined breaker |
| names no residual-current device | a circuit that feeds socket outlets and has no RCD of 30 mA or less in its RCD text (a warning; a planning reminder, not a code check) |
| more wires than cores | a cable mark crosses more wires than its cores |
| crosses more wires than named cores | a cable mark with a core scheme crosses more wires than it names cores for |
| names a core twice | two cores of one cable have the same name |
| on no wire | a wire number left where no wire is |
| ticked bridged to the next, but last of its strip | a terminal with {{ui:Bridged to the next terminal of the strip}} ticked that has no terminal after it in its strip (a warning) |

## Accept a finding on purpose

Some contacts have their coil in another system (the customer's machine gives the enable signal), and some coils drive something outside this drawing. Select the contact or coil and tick {{ui:External}} in {{ui:Properties}}. The two findings "contacts have no coil" and "no contact drawn" then skip it, it keeps its tag, and after {{cmd:ELUPDATE}} its cross-reference reads **External**. Untick it to have it checked again.

## A second drawing

When a device is drawn in full on one sheet and drawn again elsewhere (a main breaker repeated on an overview sheet as one pole), tick {{ui:Second drawing}} on the repeat. It is left out of the parts list, the duplicate-tag finding, the wire nets and open-end findings (a wire ending on it connects nothing and is not an open end), the terminal plan and the cable list ends. If the full drawing is missing, the check says so. The single-line diagram ({{cmd:ELONELINE}}) is a different thing and works as before.

## For your assistant

If you use CadCraft with an AI assistant, Electrical can give it four read-only tools: the schematic's devices, the installation circuits and boards, the result of these checks, and the parts list. They are off until you tick {{ui:Let assistants use Electrical}} under {{ui:Settings}} › {{ui:General}} › {{ui:Add-ons}} › {{ui:Assistant tools from add-ons}}; untick it to take them back. They never change the drawing. The help topic "Use CadCraft with an AI assistant" explains the rest.
