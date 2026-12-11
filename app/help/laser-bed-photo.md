---
title: Place a laser job on an offcut with a photo of the bed
summary: Load a picture of the bed, click its four corners, move the job onto the material you see, and frame it before you burn.
section: tasks
order: 138
keywords: bed photo, camera, offcut, scrap, leftover material, place the job, position artwork, offset, laser, laser cutter, laser engraver, LASER
---

You have a leftover piece of plywood lying on the bed and a small name tag to cut. In this walkthrough you put the tag on that piece, using a picture of the bed in the {{ui:Laser}} panel. This is in the lab build. The limits are in [A photo of the bed under the job](topic:laser-cutting#a-photo-of-the-bed-under-the-job).

:::warning
Wear eye protection that fits your laser, keep the lid closed where there is one, and never leave a running laser alone.
:::

## Get the job and the picture ready

1. Draw a rectangle 120 by 60 mm and a circle of 6 mm radius near each end, all on a layer named CUT.
2. Type `LASER` and press {{key:Enter}}. Set the layer CUT to **Cut**, with a power and speed you have tested on this material.
3. Under {{ui:Machine}}, enter the bed's width and height. The pictures here use 400 by 300 mm.
4. Lay the offcut on the bed. Take a picture from as straight above as you can, with all four corners of the bed in it, and copy it to your computer.

## Mark the corners of the bed

1. Under {{ui:Bed photo}}, press {{ui:Choose picture}} and pick your picture.
2. Click the four corners of the bed, in any order. A dot marks each click. A wider window makes the clicks finer.

## Check the straightened picture

After the fourth click the picture is straightened to the bed's size and drawn under the preview. The offcut shows where it lies, and the job is still at the lower left.

**O** marks X0 Y0, the corner your machine counts from. If it is on the wrong corner, press {{ui:Origin is the next corner}} until it is right.

## Move the job onto the offcut

Drag the job in the preview onto the material, or type its place. In the pictures the offcut's lower left corner is about 190 mm right of and 120 mm above X0 Y0, and the piece is about 180 by 130 mm. {{ui:Offset X (mm)}} 215 and {{ui:Offset Y (mm)}} 150 put the tag well inside it. Use the numbers that fit your own piece.

## Frame it, then burn

1. Set the work zero at the bed's X0 Y0 corner (or home the machine, if its home is that corner). A placed job is measured from there, not from the job's own corner.
2. Press {{ui:Frame the job}}: the head traces the box round the tag with the laser off. Check that it stays on the plywood.
3. Press {{ui:Send job}}. Where there is no {{ui:Connect…}} button, press {{ui:Save G-code…}} and send the file with your laser's own program.

The offset is saved in the drawing. The picture is not: it stays in this browser. The next picture of the same pixel size from a camera that has not moved needs no clicks.
