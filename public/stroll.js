// Gorgas Library is open on every floor, which the walking tour's flat plan can't describe. In and around it
// visitors move by the rules of the game, with every window in one piece.
import { free, glazing, groundAt, library, move, unpack } from './world.js'
import { local } from './district.js'
import { levels, storey } from './gorgas.js'

const whole = unpack()
const close = (p) => {
  const [u, v] = local(library, p.x, p.z)
  return Math.abs(u) < 42 && v > -31 && v < 45
}
// Name of the library floor someone is on, or undefined elsewhere
export const floorOf = (p) => levels[storey(...local(library, p.x, p.z), p.y)]?.name
export function stroll(plan, p, dt) {
  // Change over only where both sides agree there is room to stand, so nobody gets stuck on the seam.
  if (p.visiting) {
    const y = close(p) ? null : plan.floor(p.x, p.z)
    p.visiting = y === null || Math.abs(y - p.y) > 0.3
  } else p.visiting = close(p) && free(p.x, p.z, 0.46, p.y)
  if (!p.visiting) return plan.move(p, p.vx * dt, p.vz * dt)
  const steps = Math.ceil(dt * 30)
  for (let i = 0; i < steps; i++) {
    const t = dt / steps
    p.ground = true
    move(p, p.vx * t, p.vz * t, 0.46, glazing(p.x, p.z, whole), false)
    p.y = Math.max(groundAt(p), p.y - 7 * t)
  }
}
