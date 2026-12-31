// Buildings that are open on every floor can't be described by the walking tour's flat plan. In and around them
// visitors move by the rules of the game, with every window in one piece.
import { free, glazing, groundAt, halls, move, unpack } from './world.js'
import { local } from './district.js'

const whole = unpack()
// The building someone is in or next to
const close = (p) =>
  halls.find((hall) => {
    const [u, v] = local(hall, p.x, p.z),
      [u0, u1, v0, v1] = hall.plan.reach
    return u > u0 && u < u1 && v > v0 && v < v1
  })
// The building and the floor someone is on in one of them, as the tour shows them. Undefined elsewhere.
export function floorOf(p) {
  for (const hall of halls) {
    const { name, levels, storey } = hall.plan,
      floor = levels[storey(...local(hall, p.x, p.z), p.y)]?.name
    if (floor) return `${name} · ${floor[0]}${floor.slice(1).toLowerCase()}`
  }
}
export function stroll(plan, p, dt) {
  // Change over only where both sides agree there is room to stand, so nobody gets stuck on the seam.
  if (p.visiting) {
    const y = close(p) ? null : plan.floor(p.x, p.z)
    p.visiting = y === null || Math.abs(y - p.y) > 0.3
  } else p.visiting = !!close(p) && free(p.x, p.z, 0.46, p.y)
  if (!p.visiting) return plan.move(p, p.vx * dt, p.vz * dt)
  const steps = Math.ceil(dt * 30)
  for (let i = 0; i < steps; i++) {
    const t = dt / steps
    p.ground = true
    move(p, p.vx * t, p.vz * t, 0.46, glazing(p.x, p.z, whole), false)
    p.y = Math.max(groundAt(p), p.y - 7 * t)
  }
}
