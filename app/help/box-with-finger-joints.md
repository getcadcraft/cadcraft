---
title: Make a box with finger joints
summary: BOXJOINT draws the flat panels of a laser-cut box (closed, open top or sliding lid) from its sizes, the material thickness, a finger width and your laser's kerf.
section: tasks
order: 138
keywords: box, finger joint, box joint, laser box, plywood box, press fit, kerf, sliding lid, open box, panels, BOXJOINT, box maker, crate, drawer box
---

`BOXJOINT` draws the panels of a box that press together, ready for a laser cutter. Type `BOXJOINT` and press {{key:Enter}}, or choose {{ui:Box with finger joints…}} in the {{ui:More}} menu of the {{ui:View}} group (in the ribbon styles, the {{ui:File}} menu).

## Steps

1. Choose the {{ui:Kind of box}}: {{ui:Closed}} (six panels), {{ui:Open top}} (five) or {{ui:Sliding lid}}.
2. Choose whether the sizes are outside or inside sizes, and type the {{ui:Width}}, {{ui:Depth}} and {{ui:Height}}.
3. Type the {{ui:Material thickness}} (measure your sheet: a "3 mm" board is often a little thicker or thinner), the {{ui:Finger width wanted}} and the {{ui:Kerf}}.
4. The preview and the line under it show the panels and the finger width as fitted. Press {{ui:Place the panels}}.
5. Click the lower-left corner of the first panel. The panels are drawn in a row with a gap between them. One {{cmd:UNDO}} removes the whole box.

Lengths are in the drawing's units; a drawing with no units set counts one unit as one millimeter. The values are remembered in this browser.

## What you get

- Closed polylines on a layer named `BOX`, made if it is missing.
- Each panel's name as text on a layer named `BOX-TEXT`. The Laser panel does not send text, so it is not burned.

Then type `LASER` and set the layer `BOX` to **Cut** (see [Send a drawing to a laser](topic:laser-cutting)). Cut a small test box on scrap first.

## Fingers and corners

Each edge gets an odd number of fingers, as near to the width you typed as it can, with a whole finger at each end; so the width can differ a little between the width, the depth and the height. The bottom and the top take the corner squares where three panels meet.

## Kerf and fit

The beam burns away a thin strip. With a {{ui:Kerf}} typed, every outline is moved outward by half of it (a slot hole inward), so the parts come out of the cut at their size.

:::warning
Add the kerf only once. When you type it here, leave {{ui:Kerf (mm)}} at 0 for the layer `BOX` in the Laser panel.
:::

{{ui:Fit}} changes the joints: {{ui:Loose}} makes every slot 0.1 mm wider and every finger 0.1 mm narrower, {{ui:Snug}} leaves them equal, {{ui:Tight}} makes every slot 0.05 mm narrower and every finger 0.05 mm wider. These are our own starting values; try them on your material.

## Sliding lid

The two sides have a slot open at the front, the back has a slot with a bridge at each end, and the front is lower. The lid slides in over the front and rests in the three slots. A rim one thickness high stays above the slots; it is thin, so slide the lid gently, especially on a deep box. The slot is 0.2 mm higher than the material is thick, and the lid 0.2 mm narrower than the box. With inside sizes, the height is the space under the lid.

## At the command line

`-BOXJOINT` asks for the lower-left corner and takes these options first: `W` width, `D` depth, `H` height, `M` outside or inside sizes, `T` thickness, `F` finger width, `K` kerf, `FI` fit, `TY` kind of box.

## What is refused

A finger narrower than the kerf or than half the thickness; a side too short for three fingers; material thicker than a quarter of the smallest side; and a box too narrow for a sliding lid. The message says which, and the nearest value that works where there is one.

## Limits

This is in the lab. Not tried yet: a real cut, very thin fingers, and the CadCraft Studio windows. Not built: slanted sides, dividers, hinges, and the box as a 3D part. The panels do not stay linked: to change a size, undo or erase them and run the command again.
