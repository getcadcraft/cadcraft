---
title: Geometric tolerances (feature control frames)
summary: Make a feature control frame with the TOLERANCE command, edit it, put it at the end of a leader, and keep it in DWG and DXF drawings.
section: tasks
order: 91
keywords: tolerance, geometric tolerance, GD&T, feature control frame, TOLERANCE, TOL, position, flatness, perpendicularity, parallelism, datum, maximum material condition, projected tolerance zone, datum identifier, leader, tolerance frame
---

## What you will make

A frame such as: position, diameter 0.05 at maximum material condition, to datums A, B and C, placed beside a feature.

## Make a frame

1. Type `TOL` (or `TOLERANCE`) and press {{key:Enter}}, or use {{ui:Annotate}} › {{ui:Tolerance}}. The {{ui:Geometric tolerance}} dialog opens.
2. Press the button under {{ui:Symbol}} and pick the characteristic: position, concentricity, symmetry, parallelism, perpendicularity, angularity, cylindricity, flatness, circularity, straightness, profile of a surface, profile of a line, circular runout or total runout.
3. In {{ui:Tolerance 1}} tick the diameter sign if the zone is a cylinder, type the value, and pick the material condition (M, L or S) if one applies.
4. Type the datum letters in {{ui:Datum 1}} to {{ui:Datum 3}}, each with its own condition. {{ui:Tolerance 2}} is for a second value in the same row.
5. Fill the second row for a composite frame. When both rows have the same symbol, one tall symbol box covers both.
6. {{ui:Height}} with {{ui:Projected tolerance zone}} adds the projected zone value and its P in a circle. {{ui:Datum identifier}} adds a box that names this feature, such as `-D-`.
7. The preview shows the frame. Press {{ui:OK}}, then click the place. The point you click is the left middle of the first row.

## Size and style

The frame is drawn from the current dimension style: its text height (DIMTXT) times its overall scale (DIMSCALE), or the annotation scale for an annotative style, the gap around the words (DIMGAP), the box color (DIMCLRD) and the text color (DIMCLRT). The symbols are CadCraft's own line figures, so no font file is needed. {{cmd:PROPERTIES}} changes the style, the text height, the rotation, the place and the content, and {{cmd:MATCHPROP}} copies the style from a dimension or another frame.

## Edit, move and explode

Double-click a frame (or use {{cmd:TEXTEDIT}}) to open the same dialog filled in. A frame moves, copies, rotates, mirrors (it stays readable) and scales like text, has one grip at its insertion point, and {{cmd:EXPLODE}} turns it into lines, arcs, circles and text.

## On a leader

Start {{cmd:LEADER}} or {{cmd:MLEADER}}, choose the `Tolerance` option (type `T`), then place the leader. The Tolerance dialog opens at the end, and the frame sits at the end of the leader and moves with it.

## In DWG and DXF

Frames are saved as tolerance objects in DWG, and in DXF 2000 to 2018, and frames other programs made are drawn and can be edited. DXF R12 has no tolerance object, so there they are saved as lines and text, and CadCraft says so. A leader with a frame stays one object in a DWG; in a DXF it is saved as the leader's lines and a tolerance object.
