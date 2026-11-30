---
title: Fiber networks: the whole network over a map
summary: Keep the whole fiber network as nodes and cables with positions, and trace each home to the office with the loss of its path.
section: tasks
order: 20
keywords: fiber, network list, map, backbone, feeder, distribution, drop, home, GeoJSON, PON, loss class, splitter
---

## What you'll do

1. Open the **Fiber networks** tab and the **Inventory over a map** section. Press **Load an example network** to see an office, a hub, two splitter cabinets, closures and eight homes.
2. Under **Nodes**, add each place with its kind and its latitude and longitude. A splitter needs its number of ways; a home can stand for several premises.
3. Under **Cables**, join two nodes with a cable, its layer (backbone, feeder, distribution or drop) and its fibers. A cable's length is measured on the map between its two places, with the slack you give.
4. Pick the loss class of the path. Each home is traced through the cheapest chain of cables to an office, and the list shows its distance, the closures and splitters on the way, its loss and its margin.

## Maps and files

- The network is drawn on its own, with north up and a scale bar. **Show a GeoJSON behind it** draws your own lines and areas behind it.
- **Save GeoJSON** and **Open GeoJSON as the network** carry nodes (points) and cables (line strings) to and from other programs.
- **Save the lists** writes the nodes, cables and homes as CSV; **Draw the map** puts the network into a CadCraft drawing on the FIBER-MAP layers.

A planning aid: measure the built link. Distances are geodesics on the WGS84 ellipsoid; the loss figures are those of the link figures above, with a closure counted as one splice.
