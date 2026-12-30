import { plan } from './interiors.js'
// Game coordinates are in arena metres, with north toward -Z.
export const X = 158,
  Z = 108,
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
export const zones = [
  { name: 'The Strip', x: -111, z: 15 },
  { name: 'Bryant-Denny', x: -58, z: 41 },
  { name: 'Denny Chimes', x: 9, z: 3.2 },
  { name: 'Gorgas Library', x: 9, z: -55 },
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
  [-102, 61, 0],
  [62, 79, 0],
]
export const streets = [
  [0, 16, 320, 10],
  [-132, 0, 8, 220],
  [-85, 61, 8, 92],
  [-85, -50, 8, 132],
  [-26, 0, 8, 218],
  [55, 0, 8, 218],
  [132, 0, 8, 218],
  [1, 81, 318, 8],
  [1, -92, 318, 8],
  [1, -30, 318, 7],
  [-55, -58, 138, 7],
  [92, -58, 77, 7],
  [1, 52, 54, 6],
  [93, 52, 78, 6],
]
export const walks = [
  [9, -31, 5, 83],
  [-4, -12, 45, 4],
  [24, -12, 44, 4],
  [-2, -46, 46, 4],
  [30, -46, 40, 4],
  [-58, 36, 12, 33],
  [-108, -2, 5, 40],
  [108, -1, 5, 35],
  [12, 47, 5, 50],
  [85, -40, 4, 130],
  [-54, -12, 5, 46],
  [31, -30, 3, 80],
  [-11, -30, 3, 80],
  [0, 0, 320, 0],
]
export const blocks = []
function block(kind, x, z, w, d, h, name = '', rot = 0) {
  blocks.push({ kind, x, z, w, d, h, name, rot, l: x - w / 2, r: x + w / 2, t: z - d / 2, b: z + d / 2 })
}
block('chimes', 9, -3, 5.6, 5.6, 27, 'Denny Chimes')
block('hall', 9, -76, 42, 19, 13, 'Gorgas Library')
block('center', -48, -77, 40, 18, 12, 'Student Center')
block('stadium', -58, 74, 49, 46, 25, 'Bryant-Denny Stadium', Math.PI)
for (const [x, z, w, d, h, n, r] of [
  [-110, -3, 18, 14, 7, 'Rounders'],
  [-124, -3, 9, 14, 8, 'Records'],
  [-95, -3, 11, 14, 6, 'The Deli'],
  [-114, 34, 27, 13, 7, 'The Strip', Math.PI],
  [-96, 34, 8, 13, 7, 'Coffee', Math.PI],
  [-54, -1, 32, 15, 11, 'Reese Hall'],
  [-47, -43, 27, 14, 9, 'Ferguson Hall'],
  [41, -44, 14, 17, 11, 'Woods Hall'],
  [72, -74, 20, 14, 10, 'Smith Hall'],
  [-107, -74, 24, 14, 11, 'Presidential'],
  [33, 68, 24, 13, 10, 'Burke Hall', Math.PI],
  [104, 67, 30, 13, 10, 'Moore Hall', Math.PI],
  [-109, 92, 26, 12, 8, 'West Hall', Math.PI],
  [37, -2, 14, 14, 10, 'Clark Hall'],
  [72, 33, 17, 14, 10, 'Arts Hall', Math.PI],
  [-109, -44, 23, 13, 10, 'Bryant Hall'],
  [-71, -19, 14, 11, 9, 'West Wing'],
  [112, -75, 23, 14, 11, 'East Hall'],
  [105, 34, 20, 14, 11, 'Recreation', Math.PI],
])
  block(x < -88 && z >= -4 && z <= 35 ? 'shop' : 'hall', x, z, w, d, h, n, r || 0)
for (const x of [73, 95, 117])
  for (const z of [-44, -10]) block('house', x, z, 16, 13, 8, 'Fraternity Row', 0)
for (const x of [-12, 10, 32]) block('house', x, 35, 16, 13, 9, 'Sorority Row', Math.PI)
for (const x of [-11, 11]) block('house', x, 66, 16, 13, 8, 'Sorority Row')
for (const x of [-145, 145]) for (const z of [-72, -5, 77]) block('hall', x, z, 12, 18, 10)
for (const x of [0, 50, 75]) block('hall', x, 98, 17, 12, 11)
// Low cover and taller supply stacks leave multiple sight lines through each zone.
for (const [x, z, w, d, h] of [
  [-119, 7, 4, 2],
  [-103, 24, 5, 2],
  [-98, 8, 3, 3, 2.15],
  [-119, 24, 2, 3, 2.15],
  [-93, -20, 5, 2],
  [-120, -21, 3, 3, 2],
  [-122, 55, 2, 6],
  [-98, 70, 7, 2],
  [-77, 31, 3, 6],
  [-64, 36, 2, 4, 2.15],
  [-51, 45, 2, 6],
  [-45, 28, 6, 2],

  [-71, 48, 4, 2],
  [-34, -19, 3, 3, 2.15],
  [-47, 9, 6, 2],
  [-61, 8, 4, 2, 2.15],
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
  [15, -49, 6, 2],
  [2, -58, 2, 5],
  [20, -60, 3, 3, 2.15],
  [-15, -69, 2, 6],
  [-72, -50, 3, 3, 2.15],
  [-40, -64, 6, 2],
  [-60, -61, 3, 2],
  [45, 8, 2, 3, 2.15],
  [66, 8, 5, 2],
  [83, 1, 3, 3, 2.15],
  [98, 7, 4, 2],
  [106, 2, 2, 3, 2.15],
  [120, 7, 3, 2],
  [123, 25, 3, 5],
  [91, 28, 3, 4, 2.15],
  [92, 59, 2, 3],
  [-22, 72, 2, 3],
  [43, 47, 4, 2],
  [15, 56, 3, 3, 2.15],
  [83, -21, 4, 2],
  [106, -23, 3, 3, 2.15],
  [64, -37, 2, 5],
  [115, -54, 4, 2],
  [67, 73, 6, 2],
  [89, -67, 4, 2],
  [-109, 51, 4, 2],

  [42, -65, 2, 3],
  [72, 61, 3, 3, 2.15],
])
  block('cover', x, z, w, d, h || 1.12)
for (const [x, z, w, d] of [
  [-14, -8, 8, 1.5],
  [31, 8, 6, 1.5],
  [-15, -49, 1.5, 9],
  [26, -43, 1.5, 9],
  [15, -16, 5, 1.5],
  [-6, -24, 7, 1.5],
  [-39, 37, 1.5, 9],
  [-74, 39, 1.5, 9],
  [-73, -76, 2, 11],
  [84, -7, 1.5, 11],
  [60, 40, 1.5, 12],
  [96, 43, 10, 2],
  [-5, 25, 10, 2],
  [26, 25, 10, 2],
  [-111, 69, 13, 2],
  [-117, -53, 5, 2],
  [17, 75, 6, 2],
  [78, 70, 2, 10],
])
  block('hedge', x, z, w, d, 1.32)
export function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const rand = rng(379)
function placeTree(x, z) {
  if (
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
for (let x of [-19, -6, 23, 47]) for (let z = -62; z < 4; z += 12) placeTree(x, z)
for (let i = 0; i < 180; i++) placeTree(Math.round(rand() * 302 - 151), Math.round(rand() * 200 - 100))
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const buildings = blocks.filter((o) => !['tree', 'cover', 'hedge'].includes(o.kind))
for (const o of buildings) o.plan = plan(o)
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
        o.h - 1.65,
      )
  }
}
export const indoors = (x, z) => buildings.find((o) => x > o.l && x < o.r && z > o.t && z < o.b)
export const overlaps = (b, x, z, r) => x > b.l - r && x < b.r + r && z > b.t - r && z < b.b + r
// Keep the large exterior boxes as a broad phase for shots and foot collision.
function floorAt(x, z, r, y) {
  let h = 0
  for (const o of solids) {
    if (!overlaps(o, x, z, r)) continue
    if (!o.plan) h = Math.max(h, o.h)
    else for (const b of o.plan.parts) if (b.base <= y && overlaps(b, x, z, r)) h = Math.max(h, b.h)
  }
  return h
}
export function free(x, z, r = 0.46, y = 0, extra = []) {
  if (Math.abs(x) >= X - r || Math.abs(z) >= Z - r) return false
  for (const o of solids) {
    if (y >= o.h || !overlaps(o, x, z, r)) continue
    if (!o.plan) return false
    for (const b of o.plan.parts) if (y >= b.base && y < b.h && overlaps(b, x, z, r)) return false
  }
  return !extra.some((b) => y < b.h && overlaps(b, x, z, r))
}
export function move(p, dx, dz, r = 0.46, extra = []) {
  if (free(p.x + dx, p.z, r, p.y, extra)) p.x += dx
  if (free(p.x, p.z + dz, r, p.y, extra)) p.z += dz
}
export function stepFoot(p, input, dt, extra = []) {
  let { f, s, yaw, run, aim, crouch } = input
  const sprint = run && !aim && !crouch && f > 0 && !input.fire
  const speed = p.rooted > 0 ? 0 : (crouch ? 3 : aim ? 3.75 : sprint ? 9.4 : 6.1) * (p.slow > 0 ? 0.42 : 1)
  const k = (dt * speed) / Math.max(1, Math.hypot(f, s)),
    c = Math.cos(yaw),
    a = Math.sin(yaw)
  p.crouch = !!crouch
  if (input.jump && !p.rooted && p.ground && !crouch) {
    p.vy = 7.6
    p.ground = false
  }
  p.vy -= 19 * dt
  const room = indoors(p.x, p.z)
  const ceiling = room ? (room.kind === 'stadium' ? 5.5 : room.plan.ceiling) - 1.98 : Infinity
  const next = Math.min(ceiling, p.y + p.vy * dt)
  if (next === ceiling) p.vy = Math.min(0, p.vy)
  if (next <= 0 || (p.vy <= 0 && !free(p.x, p.z, 0.46, next, extra))) {
    p.y = next <= 0 ? 0 : floorAt(p.x, p.z, 0.46, next)
    p.ground = true
    p.vy = 0
  } else {
    p.y = next
    p.ground = false
  }
  move(p, (a * f + c * s) * k, (-c * f + a * s) * k, 0.46, extra)
}
export function rayWall(x, y, z, dx, dy, dz, max, pad = 0, boxes = solids) {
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

// In cart space X runs across the axle and Z runs ahead along the chassis.
export const CART = { w: 0.82, l: 2.2 }
export function cartSpace(c, p) {
  const a = Math.sin(c.yaw),
    b = Math.cos(c.yaw),
    u = p.x - c.x,
    v = p.z - c.z
  return { x: b * u + a * v, z: a * u - b * v }
}
export function cartPoint(c, x, z) {
  const a = Math.sin(c.yaw),
    b = Math.cos(c.yaw)
  return { x: c.x + b * x + a * z, z: c.z + a * x - b * z }
}
// Solid panels only. Shots pass through the open cabin between the seats and the roof.
const hull = [
  [-0.76, 0.76, -2.16, 2.16, 0.2, 0.78],
  [-0.7, 0.7, 1.22, 2.12, 0.78, 1.08],
  [-0.68, 0.68, 0.02, 0.16, 0.78, 1.2],
  [-0.68, 0.68, -1, -0.86, 0.78, 1.2],
  [-0.68, 0.68, -2.02, -1.88, 0.78, 1.2],
  [-0.8, 0.8, -2.2, 1.3, 1.99, 2.11],
].map(([l, r, t, b, base, h]) => ({ l, r, t, b, base, h }))
export function carHit(cars, x, y, z, dx, dy, dz, max) {
  let t = dy < 0 ? Math.min(max, -y / dy) : max,
    car = null
  for (const c of cars) {
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw),
      o = cartSpace(c, { x, z })
    const near = rayWall(o.x, y, o.z, b * dx + a * dz, dy, a * dx - b * dz, t, 0, hull)
    if (near >= t) continue
    t = near
    car = c
  }
  return { t: car ? t : max, car }
}
// Separating-axis test for two rectangles, each with a center, half-size and heading. Exact sides let a
// long, narrow cart slide along a wall instead of catching on it.
function collide(p, q) {
  const a = Math.abs(Math.sin(p.yaw - q.yaw)),
    b = Math.abs(Math.cos(p.yaw - q.yaw))
  return [
    [p, q],
    [q, p],
  ].every(([m, n]) => {
    const at = cartSpace(m, n)
    return Math.abs(at.x) < m.w + b * n.w + a * n.l && Math.abs(at.z) < m.l + a * n.w + b * n.l
  })
}
export const cartsTouch = (a, b) => distance(a, b) < 4.7 && collide({ ...a, ...CART }, { ...b, ...CART })
// Carts drive through the stadium concourse but stay out of every other building.
export function cartFits(x, z, yaw, extra = []) {
  const cart = { x, z, yaw, ...CART }
  const hits = (o) =>
    overlaps(o, x, z, 2.35) &&
    collide(cart, {
      x: (o.l + o.r) / 2,
      z: (o.t + o.b) / 2,
      yaw: 0,
      w: (o.r - o.l) / 2,
      l: (o.b - o.t) / 2,
    })
  return (
    Math.abs(x) + Math.abs(CART.l * Math.sin(yaw)) + Math.abs(CART.w * Math.cos(yaw)) < X &&
    Math.abs(z) + Math.abs(CART.l * Math.cos(yaw)) + Math.abs(CART.w * Math.sin(yaw)) < Z &&
    !extra.some(hits) &&
    !solids.some((o) => hits(o) && (o.kind !== 'stadium' || o.plan.parts.some((b) => !b.base && hits(b))))
  )
}
export function separateCars(p, cars, extra = []) {
  if (p.car >= 0 || p.y > 2.15) return
  for (const c of cars) {
    const { x: rx, z: rz } = cartSpace(c, p)
    const du = CART.w + 0.46 - Math.abs(rx),
      dv = CART.l + 0.46 - Math.abs(rz)
    if (du <= 0 || dv <= 0) continue
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw)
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
