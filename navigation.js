import { X as halfX, Z as halfZ, free, clamp, rayWall } from './public/world.js'

const X = halfX * 2,
  Z = halfZ * 2,
  n = X * Z,
  edges = Array.from({ length: n }, () => []),
  open = new Uint8Array(n)
const loc = (i) => ({ x: (i % X) - halfX + 0.5, z: Math.floor(i / X) - halfZ + 0.5 })
const index = (p) => clamp(Math.floor(p.x + halfX), 0, X - 1) + X * clamp(Math.floor(p.z + halfZ), 0, Z - 1)
export function clear(a, b) {
  return rayWall(a.x, 0.6, a.z, b.x - a.x, 0, b.z - a.z, 1, 0.459) >= 1
}
for (let i = 0; i < n; i++) {
  const p = loc(i)
  if (!free(p.x, p.z, 0.49)) continue
  open[i] = 1
  for (const delta of [-1, -X, -X - 1, -X + 1]) {
    const j = i + delta
    if (open[j] && Math.abs((j % X) - (i % X)) <= 1 && clear(p, loc(j))) {
      edges[i].push(j)
      edges[j].push(i)
    }
  }
}
function nearest(p) {
  const i = index(p)
  if (open[i] && clear(p, loc(i))) return i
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
        if (d < best && (!free(p.x, p.z) || clear(p, pt))) {
          best = d
          pick = j
        }
      }
    if (best < Infinity) break
  }
  return pick
}
export function walkable(p) {
  return free(p.x, p.z, 0.52) ? p : loc(nearest(p))
}
// Every unit sharing a destination uses the same cached breadth-first field.
const fields = new Map()
export function waypoint(p, goal) {
  if (clear(p, goal)) return goal
  const dest = nearest(goal)
  let field = fields.get(dest)
  if (!field) {
    field = new Int32Array(n).fill(-1)
    const queue = [dest]
    field[dest] = dest
    for (let i = 0; i < queue.length; i++) {
      for (const j of edges[queue[i]])
        if (field[j] === -1) {
          queue.push(j)
          field[j] = queue[i]
        }
    }
    if (fields.size >= 60) fields.delete(fields.keys().next().value)
    fields.set(dest, field)
  }
  let node = nearest(p)
  for (let i = 0; i < 10 && node !== dest; i++) {
    const next = field[node]
    if (next < 0 || !clear(p, loc(next))) break
    node = next
  }
  return loc(node)
}
