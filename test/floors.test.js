import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import {
  buildings,
  landmarks,
  stepFoot,
  rayWall,
  free,
  quad,
  cartFits,
  carPads,
  spawns,
  zones,
  distance,
} from '../public/world.js'
import { at, local } from '../public/district.js'
import raw from '../public/quad.json' with { type: 'json' }
import { landmarkPlan } from '../public/walking-plan.js'

const rooms = buildings.filter((b) => b.plan?.stairs)
const sample = rooms.find((b) => b.name === 'Martha Parham Hall')
const { stairs } = sample.plan
const [x, z] = at(sample.entry, 0, -4)
const still = { f: 0, s: 0, yaw: 0, pitch: 0 }
test('combat and tour share every non-roof footprint, path, road and landmark in metres', () => {
  assert.deepEqual(quad.roads, raw.roads)
  assert.deepEqual(quad.paths, raw.paths)
  const outlines = (list) => list.filter((b) => b.kind !== 'roof').map((b) => [b.id, b.pts, b.holes])
  assert.deepEqual(outlines(buildings), outlines(raw.buildings))
  for (const { kind, x, z } of landmarkPlan(raw.buildings).placements) {
    assert.deepEqual(landmarks[kind], { x, z })
  }
  for (const [x, z, yaw] of carPads) assert.ok(cartFits(x, z, yaw))
  for (const [i, p] of spawns.entries()) {
    assert.ok(free(p.x, p.z))
    assert.ok(distance(p, { x: carPads[i][0], z: carPads[i][1] }) < 5)
  }
  for (const p of zones)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      assert.ok(free(p.x + 2 * Math.cos(a), p.z + 2 * Math.sin(a)), p.name)
    }
})
test('each stair can be walked and sprinted in both directions at 30 Hz', () => {
  assert.equal(rooms.length, 136)
  for (const b of rooms)
    for (const run of [false, true]) {
      const s = b.plan.stairs,
        id = b.name || String(b.id)
      const [x, z] = at(s, 0, s.d / 2 + 1)
      const p = { x, z, y: 0, vy: 0, ground: true }
      for (const dir of [1, -1]) {
        for (let i = 0; i < 110; i++) {
          const y = p.y
          stepFoot(p, { ...still, f: 1, run, yaw: -s.yaw + (dir < 0 ? Math.PI : 0) }, 1 / 30)
          assert(p.ground && Math.abs(y - p.y) < 0.25, id)
          assert((p.y - y) * dir >= -0.0001, id)
          if (-dir * local(s, p.x, p.z)[1] > s.d / 2 + 0.63) break
        }
        for (let i = 0; i < 12; i++) stepFoot(p, still, 1 / 30)
        assert.equal(p.y, dir === 1 ? s.top : 0, id)
      }
    }
})
test('the upper slab blocks shots, stops high jumps and supports both floors', () => {
  const p = { x, z, y: 0, vy: 100, ground: false }
  stepFoot(p, still, 1 / 30)
  assert.equal(p.y, sample.plan.ceiling - 1.98)
  assert.equal(rayWall(x, 1, z, 0, 1, 0, 10), sample.plan.ceiling - 1)
  assert.equal(rayWall(x, stairs.top + 1, z, 0, -1, 0, 10), 1)
  Object.assign(p, { y: stairs.top, vy: 0, ground: true })
  for (let i = 0; i < 32; i++) {
    stepFoot(p, { ...still, jump: i === 0 }, 1 / 30)
    assert(p.y >= stairs.top && p.y + 1.98 <= stairs.roof + 1e-6)
  }
  assert.equal(p.y, stairs.top)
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
    Object.assign(p, { x, z, y: stairs.top, yaw: -sample.entry.yaw, pitch: -1.45, shield: 0 })
    const [qx, qz] = at(sample.entry, 0, -6.2)
    Object.assign(q, { x: qx, z: qz, y: 0, shield: 0 })
    g.command(0, { type: 'item', id })
    for (let i = 0; i < 12; i++) g.tick()
    const [item] = g.items
    assert(item && item.y >= stairs.top, String(id))
    if (id === 12) {
      assert(free(item.x, item.z, 0.46, 0, g.walls))
      assert(!free(item.x, item.z, 0.46, stairs.top, g.walls))
      assert.equal(g.trace(x, 1, p.z, -Math.sin(sample.entry.yaw), 0, -Math.cos(sample.entry.yaw), 3), 3)
      assert(
        g.trace(x, stairs.top + 1, p.z, -Math.sin(sample.entry.yaw), 0, -Math.cos(sample.entry.yaw), 3) < 3,
      )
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
