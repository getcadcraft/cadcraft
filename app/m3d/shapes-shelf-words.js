/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-words.js — the words of the House roof shape (0.16 MW.1717). The English stands here until the keys are in
 * lang/en.json (a translator note stands above each); shWord takes the language file's string as soon as it has one, and
 * passes every other key to the language files.
 */
import { t, has, fill } from './i18n.js';

export const SHELF_WORDS = {
  // translator: name of a ready shape: the roof of a small model house
  'sh.shape.house-roof': 'House roof',
  // translator: label of the choice of roof form
  'sh.size.form': 'Roof form',
  // translator: roof forms. Gable: two slopes and two upright end walls
  'sh.choice.gable': 'Gable',
  // translator: hip roof: slopes on all four sides
  'sh.choice.hip': 'Hip',
  // translator: half-hip roof: a gable roof with the top of each end cut back into a small slope
  'sh.choice.halfhip': 'Half-hip',
  // translator: gambrel roof: two slopes on each of the two long sides, the lower one steeper
  'sh.choice.gambrel': 'Gambrel',
  // translator: mansard roof: two slopes on all four sides, the lower one steeper
  'sh.choice.mansard': 'Mansard',
  // translator: shed roof: one single slope
  'sh.choice.shed': 'Shed',
  // translator: outer length of the house walls the roof sits on
  'sh.size.walllength': 'Wall length',
  // translator: outer width of the house walls
  'sh.size.wallwidth': 'Wall width',
  // translator: how far the roof reaches past the walls
  'sh.size.overhang': 'Overhang',
  // translator: slope of a roof in degrees (not the spacing of studs)
  'sh.size.roofpitch': 'Roof pitch',
  // translator: height of the upright edge at the bottom of the roof slopes
  'sh.size.eaves': 'Edge thickness',
  // translator: slope in degrees of the upper part of a gambrel or mansard roof
  'sh.size.upperpitch': 'Upper pitch',
  // translator: where the slope changes, as a share of half the roof width measured from the edge
  'sh.size.breakat': 'Break at',
  // translator: how much of the gable height is cut back into a slope, half-hip roof
  'sh.size.hipped': 'Hipped part',
  // translator: yes/no: a shallow recess under the roof that drops over the walls
  'sh.size.seat': 'Seat for walls',
  'sh.size.seatdepth': 'Seat depth',
  // translator: the extra width of the seat so the roof slides on
  'sh.size.seatclear': 'Seat clearance',
  // translator: lines under the sizes; {x}, {y} and {h} are lengths already written with their unit
  'sh.roof.over': 'Over the eaves: {x} × {y}.',
  'sh.roof.ridge': 'Ridge height: {h}.',
  'sh.roof.pyramid': 'The plan is too short for a ridge: the roof comes to a point.',
  'sh.roof.seat': 'The seat is {x} × {y}, {d} deep.',
  // translator: the seat was switched on and the depth did not fit; {d} is a length with its unit
  'sh.roof.seat.less': 'The seat depth was lowered to {d} so that it stays inside the roof.',
  'sh.roof.bad.upper': 'The upper pitch cannot be steeper than the roof pitch.',
  'sh.roof.bad.rim': 'The seat does not fit: the overhang must be more than half the seat clearance.',
  'sh.roof.bad.deep': 'The seat is too deep: it would break through the roof slope. Use a smaller depth, or more overhang or pitch.',
  // translator: {name} is the size's label; {min} and {max} are whole degrees
  'sh.roof.bad.angle': '{name} goes from {min}° to {max}°.',
  // 0.16 MW.1718: pieces for one's own shapes, so that they fit building bricks
  // translator: name of a ready shape: round holes that building-brick studs go into, used to cut out of another shape
  'sh.shape.stud-holes': 'Stud holes',
  // translator: name of a ready shape: the hollow underside of a building brick, used to cut out of another shape
  'sh.shape.stud-under': 'Brick underside',
  // translator: name of a ready shape: the studs of a building brick without the brick
  'sh.shape.studs-only': 'Studs',
  // translator: how deep the hollow under the brick is
  'sh.size.hollow': 'Hollow depth',
  'sh.piece.holes': 'A cutter: {n} holes, {d} across and {deep} deep. Place it against the flat bottom (or the top, for studs that come from above), then Subtract.',
  'sh.piece.under': 'A cutter: {across} × {along} inside the walls, {deep} deep, wall {wall}. Place it against the flat bottom, then Subtract.',
  'sh.piece.studs': '{n} studs, {d} across. Place them on a flat top, then Union.',
  'sh.stud.made-pieces': '{across} × {along} studs',
  // translator: status line after Group, when one of the selected shapes was a cutter
  'sh.cut.done': 'Grouped: the cutter was cut out.',

  // 0.16 MW.1719: the egg as a shell and as two halves
  // translator: choice: what the egg is made as
  'sh.size.eggmake': 'Made',
  // translator: the egg in one piece
  'sh.choice.whole': 'Whole',
  // translator: the egg cut into a top and a bottom part that fit together
  'sh.choice.halves': 'Two halves',
  // translator: yes/no: an empty shell instead of a solid
  'sh.size.egghollow': 'Hollow',
  // translator: where the egg is cut in two, as a share of its height; "auto" is at its widest
  'sh.size.splitheight': 'Split height',
  // translator: how the two halves hold together
  'sh.size.eggjoint': 'Joint',
  // translator: one part slides into the other and stays by friction
  'sh.choice.slipfit': 'Slip fit',
  // translator: a small rounded ridge clicks into a groove
  'sh.choice.clickbead': 'Click bead',
  // translator: screw thread
  'sh.choice.thread': 'Thread',
  // translator: the gap left between the two parts so they fit, on each side
  'sh.size.eggclear': 'Clearance',
  // translator: the shape of the line where the two halves meet
  'sh.size.eggedge': 'Edge',
  'sh.choice.straightedge': 'Straight',
  // translator: a zigzag line, like a broken eggshell
  'sh.choice.cracked': 'Cracked',
  // translator: height of the zigzag from the bottom of a tooth to its point
  'sh.size.toothdepth': 'Tooth depth',
  // translator: yes/no: the bottom is cut flat so the egg stands
  'sh.size.flatbase': 'Flat base',
  // translator: width of the flat bottom, as a share of the widest width of the egg
  'sh.size.basewidth': 'Base width',
  // translator: yes/no: a small round hole through the top, to thread a string
  'sh.size.stringhole': 'String hole',
  'sh.size.holediameter': 'Hole diameter',
  // translator: lines under the sizes of the egg made as two halves
  'sh.egg.halves': 'Two halves side by side, open side up: the bottom half on the left, the top half turned upside down on the right.',
  // translator: {d} is a length with its unit
  'sh.egg.flats': 'Each half stands on a flat; the one on the top half is {d} across, so it prints without support.',
  'sh.egg.points': 'The halves stand on their rounded ends. Turn on Flat base so they print without support.',
  'sh.egg.joint.slipfit': 'The collar of the bottom half slides into the recess of the top half.',
  'sh.egg.joint.clickbead': 'A bead on the collar clicks into a groove in the top half.',
  'sh.egg.slits': 'The collar has three slits so that it can flex.',
  // translator: {p} is a length with its unit, the distance from one ridge of the thread to the next
  'sh.egg.joint.thread': 'Screw the top on 1.5 turns. Thread pitch: {p}.',
  'sh.egg.bad.wall': 'The wall is more than a third of the radius. Use a radius of at least {size}, or a thinner wall.',
  'sh.egg.bad.hole': 'The string hole is too wide for this egg. Use a radius of at least {size}, or a smaller hole.',
  'sh.egg.bad.basehole': 'The flat base is narrower than the string hole. Use a wider base or a smaller hole.',
  // translator: {size} is a length with its unit
  'sh.egg.bad.small': 'This egg is too small for the joint. Use a height of at least {size}, keeping the same proportions.',
  'sh.egg.bad.nofit': 'These sizes leave no room for the joint. Use a thinner wall.',
  // translator: {low} and {high} are percentages
  'sh.egg.bad.split': 'The rim there is too narrow for the collar. Use a split height from {low} % to {high} %.',
  'sh.egg.bad.threadcrack': 'A thread needs a round, straight edge. Choose a straight edge, or a slip fit or click bead for a cracked one.',

  // translator: status line while the pitch handle at the ridge is dragged
  'sh.roof.handle': 'Drag to change the pitch. Esc cancels.',
};

export const shWord = (key, vars = {}) => (has(key) || SHELF_WORDS[key] === undefined ? t(key, vars) : fill(SHELF_WORDS[key], vars));

/** The words for what a shape refuses: a house roof's code, or the egg's {code, size | low, high}; `len` writes a length. */
export const problemWords = (bad, len) => (typeof bad === 'string' ? shWord('sh.roof.bad.' + bad)
  : shWord('sh.egg.bad.' + (bad.code === 'small' && !bad.size ? 'nofit' : bad.code), { ...bad, ...(bad.size ? { size: len(bad.size) } : {}) }));
