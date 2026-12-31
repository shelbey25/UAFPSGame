// How rounds and throwables behave. The server plays the match by these rules, and the client draws the
// crosshair, the recoil and the throwing arc from the same ones, so the screen always tells the truth.
import { kits, rayWall, free, clamp, ground, pierce } from './world.js'
import { fields } from './rules.js'

const LASER = 0,
  STABILIZER = 2,
  TICK = 1 / 30
// Distance to the first wall, floor or placed barrier along a ray.
export function sweep(walls, x, y, z, dx, dy, dz, max, pad = 0) {
  const hit = rayWall(x, y, z, dx, dy, dz, max, pad)
  return walls.length ? rayWall(x, y, z, dx, dy, dz, hit, pad, walls) : hit
}

// Distance along a ray to the surface of a shield bubble, from either side.
export function shieldHit(items, x, y, z, dx, dy, dz, max) {
  for (const s of items) {
    if (s.kind !== 4 || !s.active) continue
    const a = x - s.x,
      b = y - s.y,
      c = z - s.z
    const proj = a * dx + b * dy + c * dz,
      len = dx * dx + dy * dy + dz * dz
    const disc = proj * proj - len * (a * a + b * b + c * c - fields[4] ** 2)
    if (disc < 0 || !len) continue
    const root = Math.sqrt(disc)
    for (const t of [(-proj - root) / len, (-proj + root) / len]) if (t > 0 && t < max) max = t
  }
  return max
}

// A shot pushes the view toward `climb` and `drift`, and `kick` and `veer` follow close behind. `spray` is how
// far the aim has opened up. Everything settles again after `rest`, once the trigger has been let go.
export const steady = () => ({ kick: 0, veer: 0, climb: 0, drift: 0, spray: 0, rest: 0 })
export function recoil(p, aim) {
  const k = kits[p.weapon],
    calm = p.mod === STABILIZER
  const push = k.kick * (calm ? 0.56 : 1) * (p.crouch ? 0.8 : 1) * (aim ? 0.8 : 1)
  p.climb += push
  p.drift += push * (Math.random() - 0.5) * 1.3
  p.spray = Math.min(k.widest, p.spray + k.spray * (calm ? 0.6 : 1))
  p.rest = 0.17
}
export function recover(p, time) {
  // Short, even steps settle the same way at any frame rate.
  for (; time > 1e-6; time -= 1 / 120) {
    const dt = Math.min(time, 1 / 120)
    p.rest = Math.max(0, p.rest - dt)
    const ease = Math.exp(-dt * (p.rest ? 3 : 9)),
      snap = 1 - Math.exp(-dt * 30)
    p.climb *= ease
    p.drift *= ease
    p.kick += (p.climb - p.kick) * snap
    p.veer += (p.drift - p.veer) * snap
    if (!p.rest) p.spray = Math.max(0, p.spray - dt * kits[p.weapon].calm)
  }
}
// Half-angle of the cone the next round leaves in.
export function cone(p, aim) {
  const k = kits[p.weapon],
    laser = p.mod === LASER
  // A passenger braces against the seat, so a moving cart costs less accuracy than running.
  const pace = p.car >= 0 ? Math.min(p.speed, 12) / 2 : p.speed
  const still = (aim ? k.sight : k.hip * (laser ? 0.6 : 1)) + p.spray * (aim ? 0.5 : 1),
    moving = pace * k.sway * (aim ? 0.35 : laser ? 0.45 : 1) + (p.ground ? 0 : k.hip * (aim ? 0.5 : 1))
  return still * (p.crouch ? 0.7 : 1) + moving
}

// Rounds leave slightly upward from just below the eye, meet the crosshair at the weapon's zero and sink from
// there. `sag` is how far they have fallen after `d` metres.
export const MUZZLE = 0.07
export const sag = (k, d) => 4.9 * (d / k.speed) ** 2
export const rise = (k) => (MUZZLE + sag(k, k.zero)) / k.zero
// Share of its damage a round still has after `d` metres.
export function strength(k, d) {
  const [near, far, least] = k.fade
  return 1 - (1 - least) * clamp((d - near) / (far - near), 0, 1)
}

// Smoke, mines and fields stay where they first touch down. The rest bounce until their fuse runs out.
const settles = [0, 3, 4, 5, 6, 7]
// A throwable leaving the hand of `p`, or null with a wall in the way.
export function launch(p, kind, walls) {
  const dx = Math.sin(p.yaw),
    dz = -Math.cos(p.yaw),
    y = p.y + (p.crouch ? 1.06 : 1.62),
    reach = 0.56
  const x = p.x + dx * reach,
    z = p.z + dz * reach
  if (!free(x, z, 0.14, y, walls) || sweep(walls, p.x, y, p.z, dx, 0, dz, reach) < reach) return null
  const v = 21 * Math.cos(p.pitch)
  return { kind, x, y, z, vx: dx * v, vz: dz * v, vy: 21 * Math.sin(p.pitch) + 3.7, time: 1.38 }
}
// Ids of the library glass between someone and the hand they throw from.
export const atHand = (p, s, broken) =>
  pierce(p.x, s.y, p.z, s.x - p.x, 0, s.z - p.z, 1, broken).map(({ id }) => id)
// Move a throwable along by one tick. Returns true once it lands or goes off. `smash` is told about each window
// or light of the library it flies through: the id, the point and the direction.
export function glide(s, walls, broken, smash) {
  s.time -= TICK
  s.vy -= 19 * TICK
  // Sweep the whole arc to prevent tunneling through thin walls or ceilings.
  const d = sweep(walls, s.x, s.y, s.z, s.vx, s.vy, s.vz, TICK, 0.04)
  const travel = Math.max(0, d - 0.0002)
  for (const { id, t } of pierce(s.x, s.y, s.z, s.vx, s.vy, s.vz, travel, broken, 0.04)) {
    smash(id, { x: s.x + s.vx * t, y: s.y + s.vy * t, z: s.z + s.vz * t }, [s.vx, s.vy, s.vz])
    s.vx *= 0.75
    s.vz *= 0.75
  }
  s.x += s.vx * travel
  s.z += s.vz * travel
  s.y += s.vy * travel
  const low = ground(s.x, s.z) + 0.12,
    floor = s.y <= low || (s.vy < 0 && !free(s.x, s.z, 0.06, s.y - 0.09, walls))
  if (floor) {
    s.y = Math.max(low, s.y)
    s.vy = Math.abs(s.vy) * 0.3
    s.vx *= 0.62
    s.vz *= 0.62
  } else if (d < TICK) {
    s.vx *= -0.33
    s.vz *= -0.33
    s.vy = Math.min(0, s.vy)
  }
  if (!settles.includes(s.kind)) return s.time <= 0
  if (!floor && s.time <= 0) {
    s.vx = s.vz = 0
    s.time = 0.35
  }
  return floor
}
// Every tick of the flight ahead, from where a throwable is now to where it lands or goes off.
export function flight(s, walls, broken = []) {
  const q = { ...s },
    path = [{ x: q.x, y: q.y, z: q.z }],
    gone = [...broken]
  for (let i = 0, done = false; i < 240 && !done; i++) {
    done = glide(q, walls, gone, (id) => (gone[id] = 1))
    path.push({ x: q.x, y: q.y, z: q.z })
  }
  return path
}
