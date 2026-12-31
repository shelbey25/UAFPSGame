// The browser's standard layout, in Gamepad.buttons order. Never guess raw USB layouts.
const buttons = [
  'a',
  'b',
  'x',
  'y',
  'lb',
  'rb',
  'lt',
  'rt',
  'view',
  'menu',
  'ls',
  'rs',
  'up',
  'down',
  'left',
  'right',
]
const clamp = (n) => Math.max(-1, Math.min(1, n))
export const padDefaults = { stickSpeed: 1, aimSpeed: 0.55, deadZone: 0.15, invertY: false }
export const utilityKeys = ['LB', 'RB', 'RS']

// Remove drift in every direction and rescale the usable travel to a full circle.
export function stick(x = 0, y = 0, dead = 0.15, curve = 1) {
  const radius = Math.hypot(x, y)
  if (!Number.isFinite(radius) || radius <= dead) return [0, 0]
  const scale = Math.min(1, (radius - dead) / (1 - dead)) ** curve / radius
  return [x * scale, y * scale]
}
export function lookDelta(frame, dt, settings, aim = false, scope = false) {
  const speed =
    3.85 * settings.stickSpeed * Math.min(dt, 0.075) * (aim ? settings.aimSpeed * (scope ? 0.42 : 1) : 1)
  return [frame.rx * speed, frame.ry * speed * 0.74 * (settings.invertY ? -1 : 1)]
}

export class Controller {
  status = 'waiting'
  id = ''
  index = -1
  held = {}
  blocked = {}
  // Button edges are sampled before any dispatch. A newly opened screen never
  // inherits a held confirmation, trigger or bumper from the previous one.
  poll(now, screen, settings, source = navigator) {
    let list
    try {
      if (source.getGamepads)
        list = Array.from(source.getGamepads()).filter((p) => p && p.connected !== false)
    } catch {
      /* A browser policy can disable controller access. */
    }
    const pads = list?.filter((p) => p.mapping === 'standard' && p.axes.length >= 4 && p.buttons.length >= 16)
    const pad = pads?.find((p) => p.index === this.index) ?? pads?.[0]
    const status = pad ? 'ready' : !list ? 'blocked' : list.length ? 'layout' : 'waiting'
    const changed = status !== this.status || this.index !== (pad?.index ?? -1) || this.id !== (pad?.id ?? '')
    this.status = status
    this.index = pad?.index ?? -1
    this.id = pad?.id ?? ''
    if (!pad) {
      this.screen = null
      return { changed, active: false }
    }
    const fresh = changed || screen !== this.screen
    this.screen = screen
    const [x, y] = stick(pad.axes[0], pad.axes[1], settings.deadZone)
    const [rx, ry] = stick(pad.axes[2], pad.axes[3], settings.deadZone, 1.65)
    const held = {},
      press = {},
      release = {}
    let active = !!(x || y || rx || ry)
    for (let i = 0; i < buttons.length; i++) {
      const name = buttons[i],
        b = pad.buttons[i],
        trigger = i === 6 || i === 7
      const down = b.pressed || b.value > (trigger ? (this.held[name] ? 0.1 : 0.22) : 0.5)
      if (fresh || !down)
        this.blocked[name] = down && !!(changed || this.suspended || this.held[name] || this.blocked[name])
      held[name] = down && !this.blocked[name]
      press[name] = held[name] && !this.held[name]
      release[name] = !fresh && !held[name] && !!this.held[name]
      active ||= press[name] || release[name]
    }
    this.held = held
    this.suspended = false
    const dir =
      ['left', 'right', 'up', 'down'].find((k) => held[k]) ||
      (Math.max(Math.abs(x), Math.abs(y)) < 0.52
        ? ''
        : Math.abs(x) > Math.abs(y)
          ? x < 0
            ? 'left'
            : 'right'
          : y < 0
            ? 'up'
            : 'down')
    if (fresh && this.dir === dir) this.repeat = now + 380
    const step = dir && (dir !== this.dir || now >= this.repeat) ? dir : ''
    if (step) this.repeat = now + (dir !== this.dir ? 350 : 138)
    this.dir = dir
    return {
      changed,
      active: !!active,
      fresh,
      held,
      press,
      release,
      step,
      x,
      y,
      rx,
      ry,
      lt: held.lt ? pad.buttons[6].value : 0,
      rt: held.rt ? pad.buttons[7].value : 0,
    }
  }
  clear() {
    this.suspended = true
    this.screen = null
  }
}

export const neutral = {
  f: 0,
  s: 0,
  jump: false,
  crouch: false,
  run: false,
  aim: false,
  fire: false,
  use: false,
}
export class PlayerPad {
  reset() {
    this.sprint = false
    this.interact = null
    this.view = null
    this.input = neutral
  }
  constructor() {
    this.reset()
  }
  update(pad, now, { driver, riding, terminal, friendly, nearCar, weapon, campaign }) {
    const { held, press, release } = pad
    if (pad.fresh) this.reset()
    const actions = []
    if (press.ls) this.sprint = !this.sprint
    if (pad.y >= -0.12 || held.b || held.lt || riding) this.sprint = false
    if (press.view) this.view = now
    const score = this.view !== null && now - this.view >= 320
    if (release.view) {
      if (this.view !== null && !score) actions.push('map')
      this.view = null
    }
    // X reloads immediately in open space. Near an interaction, a tap
    // reloads and a hold uses the object without first starting a reload.
    if (press.x) {
      if (terminal || nearCar || riding)
        this.interact = { at: now, terminal, action: terminal ? (friendly ? 'KeyB' : 'capture') : 'car' }
      else actions.push('KeyR')
    }
    const use = this.interact
    if (use && use.terminal !== terminal) this.interact = null
    if (this.interact) {
      if (now - use.at >= 320) {
        if (use.action !== 'capture') {
          actions.push(use.action)
          this.interact = null
        }
      } else if (release.x && !driver) actions.push('KeyR')
    }
    if (!held.x) this.interact = null
    if (press.y && !driver) actions.push('Digit' + (((weapon + 1) % 3) + 1))
    if (press.down && !campaign) actions.push('KeyG')
    if (press.right && (riding || campaign)) actions.push(riding ? 'KeyX' : 'KeyT')
    if (press.up && campaign) actions.push('KeyN')
    if (press.left && friendly) actions.push('KeyL')
    if (!riding) {
      if (press.rs) actions.push('KeyZ')
      if (press.lb) actions.push('KeyQ')
      if (press.rb) actions.push('KeyF')
      if (press.lt) actions.push('cancel')
      if (release.lb) actions.push('releaseQ')
      if (release.rb) actions.push('releaseF')
    }
    this.input = {
      f: driver ? clamp(pad.rt - pad.lt) : -pad.y,
      s: pad.x,
      jump: held.a,
      crouch: held.b && !riding,
      run: this.sprint,
      aim: !driver && held.lt,
      fire: !driver && held.rt,
      use: this.interact?.action === 'capture',
    }
    return { actions, score: score && held.view }
  }
}

export function combineInputs(keyboard, pad) {
  return {
    f: clamp(keyboard.f + pad.f),
    s: clamp(keyboard.s + pad.s),
    fire: keyboard.fire || pad.fire,
    aim: keyboard.aim || pad.aim,
    use: keyboard.use || pad.use,
    run: keyboard.run || pad.run,
    jump: keyboard.jump || pad.jump,
    crouch: keyboard.crouch || pad.crouch,
  }
}
