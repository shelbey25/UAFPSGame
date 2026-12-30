// Original two-storey play spaces. Only the outside perimeter and entrance
// come from the campus map. This module has no renderer or DOM dependencies.
import { at, inside, local } from './district.js'

const front = 0.16 // Inside the facade's 0.31 m thickness
const wall = 0.17
const top = 3.24,
  ceiling = 3.01,
  roof = 6.24
const flight = 5.58,
  count = 18

// The shell may be concave, or contain an internal courtyard. Clip every
// boundary segment against a strip extending inward from the entrance.
// The nearest point on each side of the door bounds an unobstructed room.
function fit(b) {
  const e = b.entry
  const anchor = at(e, 0, -1)
  if (!inside(...anchor, b.pts) || b.holes?.some((r) => inside(...anchor, r))) return
  const edges = []
  for (const ring of [b.pts, ...(b.holes || [])]) {
    const points = ring.map(([x, z]) => local(e, x, z))
    for (let i = 0; i < points.length; i++) {
      let [x0, z0] = points[i],
        [x1, z1] = points[(i + 1) % points.length]
      if (z0 < z1) {
        ;[x0, x1] = [x1, x0]
        ;[z0, z1] = [z1, z0]
      }
      if (z1 < -front) edges.push({ x0, x1, t0: -z0, t1: -z1 })
    }
  }
  const half = e.wall.length * 0.5
  let best,
    area = 0
  for (let d = 9.3; d <= 18; d += 0.5) {
    let left = Math.min(9, half + e.offset - 0.4)
    let right = Math.min(9, half - e.offset - 0.4)
    const end = d + 0.41
    for (const { x0, x1, t0, t1 } of edges) {
      if (t0 >= end) continue
      const a = t0 < front ? x0 + (x1 - x0) * ((front - t0) / (t1 - t0)) : x0
      const c = t1 > end ? x0 + (x1 - x0) * ((end - t0) / (t1 - t0)) : x1
      if (a > 0 && c > 0) right = Math.min(right, a - 0.41, c - 0.41)
      else if (a < 0 && c < 0) left = Math.min(left, -a - 0.41, -c - 0.41)
      else return best
    }
    const w = left + right
    if (Math.min(left, right) < e.width * 0.5 + 0.39 || w < 5.48) break
    if (d * w > area) {
      area = d * w
      best = { w, d, left, right }
    }
  }
  return best
}

// All dimensions are full spans. Positive t is distance *inside* the door,
// i.e. local -Z. Returned centers are in world space, base and h are absolute.
function build(e, { left, right, w, d }) {
  const parts = []
  function rect(u, t, w, d) {
    const [x, z] = at(e, u, -t)
    return { x, z, w, d, yaw: e.yaw }
  }
  function put(type, u, t, w, d, base, h) {
    parts.push({ ...rect(u, t, w, d), base, h, type })
  }
  const center = (right - left) / 2
  const room = rect(center, (front + d) / 2, w, d - front)
  const side = Math.abs(right - left) < 0.1 ? (e.id % 2 ? -1 : 1) : right > left ? 1 : -1
  const extent = side > 0 ? right : left
  const other = w - extent
  const width = extent < 3.32 ? 1.86 : 2.1
  const x = side * (extent - wall - width / 2)
  const start = (d - flight) / 2 + 0.22
  const end = start + flight
  const middle = (start + end) / 2
  const stairs = { ...rect(x, middle, width, flight), top, count, roof }
  put('floor', center, (front + d) / 2, w, d - front, -0.12, 0)
  put('upper', center, (front + d) / 2, w, d - front, roof, roof + 0.17)
  put('wall', center, d - wall / 2, w, wall, 0, roof)
  for (const u of [-left + wall / 2, right - wall / 2])
    put('wall', u, (front + d - wall) / 2, wall, d - front - wall, 0, roof)

  // Three pieces surround a full-height opening. No floor intersects a stair.
  const main = w - 2 * wall - width
  put('slab', center - (side * width) / 2, (front + d - wall) / 2, main, d - front - wall, ceiling, top)
  put('slab', x, (start + front) / 2, width, start - front, ceiling, top)
  put('slab', x, (end + d - wall) / 2, width, d - end - wall, ceiling, top)
  put('stairwall', x - side * (width / 2 + 0.06), middle, 0.12, flight, 0, top + 0.96)
  put('rail', x, start - 0.06, width, 0.12, top, top + 0.96)
  const pitch = flight / count
  for (let i = 0; i < count; i++)
    put('tread', x, start + (i + 0.5) * pitch, width, pitch, 0, (top * (i + 1)) / count)

  // Furnish the wall opposite the flight. Preserve the straight central aisle
  // and full-width cross aisles at both ends, even in the narrowest shells.
  const theme = Math.abs(e.id) % 4
  if (other > 1.92) {
    for (const base of [0, top]) {
      const flip = (theme % 2 ? 1 : -1) * (base ? -1 : 1)
      const u = -side * (other - wall - 0.31)
      put('shelf', u, middle + flip * 1.49, 0.62, 2.05, base, base + 2.12)
      put('bench', u, middle - flip * 1.49, 0.62, 2.12, base, base + 0.91)
      if (other > 5.62)
        put('desk', -side * (other * 0.48), middle + flip * 0.46, 1.09, 3.02, base, base + 1.04)
    }
  }
  return { room, stairs, parts, side, theme, ceiling, roof }
}

// Called in the gameplay world after district() assigns door frames. The
// walking tour intentionally keeps its original short, single-level lobbies.
export function attachLofts(data) {
  let total = 0
  for (const b of data.buildings) {
    if (b.special || !b.entry?.wall || b.levels === 1 || b.height < roof + 0.2) continue
    if (!b.levels && Math.min(b.r - b.l, b.b - b.t) < 10) continue
    const size = fit(b)
    if (!size) continue
    b.entry.rise = 0
    b.plan = build(b.entry, size)
    total++
  }
  return total
}
