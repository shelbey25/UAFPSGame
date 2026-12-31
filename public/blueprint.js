// The drawing board for buildings that are open on every floor. A building's own module, such as gorgas.js, uses
// it to write down the walls, windows, stairs, lamps and furniture. The simulation, the maps and the renderer all
// read that one description, so whatever is drawn is also what stops people and bullets. No renderer or DOM
// dependencies.
//
// Everything is in the building's own frame, in metres: u runs to the right as you face the front, v runs out of
// the front, y is up.
export const thick = 0.36, // Exterior walls
  thin = 0.2,
  sides = [-1, 1]
// Each opening in the masonry is a little larger than its glass, with the wooden casing in between, so a running
// jump doesn't have to be aimed perfectly.
export const ease = 0.12
export const span = (n, f) => Array.from({ length: n }, (_, i) => f(i))
export const sash = (at, w, y0, y1, style) => ({ at, w, y0, y1, style }),
  open = (at, w, y0, y1) => ({ kind: 'open', at, w, y0, y1 })
// Tall windows and glass doors with a row of panes over a bar at height `bar`. Both parts break on their own.
export const lights = (at, w, y0, y1, bar, style = 'sash') => ({ at, w, y0, y1, bar, style })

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
// Most parts are square to the building. The ones that aren't also have a middle, a width, a depth and a `turn`.
export function covers(p, u, v, pad = 0) {
  if (u <= p.u0 - pad || u >= p.u1 + pad || v <= p.v0 - pad || v >= p.v1 + pad) return false
  if (!p.turn) return true
  const c = Math.cos(p.turn),
    s = Math.sin(p.turn),
    a = u - p.u,
    b = v - p.v
  return Math.abs(a * c - b * s) < p.w / 2 + pad && Math.abs(a * s + b * c) < p.d / 2 + pad
}

// ---- Stairwells ------------------------------------------------------------------------------------------
export const pitch = 0.29,
  lane = 1.42,
  spine = 0.18

// ---- Lamps -----------------------------------------------------------------------------------------------
export const tile = 0.63 // Lay-in ceilings, with panels filling whole tiles
const center = (x) => (Math.floor(x / tile) + 0.5) * tile
const fixtures = {
  tube: { w: 1.24, d: 0.17, h: 0.1, drop: 0.02, reach: 6.4, tint: [0.98, 1, 0.84] },
  panel: { w: 0.6, d: 0.6, h: 0.05, drop: -0.02, reach: 7.6, tint: [1, 0.96, 0.87] },
  strip: { w: 2.36, d: 0.1, h: 0.08, drop: 0.62, reach: 7.6, tint: [1, 0.96, 0.87] },
  can: { w: 0.22, d: 0.22, h: 0.05, drop: -0.01, reach: 7, tint: [1, 0.86, 0.68] },
  globe: { w: 0.44, d: 0.44, h: 0.44, drop: 1.5, reach: 9.6, tint: [1, 0.84, 0.62] },
  sconce: { w: 0.4, d: 0.13, h: 0.18, drop: 0, reach: 5, tint: [1, 0.9, 0.74] },
  soffit: { w: 1.1, d: 0.34, h: 0.05, drop: -0.01, reach: 5, tint: [1, 0.95, 0.85] },
  exit: { w: 0.4, d: 0.07, h: 0.22, drop: 0, reach: 2.6, tint: [1, 0.09, 0.05] },
  ring: { w: 1.1, d: 1.1, h: 0.42, drop: 2.4, reach: 11, tint: [1, 0.83, 0.6] }, // A quarter of a great hoop
  crystal: { w: 1.05, d: 1.05, h: 1.1, drop: 0.55, reach: 9.6, tint: [1, 0.86, 0.66] },
  candles: { w: 1.1, d: 1.1, h: 0.95, drop: 0.5, reach: 9, tint: [1, 0.82, 0.58] },
  candle: { w: 0.2, d: 0.16, h: 0.36, drop: 0, reach: 5.4, tint: [1, 0.82, 0.58] },
  shade: { w: 0.4, d: 0.4, h: 0.28, drop: 0, reach: 4.6, tint: [1, 0.85, 0.66] },
  bowl: { w: 0.42, d: 0.42, h: 0.15, drop: 0, reach: 7.2, tint: [1, 0.9, 0.76] },
  pendant: { w: 0.3, d: 0.3, h: 0.32, drop: 1.05, reach: 6, tint: [1, 0.85, 0.64] },
  vanity: { w: 1.5, d: 0.14, h: 0.12, drop: 0, reach: 5.5, tint: [1, 0.95, 0.86] },
  lantern: { w: 0.26, d: 0.24, h: 0.5, drop: 0, reach: 5, tint: [1, 0.78, 0.5] },
}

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
  // Sitting rooms
  wing: { w: 0.8, d: 0.82, h: 1.16 },
  settee: { w: 2.2, d: 0.92, h: 0.86 },
  armchair: { w: 0.72, d: 0.72, h: 0.92 },
  crystalTable: { w: 1.5, d: 1.1, h: 0.44 },
  stool: { w: 1.4, d: 0.5, h: 0.46 },
  lampTable: { w: 0.56, d: 0.56, h: 0.68 },
  console: { w: 1.5, d: 0.42, h: 0.86 },
  mantel: { w: 2.1, d: 0.42, h: 3.2 },
  cabinet: { w: 1.7, d: 0.48, h: 2.5 },
  bookcase: { w: 1.2, d: 0.36, h: 2.3 },
  screen: { w: 2, d: 0.44, h: 0.6 },
  fern: { w: 0.5, d: 0.5, h: 1.3 },
  // Dining hall and kitchen
  banquet: { w: 1.9, d: 1.05, h: 0.76, skirt: [0, 0.46] },
  round: { w: 1.7, d: 1.7, h: 0.76, skirt: [0.42, 0.42] },
  buffet: { w: 1.6, d: 0.72, h: 0.94 },
  bar: { w: 1, d: 0.72, h: 1.08 },
  barstool: { w: 0.42, d: 0.42, h: 0.78 },
  range: { w: 1.2, d: 0.85, h: 1 },
  steel: { w: 1.5, d: 0.8, h: 0.92 },
  fridge: { w: 1.3, d: 0.8, h: 2.05 },
  cooler: { w: 0.9, d: 0.8, h: 1.95 },
  // Bedrooms and bathrooms
  bed: { w: 1.16, d: 2.1, h: 0.72 },
  desk: { w: 1.15, d: 0.6, h: 0.76, skirt: [0, 0.42], behind: true },
  wardrobe: { w: 1.2, d: 0.6, h: 2.1 },
  dresser: { w: 1.1, d: 0.5, h: 0.9 },
  nightstand: { w: 0.46, d: 0.42, h: 0.6 },
  sinks: { w: 1.5, d: 0.56, h: 0.88 },
  stall: { w: 1, d: 1.5, h: 2.05 },
  shower: { w: 1.1, d: 1.1, h: 2.2 },
  // Basement
  rows: { w: 0.56, d: 0.56, h: 0.9 },
  lectern: { w: 0.7, d: 0.5, h: 1.18 },
  upright: { w: 1.5, d: 0.64, h: 1.24, skirt: [0, 0.5], behind: true },
  washer: { w: 0.7, d: 0.74, h: 1.9 },
  folding: { w: 1.8, d: 0.8, h: 0.9 },
  boiler: { w: 1.2, d: 1.2, h: 2.2 },
  tank: { w: 0.7, d: 0.7, h: 1.7 },
  racking: { w: 1.2, d: 0.5, h: 2 },
  // Outdoors
  rocker: { w: 0.66, d: 0.8, h: 1.08 },
  topiary: { w: 0.6, d: 0.6, h: 1.75 },
}

// `levels` lists the floors from the bottom up, each with a name, the height of its floor and that of its ceiling.
export function blueprint({ levels, roof }) {
  const parts = [],
    panes = [],
    openings = [], // Doorways and other gaps without glass
    lamps = [],
    furniture = [],
    finishes = [],
    wells = []

  function solid(look, u0, u1, v0, v1, y0, y1, level) {
    if (u1 - u0 > 0.004 && v1 - v0 > 0.004 && y1 - y0 > 0.004)
      parts.push({ look, u0, u1, v0, v1, y0, y1, level })
  }
  // A solid around (u, v), `w` by `d` before it is turned
  function slant(look, u, v, w, d, turn, y0, y1, level) {
    const c = Math.abs(Math.cos(turn)),
      s = Math.abs(Math.sin(turn)),
      a = (w * c + d * s) / 2,
      b = (w * s + d * c) / 2
    parts.push({ look, u0: u - a, u1: u + a, v0: v - b, v1: v + b, y0, y1, level, u, v, w, d, turn })
  }
  // A wall along u or v between two faces, with openings { at, w, y0, y1 } left out of it.
  function wall(look, along, n0, n1, from, to, y0, y1, level, gaps = []) {
    const put = (a, b, lo, hi) =>
      along === 'u' ? solid(look, a, b, n0, n1, lo, hi, level) : solid(look, n0, n1, a, b, lo, hi, level)
    let s = from
    for (const g of [...gaps].sort((a, b) => a.at - b.at)) {
      if (g.kind === 'open') openings.push({ ...g, look, along, n0, n1, level })
      put(s, g.at - g.w / 2, y0, y1)
      put(g.at - g.w / 2, g.at + g.w / 2, y0, g.y0)
      put(g.at - g.w / 2, g.at + g.w / 2, g.y1, y1)
      s = g.at + g.w / 2
    }
    put(s, to, y0, y1)
  }
  function pane(kind, along, n, at, w, y0, y1, out, level, look, style) {
    panes.push({ id: panes.length, kind, along, n, at, w, y0, y1, out, level, look, style })
  }
  // An outside wall with its windows and doorways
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
    // A doorway with a bar has a pane above it and no glass below.
    const gaps = bays.map((b) =>
      b.kind === 'open' && !b.bar
        ? b
        : { at: b.at, w: b.w + 2 * ease, y0: b.kind ? b.y0 : b.y0 - ease, y1: b.y1 + ease },
    )
    wall(look, along, ...n, from, to, y0, y1, level, gaps)
    const glass = ({ at, w, style }, lo, hi, kind = style) =>
      pane('sash', along, face - out * 0.2, at, w, lo, hi, out, level, look, kind)
    for (const b of bays) {
      const { at, bar, kind, style } = b,
        w = b.w + 2 * ease
      const strip = (look, lo, hi) => {
        const across = [at - w / 2, at + w / 2],
          deep = [face - out * 0.27, face - out * 0.13].sort((p, q) => p - q)
        solid(look, ...(along === 'u' ? [...across, ...deep] : [...deep, ...across]), lo, hi, level)
      }
      // A threshold under glass doors keeps bots from taking them for a way through.
      if (style === 'door') strip('curb', b.y0 - ease, b.y0)
      if (!bar) {
        if (!kind) glass(b, b.y0, b.y1)
        continue
      }
      if (kind) openings.push({ look, along, n0: n[0], n1: n[1], at, w, y0: b.y0, y1: bar - ease, level })
      else glass(b, b.y0, bar - ease)
      glass(b, bar + ease, b.y1, 'transom')
      strip('bar', bar - ease, bar + ease)
    }
  }

  // Partitions from floor to ceiling, doorways in them, and closed-off cores
  const inside = (level, along, n0, n1, from, to, gaps, look = 'plaster') =>
    wall(look, along, n0, n1, from, to, levels[level].y, levels[level].ceiling, level, gaps)
  const door = (level, at, w = 1.9, h = 2.35) => open(at, w, levels[level].y, levels[level].y + h)
  const core = (level, u0, u1, v0, v1) =>
    solid('core', u0, u1, v0, v1, levels[level].y, levels[level].ceiling, level)
  // Glass partitions. They break like the windows.
  function glazed(level, along, n, from, to, doors = []) {
    const { y } = levels[level],
      w = 1.45
    inside(
      level,
      along,
      n - 0.05,
      n + 0.05,
      from,
      to,
      [open((from + to) / 2, to - from, y, y + 2.55)],
      'frame',
    )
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

  // A stairwell climbs away from its doorway at `e`, turns on a landing against the far wall at `m` and comes
  // back, passing every floor from the bottom up. `flights` lists the treads in each lane and the turns between
  // one floor and the next.
  function stairwell({ e, m, v0 }, flights) {
    const most = Math.max(...flights.map((f) => f.treads)),
      dir = Math.sign(m - e),
      v1 = v0 + 2 * lane + spine,
      turn = m - dir * (Math.abs(m - e) - 1.45 - most * pitch)
    const w = {
      id: wells.length,
      e,
      m,
      dir,
      v0,
      v1,
      turn,
      u0: Math.min(e, m),
      u1: Math.max(e, m),
      door: (v0 + v1) / 2,
      path: [], // Points a bot walks through, from the lowest doorway to the top one
    }
    wells.push(w)
    const block = (look, a, b, c, d, y0, y1, level) =>
      solid(look, Math.min(a, b), Math.max(a, b), c, d, y0, y1, level)
    const last = levels.length - 1,
      low = levels[0].y,
      top = levels[last].ceiling
    const laneA = [v0, v0 + lane],
      laneB = [v1 - lane, v1]
    const mark = (u, v, y, level) => w.path.push({ u, v, y, level })
    // Lanes meet on the open floor just inside the doorway, short of the wall between them.
    const a = v0 + lane / 2,
      b = v1 - lane / 2,
      lip = turn - dir * (most * pitch + 0.7)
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
    mark(e + dir * 0.75, w.door, levels[last].y, last)
    block('spine', turn - dir * most * pitch, turn, v0 + lane, v0 + lane + spine, low, top, 0)
    for (const [k, { y, ceiling }] of levels.entries())
      wall('well', 'v', ...[e, e - dir * thin].sort((p, q) => p - q), v0 - thin, v1 + thin, y, ceiling, k, [
        open(w.door, 1.7, y, y + 2.3),
      ])
    return w
  }

  // Floor and ceiling finishes. Earlier rooms are cut out of the later, larger ones.
  const taken = levels.map(() => [])
  // Null leaves a floor or ceiling to the building itself.
  function room(level, name, floor, ceiling, ...rects) {
    const list = taken[level]
    for (const rect of rects) {
      for (const piece of cut(rect, list)) finishes.push({ level, name, floor, ceiling, rect: piece })
      list.push(rect)
    }
  }

  // `turn` lays the long side along v. Every lamp can be shot out. `more` says which way a lamp on a wall faces, or
  // that its light reaches several `floors`.
  function lamp(kind, level, u, v, { turn = 0, power = 1, y, dead = false, flicker = false, ...more } = {}) {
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
      ...more,
    })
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
    place(
      'seat',
      -w / 2 - side + 0.1,
      w / 2 + side - 0.1,
      f.behind ? 0 : -f.d / 2 - deep,
      f.d / 2 + deep,
      0.46,
    )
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

  return {
    parts,
    panes,
    openings,
    lamps,
    furniture,
    finishes,
    wells,
    solid,
    slant,
    wall,
    pane,
    facade,
    inside,
    door,
    core,
    glazed,
    stairwell,
    room,
    lamp,
    put,
    shelf,
  }
}

// ---- Finding your way around a finished plan -------------------------------------------------------------
const holds = ([a, b, c, d], u, v, pad) => u > a - pad && u < b + pad && v > c - pad && v < d + pad
function within(ring, u, v) {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j]
    if (b > v !== d > v && u < ((c - a) * (v - b)) / (d - b) + a) odd = !odd
  }
  return odd
}
// `footprints` has the rectangles that make up each floor, `voids` the outline of an opening in it, `decks` the parts
// of it in the open air and `cellar` those dug out of the ground.
export function survey({ levels, footprints, decks = [], cellar, wells, voids = [] }) {
  // Whoever is over an opening is on the floor below it.
  function tier(u, v, y) {
    let k = levels.length - 1
    while (k > 0 && (y < levels[k].y - 0.3 || (voids[k] && within(voids[k], u, v)))) k--
    return k
  }
  const outdoors = footprints.map((list, k) => [...list, ...(decks[k] || [])])
  const on =
    (floors) =>
    (u, v, y, pad = 0) => {
      const k = tier(u, v, y)
      return floors[k].some((r) => holds(r, u, v, pad)) ? k : -1
    }
  return {
    // Is this spot over the cellar, where the ground is dug out?
    under: (u, v) => cellar.some((r) => holds(r, u, v, 0)),
    // The floor someone at this spot is on, or -1 outside the building.
    storey: on(footprints),
    // The same, with balconies counted as part of their floor
    footing: on(outdoors),
    well: (u, v) => wells.find((w) => holds([w.u0, w.u1, w.v0, w.v1], u, v, 0)),
  }
}
export const point = (u, v, y = 0, level = -1) => ({ u, v, y, level })
