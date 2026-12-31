import {
  minX,
  maxX,
  minZ,
  maxZ,
  nearby,
  outside,
  sealed,
  overlaps,
  beside,
  indoors,
  ground,
} from './arena.js'
export {
  minX,
  maxX,
  minZ,
  maxZ,
  X,
  Z,
  buildings,
  quad,
  spawns,
  zones,
  landmarks,
  carPads,
  bikePads,
  indoors,
  overlaps,
  rayWall,
  halls,
  hallOf,
  library,
  fragile,
  pack,
  unpack,
  glazing,
  pierce,
  ground,
} from './arena.js'
import { rayWall, carPads, bikePads } from './arena.js'
import { joyride, veo } from './rules.js'
export { rng } from './random.js'
export const LIMIT = 600,
  DURATION = 420,
  RADIUS = 10
export const teams = ['Frat Guys', 'Sorority Girls'],
  houses = ['Frat', 'Sorority'] // Short forms, as in "Frat Atlas".
// Angles are in radians. A shot leaves inside a cone: `hip` or `sight` wide at rest, `sway` wider for each m/s of
// movement and `spray` wider for each round, up to `widest`. The spray narrows by `calm` a second. Rounds sink as
// if they flew at `speed` with the sights set for `zero` metres. Damage starts to fade at the first distance in
// `fade` and is down to the share given last by the second. `zoom` is the field of view through the sights.
export const kits = [
  {
    name: 'AR-28',
    type: 'Assault rifle',
    mag: 30,
    damage: 28,
    delay: 0.102,
    reload: 1.75,
    kick: 0.0075,
    hip: 0.014,
    sight: 0.0018,
    sway: 0.0022,
    spray: 0.0055,
    widest: 0.042,
    calm: 0.13,
    range: 105,
    speed: 220,
    zero: 40,
    fade: [40, 90, 0.7],
    zoom: 51,
  },
  {
    name: 'SR-7',
    type: 'Sniper rifle',
    mag: 5,
    damage: 87,
    delay: 1.13,
    reload: 2.7,
    kick: 0.03,
    hip: 0.036,
    sight: 0.0003,
    sway: 0.004,
    spray: 0.014,
    widest: 0.02,
    calm: 0.05,
    range: 240,
    speed: 280,
    zero: 75,
    fade: [0, 240, 1],
    zoom: 19,
  },
  {
    name: 'P-12',
    type: 'Pistol',
    mag: 14,
    damage: 36,
    delay: 0.215,
    reload: 1.35,
    kick: 0.014,
    hip: 0.015,
    sight: 0.0022,
    sway: 0.0018,
    spray: 0.011,
    widest: 0.042,
    calm: 0.1,
    range: 72,
    speed: 150,
    zero: 25,
    fade: [20, 55, 0.6],
    zoom: 58,
  },
]
export const mods = ['Laser', 'Thermal', 'Stabilizer', 'Knockback', 'Marker', 'Explosive']
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function free(x, z, r = 0.46, y = 0, extra = []) {
  if (outside(x, z, r)) return false
  for (const b of nearby(x, z)) if (y >= b.base && y < b.h && overlaps(b, x, z, r)) return false
  return !sealed(x, z, r) && !extra.some((b) => y >= (b.base || 0) && y < b.h && overlaps(b, x, z, r))
}
const bodyHeight = 1.98,
  stepHeight = 0.24,
  skin = 0.002 // Left between a body and the wall it slides along. Snapshots round to millimetres.
export const SMASH = 5.5 // Metres per second needed to go through glass instead of stopping at it
// Return the gap containing the player's feet. Sweep between its floor and
// ceiling, so jumps and long falls can't tunnel through thin floor slabs.
// Snapshots round to millimetres; tolerate that rounding on the treads.
function clearance(x, z, r, y, extra, stepping = false, dash = false) {
  if (outside(x, z, r)) return null
  let floor = ground(x, z),
    ceiling = Infinity
  function include(b) {
    if (b.h <= y + 0.00051 || (stepping && b.type === 'tread' && b.h <= y + stepHeight))
      floor = Math.max(floor, b.h)
    else ceiling = Math.min(ceiling, b.base || 0)
  }
  for (const o of nearby(x, z, r)) {
    if (!overlaps(o, x, z, r)) continue
    include(o)
  }
  for (const b of extra) if (!(dash && b.type === 'glass') && overlaps(b, x, z, r)) include(b)
  if (Math.max(y, floor) + bodyHeight > ceiling + 1e-6) return null
  return { floor, ceiling }
}
export function groundAt(p) {
  return clearance(p.x, p.z, 0.46, p.y, [])?.floor ?? 0
}
// Unbroken panes in `extra` stop a walker. A fast or airborne body dashes through them and leaves their ids in
// `p.crash` for the caller to break.
export function move(p, dx, dz, r = 0.46, extra = [], dash = !p.ground) {
  function axis(x, z) {
    const space = clearance(x, z, r, p.y, extra, p.ground, dash)
    if (!space) return
    p.x = x
    p.z = z
    if (p.ground && Math.abs(space.floor - p.y) <= stepHeight) p.y = space.floor
  }
  const { x, z } = p,
    far = Math.hypot(dx, dz),
    gone = () => Math.hypot(p.x - x, p.z - z)
  // Walls at an angle to the map can stop both of those. Slide along such a wall instead of sticking to it.
  function slide(from, part = 1) {
    let [u, v] = [x + dx * part, z + dz * part]
    const inTheWay = (b) =>
      b.h > p.y + (p.ground && b.type === 'tread' ? stepHeight : 0.00051) &&
      (b.base || 0) < p.y + bodyHeight &&
      !(dash && b.type === 'glass') &&
      overlaps(b, u, v, r)
    for (let i = 0; i < 4; i++) {
      // Out of the deepest one first. The rest of a wall built from several pieces is cleared along with it.
      let out,
        most = 0
      for (const list of [nearby(u, v), extra])
        for (const b of list) {
          if (!inTheWay(b)) continue
          const spot = beside(b, u, v, r + skin, from),
            depth = Math.hypot(spot[0] - u, spot[1] - v)
          if (depth <= most) continue
          most = depth
          out = spot
        }
      if (!out) break
      ;[u, v] = out
    }
    const reach = Math.hypot(u - x, v - z)
    if (reach > gone() && reach <= far) axis(u, v)
  }
  if (dx) axis(x + dx, z)
  if (dz) axis(p.x, z + dz)
  const straight = gone(),
    stuck = () => gone() === straight
  if (straight < far / 2) {
    slide()
    // Close to a corner the nearest way out can lead around it, which is too far for one step. Go back through the face
    // they came from or take half a step.
    if (stuck()) slide([x, z])
    if (stuck()) slide(null, 0.5)
  }
  if (!dash) return
  for (const o of extra)
    if (o.type === 'glass' && p.y < o.h && p.y + bodyHeight > o.base && overlaps(o, p.x, p.z, r))
      p.crash = [...(p.crash || []), o.id]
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
  const dash = !p.ground || (sprint && Math.hypot(p.vx || 0, p.vz || 0) > SMASH)
  const space = clearance(p.x, p.z, 0.46, p.y, extra, false, dash)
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
  move(p, p.vx * dt, p.vz * dt, 0.46, extra, dash)
  if (Math.abs(p.x - x) < 0.0001) p.vx = 0
  if (Math.abs(p.z - z) < 0.0001) p.vz = 0
}
// Every vehicle keeps its number for the whole match. The Joyrides come first, so the number says which kind it is.
export const pads = [...carPads, ...bikePads]
export const rideOf = (id) => (id >= carPads.length ? veo : joyride)
export const onVeo = (p) => p.car >= 0 && rideOf(p.car) === veo
// What a vehicle is called: its kind, and the number painted on it.
export function plate(id) {
  const { name, numbers } = rideOf(id)
  return name + ' ' + numbers[id - (name === veo.name ? carPads.length : 0)]
}
// The driver of a Joyride needs both hands for the wheel, and looks wherever it is pointing.
export const atWheel = (p) => p.seat === 0 && !onVeo(p)
// In cart space X runs across the axle and Z runs ahead along the chassis.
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
const hulls = new Map(
  [joyride, veo].map((ride) => [ride, ride.hull.map(([l, r, t, b, base, h]) => ({ l, r, t, b, base, h }))]),
)
export function carHit(cars, x, y, z, dx, dy, dz, max) {
  let t = dy < 0 ? Math.min(max, -y / dy) : max,
    car = null
  for (const c of cars) {
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw),
      o = cartSpace(c, { x, z })
    const near = rayWall(o.x, y, o.z, b * dx + a * dz, dy, a * dx - b * dz, t, 0, hulls.get(rideOf(c.id)))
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
const outline = (c) => ({ ...c, w: rideOf(c.id).w, l: rideOf(c.id).l })
export const cartsTouch = (a, b) => distance(a, b) < 4.7 && collide(outline(a), outline(b))
export function cartFits(x, z, yaw, extra = [], ride = joyride) {
  const cart = { x, z, yaw, w: ride.w, l: ride.l }
  const w = Math.abs(ride.l * Math.sin(yaw)) + Math.abs(ride.w * Math.cos(yaw))
  const d = Math.abs(ride.l * Math.cos(yaw)) + Math.abs(ride.w * Math.sin(yaw))
  if (x - w < minX || x + w > maxX || z - d < minZ || z + d > maxZ || indoors(x, z)) return false
  for (const b of nearby(x, z)) {
    if (b.base >= 2.2 || b.h < 0.12 || x + w <= b.l || x - w >= b.r || z + d <= b.t || z - d >= b.b) continue
    if (collide(cart, { x: b.x, z: b.z, yaw: -b.yaw, w: b.w / 2, l: b.d / 2 })) return false
  }
  return !extra.some(
    (b) =>
      (b.base || 0) < 2.2 &&
      collide(cart, {
        x: (b.l + b.r) / 2,
        z: (b.t + b.b) / 2,
        yaw: 0,
        w: (b.r - b.l) / 2,
        l: (b.b - b.t) / 2,
      }),
  )
}
// Whether someone can walk straight from one place to another without touching a vehicle, or just stand at the first.
export function passes(c, from, to = from) {
  const { w, l, tall } = rideOf(c.id),
    a = cartSpace(c, from),
    b = cartSpace(c, to)
  const box = [{ l: -w, r: w, t: -l, b: l, base: 0, h: tall }]
  return rayWall(a.x, 0.5, a.z, b.x - a.x, 0, b.z - a.z, 1, 0.45, box) >= 1
}
export function separateCars(p, cars, extra = []) {
  if (p.car >= 0) return
  for (const c of cars) {
    const { w, l, tall } = rideOf(c.id)
    if (p.y > tall) continue
    const { x: rx, z: rz } = cartSpace(c, p)
    const du = w + 0.46 - Math.abs(rx),
      dv = l + 0.46 - Math.abs(rz)
    if (du <= 0 || dv <= 0) continue
    const a = Math.sin(c.yaw),
      b = Math.cos(c.yaw)
    const u = du < dv ? Math.sign(rx || 1) * (du + 0.003) : 0
    const v = du < dv ? 0 : Math.sign(rz || 1) * (dv + 0.003)
    move(p, b * u + a * v, a * u - b * v, 0.46, extra)
    // Keep moving around parked carts when an AI route crosses an axle. They plan their own way past a Veo.
    if (p.bot && p.mark && rideOf(c.id) === joyride) {
      const ux = p.mark.x - p.x,
        uz = p.mark.z - p.z
      const side = du < dv ? 0 : Math.sign(b * ux + a * uz || rx || 1) * 0.14
      const along = du < dv ? Math.sign(a * ux - b * uz || rz || 1) * 0.14 : 0
      move(p, b * side + a * along, a * side - b * along, 0.46, extra)
    }
  }
}
