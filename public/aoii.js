// The Alpha Omicron Pi house, floor by floor, written down with the help of blueprint.js. Here u runs to the right as
// you face the porch from the street and v runs out toward it.
//
// The outline is the mapped one. The front, the oval stair hall, the sitting rooms and the dining hall follow
// photographs. The bedrooms, the basement and the rooms at the back are interpretations.
import { blueprint, cut, lights, open, point, sash, sides, span, survey, thick, thin } from './blueprint.js'

export const id = 618126652
export const name = 'Alpha Omicron Pi'
export const levels = [
  { name: 'BASEMENT', y: -3.15, ceiling: -0.35 },
  { name: 'MAIN FLOOR', y: 0, ceiling: 3.65 },
  { name: 'SECOND FLOOR', y: 4.05, ceiling: 6.95 },
]
export const roof = 7.45
const plan = blueprint({ levels, roof })
export const { parts, panes, openings, lamps, furniture, finishes, wells } = plan
const { solid, slant, pane, facade, inside, door, core, stairwell, room, lamp, put } = plan
const up = levels[2].y,
  // A stretch from a to b, counted from the middle, on either side of the house
  ends = (s, a, b) => (s < 0 ? [-b, -a] : [a, b])

// ---- Outside walls ---------------------------------------------------------------------------------------
export const face = {
  porch: 11.45,
  wing: 10.6,
  rear: -13.15,
  back: -16.43,
  near: 17.3,
  far: 22.2,
  bulge: 14.5,
}
export const bay = 5.24 // Between the porch columns
const { porch, wing, rear, back, near, far, bulge } = face
const lower = (at) => sash(at, 1.25, 0.5, 2.85),
  upper = (at) => sash(at, 1.2, 4.55, 6.65)
// Glass doors stand between the porch and the rooms behind it, with the front door in the middle.
facade('stone', 'u', porch, 1, -13.1, 13.1, 1, [
  { ...open(0, 2, 0, 3.02), bar: 2.5 },
  ...sides.flatMap((s) => [1, 2].map((i) => lights(s * bay * i, 1.5, 0.12, 3.02, 2.5, 'door'))),
])
facade('stone', 'u', porch, 1, -13.1, 13.1, 2, [
  open(0, 1.6, up, 6.4),
  ...sides.flatMap((s) => [sash(s * bay, 1.5, up + 0.12, 6.5, 'door'), upper(s * bay * 2)]),
])
export const flank = [7.5, 3.65, -2.5, -5.5, -8.05, -11] // Windows along the sides
for (const s of sides) {
  const way = s < 0 ? open(-5.5, 1.5, 0, 2.3) : open(-8.05, 1.3, 0, 2.25)
  for (const k of [1, 2]) {
    const pick = k === 1 ? lower : upper
    facade('brick', 'u', porch, 1, ...ends(s, 13.1, near), k, [pick(s * 15.2)])
    facade('brick', 'v', s * near, s, wing, porch - thick, k)
    facade('brick', 'u', wing, 1, ...ends(s, near - thick, far), k, [pick(s * 19.75)])
    facade(
      'brick',
      'v',
      s * far,
      s,
      rear + thick,
      wing - thick,
      k,
      flank.map((v) => (k === 1 && v === way.at ? way : pick(v))),
    )
    facade('brick', 'u', rear, -1, ...ends(s, bulge - thick, far), k, [pick(s * 16.4), pick(s * 20.1)])
    facade('brick', 'v', s * bulge, s, back + thick, rear, k)
  }
}
// The dining hall looks out over the back garden and has two doors to it.
const three = [2.36, 7.07, 11.78].flatMap((u) => [-u, u])
facade(
  'brick',
  'u',
  back,
  -1,
  -bulge,
  bulge,
  1,
  three.map((u) =>
    Math.abs(u) === 7.07 ? { ...open(u, 1.7, 0, 3.1), bar: 2.36 } : lights(u, 1.9, 0.35, 3.1, 2.36),
  ),
)
facade(
  'brick',
  'u',
  back,
  -1,
  -bulge,
  bulge,
  2,
  three.map((u) => sash(u, 1.4, 4.55, 6.65)),
)

// ---- Stairs at both ends, for the staff and for emergencies ----------------------------------------------
export const flights = [
  { treads: 9, turns: 1 },
  { treads: 11, turns: 1 },
]
for (const s of sides) {
  const { v0, v1 } = stairwell({ e: s * 15.1, m: s * (far - thick), v0: -0.72 }, flights)
  for (const [a, b] of [
    [v0 - thin, v0],
    [v1, v1 + thin],
  ])
    solid('well', ...ends(s, 14.9, far - thick), a, b, levels[0].y, levels[2].ceiling, 0)
}

// ---- The oval stair hall ---------------------------------------------------------------------------------
// A curved wall two storeys high under a dome. A stair follows it up from the right, rests on a landing across from
// the front door and ends on a gallery. The spot at angle t, `off` inside the wall: 0 is the right, a quarter turn
// the front.
export const oval = { u: 0, v: 2.2, a: 3.9, b: 4.7, lane: 1.45, spring: 7.6, crown: 9.1 }
export const round = (t, off = 0) => [
  oval.u + (oval.a - off) * Math.cos(t),
  oval.v + (oval.b - off) * Math.sin(t),
]
const deg = Math.PI / 180,
  { lane } = oval,
  middle = lane / 2
// The angle `s` metres on along the middle of the stair, which climbs as t falls
function ahead(t, s) {
  const n = Math.ceil(Math.abs(s) / 0.02)
  for (let i = 0; i < n; i++)
    t -= s / n / Math.hypot((oval.a - middle) * Math.sin(t), (oval.b - middle) * Math.cos(t))
  return t
}
// One entry per tread, with the angles it runs between and its height. The eighteenth is the landing.
const risers = 26,
  rest = 17,
  going = (i) => (i === rest ? 1.5 : 0.295)
export const winding = []
for (let i = 0, t = ahead(-Math.PI / 2, -0.75 - rest * going(0)); i < risers - 1; i++) {
  const t1 = ahead(t, going(i))
  winding.push({ t0: t, t1, y: (up * (i + 1)) / risers })
  t = t1
}
// Every third tread, as the map draws them
export const rungs = winding
  .filter((_, i) => i % 3 === 1 && i !== rest)
  .map(({ t0, t1 }) => {
    const t = t0 - (0.46 / 0.295) * (t0 - t1)
    return [round(t0), round(t0, lane), round(t, lane), round(t)]
  })
// The gallery runs on from the head of the stair, past the front, to just beyond the door on the right.
export const gallery = { from: 5 * deg, to: winding.at(-1).t1 + 2 * Math.PI }
for (const { t0, t1, y } of winding) {
  const n = Math.max(1, Math.round((t0 - t1) / 0.11))
  for (let i = 0; i < n; i++) {
    const t = t0 + ((t1 - t0) * i) / n,
      [u, v] = round(t, middle - 0.05),
      [p, q] = round(t + (t1 - t0) / n / 2, lane - 0.05)
    // Solid down to the floor wherever nobody could stand upright below
    const low = y < 2.45 ? 0 : y - 0.3
    slant('wind', u + 0.25 * Math.sin(t), v - 0.25 * Math.cos(t), lane + 0.1, 0.5, -t, low, y, 1)
    slant('railing', p, q, 0.06, (going(rest) / 1.5) * 0.4, -t, y, y + 1, 1)
  }
}
const arc = (from, to, step) => {
  const n = Math.ceil((to - from) / step)
  return span(n, (i) => [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n])
}
for (const [t0, t1] of arc(gallery.from, gallery.to, 6 * deg)) {
  const t = (t0 + t1) / 2
  slant('ring', ...round(t, middle - 0.05), lane + 0.1, 0.52, -t, levels[1].ceiling, up, 2)
  slant('railing', ...round(t, lane - 0.05), 0.06, 0.36, -t, up, up + 1, 2)
}
slant('railing', ...round(gallery.from, middle), lane, 0.06, -gallery.from, up, up + 1, 2)
// Ways through the curved wall, by floor: along u at the front and the back, along v at the sides
export const passages = {
  1: [
    { along: 'u', s: 1, at: 0, w: 3.8, y0: 0, y1: 2.9 },
    { along: 'u', s: -1, at: 0, w: 2.4, y0: 0, y1: 2.35 },
  ],
  2: [
    { along: 'u', s: 1, at: 0, w: 2.6, y0: up, y1: up + 2.45 },
    { along: 'v', s: 1, at: 3.55, w: 1.6, y0: up, y1: up + 2.35 },
    { along: 'v', s: -1, at: 3.55, w: 1.6, y0: up, y1: up + 2.35 },
  ],
}
// The leaded window over the landing
export const eye = { w: 0.9, y0: 4.7, y1: 6 }
passages[2].push({ along: 'u', s: -1, at: 0, w: eye.w, y0: eye.y0, y1: eye.y1, glazed: true })
pane('oval', 'u', -2.6, 0, eye.w, eye.y0, eye.y1, 1, 2)
// The angles one of them spans
export function reachOf({ along, s, at, w }) {
  if (along === 'u') {
    const t = Math.acos(w / 2 / oval.a)
    return s > 0 ? [t, Math.PI - t] : [t - Math.PI, -t]
  }
  const [p, q] = sides.map((k) => Math.asin((at + (k * w) / 2 - oval.v) / oval.b))
  return s > 0 ? [p, q] : [Math.PI - q, Math.PI - p]
}
for (const [k, y0, y1] of [
  [1, 0, up],
  [2, up, oval.crown],
]) {
  const gaps = passages[k].map((p) => ({ ...p, reach: reachOf(p) })),
    stops = [-Math.PI, Math.PI, ...gaps.flatMap((g) => g.reach)].sort((a, b) => a - b)
  for (let i = 1; i < stops.length; i++) {
    const mid = (stops[i - 1] + stops[i]) / 2,
      gap = gaps.find(({ reach: [p, q] }) => mid > p && mid < q)
    for (const [t0, t1] of arc(stops[i - 1], stops[i], 7.3 * deg)) {
      const [a, b] = round(t0),
        [c, d] = round(t1),
        len = Math.hypot(c - a, d - b),
        // The wall stands outside the curve.
        [x, z] = [(d - b) / len, (a - c) / len]
      for (const [lo, hi] of gap
        ? [
            [y0, gap.y0],
            [gap.y1, y1],
          ]
        : [[y0, y1]])
        if (hi > lo)
          slant(
            'curve',
            (a + c) / 2 + x * 0.1,
            (b + d) / 2 + z * 0.1,
            len + 0.05,
            0.2,
            Math.atan2(b - d, c - a),
            lo,
            hi,
            k,
          )
    }
  }
  // Whatever is left in the corners of the room around it is filled in, far enough back that nobody touches it.
  const holes = passages[k].map(({ along, s, at, w }) => {
    const [a, b] = [at - w / 2, at + w / 2]
    return along === 'u' ? [a, b, ...(s > 0 ? [5, 7.1] : [-2.7, 0])] : [...ends(s, 3, 4.1), a, b]
  })
  const step = 0.3,
    spare = 0.26
  for (const s of sides)
    for (const q of sides)
      for (let u = 0; u < oval.a - 0.01; u += step) {
        const from = (oval.b + spare) * Math.sqrt(1 - (u / (oval.a + spare)) ** 2)
        if (from > oval.b - 0.02) continue
        const [c, d] = ends(q, from, oval.b)
        for (const r of cut([...ends(s, u, u + step), oval.v + c, oval.v + d], holes))
          solid('mass', ...r, y0, k === 1 ? up : roof, k)
      }
}
// The dome, in rings
const dish = (s) => oval.spring + (oval.crown - oval.spring) * (1 - s * s)
export const dome = dish
for (const [s0, s1] of [
  [0.8, 1.02],
  [0.55, 0.8],
  [0.25, 0.55],
])
  for (const [t0, t1] of arc(0, 2 * Math.PI, (s1 > 0.6 ? 12 : 20) * deg)) {
    const t = (t0 + t1) / 2,
      s = (s0 + s1) / 2,
      [c, d] = [Math.cos(t), Math.sin(t)],
      deep = Math.hypot(oval.a * d, oval.b * c) * s1 * (t1 - t0) + 0.1
    slant(
      'curve',
      oval.u + oval.a * s * c,
      oval.v + oval.b * s * d,
      (s1 - s0) * Math.hypot(oval.a * c, oval.b * d) + 0.1,
      deep,
      -t,
      dish(s),
      dish(s) + 0.4,
      3,
    )
  }
solid('mass', -1.3, 1.3, oval.v - 1.5, oval.v + 1.5, oval.crown, oval.crown + 0.3, 3)
// The opening in the second floor: the well of the stair and the stair itself
export const voids = [
  ,
  ,
  [
    ...arc(gallery.from, gallery.to, 6 * deg).map(([t]) => round(t, lane)),
    round(gallery.to, lane),
    ...arc(gallery.to - 2 * Math.PI, gallery.from, 6 * deg).map(([t]) => round(t)),
    round(gallery.from),
  ],
]
// Whether someone is on this stair or its gallery, rather than under it or beside it
export function aloft(u, v, y) {
  const x = u - oval.u,
    z = v - oval.v,
    share = (off) => (x / (oval.a - off)) ** 2 + (z / (oval.b - off)) ** 2
  if (share(0) > 1.02 || share(lane) < 0.94) return false
  let t = Math.atan2(z / (oval.b - middle), x / (oval.a - middle))
  if (y > up - 0.3 && (t > gallery.from || t + 2 * Math.PI < gallery.to)) return true
  if (t > winding[0].t0 + 0.02) t -= 2 * Math.PI
  const tread = winding.find(({ t0, t1 }) => t <= t0 + 0.02 && t > t1)
  return !!tread && y > tread.y - 0.5
}

// ---- Floors, ceilings and the ground dug out below -------------------------------------------------------
export const footprints = [
  [
    [-14.14, 14.14, -12.5, -0.92],
    [-21.84, 21.84, -0.92, 2.5],
  ],
  ...[1, 2].map(() => [
    [-14.14, 14.14, back + thick, rear + thick],
    [-21.84, 21.84, rear + thick, wing - thick],
    [-16.94, 16.94, wing - thick, porch - thick],
  ]),
]
export const [cellar] = footprints
export const pit = [
  [-14.14, -12.5],
  [14.14, -12.5],
  [14.14, -0.92],
  [21.84, -0.92],
  [21.84, 2.5],
  [-21.84, 2.5],
  [-21.84, -0.92],
  [-14.14, -0.92],
]
const shafts = wells.map((w) => [w.u0, w.u1, w.v0, w.v1]),
  hall = [-oval.a, oval.a, oval.v - oval.b, oval.v + oval.b]
for (const area of cellar) for (const r of cut(area, shafts)) solid('slab', ...r, -0.35, 0, 1)
for (const area of footprints[2]) {
  for (const r of cut(area, [...shafts, hall])) solid('slab', ...r, levels[1].ceiling, up, 2)
  for (const r of cut(area, [hall])) solid('slab', ...r, levels[2].ceiling, roof, 3)
}
for (const [u0, u1, v0, v1] of [
  [-14.54, 14.54, -12.9, -12.5],
  [-21.84, 21.84, 2.5, 2.9],
  ...sides.flatMap((s) => [
    [...ends(s, 14.14, 14.54), -12.5, -1.32],
    [...ends(s, 14.14, 21.84), -1.32, -0.92],
    [...ends(s, 21.84, 22.24), -1.32, 2.9],
  ]),
])
  solid('dug', u0, u1, v0, v1, levels[0].y - 0.3, -0.35, 0)

// ---- Partitions ------------------------------------------------------------------------------------------
// Around the oval hall
for (const s of sides) {
  inside(1, 'v', ...ends(s, 3.9, 4.1), -2.7, porch - thick, [door(1, 9.1, 2.6, 2.6)])
  inside(2, 'v', ...ends(s, 3.9, 4.1), -2.7, porch - thick, [door(2, 3.55, 1.6)])
}
inside(1, 'u', 6.9, 7.1, -3.9, 3.9, [door(1, 0, 3.8, 2.9)])
inside(2, 'u', 6.9, 7.1, -3.9, 3.9, [door(2, 0, 2.6, 2.45)])
inside(2, 'u', -2.7, -2.5, -3.9, 3.9, [open(0, eye.w, eye.y0, eye.y1)])
// Main floor: sitting rooms on either side, a coffee bar behind the left one and restrooms behind the right one
inside(1, 'u', -2.7, -2.5, -13.1, 13.1, [door(1, -8.5, 3.2, 2.6), door(1, 0, 2.4), door(1, 11.85, 1.6)])
inside(1, 'u', 1.7, 1.9, -12.9, -4.1, [door(1, -8.5, 3.2, 2.6)])
inside(1, 'u', 1.7, 1.9, 4.1, 12.9, [door(1, 11.85, 1.6)])
core(1, 4.1, 10.6, -2.5, 1.7)
inside(1, 'v', 10.6, 10.8, -2.5, 1.7)
for (const s of sides) {
  inside(1, 'v', ...ends(s, 12.9, 13.1), -2.5, porch - thick)
  inside(1, 'u', 2.3, 2.5, ...ends(s, 13.1, 14.9), [door(1, s * 14, 1.5)])
  inside(1, 'v', ...ends(s, 14.9, 15.1), -5.2, -0.92, [door(1, -3.4, 1.5)])
}
// The dining hall, with five arches to the gallery in front of it
export const arches = [
  { at: 0, w: 2.6 },
  ...[5.2, 10.4].flatMap((u) => sides.map((s) => ({ at: s * u, w: 2 }))),
].map((a) => ({ ...a, spring: 1.95, top: 2.95 }))
inside(
  1,
  'u',
  -5.4,
  -5.2,
  -15.1,
  15.1,
  arches.map(({ at, w, top }) => ({ ...open(at, w, 0, top), arch: true })),
)
for (const { at, w, spring, top } of arches)
  for (const s of sides)
    for (let i = 0; i < 5; i++) {
      const [a, b] = [i, i + 1].map((j) => (w / 2) * (1 - j / 8)),
        rise = Math.sqrt(1 - ((a + b) / w) ** 2)
      solid('curve', ...ends(s, b, a).map((x) => at + x), -5.4, -5.2, spring + (top - spring) * rise, top, 1)
    }
export const hatch = { at: -10.2, w: 3.4, y0: 1, y1: 2.25 }
inside(1, 'v', 14.14, 14.34, rear + thick, -5.4, [
  door(1, -7.1, 1.5),
  open(hatch.at, hatch.w, hatch.y0, hatch.y1),
])
inside(1, 'v', -14.34, -14.14, rear + thick, -5.4, [door(1, -9.1, 2.4, 2.6)])
// Second floor: corridors around the hall, bathrooms and shared rooms inside them, bedrooms along the windows
for (const s of sides) {
  const doors = (...us) => us.map((u) => door(2, s * u, 1.5, 2.25))
  inside(2, 'u', 4.6, 4.8, ...ends(s, 4.1, 21.84), doors(7.35, 9.65, 15.9, 18.3))
  for (const u of [8.4, 12.9]) inside(2, 'v', ...ends(s, u, u + 0.2), 4.8, porch - thick)
  inside(2, 'v', ...ends(s, 16.94, 17.14), 4.8, wing - thick)
  for (const v of [-2.5, 2.3]) inside(2, 'u', v, v + 0.2, ...ends(s, 6.2, 12.9))
  inside(2, 'u', -7.1, -6.9, ...ends(s, 6.2, 12.9))
  for (const u of [6, 12.9])
    inside(2, 'v', ...ends(s, u, u + 0.2), -7.1, 2.5, [door(2, -4.7, 1.5, 2.25), door(2, 0.45, 1.5, 2.25)])
  inside(2, 'v', ...ends(s, 14.9, 15.1), -6.9, -0.92, [door(2, -3.9, 1.5, 2.25)])
  inside(2, 'u', -7.1, -6.9, ...ends(s, 14.9, 21.84))
  inside(2, 'u', -9.2, -9, ...ends(s, 0, 21.84), doors(3.6, 5.85, 13.1, 15.4))
  for (const u of [4.61, 9.33]) inside(2, 'v', ...ends(s, u, u + 0.2), back + thick, -9.2)
  inside(2, 'v', ...ends(s, 14.14, 14.34), rear + thick, -9.2)
}
inside(2, 'v', -0.1, 0.1, back + thick, -9.2)
// Basement: a hallway between the two stairs, with the chapter room, the laundry and the boiler room behind it
inside(0, 'u', -1.12, -0.92, -14.14, 14.14, [door(0, -10.2, 1.5), door(0, -1.6, 1.9), door(0, 9.8, 1.9)])
inside(0, 'v', -6.2, -6, -12.5, -1.12, [door(0, -10.4, 1.5)])
inside(0, 'u', -6.7, -6.5, -14.14, -6.2, [door(0, -10.2, 1.5)])
export const columns = [-9.3, -4.3].map((v) => ({ u: 3.88, v }))
for (const { u, v } of columns)
  solid('column', u - 0.24, u + 0.24, v - 0.24, v + 0.24, levels[0].y, levels[0].ceiling, 0)

// ---- Porch, balcony, roof and the open pavilion on the left ----------------------------------------------
// The slab under the porch is thin enough to walk onto, so it is only drawn.
export const posts = [0.5, 1.5].flatMap((i) => [-i * bay, i * bay]).concat([-12.79, 12.79])
export const eaves = 6.95,
  deck = { u: 7.86, v: 15.5, low: 3.66 }
for (const u of posts) solid('mass', u - 0.31, u + 0.31, 15.75, 16.37, 0, eaves, 1)
solid('deck', -deck.u, deck.u, porch, deck.v, deck.low, up, 2)
solid('railing', -deck.u, deck.u, deck.v - 0.1, deck.v - 0.04, up, up + 1, 2)
for (const s of sides) solid('railing', ...ends(s, deck.u - 0.1, deck.u - 0.04), porch, deck.v, up, up + 1, 2)
export const decks = [, , [[-deck.u + 0.1, deck.u - 0.1, porch - thick - 0.02, deck.v - 0.1]]]
export const parapet = 8.05
solid('mass', -13.1, 13.1, porch, -back, eaves, parapet, 3)
solid('railing', -13, 13, 16.2, 16.3, parapet, parapet + 1, 3)
for (const s of sides) solid('railing', ...ends(s, 12.9, 13), porch, 16.3, parapet, parapet + 1, 3)
// The hipped roof: where its eaves and its ridge run. Solid steps under it catch whatever lands there.
export const hip = { u: 22.75, front: 11.1, rear: -13.7, low: 7.95, high: 14, ridge: -1.3, run: 10.6 }
for (let i = 0; i < 8; i++) {
  const f = (i + 0.35) / 8,
    [y0, y1] = [
      i ? hip.low + ((hip.high - hip.low) * i) / 8 : roof,
      hip.low + ((hip.high - hip.low) * (i + 1)) / 8,
    ],
    u = hip.u + (hip.run - hip.u) * f,
    rect = [-u, u, hip.rear + (hip.ridge - hip.rear) * f, hip.front + (hip.ridge - hip.front) * f]
  for (const r of cut(rect, y0 < oval.crown + 0.3 ? [[-4.2, 4.2, -2.8, 7.2]] : []))
    solid('mass', ...r, y0, y1, 3)
}
// A lower one over the dining hall runs into it from behind.
export const annex = { u: 15, end: -16.9, low: 7.95, high: 12.15, run: 2, ridge: -9, meets: -5.1 }
for (let i = 0; i < 5; i++) {
  const f = (i + 0.35) / 5,
    [y0, y1] = [i, i + 1].map((j) => annex.low + ((annex.high - annex.low) * j) / 5),
    u = annex.u + (annex.run - annex.u) * f
  solid('mass', -u, u, annex.end + (annex.ridge - annex.end) * f, annex.meets, i ? y0 : roof, y1, 3)
}
// Dormers: five behind the balustrade and two on either side, `foot` being where the roof meets their front
export const dormers = [
  ...[-2, -1, 0, 1, 2].map((i) => ({ u: i * bay, v: 9.9, turn: 0, foot: 8.55 })),
  ...[-4.6, 3.9].map((v) => ({ u: 21.4, v, turn: 1, foot: 8.62 })),
]
for (const { u, v, turn, foot } of dormers) {
  const [w, d] = [0.8, 2]
  if (turn) solid('mass', u - d, u, v - w, v + w, foot, foot + 2, 3)
  else solid('mass', u - w, u + w, v - d, v, foot, foot + 2, 3)
}
export const chimneys = sides.map((s) => ({ u: s * 18.2, v: 1.6, w: 1.5, d: 0.95, top: 15.6 }))
for (const { u, v, w, d, top } of chimneys)
  solid('mass', u - w / 2, u + w / 2, v - d / 2, v + d / 2, 9, top, 3)
export const pavilion = { u0: -26.99, u1: -far, v0: -11.25, v1: 2.6, ceiling: 3, top: 3.6 }
{
  const { u0, u1, v0, v1, ceiling, top } = pavilion
  solid('mass', u0, u1, v0, v1, ceiling, top, 2)
  for (const v of [v0 + 0.2, -7.9, -3.2, v1 - 0.2])
    solid('mass', u0, u0 + 0.4, v - 0.2, v + 0.2, 0, ceiling, 1)
  for (const v of [v0 + 0.2, v1 - 0.2]) solid('mass', -24.8, -24.4, v - 0.2, v + 0.2, 0, ceiling, 1)
}

// ---- Rooms: floor and ceiling finishes. Earlier rooms are cut out of the later, larger ones. --------------
room(0, 'Laundry', 'polished', 'painted', [-14.14, -6.2, -6.5, -1.12])
room(0, 'Boiler room', 'polished', 'painted', [-14.14, -6.2, -12.5, -6.7])
room(0, 'Chapter room', 'wine', 'grid', [-6, 14.14, -12.5, -1.12])
room(0, 'Hallway', 'polished', 'painted', ...cellar)
room(1, 'Stair hall', 'walnut', null, hall)
room(1, 'Foyer', 'marble', 'sky', [-3.9, 3.9, 6.9, porch - thick])
for (const s of sides) room(1, 'Sitting room', 'walnut', 'white', [...ends(s, 4.1, 12.9), 1.9, porch - thick])
room(1, 'Coffee bar', 'walnut', 'white', [-12.9, -4.1, -2.5, 1.7])
room(1, 'Dining hall', 'taupe', 'grid', [-14.14, 14.14, back + thick, -5.4])
room(1, 'Kitchen', 'quarry', 'grid', [14.34, 21.84, rear + thick, -5.4], [15.1, 21.84, -5.4, -0.92])
room(1, 'Den', 'walnut', 'white', [-21.84, -14.34, rear + thick, -5.4], [-21.84, -15.1, -5.4, -0.92])
room(1, 'Study', 'walnut', 'white', [13.1, 21.84, 2.5, 10.24], [13.1, 16.94, 10.24, 11.09])
room(1, 'Lounge', 'walnut', 'white', [-21.84, -13.1, 2.5, 10.24], [-16.94, -13.1, 10.24, 11.09])
room(1, 'Gallery', 'walnut', 'white', ...footprints[1])
room(2, 'Stair hall', null, null, hall)
room(2, 'Upper lounge', 'cream', 'white', [-3.9, 3.9, 6.9, porch - thick])
for (const s of sides) {
  room(2, 'Bathroom', 'mosaic', 'white', [...ends(s, 6.2, 12.9), -2.3, 2.3])
  room(2, s < 0 ? 'Vanity room' : 'Study room', 'cream', 'white', [...ends(s, 6.2, 12.9), -6.9, -2.5])
  room(
    2,
    'Bedroom',
    'wood',
    'white',
    [...ends(s, 4.1, 8.4), 4.8, 11.09],
    [...ends(s, 8.6, 12.9), 4.8, 11.09],
    [...ends(s, 13.1, 16.94), 4.8, 11.09],
    [...ends(s, 17.14, 21.84), 4.8, 10.24],
    [...ends(s, 15.1, 21.84), -6.9, -0.92],
    [...ends(s, 0.1, 4.61), -16.07, -9.2],
    [...ends(s, 4.81, 9.33), -16.07, -9.2],
    [...ends(s, 9.53, 14.14), -16.07, -9.2],
    [...ends(s, 14.34, 21.84), -12.79, -9.2],
  )
}
room(2, 'Corridor', 'cream', 'white', ...footprints[2])

// ---- Lamps -----------------------------------------------------------------------------------------------
// The great ring hangs from the dome and lights both floors. Each quarter of it can be shot out.
export const ring = { u: oval.u, v: oval.v, y: 4.3, r: 1.02 }
for (const s of sides)
  for (const q of sides)
    lamp('ring', 1, ring.u + s * 0.55, ring.v + q * 0.55, { y: ring.y + 0.42, floors: [1, 2] })
// Candles on the walls, `face` being the way they look: an angle around the hall, or a quarter turn elsewhere
const candle = (t, y, floors) => {
  const [u, v] = round(t * deg, 0.15)
  lamp('candle', y > up ? 2 : 1, u, v, { y: y + 0.36, floors, yaw: -Math.PI / 2 - t * deg })
}
for (const t of [-112, -68]) candle(t, 5.15, [1, 2])
candle(-28, 4.3, [1, 2])
for (const t of [48, 132, 172, 208]) candle(t, 1.75, [1])
for (const t of [50, 130, 195]) candle(t, up + 1.75, [2])
const sconce = (k, u, v, turn, y = 1.7) =>
  lamp('candle', k, u, v, { y: levels[k].y + y + 0.36, turn: turn % 2, yaw: (turn * Math.PI) / 2 })
const row = (kind, k, us, vs, more = {}) => {
  for (const u of us) for (const v of vs) lamp(kind, k, u, v, more)
}
lamp('crystal', 1, 0, 9.1, { y: 3.34, power: 0.8 })
for (const s of sides) {
  // Sitting rooms: a beaded chandelier over the coffee table, spots around it and a lamp in the corner
  lamp('crystal', 1, s * 7.86, 7.3, { y: 3.2 })
  row(
    'can',
    1,
    [5.5, 10.2].map((u) => s * u),
    [3.4, 10.1],
    { power: 0.6 },
  )
  row('can', 1, [s * 7.86], [3.4, 10.1], { power: 0.5 })
  lamp('shade', 1, s * 5.75, 5.35, { y: 1.3 })
  for (const v of [4.85, 7.95]) sconce(1, s * 12.81, v, s < 0 ? 1 : 3, 1.75)
  // Corridors beside the stairs, and the dining hall doors
  lamp('bowl', 1, s * 14, 0.9, { power: 0.7 })
  lamp('exit', 1, s * 7.07, back + thick + 0.05, { y: 3.4 })
  row(
    'bowl',
    1,
    [4.6, 9.4, 14].map((u) => s * u),
    [-3.95],
    { power: 0.95 },
  )
}
lamp('bowl', 1, 0, -3.95, { power: 0.95 })
lamp('can', 1, 11.85, -0.4, { power: 0.6 })
row('pendant', 1, [-11.3], [-1.5, -0.4, 0.7])
row('can', 1, [-8.5, -5.4], [-0.4], { power: 0.55 })
// Dining hall: bronze chandeliers in the coffers, with small spots in between
export const coffers = three.sort((a, b) => a - b)
for (const [i, u] of coffers.entries()) {
  row('candles', 1, [u], [-8.05, -13.4], { y: 3.2, power: 0.62 })
  lamp('can', 1, u - 1.35, i % 2 ? -7 : -14.6, { power: 0.42, y: 3.65 })
  lamp('can', 1, u + 1.35, i % 2 ? -14.6 : -7, { power: 0.42, y: 3.65 })
}
row('panel', 1, [16.4, 19.6], [-11.4, -8.4, -3.2], { power: 0.8 })
lamp('panel', 1, 19.6, -5.6, { power: 0.8, dead: true })
// Study and lounge at the front corners, den at the back
row('bowl', 1, [15.2, 19.4], [5, 8.4], { power: 0.72 })
lamp('crystal', 1, -17.4, 6.6, { y: 3.2, power: 0.9 })
row('can', 1, [-14.7, -20.2], [4, 9.2], { power: 0.55 })
row('can', 1, [-16, -20.2], [-2.6, -6.4, -10.8], { power: 0.6 })
lamp('pendant', 1, -18.1, -9.6, { power: 1.1 })
lamp('shade', 1, -21.3, -4, { y: 1.3 })
// Second floor
row('bowl', 2, [-2.2, 2.2], [9.1], { power: 0.95 })
lamp('pendant', 2, 0, -4.9, { y: 6.2 })
for (const s of sides) {
  const at = (...us) => us.map((u) => s * u)
  row('bowl', 2, at(6.6, 11.4, 16, 20.4), [3.55], { power: 0.85 })
  row('bowl', 2, at(5.05), [0, -5], { power: 0.85 })
  row('bowl', 2, at(14), [-1.4, -5.8], { power: 0.85 })
  row('bowl', 2, at(2.5, 7.4, 12.2, 18.4), [-8.05], { power: 0.85 })
  row('can', 2, at(7.6, 9.6, 11.6), [-0.2], { power: 0.55 })
  row('vanity', 2, at(8.2, 9.8, 11.4), [2.22], { y: up + 2.12 })
  row('bowl', 2, at(8, 11), [-4.7], { power: 0.75 })
  // One light in the middle of every bedroom
  for (const [u, v] of [
    [6.25, 7.9],
    [10.75, 7.9],
    [15, 7.9],
    [19.5, 7.5],
    [18.5, -3.9],
    [2.36, -12.6],
    [7.07, -12.6],
    [11.78, -12.6],
    [18.1, -11],
  ])
    lamp('bowl', 2, s * u, v, { power: 1.3 })
}
// Basement: panels over the chapter room, bare tubes everywhere else, and a third of them gone
for (const [i, u] of [-3.4, 0.9, 5.4, 9.9].entries())
  for (const [j, v] of [-10.4, -6.7, -3.2].entries())
    lamp('panel', 0, u, v, { power: 0.62, dead: (i * 5 + j * 3) % 4 === 3, flicker: i === 2 && j === 0 })
for (const [u, v, turn, state] of [
  [-12, 0.8],
  [-7, 0.8, 0, 'dead'],
  [-1.6, 0.8],
  [4.2, 0.8, 0, 'flicker'],
  [9.6, 0.8],
  [13.6, 0.8, 0, 'dead'],
  [-12, -3.8, 1],
  [-8.2, -3.8, 1, 'flicker'],
  [-12.4, -9.4, 1],
  [-8.2, -10.4, 1, 'dead'],
])
  lamp('tube', 0, u, v, { turn: turn || 0, ...(state && { [state]: true }) })
for (const { e, m, dir, v0, v1 } of wells) {
  const mid = (v0 + v1) / 2
  for (const [i, y] of [-0.05, 3.6, 6.5].entries())
    lamp('sconce', Math.min(i, 2), m - dir * 0.075, mid, { turn: 1, y, power: i ? 0.8 : 0.55 })
  for (const [k, { y }] of levels.entries())
    lamp('exit', k, e - dir * (thin + 0.045), mid, { turn: 1, y: y + 2.58 })
}
lamp('exit', 1, 0, porch - thick - 0.06, { y: 3.45 })
lamp('exit', 1, -far + thick + 0.05, -5.5, { turn: 1, y: 2.62 })
lamp('exit', 1, far - thick - 0.05, -8.05, { turn: 1, y: 2.6 })
lamp('exit', 2, 0, porch - thick - 0.06, { y: up + 2.66 })
// Outside: lanterns beside the doors, one over the front door and two under the pavilion
export const outdoors = lamps.length
for (const s of sides) lamp('lantern', 1, s * 2.62, porch + 0.2, { y: 2.55, wall: true })
for (const s of sides) lamp('lantern', 1, s * 7.86, porch + 0.2, { y: 2.55, wall: true })
lamp('lantern', 1, 0, 13.6, { y: 3.2 })
for (const v of [-8, -1]) lamp('lantern', 1, -24.6, v, { y: 2.7 })
for (const [i, l] of lamps.entries()) {
  l.id = panes.length + i
  // Eyes get used to warm bulbs: what they light looks paler than they do.
  if (l.kind !== 'exit') l.light = l.tint.map((c) => c + (1 - c) * 0.5)
}
export const breakables = panes.length + lamps.length

// ---- Furniture -------------------------------------------------------------------------------------------
// Quarter turns: 0 faces the front, 1 the right, 2 the back and 3 the left.
for (const s of sides) {
  const near = s > 0 ? 1 : 3,
    away = 4 - near // Facing the middle of the house
  // Sitting rooms, as in the photograph: two wing chairs in front of the glass niches, a sofa, a bench and an open
  // armchair around a clear table
  for (const u of [7.28, 8.44]) put('wing', 1, s * u, 10.1, 2)
  put('crystalTable', 1, s * 7.86, 7.6)
  put('settee', 1, s * 5.95, 7.4, near, 1, { pale: true })
  put('stool', 1, s * 10.1, 7.6, 1)
  put('armchair', 1, s * 7.3, 5.75, 0)
  put('lampTable', 1, s * 5.75, 5.35)
  put('mantel', 1, s * 12.69, 6.4, away)
  put('cabinet', 1, s * 12.66, 9.6, away)
  if (s > 0) {
    put('piano', 1, 10.9, 3.95, 3)
    put('console', 1, 6.3, 2.13, 0, 1, { roses: true })
  } else {
    put('bookcase', 1, -4.3, 3.6, 1, 2)
    put('round', 1, -11.1, 3.75, 0, 1, { small: true })
  }
  put('fern', 1, s * 3.5, 10.65)
  put('console', 1, s * 4.6, -2.93, 2, 1, { roses: s > 0 })
}
// Coffee bar
put('bar', 1, -11.3, -0.4, 1, 3, { coffee: true })
for (const v of [-1.4, -0.4, 0.6]) put('barstool', 1, -10.55, v, 3)
put('buffet', 1, -12.5, -0.4, 1, 2, { coffee: true })
put('lampTable', 1, -5.1, -0.4, 0, 1, { bare: true })
put('armchair', 1, -5.1, 0.55, 2)
put('armchair', 1, -5.1, -1.35, 0)
// Dining hall: white tables in line with the arches
for (const v of [-7.75, -10.75, -13.75]) {
  for (const u of [-7.85, -2.55, 2.55, 7.85]) put('banquet', 1, u, v, 0, 2)
  for (const u of [-12.1, 11.95]) put('banquet', 1, u, v)
}
// Kitchen
put('steel', 1, 18, -9, 1, 2)
put('range', 1, 17, -1.4, 2, 2)
put('steel', 1, 21.4, -1.9, 3, 1, { sink: true })
put('fridge', 1, 19, -1.36, 2)
put('cooler', 1, 20.2, -1.36, 2)
put('steel', 1, 18.2, -12.35, 0, 2, { sink: true })
put('racking', 1, 21.55, -4, 3, 1, { pans: true })
put('buffet', 1, 14.74, -10.2, 1, 2, { hot: true })
// Study
put('oak', 1, 16.2, 5.75, 1)
put('oak', 1, 19.3, 5.75, 1)
put('bookcase', 1, 13.32, 6.4, 1, 4)
put('armchair', 1, 18.2, 9.4, 2)
put('armchair', 1, 20.9, 9.4, 2)
put('bookcase', 1, 18.9, 2.72, 0, 3)
// Lounge
put('settee', 1, -17.4, 8.2, 2, 1, { red: true })
put('settee', 1, -19.9, 5.9, 1, 1, { red: true })
put('armchair', 1, -15.2, 6.5, 3)
put('low', 1, -17.4, 6.1)
put('screen', 1, -17.6, 2.76, 0)
put('fern', 1, -21.4, 9.8)
// Den
put('settee', 1, -17.9, -3.6, 0, 1, { red: true })
put('low', 1, -17.9, -2.3)
put('round', 1, -18.1, -9.6)
put('lampTable', 1, -21.3, -4)
put('bookcase', 1, -14.56, -6.3, 1, 1)
put('settee', 1, -16.1, -12.3, 0)
put('screen', 1, -17.9, -1.18, 2)
// Bedrooms are laid out from the window wall: `q` is the quarter turn that looks into the room from there, and
// (u, v) the middle of that wall. The wall on the `corner` side has a window as well, which stays clear.
function bedroom(u, v, q, wide, { tones = 0, corner = 0 } = {}) {
  const at = (kind, a, b, t, n, more) => {
    const [x, z] = [
      [a, b],
      [b, -a],
      [-a, -b],
      [-b, a],
    ][q]
    put(kind, 2, u + x, v + z, (t + q) % 4, n, more)
  }
  const half = wide / 2
  for (const s of sides) {
    const wall = s < 0 ? 1 : 3
    at('bed', s * (half - 0.62), 1.09, 0, 1, { tones: tones + (s > 0) })
    if (wide > 4.4) at('nightstand', s * (half - 1.5), 0.25, 0)
    at('desk', s * (half - 0.34), s === corner ? 4.14 : 3.15, wall)
    // Beside the door of a corner room there is no space for one.
    if (s === corner) at(s > 0 ? 'wardrobe' : 'dresser', s * (half - 1.25), 5.15, 2)
    else if (!corner) at(s < 0 ? 'wardrobe' : 'dresser', s * (half - (s < 0 ? 0.34 : 0.29)), 4.5, wall)
  }
}
for (const s of sides) {
  const tones = s < 0 ? 3 : 0,
    near = s > 0 ? 1 : 3,
    away = 4 - near
  // Beside the balcony the way from the door to the glass one stays clear.
  put('bed', 2, s * 7.8, 10, 2, 1, { tones })
  put('nightstand', 2, s * 6.94, 10.86, 2)
  put('desk', 2, s * 8.06, 8, away)
  put('bed', 2, s * 4.7, 5.88, 0, 1, { tones: tones + 1 })
  put('desk', 2, s * 4.44, 7.75, near)
  put('wardrobe', 2, s * 4.44, 9.05, near)
  bedroom(s * 10.75, 11.09, 2, 4.3, { tones: tones + 1 })
  bedroom(s * 15.02, 11.09, 2, 3.84, { tones: tones + 2 })
  bedroom(s * 19.49, 10.24, 2, 4.7, { tones: tones + 4, corner: -s })
  for (const [i, u] of [2.355, 7.07, 11.835].entries()) bedroom(s * u, -16.07, 0, 4.5, { tones: tones + i })
  // Bathrooms
  put('sinks', 2, s * 9.8, 2.02, 2, 3)
  for (const u of [7.4, 8.45, 9.5]) put('stall', 2, s * u, -1.54, 0)
  for (const u of [10.95, 12.15]) put('shower', 2, s * u, -1.74, 0)
}
for (const s of sides) {
  const at = (kind, a, v, t, more) => put(kind, 2, s * a, v, t, 1, more)
  // The rooms at the sides keep both of their windows clear.
  for (const [i, u] of [16, 18.4].entries()) at('bed', u, -5.81, 0, { tones: i + (s < 0 ? 6 : 3) })
  at('nightstand', 17.2, -6.66, 0)
  at('dresser', 20.3, -6.62, 0)
  for (const u of [16.9, 18.6]) at('desk', u, -1.26, 2)
  at('wardrobe', 20.6, -1.26, 2)
  // The corner rooms at the back are wide and shallow.
  for (const [i, u] of [21.2, 18.25].entries()) at('bed', u, -11.72, 0, { tones: i + (s < 0 ? 2 : 5) })
  at('nightstand', 19.12, -12.55, 0)
  at('desk', 14.68, -12, s > 0 ? 1 : 3)
  at('dresser', 21.57, -9.8, s > 0 ? 3 : 1)
}
// Shared rooms upstairs
for (const u of [-8, -9.3, -10.6, -11.9]) put('desk', 2, u, -2.84, 2, 1, { mirror: true })
put('wardrobe', 2, -9.55, -6.58, 0, 4)
put('oak', 2, 9.6, -4.77, 0)
put('bookcase', 2, 9.5, -6.7, 0, 4)
for (const s of sides) {
  put('settee', 2, s * 3.35, 9, s > 0 ? 3 : 1, 1, { red: s < 0 })
  put('fern', 2, s * 3.5, 10.65)
}
put('settee', 2, 0, -3.2, 2, 1, { red: true })
for (const s of sides) put('armchair', 2, s * 2, -5.7, s > 0 ? 3 : 1)
put('low', 2, 0, -5.5)
// Basement
for (let i = 0; i < 6; i++)
  for (const v of [-4, -9.55]) if (i < 5 || v < -5) put('rows', 0, -3.12 + 2 * i, v, 1, 6)
put('lectern', 0, 10.9, -6.8, 3)
put('screen', 0, 13.86, -6.8, 3, 1, { projector: true })
put('upright', 0, 13.8, -10.6, 3)
put('racking', 0, 12.9, -1.4, 2, 1)
for (const v of [-5.9, -5.14, -4.38, -3.62]) put('washer', 0, -13.75, v, 1)
put('washer', 0, -6.6, -5.9, 3)
put('washer', 0, -6.6, -5.14, 3)
put('folding', 0, -10.2, -4.4, 0)
put('boiler', 0, -13.3, -11.7, 0)
put('tank', 0, -11.9, -12.05, 0)
put('tank', 0, -11, -12.05, 0)
put('racking', 0, -8.4, -12.2, 0, 2)
put('racking', 0, -13.88, -8.3, 1, 1)
for (const [u, v, t] of [
  [-7, -7.4, 0],
  [12.9, 2.1, 0],
  [-4.6, 2.1, 0],
  [-3.5, 2, 1],
])
  put('crates', 0, u, v, t)
// Rocking chairs and clipped bushes on the porch and the balcony
for (const u of [-9.6, -8.5, 7.3, 8.4]) put('rocker', 1, u, 12.35, 0)
for (const s of sides) put('topiary', 1, s * 1.75, 12.1)
for (const u of [-6.8, -3.2, -2.2, 2.4, 3.4, 6.8]) put('rocker', 2, u, 12.3, 0)
for (const [u, v] of [
  [-25.9, -9.6],
  [-25.9, -0.8],
])
  put('rocker', 1, u, v, 1)

// ---- Ways in and out, for bots ---------------------------------------------------------------------------
export const doors = [
  [point(0, 19.5), point(0, 14), point(0, 9.4, 0, 1)],
  ...sides.map((s) => [point(s * 7.07, -19.5), point(s * 7.07, -15.6, 0, 1)]),
  [point(-30, -5.5), point(-24.6, -5.5), point(-20.4, -5.5, 0, 1)],
  [point(25.6, -8.05), point(20.2, -8.05, 0, 1)],
]
// The curved stair and its gallery are too narrow for the grid the bots use on open floors, so they follow lines there:
// up to the door on the left, on to the lounge at the front and around to the door on the right.
export const climbs = (() => {
  const on = (t, more) => ({ ...point(...round(t, middle), up), ...more }),
    side = Math.asin((3.55 - oval.v) / (oval.b - middle)),
    [left, front, right] = [
      on(Math.PI - side, { knot: 'left' }),
      on(Math.PI / 2, { knot: 'front' }),
      on(side, { knot: 'right' }),
    ],
    bend = (from, to) =>
      arc(from, to, 14 * deg)
        .slice(1)
        .map(([t]) => on(t))
  return [
    [
      point(...round(winding[0].t0 + 0.24, middle), 0, 1),
      ...winding.map(({ t0, t1, y }) => point(...round((t0 + t1) / 2, middle), y)),
      ...bend(Math.PI - side, gallery.to).reverse(),
      left,
    ],
    [left, point(-3.9, 3.55, up), point(-5, 3.55, up, 2)],
    [left, ...bend(Math.PI / 2, Math.PI - side).reverse(), front],
    [front, point(0, 7, up), point(0, 8.3, up, 2)],
    [front, ...bend(side, Math.PI / 2).reverse(), right],
    [right, point(3.9, 3.55, up), point(5, 3.55, up, 2)],
  ]
})()
export const { storey, footing, under, well } = survey({ levels, footprints, decks, cellar, wells, voids })

// ---- Light -----------------------------------------------------------------------------------------------
export const air = { u: -22.5, v: -17, nu: 90, nv: 58, lintels: true }
// The sun is low behind the house, so the front is in the shade.
export const sun = [-0.52, 0.258, -0.813]
// The porch and the pavilion keep some of the daylight out.
export const shade = (o) =>
  o.along === 'u' && o.n > 11 ? [, 0.62, 0.8][o.level] : o.n < -22 && o.level === 1 ? 0.6 : 1
export const least = [0.13, 0.22, 0.24]
// What broken glass comes down on outside: the balcony, the roof of the pavilion, the porch or the lawn
export function landing(u, v, y) {
  const { u0, v0, v1, top } = pavilion
  if (Math.abs(u) < deck.u && v > porch && v < deck.v && y > up) return up + 0.012
  if (u < -far && u > u0 && v > v0 && v < v1 && y > top) return top + 0.012
  return Math.abs(u) < 13.2 && v > porch ? 0.03 : 0.012
}
export const block = [-27.4, 22.8, -17, 16.8]
// Planting along the front: beds, and bushes [u, v, radius, height, how far up]. Those that are much taller than wide
// are cone-shaped trees, those off the ground the balls of the topiaries by the door. People walk through all of it.
const planted = (n, u0, u1, v, r) =>
  span(n, (i) => [u0 + ((u1 - u0) * i) / (n - 1), v + ((i % 2) - 0.5) * 0.16, r, r * 1.9])
export const garden = {
  beds: sides.flatMap((s) => [
    [...ends(s, 1.55, 13.3), 16.7, 18.1],
    [...ends(s, 13.45, 17.35), 11.5, 13],
    [...ends(s, 17.35, 18.3), 10.65, 12.2],
    [...ends(s, 20.7, 22.4), 10.65, 12.2],
  ]),
  bushes: [
    ...sides.flatMap((s) => [
      ...planted(13, s * 2.3, s * 12.1, 17.35, 0.36),
      ...planted(5, s * 14, s * 16.9, 12.2, 0.36),
      ...planted(2, s * 17.7, s * 18.2, 11.3, 0.3),
      ...planted(3, s * 21, s * 22.2, 11.35, 0.33),
    ]),
    ...sides.map((s) => [s * 13.35, 17.3, 0.62, 2.7]),
    ...furniture
      .filter((f) => f.kind === 'topiary')
      .flatMap(({ u, v, y }) => [
        [u, v, 0.21, 0.42, y + 0.72],
        [u, v, 0.29, 0.58, y + 1.2],
      ]),
  ],
}
export const grounds = {
  open: [[-34, 34, 11, 34]],
  bare: [[-14, 14, 11, 18.1], [-1.6, 1.6, 17, 24], [18.3, 20.7, 10.6, 22], ...garden.beds],
}

// ---- Hints for bots --------------------------------------------------------------------------------------
export const stoop = () => false
export const around = { near: 10, extra: 34 }
export const reach = [-32, 30, -23, 26]
