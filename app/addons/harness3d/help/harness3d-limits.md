---
title: Harness in 3-D: what it does not do
summary: What the Harness in 3-D add-on does not cover yet and what its lengths rest on.
section: reference
order: 90
keywords: limits, not built, boxes, bend radius, trunk, branch, clip
---

## What the lengths rest on

Bodies are boxes or grid cells, so a length is never short of the model, and a curved part is as large as its boxes. Clearance, slack, allowance and the bend rule are your own planning figures; no standard was read.

## Not built yet

- **Branching harnesses.** Wires between the same two connectors are routed as one bundle; shared trunks are not worked out.
- **Clicking in CadCraft.** Points and clips are placed by their numbers there. In PartCraft and ModelCraft you can click them, but not drag them: press **Move** and click again.
- **Curved faces.** A clip on a curved face stands on the flat piece you clicked, and the part is still a box to the router, so the clip may be moved out or the route may leave a gap. A finer cell size helps.
- **Clips that move with a joint**, and very many points on one bundle (not tried beyond a handful).
- **A file of their own** for points and clips. They are kept with the add-on's state in this browser.
- **Your own clip sizes.** The panel offers 5, 8, 10, 13, 16, 20, 25 and 32 mm.
- **Hangers** for building pipes.
- **Splice and device detail.** A splice or device has no size in the model: it does not change the bundle's diameter or path, and no extra strip length is added at a splice. No part data (ratings, sleeves) is kept.
- **Bend stiffness.** A bend is a corner with the radius you give; stiffness is not modeled. A tight turn is opened out only by moving corners, so a turn that needs a different way round is reported instead.
- **Twisting and folding.** A ribbon cable or strip is not twisted between faces and is not creased to turn a corner; away from any face a turn out of its plane is reported as sideways.
- **Band joints.** A band is drawn as flat pieces that are not trimmed to each other at a corner.
- **The open model in CadCraft and ModelCraft.** It is read from a file there.
- **SuperCad Studio.** Built for CadCraft, PartCraft and ModelCraft.
- **Other languages.** English only.
