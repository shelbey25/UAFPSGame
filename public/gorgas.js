// Amelia Gayle Gorgas Library, floor by floor, written down with the help of blueprint.js. Here u runs east and v
// runs south toward the Quad.
//
// The massing follows the landmark model, floor 1 follows the library's public plan and the rooms are
// arranged after photographs. Upper floors and sizes are interpretations.
import { blueprint, cut, open, point, sash, sides, span, survey, thick, thin } from './blueprint.js'

export const id = 130596789
export const name = 'Gorgas Library'
export const levels = [
  { name: 'BASEMENT', y: -3.15, ceiling: -0.35 },
  { name: 'FLOOR 1', y: 0, ceiling: 3.15 },
  { name: 'FLOOR 2', y: 3.65, ceiling: 8.2 },
  { name: 'FLOOR 3', y: 9.2, ceiling: 13.7 },
]
export const roof = 14.3
const plan = blueprint({ levels, roof })
export const { parts, panes, openings, lamps, furniture, finishes, wells } = plan
const { solid, wall, pane, facade, inside, door, core, glazed, stairwell, room, lamp, put, shelf } = plan

// ---- Outside walls ---------------------------------------------------------------------------------------
export const wing = { w: { v0: -22, v1: 17.58 }, e: { v0: -16, v1: 17.58 } }
const near = 22.6,
  far = 39.33,
  arcade = -23.2,
  back = -26.7
const street = [0.62, 2.82] // Sill and head of the ground floor windows
for (const s of sides) {
  const { v0, v1 } = s < 0 ? wing.w : wing.e,
    mid = s * 31.2
  const [l, r] = s < 0 ? [-far, -23.08] : [23.08, far],
    [bl, br] = s < 0 ? [-far, -near] : [near, far]
  const five = (gap, w, y0, y1) => [-2, -1, 0, 1, 2].map((i) => sash(mid + gap * i, w, y0, y1))
  facade('base', 'u', v1, 1, l, r, 1, five(3.05, 1.33, ...street))
  facade('brick', 'u', v1, 1, l, r, 2, five(3.05, 1.64, 3.925, 7.455))
  facade('brick', 'u', v1, 1, l, r, 3, five(3.05, 1.64, 9.885, 13.415))
  facade('brick', 'u', v0, -1, bl, br, 1, five(3.03, 1.33, ...street))
  facade('brick', 'u', v0, -1, bl, br, 2, five(3.03, 1.47, 4.16, 7.16))
  facade('brick', 'u', v0, -1, bl, br, 3, five(3.03, 1.47, 10.15, 13.15))
  // The Little Round House stands against the west wall, so two of the street level bays are blind there.
  const eight = span(s < 0 ? 9 : 8, (j) => v0 + 2 + 4.1 * j)
  facade(
    'brick',
    'v',
    s * far,
    s,
    v0 + thick,
    v1 - thick,
    1,
    eight.filter((v) => s > 0 || v < -9 || v > 0).map((v) => sash(v, 1.33, ...street)),
  )
  facade(
    'brick',
    'v',
    s * far,
    s,
    v0 + thick,
    v1 - thick,
    2,
    eight.map((v) => sash(v, 1.55, 4.1, 7.3)),
  )
  facade(
    'brick',
    'v',
    s * far,
    s,
    v0 + thick,
    v1 - thick,
    3,
    eight.map((v) => sash(v, 1.55, 10, 13.2)),
  )
  // Carry the connector fronts past the returning walls, so no inside corner is left open.
  const [cl, cr] = s < 0 ? [-23.08 - thick, -13.9 + thick] : [13.9 - thick, 23.08 + thick]
  const three = (w, y0, y1) => [0, 1, 2].map((i) => sash(s * (15.5 + 2.86 * i), w, y0, y1))
  facade('base', 'u', 15.5, 1, cl, cr, 1, three(1.33, ...street))
  facade('brick', 'u', 15.5, 1, cl, cr, 2, three(1.53, 4.07, 7.19))
  facade('brick', 'u', 15.5, 1, cl, cr, 3, three(1.54, 10.12, 13.02))
  for (const level of [1, 2, 3]) {
    const look = level === 1 ? 'base' : 'brick'
    facade(look, 'v', s * 23.08, -s, 15.5, v1 - thick, level)
    // Side doors open onto the footpaths either side of the grand stair.
    facade('stone', 'v', s * 13.9, s, 15.5, 21.62 - thick, level, [
      [open(19.1, 1.4, 0, 2.35), sash(18.57, 1.6, 4.35, 7.35), sash(18.57, 1.6, 9.9, 12.9)][level - 1],
    ])
    facade('brick', 'v', s * near, s, level === 1 ? arcade + thick : back + thick, v0, level)
  }
  // Emergency exits from the corner stairs into the arcade
  facade('brick', 'u', arcade, -1, s < 0 ? -near : 3.3, s < 0 ? -3.3 : near, 1, [
    ...[6.7, 9.9, 13.2].map((u) => sash(s * u, 1.4, 0.7, 2.84)),
    open(s * 17.15, 1.4, 0, 2.3),
  ])
}
for (const [level, y0, y1] of [
  [2, 4.5, 7.6],
  [3, 9.95, 13.05],
])
  facade(
    'brick',
    'u',
    back,
    -1,
    -near,
    near,
    level,
    span(7, (i) => sash(6.3 * (i - 3), 1.9, y0, y1)),
  )
facade('stone', 'u', 21.62, 1, -13.9, 13.9, 1)
facade('stone', 'u', 21.62, 1, -13.9, 13.9, 2, [
  open(0, 2.34, 3.65, 6.8),
  ...[3.2, 6.3, 9.4].flatMap((u) => sides.map((s) => sash(s * u, 1.7, 3.95, 7.5))),
])
facade('stone', 'u', 21.62, 1, -13.9, 13.9, 3, [
  ...[3.2, 6.3, 9.4].flatMap((u) => sides.map((s) => sash(s * u, 1.61, 9.75, 12.6))),
])
// The closed stacks above floor 3. Their windows break like the others, but nobody can get in.
facade(
  'brick',
  'u',
  back,
  -1,
  -22.4,
  22.4,
  4,
  span(7, (i) => sash(6.3 * (i - 3), 1.9, 15.6, 18.7)),
  roof,
  22.15,
)
solid('mass', -22.4, 22.4, -24.8, 10.7, roof, 22.15, 4)
solid('mass', -22.4, 22.4, back + thick, -24.8, 21.8, 22.15, 4)
for (const s of sides)
  solid('brick', ...(s < 0 ? [-22.4, -22.04] : [22.04, 22.4]), back + thick, -24.8, roof, 21.8, 4)
solid('mass', -13.9, 13.9, 10.7, 21.62, roof, 20.6, 4)
solid('mass', -14.03, 14.03, 21.62, 26.89, 14.44, 20.6, 4)
for (const s of sides) {
  const { v0, v1 } = s < 0 ? wing.w : wing.e
  solid('mass', ...(s < 0 ? [-far, -23.08] : [23.08, far]), v0, v1, roof, 17.4, 4)
  solid('mass', ...(s < 0 ? [-13.93, -12.55] : [12.55, 13.93]), 21.62, 26.77, 3.65, 14.44, 2)
}
// Portico columns, the landing and the grand stair up from the Quad.
for (let j = -3.5; j <= 3.5; j++)
  solid('mass', 3.13 * j - 0.56, 3.13 * j + 0.56, 25.23, 26.35, 3.65, 14.44, 2)
export const steps = { from: 26.82, count: 24, run: 12.6 / 24, half: 11.91 }
solid('step', -14, 14, 21.62, steps.from, 0, 3.65, 2)
for (let i = 0; i < steps.count; i++)
  solid(
    'step',
    -steps.half,
    steps.half,
    steps.from + i * steps.run,
    steps.from + (i + 1) * steps.run,
    0,
    3.65 * (1 - i / steps.count),
    2,
  )
// Square limestone piers carry the upper floors over a covered arcade on Capstone Drive.
export const piers = span(8, (i) => 6.3 * (i - 3.5))
for (const u of piers) solid('mass', u - 0.31, u + 0.31, back, back + 0.62, 0, 3.15, 1)
// A bank of glass doors. The middle pair is propped open.
wall('stone', 'u', arcade, arcade + thick, -3.3, 3.3, 0, 3.65, 1, [open(0, 6.24, 0, 2.62)])
for (const s of sides) {
  for (const u of [1.56, 2.56]) {
    pane('door', 'u', arcade + 0.18, s * u, 0.96, 0.1, 2.5, -1, 1)
    solid('kick', s * u - 0.5, s * u + 0.5, arcade + 0.13, arcade + 0.23, 0, 0.1, 1)
  }
  pane('door', 'v', s * 1.03, arcade + 0.86, 0.92, 0.1, 2.5, s, 1)
  solid('kick', s * 1.03 - 0.05, s * 1.03 + 0.05, arcade + 0.4, arcade + 1.32, 0, 0.1, 1)
}

// ---- Stairwells ------------------------------------------------------------------------------------------
// Two flank the Quad entrance and two stand in the street corners.
export const flights = [
  { treads: 9, turns: 1 },
  { treads: 10, turns: 1 },
  { treads: 8, turns: 2 },
]
for (const spec of [
  { e: 2.55, m: 8.2, v0: 11.1 },
  { e: -2.55, m: -8.2, v0: 11.1 },
  { e: 16.4, m: 22.24, v0: -22.84 },
  { e: -16.4, m: -22.24, v0: -22.84 },
]) {
  const { id, e, m, dir, v0, v1 } = stairwell(spec, flights),
    low = levels[0].y,
    top = levels[3].ceiling
  const block = (a, b, c, d, y0, level) => solid('well', Math.min(a, b), Math.max(a, b), c, d, y0, top, level)
  // The corner ones have the outside walls for company.
  if (id < 2) {
    block(m, m + dir * thin, v0 - thin, v1 + thin, low, 0)
    block(e, m, v0 - thin, v0, low, 0)
  } else block(e, m, v0 - thin, v0, levels[2].y, 2)
  block(e, m, v1, v1 + thin, low, 0)
}

// ---- Floors and ceilings ---------------------------------------------------------------------------------
export const zones = {
  main: [-near + thick, near - thick, arcade + thick, 15.5 - thick],
  over: [-near + thick, near - thick, back + thick, 15.5 - thick],
  west: [-far + thick, -near + thick, wing.w.v0 + thick, 15.5 - thick],
  east: [near - thick, far - thick, wing.e.v0 + thick, 15.5 - thick],
  westEnd: [-far + thick, -23.08 - thick, 15.5 - thick, wing.w.v1 - thick],
  eastEnd: [23.08 + thick, far - thick, 15.5 - thick, wing.e.v1 - thick],
  front: [-13.9 + thick, 13.9 - thick, 15.5 - thick, 21.62 - thick],
}
const { main, over } = zones,
  ends = [zones.west, zones.east, zones.westEnd, zones.eastEnd, zones.front]
export const cellar = [
  [main[0], main[1], main[2], 10.9],
  [-8.4, 8.4, 10.9, 14.32],
]
// Outline of the hole in the ground above it
export const pit = [
  [main[0], main[2]],
  [main[1], main[2]],
  [main[1], 10.9],
  [8.4, 10.9],
  [8.4, 14.32],
  [-8.4, 14.32],
  [-8.4, 10.9],
  [main[0], 10.9],
]
export const footprints = [cellar, [main, ...ends], [over, ...ends], [over, ...ends]]
const shafts = wells.map((w) => [w.u0, w.u1, w.v0, w.v1])
for (const [u0, u1, v0, v1] of cut(main, shafts)) solid('slab', u0, u1, v0, v1, -0.35, 0, 1)
for (const k of [2, 3])
  for (const area of footprints[k])
    for (const [u0, u1, v0, v1] of cut(area, shafts))
      solid('slab', u0, u1, v0, v1, levels[k - 1].ceiling, levels[k].y, k)
solid('slab', -near, near, back, over[2], levels[1].ceiling, levels[2].y, 2)
for (const [u0, u1, v0, v1] of footprints[3]) solid('slab', u0, u1, v0, v1, levels[3].ceiling, roof, 4)
{
  const [[u0, u1, v0, v1], [a, b, , d]] = cellar,
    lo = levels[0].y - 0.3
  solid('dug', u0 - 0.4, u0, v0 - 0.4, v1 + 0.4, lo, -0.35, 0)
  solid('dug', u1, u1 + 0.4, v0 - 0.4, v1 + 0.4, lo, -0.35, 0)
  solid('dug', u0, u1, v0 - 0.4, v0, lo, -0.35, 0)
  solid('dug', u0, a, v1, v1 + 0.4, lo, -0.35, 0)
  solid('dug', b, u1, v1, v1 + 0.4, lo, -0.35, 0)
  solid('dug', a - 0.4, a, v1 + 0.4, d + 0.4, lo, -0.35, 0)
  solid('dug', b, b + 0.4, v1 + 0.4, d + 0.4, lo, -0.35, 0)
  solid('dug', a, b, d, d + 0.4, lo, -0.35, 0)
}

// ---- Partitions, cores and columns -----------------------------------------------------------------------
// Between the central block and the wings
const seam = [
  [near - thick, near, wing.e.v0],
  [-near, -near + thick, wing.w.v0],
]
const passages = [
  ,
  [
    [door(1, 8.6), door(1, -5.8)],
    [door(1, 10.7, 5, 2.75), door(1, -8.4, 8, 2.75)],
  ],
  [
    [door(2, 11.4), door(2, -7.4)],
    [door(2, 9.4, 3.2, 3), door(2, -9.6, 5, 3)],
  ],
  [
    [door(3, 9.4, 3, 2.7), door(3, -9.6, 3, 2.7)],
    [door(3, 9.4, 3, 2.7), door(3, -9.6, 3, 2.7)],
  ],
]
for (const level of [1, 2, 3])
  for (const [i, [n0, n1, from]] of seam.entries()) inside(level, 'v', n0, n1, from, 15.5, passages[level][i])
// Floor 1: elevators and staff rooms east of the hall, café and restrooms west of it, as on the floor plan
core(1, 4.8, 15.3, -4.6, 2.8)
core(1, -10, -4.8, -5, 2.9)
inside(1, 'v', -10, -9.8, 2.9, 7.4)
for (const s of sides) core(1, ...(s < 0 ? [-13.54, -2.35] : [2.35, 13.54]), 14.32, 17.7)
core(1, -13.54, 13.54, 20.5, 21.26)
// The enclosed computer classroom
inside(1, 'u', -2.6, -2.4, -22.24, -14.5)
inside(1, 'u', 6.4, 6.6, -22.24, -14.5)
glazed(1, 'v', -14.5, -2.4, 6.4, [5])
// Digital Humanities Center
glazed(1, 'v', 15.2, -19.62, -7.2, [-9.4])
inside(1, 'u', -7.2, -7, 15.15, 22.24)
inside(1, 'u', -19.82, -19.62, 15.15, 16.2)
// Upper floors and cellar
for (const level of [2, 3])
  for (const s of sides) core(level, ...(s < 0 ? [-10.2, -4.8] : [4.8, 10.2]), -4.6, 2.8)
core(0, 4.6, 8, -3.6, 1.2)
for (const s of sides)
  inside(2, 'u', 14.94, 15.14, ...(s < 0 ? [-13.9, -8.4] : [8.4, 13.9]), [door(2, s * 10.9, 2.4, 2.8)])
// A folding partition, half open, divides the two classrooms.
inside(2, 'u', 0.9, 1.1, near, 38.97, [open(28.6, 6.4, 3.65, 6.75)])
export const columns = []
const column = (u, v, from, to) => {
  columns.push({ u, v, from, to })
  for (let k = from; k <= to; k++)
    solid('column', u - 0.3, u + 0.3, v - 0.3, v + 0.3, levels[k].y, levels[k].ceiling, k)
}
for (const s of sides) {
  for (const u of [3.15, 9.45, 15.75]) for (const v of [-18.6, -12.9, -7.2]) column(s * u, v, 0, 3)
  column(s * 15.75, 8.4, 0, 3)
  for (const v of s < 0 ? [-14.6, -7.4, -0.2, 7] : [-9.3, -2.1, 5.1, 12.3]) {
    column(s * 31.2, v, 1, 1)
    column(s * 31.2, v, 3, 3)
    if (s < 0) column(s * 31.2, v, 2, 2)
  }
}

// ---- Rooms: floor and ceiling finishes. Earlier rooms are cut out of the later, larger ones. --------------
room(0, 'Stacks', 'polished', 'painted', ...cellar)
room(
  1,
  'Hall',
  'terrazzo',
  'grid',
  [-4.6, 4.6, -22.84, 10.9],
  [-2.35, 2.35, 10.9, 17.7],
  [-13.54, 13.54, 17.7, 20.5],
)
room(1, 'Java City', 'terrazzo', 'grid', [-10, -4.6, 2.9, 7.6])
room(1, 'Computer classroom', 'navy', 'grid', [-22.24, -14.5, -2.4, 6.4])
room(1, 'Digital Humanities', 'navy', 'grid', [15.2, 22.24, -19.62, -7.2])
room(1, 'Computer lab', 'carpet', 'grid', zones.west, zones.westEnd)
room(1, 'Music Library', 'wine', 'grid', zones.east, zones.eastEnd)
room(1, 'Commons', 'carpet', 'grid', main, zones.front)
room(2, 'Entrance hall', 'marble', 'plain', [-13.54, 13.54, 14.32, 21.26], [-2.35, 2.35, 10.9, 14.32])
room(2, 'Classrooms', 'navy', 'grid', zones.east, zones.eastEnd)
room(2, 'Learning commons', 'carpet', 'grid', zones.west, zones.westEnd)
room(2, 'Reading room', 'wood', 'grid', over)
room(3, 'Quiet study', 'carpet', 'grid', zones.west, zones.westEnd)
room(3, 'Special collections', 'wine', 'grid', zones.east, zones.eastEnd)
room(3, 'Stacks', 'navy', 'grid', over, zones.front)

// ---- Lamps -----------------------------------------------------------------------------------------------
// Cellar: single tubes down the aisles, a third of them long dead
for (let k = -10; k <= 10; k++) {
  const u = 2.1 * k,
    corner = Math.abs(k) > 7
  const rows = [
    ...(corner ? [-15.8, -9.4] : [-19.2, -14.1, -9]),
    ...(k === 3 || k === -2 ? [] : [-1.9, 2.5]),
    ...(k > 4 ? [8.1] : []),
  ]
  for (const [j, v] of rows.entries())
    lamp('tube', 0, u, v, {
      turn: 1,
      dead: (k * 5 + j * 7 + 90) % 3 === 1,
      flicker: (k === 1 && j === 1) || (k === -6 && j === 3),
    })
}
for (const u of [-18.9, -10.5, -1.05, 11.55, 18.9]) lamp('tube', 0, u, -5.3, { dead: u === 11.55 })
for (const [u, v, dead] of [
  [-4.2, 0.2],
  [-19, 7.6, 1],
  [-14.2, 7.6],
  [-9, 7.2],
  [-3.4, 7.6, 1],
  [3.2, 7.6],
  [0, 12.6],
])
  lamp('tube', 0, u, v, { dead: !!dead, flicker: u === -4.2 })
// Floor 1: square panels, with long hanging strips over the rows of computers
for (const u of [1.575, 6.3, 12.6])
  for (const s of sides)
    for (const v of [-21, -15.75, -10.05]) lamp('panel', 1, s * u, v, { dead: s * u === 12.6 && v === -21 })
for (const v of [-4.4, 1.2, 7.4, 13.6]) for (const s of sides) lamp('panel', 1, s * 1.1, v, { power: 0.8 })
for (const u of [-11, -5.2, 5.2, 11]) lamp('panel', 1, u, 19.1, { power: 0.8 })
for (const u of [11.4, 18.9])
  for (const v of [5.3, 11.4])
    for (const s of sides) if (s > 0 || v > 9 || u < 14) lamp('panel', 1, s * u, v, { power: 0.8 })
lamp('panel', 1, 18.8, -2.2, { power: 0.7 })
lamp('panel', 1, 18.8, -5.8, { power: 0.7 })
for (const v of [-17.6, -13.4, -9.4])
  for (const u of [17.6, 20.6]) lamp('panel', 1, u, v, { power: 0.75, dead: v === -13.4 && u > 18 })
for (const v of [0, 4]) for (const u of [-19.8, -16.8]) lamp('panel', 1, u, v, { power: 0.8 })
for (const v of [-15.75, -10.05])
  for (const u of [-20.4, -18, -15.6, -13.2]) lamp('strip', 1, u, v, { power: 0.8 })
for (const v of [-18.6, -11, 11.4])
  for (const u of [-36.6, -34.2, -28.2, -25.8])
    lamp('strip', 1, u, v, { power: 0.85, dead: v === -11 && u === -36.6 })
for (const u of [-35.4, -31.2, -27]) for (const v of [-3.6, 3.4]) lamp('panel', 1, u, v)
for (const u of [26.8, 31.2, 35.4])
  for (const v of [-12.6, -5.7, 1.5, 8.7, 14.4])
    lamp('panel', 1, u, v, { power: 0.85, dead: u > 32 && v === -5.7 })
for (const u of [-7.4, -5.6]) lamp('can', 1, u, 5, { power: 0.7 })
// Floor 2: globes over the reading tables and in the entrance hall, downlights in the classrooms
for (const u of [0, 6.3, 12.6, 18.9])
  for (const s of u ? sides : [1])
    for (const v of [-22.4, -15.7, -10])
      if (u < 15 || v > -22) lamp('globe', 2, s * u, v, { dead: s * u === -12.6 && v === -10 })
for (const u of [-5.6, 5.6]) lamp('globe', 2, u, 18, { power: 1.1 })
for (const u of [-11, 0, 11]) lamp('globe', 2, u, 18, { power: 0.9 })
for (const s of sides) {
  for (const u of [12.6, 18.9]) for (const v of [-1.2, 4.4, 12.2]) lamp('globe', 2, s * u, v, { power: 0.85 })
  lamp('globe', 2, s * 2.4, -1, { power: 0.8 })
  lamp('globe', 2, s * 2.4, 6.8, { power: 0.8 })
}
for (const u of [25.4, 29.2, 33, 36.8])
  for (const v of [-13.2, -9.6, -6, -2.4, 3.4, 7, 10.6, 14.2])
    lamp('can', 2, u, v, { power: 0.62, dead: (u === 33 && v === -9.6) || (u === 25.4 && v === 14.2) })
for (const v of [-18.6, -11, 11.4])
  for (const u of [-36.6, -34.2, -28.2, -25.8]) lamp('strip', 2, u, v, { y: 6.9 })
for (const u of [-35.4, -27]) for (const v of [-3.6, 3.4]) lamp('globe', 2, u, v)
// Floor 3: hanging strips across the stacks
for (const [j, v] of [-20.05, -14.3, -8.6].entries())
  for (let i = -3; i <= 3; i++)
    lamp('strip', 3, 6.2 * i, !j && Math.abs(i) > 2 ? -20.6 : v, {
      y: 12.5,
      power: 0.9,
      dead: (i + 3) * 3 + j === 7 || (i === 2 && j === 2),
    })
for (const u of [-16, 16]) for (const v of [-1.4, 5.4, 11.6]) lamp('strip', 3, u, v, { y: 12.5, power: 0.9 })
for (const u of [-10.6, 0, 10.6]) lamp('globe', 3, u, 18, { power: 0.9 })
for (const v of [0, 7]) lamp('strip', 3, 0, v, { y: 12.5, power: 0.8 })
for (const u of [-34.6, -26.6])
  for (const v of [-12.4, -5.6, 1.6, 8.8, 14])
    lamp('strip', 3, u, v, { y: 12.5, power: 0.85, dead: u < -30 && v === 1.6 })
for (const u of [26.6, 34.6])
  for (const v of [-14, -9, -2, 5.2, 12.6]) lamp('strip', 3, u, v, { y: 12.5, power: 0.85 })
// Stairs, exits and the arcade
for (const { e, m, dir, v0, v1, id } of wells) {
  const u = m - dir * 0.075
  for (const [i, y] of [-0.05, 3.4, 6.7, 9.6].entries())
    lamp('sconce', Math.min(i, 2), u, (v0 + v1) / 2, {
      turn: 1,
      y,
      power: i ? 0.8 : 0.55,
      dead: id === 3 && i === 1,
    })
  for (const [k, { y }] of levels.entries())
    lamp('exit', k, e - dir * (thin + 0.045), (v0 + v1) / 2, { turn: 1, y: y + 2.66 })
}
lamp('exit', 2, 0, 21.2, { y: 3.65 + 3.5 })
lamp('exit', 1, 0, -22.78, { y: 2.92 })
for (const s of sides) {
  lamp('exit', 1, s * 13.48, 19.1, { turn: 1, y: 2.66 })
  lamp('exit', 1, s * 17.15, -22.78, { y: 2.6 })
}
export const outdoors = lamps.length
for (let i = -3; i <= 3; i++) lamp('soffit', 1, 6.3 * i, -24.9)
for (const [i, l] of lamps.entries()) l.id = panes.length + i
export const breakables = panes.length + lamps.length

// ---- Furniture -------------------------------------------------------------------------------------------
// Cellar: twenty ranges of steel shelving, split by a cross aisle
for (let k = -10; k < 10; k++) {
  const u = 2.1 * (k + 0.5),
    a = Math.abs(u)
  shelf(0, u, a > 16 ? -18.1 : a > 15 ? -18.95 : -21.1, -6.4)
  if (![5.25, 7.35, -3.15, -5.25].includes(+u.toFixed(2))) shelf(0, u, -4.2, 4.3)
  if (u > 11) shelf(0, u, 5.8, 10.3)
}
put('oak', 0, -4.2, -1.9, 0)
put('oak', 0, -4.2, 2.3, 0)
for (const u of [-6.7, -5.6, -4.5, 4.5, 5.6, 6.7]) put('catalogue', 0, u, 10.62, 2)
for (const [u, v, t] of [
  [-1.7, 6, 1],
  [3.4, 5.6, 0],
  [8.8, 9.9, 1],
  [-11.55, -6.13, 0],
  [13.65, -4.47, 0],
  [-11.8, 5.9, 1],
])
  put('truck', 0, u, v, t)
for (const [u, v, t] of [
  [-21.6, 6, 1],
  [-21.6, 7.1, 1],
  [-21.6, 9.8, 0],
  [-20.6, 10.4, 0],
  [-17.2, 10.45, 0],
  [21.75, -5.3, 1],
  [-14.1, 10.45, 0],
])
  put('crates', 0, u, v, t)
put('carrel', 0, -18.3, 5.4, 0, 2)
put('oak', 0, -13.6, 7.6, 1)
put('oak', 0, -9.6, 6.6, 1)
// Floor 1 commons: rows of computers and clusters of tub chairs in the open middle
for (const v of [-15.75, -10.05]) put('station', 1, -16.8, v, 0, 7)
const cluster = (level, u, v, spin = 0) => {
  put('low', level, u, v)
  for (let i = 0; i < 4; i++) {
    const t = (i + spin) % 4
    put('tub', level, u + [0, 1.12, 0, -1.12][t], v + [1.12, 0, -1.12, 0][t], [2, 3, 0, 1][t] + 0)
  }
}
cluster(1, -6.3, -12.9)
cluster(1, -6.3, -19)
cluster(1, 6.3, -15.9)
cluster(1, 11.9, -10.05)
cluster(1, 11.9, -15.9)
put('couch', 1, 6.3, -10.2, 0)
put('couch', 1, 6.3, -20.6, 2)
put('counter', 1, -6.7, -8.3, 0, 3, { desk: true })
put('counter', 1, -5.3, -6.65, 1, 2, { desk: true })
put('printer', 1, 13.9, -5.05, 2)
put('printer', 1, 12.9, -5.05, 2)
put('counter', 1, -5.4, 4.9, 1, 3, { cafe: true })
put('counter', 1, -7.5, 7.04, 0, 2, { cafe: true })
put('station', 1, -18.5, 0.6, 0, 3)
put('station', 1, -18.5, 3.9, 0, 3)
put('oak', 1, 19, -15.6, 1)
put('oak', 1, 19, -11, 1)
put('couch', 1, 11.6, 4, 0)
cluster(1, 11.6, 8)
cluster(1, 19.2, 11)
put('bay', 1, 21.7, -0.6, 3, 4)
put('bay', 1, 21.75, 5, 3, 3)
cluster(1, -12.2, 10.6)
put('bay', 1, -18.4, 7.02, 0, 4)
// The big computer lab in the west wing
for (const v of [-18.6, -11]) {
  put('station', 1, -34.9, v, 0, 4)
  put('station', 1, -27, v, 0, 5)
}
put('station', 1, -34.9, 11.4, 0, 4)
put('station', 1, -27, 11.4, 0, 4)
for (const [u, v] of [
  [-35.6, -3.4],
  [-26.9, -3.4],
  [-35.6, 3.6],
  [-26.9, 3.6],
])
  put('trefoil', 1, u, v)
for (const i of [-1.5, -0.5, 0.5, 1.5]) put('bay', 1, -31.2 + 3.05 * i, 16.8, 2)
for (const v of [-1.6, 0, 1.6]) put('printer', 1, -23.15, v, 1)
// Music Library
for (const v of [-13.2, -11, -6.6, -4.4])
  for (const u of [26.8, 35]) shelf(1, v, u - 2.4, u + 2.4, 1.72, 0.5, 1)
put('piano', 1, 26.6, 14.2, 0)
put('oak', 1, 35, 9, 0)
put('oak', 1, 35, 5, 0)
put('oak', 1, 26.8, 4.4, 0)
cluster(1, 35.2, 13.8)
for (const v of [-7.85, -3.75, 0.35, 4.45]) put('carrel', 1, 38.6, v, 3, 2)
put('counter', 1, 25.8, 0.4, 0, 3, { desk: true })
// Floor 2 entrance hall
put('counter', 2, -8.6, 18.9, 0, 3, { desk: true })
for (const s of sides) put('bench', 2, s * 12.95, 18.2, 2 - s)
// The reading room: long oak tables under hanging globes
for (const u of [0, 6.3, 12.6, 18.7])
  for (const s of u ? sides : [1])
    for (const v of [-22.4, -15.75, -10]) if (v > -22 || u < 15) put('oak', 2, s * u, v)
for (const s of sides) {
  put('tub', 2, s * 19, -24.6, 2)
  put('tub', 2, s * 20.8, -24.6, 2)
  for (const v of [-2.6, 0.2, 3, 5.8]) shelf(2, v, ...(s < 0 ? [-20.6, -12.2] : [12.2, 20.6]), 2.1, 0.5, 1)
  put('low5', 2, s * 21.98, -15.8, s < 0 ? 1 : 3, 5)
}
cluster(2, -17.6, 11.4)
cluster(2, 17.6, 11.4)
put('counter', 2, -7.4, 5.4, 0, 4, { desk: true })
put('catalogue', 2, 6.2, 4.2, 0, 3)
put('catalogue', 2, 6.2, 9.9, 2, 3)
// Learning commons, west wing
for (const v of [-18.6, -11]) {
  put('station', 2, -34.9, v, 0, 4)
  put('station', 2, -27, v, 0, 5)
}
put('station', 2, -34.9, 11.4, 0, 4)
put('station', 2, -27, 11.4, 0, 4)
cluster(2, -35.4, -3.6)
cluster(2, -27, -3.6)
cluster(2, -35.4, 3.6)
cluster(2, -27, 3.6)
for (const u of [-34.3, -28.1]) put('couch', 2, u, 15.1, 0)
// Two classrooms, east wing. Rows of white tables face the screen on the inside wall.
for (const [v0, rows] of [
  [2.9, 6],
  [-13.6, 6],
])
  for (let i = 0; i < 4; i++)
    for (const j of [0, 1, 2]) put('white', 2, 27.4 + i * 2.75, v0 + 1.4 + j * 4.7 * (rows / 6), 1, 2)
put('couch', 2, 38.4, 12.65, 1)
put('couch', 2, 38.4, -11.9, 1)
// Floor 3: open stacks and carrels at the windows
for (const v of [-21.45, -18.6, -15.75, -12.9, -10.05])
  for (const u of [-18.4, -12.6, -6.3, 6.3, 12.6, 18.4])
    if (Math.abs(u) < 15 || v > -18) shelf(3, v, u - 2.3, u + 2.3, 2.1, 0.5, 1)
for (const u of [-15.75, -9.45, -3.15, 3.15, 9.45, 15.75]) put('carrel', 3, u, -25.95, 0, 3)
for (const s of sides) {
  for (const v of [-1.4, 5.4]) for (const u of [15, 19.4]) put('oak', 3, s * u, v, 1)
  cluster(3, s * 17.4, 11.6)
  for (const v of [-12.4, -5.6, 1.6, 8.8])
    for (const u of [26.6, 34.3]) s < 0 ? put('oak', 3, s * u, v) : shelf(3, v, u - 2, u + 2, 2.1, 0.5, 1)
  for (const v of s < 0 ? [-5.65, -1.55, 2.55, 6.65] : [-3.75, 0.35, 4.45, 8.55])
    put('carrel', 3, s * 38.6, v, s < 0 ? 1 : 3, 2)
  cluster(3, s * 27, 13.7)
}
put('oak', 3, 0, 18.3)
put('oak', 3, -7.6, 18.3)
put('oak', 3, 7.6, 18.3)
put('counter', 3, 0, 4.6, 0, 3, { desk: true })
// Street side: benches, bins, bike racks and lamp posts, as in the photograph
for (const s of sides) {
  put('bench', 1, s * 8.3, -23.85, 0)
  put('bench', 1, s * 11.6, -23.85, 0)
  put('bin', 1, s * 4.35, -23.9)
  for (const u of [5.2, 7.4]) put('rack', 1, s * u, -29.7)
  for (const u of [9.45, 22.05]) put('post', 1, s * u, -30.6)
}

// ---- Ways in and out, for bots ---------------------------------------------------------------------------
export const doors = [
  [point(0, 41), point(0, 28.2, 3.25), point(0, 23.4, 3.65), point(0, 19.6, 3.65, 2)],
  [point(0, -28.6), point(0, -20.9, 0, 1)],
  [point(16, 19.1), point(12.2, 19.1, 0, 1)],
  [point(-16, 19.1), point(-12.2, 19.1, 0, 1)],
  [point(17.15, -28.6), point(17.15, -21.33, 0, 1)],
  [point(-17.15, -28.6), point(-17.15, -21.33, 0, 1)],
]
export const { storey, footing, under, well } = survey({ levels, footprints, cellar, wells })

// ---- Light -----------------------------------------------------------------------------------------------
// The air that remembers its light: one corner, and its size in cells of half a metre.
export const air = { u: -40, v: -27.5, nu: 160, nv: 99 }
// The sun as the building sees it: from the west-southwest, low.
export const sun = [-0.862, 0.254, 0.437]
// Share of the daylight that gets to an opening. The arcade keeps some of it off the street front.
export const shade = (o) => (o.along === 'u' && o.n < -23 && o.level === 1 ? 0.45 : 1)
// A little light always finds its way in. The cellar gets hardly any.
export const least = [0.15, 0.2, 0.22, 0.2]
// What broken glass comes down on outside: the front steps' landing or the ground
export const landing = (u, v, y) => (Math.abs(u) < 14 && v > 21 && v < 26.8 && y > 3.65 ? 3.67 : 0.012)
// The space it takes up on the ground, with a little room to spare
export const block = [-40, 40, -27, 22]
// Strips outdoors where trees would hide its street front, and where nothing may grow on the walk along it
export const grounds = { open: [[-26, 26, -52, -26]], bare: [[-23.6, 23.6, -31.6, -23]] }

// ---- Hints for bots --------------------------------------------------------------------------------------
// The front steps, which their outdoor grid can't cross
export const stoop = (u, v) => v > 21 && v < 39.7 && Math.abs(u) < (v < 26.9 ? 14.1 : 11.95)
// From the street to the Quad is a walk around a wing: how far from the middle that starts, and what it adds.
export const around = { near: 15, extra: 45 }
// Visitors on the walking tour move by the rules of the game in and around the building, as far as this.
export const reach = [-42, 42, -31, 45]
