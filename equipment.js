import { free, distance, overlaps, move, rayWall, cartFits, clamp, ground, SMASH } from './public/world.js'
import { gadget, barrierBox, fields, area, impact, KNOCKBACK, MARKER } from './public/rules.js'
import { launch, glide, atHand } from './public/ballistics.js'
const dt = 1 / 30
// All slots and cooldowns are authoritative. A swap can't transfer a used device into a fresh slot.
export function deploy(g, p, id) {
  const slot = p.gear.indexOf(id)
  if (p.bot || p.id >= 2 || p.car >= 0 || slot < 0 || p.jam > 0 || p.cool[slot] > 0 || p.timers[id] > 0)
    return
  const s = slot < 2 ? launch(p, id, g.walls) : place(g, p, id)
  if (!s) return
  for (const pane of atHand(p, s, g.broken)) g.smash(pane, s, [s.vx, s.vy, s.vz])
  if (slot === 2) g.items = g.items.filter((s) => s.kind < 10 || s.owner !== p.team)
  p.cool[slot] = p.timers[id] = gadget[id].cd
  p.cd = Math.max(p.cd, 0.35)
  p.shield = 0
  g.items.push({ id: ++g.uid, owner: p.team, active: id === 12, ...s })
  g.walls = g.items.filter((s) => s.kind === 12).map(barrierBox)
}
// Set a trap down just ahead of the commander, or return null if it doesn't fit there.
function place(g, p, id) {
  const dx = Math.sin(p.yaw),
    dz = -Math.cos(p.yaw),
    r = 2.2,
    x = p.x + dx * r,
    y = p.y + 0.1,
    z = p.z + dz * r
  if (!free(x, z, 0.14, y, g.walls) || g.trace(p.x, y, p.z, dx, 0, dz, r) < r) return null
  if (atHand(p, { x, y, z }, g.broken).length) return null
  // Traps need a level surface on the current floor. Never place one
  // through a slab or leave a barrier floating across an open stairwell.
  const supported = (a, b) => Math.abs(rayWall(a, y, b, 0, -1, 0, 0.2) - 0.1) < 0.001
  if (!p.ground || !supported(x, z)) return null
  const axis = Math.abs(dx) > Math.abs(dz)
  if (id === 12) {
    const box = barrierBox({ x, y, z, axis })
    if (
      [...g.units, ...g.zones].some(
        (q) =>
          !q.dead &&
          (q.y || 0) < box.h &&
          (q.y || 0) + 2.2 > box.base &&
          overlaps(box, q.x, q.z, q.owner != null ? 3.3 : 0.52),
      ) ||
      (box.base < 2.2 && g.cars.some((c) => !cartFits(c.x, c.z, c.yaw, [box])))
    )
      return null
    for (let i = -2.1; i <= 2.1; i += 0.35) {
      const a = x + (axis ? 0 : i),
        b = z + (axis ? i : 0)
      if (!supported(a, b) || !free(a, b, 0.23, y, g.walls) || g.trace(a, y, b, 0, 1, 0, 2.4, 0.23) < 2.4)
        return null
    }
  }
  return { kind: id, x, y, z, axis, time: id === 12 ? 28 : 60 }
}
function event(g, s, type = 'trap') {
  g.fx.push({ type, kind: s.kind, x: s.x, y: s.y, z: s.z })
}
function visible(g, s, p) {
  const h = s.y + 0.12
  return g.trace(s.x, h, s.z, p.x - s.x, p.y + 1.16 - h, p.z - s.z, 1) === 1
}
function detonate(g, s) {
  const k = s.kind,
    source = g.units[s.owner]
  s.active = true
  s.time = 0
  if (k === 2 || k === 3 || k === 9) g.rattle({ x: s.x, y: s.y + 0.12, z: s.z }, k === 2 ? 8 : 6.5)
  event(g, s, k === 1 ? 'flash' : k === 2 ? 'wave' : k === 8 ? 'emp' : 'trap')
  for (const p of g.units) {
    if (p.dead || !visible(g, s, p)) continue
    const d = Math.hypot(p.x - s.x, p.z - s.z, p.y + 0.8 - s.y)
    if (k === 1 && d < area[1]) {
      const facing = ((s.x - p.x) * Math.sin(p.yaw) - (s.z - p.z) * Math.cos(p.yaw)) / (d || 1)
      p.flash = Math.max(p.flash, (1 - d / 22) * (facing > 0 ? 3.4 : 1.25))
    }
    if (k === 2 && d < area[2] && p.car < 0) {
      const force = 31 * (1 - d / 10)
      p.pushX = ((p.x - s.x) * force) / (d || 1)
      p.pushZ = ((p.z - s.z) * force) / (d || 1)
      p.vy = Math.max(p.vy, force * 0.29)
      p.ground = false
    }
    if (p.team === s.owner) continue
    if (k === 8 && d < area[8]) p.jam = 7
    if ((k === 3 || k === 9) && d < area[9])
      g.damage(p, Math.ceil((k === 3 ? 72 : 92) * (1 - d / 9)), source, gadget[k].name)
  }
  if (k === 3 || k === 9)
    for (const c of g.cars) {
      const d = Math.hypot(c.x - s.x, s.y - 0.6, c.z - s.z)
      if (d < area[9] && visible(g, s, { x: c.x, y: 0, z: c.z }))
        g.dent(c, (k === 3 ? 230 : 270) * (1 - d / 9), source)
    }
  if (k === 8)
    for (const other of g.items)
      if (
        other.owner !== s.owner &&
        distance(other, s) < area[8] &&
        (other.kind >= 10 || other.active) &&
        other.kind !== 0 &&
        other.kind !== 11
      )
        other.time = 0
}
function land(g, s) {
  s.active = true
  s.time = [11, 0, 0, 32, 10, 8, 9, 8, 0, 0][s.kind]
  if (!s.time) return detonate(g, s)
  if (s.kind !== 0 && s.kind !== 3) event(g, s, 'field')
  s.y = Math.max(ground(s.x, s.z) + 0.12, s.y)
}
export function updateItems(g) {
  for (const s of g.items) {
    if (s.time <= 0) continue
    const k = s.kind
    if (k < 10 && !s.active) {
      if (glide(s, g.walls, g.broken, (...hit) => g.smash(...hit))) land(g, s)
      continue
    }
    s.time -= dt
    if (k === 0 || k === 4 || k === 5 || k === 12 || (k === 14 && s.active)) continue
    for (const p of g.units) {
      if (p.dead || s.time <= 0) continue
      const d = distance(p, s)
      if (d > (fields[k] || 4) || (k !== 14 && !visible(g, s, p))) continue
      if (k === 6 && p.team === s.owner && g.ticks % 6 === 0) p.hp = Math.min(p.bot ? 85 : 100, p.hp + 4)
      if (p.team === s.owner || p.shield > 0) continue
      if (k === 3 && s.time < 31.55 && d < area[3]) {
        detonate(g, s)
        break
      }
      if (k === 7) p.slow = 0.42
      if (
        k >= 10 &&
        !s.active &&
        d < (k === 10 ? 1.75 : k === 14 ? 5 : 3) &&
        Math.abs(p.y - (s.y - 0.1)) <= 1.15
      ) {
        s.active = true
        s.time = k === 11 ? 8 : k === 14 ? 12 : 0
        event(g, s, k === 14 ? 'field' : 'trap')
        if (k === 10) {
          p.slow = 3
          g.damage(p, 65, g.units[s.owner], 'Spikes')
        }
        if (k === 13) p.rooted = 2.6
      }
      if (s.active && k === 11 && g.ticks % 12 === 0) g.damage(p, 9, g.units[s.owner], 'Gas')
    }
  }
  g.items = g.items.filter((s) => s.time > 0)
  // Check the whole column through walls and floors, including on the tick a scan lands or an alarm trips.
  for (const s of g.items) {
    if (!s.active || (s.kind !== 5 && s.kind !== 14)) continue
    for (const p of g.units) if (!p.dead && p.team !== s.owner && distance(p, s) <= fields[s.kind]) p.reveal = 3
  }
  g.walls = g.items.filter((s) => s.kind === 12).map(barrierBox)
}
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
// What the shooter's attachment does to the opponent a round has just struck.
// Returns whether it shoved them. Spawn protection and a seat in a cart both hold them steady.
export function strike(p, u, dx, dz, power) {
  if (u.dead || u.shield > 0) return false
  if (p.mod === MARKER) u.reveal = Math.max(u.reveal, impact.mark)
  if (p.mod !== KNOCKBACK || u.car >= 0) return false
  const k = (power * impact.shove) / (Math.hypot(dx, dz) || 1)
  u.pushX += dx * k
  u.pushZ += dz * k
  return true
}
// Explosive rounds go off where they land and catch opponents standing close by.
export function burst(g, p, { x, y, z }, power, struck) {
  g.rattle({ x, y, z }, 1.6)
  for (const u of g.units) {
    if (u === struck || u.dead || u.team === p.team) continue
    const ray = [x, y, z, u.x - x, clamp(y, u.y + 0.2, u.y + 1.6) - y, u.z - z],
      d = Math.hypot(...ray.slice(3))
    if (d >= impact.reach || g.trace(...ray, 1) < 1 || shieldHit(g.items, ...ray, 1) < 1) continue
    const guard = u.car >= 0 ? 0.56 : 1
    g.damage(u, Math.ceil(power * guard * (1 - d / impact.reach)), p, 'Explosive round')
  }
}
export function knockback(p, walls) {
  if (Math.abs(p.pushX) + Math.abs(p.pushZ) < 0.04) return
  const dash = !p.ground || Math.hypot(p.pushX, p.pushZ) > SMASH
  for (let i = 0; i < 4; i++) move(p, p.pushX * dt * 0.25, p.pushZ * dt * 0.25, 0.46, walls, dash)
  p.pushX *= 0.89
  p.pushZ *= 0.89
}
