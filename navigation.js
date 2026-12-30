import { X, Z, free, clamp, rayWall, indoors, distance } from './public/world.js'

export function clear(a, b, y = 0) {
  return rayWall(a.x, y + 0.6, a.z, b.x - a.x, 0, b.z - a.z, 1, 0.459) >= 1
}

// Each storey has its own walkable cells and cached breadth-first fields.
// The upper grids are local to one building and only built when a bot needs them.
function grid(left, north, w, d, stairs) {
  const y = stairs?.top ?? 0,
    n = w * d,
    edges = Array.from({ length: n }, () => []),
    open = new Uint8Array(n)
  const loc = (i) => ({ x: (i % w) + left + 0.5, z: Math.floor(i / w) + north + 0.5, y })
  const index = (p) => clamp(Math.floor(p.x - left), 0, w - 1) + w * clamp(Math.floor(p.z - north), 0, d - 1)
  function canStand(p, radius) {
    if (stairs) {
      // Keep formation offsets on this floor, clear of the opening and inside the shell.
      if (p.x < left || p.x > left + w || p.z < north || p.z > north + d) return false
      if (Math.abs(p.x - stairs.x) < stairs.w / 2 && Math.abs(p.z - stairs.z) < stairs.d / 2) return false
    }
    return free(p.x, p.z, radius, y)
  }
  for (let i = 0; i < n; i++) {
    const p = loc(i)
    if (!canStand(p, 0.49)) continue
    open[i] = 1
    for (const delta of [-1, -w, -w - 1, -w + 1]) {
      const j = i + delta
      if (open[j] && Math.abs((j % w) - (i % w)) <= 1 && clear(p, loc(j), y)) {
        edges[i].push(j)
        edges[j].push(i)
      }
    }
  }
  function nearest(p) {
    const i = index(p)
    if (open[i] && clear(p, loc(i), y)) return i
    let best = Infinity,
      pick = i
    const blocked = !canStand(p, 0.46)
    for (let r = 1; r <= 16; r++) {
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue
          const j = i + w * dz + dx
          if (!open[j] || j % w !== (i % w) + dx) continue
          const pt = loc(j),
            dist = (pt.x - p.x) ** 2 + (pt.z - p.z) ** 2
          if (dist < best && (blocked || clear(p, pt, y))) {
            best = dist
            pick = j
          }
        }
      if (best < Infinity) break
    }
    return pick
  }
  function walkable(p) {
    return canStand(p, 0.52) ? { x: p.x, z: p.z, y } : loc(nearest(p))
  }
  const fields = new Map()
  function waypoint(p, goal) {
    if (clear(p, goal, y)) return goal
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
      if (next < 0 || !clear(p, loc(next), y)) break
      node = next
    }
    return loc(node)
  }
  return { walkable, waypoint }
}

const ground = grid(-X, -Z, X * 2, Z * 2)
const lofts = new Map()
function upperRoom(p, room = p.y > 0 ? indoors(p.x, p.z) : null) {
  return room?.plan.stairs && p.y >= room.plan.stairs.top ? room : null
}
function level(room) {
  if (!room) return ground
  if (!lofts.has(room)) lofts.set(room, grid(room.l, room.t, room.w, room.d, room.plan.stairs))
  return lofts.get(room)
}
export function walkable(p, anchor = p) {
  return level(upperRoom(anchor)).walkable(p)
}

function landing(stairs, upper) {
  return { x: stairs.x, z: stairs.z + (upper ? -1 : 1) * (stairs.d / 2 + 1.15) }
}

// Route to the near landing first, then stay centred until clear of the far end.
// A bot halfway up can reverse if its order changes or a commander disconnects.
export function waypoint(p, goal) {
  const room = p.y > 0 ? indoors(p.x, p.z) : null
  const from = upperRoom(p, room),
    to = upperRoom(goal)
  const flight = room?.plan.stairs
  if (
    flight &&
    Math.abs(p.x - flight.x) < flight.w / 2 &&
    Math.abs(p.z - flight.z) < flight.d / 2 + 0.48 &&
    (!from || p.z < flight.z)
  )
    return landing(flight, room === to)
  if (from === to) return level(from).waypoint(p, goal)
  const stairs = (from || to).plan.stairs
  const approach = landing(stairs, !!from)
  return distance(p, approach) < 0.65 ? landing(stairs, !from) : level(from).waypoint(p, approach)
}
