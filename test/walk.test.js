import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { at, local, district } from '../public/district.js'
import { landmarkPlan, landmarkObstacles, stopsFor } from '../public/walking-plan.js'
import { floorOf, stroll } from '../public/stroll.js'
import * as house from '../public/aoii.js'
import * as library from '../public/gorgas.js'

// Run against the same footprints, doors and stairs as the browser, without
// loading a WebGL scene or downloading map data during the test.
const data = JSON.parse(readFileSync(new URL('../public/quad.json', import.meta.url), 'utf8'))
const marks = landmarkPlan(data.buildings)
const plan = district(data, marks.ids, marks.entries)
plan.block(landmarkObstacles(plan))
const stops = stopsFor({ plan })

function visit(p, x, z, label) {
  plan.move(p, x - p.x, z - p.z)
  assert.ok(Math.hypot(p.x - x, p.z - z) < 0.01, label + ' is obstructed')
  assert.equal(p.y, plan.floor(p.x, p.z), label + ' lost ground contact')
}

test('each map stop is on open ground and the building views face their entrances', () => {
  assert.equal(stops.length, 9)
  assert.equal(new Set(stops.map((s) => s[0])).size, stops.length)
  assert.equal(marks.placements.length, 7)
  for (const [name, x, z, yaw, pitch] of stops) {
    assert.ok([x, z, yaw, pitch].every(Number.isFinite), name)
    assert.equal(plan.floor(x, z), 0, name)
    const e = plan.entries.find((e) => e.name === name)
    if (!e) continue
    const [side, distance] = local(e, x, z)
    assert.ok(Math.abs(side) < 0.01 && distance > e.stairs, name)
    assert.ok(Math.cos(yaw + e.yaw) > 0.999, name)
    const p = { x, y: 0, z }
    const approach = e.twin ? e.twin.start : [0, e.stairs + 1.2]
    visit(p, ...at(e, ...approach), name + ' approach')
  }
})

test('every mapped lobby can be entered and exited, including both Mansion stairways', () => {
  const tower = data.buildings.find((b) => b.id === 440069743)
  assert.ok(tower && !tower.entry)
  assert.equal(plan.floor(0, 0), null)
  assert.equal(plan.entries.length, data.buildings.length - 1)
  for (const building of data.buildings) {
    if (building === tower) continue
    const e = building.entry,
      label = building.name || String(building.id)
    assert.equal(e?.id, building.id, label)
    // Ascend one side of the paired stair and descend its mirror.
    const approach = e.twin ? [e.twin.start, e.twin.end, [0, e.twin.end[1]]] : [[0, e.stairs + 1.2]]
    const [x, z] = at(e, ...approach[0])
    assert.equal(plan.floor(x, z), 0, label)
    const p = { x, y: 0, z }
    for (const [u, v] of [...approach, [0, 0], [0, -e.depth + 0.55]]) {
      visit(p, ...at(e, u, v), label + ' inbound')
    }
    assert.equal(p.y, e.rise || 0, label)
    assert.equal(plan.entrance(p.x, p.z)?.id, e.id, label)
    for (const [u, v] of [[0, 0], ...approach.reverse()]) {
      visit(p, ...at(e, -u, v), label + ' outbound')
    }
    assert.ok(p.y < 0.001, label)
  }
})

test('landing obstacles stop the walker without blocking the central library aisle', () => {
  const library = plan.entries.find((e) => e.id === 130596789)
  const mansion = plan.entries.find((e) => e.id === 260951101)
  assert.equal(plan.floor(...at(mansion, 0, 5.33)), null)
  assert.equal(plan.floor(...at(library, 0, 4.17)), library.rise)
  for (let i = -3.5; i <= 3.5; i++) {
    assert.equal(plan.floor(...at(library, i * 3.13, 4.17)), null)
  }
  // A long step must be subdivided so a hitch cannot tunnel through a column.
  const [x, z] = at(library, 0, 4.17)
  const [tx, tz] = at(library, 3.13, 4.17)
  const p = { x, y: library.rise, z }
  plan.move(p, tx - x, tz - z)
  assert.ok(local(library, p.x, p.z)[0] < 1.565)
})

test('the central Quad stays walkable from the tower to the library steps', () => {
  const library = plan.entries.find((e) => e.id === 130596789)
  const p = { x: 0, y: 0, z: -8 }
  assert.equal(plan.floor(p.x, p.z), 0)
  visit(p, ...at(library, 0, library.stairs + 1.2), 'central Quad')
  visit(p, ...at(library, 0, 0), 'front steps')
  assert.equal(p.y, library.rise)
})

// Someone on the tour, starting at one of its stops
function visitor(kind) {
  const site = marks.placements.find((m) => m.kind === kind),
    stop = stops.find((s) => s[0] === site.name),
    p = { x: stop[1], z: stop[2], y: 0, vx: 0, vz: 0 },
    seen = new Set()
  function go(points, label) {
    for (const { u, v } of points) {
      const [x, z] = at(site, u, v)
      for (let left = 700; Math.hypot(p.x - x, p.z - z) > 0.3; left--) {
        assert.ok(left, label + ' is obstructed at ' + local(site, p.x, p.z) + ' height ' + p.y)
        const pace = 1.68 / Math.hypot(p.x - x, p.z - z)
        p.vx = (x - p.x) * pace
        p.vz = (z - p.z) * pace
        stroll(plan, p, 1 / 20)
        seen.add(floorOf(p))
      }
    }
  }
  return { p, seen, go }
}
// The way up or down a stairwell from one floor to another, and out of its door
function flight({ e, dir, door, path }, from, to) {
  const [a, b] = [from, to].map((k) => path.findIndex((q) => q.level === k)),
    landing = { u: e - dir, v: door }
  return [landing, ...(a < b ? path.slice(a, b + 1) : path.slice(b, a + 1).toReversed()), landing]
}

test('the tour can wander through every floor of the library and out the other side', () => {
  const { p, seen, go } = visitor('library'),
    { doors, levels, wells } = library,
    [front, street] = doors
  go(front, 'front door')
  assert.equal(floorOf(p), 'Gorgas Library · Floor 2')
  go(flight(wells[0], 2, 3), 'stairs up')
  assert.equal(floorOf(p), 'Gorgas Library · Floor 3')
  go(flight(wells[0], 3, 0), 'stairs down')
  assert.equal(floorOf(p), 'Gorgas Library · Basement')
  go(flight(wells[0], 0, 1), 'stairs to floor 1')
  assert.equal(floorOf(p), 'Gorgas Library · Floor 1')
  go(street.toReversed(), 'street door')
  go([{ u: 0, v: -34 }], 'street')
  assert.equal(p.visiting, false)
  assert.equal(p.y, 0)
  assert.equal([...seen].filter(Boolean).length, levels.length)
})

test('the tour can climb the curved stair of the AOII house, see the basement and leave by the dining hall', () => {
  const { p, seen, go } = visitor('aoii'),
    { climbs, doors, levels, wells } = house,
    [front, garden] = doors,
    [stair, left] = climbs
  go(front, 'front door')
  assert.equal(floorOf(p), 'Alpha Omicron Pi · Main floor')
  go([...stair, ...left], 'curved stair')
  assert.equal(floorOf(p), 'Alpha Omicron Pi · Second floor')
  const well = wells.find((w) => w.e < 0)
  go([{ u: -5.05, v: 3.55 }, { u: -14, v: 3.55 }, ...flight(well, 2, 0)], 'stairs down')
  assert.equal(floorOf(p), 'Alpha Omicron Pi · Basement')
  go(
    [...flight(well, 0, 1), { u: -14, v: -3.95 }, { u: -5.2, v: -3.95 }, { u: -5.2, v: -14.8 }],
    'dining hall',
  )
  assert.equal(floorOf(p), 'Alpha Omicron Pi · Main floor')
  go(garden.toReversed(), 'garden door')
  go([{ u: garden[0].u, v: -25 }], 'garden')
  assert.equal(p.visiting, false)
  assert.equal(p.y, 0)
  assert.equal([...seen].filter(Boolean).length, levels.length)
})
