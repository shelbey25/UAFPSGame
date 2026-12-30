import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { buildings, landmarks, stepFoot, rayWall, free, X, Z } from '../public/world.js'

const library = buildings.find((b) => b.name === 'Gorgas Library')
const {
  x,
  z,
  plan: { stairs },
} = library
const still = { f: 0, s: 0, yaw: 0, pitch: 0 }

test('the six tour sites preserve the layout offsets from Chimes at one horizontal scale', () => {
  for (const [name, east, north] of [
    ['Denny Chimes', 0, 0],
    ['Gorgas Library', 25.2, 206.3],
    ['Gorgas House Museum', -126.8, 300.6],
    ['Smith Hall', 225.6, 219.6],
    ['Coleman Coliseum', 617.2, -791.9],
    ['Bryant-Denny Stadium', -369.2, -174.1],
  ]) {
    const sites = buildings.filter((b) => b.name === name)
    assert.equal(sites.length, 1, name)
    const [site] = sites
    assert(Math.abs((site.x - landmarks.chimes.x) * 5 - east) < 0.1, name)
    assert(Math.abs((landmarks.chimes.z - site.z) * 5 - north) < 0.1, name)
    assert(Math.abs(site.x) + site.w / 2 < X && Math.abs(site.z) + site.d / 2 < Z)
  }
  for (const a of buildings)
    for (const b of buildings)
      if (a !== b) assert(a.l >= b.r || b.l >= a.r || a.t >= b.b || b.t >= a.b, a.name + ' / ' + b.name)
})

test('every stair is accessible from the lobby on foot and works in both directions', () => {
  const rooms = buildings.filter((o) => o.plan.stairs)
  assert(rooms.length >= 35)
  for (const room of rooms)
    for (const run of [false, true]) {
      const flight = room.plan.stairs
      const p = { x: room.x, z: room.z + 4.35, y: 0, vy: 0, ground: true }
      for (let i = 0; i < 23; i++) stepFoot(p, { ...still, s: 1 }, 1 / 30)
      for (let rest = 0; rest < 12; rest++) stepFoot(p, still, 1 / 30)
      assert(Math.abs(p.x - flight.x) < 0.2, room.name)
      for (const up of [true, false]) {
        for (let i = 0; i < (run ? 34 : 57); i++) {
          const y = p.y
          stepFoot(p, { ...still, f: 1, yaw: up ? 0 : Math.PI, run }, 1 / 30)
          assert(p.ground && Math.abs(p.y - y) < 0.25, room.name)
          assert(up ? p.y >= y : p.y <= y)
        }
        for (let rest = 0; rest < 12; rest++) stepFoot(p, still, 1 / 30)
        assert.equal(p.y, up ? flight.top : 0, room.name)
        if (up) {
          // Walk away from the landing onto the slab, jump, and return to the stairs.
          for (let i = 0; i < 23; i++) stepFoot(p, { ...still, s: -1 }, 1 / 30)
          for (let rest = 0; rest < 12; rest++) stepFoot(p, still, 1 / 30)
          assert(Math.abs(p.x - room.x) < 0.2, room.name)
          for (let i = 0; i < 30; i++) {
            stepFoot(p, { ...still, jump: i === 0 }, 1 / 30)
            assert(p.y >= flight.top && p.y + 1.98 <= flight.roof + 1e-6)
          }
          assert.equal(p.y, flight.top)
          for (let i = 0; i < 23; i++) stepFoot(p, { ...still, s: 1 }, 1 / 30)
          for (let rest = 0; rest < 12; rest++) stepFoot(p, still, 1 / 30)
        }
      }
    }
})

test('the slab blocks bullets and high jumps while open windows allow shots', () => {
  const p = { x, z, y: 0, vy: 100, ground: false }
  stepFoot(p, still, 1 / 30)
  assert.equal(p.y, library.plan.ceiling - 1.98)
  assert.equal(rayWall(x, 1, z, 0, 1, 0, 10), library.plan.ceiling - 1)
  assert.equal(rayWall(x, stairs.top + 1, z, 0, -1, 0, 10), 1)
  const windowX = x - 1.75
  assert.equal(rayWall(windowX, stairs.top + 1.6, library.t + 2, 0, 0, -1, 4), 4)
  assert(rayWall(windowX, stairs.top + 0.6, library.t + 2, 0, 0, -1, 4) < 2)
})

test('ammo dropped upstairs cannot be collected or merged from below', () => {
  const g = new Game()
  const [p, q] = g.units
  Object.assign(p, { x, z, y: stairs.top, shield: 0 })
  Object.assign(q, { x, z, shield: 0 })
  g.damage(p, 100, q, 'Test')
  assert.equal(g.drops[0].y, stairs.top + 0.15)
  g.ticks += 10
  const initial = q.reserve[0]
  g.loot(q)
  assert.equal(q.reserve[0], initial)
  g.damage(q, 100, p, 'Test')
  assert.equal(g.drops.length, 2)
  const ally = g.units[2]
  Object.assign(ally, { x, z, y: stairs.top, weapon: 0 })
  ally.reserve.fill(0)
  g.loot(ally)
  assert(ally.reserve[0] > 0)
})

test('placed barriers, alarms and thrown pulse scans use the actual floor', () => {
  for (const id of [12, 14, 5]) {
    const g = new Game()
    g.elapsed = 1
    g.load(0, { gear: [5, 1, id === 12 ? 12 : 14] })
    g.units.length = 2
    const [p, q] = g.units
    Object.assign(p, { x, z: z - 2, y: stairs.top, yaw: 0, pitch: -1.45, shield: 0 })
    Object.assign(q, { x, z: z - 4.2, y: 0, shield: 0 })
    g.command(0, { type: 'item', id })
    for (let i = 0; i < 12; i++) g.tick()
    const [item] = g.items
    assert(item && item.y >= stairs.top, String(id))
    if (id === 12) {
      assert(free(item.x, item.z, 0.46, 0, g.walls))
      assert(!free(item.x, item.z, 0.46, stairs.top, g.walls))
      assert.equal(g.trace(x, 1, p.z, 0, 0, -1, 3), 3)
      assert(g.trace(x, stairs.top + 1, p.z, 0, 0, -1, 3) < 3)
    } else {
      if (id === 14) {
        assert.equal(item.active, false)
        q.y = stairs.top
        g.tick()
      }
      assert(item.active)
      assert.equal(q.reveal, 3)
    }
  }
})
