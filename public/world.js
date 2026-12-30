import { plan } from './interiors.js'
// Game coordinates are in arena metres, with north toward -Z.
export const X = 158,
  Z = 132,
  LIMIT = 600,
  DURATION = 420,
  RADIUS = 10
export const teams = ['Crimson', 'Cobalt']
export const kits = [
  {
    name: 'AR-28',
    type: 'Assault rifle',
    mag: 30,
    damage: 28,
    delay: 0.102,
    reload: 1.75,
    kick: 0.016,
    spread: 0.023,
    range: 105,
  },
  {
    name: 'SR-7',
    type: 'Sniper rifle',
    mag: 5,
    damage: 87,
    delay: 1.13,
    reload: 2.7,
    kick: 0.065,
    spread: 0.069,
    range: 240,
  },
  {
    name: 'P-12',
    type: 'Pistol',
    mag: 14,
    damage: 36,
    delay: 0.215,
    reload: 1.35,
    kick: 0.024,
    spread: 0.028,
    range: 72,
  },
]
export const mods = ['Laser', 'Thermal', 'Stabilizer']
// The six Point coordinates in Tuscaloosa-Tour.kmz, projected using the
// local metres per degree in Tuscaloosa-Layout.txt. Use one horizontal
// scale for the entire tour. Footprints and all other streets are game art.
const longitude = -87.54632,
  latitude = 33.2099
function site(lon, lat) {
  return { x: 9 + ((lon - longitude) * 93230) / 5, z: -56 - ((lat - latitude) * 110910) / 5 }
}
export const landmarks = {
  chimes: site(longitude, latitude),
  library: site(-87.54605, 33.21176),
  museum: site(-87.54768, 33.21261),
  smith: site(-87.5439, 33.21188),
  coleman: site(-87.5397, 33.20276),
  stadium: site(-87.55028, 33.20833),
}
const { chimes, library, museum, smith, coleman, stadium } = landmarks
export const zones = [
  { name: 'The Strip', x: -111, z: 15 },
  { name: 'Bryant-Denny', x: stadium.x - 7, z: stadium.z },
  { name: 'Denny Chimes', x: chimes.x, z: chimes.z + 7 },
  { name: 'Gorgas Library', x: library.x, z: library.z + 18 },
  { name: 'Fraternity Row', x: 112, z: 6 },
].map((v, i) => ({ ...v, id: 'ABCDE'[i] }))
export const spawns = [
  { x: -137, z: 14 },
  { x: 137, z: -28 },
]
export const carPads = [
  [-134, 17.8, 1.57],
  [134, -31.8, -1.57],
  [-17, 16, 1.57],
  [64, -58, -1.57],
  [-102, 54, 0],
  [104, 79, 0],
  [-34, -58, -1.57],
  [63, 53, 1.57],
]
export const streets = [
  [0, 16, 316, 10],
  [-134, 0, 8, 264],
  [-89, 74, 8, 116],
  [-26, 14, 8, 236],
  [55, 30, 8, 204],
  [132, -32, 8, 200],
  [98, 92, 7, 80],
  [0, 54, 316, 7],
  [-30, 84, 256, 7],
  [-91, -58, 134, 7],
  [99, -58, 118, 7],
  [-92, -102, 132, 7],
  [1, -30, 54, 7],
  [106, -30, 104, 7],
  [99, -78, 118, 6],
  [0, 123, 316, 6],
]
export const walks = [
  // Walks edge the lawn. Leave the view from Chimes to the library open.
  [chimes.x, -17, 4, 66],
  [library.x, -84, 5, 8],
  [0, -48, 52, 4],
  [-6, -68, 3, 40],
  [30, -68, 3, 40],
  [17, -75, 78, 3],
  [museum.x, -94, 3, 31],
  [smith.x, -78, 4, 27],
  [stadium.x, -51, 8, 14],
  [stadium.x, 9, 8, 14],
  [coleman.x, 69, 8, 31],
  [-109, 13, 5, 33],
  [108, -1, 5, 35],
  [11, 47, 5, 50],
  [85, -39, 4, 128],
  [-56, 52, 4, 76],
  [32, 99, 5, 48],
]
export const blocks = []
function block(kind, x, z, w, d, h, name = '', rot = 0) {
  blocks.push({ kind, x, z, w, d, h, name, rot, l: x - w / 2, r: x + w / 2, t: z - d / 2, b: z + d / 2 })
}
block('chimes', chimes.x, chimes.z, 5.6, 5.6, 35.052, 'Denny Chimes')
block('hall', library.x, library.z, 42, 19, 13, 'Gorgas Library')
block('house', museum.x, museum.z, 16, 13, 9, 'Gorgas House Museum')
block('hall', smith.x, smith.z, 22, 16, 12, 'Smith Hall')
block('coliseum', coleman.x, coleman.z, 42, 36, 15, 'Coleman Coliseum', Math.PI)
block('stadium', stadium.x, stadium.z, 49, 46, 25, 'Bryant-Denny Stadium', Math.PI)
block('center', -60, -81, 40, 18, 12, 'Student Center')
for (const [x, z, w, d, h, n, r] of [
  [-111, -3, 18, 14, 8, 'Rounders'],
  [-125, -3, 9, 14, 8, 'Records'],
  [-96, -3, 10, 14, 6, 'The Deli'],
  [-114, 34, 27, 13, 8, 'The Strip', Math.PI],
  [-96, 34, 6, 13, 7, 'Coffee', Math.PI],
  [-54, 34, 32, 15, 11, 'Reese Hall', Math.PI],
  [-48, 69, 27, 14, 9, 'Ferguson Hall'],
  [41, -41, 14, 17, 11, 'Woods Hall'],
  [-107, -79, 24, 14, 11, 'Presidential'],
  [35, 68, 24, 13, 10, 'Burke Hall', Math.PI],
  [79, 71, 25, 13, 10, 'Moore Hall', Math.PI],
  [-109, 100, 26, 12, 8, 'West Hall', Math.PI],
  [37, -2, 14, 14, 10, 'Clark Hall'],
  [72, 33, 17, 14, 10, 'Arts Hall', Math.PI],
  [-110, -38, 23, 13, 10, 'Bryant Hall'],
  [-55, -117, 25, 12, 9, 'West Wing'],
  [107, -99, 23, 14, 11, 'East Hall'],
  [105, 34, 20, 14, 11, 'Recreation', Math.PI],
])
  block(x < -88 && z >= -4 && z <= 35 ? 'shop' : 'hall', x, z, w, d, h, n, r || 0)
for (const x of [73, 95, 117]) for (const z of [-44, -10]) block('house', x, z, 16, 13, 8, 'Fraternity Row')
for (const x of [-12, 10, 32]) block('house', x, 35, 16, 13, 9, 'Sorority Row', Math.PI)
for (const x of [-11, 11]) block('house', x, 69, 16, 13, 8, 'Sorority Row')
for (const x of [-147, 145]) for (const z of [-94, -5, 36]) block('hall', x, z, 12, 18, 10)
for (const x of [-67, -33, 0, 50, 75]) block('hall', x, 103, 17, 12, 11)
// Low cover and taller supply stacks leave multiple sight lines through each zone.
for (const [x, z, w, d, h] of [
  [-119, 7, 4, 2],
  [-103, 24, 5, 2],
  [-98, 8, 3, 3, 2.15],
  [-119, 24, 2, 3, 2.15],
  [-98, -20, 5, 2],
  [-120, -21, 3, 3, 2],
  [-122, 60, 2, 6],
  [-98, 70, 7, 2],
  [-77, 31, 3, 6],
  [-77, 46, 2, 4, 2.15],
  [-34, 42, 2, 6],
  [-52, 8, 6, 2],
  [-77, 7, 4, 2],
  [-34, -19, 3, 3, 2.15],
  [-43, -49, 6, 2],
  [-74, -51, 4, 2, 2.15],
  [-17, 5, 3, 3, 2.15],
  [-2, 6, 5, 2],
  [16, 5, 3, 3, 2.15],
  [4, -10, 3, 2],
  [25, 9, 4, 2],
  [-8, -16, 2, 5],
  [22, -22, 3, 4, 2.15],
  [1, -21, 3, 2],
  [-17, -37, 6, 2],
  [-3, -45, 3, 3, 2.15],
  [17, -43, 6, 2],
  [1, -58, 2, 5],
  [21, -60, 3, 3, 2.15],
  [-14, -69, 2, 6],
  [3, -83, 3, 2, 2.15],
  [25, -81, 5, 2],
  [-40, -64, 6, 2],
  [-60, -65, 3, 2],
  [45, 8, 2, 3, 2.15],
  [66, 8, 5, 2],
  [83, 1, 3, 3, 2.15],
  [98, 7, 4, 2],
  [106, 2, 2, 3, 2.15],
  [120, 7, 3, 2],
  [123, 25, 3, 5],
  [91, 28, 3, 4, 2.15],
  [91, 61, 2, 3],
  [-19, 79, 2, 3],
  [43, 47, 4, 2],
  [15, 59, 3, 3, 2.15],
  [83, -21, 4, 2],
  [106, -23, 3, 3, 2.15],
  [62, -37, 2, 5],
  [115, -54, 4, 2],
  [117, 76, 6, 2],
  [143, 72, 3, 4, 2.15],
  [89, -67, 4, 2],
  [-109, 47, 4, 2],
  [42, -65, 2, 3],
  [72, 61, 3, 3, 2.15],
])
  block('cover', x, z, w, d, h || 1.12)
for (const [x, z, w, d] of [
  [-14, -8, 8, 1.5],
  [31, 8, 6, 1.5],
  [-15, -49, 1.5, 9],
  [26, -49, 1.5, 9],
  [15, -16, 5, 1.5],
  [-6, -24, 7, 1.5],
  [-36, -38, 1.5, 9],
  [-81, 39, 1.5, 9],
  [-85, -76, 2, 11],
  [84, -7, 1.5, 11],
  [60, 40, 1.5, 12],
  [96, 45, 10, 2],
  [-5, 25, 10, 2],
  [26, 25, 10, 2],
  [-111, 69, 13, 2],
  [-117, -51, 5, 2],
  [17, 78, 6, 2],
  [108, 70, 2, 10],
])
  block('hedge', x, z, w, d, 1.32)
export function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const rand = rng(379)
function placeTree(x, z) {
  if (
    (Math.abs(x - coleman.x) < 15 && z > 65 && z < coleman.z) ||
    (z < chimes.z && z > library.z && x > -5 && x < 27) ||
    walks.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 && Math.abs(z - b) < d / 2) ||
    blocks.some((b) => x > b.l - 2.4 && x < b.r + 2.4 && z > b.t - 2.4 && z < b.b + 2.4) ||
    streets.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 1 && Math.abs(z - b) < d / 2 + 1) ||
    zones.some((p) => Math.hypot(x - p.x, z - p.z) < 9) ||
    spawns.some((p) => Math.hypot(x - p.x, z - p.z) < 12) ||
    carPads.some(([a, b]) => Math.hypot(x - a, z - b) < 6)
  )
    return
  block('tree', x, z, 0.78, 0.78, 5)
}
for (let x = -150; x <= 150; x += 14) {
  placeTree(x, 8)
  placeTree(x + 3, 24)
}
for (let x of [-18, -3, 28, 47]) for (let z = -86; z < 4; z += 12) placeTree(x, z)
for (let i = 0; i < 240; i++) placeTree(Math.round(rand() * 302 - 151), Math.round(rand() * 248 - 124))
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const buildings = blocks.filter((o) => !['tree', 'cover', 'hedge'].includes(o.kind))
for (const o of buildings) {
  o.plan = plan(o)
  o.porch = Math.max(o.h - 1.65, (o.plan.stairs?.top || 0) + 3.31)
}
// Colliders for visible consoles and architectural columns outside the shell.
const solids = [...blocks]
function post(x, z, w, d, h) {
  solids.push({ l: x - w / 2, r: x + w / 2, t: z - d / 2, b: z + d / 2, h })
}
for (const z of zones) post(z.x, z.z, 1.12, 0.78, 1.56)
for (const o of buildings) {
  if (o.kind === 'stadium') {
    for (const s of [-1, 1]) {
      for (let i = -12; i <= 12; i += 4) if (i !== 0) post(o.x + i, o.z + s * 16.8, 0.41, 0.42, 6)
      for (let i = -5; i <= 5; i++) if (i) post(o.x + i * 4, o.z + (s * o.d) / 2, 1.3, 3.8, 20)
    }
  } else if (o.name && ['house', 'hall', 'center'].includes(o.kind)) {
    const sw = Math.min(24, o.w - 1),
      count = sw > 17 ? 8 : 6
    for (let i = 0; i < count; i++)
      post(
        o.x + (i / (count - 1) - 0.5) * (sw - 1.6),
        o.z + (o.rot ? -1 : 1) * (o.d / 2 + 1.35),
        0.66,
        0.66,
        o.porch,
      )
  }
}
export const indoors = (x, z) => buildings.find((o) => x > o.l && x < o.r && z > o.t && z < o.b)
export const overlaps = (b, x, z, r) => x > b.l - r && x < b.r + r && z > b.t - r && z < b.b + r
// The navigation grid casts many short rays. Cache nearby shells once and
// only expand the interior parts of a building when its bounds overlap.
const cellSize = 12,
  margin = 3
const columns = Math.ceil((2 * X) / cellSize),
  rows = Math.ceil((2 * Z) / cellSize)
const cells = Array.from({ length: columns * rows }, (_, i) => {
  const x = (i % columns) * cellSize - X,
    z = Math.floor(i / columns) * cellSize - Z
  return solids.filter(
    (o) =>
      o.r >= x - margin && o.l <= x + cellSize + margin && o.b >= z - margin && o.t <= z + cellSize + margin,
  )
})
function nearby(x, z, reach) {
  if (reach > margin || Math.abs(x) >= X || Math.abs(z) >= Z) return solids
  return cells[Math.floor((x + X) / cellSize) + columns * Math.floor((z + Z) / cellSize)]
}
// Point-height test used for projectiles, spawn checks and route nodes.
export function free(x, z, r = 0.46, y = 0, extra = []) {
  if (Math.abs(x) >= X - r || Math.abs(z) >= Z - r) return false
  for (const o of nearby(x, z, r)) {
    if (y >= o.h || !overlaps(o, x, z, r)) continue
    if (!o.plan) return false
    for (const b of o.plan.parts) if (y >= b.base && y < b.h && overlaps(b, x, z, r)) return false
  }
  return !extra.some((b) => y >= (b.base || 0) && y < b.h && overlaps(b, x, z, r))
}

const bodyHeight = 1.98,
  stepHeight = 0.24
// Return the gap containing the player's feet. Sweep between its floor and
// ceiling, so jumps and long falls can't tunnel through thin floor slabs.
// Snapshots round to millimetres; tolerate that rounding on the treads.
function clearance(x, z, r, y, extra, stepping = false) {
  if (Math.abs(x) >= X - r || Math.abs(z) >= Z - r) return null
  let floor = 0,
    ceiling = Infinity
  function include(b) {
    if (b.h <= y + 0.00051 || (stepping && b.type === 'tread' && b.h <= y + stepHeight))
      floor = Math.max(floor, b.h)
    else ceiling = Math.min(ceiling, b.base || 0)
  }
  for (const o of nearby(x, z, r)) {
    if (!overlaps(o, x, z, r)) continue
    if (!o.plan) include(o)
    else for (const b of o.plan.parts) if (overlaps(b, x, z, r)) include(b)
  }
  for (const b of extra) if (overlaps(b, x, z, r)) include(b)
  if (Math.max(y, floor) + bodyHeight > ceiling + 1e-6) return null
  return { floor, ceiling }
}
export function groundAt(p) {
  return clearance(p.x, p.z, 0.46, p.y, [])?.floor ?? 0
}
export function move(p, dx, dz, r = 0.46, extra = []) {
  function axis(x, z) {
    const space = clearance(x, z, r, p.y, extra, p.ground)
    if (!space) return
    p.x = x
    p.z = z
    if (p.ground && Math.abs(space.floor - p.y) <= stepHeight) p.y = space.floor
  }
  if (dx) axis(p.x + dx, p.z)
  if (dz) axis(p.x, p.z + dz)
}
export function stepFoot(p, input, dt, extra = []) {
  let { f, s, yaw, run, aim, crouch } = input
  const sprint = run && !aim && !crouch && f > 0 && !input.fire
  const speed =
    p.rooted > 0 ? 0 : (crouch ? 2.1 : aim ? 2.95 : sprint ? 7.85 : 4.65) * (p.slow > 0 ? 0.42 : 1)
  const k = speed / Math.max(1, Math.hypot(f, s)),
    c = Math.cos(yaw),
    a = Math.sin(yaw)
  p.crouch = !!crouch
  if (input.jump && !p.rooted && p.ground && !crouch) {
    p.vy = 7.6
    p.ground = false
  }
  const space = clearance(p.x, p.z, 0.46, p.y, extra)
  if (!space) return
  p.vy -= 19 * dt
  const maxY = space.ceiling - bodyHeight
  p.y = clamp(p.y + p.vy * dt, space.floor, maxY)
  p.ground = p.y === space.floor
  if (p.ground || p.y === maxY) p.vy = 0
  // Match acceleration and braking on the server and in client prediction.
  const damp = p.rooted || p.ai || p.bot ? 1 : 1 - Math.exp(-dt * (p.ground ? (s || f ? 13 : 19) : 4.8))
  const vx = (a * f + c * s) * k,
    vz = (-c * f + a * s) * k
  p.vx = (p.vx || 0) * (1 - damp) + vx * damp
  p.vz = (p.vz || 0) * (1 - damp) + vz * damp
  const x = p.x,
    z = p.z
  move(p, p.vx * dt, p.vz * dt, 0.46, extra)
  if (Math.abs(p.x - x) < 0.0001) p.vx = 0
  if (Math.abs(p.z - z) < 0.0001) p.vz = 0
}
export function rayWall(x, y, z, dx, dy, dz, max, pad = 0, boxes = solids) {
  if (boxes === solids) boxes = nearby(x, z, pad + max * Math.max(Math.abs(dx), Math.abs(dz)))
  let hit = max
  const ix = 1 / (dx || 1e-9),
    iy = 1 / (dy || 1e-9),
    iz = 1 / (dz || 1e-9)
  for (const b of boxes) {
    const a = (b.l - pad - x) * ix,
      c = (b.r + pad - x) * ix
    const near = Math.max(0, Math.min(a, c)),
      far = Math.min(hit, Math.max(a, c))
    if (near > far) continue
    const d = (b.t - pad - z) * iz,
      e = (b.b + pad - z) * iz
    const lo = Math.max(near, Math.min(d, e)),
      hi = Math.min(far, Math.max(d, e))
    if (lo > hi) continue
    if (b.plan) {
      hit = rayWall(x, y, z, dx, dy, dz, hit, pad, b.plan.parts)
      continue
    }
    const h = ((b.base || 0) - y) * iy,
      j = (b.h - y) * iy
    const enter = Math.max(lo, Math.min(h, j))
    if (enter <= Math.min(hi, Math.max(h, j))) hit = enter
  }
  return dy < 0 ? Math.min(hit, -y / dy) : hit
}

// In rover space X runs across the axle and Z runs along the chassis.
export function carCover(cars, x, y, z, dx, dy, dz, max) {
  let hit = max
  for (const c of cars) {
    if (c.driver >= 0) continue
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw),
      u = x - c.x,
      v = z - c.z
    const rx = b * u + a * v,
      rz = a * u - b * v
    const ix = 1 / (b * dx + a * dz || 1e-9),
      iz = 1 / (a * dx - b * dz || 1e-9),
      iy = 1 / (dy || 1e-9)
    const t1 = (-1.1 - rx) * ix,
      t2 = (1.1 - rx) * ix,
      t3 = (-2 - rz) * iz,
      t4 = (2 - rz) * iz
    const t5 = (0.22 - y) * iy,
      t6 = (2.16 - y) * iy
    const near = Math.max(0, Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6))
    if (near <= Math.min(hit, Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6))) hit = near
  }
  return hit
}
export function separateCars(p, cars, extra = []) {
  if (p.car >= 0 || p.y > 2.15) return
  for (const c of cars) {
    const x = p.x - c.x,
      z = p.z - c.z
    if (x * x + z * z > 9) continue
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw),
      rx = b * x + a * z,
      rz = a * x - b * z
    const du = 1.49 - Math.abs(rx),
      dv = 2.39 - Math.abs(rz)
    if (du <= 0 || dv <= 0) continue
    const u = du < dv ? Math.sign(rx || 1) * (du + 0.003) : 0
    const v = du < dv ? 0 : Math.sign(rz || 1) * (dv + 0.003)
    move(p, b * u + a * v, a * u - b * v, 0.46, extra)
    // Keep moving around parked cars when an AI route crosses an axle.
    if (p.bot && p.mark) {
      const ux = p.mark.x - p.x,
        uz = p.mark.z - p.z
      const side = du < dv ? 0 : Math.sign(b * ux + a * uz || rx || 1) * 0.14
      const along = du < dv ? Math.sign(a * ux - b * uz || rz || 1) * 0.14 : 0
      move(p, b * side + a * along, a * side - b * along, 0.46, extra)
    }
  }
}
