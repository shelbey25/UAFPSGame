import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { joyride } from '../public/rules.js'
import {
  buildings,
  stepFoot,
  rayWall,
  spawns,
  carPads,
  free,
  zones,
  distance,
  carHit,
  cartFits,
  cartPoint,
  cartsTouch,
  separateCars,
} from '../public/world.js'

function arena() {
  const g = new Game()
  g.elapsed = 1
  for (const u of g.units) {
    u.shield = 0
    if (u.bot) u.dead = 999
  }
  return g
}
function ticks(g, n) {
  for (let i = 0; i < n; i++) {
    g.tick()
    g.fx = []
  }
}
function choose(g, zone, t = 0, death = g.units[t].deaths) {
  g.command(t, { type: 'deploy', zone, death })
}
test('both commanders and eight units spawn on open ground', () => {
  const g = new Game()
  for (const t of [0, 1]) {
    assert.equal(g.units.filter((p) => p.team === t && p.bot).length, 4)
    assert.equal(g.units[t].bot, false)
    assert(distance(g.cars[t], g.units[t]) < 5)
  }
  for (const p of [...spawns, ...g.units]) assert(free(p.x, p.z))
  for (const z of zones) {
    assert(!free(z.x, z.z))
    assert(free(z.x + 1.6, z.z))
  }
  for (const [x, z, yaw] of carPads) assert(free(x, z, 1.9) && cartFits(x, z, yaw))
})
const input = (g, use) => g.input(0, { f: 0, s: 0, yaw: 0, pitch: 0, use })
test('a terminal requires one continuous eight-second hold and scoring persists until capture', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1],
    z = g.zones[1]
  Object.assign(p, { x: z.x + 1.5, z: z.z })
  ticks(g, 270)
  assert.equal(z.owner, -1)
  input(g, true)
  ticks(g, 179)
  input(g, false)
  ticks(g, 1)
  assert.equal(z.progress, 0)
  input(g, true)
  ticks(g, 55)
  q.x = z.x - 1.5
  q.z = z.z
  ticks(g, 70)
  assert(z.contested)
  assert.equal(z.progress, 0)
  q.x = 137
  q.z = -28
  ticks(g, 239)
  assert.equal(z.owner, -1)
  ticks(g, 1)
  assert.equal(z.owner, 0)
  assert.equal(p.caps, 1)
  ticks(g, 30)
  assert(g.score[0] > g.score[1])
  p.x = -137
  p.z = 14
  q.x = z.x - 1.5
  q.z = z.z
  g.input(1, { f: 0, s: 0, yaw: 0, pitch: 0, use: true })
  ticks(g, 239)
  assert.equal(z.owner, 0)
  ticks(g, 1)
  assert.equal(z.owner, 1)
  g.score[1] = 599
  ticks(g, 30)
  assert.equal(g.winner, 1)
})
test('weapon hit detection, recoil, and a chambered tactical reload', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  Object.assign(p, { x: -117, z: 15, yaw: Math.PI / 2 })
  Object.assign(q, { x: -105, z: 15 })
  g.input(0, { f: 0, s: 0, yaw: p.yaw, pitch: 0, aim: true, fire: true })
  ticks(g, 2)
  assert(p.kick > 0)
  assert(q.hp < 100)
  g.input(0, { f: 0, s: 0, yaw: p.yaw, pitch: 0 })
  g.command(0, { type: 'reload' })
  ticks(g, 50)
  assert.equal(p.ammo[0], 31)
  assert.equal(p.reserve[0], 148)
  p.ammo[0] = 0
  g.command(0, { type: 'reload' })
  ticks(g, 60)
  assert.equal(p.ammo[0], 30)
  g.command(0, { type: 'weapon', id: 1 })
  assert.equal(p.weapon, 1)
  g.command(0, { type: 'weapon', id: 2 })
  assert.equal(p.weapon, 2)
})
test('solid sections beside doorways stop shots and movement', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  Object.assign(p, { x: -113, z: 7, yaw: 0 })
  Object.assign(q, { x: -113, z: -14 })
  g.input(0, { f: 1, s: 0, yaw: 0, pitch: 0, aim: true, fire: true })
  ticks(g, 60)
  assert.equal(q.hp, 100)
  assert(p.z >= 4)
})
test('all building entrances are traversable in both directions, including the stadium', () => {
  for (const o of buildings) {
    for (const dir of [-1, 1]) {
      const p = { x: o.x, z: o.z - dir * (o.d / 2 + 1.6), y: 0, vy: 0, ground: true }
      const dirInput = { yaw: dir === 1 ? Math.PI : 0, f: 1, s: 0 }
      for (let i = 0; i < (o.d + 3) * 5; i++) stepFoot(p, dirInput, 1 / 30)
      assert(dir * (p.z - o.z) > o.d / 2 + 0.8, o.name + ' ' + o.x)
    }
    assert(rayWall(o.x, 1.6, o.z, 1, 0, 0, o.w) < o.w)
  }
})
test('smoke, flashes, spikes and gas use only equipped devices', () => {
  for (const id of [0, 1, 10, 11]) {
    const g = arena(),
      p = g.units[0],
      q = g.units[1]
    g.load(0, { gear: [0, 1, id === 11 ? 11 : 10] })
    Object.assign(p, { x: -116, z: 16, yaw: Math.PI / 2 })
    g.input(0, { f: 0, s: 0, yaw: p.yaw, pitch: 0 })
    g.command(0, { type: 'item', id })
    assert(p.timers[id] > 0)
    if (id < 2) {
      ticks(g, 39)
      const a = g.items[0]
      Object.assign(q, { x: a.x, z: a.z })
      ticks(g, 6)
      if (id === 0) assert(g.smoke(p, q))
      else assert(q.flash > 0)
    } else {
      Object.assign(q, { x: -114, z: 16 })
      ticks(g, 16)
      assert(q.hp < 100)
      if (id === 10) assert(q.slow > 0)
    }
    ticks(g, 400)
    assert.equal(g.items.length, 0)
  }
})
test('a Joyride can be entered, driven, braked and exited', () => {
  const g = arena(),
    p = g.units[0]
  g.command(0, { type: 'car' })
  assert.equal(p.car, 0)
  g.input(0, { f: 1, s: 0, yaw: 0, pitch: 0 })
  ticks(g, 35)
  assert(p.x > -127)
  assert(p.speed > 10)
  g.input(0, { f: 0, s: 0, jump: true, yaw: 0, pitch: 0 })
  ticks(g, 25)
  assert(p.speed < 1)
  g.command(0, { type: 'car' })
  assert.equal(p.car, -1)
  assert.equal(g.cars[0].seats[0], -1)
  assert(free(p.x, p.z))
})
test('individual teammates follow commands, visit queued stops and regroup', () => {
  const g = arena()
  for (const u of g.units) if (u.team === 0) u.dead = 0
  for (const [group, zone, queue] of [
    [0, 0, false],
    [0, 1, true],
    [1, 3, false],
  ]) {
    const { x, z } = zones[zone]
    g.command(0, { type: 'order', group, x, z, queue })
  }
  ticks(g, 1600)
  assert.equal(g.orders[0][0].points.length, 1)
  for (const [group, zone] of [
    [0, 1],
    [1, 3],
  ]) {
    const n = g.units.filter((p) => p.team === 0 && p.slot === group && distance(p, zones[zone]) < 10).length
    assert(n === 1, 'squad ' + group + ' sent ' + n + ' to ' + zone)
  }
  g.command(0, { type: 'order', mode: 'follow', group: 4 })
  ticks(g, 1900)
  assert(g.units.filter((p) => p.bot && p.team === 0 && distance(p, g.units[0]) < 10).length >= 3)
})
test('parked carts block movement and low shots, while the open cabin lets shots through', () => {
  const g = arena(),
    car = g.cars[0]
  for (const yaw of [0, Math.PI / 2, 0.8]) {
    car.yaw = yaw
    const p = { x: car.x + 0.1, z: car.z, y: 0 }
    separateCars(p, g.cars)
    assert(distance(p, car) > 1.27)
    const shot = (y) => carHit(g.cars, car.x - 6, y, car.z, 1, 0, 0, 20)
    assert(shot(0.6).t < 6)
    assert.equal(shot(0.6).car, car)
    assert(shot(2.05).t < 6)
    for (const y of [1.55, 3]) assert.deepEqual(shot(y), { t: 20, car: null })
  }
})
test('commanders respawn after four seconds and receive brief protection', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  g.damage(p, 100, q, 'AR-28')
  assert.equal(p.deaths, 1)
  assert.equal(q.kills, 1)
  choose(g, 'A')
  ticks(g, 90)
  assert(p.dead > 0)
  ticks(g, 33)
  assert.equal(p.hp, 100)
  assert.equal(p.dead, 0)
  g.damage(p, 45, q, 'AR-28')
  assert.equal(p.hp, 100)
  ticks(g, 95)
  g.damage(p, 45, q, 'AR-28')
  assert.equal(p.hp, 55)
})
test('empty time limit ends in a draw', () => {
  const g = arena()
  g.elapsed = 419.99
  ticks(g, 1)
  assert.equal(g.winner, -1)
})

test('equipment stays commander-only, unique and persistent across swaps, death and respawn', () => {
  const g = arena(),
    p = g.units[0],
    bot = g.units[2]
  g.load(0, { gear: [2, 4, 12], squad: [{ weapon: 2, mod: 1 }] })
  assert.deepEqual(bot.gear, [])
  assert.equal(bot.weapon, 2)
  const use = (id, t = 0) => g.command(t, { type: 'item', id })
  use(0)
  use(2, 2)
  assert.equal(g.items.length, 0)
  use(2)
  assert.equal(g.items.length, 1)
  ticks(g, 15)
  use(2)
  assert.equal(g.items.length, 1)
  p.x = -113
  p.z = 15
  g.command(0, { type: 'equip', kit: { weapon: 1, mod: 2, gear: [5, 2, 11], squad: [{ weapon: 1 }] } })
  assert.equal(p.weapon, 1)
  assert.equal(bot.weapon, 2)
  assert.equal(bot.mod, 1)
  ticks(g, 15)
  use(2)
  use(5)
  assert.equal(g.items.length, 1)
  p.shield = 0
  g.damage(p, 100, g.units[1], 'Test')
  choose(g, 'A')
  ticks(g, 125)
  assert.equal(p.dead, 0)
  assert(g.state(0).me.cool[1] > 0)
  g.command(0, { type: 'equip', kit: { gear: [4, 4, 10] } })
  assert.notEqual(p.gear[0], p.gear[1])
})
test('friendly terminal only, 30s per player, no passive refills, death drops loaded and reserve rounds', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  const supply = () => g.command(0, { type: 'supply' })
  p.reserve.fill(0)
  supply()
  assert.equal(p.reserve[0], 0)
  g.command(0, { type: 'equip', kit: { weapon: 1 } })
  assert.equal(p.weapon, 0)
  p.x = -113
  p.z = 15
  ticks(g, 124)
  assert.equal(p.reserve[0], 0)
  supply()
  assert.equal(p.reserve[0], 150)
  p.reserve[0] = 1
  ticks(g, 899)
  supply()
  assert.equal(p.reserve[0], 1)
  ticks(g, 1)
  supply()
  assert.equal(p.reserve[0], 150)
  p.ammo = [3, 4, 5]
  p.reserve = [10, 3, 9]
  g.damage(p, 100, q, 'Test')
  assert.deepEqual(g.drops[0].rounds, [13, 7, 14])
  assert.deepEqual(p.ammo, [0, 0, 0])
  assert.deepEqual(p.reserve, [0, 0, 0])
  q.x = p.x
  q.z = p.z
  ticks(g, 10)
  assert.deepEqual(q.reserve, [163, 32, 98])
  assert.equal(g.drops.length, 0)
  choose(g, 'A')
  ticks(g, 120)
  assert.equal(p.dead, 0)
  assert.deepEqual(p.ammo, [30, 5, 14])
  assert.deepEqual(p.reserve, [180, 30, 98])
  assert(p.supply > 0)
})
test('no checkpoint blocks respawn, recapture restores it, last elimination ends the match', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1],
    ally = g.units[2]
  g.zones[0].owner = 1
  ally.dead = 0
  ally.x = -113
  ally.z = 15
  g.command(0, { type: 'order', group: 0, mode: 'attack', zone: 'A' })
  g.damage(p, 100, q, 'Test')
  ticks(g, 175)
  assert(p.dead)
  assert.equal(g.winner, null)
  ticks(g, 80)
  assert.equal(g.zones[0].owner, 0)
  assert(p.dead)
  choose(g, 'A')
  ticks(g, 1)
  assert.equal(p.dead, 0)
  g.zones[0].owner = 1
  ally.shield = p.shield = 0
  g.damage(ally, 100, q, 'Test')
  g.damage(p, 100, q, 'Test')
  ticks(g, 1)
  assert.equal(g.winner, 1)
})
test('AI consumes reserve on reload and seeks a terminal or an ammo drop when dry', () => {
  const g = arena(),
    u = g.units[2]
  Object.assign(u, { x: -114, z: 16, dead: 0 })
  u.ammo.fill(0)
  u.reserve.fill(0)
  ticks(g, 10)
  assert(u.supply > 0)
  assert.equal(u.reserve[0], 150)
  u.ammo[0] = 0
  ticks(g, 60)
  assert.equal(u.reserve[0], 120)
  u.reserve[0] = u.ammo[0] = 0
  g.drops.push({ id: 1, tick: 0, x: u.x + 0.2, z: u.z, rounds: [19, 0, 0] })
  ticks(g, 65)
  assert.equal(u.ammo[0], 19)
  assert.equal(g.drops.length, 0)
})
test('deployable cover blocks movement and shots and has the longer cooldown', () => {
  const g = arena(),
    p = g.units[0]
  g.load(0, { gear: [3, 4, 12] })
  Object.assign(p, { x: -125, z: 15, yaw: Math.PI / 2 })
  g.command(0, { type: 'item', id: 12 })
  assert.equal(g.walls.length, 1)
  assert(g.trace(p.x, 1, p.z, 1, 0, 0, 5) < 3)
  g.input(0, { f: 1, s: 0, yaw: p.yaw, pitch: 0 })
  ticks(g, 60)
  assert(p.x < -123)
  assert(p.cool[2] > 40)
  ticks(g, 840)
  assert.equal(g.walls.length, 0)
})
test('shield bubble prevents shots crossing its boundary in either direction', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  Object.assign(p, { x: -125, z: 15, yaw: Math.PI / 2 })
  Object.assign(q, { x: -115, z: 15, yaw: -Math.PI / 2 })
  g.items.push({ id: 2, x: q.x, y: 0, z: q.z, active: true, kind: 4, time: 10 })
  g.shoot(p)
  g.shoot(q)
  assert.equal(p.hp, 100)
  assert.equal(q.hp, 100)
})
test('all remaining throwable and trap effects reach nearby units', () => {
  for (const id of [2, 3, 5, 6, 7, 8, 9, 13, 14]) {
    const g = arena(),
      p = g.units[0],
      q = g.units[1]
    g.load(0, { gear: [id < 10 ? id : 1, 0, id > 9 ? id : 10] })
    p.x = -125
    p.z = 15
    p.yaw = Math.PI / 2
    p.pitch = -1.3
    p.hp = 60
    p.heal = 6
    q.x = -122.8
    q.z = 15
    g.command(0, { type: 'item', id })
    ticks(g, id === 2 ? 43 : 58)
    const check = {
      2: Math.abs(q.pushX) > 0.1,
      3: q.hp < 100,
      5: q.reveal > 0,
      6: p.hp > 60,
      7: q.slow > 0,
      8: q.jam > 0,
      9: q.hp < 100,
      13: q.rooted > 0,
      14: q.reveal > 0,
    }
    assert(check[id], 'device ' + id)
  }
})

test('every death requires a fresh, owned selection and adds an extra reserve magazine per weapon', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  g.zones[2].owner = 0
  choose(g, 'C')
  assert.equal(p.deploy, null)
  g.damage(p, 100, q, 'Test')
  choose(g, 'B')
  choose(g, 'E')
  choose(g, 'bogus')
  ticks(g, 145)
  assert(p.dead)
  assert.equal(p.deploy, null)
  choose(g, 'C')
  assert.equal(g.state(0).me.deploy, 'C')
  assert.equal(g.state(1).me.deploy, null)
  ticks(g, 1)
  assert(!p.dead)
  assert(distance(p, zones[2]) < 3)
  assert.deepEqual(p.reserve, [180, 30, 98])
  ticks(g, 92)
  g.damage(p, 100, q, 'Test')
  assert.equal(p.deploy, null)
  choose(g, 'C', 0, 1)
  assert.equal(p.deploy, null)
  choose(g, 'C')
  ticks(g, 60)
  choose(g, 'A')
  ticks(g, 59)
  assert(p.dead)
  ticks(g, 1)
  assert.equal(p.dead, 0)
  assert(distance(p, zones[0]) < 3)
  assert.deepEqual(p.ammo, [30, 5, 14])
  assert.deepEqual(p.reserve, [210, 35, 112])
  const fresh = new Game()
  assert.deepEqual(fresh.units[0].reserve, [150, 25, 84])
})

test('a capture on the last tick cancels the queued spawn even with another checkpoint available', () => {
  const g = arena(),
    p = g.units[1],
    q = g.units[0],
    z = g.zones[3]
  z.owner = 1
  g.damage(p, 100, q, 'Test')
  choose(g, z.id, 1)
  ticks(g, 119)
  Object.assign(q, { x: z.x + 1.8, z: z.z })
  z.user = 0
  z.progress = 239
  input(g, true)
  ticks(g, 1)
  assert.equal(z.owner, 0)
  assert(p.dead)
  assert.equal(p.deploy, null)
  choose(g, z.id, 1)
  ticks(g, 3)
  assert(p.dead)
  choose(g, 'E', 1)
  ticks(g, 1)
  assert(!p.dead)
  assert(distance(p, zones[4]) < 3)
})
test('computer-controlled commanders and teammates can still return without input', () => {
  const g = arena(),
    p = g.units[1],
    u = g.units[6]
  u.dead = 0
  for (const target of [p, u]) g.damage(target, 100, g.units[0], 'Test')
  for (let i = 0; i < 181; i++) g.tick([true, false])
  assert(!p.dead)
  assert(!u.dead)
  assert(distance(u, zones[4]) < 3)
})

test('teammates queued through a terminal can advance from a walkable spot beside its solid console', () => {
  const g = arena(),
    u = g.units[2]
  Object.assign(u, { dead: 0, x: -109.35, z: 14.06 })
  for (const i of [0, 1])
    g.command(0, { type: 'order', group: 0, x: zones[i].x, z: zones[i].z, queue: i === 1 })
  assert.equal(g.terminal(u).id, 'A')
  g.tick()
  assert.deepEqual(g.orders[0][0].points, [{ x: zones[1].x, z: zones[1].z }])
})

// Joyride carts
const press = (g, type, t = 0) => g.command(t, { type })
const aboard = (g) => g.cars[0].seats
function crew(n = 3) {
  // The commander at the wheel of cart 0 with n teammates called over.
  const g = arena()
  for (let i = 0; i < n; i++) Object.assign(g.units[2 + i], { dead: 0, x: -136 + i, z: 15 })
  press(g, 'car')
  g.command(0, { type: 'order', group: 4, mode: 'follow' })
  ticks(g, 60)
  return g
}
test('a cart seats four: the squad climbs in on Follow, a fifth stays out and rivals are refused', () => {
  const g = crew(4),
    q = g.units[1]
  assert.equal(aboard(g)[0], 0)
  assert.equal(new Set(aboard(g)).size, 4)
  assert(!aboard(g).includes(-1))
  assert.equal(g.units.filter((u) => u.team === 0 && u.bot && u.car < 0).length, 1)
  for (const u of g.units) if (u.car === 0) assert.equal(aboard(g)[u.seat], u.id)
  const solo = crew(1)
  Object.assign(solo.units[1], { x: solo.cars[0].x, z: solo.cars[0].z - 2 })
  press(solo, 'car', 1)
  assert.equal(solo.units[1].car, -1)
  assert.equal(q.car, -1)
})
test('riders travel in their own seats and get out with the commander', () => {
  const g = crew(3),
    c = g.cars[0]
  g.input(0, { f: 1, s: -0.06, yaw: 0, pitch: 0 })
  ticks(g, 40)
  assert(c.speed > 10)
  assert(c.yaw < carPads[0][2])
  for (const [seat, id] of c.seats.entries()) {
    const { x, z } = joyride.seats[seat]
    assert(distance(g.units[id], cartPoint(c, x, z)) < 0.001)
  }
  g.input(0, { f: 0, s: 0, jump: true, yaw: 0, pitch: 0 })
  ticks(g, 40)
  press(g, 'car')
  ticks(g, 30)
  assert.deepEqual(c.seats, [-1, -1, -1, -1])
  for (const u of g.units) if (!u.dead) assert(free(u.x, u.z), 'unit ' + u.id)
})
test('switching seats cycles through all four, trades places with teammates and keeps someone at the wheel', () => {
  const alone = arena()
  press(alone, 'car')
  for (const seat of [1, 2, 3, 0]) {
    press(alone, 'seat')
    ticks(alone, 1)
    assert.equal(alone.units[0].seat, seat)
    assert.deepEqual(
      aboard(alone).map((id) => id === 0),
      [0, 1, 2, 3].map((i) => i === seat),
    )
  }
  const g = crew(3),
    mate = aboard(g)[1]
  press(g, 'seat')
  ticks(g, 1)
  assert.equal(g.units[0].seat, 1)
  assert.equal(g.units[mate].seat, 0)
  const pair = crew(1)
  for (let i = 0; i < 2; i++) press(pair, 'seat')
  ticks(pair, 1)
  assert.equal(pair.units[0].seat, 2)
  assert.equal(aboard(pair)[0], 2)
})
test('passengers can shoot, swap weapons and reload on the move but the driver cannot', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  press(g, 'car')
  g.input(0, { f: 0, s: 0, yaw: p.yaw, pitch: 0, fire: true })
  ticks(g, 20)
  press(g, 'reload')
  g.command(0, { type: 'weapon', id: 2 })
  assert.deepEqual([p.ammo[0], p.weapon], [30, 0])
  press(g, 'seat')
  ticks(g, 12)
  Object.assign(q, { x: p.x + 14, z: p.z })
  g.input(0, { f: 0, s: 0, yaw: Math.PI / 2, pitch: 0, aim: true, fire: true })
  g.cars[0].speed = 6
  ticks(g, 12)
  assert(p.ammo[0] < 30)
  assert(q.hp < 100)
  assert.equal(g.cars[0].hp, joyride.hp)
  g.input(0, { f: 0, s: 0, yaw: Math.PI / 2, pitch: 0 })
  press(g, 'reload')
  assert(p.reload > 0)
  g.command(0, { type: 'weapon', id: 2 })
  assert.equal(p.weapon, 2)
})
test('teammates in passenger seats fire on rivals while the commander drives', () => {
  const g = crew(3),
    q = g.units[1],
    c = g.cars[0]
  Object.assign(q, { x: c.x + 20, z: c.z })
  const before = c.seats.slice(1).map((id) => g.units[id].ammo[g.units[id].weapon])
  ticks(g, 75)
  assert(q.hp < 100 || q.dead)
  assert(c.seats.slice(1).some((id, i) => g.units[id].ammo[g.units[id].weapon] < before[i]))
})
test('a teammate at the wheel drives a riding commander to an ordered spot and to open terminals', () => {
  const g = crew(3),
    c = g.cars[0]
  press(g, 'seat')
  let moved = 0
  for (let i = 0; i < 900 && distance(c, zones[1]) > 9; i++) {
    ticks(g, 1)
    moved = Math.max(moved, c.speed)
  }
  assert(moved > 8)
  assert(distance(c, zones[1]) < 9, 'stopped ' + distance(c, zones[1]).toFixed(1) + ' m from B')
  assert.equal(g.units[0].car, 0)
  g.command(0, { type: 'order', group: 4, x: zones[3].x, z: zones[3].z })
  for (let i = 0; i < 1500 && distance(c, zones[3]) > 9; i++) ticks(g, 1)
  assert(distance(c, zones[3]) < 9)
  ticks(g, 60)
  assert.equal(g.units[0].car, 0)
  assert(c.seats[0] >= 2)
  assert.deepEqual(c.seats.filter((id) => id >= 0).length, 2, 'the other riders hop out on arrival')
})
test('gunfire wears a cart down until it burns, explodes, and is replaced at its pad', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1],
    c = g.cars[0]
  press(g, 'car')
  Object.assign(q, { x: c.x + 12, z: c.z, yaw: -Math.PI / 2, pitch: -0.09 })
  const shots = []
  while (c.hp > joyride.burn && shots.length < 60) {
    Object.assign(q, { cd: 0, kick: 0, velocity: 0, ammo: [30, 5, 14] })
    p.hp = 100
    g.shoot(q)
    shots.push(c.hp)
  }
  assert(shots.length > 10 && shots.length < 40, shots.length + ' shots')
  assert.equal(c.wreck, 0)
  c.hp = joyride.burn
  p.hp = 100
  q.x = -100
  press(g, 'car')
  assert.equal(p.car, -1)
  press(g, 'car')
  assert.equal(p.car, -1, 'a burning cart cannot be boarded')
  p.x = -120
  const fuse = joyride.fuse * 30
  ticks(g, fuse - 20)
  assert.equal(c.wreck, 0)
  let boom
  for (let i = 0; i < 40 && !boom; i++) {
    g.tick()
    boom = g.fx.find((f) => f.type === 'boom')
    g.fx = []
  }
  assert.equal(boom.car, 0)
  assert.equal(boom.by, 1)
  assert(c.wreck > 0)
  assert.equal(p.dead, 0)
  press(g, 'car')
  assert.equal(p.car, -1)
  ticks(g, joyride.wreck * 30 + 2)
  assert.deepEqual([c.hp, c.wreck, c.x, c.z], [joyride.hp, 0, carPads[0][0], carPads[0][1]])
})
test('an explosion takes the riders with it, hurts rivals nearby and sets off other carts', () => {
  const g = crew(3),
    q = g.units[1],
    ally = g.units[5],
    c = g.cars[0],
    other = g.cars[2]
  Object.assign(other, { x: c.x, z: c.z - 4 })
  other.hp = 60
  ally.dead = 0
  ally.team = 0
  Object.assign(ally, { x: c.x + 5, z: c.z, hp: 85 })
  c.hp = 10
  assert(g.dent(c, 50, q))
  assert(g.units.filter((u) => u.team === 0).every((u) => u.dead || u === ally))
  assert(ally.hp < 85)
  assert(other.wreck > 0)
  assert.equal(q.kills, 4)
  assert.deepEqual(c.seats, [-1, -1, -1, -1])
  assert.equal(g.dent(c, 50, q), false)
})
test('friendly fire never damages an occupied cart, and frags hurt enemy carts', () => {
  const g = crew(1),
    c = g.cars[0]
  assert.equal(g.dent(c, 100, g.units[3]), false)
  assert.equal(c.hp, joyride.hp)
  g.items.push({ id: 9, owner: 1, kind: 9, x: c.x, y: 0.2, z: c.z - 2, vx: 0, vy: 0, vz: 0, time: 0.01 })
  ticks(g, 2)
  assert(c.hp < joyride.hp - 150)
})
test('carts stop at walls and other carts, stay out of buildings, and never get wedged', () => {
  const g = arena(),
    c = g.cars[0]
  press(g, 'car')
  g.units = g.units.slice(0, 2)
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const go = (f, s, n) => {
    g.input(0, { f, s, yaw: 0, pitch: 0 })
    ticks(g, n)
  }
  for (let i = 0; i < 400; i++) {
    go(rand() > 0.3 ? 1 : -1, rand() * 2 - 1, 12)
    g.score = [0, 0]
    g.elapsed = 1
    assert(cartFits(c.x, c.z, c.yaw), 'clipped at ' + c.x.toFixed(1) + ', ' + c.z.toFixed(1))
    assert(!g.cars.some((o) => o !== c && cartsTouch(o, c)))
    if (i % 8) continue
    // From a standstill anywhere it can reach, some direction always leads out.
    const pose = { x: c.x, z: c.z, yaw: c.yaw, speed: 0 }
    const out = [1, -1].some((f) => {
      Object.assign(c, pose)
      go(f, 0, 45)
      return distance(c, pose) > 1
    })
    assert(out, 'wedged at ' + c.x.toFixed(1) + ', ' + c.z.toFixed(1))
    Object.assign(c, pose)
  }
})
