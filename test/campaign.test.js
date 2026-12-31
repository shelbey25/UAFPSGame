import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from '../campaign.js'
import { Game } from '../game.js'
import { volumes, rivals, waves } from '../public/mission.js'
import { distance, groundAt, free, kits } from '../public/world.js'
import { storeyAt } from '../navigation.js'
import { starterAmmo, gadget, REDEPLOY, REACH } from '../public/rules.js'

const run = (g, n) => {
  for (let i = 0; i < n; i++) {
    g.tick()
    g.fx = []
  }
}
const start = (g) => {
  g.command(g.team, { type: 'next' })
  g.tick()
}
const tag = (g, p) => {
  p.shield = 0
  g.damage(p, 1000, p.team === g.team ? g.pool[0] : g.lead, 'Test')
}

test('campaign starts solo beside D with the selected house, appearance and kit', () => {
  for (const side of [0, 1]) {
    const g = new Campaign(side, {
      looks: [
        { style: 1, tone: 2 },
        { style: 1, tone: 5 },
      ],
      squad: [{ weapon: 2, mod: 1 }],
      campaign: {
        weapon: 1,
        mod: 2,
        active: 1,
        sets: [
          [2, 4, 12],
          [3, 7, 14],
        ],
      },
    })
    const s = g.state(side)
    assert.deepEqual(
      s.zones.map((z) => [z.id, z.owner]),
      [['D', side]],
    )
    assert.equal(s.mission.stage, 'ready')
    assert.equal(s.mission.seconds, 14)
    assert.equal(s.mission.remaining, 0)
    assert.equal(s.me.first, 1)
    assert.equal(s.me.mod, 2)
    assert.deepEqual(s.me.gear, [3, 7, 14])
    assert.equal(g.lead.style, 1)
    assert.deepEqual(
      g.units.filter((p) => p.team === side),
      [g.lead],
    )
    assert.equal(g.pool.length, 5)
    assert.deepEqual(
      s.units.map((u) => u.id),
      [0, 1, 2, 3, 4, 5],
    )
    assert.deepEqual(s.orders, [])
    assert.deepEqual(
      s.units.filter((u) => u.team === side).map((u) => u.id),
      [side],
    )
    g.command(side, { type: 'order', group: 4, mode: 'follow' })
    assert.deepEqual(g.state(side).orders, [])
    const p = g.lead
    assert(distance(p, g.relay) < 11)
    assert(free(p.x, p.z, 0.62, p.y))
    assert.equal(storeyAt(p), 1)
    assert.equal(g.lead.yaw, g.relay.facing)
    assert.equal(g.terminal(g.lead), g.relay)
    run(g, 419)
    assert.equal(g.wave, 0)
    g.tick()
    assert.equal(g.wave, 1)
    assert.equal(g.state(side).mission.remaining, 3)
    assert(g.pool.filter((p) => !p.dead).every((p) => p.role === 'R' && p.bot))
    g.command(side, { type: 'next' })
    g.tick()
    assert.equal(g.wave, 1)
  }
})

test('switching packs preserves slot and shared device cooldowns, including during a refit', () => {
  const g = new Campaign(0, {
    campaign: {
      sets: [
        [2, 4, 12],
        [4, 9, 13],
      ],
    },
  })
  const p = g.lead
  g.command(0, { type: 'item', id: 4 })
  assert.equal(p.cool[1], gadget[4].cd)
  g.command(0, { type: 'switch' })
  assert.deepEqual(p.gear, [4, 9, 13])
  run(g, 30)
  assert(Math.abs(g.state(0).me.cool[0] - (gadget[4].cd - 1)) < 0.001)
  g.command(0, { type: 'item', id: 4 })
  assert.equal(g.items.length, 1)
  Object.assign(p, { x: g.relay.x + 2, z: g.relay.z })
  g.command(0, { type: 'equip', kit: { weapon: 2, mod: 4, gear: [1, 7, 10] } })
  g.command(0, { type: 'switch' })
  assert.deepEqual(p.gear, [2, 4, 12])
  assert(p.cool[1] > 26)
  run(g, 12)
  g.command(0, { type: 'switch' })
  assert.deepEqual(p.gear, [1, 7, 10])
  assert.equal(g.lead.mod, 4)
})

test('all five volumes are on accessible floor surfaces and only the lead can recover them once', () => {
  const g = new Campaign(1, {})
  assert.equal(g.books.length, 5)
  assert(g.books.some((b) => b.y > 3))
  g.health = 40
  for (const b of [...g.books]) {
    assert.equal(storeyAt(b), b.floor)
    assert.equal(groundAt(b), b.y)
    assert(free(b.x, b.z, 0.46, b.y))
    const { x, y, z } = b
    Object.assign(g.pool[0], { x, y, z })
    g.loot(g.pool[0])
    assert(g.books.includes(b))
    Object.assign(g.lead, { x, y: y + 3.65, z })
    g.loot(g.lead)
    assert(g.books.includes(b))
    Object.assign(g.lead, { x, y, z })
    g.loot(g.lead)
    g.loot(g.lead)
    assert(!g.books.includes(b))
  }
  assert.equal(g.state(1).mission.recovered, volumes.length)
  assert.equal(g.health, 90)
  assert.equal(g.fx.filter((f) => f.type === 'volume').length, 5)
})

test('15 consecutive waves with finite reinforcements, vehicles, recovery breaks and victory past seven minutes', () => {
  const g = new Campaign(1, {})
  const vehicles = [],
    roles = new Set()
  let total = 0
  for (let w = 1; w <= 15; w++) {
    assert.equal(g.stage, 'ready')
    const plan = waves[w - 1]
    start(g)
    assert.equal(g.wave, w)
    assert.equal(g.relay.floor, Math.ceil(w / 5))
    assert.equal(g.stage, 'live')
    assert.equal(g.state(1).mission.remaining, plan.units.length)
    if (g.pool.some((p) => p.car >= 0)) {
      const riders = g.pool.filter((p) => p.car >= 0)
      assert.equal(riders.length, 2)
      assert.equal(riders[0].car, riders[1].car)
      vehicles.push(w)
    }
    for (let i = 0; g.stage === 'live' && i < 2000; i++) {
      for (const p of g.pool)
        if (!p.dead) {
          roles.add(p.role)
          tag(g, p)
        }
      g.tick()
      g.fx = []
    }
    total += plan.units.length
    assert.equal(g.lead.kills, total)
    assert.deepEqual(
      g.units.filter((u) => u.team === g.team),
      [g.lead],
    )
    assert.equal(g.returns, 2 + Number(w >= 5) + Number(w >= 10))
    assert.equal(g.state(1).mission.remaining, 0)
    if (w < 15) {
      assert.equal(g.winner, null)
      run(g, 30 * 12)
    }
  }
  assert(g.elapsed > 420)
  assert.deepEqual(vehicles, [4, 8, 12, 15])
  assert.deepEqual(roles, new Set(Object.keys(rivals)))
  assert.equal(g.stage, 'complete')
  assert.equal(g.winner, 1)
  assert.equal(g.wave, 15)
  assert.equal(g.radio.key, 'win')
})

test('Joyride carries a driver and gunner toward the relay and they dismount', () => {
  const g = new Campaign(0, {})
  g.wave = 3
  g.lead.shield = 30
  start(g)
  const [a, b] = g.pool,
    c = g.cars[a.car]
  assert.deepEqual(c.seats.slice(0, 2), [a.id, b.id])
  const from = distance(c, g.relay)
  run(g, 64)
  assert(distance(c, g.relay) < from - 10)
  run(g, 190)
  assert.equal(a.car, -1)
  assert.equal(b.car, -1)
})

test('the solo defender and returns move upstairs with D, preserving the active kit and supplies', () => {
  const g = new Campaign(1)
  const p = g.lead
  for (const floor of [1, 2, 3]) {
    if (floor > 1) {
      g.wave = (floor - 1) * 5
      p.reserve[0] = 7
      p.supply = 14
      p.cool[0] = 9
      g.rest()
      assert.equal(p.reserve[0], 7)
      assert.equal(p.supply, 14)
      assert.equal(p.cool[0], 9)
      assert.deepEqual(g.orders[1], [])
    }
    const { x, y, z } = g.relay
    assert.equal(g.relay.floor, floor)
    assert.equal(storeyAt(g.relay), floor)
    assert.equal(groundAt(g.relay), y)
    assert(free(x, z, REACH, y))
    assert.equal(p.dead, 0)
    assert.equal(storeyAt(p), floor)
    assert.equal(groundAt(p), y)
    assert.equal(g.terminal(p), g.relay)
    p.supply = 0
    p.reserve[0] = 0
    p.y = y > 0 ? 0 : 3.65
    assert.equal(g.terminal(p), undefined)
    assert.equal(g.supply(p), false)
    p.y = y
    assert(g.supply(p))
    assert.equal(p.reserve[0], starterAmmo[0])
    tag(g, p)
    g.command(1, { type: 'deploy', death: p.deaths, zone: 'D' })
    run(g, REDEPLOY * 30 + 2)
    assert.equal(p.dead, 0)
    assert.equal(storeyAt(p), floor)
    assert.equal(g.terminal(p), g.relay)
  }
})

test('projections on another floor cannot damage the archive', () => {
  const g = new Campaign()
  g.wave = 10
  g.rest()
  start(g)
  const p = g.pool[0]
  const { x, y, z } = g.relay
  Object.assign(p, { x, z, y: 3.65 })
  g.capture()
  assert.equal(g.health, 100)
  assert(!g.relay.contested)
  p.y = y
  g.capture()
  assert(g.health < 100)
  assert(g.relay.contested)
})

test('each indoor arrival can reach its ring without walking through another floor', () => {
  for (const floor of [1, 2, 3]) {
    const g = new Campaign()
    g.moveArchive(floor - 1)
    g.wave = (floor - 1) * 5 + 1
    g.lead.shield = 100
    for (const spot of g.site.arrivals) {
      const p = g.pool[0]
      g.remaining = 1
      g.spawn(p, 'R', { ...spot, yaw: 0 })
      assert.equal(storeyAt(p), floor)
      assert(free(p.x, p.z, 0.65, p.y))
      assert.equal(groundAt(p), p.y)
      for (let i = 0; i < 300 && !g.terminal(p); i++) {
        g.robot(p)
        assert.equal(p.y, g.relay.y)
      }
      assert.equal(g.terminal(p), g.relay)
    }
  }
})

test('a Joyride stays outside while its crew reaches D on each floor', () => {
  for (const wave of [4, 8, 12]) {
    const g = new Campaign()
    g.moveArchive(Math.floor((wave - 1) / 5))
    g.wave = wave - 1
    g.lead.shield = 60
    start(g)
    const riders = g.pool.slice(0, 2)
    const cart = g.cars[riders[0].car]
    // Isolate the two dismounts from the other projections.
    for (const p of g.pool.slice(2)) p.dead = 1
    g.remaining = 0
    g.health = 1000
    const reached = new Set()
    for (let i = 0; i < 1200 && reached.size < 2; i++) {
      g.tick()
      for (const p of riders) if (g.terminal(p) === g.relay) reached.add(p.id)
    }
    assert.equal(storeyAt(cart), -1)
    assert.equal(reached.size, 2)
  }
})

test('the relay drains under pressure even while defended and a breach ends the mission', () => {
  const g = new Campaign(1, {})
  start(g)
  const [p] = g.pool
  Object.assign(p, { x: g.relay.x + 2, z: g.relay.z })
  Object.assign(g.lead, { x: g.relay.x - 2, z: g.relay.z })
  g.health = 1
  g.capture()
  assert(g.relay.contested)
  assert(g.health < 1)
  for (let i = 0; i < 6; i++) g.capture()
  assert.equal(g.winner, 0)
  assert.equal(g.radio.key, 'breach')
})

test('a lead can queue only D, uses one return per respawn and loses after the final life', () => {
  const g = new Campaign(0, {})
  for (let death = 1; death <= 2; death++) {
    tag(g, g.lead)
    g.command(0, { type: 'deploy', death, zone: 'A' })
    run(g, REDEPLOY * 30)
    assert(g.lead.dead)
    g.command(0, { type: 'deploy', death: death - 1, zone: 'D' })
    g.tick()
    assert(g.lead.dead)
    g.command(0, { type: 'deploy', death, zone: 'D' })
    g.tick()
    assert.equal(g.lead.dead, 0)
    assert.equal(g.returns, 2 - death)
    assert.equal(g.lead.reserve[0], starterAmmo[0] + kits[0].mag * death)
  }
  tag(g, g.lead)
  g.tick()
  assert.equal(g.winner, 1)
  assert.equal(g.radio.key, 'out')
})

test('campaign commands do not change a normal territory match', () => {
  const g = new Game()
  const before = g.state(0)
  g.command(0, { type: 'switch' })
  g.command(0, { type: 'next' })
  assert.deepEqual(g.state(0), before)
  assert.equal(g.zones.length, 5)
  assert.equal(storeyAt(g.zones.find((z) => z.id === 'D')), -1)
  assert.equal(g.state(0).mission, undefined)
  for (const side of [0, 1]) {
    assert.equal(g.units.filter((u) => u.team === side && u.bot).length, 4)
    g.command(side, { type: 'order', group: 4, mode: 'follow' })
    assert.equal(g.orders[side].length, 4)
    assert(g.orders[side].every((o) => o.mode === 'follow'))
  }
})
