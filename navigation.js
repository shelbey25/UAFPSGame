import { X as halfX, Z as halfZ, free, clamp, rayWall, indoors, carPads, streets } from './public/world.js'

// Square cells, open wherever a unit with this much room fits. Carts use a coarser, wider graph.
function graph(cell, room, pad, home, margin = pad, lead = 0) {
  const X = (halfX * 2) / cell,
    Z = (halfZ * 2) / cell,
    n = X * Z,
    edges = Array.from({ length: n }, () => []),
    open = new Uint8Array(n),
    toll = new Uint8Array(n).fill(1)
  const loc = (i) => ({ x: ((i % X) + 0.5) * cell - halfX, z: (Math.floor(i / X) + 0.5) * cell - halfZ })
  const index = (p) =>
    clamp(Math.floor((p.x + halfX) / cell), 0, X - 1) + X * clamp(Math.floor((p.z + halfZ) / cell), 0, Z - 1)
  const fits = (p) => free(p.x, p.z, room) && !(home && indoors(p.x, p.z))
  function clear(a, b, room = pad) {
    return rayWall(a.x, 0.6, a.z, b.x - a.x, 0, b.z - a.z, 1, room) >= 1
  }
  for (let i = 0; i < n; i++) {
    const p = loc(i)
    if (!fits(p)) continue
    open[i] = 1
    // Carts cut across the grass only when it saves a long way around by road.
    if (home)
      toll[i] = streets.some(([x, z, w, d]) => Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2) ? 2 : 5
    for (const delta of [-1, -X, -X - 1, -X + 1]) {
      const j = i + delta
      if (open[j] && Math.abs((j % X) - (i % X)) <= 1 && clear(p, loc(j))) {
        edges[i].push(j)
        edges[j].push(i)
      }
    }
  }
  function nearest(p, direct = true) {
    const i = index(p),
      reaches = (pt) => !direct || clear(p, pt)
    if (open[i] && reaches(loc(i))) return i
    let best = Infinity,
      pick = i
    for (let r = 1; r <= 16; r++) {
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue
          const j = i + X * dz + dx
          if (!open[j]) continue
          const pt = loc(j),
            d = (pt.x - p.x) ** 2 + (pt.z - p.z) ** 2
          if (d < best && (!free(p.x, p.z, pad + 0.001) || reaches(pt))) {
            best = d
            pick = j
          }
        }
      if (best < Infinity) break
    }
    return pick
  }
  // Every unit sharing a destination uses the same cached field, spread outward in order of cost.
  const fields = new Map()
  function spread(dest) {
    let field = fields.get(dest)
    if (!field) {
      field = new Int32Array(n).fill(-1)
      const cost = new Float64Array(n).fill(Infinity),
        queue = [[dest]]
      field[dest] = dest
      cost[dest] = 0
      for (let total = 0; total < queue.length; total++)
        for (const i of queue[total] || []) {
          if (cost[i] < total) continue
          for (const j of edges[i]) {
            const next = total + toll[j]
            if (next >= cost[j]) continue
            cost[j] = next
            field[j] = i
            ;(queue[next] ||= []).push(j)
          }
        }
      if (fields.size >= 60) fields.delete(fields.keys().next().value)
      fields.set(dest, field)
    }
    return field
  }
  // Courtyards a cart can't drive out of are never offered as a destination.
  if (home) {
    const reached = spread(nearest(home))
    for (let i = 0; i < n; i++) if (reached[i] < 0) open[i] = 0
  }
  return {
    clear,
    spot: (p, direct) => loc(nearest(p, direct)),
    waypoint(p, goal) {
      if (clear(p, goal, margin)) return goal
      const dest = nearest(goal),
        field = spread(dest)
      let node = nearest(p)
      for (let i = 0; i < 10 && node !== dest; i++) {
        const next = field[node]
        if (next < 0 || (i >= lead && !clear(p, loc(next), margin))) break
        node = next
      }
      return loc(node)
    },
  }
}
const foot = graph(1, 0.49, 0.459)
// Carts swing wide in a turn, so they need extra margin before cutting a corner.
const wheels = graph(2, 1.75, 1.45, { x: carPads[0][0], z: carPads[0][1] }, 2.3, 2)
export const clear = foot.clear
export const waypoint = foot.waypoint
export function walkable(p) {
  return free(p.x, p.z, 0.52) ? p : foot.spot(p)
}
// The closest place to a goal that a cart can reach, even if riders walk the rest, and the next point on the way.
export const curb = (p) => wheels.spot(p, false)
export const route = wheels.waypoint
