---
title: Review what changed between two drawings
summary: After Compare with a file, run review rules on the changes: the list of findings puts the ones that matter first, with Zoom, Accept with a reason, a CSV, a report page and rule sets you can save and share.
section: tasks
order: 123
keywords: review changes, REVIEWCHANGES, review rules, drawing review, revision check, change on layer, dimension changed without cloud, title block changed, revision cloud, findings, accept finding, rule set, compare revisions, checker
---

A checker who gets revision C does not want to read every difference. Review rules look at what changed between two drawings and list the changes that matter first: a dimension that changed with no revision cloud round it, a wall that moved a long way, a title block text that changed, an object removed from a layer.

## Try it

You need two versions of a small drawing: the older one saved as a file, and the newer one open. In the newer one, change a dimension, move a wall by 300 mm, change a text in the title block and delete one object on layer `STRUCT`. Draw no revision clouds.

1. Type `COMPAREFILE`, pick the older file and answer that it is the older one. See [Compare with a file](topic:compare-with-a-file).
2. Click {{ui:Review changes}} in the compare bar, or type `REVIEWCHANGES`. The list opens beside the drawing.
3. Click {{ui:Run review}}. The findings are listed with the stops first, then warnings, then notes. The counts for each weight are at the top.
4. Click {{ui:Zoom}} on a finding. The view goes there and the objects are drawn in yellow.
5. Click {{ui:Accept}} on a finding, type why you keep it and click {{ui:Accept finding}}. It stays in the list, grayed, and the count falls.
6. Click {{ui:Write CSV}} for a spreadsheet of the findings, or {{ui:Write report}} for a page you can print.
7. Save the drawing and open it again, then type `REVIEWCHANGES`: the findings and the one you accepted are kept, with the name and date of the file you compared against.

## The rules

Each rule is on or off, has a weight (stop, warning or note) and, for some, settings. Click {{ui:Rules…}}.

| Rule | Finds |
|---|---|
| Change on a layer | Anything added, removed or changed on the layers you name, and on locked layers |
| Moved too far | An object moved more than the distance you set, in drawing units |
| Dimension value and points | A dimension whose value changed while its points did not, or whose points changed while its value did not |
| Dimension text typed over | A dimension that now shows typed text instead of its measured value |
| Title block text | Text that changed inside the title block, or a change to a block you name. With no rectangle given, the title block is the lower right corner of the drawing (the right 30 % and the lower 25 % of the sheet, or of the objects in the model) |
| Removed from a layer | Objects removed from the layers you name (the default set uses `STRUCT`) |
| New object off the standard layers | A new object on a layer the attached standards file does not have. Without a standards file this rule finds nothing |
| Block swapped | A block reference replaced by another block |
| Change with no revision cloud | A changed area with no revision cloud round it |
| Empty revision cloud | A revision cloud with nothing changed inside it |

To mark the title block yourself, give the region as four numbers, `x1, y1, x2, y2`, in drawing units. Layer names are separated by commas, and a name is matched without regard to capitals.

## Rule sets

The rules you set are kept on this computer and used the next time. {{ui:Save set}} also writes them to a file you can send to a colleague, and {{ui:Open set…}} reads such a file. {{ui:Default set}} puts the ready set back. A file that is not a rule set is refused with a message.

## Good to know

- The review runs on the sheet or the model that is open. Run it again for another sheet; the findings of the other sheets stay.
- Run again after changing the drawing: findings you accepted before stay accepted when they are found again in the same place.
- Running the review and accepting a finding are changes to the drawing, so the drawing asks to be saved. {{cmd:UNDO}} takes them back.
- The report page has no pictures of the findings.
- An assistant can run the review and read the findings. It cannot accept one: only you can.
- See also [Check a drawing against standards](topic:check-standards).
