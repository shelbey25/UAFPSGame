// Shared by the tests of the buildings that are open on every floor: people who walk and shoot in a building's own
// frame.
import { Game } from '../game.js'
import { clear } from '../navigation.js'
import { at, local } from '../public/district.js'
import { fragile, free, glazing, stepFoot, distance } from '../public/world.js'

const dt = 1 / 30
export const intact = () => new Uint8Array(fragile.length)
export function match() {
  const g = new Game()
  g.elapsed = 1
  for (const u of g.units) u.dead = 999
  return g
}
export function straight(run) {
  const { random } = Math
  Math.random = () => 0.5
  try {
    return run()
  } finally {
    Math.random = random
  }
}
export function visit(hall) {
  const spot = (u, v, y = 0) => {
    const [x, z] = at(hall, u, v)
    return { x, y, z }
  }
  const body = (u, v, y) => ({ ...spot(u, v, y), vx: 0, vy: 0, vz: 0, ground: true })
  const uv = (p) => local(hall, p.x, p.z)
  // Drives the real 30 Hz movement code through a list of points, breaking whatever glass it dashes through.
  function walk(p, broken, points, { run = false, jump = false, near = 0.3, limit = 400 } = {}) {
    for (const [u, v] of points)
      for (let left = limit; ; left--) {
        const [a, b] = uv(p)
        if (Math.hypot(a - u, b - v) < near) break
        if (!left) return false
        const goal = spot(u, v)
        const input = {
          f: 1,
          s: 0,
          yaw: Math.atan2(goal.x - p.x, p.z - goal.z),
          run,
          jump: jump && left < limit - 3,
        }
        stepFoot(p, input, dt, glazing(p.x, p.z, broken))
        for (const id of p.crash || []) broken[id] = 1
        p.crash = null
      }
    return true
  }
  const settle = (p, broken) => {
    for (let i = 0; i < 90; i++) stepFoot(p, { f: 0, s: 0, yaw: 0 }, dt, glazing(p.x, p.z, broken))
  }
  function place(p, u, v, y, more) {
    Object.assign(p, spot(u, v, y), {
      dead: 0,
      shield: 0,
      vy: 0,
      ground: true,
      cd: 0,
      ammo: [30, 5, 14],
      ...more,
    })
    return p
  }
  // Turns someone toward a point given in the building's frame. Rounds leave 1.6 m above their feet.
  function face(p, u, v, y) {
    const goal = spot(u, v, y)
    p.yaw = p.input.yaw = Math.atan2(goal.x - p.x, p.z - goal.z)
    p.pitch = p.input.pitch = Math.atan2(y - p.y - 1.6, distance(p, goal))
  }
  return { spot, body, uv, walk, settle, place, face }
}
function seeded(seed, run) {
  const { random } = Math
  let last = seed
  Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647
  try {
    return run()
  } finally {
    Math.random = random
  }
}
// Starts a teammate right off the corners of furniture and piers. There is room for them, but a sweep along any straight
// way out grazes the corner. Returns the spots they did not simply walk away from.
export function corners(hall, count, seed) {
  const { plan } = hall,
    { place, spot, uv } = visit(hall),
    spots = [],
    odd = []
  for (const { u0, u1, v0, v1, y0, y1, level, turn } of plan.parts) {
    const y = plan.levels[level]?.y
    if (turn || y0 > y + 0.3 || y1 < y + 0.5) continue
    for (const u of [u0 - 0.455, u1 + 0.455])
      for (const v of [v0 - 0.455, v1 + 0.455]) {
        const p = spot(u, v, y)
        if (plan.footing(u, v, y) !== level || plan.well(u, v) || !free(p.x, p.z, 0.46, y)) continue
        if (!clear(p, p, 0.459, y)) spots.push(p)
      }
  }
  seeded(seed, () => {
    for (let i = 0; i < count; i++) {
      const from = spots[Math.floor(Math.random() * spots.length)],
        floor = spots.filter((q) => q.y === from.y && distance(q, from) > 6),
        g = match(),
        p = g.units[2]
      place(p, ...uv(from), from.y, { nav: 0, mark: null, mod: 0 })
      g.orders[0][0] = { mode: 'move', points: [floor[Math.floor(Math.random() * floor.length)]] }
      let high = 0
      for (let left = 60; left; left--) {
        g.tick([true, true])
        high = Math.max(high, p.y - from.y)
      }
      if (high || distance(p, from) < 1) odd.push(`${uv(from).map((n) => n.toFixed(2))} y ${from.y}`)
    }
  })
  return odd
}
// Sends a teammate from one random spot to another, all over a building and from outside its doors. Returns the trips
// that did not end there, or at least right beside a spot that is fenced in by furniture.
export function errands(hall, count, seed) {
  const { plan } = hall,
    { place, spot, uv } = visit(hall),
    [u0, u1, v0, v1] = plan.block,
    lost = []
  const somewhere = () => {
    for (;;) {
      const k = Math.floor(Math.random() * (plan.levels.length + 0.6))
      if (k === plan.levels.length) {
        const [{ u, v }] = plan.doors[Math.floor(Math.random() * plan.doors.length)]
        return spot(u, v)
      }
      const [u, v] = [u0 + Math.random() * (u1 - u0), v0 + Math.random() * (v1 - v0)],
        p = spot(u, v, plan.levels[k].y)
      if (plan.footing(u, v, p.y) === k && !plan.well(u, v) && free(p.x, p.z, 0.5, p.y)) return p
    }
  }
  seeded(seed, () => {
    for (let i = 0; i < count; i++) {
      const from = somewhere(),
        goal = somewhere(),
        g = match(),
        p = g.units[2],
        there = (near) => Math.abs(p.y - goal.y) < 0.3 && distance(p, goal) < near
      place(p, ...uv(from), from.y, { nav: 0, mark: null, mod: 0 })
      g.orders[0][0] = { mode: 'move', points: [goal] }
      for (let left = 30 * 50; left && !there(1.2); left--) g.tick([true, true])
      const say = (q) => [...uv(q), q.y].map((n) => n.toFixed(1)).join()
      if (!there(2.5)) lost.push(`${say(from)} to ${say(goal)}: at ${say(p)}`)
    }
  })
  return lost
}
// Whether two solids share more than a sliver of space
export const overlap = (a, b, gap) =>
  a.u0 < b.u1 - gap &&
  a.u1 > b.u0 + gap &&
  a.v0 < b.v1 - gap &&
  a.v1 > b.v0 + gap &&
  a.y0 < b.y1 - gap &&
  a.y1 > b.y0 + gap
