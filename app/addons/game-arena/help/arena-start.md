---
title: Blueprint Arena: play in your own drawing
summary: A first-person arena game for fun. The walls of your drawing are the level; bots fight you in it. Play on the drawing, top-down over it, or in a window; edit the level with CadCraft's own tools; map your match on a new sheet.
section: start
order: 1
keywords: arena, game, fun, shooter, bots, level, demo level, minimap, plan view, sheet, add-on, ARENA, ARENAMAP, ARENATRAIL, ARENASHEET
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then press the **Arena** button in the toolbar, or type {{cmd:ARENA}}.
2. Pick a **mode**, a **level**, the number of bots and the difficulty, and choose **On the drawing** (the game is drawn on a canvas laid exactly over the drawing area) or **In a window**.
3. Press **Play**. Your drawing is the level: its lines, polylines, circles and arcs are the walls. A drawing with no walls gets a demo level drawn into it for you (one {{cmd:UNDO}} takes it out).
4. Click in the picture to look with the mouse. {{ui:Esc}} pauses, and the window comes back with **Resume**.
5. When the match ends, press **Map my match on a sheet**.

## Modes

- **Free for all**: everyone against everyone, bots included; the first to the frag limit wins.
- **Team deathmatch**: you and bots on your side against a team of bots. Your side's shots do not hurt you.
- **Survival**: waves of bots, each a little bigger and tougher; you have three lives. Clear the eighth wave to win.

## Controls

| Key | What it does |
|---|---|
| W A S D | Move |
| Mouse, or Left and Right arrows | Turn and aim |
| Click, or Space | Shoot |
| Right-click, or Z | Scope (the sniper) |
| R | Reload |
| 1 2 3 4 5 6 | Knife, pistol, SMG, rifle, shotgun, sniper; the mouse wheel steps through them |
| G | Throw a grenade |
| Shift | Walk: slower, steadier aim |
| Tab | First person, or the plan laid over your drawing |
| B | Hold for the scoreboard |
| M | Show or hide the minimap |
| P, or Esc | Pause |

In the **plan** view you play top-down on your real drawing: W A S D move along the screen, the mouse says where you face, and you only see what is in your line of sight; the rest of the drawing is dimmed.

## Make your own level

Draw rooms and corridors with ordinary lines, polylines, circles and arcs. The longest side of your walls plays as 60 meters, whatever units the drawing uses. Your edits are picked up when a match starts, so change the drawing and press **New match**.

| Layer | What it is |
|---|---|
| any other | a wall |
| `ARENA-LOW` | cover: it stops you walking, shots and sight pass over it |
| `ARENA-GLASS` | glass: it stops you walking, you see and shoot through it |
| `ARENA-START` | a point: where you begin |
| `ARENA-BOT` | points: where bots may appear |
| `ARENA-HEALTH`, `ARENA-ARMOR`, `ARENA-AMMO` | points: pickups |

A space that walls close in completely is left out of the level, so nobody is put there. Layers that are off or frozen are not walls.

{{cmd:ARENAMAP}} draws a demo level (hall, warehouse or courtyard) into the drawing, so you can see how it is made and change it.

## Your match on paper

- {{cmd:ARENASHEET}}, or **Map my match on a sheet**, adds a new A3 sheet with the plan of the level, every path, your shots, a numbered ring for each frag, the scoreboard, the numbers of the match and the list of frags, and opens it. One {{cmd:UNDO}} takes the sheet away again.
- {{cmd:ARENATRAIL}}, or **Draw my path here**, puts your path, a ring where each of your frags fell and the score into the drawing itself.

## Good to know

This is a game, made for fun and to show what an add-on can do: the bots, weapons, rules and levels are our own. Everything runs in the page and nothing is sent anywhere. The drawing is only changed when you ask, or when you start a game in a drawing with no walls.
