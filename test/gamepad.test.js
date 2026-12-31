import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Controller,
  PlayerPad,
  neutral,
  combineInputs,
  stick,
  lookDelta,
  padDefaults,
} from '../public/gamepad.js'

function fixture() {
  const controller = new Controller(),
    player = new PlayerPad()
  const device = {
    index: 1,
    connected: true,
    id: 'Xbox',
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
  }
  let now = 0,
    screen = 'match'
  const poll = (time = 16) =>
    controller.poll((now += time), screen, padDefaults, { getGamepads: () => [null, device] })
  const context = { weapon: 0, driver: false, riding: false, campaign: true }
  const read = (time) => player.update(poll(time), now, context)
  const button = (i, v = 1) => {
    device.buttons[i] = { pressed: v > 0.5, value: v }
  }
  poll()
  return { controller, player, device, context, poll, read, button, change: (s) => (screen = s) }
}
test('analog sticks filter radial drift, preserve direction and reach full speed', () => {
  assert.deepEqual(stick(0.09, -0.09), [0, 0])
  assert.deepEqual(stick(0.15, 0), [0, 0])
  assert.deepEqual(stick(0, 1), [0, 1])
  const [x, y] = stick(0.9, -0.9)
  assert.equal(x, -y)
  assert(Math.abs(Math.hypot(x, y) - 1) < 1e-8)
  assert(stick(0.5, 0, 0.15, 1.65)[0] < stick(0.5, 0)[0])
})
test('look speed is time based with independent aim, scope and inversion settings', () => {
  const pos = { rx: 0.6, ry: 0.35 }
  const turn = (fps, ...args) => lookDelta(pos, 1 / fps, padDefaults, ...args)[0] * fps
  assert(Math.abs(turn(30) - turn(144)) < 1e-8)
  assert(turn(60, true, true) < turn(60, true) && turn(60, true) < turn(60))
  assert(lookDelta(pos, 0.04, { ...padDefaults, invertY: true })[1] < 0)
})
test('unsupported devices, blocked browsers and empty slots are safe', () => {
  const p = new Controller()
  for (const [source, status] of [
    [{}, 'blocked'],
    [
      {
        getGamepads() {
          throw Error()
        },
      },
      'blocked',
    ],
    [{ getGamepads: () => [null] }, 'waiting'],
    [{ getGamepads: () => [{ mapping: '' }] }, 'layout'],
  ]) {
    const frame = p.poll(1, 'game', padDefaults, source)
    assert.equal(p.status, status)
    assert(!frame.active)
  }
})
test('keyboard and analog movement coexist with bounded inputs and trigger hysteresis', () => {
  const { device, player, button, read } = fixture()
  device.axes = [0.6, -0.8, 0, 0]
  button(6, 0.26)
  button(7, 0.25)
  button(10)
  read()
  const mixed = combineInputs({ ...neutral, f: 1, s: -1, jump: true }, player.input)
  assert(mixed.f === 1 && Math.abs(mixed.s + 0.4) < 1e-6)
  assert(mixed.fire && mixed.aim && mixed.jump)
  button(7, 0.14)
  read()
  assert(player.input.fire)
  button(7, 0.06)
  button(6, 0)
  button(10, 0)
  read()
  assert(!player.input.fire)
  button(10)
  read()
  assert(player.input.run)
  device.axes[1] = 0
  read()
  assert(!player.input.run)
})
test('held buttons are quarantined on a new screen, after focus loss and reconnection', () => {
  const { controller, change, button, poll, device } = fixture()
  button(0)
  button(7)
  assert(poll().press.a)
  assert(!poll().press.a)
  change('deploy')
  button(5)
  const next = poll()
  assert(!next.held.a && !next.held.rt && next.press.rb)
  button(0, 0)
  poll()
  button(0)
  assert(poll().press.a)
  controller.clear()
  assert(!poll().held.a)
  device.connected = false
  assert(poll().changed)
  device.connected = true
  assert(!poll().held.rt)
  button(7, 0)
  poll()
  button(7)
  assert(poll().press.rt)
})
test('X taps reload and holding X uses a friendly terminal or car once', () => {
  const { context, read, button } = fixture()
  button(2)
  assert.deepEqual(read().actions, ['KeyR'])
  button(2, 0)
  read()
  context.terminal = 'D'
  context.friendly = true
  button(2)
  assert.deepEqual(read().actions, [])
  button(2, 0)
  assert.deepEqual(read(105).actions, ['KeyR'])
  button(2)
  read()
  assert.deepEqual(read(350).actions, ['KeyB'])
  assert.deepEqual(read(1000).actions, [])
  button(2, 0)
  assert.deepEqual(read().actions, [])
  context.terminal = undefined
  context.nearCar = true
  button(2)
  read()
  assert.deepEqual(read(320).actions, ['car'])
  assert.deepEqual(read(500).actions, [])
})
test('holding X at a rival terminal continuously captures until release or leaving range', () => {
  const { player, context, read, button } = fixture()
  context.terminal = 'C'
  button(2)
  read()
  for (let i = 0; i < 250; i++) {
    assert(player.input.use)
    assert.deepEqual(read(34).actions, [])
  }
  button(2, 0)
  assert.deepEqual(read().actions, [])
  assert(!player.input.use)
  button(2)
  read()
  context.terminal = undefined
  read()
  assert(!player.input.use)
})
test('View differentiates the scoreboard from the tactical map', () => {
  const { button, read } = fixture()
  button(8)
  read()
  button(8, 0)
  assert.deepEqual(read(120).actions, ['map'])
  button(8)
  read()
  assert(read(340).score)
  button(8, 0)
  assert.deepEqual(read(), { actions: [], score: false })
})
test('gadget edges, weapon cycling, squad and campaign commands do not repeat', () => {
  const { button, read, context } = fixture()
  context.weapon = 2
  for (const [i, command] of [
    [3, 'Digit1'],
    [4, 'KeyQ'],
    [5, 'KeyF'],
    [11, 'KeyZ'],
    [12, 'KeyN'],
    [15, 'KeyT'],
  ]) {
    button(i)
    assert.deepEqual(read().actions, [command])
    assert.deepEqual(read(400).actions, [])
    button(i, 0)
    assert.deepEqual(read().actions, i === 4 ? ['releaseQ'] : i === 5 ? ['releaseF'] : [])
  }
  button(13)
  assert.deepEqual(read().actions, [])
  button(13, 0)
  read()
  context.campaign = false
  button(13)
  assert.deepEqual(read().actions, ['KeyG'])
  button(12)
  button(15)
  assert.deepEqual(read().actions, [])
})
test('drivers get analog pedals, steering and braking while passengers can aim and fire', () => {
  const { button, read, context, player, device } = fixture()
  context.driver = context.riding = true
  device.axes[0] = -1
  button(0)
  button(7, 0.72)
  button(15)
  assert.deepEqual(read().actions, ['KeyX'])
  assert.equal(player.input.f, 0.72)
  assert.equal(player.input.s, -1)
  assert(player.input.jump && !player.input.fire)
  button(7, 0)
  button(6, 0.5)
  read()
  assert.equal(player.input.f, -0.5)
  assert(!player.input.aim)
  context.driver = false
  button(7)
  read()
  assert(player.input.fire && player.input.aim)
})
