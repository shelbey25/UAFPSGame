import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { gadget } from '../public/rules.js'
import { kits, spawns, distance } from '../public/world.js'
import { steady, recover, cone, sag, rise, strength, launch, flight, MUZZLE } from '../public/ballistics.js'

const PLAIN = 3 // An attachment that doesn't change the aim.
// Two commanders alone on the map. Without walls, a rival can stand at any distance.
function range(walls = true) {
  const g = new Game()
  g.elapsed = 1
  g.cars = []
  for (const u of g.units) {
    u.shield = 0
    if (u.bot) u.dead = 999
  }
  if (!walls) g.trace = (...ray) => ray[6]
  const [p, q] = g.units
  Object.assign(p, spawns[0], { yaw: Math.PI / 2, mod: PLAIN })
  Object.assign(q, spawns[1])
  return { g, p, q }
}
function ticks(g, n) {
  for (let i = 0; i < n; i++) {
    g.tick()
    g.fx = []
  }
}
const trigger = (g, more) => g.input(0, { f: 0, s: 0, yaw: g.units[0].yaw, pitch: 0, ...more })
// Fire one round from rest. Resolves the shot and its angle away from the crosshair.
function fire(g, p) {
  Object.assign(p, { cd: 0, reload: 0, ammo: [30, 5, 14] })
  g.fx = []
  g.shoot(p)
  const s = g.fx.find((f) => f.type === 'shot'),
    k = kits[p.weapon],
    away = Math.hypot(s.x - p.x, s.z - p.z),
    up = Math.atan2(s.y + sag(k, away) - (p.y + 1.67 - MUZZLE), away) - rise(k)
  return { ...s, off: Math.hypot(Math.atan2(s.x - p.x, p.z - s.z) - p.yaw, up - p.pitch) }
}

test('holding the trigger opens the aim up to a limit, and letting go settles it', () => {
  for (const weapon of [0, 1, 2]) {
    const { g, p } = range(),
      k = kits[weapon]
    p.weapon = weapon
    const rest = cone(p, false)
    trigger(g, { fire: true })
    ticks(g, 1)
    const first = p.spray
    assert.equal(first, k.spray)
    ticks(g, weapon === 1 ? 34 : 45)
    if (weapon !== 1) assert(p.spray > first * 3 && p.spray <= k.widest, 'keeps opening')
    assert(cone(p, false) > rest)
    trigger(g)
    ticks(g, 30)
    assert.equal(p.spray, 0)
    assert.equal(cone(p, false), rest)
  }
  // A weapon that has just been raised starts steady.
  const { g, p } = range()
  trigger(g, { fire: true })
  ticks(g, 30)
  assert(p.spray > 0)
  g.command(0, { type: 'weapon', id: 1 })
  assert.equal(p.spray, 0)
})
test('sights, stance, movement and attachments change how wide the aim is', () => {
  const p = { ...steady(), weapon: 0, mod: PLAIN, crouch: false, speed: 0, ground: true, car: -1 }
  const hip = (change) => cone({ ...p, ...change }, false),
    sights = (change) => cone({ ...p, ...change }, true)
  assert(sights() < hip() / 5)
  assert(hip({ crouch: true }) < hip())
  assert(hip({ speed: 5 }) > hip())
  assert(hip({ ground: false }) > hip())
  assert(sights({ speed: 5 }) - sights() < hip({ speed: 5 }) - hip())
  assert(sights({ spray: 0.03 }) - sights() < hip({ spray: 0.03 }) - hip())
  // The laser tightens fire from the hip, most of all on the move. It adds nothing to the sights.
  const still = hip() - hip({ mod: 0 }),
    moving = hip({ speed: 5 }) - hip({ speed: 5, mod: 0 })
  assert(still > 0 && moving > still)
  assert.equal(sights({ mod: 0 }), sights())
  // A passenger braces against the seat.
  assert(hip({ car: 0, speed: 8 }) < hip({ speed: 8 }))
  // Each weapon's first aimed round lands within a hand's width at the range it is meant for.
  for (const [weapon, far] of [35, 100, 30].entries()) assert(sights({ weapon }) * far < 0.08)
})
test('every round lands inside the crosshair, spread over all of it and most often near the middle', () => {
  const { g, p } = range(false),
    wide = 0.03
  let near = 0,
    left = 0,
    furthest = 0
  for (let i = 0; i < 600; i++) {
    Object.assign(p, steady(), { spray: wide })
    const reach = cone(p, false),
      { off, z } = fire(g, p)
    assert(off <= reach * 1.001, off + ' outside ' + reach)
    near += off < reach / 2
    left += z < p.z
    furthest = Math.max(furthest, off / reach)
  }
  assert(near > 230 && near < 370, near + ' of 600 in the inner half')
  assert(left > 230 && left < 370, left + ' of 600 to the left')
  assert(furthest > 0.95)
})
test('a shot lifts the view smoothly, then it settles, and a stabilizer, crouching or sights calm it', () => {
  const climb = (weapon, change = {}, aim = false) => {
    const { g, p } = range()
    Object.assign(p, { weapon }, change)
    p.input.aim = aim
    fire(g, p)
    assert.equal(p.kick, 0, 'the round leaves before the view moves')
    let top = 0,
      last = 0,
      step = 0
    for (let i = 0; i < 60; i++) {
      recover(p, 1 / 60)
      top = Math.max(top, p.kick)
      step = Math.max(step, Math.abs(p.kick - last))
      last = p.kick
    }
    assert(step < top * 0.5, 'no sudden jump')
    assert(last < top * 0.01, 'back on target')
    return top
  }
  const [rifle, sniper, pistol] = [0, 1, 2].map((w) => climb(w))
  assert(rifle < pistol && pistol < sniper)
  assert(sniper < 0.035, 'about two degrees at most')
  assert(climb(0, { mod: 2 }) < rifle * 0.6)
  assert(climb(0, { crouch: true }) < rifle)
  assert(climb(0, {}, true) < rifle)
  // Whatever the frame rate, the view ends up in the same place.
  const settle = (steps) => {
    const p = { ...steady(), weapon: 0, climb: 0.02, drift: -0.01, spray: 0.03, rest: 0.17 }
    for (let i = 0; i < steps; i++) recover(p, 0.25 / steps)
    return p
  }
  const smooth = settle(30)
  for (const steps of [5, 8, 15])
    for (const k of ['kick', 'veer', 'climb', 'spray'])
      assert(Math.abs(settle(steps)[k] - smooth[k]) < 0.0006, k + ' at ' + steps * 4 + ' fps')
})
test('rounds drop gently past the zero, and aiming over a distant rival makes up for it', () => {
  // Height against the crosshair, in metres.
  const drop = (k, d) => rise(k) * d - MUZZLE - sag(k, d)
  for (const k of kits) {
    assert(Math.abs(drop(k, k.zero)) < 1e-9)
    // Anyone closer than that is hit where the crosshair points.
    for (let d = 1; d <= k.zero; d++) assert(Math.abs(drop(k, d)) < 0.08, k.name + ' at ' + d)
    assert(drop(k, k.range) < -0.4 && drop(k, k.range) > -2.5)
  }
  const { g, p, q } = range(false)
  const hit = (far, over = 0) => {
    Object.assign(p, steady(), { weapon: 1, pitch: Math.atan2(over, far) })
    Object.assign(q, { x: p.x + far, z: p.z, hp: 1000 })
    p.input.aim = true
    fire(g, p)
    return g.fx.find((f) => f.type === 'damage')?.head
  }
  for (let i = 0; i < 20; i++) {
    assert.equal(hit(60), true, 'a head at 60 m')
    assert.equal(hit(160), false, 'the same aim finds the body at 160 m')
    assert.equal(hit(160, -drop(kits[1], 160)), true, 'and the head again when aimed higher')
    assert.equal(hit(225, -0.9), undefined, 'low shots fall short of a far target')
  }
})
test('a falling round still stops at a barrier, a shield bubble and the ground', () => {
  const { g, p } = range(false),
    k = kits[1]
  Object.assign(p, { weapon: 1, pitch: 0 })
  p.input.aim = true
  const far = () => {
    Object.assign(p, steady())
    const s = fire(g, p)
    return Math.hypot(s.x - p.x, s.z - p.z)
  }
  assert(far() > k.range - 1)
  // A thin wall across a stretch the round crosses while it drops.
  g.trace = (x, y, z, dx, dy, dz, max) =>
    dx > 0 && p.x + 100.4 > x ? Math.min(max, (p.x + 100.4 - x) / dx) : max
  assert(Math.abs(far() - 100.4) < 0.01)
  g.trace = (...ray) => ray[6]
  g.items.push({ id: 1, kind: 4, owner: 1, x: p.x + 80, y: 0.12, z: p.z, active: true, time: 9 })
  assert(far() < 80 && far() > 70)
  g.items = []
  const floor = (x, y, z, dx, dy, dz, max) => (dy < 0 ? Math.min(max, y / -dy) : max)
  g.trace = floor
  p.pitch = -Math.atan2(1.6, 150)
  const straight = 150
  assert(far() < straight - 10 && far() > 90, far() + ' m')
})
test('damage fades with distance for the rifle and pistol, for people and AI alike', () => {
  for (const k of kits) {
    const [near, end, least] = k.fade
    assert.equal(strength(k, 0), 1)
    assert.equal(strength(k, near), 1)
    assert(Math.abs(strength(k, end) - least) < 1e-9)
    assert.equal(strength(k, k.range + 50), strength(k, end))
    for (let d = 0, last = 1; d < k.range; d += 3) {
      assert(strength(k, d) <= last)
      last = strength(k, d)
    }
  }
  const { g, p, q } = range(false)
  const hurt = (by, weapon, far) => {
    Object.assign(by, steady(), {
      x: p.x,
      z: p.z,
      y: 0,
      weapon,
      mod: PLAIN,
      cd: 0,
      reload: 0,
      ammo: [9, 5, 9],
    })
    for (let i = 0; i < 400; i++) {
      Object.assign(q, { x: p.x + far, z: p.z, hp: 1000 })
      Object.assign(by, steady(), { cd: 0, ammo: [9, 5, 9] })
      g.fx = []
      by.input.aim = true
      g.face(by, q)
      g.shoot(by)
      const d = g.fx.find((f) => f.type === 'damage')
      if (d && !d.head) return 1000 - q.hp
    }
    assert.fail('never hit')
  }
  assert.deepEqual(
    [hurt(p, 0, 20), hurt(p, 0, 95), hurt(p, 1, 20), hurt(p, 1, 150), hurt(p, 2, 15), hurt(p, 2, 60)],
    [28, 20, 87, 87, 36, 22],
  )
  const ally = g.units[2]
  assert(hurt(ally, 0, 95) < hurt(ally, 0, 20))
})
test('computer players aim over distant rivals and stay as accurate as their own error allows', () => {
  const { g, p, q } = range(false),
    ally = Object.assign(g.units[2], { x: p.x, z: p.z, y: 0, mod: PLAIN })
  for (const [weapon, far] of [
    [0, 80],
    [1, 180],
    [2, 60],
  ]) {
    Object.assign(q, { x: p.x + far, z: p.z })
    ally.weapon = weapon
    g.face(ally, q)
    const k = kits[weapon],
      height = Math.tan(ally.pitch + rise(k)) * far - MUZZLE - sag(k, far)
    assert(Math.abs(height + 0.27) < 0.02, 'chest height at ' + far + ' m')
    ally.cd = 0
    g.shoot(ally)
    assert.equal(ally.spray, 0)
    assert.equal(ally.climb, 0)
  }
})
test('a throwable lands where the arc on screen showed it would', () => {
  const round = (o) =>
    JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)))
  for (let kind = 0; kind < 10; kind++)
    for (const [yaw, pitch] of [
      [0.3, 0.1],
      [2, 0.6],
      [-1.2, -0.3],
      [-2.6, 1.2],
    ]) {
      const { g, p } = range()
      p.gear = [kind, kind ? 0 : 1, 10]
      // The client works from the rounded numbers in a snapshot.
      const view = { ...round(p), yaw, pitch },
        path = flight(launch(view, kind, []), []),
        end = path.at(-1)
      g.command(0, { type: 'item', id: kind, yaw, pitch })
      const s = g.items[0]
      let age = 0
      const aloft = () => s.time > 0 && !s.active && g.items.includes(s)
      while (aloft() && age < 200) {
        g.tick()
        age++
      }
      const name = gadget[kind].name
      assert.equal(age, path.length - 1, name + ' takes as long as shown')
      assert(Math.hypot(s.x - end.x, s.y - end.y, s.z - end.z) < 0.02, name + ' lands on the mark')
      assert(distance(s, p) > 0.5)
    }
})
test('a throw follows the view it was let go with, and only then', () => {
  const toss = (extra) => {
    const { g, p } = range()
    p.gear = [9, 0, 10]
    trigger(g)
    ticks(g, 1)
    g.command(0, { type: 'item', id: 9, ...extra })
    const { vx, vy, vz } = g.items[0]
    return [Math.atan2(vx, -vz), vy]
  }
  const [straight, level] = toss()
  assert(Math.abs(straight - Math.PI / 2) < 1e-6)
  const [turned, up] = toss({ yaw: 1, pitch: 0.5 })
  assert(Math.abs(turned - 1) < 1e-6 && up > level + 5)
  // Anything that isn't a direction falls back to the last known view.
  for (const bad of [{ yaw: 1 }, { yaw: null, pitch: 0 }, { yaw: 'north', pitch: 0 }, { yaw: NaN, pitch: 9 }])
    assert.deepEqual(toss(bad), [straight, level])
  // Nobody can throw through the floor or straight over their own shoulder.
  assert.deepEqual(toss({ yaw: 1, pitch: 40 }), toss({ yaw: 1, pitch: 1.45 }))
  const { g, p } = range()
  p.gear = [9, 0, 10]
  p.dead = 3
  g.command(0, { type: 'item', id: 9, yaw: 2, pitch: 0 })
  assert(!g.items.length && p.yaw === Math.PI / 2)
})
test('a throw works right after a shot, holds the next one briefly and never speeds up the bolt', () => {
  const { g, p } = range()
  p.gear = [9, 0, 10]
  trigger(g, { fire: true })
  ticks(g, 1)
  trigger(g)
  assert(p.cd > 0)
  g.command(0, { type: 'item', id: 9 })
  assert.equal(g.items.length, 1)
  assert.equal(p.cd, 0.35)
  p.weapon = 1
  p.cd = 0
  trigger(g, { fire: true })
  ticks(g, 1)
  const wait = p.cd
  assert(wait > 1)
  g.command(0, { type: 'item', id: 0 })
  assert.equal(g.items.length, 2)
  assert.equal(p.cd, wait)
})
test('only the shooter is told how far their own aim has opened', () => {
  const { g } = range()
  trigger(g, { fire: true })
  ticks(g, 12)
  const mine = g.state(0),
    theirs = g.state(1)
  for (const k of ['kick', 'veer', 'climb', 'drift', 'spray', 'rest']) {
    assert(Number.isFinite(mine.me[k]))
    assert(!(k in mine.units[0]) && !(k in theirs.units[0]))
  }
  assert(mine.me.spray > 0)
  assert.equal(theirs.me.spray, 0)
})
