// Amelia Gayle Gorgas Library, floor by floor. The simulation, the maps and the renderer all read this one
// description, so whatever is drawn is also what stops people and bullets. No renderer or DOM dependencies.
//
// Everything is in the building's own frame, in metres: u runs east, v runs south toward the Quad, y is up.
// The massing follows the landmark model, floor 1 follows the library's public plan and the rooms are
// arranged after photographs. Upper floors and sizes are interpretations.
export const LIBRARY = 130596789
export const levels = [
  { name: 'BASEMENT', y: -3.15, ceiling: -0.35 },
  { name: 'FLOOR 1', y: 0, ceiling: 3.15 },
  { name: 'FLOOR 2', y: 3.65, ceiling: 8.2 },
  { name: 'FLOOR 3', y: 9.2, ceiling: 13.7 },
]
export const roof = 14.3
export const parts = [],
  panes = [],
  openings = [], // Doorways and other gaps without glass
  lamps = [],
  furniture = [],
  finishes = []
const thick = 0.36, // Exterior walls
  thin = 0.2,
  sides = [-1, 1]
const span = (n, f) => Array.from({ length: n }, (_, i) => f(i))

function solid(look, u0, u1, v0, v1, y0, y1, level) {
  if (u1 - u0 > 0.004 && v1 - v0 > 0.004 && y1 - y0 > 0.004)
    parts.push({ look, u0, u1, v0, v1, y0, y1, level })
}
// The pieces of a rectangle left over once the holes are cut out of it.
export function cut(rect, holes) {
  let pieces = [rect]
  for (const [a, b, c, d] of holes)
    pieces = pieces.flatMap(([u0, u1, v0, v1]) => {
      if (a >= u1 || b <= u0 || c >= v1 || d <= v0) return [[u0, u1, v0, v1]]
      const l = Math.max(a, u0),
        r = Math.min(b, u1)
      return [
        [u0, l, v0, v1],
        [r, u1, v0, v1],
        [l, r, v0, c],
        [l, r, d, v1],
      ].filter(([p, q, s, t]) => q - p > 1e-6 && t - s > 1e-6)
    })
  return pieces
}
// A wall along u or v between two faces, with openings { at, w, y0, y1 } left out of it.
function wall(look, along, n0, n1, from, to, y0, y1, level, gaps = []) {
  const put = (a, b, lo, hi) =>
    along === 'u' ? solid(look, a, b, n0, n1, lo, hi, level) : solid(look, n0, n1, a, b, lo, hi, level)
  let s = from
  for (const g of [...gaps].sort((a, b) => a.at - b.at)) {
    if (g.kind === 'open') openings.push({ look, along, n0, n1, at: g.at, w: g.w, y0: g.y0, y1: g.y1, level })
    put(s, g.at - g.w / 2, y0, y1)
    put(g.at - g.w / 2, g.at + g.w / 2, y0, g.y0)
    put(g.at - g.w / 2, g.at + g.w / 2, g.y1, y1)
    s = g.at + g.w / 2
  }
  put(s, to, y0, y1)
}
function pane(kind, along, n, at, w, y0, y1, out, level, look) {
  panes.push({ id: panes.length, kind, along, n, at, w, y0, y1, out, level, look })
}
// An outside wall. Each opening in the masonry is a little larger than its glass, with the wooden casing in
// between, so a running jump doesn't have to be aimed perfectly.
export const ease = 0.12
function facade(
  look,
  along,
  face,
  out,
  from,
  to,
  level,
  bays = [],
  y0 = levels[level].y,
  y1 = levels[level + 1]?.y ?? roof,
) {
  const n = [face, face - out * thick].sort((a, b) => a - b)
  const gaps = bays.map((b) =>
    b.kind === 'open' ? b : { at: b.at, w: b.w + 2 * ease, y0: b.y0 - ease, y1: b.y1 + ease },
  )
  wall(look, along, ...n, from, to, y0, y1, level, gaps)
  for (const b of bays)
    if (b.kind !== 'open') pane('sash', along, face - out * 0.2, b.at, b.w, b.y0, b.y1, out, level, look)
}
const sash = (at, w, y0, y1) => ({ at, w, y0, y1 }),
  open = (at, w, y0, y1) => ({ kind: 'open', at, w, y0, y1 })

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
// Two flank the Quad entrance and two stand in the street corners. Each climbs away from its doorway, turns on
// a landing against the far wall and comes back, passing every floor from the basement up.
export const pitch = 0.29,
  lane = 1.42,
  spine = 0.18
export const flights = [
  { treads: 9, turns: 1 },
  { treads: 10, turns: 1 },
  { treads: 8, turns: 2 },
]
export const wells = [
  { e: 2.55, m: 8.2, v0: 11.1 },
  { e: -2.55, m: -8.2, v0: 11.1 },
  { e: 16.4, m: 22.24, v0: -22.84 },
  { e: -16.4, m: -22.24, v0: -22.84 },
].map(({ e, m, v0 }, id) => {
  const dir = Math.sign(m - e),
    v1 = v0 + 2 * lane + spine,
    turn = m - dir * (Math.abs(m - e) - 1.45 - 10 * pitch)
  return { id, e, m, dir, v0, v1, turn, u0: Math.min(e, m), u1: Math.max(e, m), door: (v0 + v1) / 2 }
})
for (const w of wells) {
  const { e, m, dir, v0, v1, turn } = w,
    corner = w.id > 1
  const block = (look, a, b, c, d, y0, y1, level) =>
    solid(look, Math.min(a, b), Math.max(a, b), c, d, y0, y1, level)
  const low = levels[0].y,
    top = levels[3].ceiling
  const laneA = [v0, v0 + lane],
    laneB = [v1 - lane, v1]
  // Points a bot walks through, from the basement doorway to the top one.
  w.path = []
  const mark = (u, v, y, level) => w.path.push({ u, v, y, level })
  // Lanes meet on the open floor just inside the doorway, short of the wall between them.
  const a = v0 + lane / 2,
    b = v1 - lane / 2,
    lip = turn - dir * (10 * pitch + 0.7)
  for (const [k, { treads, turns }] of flights.entries()) {
    // Where a flight passes over itself, thin treads leave room to stand up straight.
    const from = levels[k].y,
      half = (levels[k + 1].y - from) / (2 * turns),
      deep = turns > 1 ? 0.1 : 0.34
    const foot = turn - dir * treads * pitch
    mark(lip, w.door, from, k)
    for (let t = 0; t < turns; t++) {
      const y = from + 2 * t * half
      for (let i = 0; i < treads; i++) {
        const rise = (half * (i + 1)) / treads,
          up = foot + dir * i * pitch,
          down = turn - dir * i * pitch
        // `front` is the side you climb from, where the nosing goes.
        block('tread', up, up + dir * pitch, ...laneA, Math.max(from, y + rise - deep), y + rise, k)
        parts.at(-1).front = -dir
        block('tread', down, down - dir * pitch, ...laneB, y + half + rise - deep, y + half + rise, k)
        parts.at(-1).front = dir
      }
      block('landing', turn, m, v0, v1, y + half - Math.min(deep, 0.26), y + half, k)
      mark(lip, a, y)
      mark(turn + dir * 0.62, a, y + half)
      mark(turn + dir * 0.62, b, y + half)
      mark(lip, b, y + 2 * half)
      if (t < turns - 1) block('landing', e, foot, v0, v1, y + 2 * half - deep, y + 2 * half, k)
    }
    // The floor reaches in from the doorway to the last tread below and the first one above.
    const next = flights[k + 1],
      edge = next ? turn - dir * next.treads * pitch : foot,
      floor = levels[k + 1].y,
      soffit = floor - (turns > 1 ? deep : 0.35)
    block('landing', e, edge, v0, v0 + lane + spine, soffit, floor, k + 1)
    block('landing', e, foot, v0 + lane + spine, v1, soffit, floor, k + 1)
    if (!next) block('rail', edge, edge + dir * 0.06, ...laneA, floor, floor + 1, k + 1)
  }
  mark(e + dir * 0.75, w.door, levels[3].y, 3)
  block('spine', turn - dir * 10 * pitch, turn, v0 + lane, v0 + lane + spine, low, top, 0)
  for (const [k, { y, ceiling }] of levels.entries())
    wall('well', 'v', ...[e, e - dir * thin].sort((p, q) => p - q), v0 - thin, v1 + thin, y, ceiling, k, [
      open(w.door, 1.7, y, y + 2.3),
    ])
  if (!corner) {
    block('well', m, m + dir * thin, v0 - thin, v1 + thin, low, top, 0)
    block('well', e, m, v0 - thin, v0, low, top, 0)
  } else block('well', e, m, v0 - thin, v0, levels[2].y, top, 2)
  block('well', e, m, v1, v1 + thin, low, top, 0)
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
const inside = (level, along, n0, n1, from, to, gaps, look = 'plaster') =>
  wall(look, along, n0, n1, from, to, levels[level].y, levels[level].ceiling, level, gaps)
const door = (level, at, w = 1.9, h = 2.35) => open(at, w, levels[level].y, levels[level].y + h)
const core = (level, u0, u1, v0, v1) =>
  solid('core', u0, u1, v0, v1, levels[level].y, levels[level].ceiling, level)
// Glass walls around the rooms on floor 1. They break like the windows.
function glazed(level, along, n, from, to, doors = []) {
  const { y } = levels[level],
    w = 1.45
  inside(level, along, n - 0.05, n + 0.05, from, to, [open((from + to) / 2, to - from, y, y + 2.55)], 'frame')
  const stops = [from, ...doors.flatMap((at) => [at - 0.8, at + 0.8]), to]
  for (let i = 0; i < stops.length; i += 2) {
    const a = stops[i],
      count = Math.max(1, Math.round((stops[i + 1] - a) / w)),
      step = (stops[i + 1] - a) / count
    for (let j = 0; j < count; j++)
      pane('screen', along, n, a + (j + 0.5) * step, step - 0.06, y + 0.12, y + 2.52, 1, level)
    if (along === 'u') solid('kick', a, stops[i + 1], n - 0.05, n + 0.05, y, y + 0.12, level)
    else solid('kick', n - 0.05, n + 0.05, a, stops[i + 1], y, y + 0.12, level)
  }
}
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
const taken = [[], [], [], []]
function room(level, name, floor, ceiling, ...rects) {
  const list = taken[level]
  for (const rect of rects) {
    for (const piece of cut(rect, list)) finishes.push({ level, name, floor, ceiling, rect: piece })
    list.push(rect)
  }
}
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
// `turn` lays the long side along v. Every one of these can be shot out.
const fixtures = {
  tube: { w: 1.24, d: 0.17, h: 0.1, drop: 0.02, reach: 6.4, tint: [0.98, 1, 0.84] },
  panel: { w: 0.6, d: 0.6, h: 0.05, drop: -0.02, reach: 7.6, tint: [1, 0.96, 0.87] },
  strip: { w: 2.36, d: 0.1, h: 0.08, drop: 0.62, reach: 7.6, tint: [1, 0.96, 0.87] },
  can: { w: 0.22, d: 0.22, h: 0.05, drop: -0.01, reach: 7, tint: [1, 0.86, 0.68] },
  globe: { w: 0.44, d: 0.44, h: 0.44, drop: 1.5, reach: 9.6, tint: [1, 0.84, 0.62] },
  sconce: { w: 0.4, d: 0.13, h: 0.18, drop: 0, reach: 5, tint: [1, 0.9, 0.74] },
  soffit: { w: 1.1, d: 0.34, h: 0.05, drop: -0.01, reach: 5, tint: [1, 0.95, 0.85] },
  exit: { w: 0.4, d: 0.07, h: 0.22, drop: 0, reach: 2.6, tint: [1, 0.09, 0.05] },
}
export const tile = 0.63 // Lay-in ceilings, with panels filling whole tiles
const center = (x) => (Math.floor(x / tile) + 0.5) * tile
function lamp(kind, level, u, v, { turn = 0, power = 1, y, dead = false, flicker = false } = {}) {
  const f = fixtures[kind],
    top = y ?? levels[level].ceiling - f.drop
  if (kind === 'panel') [u, v] = [center(u), center(v)]
  const [w, d] = turn ? [f.d, f.w] : [f.w, f.d]
  lamps.push({
    kind,
    level,
    u,
    v,
    turn,
    power: dead ? 0 : power,
    flicker,
    reach: f.reach,
    tint: f.tint,
    box: [u - w / 2, u + w / 2, v - d / 2, v + d / 2, top - f.h, top],
  })
}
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
// Footprints are [w, d, h] before turning. A skirt stands for the chairs tucked in around a table: too low
// to stop a bullet, high enough that people walk around it.
const forms = {
  oak: { w: 3, d: 1.15, h: 0.77, skirt: [0, 0.42] },
  white: { w: 1.85, d: 0.72, h: 0.75, skirt: [0, 0.46], behind: true },
  station: { w: 1.22, d: 1.56, h: 0.76, skirt: [0, 0.44] },
  bay: { w: 1.22, d: 0.8, h: 0.76, skirt: [0, 0.44], behind: true },
  trefoil: { w: 1.7, d: 1.7, h: 0.76, skirt: [0.3, 0.3] },
  tub: { w: 0.84, d: 0.82, h: 0.78 },
  couch: { w: 2.05, d: 0.86, h: 0.8 },
  low: { w: 0.8, d: 0.8, h: 0.46 },
  counter: { w: 1, d: 0.72, h: 1.08 },
  printer: { w: 0.68, d: 0.66, h: 1.14 },
  carrel: { w: 0.98, d: 0.7, h: 1.3, skirt: [0, 0.44], behind: true },
  catalogue: { w: 1.05, d: 0.5, h: 1.36 },
  truck: { w: 0.82, d: 0.46, h: 1.05 },
  crates: { w: 0.9, d: 0.7, h: 0.98 },
  piano: { w: 1.5, d: 1.95, h: 1 },
  low5: { w: 0.92, d: 0.34, h: 1.16 },
  bench: { w: 1.7, d: 0.62, h: 0.82 },
  bin: { w: 0.62, d: 0.62, h: 0.98 },
  rack: { w: 0.12, d: 1.5, h: 0.95 },
  post: { w: 0.34, d: 0.34, h: 4.6 },
}
// `turn` counts quarter turns. `n` repeats the piece side by side into one long run.
function put(kind, level, u, v, turn = 0, n = 1, more) {
  const f = forms[kind],
    y = levels[level].y,
    w = f.w * n
  furniture.push({ kind, level, u, v, y, turn, n, w: f.w, d: f.d, h: f.h, ...more })
  const place = (look, a, b, c, d, h) => {
    const [x0, x1, z0, z1] = [
      [a, b, c, d],
      [c, d, -b, -a],
      [-b, -a, -d, -c],
      [-d, -c, a, b],
    ][turn % 4]
    solid(look, u + x0, u + x1, v + z0, v + z1, y, y + h, level)
  }
  place('prop', -w / 2, w / 2, -f.d / 2, f.d / 2, f.h)
  if (!f.skirt) return
  const [side, deep] = f.skirt
  place('seat', -w / 2 - side + 0.1, w / 2 + side - 0.1, f.behind ? 0 : -f.d / 2 - deep, f.d / 2 + deep, 0.46)
}
// Bookshelves along v between two points. `tall` is the height in metres.
function shelf(level, u, v0, v1, tall = 2.28, deep = 0.56, turn = 0) {
  const y = levels[level].y
  const [a, b, c, d] = turn ? [v0, v1, u - deep / 2, u + deep / 2] : [u - deep / 2, u + deep / 2, v0, v1]
  solid('shelf', a, b, c, d, y, y + tall, level)
  furniture.push({
    kind: 'shelf',
    level,
    u: (a + b) / 2,
    v: (c + d) / 2,
    y,
    turn: turn ? 0 : 1,
    len: v1 - v0,
    tall,
    deep,
  })
}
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
const point = (u, v, y = 0, level = -1) => ({ u, v, y, level })
export const doors = [
  [point(0, 41), point(0, 28.2, 3.25), point(0, 23.4, 3.65), point(0, 19.6, 3.65, 2)],
  [point(0, -28.6), point(0, -20.9, 0, 1)],
  [point(16, 19.1), point(12.2, 19.1, 0, 1)],
  [point(-16, 19.1), point(-12.2, 19.1, 0, 1)],
  [point(17.15, -28.6), point(17.15, -21.33, 0, 1)],
  [point(-17.15, -28.6), point(-17.15, -21.33, 0, 1)],
]
const holds = ([a, b, c, d], u, v, pad) => u > a - pad && u < b + pad && v > c - pad && v < d + pad
// Is this spot over the cellar, where the ground is dug out?
export const under = (u, v) => cellar.some((r) => holds(r, u, v, 0))
// The floor someone at this spot is on, or -1 outside the building.
export function storey(u, v, y, pad = 0) {
  let k = levels.length - 1
  while (k > 0 && y < levels[k].y - 0.3) k--
  return footprints[k].some((r) => holds(r, u, v, pad)) ? k : -1
}
export const well = (u, v) => wells.find((w) => holds([w.u0, w.u1, w.v0, w.v1], u, v, 0))
