// One gait cycle per left/right stride. Time only drives breathing at rest.
// Turn impulses and foot contacts drive separate damped rotations of the mount.
const bound = (x) => Math.min(1, Math.max(-1, x))
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt))
export class BodyCam {
  constructor() {
    this.reset()
  }
  reset() {
    this.stride = this.pace = this.clock = this.bank = this.swing = this.sprint = this.dip = 0
    this.grounded = true
    this.yaw = null
  }
  update(dt, { speed, yaw, pitch, strafe = 0, ground = true, sprint = false, aim = 0, enabled = true }) {
    const turn = this.yaw === null ? 0 : Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))
    this.yaw = yaw
    this.clock += dt
    if (!this.grounded && ground) this.dip = 1
    this.grounded = ground
    this.dip *= Math.exp(-10 * dt)
    this.sprint = damp(this.sprint, Number(sprint && speed > 2.4), 6, dt)
    this.pace = damp(this.pace, ground ? Math.min(1, speed * 0.58) : 0, 11, dt)
    this.bank = damp(this.bank, bound((turn / Math.max(0.0001, dt)) * 0.26 + strafe * 0.46), 10, dt)
    const previous = this.stride
    if (ground) this.stride += dt * Math.PI * Math.min(3.52, speed / (0.68 + 0.123 * speed))
    const step = Math.floor(previous / Math.PI) !== Math.floor(this.stride / Math.PI)
    const b = this.stride,
      side = Math.sin(b),
      lift = -Math.cos(2 * b),
      flex = Math.sin(2 * b - 0.56)
    const intensity = (1 - aim * 0.96) * Number(enabled)
    const weight = this.pace * (1 + 0.56 * this.sprint)
    const a = intensity * weight
    const lateral = (side * 0.038 + Math.sin(b * 3) * 0.004) * a
    const fore = (0.016 * flex + 0.006 * Math.sin(b)) * a
    const breath = Math.sin(this.clock * 1.81) * 0.0038 * (1 - this.pace)
    return {
      step,
      bob: side * a,
      run: this.sprint,
      bank: this.bank * intensity,
      dx: lateral * Math.cos(yaw) + fore * Math.sin(yaw),
      dz: lateral * Math.sin(yaw) - fore * Math.cos(yaw),
      dy: a * (0.031 * lift - 0.006 * Math.cos(4 * b + 0.4)) + intensity * (breath - 0.083 * this.dip),
      pitch: pitch + a * (0.005 * flex - 0.0022 * lift) + intensity * (breath * 0.47 - 0.032 * this.dip),
      yaw: yaw + a * (0.0037 * Math.cos(b) + 0.0015 * Math.sin(3 * b)),
      roll: -a * 0.012 * side - intensity * (0.029 * this.bank + 0.003 * Math.sin(this.clock * 1.38)),
      widen: intensity * (this.sprint * 6 + this.pace * 0.65),
    }
  }
}
