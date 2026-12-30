// Metric building contours, entry landings and the walking capsule. The
// walking tour never constructs a combat Game or opens a multiplayer room.
const specialFaces = new Set([
  'Autherine Lucy Hall',
  'Oliver-Barnard Hall',
  'Tuomey Hall',
  'Doster Hall',
  'Lloyd Hall',
  'Clark Hall',
  'Bidgood Hall',
  'Carmichael Hall',
  'Reese Phifer Hall',
  'McLure Education Library',
  'Rose Administration Building',
])
const hypot = Math.hypot
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export function inside(x, z, points) {
  let odd = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j]
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) odd = !odd
  }
  return odd
}
function segmentDistance(x, z, ax, az, bx, bz) {
  const dx = bx - ax,
    dz = bz - az
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return hypot(x - ax - t * dx, z - az - t * dz)
}
function footprint(b, x, z, gap = 0.33) {
  if (x < b.l - gap || x > b.r + gap || z < b.t - gap || z > b.b + gap) return false
  const polygon = b.pts
  if (inside(x, z, polygon) && !b.holes?.some((p) => inside(x, z, p))) return true
  if (gap > 0)
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        c = polygon[(i + 1) % polygon.length]
      if (segmentDistance(x, z, a[0], a[1], c[0], c[1]) < gap) return true
    }
  return false
}
export function local(e, x, z) {
  const c = Math.cos(e.yaw),
    s = Math.sin(e.yaw),
    dx = x - e.x,
    dz = z - e.z
  return [dx * c - dz * s, dx * s + dz * c]
}
export function at(e, u, v) {
  const c = Math.cos(e.yaw),
    s = Math.sin(e.yaw)
  return [e.x + u * c + v * s, e.z - u * s + v * c]
}
function outline(pts) {
  const ring = [...pts]
  for (let i = 0; i < ring.length && ring.length > 3; i++) {
    if (
      segmentDistance(
        ...ring[i],
        ...ring[(i + ring.length - 1) % ring.length],
        ...ring[(i + 1) % ring.length],
      ) < 0.14
    )
      ring.splice(i--, 1)
  }
  return ring.map(([x, z], i) => {
    const [x2, z2] = ring[(i + 1) % ring.length],
      dx = x2 - x,
      dz = z2 - z
    const edge = { x: (x + x2) * 0.5, z: (z + z2) * 0.5, yaw: Math.atan2(dz, -dx), length: hypot(dx, dz) }
    if (inside(...at(edge, 0, 0.02), ring)) edge.yaw += Math.PI
    return edge
  })
}
function districtDoor(b, data) {
  const known = data.entrances.filter((d) => d.building === b.id)
  // Candidate approaches extend 2.65 m from a wall, with 45 cm of clearance.
  const neighbors = data.buildings.filter(
    (o) => o.r >= b.l - 3.1 && o.l <= b.r + 3.1 && o.t <= b.b + 3.1 && o.b >= b.t - 3.1,
  )
  let best = 0,
    entry
  for (const wall of b.edges) {
    if (wall.length < 1.65) continue
    const [a, d] = local(wall, 0, -93)
    let priority = (13 * d) / hypot(a, d) + Math.min(11, wall.length * 0.48)
    if (b.name === 'Tuomey Hall' || b.name === 'Oliver-Barnard Hall')
      priority += Math.sin(wall.yaw) * (b.name === 'Tuomey Hall' ? -12 : 12)
    for (const hint of known) {
      const [u, v] = local(wall, ...hint.pt)
      if (Math.abs(v) < 0.6 && Math.abs(u) <= wall.length * 0.5) priority += 35
    }
    const width = Math.min(wall.length - 0.36, 2.46)
    const samples = [0, -0.21, 0.21, -0.36, 0.36]
    for (const du of samples) {
      const offset = du * (wall.length - width)
      const [x, z] = at(wall, offset, 0)
      const deep = [6.1, 4.2, 3, 2].find((len) =>
        [-1, 0, 1].every((side) =>
          [0.6, len * 0.55, len].every((v) => inside(...at(wall, offset + side * width * 0.46, -v), b.pts)),
        ),
      )
      if (!deep) continue
      const [fx, fz] = at(wall, offset, 2.65)
      if (neighbors.some((other) => footprint(other, fx, fz, 0.45))) continue
      const [l, t, r, bottom] = data.bounds
      const unreachable = [2.85, -deep].some((v) => {
        const [cx, cz] = at(wall, offset, v)
        return cx < l + 3 || cz < t + 3 || cx > r - 3 || cz > bottom - 3
      })
      const rating = 160 + priority + deep - Math.abs(du) * 27 - (unreachable ? 100 : 0)
      if (rating > best) {
        best = rating
        entry = { id: b.id, x, z, yaw: wall.yaw, width, depth: deep, offset, wall, rise: 0.08, stairs: 0.64 }
      }
    }
  }
  return entry
}
export function district(data, specialIds = [], entries = []) {
  data.buildings = data.buildings.filter((b) => b.kind !== 'roof')
  for (const b of data.buildings) {
    const x = b.pts.map((p) => p[0]),
      z = b.pts.map((p) => p[1])
    b.l = Math.min(...x)
    b.r = Math.max(...x)
    b.t = Math.min(...z)
    b.b = Math.max(...z)
    b.x = (b.l + b.r) * 0.5
    b.z = (b.t + b.b) * 0.5
    b.edges = outline(b.pts)
    b.special = specialIds.includes(b.id)
  }
  const blockers = [],
    grid = new Map()
  for (const b of data.buildings) {
    if (b.id === 260949490) b.name = 'Gorgas House Museum'
    b.entry = b.special ? entries.find((e) => e.id === b.id) : districtDoor(b, data)
    if (!b.special && b.entry) entries.push(b.entry)
    if (b.entry) b.entry.name = b.name
  }
  function block(items) {
    for (const o of items) {
      const k = Math.floor(o.x / 6) * 2048 + Math.floor(o.z / 6)
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(o)
      blockers.push(o)
    }
  }
  // Use the same facade placements for the builder and the walking capsule.
  for (const e of entries) {
    const post = (u, v, r) => {
      const [x, z] = at(e, u, v)
      block([{ x, z, r }])
    }
    if (e.wall && specialFaces.has(e.name)) {
      const w = Math.min(11.6, e.wall.length - 2 * Math.abs(e.offset) - 0.18)
      if (w >= 4.3) {
        const n = w < 7 ? 2 : 4
        e.portico = {
          w,
          d: 2.18,
          columns: Array.from({ length: n }, (_, i) => (i / (n - 1) - 0.5) * (w - 1.1)),
        }
        for (const u of e.portico.columns) post(u, e.portico.d, 0.33)
      }
    }
    if (e.name) {
      // Recessed entrances have a returning wall on the left.
      const right = ['Bidgood Hall', 'English Building', 'Union on Frank'].includes(e.name)
      const px = e.twin ? -9 : (right ? 1 : -1) * ((e.stairWidth || e.width) * 0.5 + 1.48)
      const pz = e.portico ? 4.15 : (e.stairs || 0) + 1.65
      e.plaque = [px, pz]
      for (const dx of [-0.86, 0, 0.86]) post(px + dx, pz, 0.37)
    }
  }
  function near(x, z, r = 0.35) {
    for (let i = Math.floor((x - r - 2) / 6); i <= Math.floor((x + r + 2) / 6); i++)
      for (let j = Math.floor((z - r - 2) / 6); j <= Math.floor((z + r + 2) / 6); j++) {
        const list = grid.get(i * 2048 + j)
        if (list && list.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < (r + o.r) ** 2)) return true
      }
    return false
  }
  // Both lists are static after door placement. Include the lookup margins
  // in each cell to preserve insertion order and avoid allocating per query.
  const cells = new Map()
  function index(field, item, l, t, r, b) {
    for (let i = Math.floor(l / 32); i <= Math.floor(r / 32); i++)
      for (let j = Math.floor(t / 32); j <= Math.floor(b / 32); j++) {
        const key = i * 2048 + j
        if (!cells.has(key)) cells.set(key, { walls: [], doors: [] })
        cells.get(key)[field].push(item)
      }
  }
  for (const b of data.buildings) index('walls', b, b.l - 10, b.t - 10, b.r + 10, b.b + 10)
  for (const e of entries) index('doors', e, e.x - 25, e.z - 25, e.x + 25, e.z + 25)
  function nearby(x, z) {
    return cells.get(Math.floor(x / 32) * 2048 + Math.floor(z / 32))
  }
  function building(x, z, gap = 0.33) {
    const list = gap > 10 ? data.buildings : nearby(x, z)?.walls
    return list?.find((b) => footprint(b, x, z, gap))
  }
  function entrance(x, z, pad = 0.3) {
    return nearby(x, z)?.doors.find((e) => {
      if (Math.abs(e.x - x) > 25 || Math.abs(e.z - z) > 25) return false
      const [u, v] = local(e, x, z)
      return (
        Math.abs(u) <
          (e.twin ? e.twin.start[0] + e.twin.width * 0.5 : (e.stairWidth || e.width) * 0.5) + pad &&
        v >= -e.depth - pad &&
        v <= (e.stairs || 0) + pad + 2
      )
    })
  }
  const mound = data.landmarks.find((l) => l.kind === 'mound')?.pt
  function floor(x, z, last = 0) {
    const [l, t, r, b] = data.bounds
    if (x < l - 24 || x > r + 24 || z < t - 24 || z > b + 24 || near(x, z)) return null
    const room = entrance(x, z, 1)
    if (room) {
      const [u, v] = local(room, x, z),
        side = Math.abs(u)
      const { rise = 0, stairs = 0, landing = 0, stairWidth = room.width } = room
      if (v >= -room.depth + 0.49 && v <= 0.38 && side <= room.width * 0.5 - 0.29) return rise
      if (room.twin && v > 0) {
        const {
          start: [ax, az],
          end: [bx, bz],
          width,
        } = room.twin
        if (v <= stairs + 0.12 && side < 1.4) return rise
        if (segmentDistance(side, v, ax, az, bx, bz) < width * 0.5 - 0.11) {
          return rise * clamp((ax - side) / (ax - bx), 0, 1)
        }
      } else if (v > 0.36 && v <= stairs && side < stairWidth * 0.5 - 0.14) {
        return rise * clamp((stairs - v) / Math.max(0.01, stairs - landing), 0, 1)
      }
    }
    if (building(x, z, 0.32)) return null
    // Four shallow marble risers at Denny Chimes.
    if (Math.abs(x) < 7 && Math.abs(z) < 7) {
      const d = Math.max(Math.abs(x * 0.99 + z * 0.139), Math.abs(-x * 0.139 + z * 0.99))
      if (d < 4.18) return null
      if (d < 5.65) return clamp((5.65 - d) * 0.55, 0, 0.62)
    }
    if (mound) return 1.45 * Math.max(0, 1 - ((x - mound[0]) / 9.2) ** 2 - ((z - mound[1]) / 7.2) ** 2) ** 2
    return 0
  }
  function move(p, dx, dz) {
    const n = Math.max(1, Math.ceil(hypot(dx, dz) / 0.095))
    const attempt = (x, z) => {
      const y = floor(x, z, p.y)
      if (y === null || Math.abs(y - p.y) > 0.32) return false
      p.x = x
      p.z = z
      p.y = y
      return true
    }
    for (let i = 0; i < n; i++) {
      if (!attempt(p.x + dx / n, p.z + dz / n)) {
        attempt(p.x + dx / n, p.z)
        attempt(p.x, p.z + dz / n)
      }
    }
  }
  return { entries, building, entrance, move, floor, block, near, blockers }
}
