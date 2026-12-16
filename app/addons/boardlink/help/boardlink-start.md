---
title: Board to enclosure: getting started
summary: Bring a circuit board into PartCraft as bodies, agree changes to its outline, holes, keep-outs and component positions between the electrical and the mechanical side, and save the board as IDF, IDX (unverified: not checked against the IDX specification) or STEP. An aid, not an approval.
section: start
order: 1
keywords: board, circuit board, enclosure, box, lid, posts, standoffs, connector opening, cut-out, mount, IDF, emn, emp, IDX, STEP, keep-out, mounting hole, outline, component, proposal, accept, refuse, history, electrical, mechanical, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Board to enclosure** tab.
2. Under **Board**, choose **Open a board file** (a board file, an IDF board file with its library file, an IDX message, which is unverified, or a saved session) or **Example board**. The picture shows the outline, the holes, the keep-outs and one box per component.
3. In PartCraft, choose **Place the board in the part**. The board with its holes and one body per component are added to your part as real features, so you can measure them and model the enclosure around them. Keep-outs are shown as see-through bodies.
4. To ask for a change, open **Propose a change**, pick the side you work on and the change (move a hole, add a hole, move a part, add a keep-out, change the outline), type the numbers in millimeters and choose **Propose**.
5. Under **Proposals**, the other side chooses **Accept** or **Refuse** and can leave a comment. An accepted proposal changes the agreed board; a refused one changes nothing.
6. Under **Files**, save the agreed board as IDF, IDX (unverified), STEP or as a board file, or save the session with its history.

## Box for this board

In PartCraft the panel can make a printable box that fits the board you have open. Open **Box for this board**.

1. Set **Gap round the board**, **Post height**, **Wall**, **Floor**, the **Lid** (a plug lid or a flat one) and **Clearance round a connector**, all in millimeters. An empty post height takes the starting value: 5 mm, or more when a part under the board is taller.
2. Under **Holes that get posts**, tick 2 to 6 drilled holes of 2 mm or more. The four nearest the corners are ticked for you. A board with fewer than 2 such holes gets no posts, and the panel says so.
3. Under **Parts that need an opening**, tick the connectors and anything else that must reach outside. Nothing is ticked for you. Each ticked part gets an opening in the wall nearest to it, as wide and as high as the part plus the clearance. A part farther from every wall than the gap plus 3 mm is named as not at a wall and gets none.
4. Choose **Make the box**. Your part gains one **Box and lid** feature with the posts, one sketch and cut for each opening, and the board with its parts standing on the posts. The lid stands beside the box, ready to print.

One **Undo** takes it all back. Making the box again replaces the box, its openings and the board, together with anything you built on them. The board is in the same part as the box, so it counts in the volume and in an STL: choose **Remove the board** before you print. The box stays, and **Place the board in the part** puts the board back on the posts.

The box is built by the standard kernel: switch Exact Solids off before you make it. Heights come from the board file; a part with no height counts as 2 mm, so give connectors their real height before you trust an opening. The openings are rectangles round the part's courtyard, not the outline of a plug: check that your cable fits.

## Working with the other side

A proposal travels as a file. IDX is unverified: not checked against the IDX specification. Choose **Save as an IDX change (unverified)** on an open proposal and send it; the other side opens it in their panel, where it appears as a proposal from you. Their answer comes back the same way with **Save the answer as IDX (unverified)**. If they only send you their whole board, choose **Compare with a file**: what differs from the agreed board becomes a proposal from them.

The side that proposed a change cannot accept it. If the board changed after a proposal was made, the panel says so and the proposal can no longer be accepted as it is.

## In CadCraft

CadCraft is the electrical side. With the **Board design** add-on on, **Take the board from Board design** starts from its board and **Give the agreed board back** returns the agreed state. **Draw the board** puts the outline, holes, keep-outs and component boxes into your drawing on BOARDLINK layers.

## Good to know

- Component bodies are boxes at the part's height. Where the board gives no height, the body is 2 mm tall: a stand-in, named in the panel. Give parts real heights before you check a fit.
- IDX is unverified: not checked against the IDX specification. The IDF layouts were compared with a public reader that quotes the specification; the IDX files were written without the schema (a paid document we do not hold). Neither was opened in another program. Try a small exchange with the other side's program first, and expect IDX to be refused.
- The STEP file holds the board and the component boxes as exact solids in one part, without an assembly tree or colors.
- Everything stays in this browser; nothing is sent anywhere.

## Heat and the enclosure

1. Open **Heat and heat sink**. Pick a part, give its power, its junction-to-case resistance, the highest junction temperature and the air temperature, then press **Size a heat sink**. The panel shows the resistance the sink must reach, the smallest sink that meets it in the room the part and the lid leave, and the best it found if none meets it. **Use this sink** puts it on the part.
2. **Add this part to the heat list** for every part that makes heat. **Send to the Fields add-on** fills its cooling tool for the board with those parts (switch the Fields add-on on and open its tab once first), or **Save the hand-off file**.
3. Open **Enclosure clearance**. Give the inside height above and below the board, the gaps you want and, if you have them, posts and ribs. **Check the clearance** lists every part with its margin to the lid, the floor and the wall, and names what is too tight. A heat sink you chose counts with its full height.

The sink figures are textbook estimates and can be 30 percent out or more: trust a maker's table measured with your part over them.
