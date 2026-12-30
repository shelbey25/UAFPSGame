import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import {
  joyride,
  loadout,
  barrierBox,
  attachments,
  impact,
  KNOCKBACK,
  MARKER,
  EXPLOSIVE,
} from '../public/rules.js'
import { steady } from '../public/ballistics.js'
import { at, local } from '../public/district.js'
import {
  buildings,
  mods,
  minX,
  minZ,
  maxX,
  maxZ,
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

// Keep short-range exercises on a clear, level stretch of the actual map.
// An empty lane is checked once, away from consoles, spawn points and parked carts.
function clearLane() {
  const busy = [...zones, ...spawns, ...carPads.map(([x, z]) => ({ x, z }))]
  for (let z = minZ + 60; z <= maxZ - 60; z += 8) {
    candidate: for (let x = minX + 60; x <= maxX - 60; x += 8) {
      if (busy.some((p) => Math.abs(p.x - x - 14) < 28 && Math.abs(p.z - z) < 11)) continue
      for (let i = -6; i <= 34; i += 2)
        for (let j = -6; j <= 6; j += 2)
          if (!free(x + i, z + j, 1.6) || !cartFits(x + i, z + j, Math.PI / 2)) continue candidate
      return (dx = 0, dz = 0) => ({ x: x + dx, z: z + dz })
    }
  }
  assert.fail('No clear exercise lane')
}
const lane = clearLane()

function arena() {
  const g = new Game()
  g.elapsed = 1
  for (const u of g.units) {
    u.shield = 0
    if (u.bot) u.dead = 999
  }
  return g
}
function track() {
  const g = arena()
  Object.assign(g.cars[0], lane(), { yaw: Math.PI / 2 })
  Object.assign(g.units[0], lane(0, 2))
  return g
}

function atTerminal(zone, side = 1, radius = 1.8) {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const x = zone.x + side * radius * Math.cos(a),
      z = zone.z + side * radius * Math.sin(a)
    if (free(x, z) && rayWall(x, 1.75, z, zone.x - x, 0, zone.z - z, 1) === 1) return { x, z }
  }
  assert.fail('No accessible console at ' + zone.name)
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
    assert(g.boardable(g.units[t], g.cars[t], 5))
  }
  for (const p of [...spawns, ...g.units]) assert(free(p.x, p.z))
  for (const z of zones) {
    assert(!free(z.x, z.z))
    assert(atTerminal(z))
  }
  for (const [x, z, yaw] of carPads) assert(free(x, z, 1.9) && cartFits(x, z, yaw))
})
const input = (g, use) => g.input(0, { f: 0, s: 0, yaw: 0, pitch: 0, use })
test('a terminal requires one continuous eight-second hold and scoring persists until capture', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1],
    z = g.zones[1]
  Object.assign(p, atTerminal(z))
  ticks(g, 270)
  assert.equal(z.owner, -1)
  input(g, true)
  ticks(g, 179)
  input(g, false)
  ticks(g, 1)
  assert.equal(z.progress, 0)
  input(g, true)
  ticks(g, 55)
  Object.assign(q, atTerminal(z, -1))
  ticks(g, 70)
  assert(z.contested)
  assert.equal(z.progress, 0)
  Object.assign(q, spawns[1])
  ticks(g, 239)
  assert.equal(z.owner, -1)
  ticks(g, 1)
  assert.equal(z.owner, 0)
  assert.equal(p.caps, 1)
  ticks(g, 30)
  assert(g.score[0] > g.score[1])
  Object.assign(p, spawns[0])
  Object.assign(q, atTerminal(z, -1))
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
  Object.assign(p, lane(), { yaw: Math.PI / 2 })
  Object.assign(q, lane(12))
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
    [p, q] = g.units
  const room = buildings.find((b) => b.plan?.stairs)
  const e = room.entry
  const side = e.width * 0.5 + 0.85
  const [x, z] = at(e, side, 1.7)
  const [tx, tz] = at(e, side, -1.5)
  Object.assign(p, { x, z, yaw: -e.yaw })
  Object.assign(q, { x: tx, z: tz })
  assert(free(x, z) && free(tx, tz))
  assert(g.trace(x, 1.6, z, tx - x, 0, tz - z, 1) < 1)
  g.input(0, { f: 1, s: 0, yaw: p.yaw, pitch: 0, aim: true, fire: true })
  ticks(g, 60)
  assert.equal(q.hp, 100)
  assert(local(e, p.x, p.z)[1] > 0)
})
test('all building entrances are traversable in both directions, including the stadium', () => {
  const doors = buildings.filter((b) => b.entry)
  assert(doors.some((b) => b.name.includes('Stadium')))
  for (const b of doors) {
    const e = b.entry
    const [x, z] = at(e, 0, 1)
    const p = { x, z, y: e.rise || 0, vy: 0, ground: true }
    for (const f of [1, -1]) {
      for (let i = 0; i < 18; i++) stepFoot(p, { yaw: -e.yaw, f, s: 0 }, 1 / 30)
      assert(-f * local(e, p.x, p.z)[1] > 0.45, b.name + ' ' + f)
    }
  }
})
test('smoke, flashes, spikes and gas use only equipped devices', () => {
  for (const id of [0, 1, 10, 11]) {
    const g = arena(),
      p = g.units[0],
      q = g.units[1]
    g.load(0, { gear: [0, 1, id === 11 ? 11 : 10] })
    Object.assign(p, lane(), { yaw: Math.PI / 2 })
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
      Object.assign(q, lane(2))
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
  assert(distance(g.cars[0], { x: carPads[0][0], z: carPads[0][1] }) > 8)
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
  // The slower sniper can start 255 m from the library before detouring around trees.
  ticks(g, 1800)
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
  const g = track(),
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
  Object.assign(p, atTerminal(zones[0]))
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
  Object.assign(p, atTerminal(zones[0]))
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
  Object.assign(ally, atTerminal(zones[0]))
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
  Object.assign(u, atTerminal(zones[0]), { dead: 0 })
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
  Object.assign(p, lane(), { yaw: Math.PI / 2 })
  g.command(0, { type: 'item', id: 12 })
  assert.equal(g.walls.length, 1)
  assert(g.trace(p.x, 1, p.z, 1, 0, 0, 5) < 3)
  g.input(0, { f: 1, s: 0, yaw: p.yaw, pitch: 0 })
  ticks(g, 60)
  assert(p.x < lane(2).x)
  assert(p.cool[2] > 40)
  ticks(g, 840)
  assert.equal(g.walls.length, 0)
})
test('shield bubble prevents shots crossing its boundary in either direction', () => {
  const g = arena(),
    p = g.units[0],
    q = g.units[1]
  Object.assign(p, lane(), { yaw: Math.PI / 2 })
  Object.assign(q, lane(10), { yaw: -Math.PI / 2 })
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
    Object.assign(p, lane())
    p.yaw = Math.PI / 2
    p.pitch = -1.3
    p.hp = 60
    p.heal = 6
    Object.assign(q, lane(2.2))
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
  Object.assign(q, atTerminal(z))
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
test('nobody returns to a terminal while a rival there holds the capture key', () => {
  const g = arena(),
    [p, q, mate] = g.units,
    [a, b] = g.zones,
    hold = (use) => {
      g.input(1, { f: 0, s: 0, yaw: 0, pitch: 0, use })
      ticks(g, 1)
    }
  const refused = () => {
    choose(g, 'B')
    return p.deploy === null
  }
  a.owner = b.owner = 0
  p.dead = 3
  Object.assign(q, atTerminal(b))
  ticks(g, 1)
  // Standing at the console is not a capture.
  assert(!refused())
  hold(true)
  assert(b.siege)
  assert.equal(p.deploy, null)
  assert(refused())
  // A defender in the ring stops the count, but the key is still down.
  Object.assign(mate, atTerminal(b, -1), { dead: 0, cd: 99, rooted: 99 })
  ticks(g, 1)
  assert(b.contested && !b.progress)
  assert(refused())
  mate.dead = 999
  choose(g, 'A')
  assert.equal(p.deploy, 'A')
  hold(false)
  assert(!refused())
  // A pick made earlier is dropped if the capture starts on the tick the countdown ends.
  p.dead = 0.02
  hold(true)
  assert(p.dead && p.deploy === null)
  hold(false)
  choose(g, 'B')
  ticks(g, 1)
  assert(!p.dead && distance(p, b) < 3)
})
test('teammates return at the closest terminal that is not being captured, or wait for one', () => {
  const g = arena(),
    [, q, mate] = g.units,
    [a, b] = g.zones,
    fall = () => Object.assign(mate, { x: b.x, z: b.z, dead: 0.01 }),
    hold = (use) => g.input(1, { f: 0, s: 0, yaw: 0, pitch: 0, use })
  a.owner = b.owner = 0
  Object.assign(q, atTerminal(b))
  hold(true)
  fall()
  ticks(g, 1)
  assert(!mate.dead && distance(mate, a) < 3)
  a.owner = -1
  fall()
  ticks(g, 60)
  assert(mate.dead)
  hold(false)
  ticks(g, 1)
  assert(!mate.dead && distance(mate, b) < 3)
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
  Object.assign(u, atTerminal(zones[0], 1, 2), { dead: 0 })
  for (const i of [0, 1])
    g.command(0, { type: 'order', group: 0, x: zones[i].x, z: zones[i].z, queue: i === 1 })
  assert.equal(g.terminal(u).id, 'A')
  g.tick()
  assert.deepEqual(g.orders[0][0].points, [{ x: zones[1].x, z: zones[1].z }])
})

// Joyride carts
const press = (g, type, t = 0) => g.command(t, { type })
const aboard = (g) => g.cars[0].seats
function crew(n = 3, g = track()) {
  // The commander at the wheel of cart 0 with n teammates called over.
  for (let i = 0; i < n; i++) {
    Object.assign(g.units[2 + i], cartPoint(g.cars[0], i % 2 ? -2 : 2, i < 2 ? 1.5 : -1.5), { dead: 0 })
  }
  press(g, 'car')
  g.command(0, { type: 'order', group: 4, mode: 'follow' })
  ticks(g, 60)
  return g
}
test('boarding is ground-only and clears on-foot momentum in both snapshots', () => {
  const g = track(),
    p = g.units[0]
  Object.assign(p, { y: 3.24, vx: 4, vy: -0.5, vz: 1, ground: false })
  press(g, 'car')
  assert.equal(p.car, -1)
  p.y = 0
  for (const seat of [0, -1]) {
    press(g, 'car')
    const state = g.state(0)
    assert.equal(state.units[0].seat, seat)
    assert.deepEqual([state.me.vx, state.me.vy, state.me.vz, state.me.ground], [0, 0, 0, true])
  }
})

test('a disconnected commander riding at speed brakes safely before stepping out', () => {
  const g = track(),
    c = g.cars[0]
  press(g, 'car')
  c.speed = 16
  for (let i = 0; i < 30; i++) g.tick([false, true])
  assert.equal(c.seats[0], -1)
  assert.equal(g.units[0].car, -1)
  assert(Math.abs(c.speed) < 4)
})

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
  assert(c.yaw < Math.PI / 2)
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
  const { units, cars } = g.state(0)
  const seat = joyride.seats[1]
  assert(distance(units[0], cartPoint(cars[0], seat.x, seat.z)) < 0.001)
  assert.equal(cars[0].seats[0], mate)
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
  const g = track(),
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
  const g = crew(3, arena()),
    c = g.cars[0]
  press(g, 'seat')
  let moved = 0
  const open = g.closest(
    c,
    g.zones.filter((z) => z.owner !== 0),
  )
  for (let i = 0; i < 1500 && distance(c, open) > 9; i++) {
    ticks(g, 1)
    moved = Math.max(moved, c.speed)
  }
  assert(moved > 8)
  assert(distance(c, open) < 9, 'stopped ' + distance(c, open).toFixed(1) + ' m from ' + open.name)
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
  const g = track(),
    p = g.units[0],
    q = g.units[1],
    c = g.cars[0]
  press(g, 'car')
  Object.assign(q, { x: c.x + 12, z: c.z, yaw: -Math.PI / 2, pitch: -0.09 })
  const shots = []
  while (c.hp > joyride.burn && shots.length < 60) {
    Object.assign(q, steady(), { cd: 0, ammo: [30, 5, 14] })
    p.hp = 100
    g.shoot(q)
    shots.push(c.hp)
  }
  assert(shots.length > 10 && shots.length < 40, shots.length + ' shots')
  assert.equal(c.wreck, 0)
  c.hp = joyride.burn
  p.hp = 100
  Object.assign(q, lane(30))
  press(g, 'car')
  assert.equal(p.car, -1)
  press(g, 'car')
  assert.equal(p.car, -1, 'a burning cart cannot be boarded')
  Object.assign(p, lane(13))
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
// Fire one round down the exercise lane at a rival's chest, eight metres out.
function duel(mod, setup = () => {}) {
  const g = arena(),
    [p, q] = g.units
  Object.assign(p, lane(), { yaw: Math.PI / 2, pitch: -0.06, mod })
  Object.assign(q, lane(8))
  p.input.aim = true
  setup(g, q)
  g.shoot(p)
  return { g, q, shot: g.fx.find((f) => f.type === 'shot') }
}
test('every attachment can be equipped and anything else falls back to the default', () => {
  assert.equal(attachments.length, mods.length)
  for (const i of mods.keys()) assert.equal(loadout({ mod: i }).mod, i)
  for (const mod of [-1, mods.length, 1.5, '3', null, 'length'])
    assert.equal(loadout({ mod }).mod, loadout().mod)
})
test('knockback rounds shove a rival along the shot, unless cover, a cart or spawn protection holds them', () => {
  const slide = (mod, setup) => {
    const { g, q, shot } = duel(mod, setup),
      { x, z } = q
    ticks(g, 45)
    assert(Math.abs(q.z - z) < 0.05)
    return [q.x - x, !!shot.shove]
  }
  assert.deepEqual(slide(0), [0, false])
  const [rifle, shoved] = slide(KNOCKBACK)
  assert(shoved && rifle > 0.6 && rifle < 1.1)
  // Heavier rounds push harder.
  assert(slide(KNOCKBACK, (g) => (g.units[0].weapon = 1))[0] > rifle * 2)
  assert.deepEqual(
    slide(KNOCKBACK, (g, q) => (q.shield = 2)),
    [0, false],
  )
  const [pinned] = slide(KNOCKBACK, (g) => {
    const wall = { id: 1, kind: 12, ...lane(8.9), y: 0.1, axis: true, active: true, time: 9 }
    g.items.push(wall)
    g.walls = [barrierBox(wall)]
  })
  assert(pinned < 0.25)
  const rider = duel(KNOCKBACK, (g, q) => {
    Object.assign(g.cars[0], lane(8), { yaw: 0 })
    g.board(q, g.cars[0])
    Object.assign(g.units[0], cartPoint(g.cars[0], -8, joyride.seats[0].z), { pitch: 0 })
  })
  assert(rider.q.hp < 100 && !rider.shot.shove)
  assert.equal(rider.q.pushX, 0)
})
test('marker rounds show a rival to the shooter for five seconds, only on a hit', () => {
  const { g } = duel(MARKER),
    seen = (t) => g.state(t).units[1].reveal
  assert.equal(seen(0), impact.mark)
  assert.equal(seen(1), 0)
  ticks(g, 149)
  assert(seen(0) > 0)
  ticks(g, 1)
  assert.equal(seen(0), 0)
  const mark = (mod, setup) => duel(mod, setup).q.reveal
  assert.equal(mark(0), 0)
  assert.equal(
    mark(MARKER, (g, q) => Object.assign(q, lane(8, 3))),
    0,
  )
  // A longer mark is never cut short.
  assert.equal(
    mark(MARKER, (g, q) => (q.reveal = 9)),
    9,
  )
})
test('explosive rounds hit slightly harder and splash rivals close to the impact', () => {
  const hurt = (mod, weapon) => 100 - duel(mod, (g) => (g.units[0].weapon = weapon)).q.hp
  for (const weapon of [0, 1, 2]) {
    const gain = hurt(EXPLOSIVE, weapon) / hurt(0, weapon)
    assert(gain > 1.08 && gain < 1.2)
  }
  const crowd = (mod, setup = () => {}) => {
    const { g } = duel(mod, (g, q) => {
      for (const [id, x] of [
        [2, 9],
        [6, 9],
        [7, 11.5],
      ])
        Object.assign(g.units[id], lane(x, 0.8), { dead: 0, hp: 85 })
      setup(g, q)
    })
    return [2, 6, 7].map((id) => 85 - g.units[id].hp)
  }
  const [friend, near, far] = crowd(EXPLOSIVE)
  assert(near > 0 && near <= 4)
  assert.deepEqual([friend, far], [0, 0])
  assert.deepEqual(crowd(0), [0, 0, 0])
  // Spawn protection and a shield bubble both stop the splash.
  assert.equal(crowd(EXPLOSIVE, (g) => (g.units[6].shield = 2))[1], 0)
  const bubble = { id: 1, kind: 4, ...lane(12.9, 0.8), y: 0, active: true, time: 9 }
  assert.equal(crowd(EXPLOSIVE, (g) => g.items.push(bubble))[1], 0)
  // A round that reaches nothing never goes off.
  assert(!duel(EXPLOSIVE, (g) => (g.units[0].pitch = 1.2)).shot.burst)
})
test('a blast on a wall reaches rivals on that side of it and nobody behind it', () => {
  const g = arena(),
    [p, q] = g.units,
    { entry } = buildings.find((b) => b.plan?.stairs),
    side = entry.width * 0.5 + 0.85,
    put = (u, x, z) => {
      const [wx, wz] = at(entry, x, z)
      Object.assign(u, { x: wx, z: wz, dead: 0, yaw: -entry.yaw })
    }
  put(p, side, 4)
  put(q, side, -1)
  put(g.units[6], side + 1, 0.9)
  Object.assign(p, { mod: EXPLOSIVE, weapon: 1 })
  p.input.aim = true
  g.shoot(p)
  const { x, z, burst } = g.fx.find((f) => f.type === 'shot')
  assert(burst && distance({ x, z }, q) < impact.reach)
  assert.equal(q.hp, 100)
  assert(g.units[6].hp < 85)
})
