import {
  minX,
  minZ,
  maxX,
  maxZ,
  free,
  clamp,
  rayWall,
  indoors,
  distance,
  quad,
  buildings,
} from './public/world.js'
import { at, local, inside as inRing } from './public/district.js'

// Sweep just above the floor so low stair treads stop ordinary routes.
// Ascents and descents use explicit flight waypoints instead.
export function clear(a, b, pad = 0.459, y = 0) {
  return rayWall(a.x, y + 0.01, a.z, b.x - a.x, 0, b.z - a.z, 1, pad) >= 1
}

function point(frame, u, v, y = 0) {
  const [x, z] = at(frame, u, v)
  return { x, z, y }
}

// Courtyard rings enclosed by a solid facade are not reachable from the street.
const courtyards = buildings.filter((b) => b.holes?.length)
function enclosed(p) {
  return courtyards.some(
    (b) => p.x > b.l && p.x < b.r && p.z > b.t && p.z < b.b && b.holes.some((ring) => inRing(p.x, p.z, ring)),
  )
}

// Rasterize the actual road centrelines once for the cart cost function.
// A narrow road should still have a connected line of low-cost cells.
function roads(w, d, cell) {
  const mask = new Uint8Array(w * d)
  for (const { pts, width } of quad.roads) {
    const r = Math.max(cell * 0.75, width / 2)
    for (let k = 1; k < pts.length; k++) {
      const [x, z] = pts[k - 1],
        [a, b] = pts[k]
      const dx = a - x,
        dz = b - z
      const left = Math.max(0, Math.floor((Math.min(a, x) - r - minX) / cell))
      const north = Math.max(0, Math.floor((Math.min(b, z) - r - minZ) / cell))
      const right = Math.min(w - 1, Math.floor((Math.max(a, x) + r - minX) / cell))
      const south = Math.min(d - 1, Math.floor((Math.max(b, z) + r - minZ) / cell))
      for (let j = north; j <= south; j++) {
        for (let i = left; i <= right; i++) {
          const u = minX + (i + 0.5) * cell - x,
            v = minZ + (j + 0.5) * cell - z
          const t = clamp((u * dx + v * dz) / (dx * dx + dz * dz || 1), 0, 1)
          if ((u - t * dx) ** 2 + (v - t * dz) ** 2 <= r * r) mask[i + j * w] = 1
        }
      }
    }
  }
  return mask
}

const dx = [1, -1, 0, 0, 1, -1, 1, -1],
  dz = [0, 0, 1, -1, 1, -1, -1, 1]

// One sparse search per route. Sample cells and swept edges only as A* visits
// them. Reuse the work arrays via search stamps, retaining only a short path
// per moving unit rather than an entire cost field per destination.
function graph(left, north, right, south, cell, cart = false, upper = null) {
  const w = Math.ceil((right - left) / cell),
    d = Math.ceil((south - north) / cell),
    size = w * d
  const radius = cart ? 1.85 : 0.49,
    pad = cart ? 1.55 : 0.459
  const y = upper?.stairs.top || 0
  const road = cart && roads(w, d, cell)
  const state = new Uint8Array(size),
    checked = new Uint8Array(size),
    edges = new Uint8Array(size)
  const cost = new Float32Array(size),
    parent = new Int32Array(size),
    visited = new Int32Array(size)
  const paths = new WeakMap()
  let search = 0
  const loc = (i) => ({ x: left + ((i % w) + 0.5) * cell, z: north + (Math.floor(i / w) + 0.5) * cell, y })
  function fits(p, r = radius) {
    if (upper) {
      const [u, v] = local(upper.room, p.x, p.z)
      if (Math.abs(u) > upper.room.w / 2 - r || Math.abs(v) > upper.room.d / 2 - r) return false
      const [a, b] = local(upper.stairs, p.x, p.z)
      if (Math.abs(a) < upper.stairs.w / 2 && Math.abs(b) < upper.stairs.d / 2 + r) return false
    }
    return free(p.x, p.z, r, y) && !enclosed(p) && (!cart || !indoors(p.x, p.z))
  }
  function open(i) {
    if (!state[i]) state[i] = fits(loc(i)) ? 2 : 1
    return state[i] === 2
  }
  function nearest(p, visible = false) {
    const col = clamp(Math.floor((p.x - left) / cell), 0, w - 1)
    const row = clamp(Math.floor((p.z - north) / cell), 0, d - 1)
    let best = Infinity,
      pick = -1
    const reach = visible ? Math.ceil(12 / cell) : Math.min(Math.max(w, d), Math.ceil(140 / cell))
    for (let r = 0; r <= reach; r++) {
      for (let j = Math.max(0, row - r); j <= Math.min(d - 1, row + r); j++) {
        for (let i = Math.max(0, col - r); i <= Math.min(w - 1, col + r); i++) {
          if (Math.abs(i - col) !== r && Math.abs(j - row) !== r) continue
          const id = i + j * w
          if (!open(id)) continue
          const q = loc(id),
            dist = distance(q, p)
          if (dist < best && (!visible || clear(p, q, pad, y))) {
            pick = id
            best = dist
          }
        }
      }
      if (best <= r * cell) break
    }
    return pick
  }

  function find(start, end) {
    if (start < 0 || end < 0) return []
    search++
    const ex = end % w,
      ez = Math.floor(end / w)
    function estimate(i) {
      const a = Math.abs((i % w) - ex),
        b = Math.abs(Math.floor(i / w) - ez)
      return Math.max(a, b) + 0.414 * Math.min(a, b)
    }
    const heap = []
    function push(i, from, g) {
      visited[i] = search
      parent[i] = from
      cost[i] = g
      const score = g + 1.2 * estimate(i)
      let n = heap.length
      while (n && heap[(n - 1) >> 1].score > score) {
        heap[n] = heap[(n - 1) >> 1]
        n = (n - 1) >> 1
      }
      heap[n] = { i, score }
    }
    function pop() {
      const i = heap[0].i,
        tail = heap.pop()
      if (heap.length) {
        let n = 0
        while (2 * n + 1 < heap.length) {
          let c = 2 * n + 1
          if (c + 1 < heap.length && heap[c + 1].score < heap[c].score) c++
          if (tail.score <= heap[c].score) break
          heap[n] = heap[c]
          n = c
        }
        heap[n] = tail
      }
      return i
    }
    push(start, -1, 0)
    let best = start,
      count = 0
    // If an order is in a sealed yard, advance to the nearest reachable
    // position without searching the entire campus in one simulation tick.
    while (heap.length && count < 8192) {
      const i = pop()
      if (visited[i] === -search) continue
      visited[i] = -search
      if (estimate(i) < estimate(best)) best = i
      if (i === end) break
      count++
      const p = loc(i)
      for (let k = 0; k < 8; k++) {
        const j = i + dx[k] + dz[k] * w
        if (j < 0 || j >= size || Math.abs((i % w) - (j % w)) > 1 || visited[j] === -search) continue
        const next = cost[i] + (k < 4 ? 1 : 1.414) * (cart && !road[j] ? 1.8 : 1)
        if (visited[j] === search && cost[j] <= next + 0.0001) continue
        if (!open(j)) continue
        const bit = 1 << k,
          back = 1 << (k ^ 1)
        if (!(checked[i] & bit)) {
          checked[i] |= bit
          checked[j] |= back
          if (clear(p, loc(j), pad, y)) {
            edges[i] |= bit
            edges[j] |= back
          }
        }
        if (edges[i] & bit) push(j, i, next)
      }
    }
    const path = []
    for (let i = best; i !== -1; i = parent[i]) path.push(loc(i))
    return path.reverse()
  }

  function waypoint(p, goal) {
    const margin = cart ? 2.3 : pad
    if (distance(p, goal) < 30 && clear(p, goal, margin, y)) return goal
    let path = paths.get(p)
    if (!path || distance(path.goal, goal) > cell || distance(p, path.position) > cell * 3 + 3) {
      const start = nearest(p, true),
        end = nearest(goal, true)
      const points = find(start < 0 && cart ? nearest(p) : start, end)
      path = { goal: { x: goal.x, z: goal.z }, points, cursor: 0 }
      paths.set(p, path)
    }
    path.position = { x: p.x, z: p.z }
    const { points } = path
    // Advance the cursor by actual travel, not by the number of calls. A
    // steering target can sit well ahead of a cart negotiating a corner.
    let cursor = path.cursor
    for (let k = cursor + 1; k < points.length && k <= path.cursor + 8; k++) {
      if (distance(p, points[k]) < distance(p, points[cursor])) cursor = k
    }
    path.cursor = cursor
    for (const gap of cart ? [margin, pad, 0.99] : [pad]) {
      for (let k = Math.min(points.length - 1, cursor + 8); k >= cursor; k--) {
        const dist = distance(p, points[k])
        if (dist > 30 || (cart && dist < 2 && k < points.length - 1)) continue
        if (!clear(p, points[k], gap, y)) continue
        if (k === points.length - 1 && dist < 0.5) paths.delete(p)
        return points[k]
      }
    }
    paths.delete(p)
    return null
  }
  return {
    fits,
    waypoint,
    spot: (p) => {
      const i = nearest(p)
      return i >= 0 ? loc(i) : null
    },
  }
}

const ground = graph(minX, minZ, maxX, maxZ, 3)
let wheels
function carts() {
  return (wheels ||= graph(minX, minZ, maxX, maxZ, 4, true))
}
// Drivers check arrival every tick, including on orders deep inside a building.
const stops = new WeakMap()
export function curb(p) {
  const saved = stops.get(p)
  if (saved && saved.x === p.x && saved.z === p.z) return saved.stop
  const stop = carts().spot(p) || { x: p.x, z: p.z }
  stops.set(p, { x: p.x, z: p.z, stop })
  return stop
}
export function route(p, goal) {
  return carts().waypoint(p, goal) || goal
}

// Fine grids are local to occupied buildings. Both the lobby and loft may be
// rotated relative to the world, so enclose the rotated rectangle in the grid.
const lobbies = new WeakMap(),
  lofts = new WeakMap()
function floorGraph(b, upstairs) {
  const cache = upstairs ? lofts : lobbies
  if (!cache.has(b)) {
    const r = b.plan.room
    const side = Math.hypot(r.w, r.d) / 2 + (upstairs ? 0 : 3)
    cache.set(b, graph(r.x - side, r.z - side, r.x + side, r.z + side, 0.6, false, upstairs ? b.plan : null))
  }
  return cache.get(b)
}

function upperRoom(p) {
  const b = p.y > 0 && indoors(p.x, p.z)
  return b?.plan?.stairs && p.y >= b.plan.stairs.top - 0.001 ? b : null
}

export function walkable(p, anchor = p) {
  const b = upperRoom(anchor)
  if (b) {
    const floor = floorGraph(b, true)
    return floor.fits(p, 0.52)
      ? { x: p.x, z: p.z, y: b.plan.stairs.top }
      : floor.spot(p) || { x: anchor.x, z: anchor.z, y: b.plan.stairs.top }
  }
  // A formation offset can land beyond a wall or in the next building.
  // Shorten it toward the leader instead of leaving the group to detour.
  if (anchor !== p && free(anchor.x, anchor.z) && !clear(anchor, p)) {
    for (let i = 7; i > 0; i--) {
      const x = anchor.x + ((p.x - anchor.x) * i) / 8,
        z = anchor.z + ((p.z - anchor.z) * i) / 8
      if (free(x, z, 0.49) && clear(anchor, { x, z })) return { x, z, y: 0 }
    }
    return { x: anchor.x, z: anchor.z, y: 0 }
  }
  if (ground.fits(p, 0.52)) return { x: p.x, z: p.z, y: 0 }
  // Consoles are solid. Prefer a nearby interaction point to a coarse cell
  // which may be outside the terminal's reach.
  for (let ring = 1; ring <= 6; ring++) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const q = { x: p.x + 0.65 * ring * Math.cos(a), z: p.z + 0.65 * ring * Math.sin(a), y: 0 }
      if (ground.fits(q, 0.52)) return q
    }
  }
  return ground.spot(p) || p
}

function landing(stairs, upper) {
  return point(stairs, 0, (upper ? -1 : 1) * (stairs.d / 2 + 0.83), upper ? stairs.top : 0)
}

function groundRoute(p, goal) {
  if (distance(p, goal) < 30 && clear(p, goal)) return goal
  const from = indoors(p.x, p.z),
    to = indoors(goal.x, goal.z)
  // The coarse outdoor lattice need not sample narrow doorways. Enter and
  // leave on the doorway axis, then use the lobby grid for any furniture.
  if (from?.plan?.room) {
    const end = from === to || !from.entry ? goal : point(from.entry, 0, 1.5)
    return floorGraph(from, false).waypoint(p, end) || end
  }
  if (to?.entry) {
    const outside = point(to.entry, 0, 1.5)
    if (distance(p, outside) < 9) {
      const inside = point(to.entry, 0, -1.4)
      if (clear(p, inside)) return inside
      if (to.plan?.room) return floorGraph(to, false).waypoint(p, outside) || outside
    }
    goal = outside
  }
  return ground.waypoint(p, goal) || goal
}

// Route to the near landing first, then stay centered until clear of the far
// end. A bot already on the flight can reverse immediately on a new order.
export function waypoint(p, goal) {
  const room = indoors(p.x, p.z)
  const from = upperRoom(p),
    to = upperRoom(goal)
  const flight = room?.plan?.stairs
  if (flight) {
    const [u, v] = local(flight, p.x, p.z)
    if (Math.abs(u) < flight.w / 2 && Math.abs(v) < flight.d / 2 + 0.48 && (!from || v < 0)) {
      return landing(flight, room === to)
    }
  }
  if (from === to) return from ? floorGraph(from, true).waypoint(p, goal) || goal : groundRoute(p, goal)
  const stairs = (from || to).plan.stairs,
    approach = landing(stairs, !!from)
  if (distance(p, approach) < 0.65) return landing(stairs, !from)
  return from ? floorGraph(from, true).waypoint(p, approach) || approach : groundRoute(p, approach)
}
