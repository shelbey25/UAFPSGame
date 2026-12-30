// The simulation, tactical map and WebGL scene use the same projection as the walk.
import raw from './quad.json' with { type: 'json' }
import props from './props.json' with { type: 'json' }
import { at, local, district } from './district.js'
import { landmarkPlan } from './walking-plan.js'
import { attachLofts } from './lofts.js'
export const quad = structuredClone(raw)
export const [minX, minZ, maxX, maxZ] = quad.bounds.map((v, i) => v + (i < 2 ? -24 : 24))
export const X = (maxX - minX) / 2,
  Z = (maxZ - minZ) / 2
const marks = landmarkPlan(quad.buildings)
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
export const indoors = (x, z) => districtPlan.building(x, z, 0)
export function overlaps(b, x, z, r) {
  if (x <= b.l - r || x >= b.r + r || z <= b.t - r || z >= b.b + r) return false
  if (!b.sin) return true
  const u = x - b.x,
    v = z - b.z
  return Math.abs(u * b.cos - v * b.sin) < b.w / 2 + r && Math.abs(u * b.sin + v * b.cos) < b.d / 2 + r
}
// Bin oriented walls, props and floors in padded cells. A short sweep can
// use one cell. Long rays step through cells, testing each solid only once.
const stride = 12,
  margin = 4,
  cells = new Map()
const key = (i, j) => i * 4096 + j
export const nearby = (x, z) => cells.get(key(Math.floor(x / stride), Math.floor(z / stride))) || empty
const empty = []
function solid({ x, z, w, d, yaw = 0, base = 0, h, type }) {
  if (w <= 0 || d <= 0 || h <= base) return
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw)
  const hw = (Math.abs(cos) * w + Math.abs(sin) * d) / 2,
    hd = (Math.abs(sin) * w + Math.abs(cos) * d) / 2
  const o = { x, z, w, d, yaw, cos, sin, l: x - hw, r: x + hw, t: z - hd, b: z + hd, base, h, type, stamp: 0 }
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
const heights = {
  440069743: 35.052,
  130596789: 22,
  260951101: 15,
  260949490: 11,
  235762941: 21,
  '-1639197': 50,
}
for (const b of buildings) {
  const e = b.entry
  const h = (b.h =
    heights[b.id] || Math.max(b.plan?.stairs ? 6.6 : 3.85, b.height || (b.levels || 3) * 4.22 + 0.71))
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
  if (!b) return false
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
export function rayWall(x, y, z, dx, dy, dz, max, pad = 0, boxes) {
  let hit = dy < 0 ? Math.min(max, -y / dy) : max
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
