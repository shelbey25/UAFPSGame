import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { waypoint, walkable, curb } from '../navigation.js'
import { at } from '../public/district.js'
import { REACH } from '../public/rules.js'
import {
  buildings,
  distance,
  free,
  move,
  stepFoot,
  zones,
  spawns,
  minX,
  maxZ,
  carPads,
} from '../public/world.js'

const lofts = buildings.filter((b) => b.plan?.stairs)
const hall = lofts.find((b) => b.name === 'Clark Hall')
const still = { f: 0, s: 0, yaw: 0 }

function aisle(building, v, upstairs = false) {
  const [x, z] = at(building.entry, 0, v)
  return { x, z, y: upstairs ? building.plan.stairs.top : 0 }
}

// Use the server's 30 Hz movement and collision, with deterministic steering
// intervals and no weapons, moving traffic or other bots in the way.
function reach(p, goal, label, limit = 4800) {
  let mark
  for (let i = 0; i < limit; i++) {
    if (distance(p, goal) < 0.83 && p.y === goal.y) return
    if (i % 7 === 0) mark = waypoint(p, goal)
    const k = 5.6 / 30 / Math.max(0.18, distance(p, mark))
    move(p, (mark.x - p.x) * k, (mark.z - p.z) * k)
    if (p.y || p.vy) stepFoot(p, still, 1 / 30)
  }
  assert.fail(label + ' stopped at ' + [p.x, p.y, p.z].map((n) => n.toFixed(2)).join(', '))
}

test('every terminal can be reached from either deployment', () => {
  for (const start of spawns)
    for (const zone of zones) {
      const p = { ...start, bot: true, ground: true, y: 0, vy: 0 }
      reach(p, walkable(zone), zone.name)
      assert.ok(distance(p, zone) < REACH)
    }
})

test('orders reach the offset map perimeter beyond the old centered bounds', () => {
  const p = { ...spawns[1], bot: true, ground: true, y: 0, vy: 0 }
  const goal = { x: minX + 6, z: maxZ - 6, y: 0 }
  assert.ok(free(goal.x, goal.z))
  reach(p, goal, 'southwest corner', 8500)
})

test('a bot can enter, climb, turn on the upper landing and leave every loft', () => {
  assert.ok(lofts.length > 0)
  for (const b of lofts) {
    const start = aisle(b, 2),
      p = { ...start, bot: true, ground: true, vy: 0 }
    const name = b.name || String(b.id)
    reach(p, aisle(b, -5, true), name + ' ascent', 500)
    reach(p, start, name + ' descent', 500)
  }
})

for (const mode of ['follow', 'hunt', 'move']) {
  test(mode + ' orders route through a rotated stairway in both directions', () => {
    const g = new Game()
    g.elapsed = 1
    g.units.length = 3
    g.units[1].shield = 999
    const bot = g.units[2],
      target = g.units[mode === 'hunt' ? 1 : 0]
    const above = aisle(hall, -5, true),
      outside = aisle(hall, 3)
    Object.assign(bot, outside)
    Object.assign(target, above)
    g.command(0, { type: 'order', group: 0, mode, x: above.x, z: above.z })
    if (mode === 'move') assert.equal(g.orders[0][0].points[0].y, above.y)
    for (let i = 0; i < 360; i++) g.tick()
    assert.equal(bot.y, above.y)
    assert.ok(distance(bot, above) < (mode === 'move' ? 1.5 : 5))

    Object.assign(target, outside)
    if (mode === 'move') g.command(0, { type: 'order', group: 0, x: outside.x, z: outside.z })
    for (let i = 0; i < 360; i++) g.tick()
    assert.equal(bot.y, 0)
    assert.ok(distance(bot, outside) < 5)
  })
}

test('a cart can cross campus and stop outside the opposite terminal', () => {
  const g = new Game(),
    id = carPads.length - 1,
    c = g.cars[id],
    goal = zones[1]
  Object.assign(g.units[2], { car: id, seat: 0 })
  Object.assign(g.units[0], { car: id, seat: 1 })
  c.seats = [2, 0, -1, -1]
  g.command(0, { type: 'order', group: 0, mode: 'move', x: goal.x, z: goal.z })
  const stop = curb(goal)
  assert.ok(free(stop.x, stop.z, 1.75))
  for (let i = 0; i < 3200 && distance(c, goal) > 9; i++) g.roll(c)
  assert.ok(distance(c, goal) < 9)
})
