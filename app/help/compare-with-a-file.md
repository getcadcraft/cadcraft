---
title: Compare a returned drawing and cloud the changes
summary: Compare the open drawing with a DWG or DXF, see what was added, removed and changed, and draw revision clouds round it for the next issue.
section: tasks
order: 136
keywords: comparefile, dwgcompare, compare, compare with a file, compare drawings, overlay, side by side, revision cloud, revcloud, changes, issue, returned drawing, differences
---

A drawing comes back changed, or you have changed yours since you sent it out. In this walkthrough you draw a small plan, keep a copy as the issued file, change the plan, compare the two and have the changes clouded. The command is {{cmd:COMPAREFILE}} (or `DWGCOMPARE`), and it works with any DWG or DXF you can pick from your computer.

## Draw the practice plan

Start a new drawing in millimeters. Type each line below at the command line and press {{key:Enter}} after each entry; "Enter" in the list means press the key with nothing typed.

1. `DIMSCALE`, `50`. This sets the dimension scale to 1:50, which also gives clouds a size that suits a building plan.
2. `RECTANG`, `0,0`, `@8000,5000`, then `RECTANG`, `200,200`, `@7600,4600` for the walls.
3. `LINE`, `5000,200`, `@0,4600`, Enter for the partition.
4. `LINE`, `1000,200`, `@0,900`, Enter for the door leaf.
5. `ARC`, `C`, `1000,200`, `@900,0`, `@-900,900` for the door swing.
6. `CIRCLE`, `2500,2800`, `150` for a column.
7. `ZOOM`, `E` to see it all.

## Keep a copy, then change the plan

1. Type {{cmd:DXFOUT}} and save the file as `plan-issued.dxf`. If your browser saves it without asking, note where it went and what it is called.
2. Move the door: type `MOVE`, click the door leaf and the door swing, press {{key:Enter}}, then type `0,0` and `@500,0`.
3. Remove the column: type `ERASE`, click the circle and press {{key:Enter}}.
4. Add a desk: `RECTANG`, `5600,3200`, `@1600,1000`.

## Compare with the copy

1. Type {{cmd:COMPAREFILE}} and pick `plan-issued.dxf`.
2. {{ui:Which one is older?}} Press {{key:Enter}} for {{ui:The picked file is older}}.
3. The unchanged walls turn gray. The desk is **green** (only in this drawing), the column is **red** (only in the other file) and the door is **orange**, with its old place dashed. The bar reads 1 only in this drawing, 1 only in the other file, 2 changed.
4. Click {{ui:Next}} and {{ui:Previous}} to zoom to each change in turn. Type `ZOOM`, `E` to see the whole plan again.
5. Click {{ui:Side by side}} to show the issued file in a second pane. Pan or zoom in either pane and both move. A left click in the second pane picks nothing. Click {{ui:Side by side}} again to close it.

## Cloud the changes

1. Leave {{ui:Gap}} as it is. Changes closer together than the gap share one cloud.
2. Click {{ui:Clouds round changes}}. Three clouds appear, round the door, the empty place where the column was and the desk. The command line says how many it drew.
3. Click {{ui:Close}}. The colors and the second pane go away and the clouds stay, on layer `REV-CLOUD`.

The compare itself adds nothing to the drawing. The clouds are one undo step, so one {{key:Mod+Z}} takes all of them away.

## Good to know

- {{ui:List in words}} on the bar prints the changes as sentences and copies them, ready for a revision note.
- A drawing has no lasting number for each object, so objects are matched by what they are. An object moved farther than its own size shows as removed in one place and added in the other.
- The totals count the model and every sheet. Clouds are drawn in the model or sheet that is open.
- The clouds use the arc length [REVCLOUD](topic:commands#revcloud) has now. Its {{ui:Scale}} option can make that a length on paper that follows the annotation scale.
- Objects are not copied from one file into the other.
- A colleague's proposed changes to a drawing you have checked out are listed and drawn with these same words and colors, and you accept or decline each one: see [Documents](topic:documents).
- In CadCraft Studio you can also compare saved versions of one drawing: see [History](topic:history).
- To list the changes that matter first, with rules you choose, click {{ui:Review changes}} in the compare bar: see [Review what changed between two drawings](topic:review-changes).
