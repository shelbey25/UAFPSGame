// The simulation, tactical map and WebGL scene use the same projection as the walk.
import raw from './quad.json' with { type: 'json' }
import props from './props.json' with { type: 'json' }
import { at, local, district } from './district.js'
import { landmarkPlan } from './walking-plan.js'
import { attachLofts } from './lofts.js'
import { plans } from './plans.js'
export const quad = structuredClone(raw)
export const [minX, minZ, maxX, maxZ] = quad.bounds.map((v, i) => v + (i < 2 ? -24 : 24))
export const X = (maxX - minX) / 2,
  Z = (maxZ - minZ) / 2
const marks = landmarkPlan(quad.buildings)
// The buildings that are open on every floor, each described room by room in its own frame. See plans.js.
export const halls = plans.map((plan) => ({ ...marks.placements.find((p) => p.id === plan.id), plan }))
export const [library] = halls
export const hallOf = (id) => halls.find((h) => h.id === id)
export const landmarks = Object.fromEntries(marks.placements.map(({ kind, x, z }) => [kind, { x, z }]))
export const districtPlan = district(quad, marks.ids, marks.entries)
export const buildings = quad.buildings
attachLofts(quad)

export const zones = [
  { name: 'West Lawn', x: -161, z: -25 },
  { name: 'Walk of Champions', x: -380, z: 46 },
  { name: 'Denny Chimes', x: 0, z: -22 },
  { name: 'Gorgas Library', x: 15, z: -136 },
  { name: 'East Lawn', x: 150, z: 40 },
].map((p, i) => ({ ...p, id: 'ABCDE'[i] }))
export const spawns = [
  { x: -195, z: -5.5 },
  { x: 182, z: 73.6 },
]
export const carPads = [
  [-191, -4.7, 1.78],
  [178, 72.8, -1.36],
  [-380, -45, 1.79],
  [-72, 20, 1.78],
  [104, 57.55, -1.36],
  [299, 99.8, -1.36],
]
// Veos wait beside paths and corners with a clear way out: two at each team's start, more by the terminals and on the
// way between them.
export const bikePads = [
  [-188.7, -9.3, 2.36],
  [-189.8, -8.6, 2.41],
  [174.8, 66.2, -1.73],
  [174.8, 64.9, -1.68],
  [-157.2, -20.2, 1.41],
  [-377, 52.3, 0.63],
  [-376.2, 53.1, 0.68],
  [-11.1, -26.8, -2.98],
  [-12.2, -27.2, -2.93],
  [25.1, -130.3, -2.98],
  [23.9, -130.8, -2.93],
  [144.2, 46.2, -1.73],
  [-275.5, -37, 1.88],
  [280.9, 82.4, -1.41],
]
export const indoors = (x, z) => districtPlan.building(x, z, 0)
export function overlaps(b, x, z, r) {
  if (x <= b.l - r || x >= b.r + r || z <= b.t - r || z >= b.b + r) return false
  if (!b.sin && !b.round) return true
  const u = x - b.x,
    v = z - b.z,
    p = Math.abs(u * b.cos - v * b.sin) - b.w / 2,
    q = Math.abs(u * b.sin + v * b.cos) - b.d / 2
  // Curved walls and railings are made of short pieces. A square body would catch on every joint between them.
  return b.round && p > 0 && q > 0 ? Math.hypot(p, q) < r : p < r && q < r
}
// Where a body of radius r just touches b instead of overlapping it at (x, z). It goes out through the nearest face or,
// given the spot it came from, back through the one it faced there.
export function beside(b, x, z, r, from) {
  const { l, r: right, t, b: bottom, cos = 1, sin = 0 } = b,
    mx = (l + right) / 2,
    mz = (t + bottom) / 2,
    w = (b.w ?? right - l) / 2,
    d = (b.d ?? bottom - t) / 2
  const turned = (x, z) => [(x - mx) * cos - (z - mz) * sin, (x - mx) * sin + (z - mz) * cos]
  let [p, q] = turned(x, z)
  if (b.round && Math.abs(p) > w && Math.abs(q) > d) {
    const a = Math.sign(p) * w,
      c = Math.sign(q) * d,
      k = r / Math.hypot(p - a, q - c)
    p = a + (p - a) * k
    q = c + (q - c) * k
  } else {
    const [p0, q0] = from ? turned(...from) : [p, q]
    if (Math.abs(p0) - w > Math.abs(q0) - d) p = Math.sign(p0 || 1) * (w + r)
    else q = Math.sign(q0 || 1) * (d + r)
  }
  return [mx + p * cos + q * sin, mz - p * sin + q * cos]
}
// Bin oriented walls, props and floors in padded cells. A short sweep can
// use one cell. Long rays step through cells, testing each solid only once.
const stride = 12,
  margin = 4,
  cells = new Map()
const key = (i, j) => i * 4096 + j
export const nearby = (x, z) => cells.get(key(Math.floor(x / stride), Math.floor(z / stride))) || empty
const empty = []
function box({ x, z, w, d, yaw = 0, base = 0, h, type, round = false }) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw)
  const hw = (Math.abs(cos) * w + Math.abs(sin) * d) / 2,
    hd = (Math.abs(sin) * w + Math.abs(cos) * d) / 2
  const [l, r, t, b] = [x - hw, x + hw, z - hd, z + hd]
  return { x, z, w, d, yaw, cos, sin, l, r, t, b, base, h, type, round, stamp: 0 }
}
function solid(shape) {
  const { w, d, base = 0, h } = shape
  if (w <= 0 || d <= 0 || h <= base) return
  const o = box(shape)
  for (let i = Math.floor((o.l - margin) / stride); i <= Math.floor((o.r + margin) / stride); i++) {
    for (let j = Math.floor((o.t - margin) / stride); j <= Math.floor((o.b + margin) / stride); j++) {
      const k = key(i, j)
      if (!cells.has(k)) cells.set(k, [])
      cells.get(k).push(o)
    }
  }
}
function put(frame, u, v, w, d, h, base = 0, type = 'wall') {
  const [x, z] = at(frame, u, v)
  solid({ x, z, w, d, yaw: frame.yaw, h, base, type })
}
function front(e, w, h) {
  const gap = e.width / 2
  for (const side of [-1, 1]) {
    const span = w / 2 - side * (e.offset || 0) - gap
    put(e, side * (gap + span / 2), -0.14, span + 0.01, 0.31, h)
  }
  put(e, 0, -0.14, e.width, 0.31, h, (e.rise || 0) + 3.13)
}
function lobby(e) {
  const { width: w, depth: d, rise = 0, stairs = 0, landing = 0, stairWidth = w } = e
  for (const s of [-1, 1]) put(e, s * (w / 2 + 0.06), -d / 2, 0.15, d, rise + 4)
  put(e, 0, -d + 0.1, w, 0.3, rise + 4)
  put(e, 0, -d / 2, w, d, rise + 4, rise + 3.1)
  if (!rise) return
  put(e, 0, -d / 2, w, d, rise, 0, 'tread')
  if (e.twin) {
    const {
      start: [a, b],
      end: [c, f],
      width,
    } = e.twin
    put(e, 0, stairs / 2, 2.8, stairs, rise, 0, 'tread')
    for (const s of [-1, 1]) {
      const length = Math.hypot(a - c, b - f)
      const [x, z] = at(e, s * c, f)
      const dir = { x, z, yaw: e.yaw + Math.atan2(s * (a - c), b - f) }
      for (let i = 0; i < 20; i++)
        put(dir, 0, ((i + 0.5) * length) / 20, width, length / 20, (rise * (20 - i)) / 20, 0, 'tread')
    }
  } else {
    if (landing) put(e, 0, landing / 2, stairWidth, landing, rise, 0, 'tread')
    const n = Math.ceil(rise / 0.18),
      step = (stairs - landing) / n
    for (let i = 0; i < n; i++)
      put(e, 0, landing + (i + 0.5) * step, stairWidth, step, (rise * (n - i)) / n, 0, 'tread')
  }
}
// Someone jumping out of a library window can land on the Little Round House, so it gets a roof of low steps.
const roundHouse = 264810458
function roof({ x, z }, eaves) {
  for (let i = 0; i < 6; i++) {
    const reach = 3.5 - 0.58 * i
    for (let k = 0; k < 4; k++)
      solid({
        x,
        z,
        w: 2 * reach,
        d: 0.83 * reach,
        yaw: (k * Math.PI) / 4,
        base: eaves - 0.3,
        h: eaves + 0.23 * i,
        type: 'tread',
      })
  }
}
const heights = {
  440069743: 35.052,
  [roundHouse]: 4.93,
  260951101: 15,
  260949490: 11,
  235762941: 21,
  '-1639197': 50,
}
for (const b of buildings) {
  const e = b.entry
  const h = (b.h =
    heights[b.id] || Math.max(b.plan?.stairs ? 6.6 : 3.85, b.height || (b.levels || 3) * 4.22 + 0.71))
  if (hallOf(b.id)) continue
  if (b.id === roundHouse) roof(b, h + 0.18)
  for (const edge of b.edges) {
    if (e?.wall === edge) {
      front(e, edge.length, h)
      continue
    }
    if (b.special && e) {
      // The landmark models have recessed entrances. The mapped exterior
      // contour includes some porches and excludes others.
      const [u, v] = local(e, edge.x, edge.z)
      if (Math.abs(u) < edge.length / 2 + e.width / 2 && Math.abs(v) < 8 && Math.cos(edge.yaw - e.yaw) > 0.9)
        continue
    }
    put(edge, 0, -0.14, edge.length + 0.04, 0.31, h)
  }
  if (!e) continue
  if (b.special) front(e, Math.max(12, (e.stairWidth || 0) + 2), h)
  if (b.plan?.stairs) for (const part of b.plan.parts) solid(part)
  else lobby(e)
}
const treads = new Set(['step', 'tread', 'wind', 'ring', 'kick', 'curb'])
// People stop at a railing, bullets and looks go between the balusters.
const typeOf = (look) => (look === 'railing' ? 'rail' : treads.has(look) ? 'tread' : 'wall')
for (const hall of halls)
  for (const { look, u0, u1, v0, v1, y0, y1, ...p } of hall.plan.parts) {
    const type = typeOf(look)
    if (p.turn) {
      const [x, z] = at(hall, p.u, p.v)
      solid({ x, z, w: p.w, d: p.d, yaw: hall.yaw + p.turn, h: y1, base: y0, type, round: true })
    } else put(hall, (u0 + u1) / 2, (v0 + v1) / 2, u1 - u0, v1 - v0, y1, y0, type)
  }
// Glass and light fittings can be shot out, so they are kept apart from the solids: every match breaks its own.
const breakables = ({ panes, lamps }) => [
  ...panes.map(({ along, n, at: s, w, y0, y1 }) => ({
    u: along === 'u' ? s : n,
    v: along === 'u' ? n : s,
    w: along === 'u' ? w : 0.06,
    d: along === 'u' ? 0.06 : w,
    base: y0,
    h: y1,
    type: 'glass',
  })),
  ...lamps.map(({ box: [u0, u1, v0, v1, y0, y1] }) => ({
    u: (u0 + u1) / 2,
    v: (v0 + v1) / 2,
    w: u1 - u0,
    d: v1 - v0,
    base: y0,
    h: y1,
    type: 'lamp',
  })),
]
for (const hall of halls)
  hall.pieces = breakables(hall.plan).map(({ u, v, ...shape }, i) => {
    const [x, z] = at(hall, u, v)
    return { ...box({ ...shape, x, z, yaw: hall.yaw }), id: hall.plan.first + i }
  })
export const fragile = halls.flatMap((hall) => hall.pieces)
// Snapshots carry the broken pieces as one hex digit per four, without the trailing zeros.
export function pack(broken) {
  let mask = ''
  for (let i = 0; i < broken.length; i += 4)
    mask += (broken[i] | (broken[i + 1] << 1) | (broken[i + 2] << 2) | (broken[i + 3] << 3)).toString(16)
  return mask.replace(/0+$/, '')
}
export function unpack(mask = '') {
  return Uint8Array.from(fragile, (_, i) => (parseInt(mask[i >> 2] || '0', 16) >> (i & 3)) & 1)
}
const bounds = (list) =>
  list.reduce(
    (a, o) => ({
      l: Math.min(a.l, o.l),
      r: Math.max(a.r, o.r),
      t: Math.min(a.t, o.t),
      b: Math.max(a.b, o.b),
    }),
    { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity },
  )
for (const hall of halls) {
  hall.windows = hall.pieces.filter((o) => o.type === 'glass')
  hall.block = bounds(hall.pieces)
  hall.pit = bounds(
    hall.plan.cellar.map(([u0, u1, v0, v1]) => {
      const [x, z] = at(hall, (u0 + u1) / 2, (v0 + v1) / 2)
      return box({ x, z, w: u1 - u0, d: v1 - v0, yaw: hall.yaw })
    }),
  )
}
const within = (x, z, { l, r, t, b }, pad = 0) => x >= l - pad && x <= r + pad && z >= t - pad && z <= b + pad
// Height of the bare ground. Only the cellars of these buildings are dug below zero.
export function ground(x, z) {
  for (const hall of halls)
    if (within(x, z, hall.pit)) return hall.plan.under(...local(hall, x, z)) ? hall.plan.levels[0].y : 0
  return 0
}
// Unbroken panes within a stride of someone. `broken` holds one flag per fragile piece.
export function glazing(x, z, broken) {
  for (const { block, windows } of halls)
    if (within(x, z, block, 2))
      return windows.filter(
        (o) => !broken[o.id] && x > o.l - 1.5 && x < o.r + 1.5 && z > o.t - 1.5 && z < o.b + 1.5,
      )
  return empty
}
// Every unbroken piece along a ray, nearest first.
export function pierce(x, y, z, dx, dy, dz, max, broken, pad = 0) {
  const [a, b] = [x + dx * max, z + dz * max],
    found = []
  for (const { block, pieces } of halls) {
    if (
      Math.max(x, a) < block.l ||
      Math.min(x, a) > block.r ||
      Math.max(z, b) < block.t ||
      Math.min(z, b) > block.b
    )
      continue
    for (const o of pieces) {
      if (broken[o.id]) continue
      const t = rayWall(x, y, z, dx, dy, dz, max, pad, [o])
      if (t < max) found.push({ id: o.id, t })
    }
  }
  return found.sort((p, q) => p.t - q.t)
}
// Deterministic fixture positions baked from the walking scene. No WebGL
// dependency or crowd is initialized on the simulation worker.
for (const { x, z, r } of districtPlan.blockers) solid({ x, z, w: 2 * r, d: 2 * r, h: r === 0.33 ? 8 : 1.23 })
for (const [x, z, r] of props) {
  const h = r === 0.42 ? 7 : r === 0.62 ? 15 : r === 1.45 ? 0.92 : r === 0.355 ? 1.03 : r < 0.3 ? 4 : 1.85
  solid({ x, z, w: r * 1.8, d: r * 1.8, h })
}
for (const { x, z } of zones) solid({ x, z, w: 1.12, d: 0.78, h: 1.56 })
export function outside(x, z, r) {
  return x < minX + r || x > maxX - r || z < minZ + r || z > maxZ - r
}
export function sealed(x, z, r) {
  const b = indoors(x, z)
  if (!b || hallOf(b.id)) return false
  const e = b.entry
  if (!e) return true
  const room = b.plan?.room
  if (room) {
    const [u, v] = local(room, x, z)
    if (Math.abs(u) < room.w / 2 && Math.abs(v) < room.d / 2) return false
  }
  const [u, v] = local(e, x, z)
  return !(
    (Math.abs(u) <= e.width / 2 && v >= -e.depth && v < 0.6) ||
    (b.special && v >= 0 && v <= e.stairs + 1 && Math.abs(u) < (e.stairWidth || 14) / 2)
  )
}
let stamp = 0
// Where a falling ray meets the ground. Over the cellar it carries on down to the cellar floor.
function landing(x, y, z, dx, dy, dz, max) {
  if (dy >= 0) return max
  const t = y > 0 ? -y / dy : 0
  if (t >= max) return max
  const low = ground(x + dx * t, z + dz * t)
  return low < 0 || y > 0 ? Math.max(0, Math.min(max, (low - y) / dy)) : 0
}
export function rayWall(x, y, z, dx, dy, dz, max, pad = 0, boxes) {
  let hit = boxes ? max : landing(x, y, z, dx, dy, dz, max)
  const id = ++stamp
  const flat = Math.max(Math.abs(dx), Math.abs(dz))
  const dt = flat ? Math.max(1, 2 * (margin - pad)) / flat : Infinity
  for (let t = 0; t <= hit; t = Math.min(hit, t + dt)) {
    const span = boxes || nearby(x + dx * t, z + dz * t)
    for (const b of span) {
      if (!boxes) {
        if (b.stamp === id) continue
        b.stamp = id
      }
      if (!pad && b.type === 'rail') continue
      let a = 0,
        c = hit
      const base = b.base || 0
      if (dy === 0) {
        if (y < base || y > b.h) continue
      } else {
        const q = (base - y) / dy,
          s = (b.h - y) / dy
        a = Math.max(a, Math.min(q, s))
        c = Math.min(c, Math.max(q, s))
        if (a > c) continue
      }
      let ox = x,
        oz = z,
        vx = dx,
        vz = dz,
        l = b.l,
        r = b.r,
        top = b.t,
        end = b.b
      if (b.sin) {
        ox = (x - b.x) * b.cos - (z - b.z) * b.sin
        oz = (x - b.x) * b.sin + (z - b.z) * b.cos
        vx = dx * b.cos - dz * b.sin
        vz = dx * b.sin + dz * b.cos
        l = -b.w / 2
        r = -l
        top = -b.d / 2
        end = -top
      }
      const i = 1 / (vx || 1e-12),
        j = 1 / (vz || 1e-12)
      const u = (l - pad - ox) * i,
        v = (r + pad - ox) * i
      a = Math.max(a, Math.min(u, v))
      c = Math.min(c, Math.max(u, v))
      if (a > c) continue
      const s = (top - pad - oz) * j,
        f = (end + pad - oz) * j
      a = Math.max(a, Math.min(s, f))
      if (a <= Math.min(c, Math.max(s, f))) hit = a
    }
    if (boxes || t >= hit || flat * (hit - t) <= margin - pad) break
  }
  return hit
}
