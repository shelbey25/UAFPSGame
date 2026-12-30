import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { buildings, distance } from '../public/world.js'

const library = buildings.find((o) => o.name === 'Gorgas Library')

for (const mode of ['follow', 'hunt']) {
  test(`a ${mode} order routes a bot up to the library loft and back to ground level`, () => {
    const g = new Game()
    g.elapsed = 1
    g.units.length = 3
    const bot = g.units[2],
      target = g.units[mode === 'follow' ? 0 : 1]
    const { x, z, plan } = library
    // Keep combat out of the route test. Start directly below the ordered position.
    g.units[1].shield = 999
    Object.assign(target, { x, z, y: plan.stairs.top })
    Object.assign(bot, { x, z: z + (mode === 'follow' ? 3.5 : 0) })
    g.command(0, { type: 'order', group: 0, mode })
    for (let i = 0; i < 300; i++) g.tick()
    assert.equal(bot.y, plan.stairs.top)
    assert(distance(bot, target) < 5)

    Object.assign(target, { z: library.b + 3, y: 0 })
    for (let i = 0; i < 300; i++) g.tick()
    assert.equal(bot.y, 0)
    assert(distance(bot, target) < 5)
  })
}

test('move orders inside the displayed upstairs room keep their elevation', () => {
  const g = new Game()
  const { x, z, plan } = library
  const commander = g.units[0]
  const bot = g.units[2]
  g.units.length = 3
  g.elapsed = 1
  Object.assign(commander, { x, z, y: plan.stairs.top })
  Object.assign(bot, { x, z: library.b + 1.5 })
  g.command(0, { type: 'order', group: 0, x, z: z - 4 })
  assert.equal(g.orders[0][0].points[0].y, plan.stairs.top)
  for (let i = 0; i < 300; i++) g.tick()
  assert.equal(bot.y, plan.stairs.top)
  assert(distance(bot, { x, z: z - 4 }) < 1.5)
  g.command(0, { type: 'order', group: 0, x, z: library.b + 4 })
  for (let i = 0; i < 300; i++) g.tick()
  assert.equal(bot.y, 0)
  assert(bot.z > library.b)
})
