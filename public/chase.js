// The view over a Veo rider's shoulder. The camera hangs behind the rider and to their right, so the middle of the
// screen is not where they are facing. What it rests on is found here, and the server turns the rider toward it.
import { sweep, shieldHit } from './ballistics.js'
import { cartPoint, carHit, rideOf } from './world.js'

const PAD = 0.2, // Kept between the camera and anything solid.
  FLOOR = 0.3,
  FAR = 240,
  NEAR = 1.5 // The least distance past the rider that counts as a target.
const mix = (a, b, t) => a + (b - a) * t
const ease = (rate, dt) => 1 - Math.exp(-dt * rate)
export const heading = (yaw, pitch) => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: -Math.cos(yaw) * Math.cos(pitch),
})
// The look that points from one place to another.
export const toward = (a, b) => ({
  yaw: Math.atan2(b.x - a.x, a.z - b.z),
  pitch: Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)),
})
// Where the rider's eyes are. Their shots start just below them.
export function eyeOf(bike) {
  const { seats, eye } = rideOf(bike.id)
  return { ...cartPoint(bike, 0, seats[0].z), y: eye }
}

export class Chase {
  constructor() {
    this.reset()
  }
  // Start again from the rider's own eyes, so hopping on pulls the view back.
  reset() {
    this.back = 0
    this.at = this.stop = null // The point under the crosshair, and where a shot at it would end.
    this.share = 1 // How much of the rider's own turn shows on screen from this far back.
    this.blocked = false
  }
  // Where the camera hangs for this look. `aim` runs from 0 to 1 as the rider raises the sights.
  hang(eye, look, { aim = 0, speed = 0 }, walls, dt) {
    const d = heading(look.yaw, look.pitch),
      wide = mix(0.64, 0.52, aim),
      side = { x: Math.cos(look.yaw) * wide, y: mix(0.42, 0.24, aim), z: Math.sin(look.yaw) * wide }
    // Out over the shoulder first, then straight back, stopping short of the first wall either way.
    const out = 0.92 * sweep(walls, eye.x, eye.y, eye.z, side.x, side.y, side.z, 1, PAD),
      c = { x: eye.x + side.x * out, y: eye.y + side.y * out, z: eye.z + side.z * out }
    const want = mix(4.3 + 0.045 * speed, 2.3, aim),
      room = d.y > 0 ? Math.min(want, (c.y - FLOOR) / d.y) : want,
      open = 0.97 * sweep(walls, c.x, c.y, c.z, -d.x, -d.y, -d.z, room, PAD)
    // Walls push it in at once. It eases back out.
    this.back = Math.min(open, mix(this.back, open, ease(open < this.back ? 14 : 5.5, dt)))
    for (const k of ['x', 'y', 'z']) c[k] -= d[k] * this.back
    return c
  }
  // Find what the crosshair rests on. Nothing nearer than the rider counts.
  mark(c, eye, look, { walls, items, cars, units, team }, dt) {
    const d = heading(look.yaw, look.pitch),
      along = (p) => (p.x - c.x) * d.x + (p.y - c.y) * d.y + (p.z - c.z) * d.z,
      lead = Math.max(0, along(eye)),
      skip = lead + 0.4,
      ray = [c.x + d.x * skip, c.y + d.y * skip, c.z + d.z * skip, d.x, d.y, d.z]
    // A teammate's vehicle never stops a shot, and neither does your own.
    const side = (car) => units[car.seats.find((id) => id >= 0)]?.team
    let far = shieldHit(items, ...ray, sweep(walls, ...ray, FAR))
    far =
      skip +
      carHit(
        cars.filter((car) => side(car) !== team),
        ...ray,
        far,
      ).t
    // Close to a rival, judge the distance by them, so a shot lands on them and not on the wall behind.
    for (const u of units) {
      if (u.team === team || u.dead) continue
      const p = { x: u.x, y: u.y + 1.1, z: u.z },
        t = along(p),
        off = Math.hypot(p.x - c.x - d.x * t, p.y - c.y - d.y * t, p.z - c.z - d.z * t)
      if (t > skip && t < far && off < 1.2) far = t
    }
    far = Math.max(far, lead + NEAR)
    this.at = { x: c.x + d.x * far, y: c.y + d.y * far, z: c.z + d.z * far }
    this.share = mix(this.share, 1 - lead / far, ease(18, dt))
    // A corner beside the rider can stop a shot the camera has a clear view of.
    const way = [this.at.x - eye.x, this.at.y - eye.y, this.at.z - eye.z],
      open = sweep(walls, eye.x, eye.y, eye.z, ...way, 1)
    this.blocked = (1 - open) * Math.hypot(...way) > 1
    this.stop = { x: eye.x + way[0] * open, y: eye.y + way[1] * open, z: eye.z + way[2] * open }
    return this.at
  }
}
