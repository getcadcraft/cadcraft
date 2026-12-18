---
title: Vib-Line: a rhythm game on one line
summary: A game for fun. Tap the matching arrow as each shape reaches the character, to our own songs or your own music file, then draw the run you played into your drawing.
section: start
order: 1
keywords: vib-line, vibline, rhythm, music, game, fun, beat, song, add-on, VIBLINE, VIBPATH
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then press the **Vib-Line** button in the toolbar, or type {{cmd:VIBLINE}}.
2. Choose **Classic** or **Thread**, then pick a song or **Play your own music file**.
3. Tap the matching arrow once as each shape reaches the character. Do not hold it.
4. When the song ends, press **Draw my run into the drawing**.

## Controls

| Key | Classic | Thread |
|---|---|---|
| Up or Space | Hop the block | Jump the thorn |
| Down | Crawl under the wave | Duck the beam |
| Right | Leap the pit | Dash over the gap |
| Left | Roll round the loop | Twirl through the loop |
| Esc | Stop the song | Stop the song |

The four buttons under the game do the same with a mouse or a finger.

## Classic

A white line on black. Two shapes stuck together need both keys at about the same moment. You start as a Heron; three misses shrink you one step (Comet Heron, Heron, Hopper, then a scribble, which ends the run). Sixteen clean shapes in a row grows you back.

## Thread

Tuft the fox runs a thread on drafting paper, one shape at a time. Three slips unravel one shape; sixteen clean knots climb back.

## Your run in the drawing

{{cmd:VIBPATH}} writes the line you played as polylines: green shapes you cleared, red ones you missed, on the layers `VIBLINE-LINE`, `VIBLINE-HELD` and `VIBLINE-MISSED`, with the song and score under it. One {{cmd:UNDO}} takes it out.

If hits register early or late, move the **Timing offset** slider.
