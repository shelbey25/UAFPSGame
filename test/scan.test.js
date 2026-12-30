import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { updateItems } from '../equipment.js'
import { fields, gadget } from '../public/rules.js'

for (const kind of [5, 14]) {
  test(`${gadget[kind].name} marks only enemies through walls and expires 90 ticks after last contact`, () => {
    const g = new Game()
    g.elapsed = 1
    for (const u of g.units) if (u.bot) u.dead = 999
    const [owner, target] = g.units
    const { x, z } = target
    Object.assign(owner, { x, z, shield: 0 })
    target.shield = 0
    const scan = { kind, owner: 0, x: x + 4, y: 0.12, z, active: kind === 5, time: 8 }
    const wall = { kind: 12, owner: 1, axis: true, x: x + 2, y: 0.1, z, active: true, time: 28 }
    g.items.push(wall, scan)
    g.tick()
    assert.equal(scan.active, true)
    assert(g.trace(x, 1, z, 1, 0, 0, 4) < 4)
    for (let i = 0; i < 100; i++) g.tick()
    assert.equal(owner.reveal, 0)
    assert.equal(g.state(0).units[1].reveal, 3)
    assert.equal(g.state(1).units[1].reveal, 0)

    // Cross the boundary, briefly re-enter, then leave again.
    scan.x = x + fields[kind] + 0.1
    g.tick()
    assert(target.reveal < 3)
    scan.x = x + fields[kind]
    g.tick()
    assert.equal(target.reveal, 3)
    scan.x += 0.1
    for (let i = 0; i < 89; i++) g.tick()
    assert(target.reveal > 0)
    g.tick()
    assert.equal(target.reveal, 0)

    // Losing the field while standing inside it grants the same three seconds.
    scan.x = x
    g.tick()
    assert.equal(target.reveal, 3)
    scan.time = 0
    for (let i = 0; i < 90; i++) g.tick()
    assert.equal(target.reveal, 0)
  })
}

test('an alarm scans across floors on the same tick another enemy activates it', () => {
  const g = new Game()
  const { x, z } = g.units[0]
  const upstairs = g.units[1]
  const trigger = g.units.find((u) => u.team === 1 && u.bot)
  Object.assign(upstairs, { x: x + 8, y: 4, z, shield: 0 })
  g.items.push({ kind: 14, owner: 0, x, y: 0.1, z, active: false, time: 60 })
  updateItems(g)
  assert.equal(upstairs.reveal, 0)
  Object.assign(trigger, { x, z, shield: 0 })
  updateItems(g)
  assert.equal(upstairs.reveal, 3)
  assert.equal(trigger.reveal, 3)
})
