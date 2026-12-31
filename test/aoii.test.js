import test from 'node:test'
import assert from 'node:assert/strict'
import { storeyAt } from '../navigation.js'
import * as plan from '../public/aoii.js'
import { local } from '../public/district.js'
import props from '../public/props.json' with { type: 'json' }
import { distance, fragile, free, hallOf, halls, move, rayWall, stepFoot } from '../public/world.js'
import { corners, errands, intact, match, overlap, straight, visit } from './halls.js'

const {
  climbs,
  doors,
  finishes,
  footprints,
  gallery,
  lamps,
  levels,
  oval,
  panes,
  parts,
  round,
  wells,
  winding,
} = plan
const house = hallOf(plan.id),
  { body, face, place, settle, spot, uv, walk } = visit(house)
const up = levels[2].y

test('every door can be walked through in both directions without breaking anything', () => {
  for (const [i, door] of doors.entries())
    for (const way of [door, door.toReversed()])
      for (const run of [false, true]) {
        const [first, ...rest] = way,
          p = body(first.u, first.v, first.y),
          broken = intact()
        assert.ok(
          walk(
            p,
            broken,
            rest.map((q) => [q.u, q.v]),
            { run },
          ),
          `door ${i} at ${uv(p)}`,
        )
        assert.ok(Math.abs(p.y) < 0.02 && !broken.some(Boolean), `door ${i}`)
      }
})

test('the stairs at both ends run from the basement to the bedrooms', () => {
  assert.equal(wells.length, 2)
  for (const w of wells)
    for (const run of [false, true]) {
      const lanes = w.path.map((q) => [q.u, q.v]),
        outside = [w.e - w.dir, w.door],
        p = body(...outside, levels[0].y),
        broken = intact()
      assert.ok(walk(p, broken, [...lanes, outside], { run }), `up ${w.id} at ${uv(p)} ${p.y}`)
      assert.ok(Math.abs(p.y - up) < 0.01)
      assert.ok(walk(p, broken, [...lanes.toReversed(), outside], { run }), `down ${w.id} at ${uv(p)} ${p.y}`)
      assert.ok(Math.abs(p.y - levels[0].y) < 0.01)
    }
})

test('the curved stair leads from the hall to the gallery, along either edge of it', () => {
  // Along the middle, the railing and the wall
  for (const off of [0.725, 0.86, 0.5])
    for (const run of [false, true]) {
      const track = winding.map(({ t0, t1 }) => round((t0 + t1) / 2, off)),
        foot = round(winding[0].t0 + 0.35, 0.8),
        head = round(gallery.to - 0.3, 0.725),
        p = body(...foot, 0),
        broken = intact()
      assert.ok(walk(p, broken, [...track, head], { run }), `up ${off} at ${uv(p)} ${p.y}`)
      assert.ok(Math.abs(p.y - up) < 0.01, `arrived at ${p.y}`)
      assert.ok(walk(p, broken, [...track.toReversed(), foot], { run }), `down ${off} at ${uv(p)} ${p.y}`)
      assert.ok(p.y < 0.01, `came down to ${p.y}`)
    }
  // Under the landing it is high enough to walk through to the dining hall.
  const p = body(0, 9, 0)
  assert.ok(
    walk(
      p,
      intact(),
      [
        [0, 4],
        [-0.1, -4],
        [0, -6.2],
      ],
      { run: true },
    ),
    `stuck at ${uv(p)}`,
  )
})

test('nobody gets caught on the curved stair, however they lean into the wall or the railing', () => {
  const a = oval.a - 0.725,
    b = oval.b - 0.725
  for (const run of [false, true])
    for (const lean of [-0.6, -0.35, 0.35, 0.6])
      for (const way of [1, -1]) {
        const start = way > 0 ? round(winding[0].t0 + 0.2, 0.7) : round(gallery.to - 0.2, 0.7),
          p = body(...start, way > 0 ? 0 : up),
          turn = way > 0 ? lean : lean + Math.PI
        let left = 30 * 7
        for (; left && (way > 0 ? p.y < up - 0.01 : p.y > 0.01); left--) {
          // Straight on along the curve, but for the lean
          const [u, v] = uv(p),
            t = Math.atan2((v - oval.v) / b, u / a),
            to = Math.atan2(-b * Math.cos(t), a * Math.sin(t)) + turn,
            goal = spot(u + Math.cos(to), v + Math.sin(to))
          stepFoot(p, { f: 1, s: 0, yaw: Math.atan2(goal.x - p.x, p.z - goal.z), run }, 1 / 30)
        }
        assert.ok(left, `caught at ${uv(p)} ${p.y}, leaning ${lean}, going ${way > 0 ? 'up' : 'down'}`)
      }
})

test('nobody at a full run gets caught on the corner of a column', () => {
  const { u0, u1, v0, v1 } = parts.find((p) => p.look === 'mass' && p.u1 < -26 && p.v0 > -9 && p.v0 < -7),
    step = 5.6 / 30
  for (const lean of [-1, -0.5, -0.2, 0.1, 0.18, 0.3, 0.7])
    for (let u = u0 - 0.45; u < u1 + 0.45; u += 0.05) {
      const p = body(u, v0 - 0.47),
        [ahead, here] = [spot(u + Math.sin(lean), v0 - 0.47 + Math.cos(lean)), { ...p }]
      for (let t = 0; t < 90 && uv(p)[1] < v1; t++)
        move(p, (ahead.x - here.x) * step, (ahead.z - here.z) * step)
      assert.ok(uv(p)[1] >= v1, `caught at ${uv(p)}, leaning ${lean}`)
    }
  // Off the last step and around the end of the railing
  const p = body(2.724, 2.807),
    goal = spot(0.73, 2.71),
    way = distance(p, goal) / step,
    [dx, dz] = [(goal.x - p.x) / way, (goal.z - p.z) / way]
  for (let t = 0; t < way + 3; t++) move(p, dx, dz)
  assert.ok(uv(p)[0] < 0.8, `caught at the railing at ${uv(p)}`)
})

test('people stop at a railing, and what they fire goes between the balusters', () => {
  const [u, v] = round(Math.PI, 0.7),
    p = body(u, v, up)
  assert.ok(!walk(p, intact(), [[0, v]], { limit: 90 }))
  assert.ok(Math.abs(p.y - up) < 0.01)
  // One leap over it lands in the hall.
  assert.ok(walk(p, intact(), [[-0.6, v]], { jump: true, limit: 90 }))
  settle(p, intact())
  assert.ok(p.y < 0.01, `landed at ${p.y}`)
  const a = spot(u, v, up + 0.5),
    b = spot(0.4, v, up + 0.5)
  assert.equal(rayWall(a.x, a.y, a.z, b.x - a.x, 0, b.z - a.z, 1), 1)
  assert.ok(rayWall(a.x, a.y, a.z, b.x - a.x, 0, b.z - a.z, 1, 0.1) < 1)
})

test('glass stops someone walking and gives way to a running jump at every window', () => {
  for (const o of panes) {
    if (o.kind !== 'sash' || o.style === 'transom') continue
    const { y } = levels[o.level],
      off = (d) => (o.along === 'u' ? [o.at, o.n - o.out * d] : [o.n - o.out * d, o.at]),
      from = [2.4, 2.1, 1.8, 1.5, 1.2, 1].map(off).find((q) => {
        const { x, z } = spot(...q)
        return free(x, z, 0.46, y)
      })
    assert.ok(from, `no room at pane ${o.id}`)
    const p = body(...from, y),
      broken = intact()
    assert.ok(!walk(p, broken, [off(-2)], { limit: 60 }), `walked through pane ${o.id}`)
    assert.ok(!broken.some(Boolean))
    const q = body(...from, y)
    assert.ok(
      walk(q, broken, [off(-1.6)], { run: true, jump: true, limit: 60, near: 0.6 }),
      `stuck at ${o.id}`,
    )
    assert.ok(broken[house.plan.first + o.id], `pane ${o.id} did not break`)
    settle(q, broken)
    assert.ok(
      q.ground && Math.abs(q.y - plan.landing(...uv(q), q.y + 1)) < 0.06,
      `pane ${o.id} landed at ${q.y}`,
    )
  }
})

test('a round takes out a quarter of the great chandelier and dims both floors of the hall', async () => {
  const { lighting } = await import('../public/interior-light.js')
  const g = match(),
    rings = lamps.filter((l) => l.kind === 'ring'),
    light = lighting(plan)
  assert.equal(rings.length, 4)
  const sum = ([r, g, b]) => r + g + b,
    glow = () => [sum(light.sample(1, 0, 2, 2.2)), sum(light.sample(2, 0, up + 1.2, 2.2))]
  const before = glow()
  const broken = new Uint8Array(plan.breakables)
  for (const [i, l] of rings.entries()) {
    const p = place(g.units[0], l.u * 0.4, 6.3, 0, { cd: 0 })
    face(p, l.u, l.v, (l.box[4] + l.box[5]) / 2)
    straight(() => g.shoot(p))
    const hit = rings.filter((r) => g.broken[house.plan.first + r.id]).length
    assert.ok(hit >= 1, `shot ${i}`)
  }
  for (const l of rings) broken[l.id] = 1
  light.relight(broken)
  const after = glow()
  for (const k of [0, 1]) assert.ok(after[k] < before[k] * 0.7, `floor ${k + 1}: ${before[k]} to ${after[k]}`)
})

test('teammates reach every floor and the balcony on orders, and find their way back', () => {
  const places = [
    [0, 9.3, 1],
    [-6.6, 3.4, 1],
    [19, -4, 1],
    [-5, -9.2, 1],
    [2, -8, 2],
    [-15.1, 6.2, 2],
    [18, -3.6, 2],
    [4.6, 13.8, 2],
    [2, 0.8, 0],
    [-9.4, -8.2, 0],
  ]
  for (const [i, [u, v, k]] of places.entries()) {
    const g = match(),
      p = g.units[2],
      [a, b, j] = i % 2 ? places[(i + 3) % places.length] : [i * 6 - 20, i < 5 ? 26 : -24, -1]
    place(p, a, b, j < 0 ? 0 : levels[j].y, { nav: 0, mark: null, mod: 0 })
    const goal = spot(u, v, levels[k].y)
    g.orders[0][0] = { mode: 'move', points: [goal] }
    let left = 30 * 60
    for (; left > 0; left--) {
      g.tick([true, true])
      if (Math.abs(p.y - goal.y) < 0.3 && distance(p, goal) < 1) break
    }
    assert.ok(left, `to ${u},${v} floor ${k}: at ${uv(p).map((n) => n.toFixed(1))} ${p.y.toFixed(2)}`)
  }
})

test('teammates find their way between any two spots in the house', () => {
  assert.deepEqual(errands(house, 120, 11), [])
})

test('teammates right beside a corner walk on, and with their feet on the floor', () => {
  assert.deepEqual(corners(house, 150, 5), [])
})

test('the hall is open from floor to dome, and the balcony belongs to the second floor', () => {
  assert.equal(plan.storey(0, 2.2, up + 0.5), 1)
  assert.equal(plan.storey(...round(Math.PI, 0.7), up), 2)
  assert.equal(plan.storey(...round(0, 0.7), 2), 1)
  assert.equal(plan.storey(0, 13, up), -1)
  assert.equal(plan.footing(0, 13, up), 2)
  assert.equal(storeyAt(spot(0, 13, up)), 2)
  assert.ok(climbs[0].length > winding.length)
})

// props.json lists what stands around campus. It has to be made again whenever the planting changes.
test('no trunk is in the way where the planting leaves the trees out', () => {
  for (const hall of halls)
    for (const [x, z, r] of props) {
      const [u, v] = local(hall, x, z)
      const cleared = hall.plan.grounds.open.some(([u0, u1, v0, v1]) => u > u0 && u < u1 && v > v0 && v < v1)
      assert.ok(r !== 0.42 || !cleared, `an unseen tree at ${u.toFixed(1)}, ${v.toFixed(1)}`)
    }
})

test('the plan leaves no floor missing, no lamp buried and no furniture inside a wall', async () => {
  const { covers } = await import('../public/blueprint.js')
  const holds = ([a, b, c, d], u, v) => u > a && u < b && v > c && v < d
  // Turned solids have generous outlines, so look for a spot that really is inside both.
  const clash = (a, b, gap) => {
    if (!overlap(a, b, gap)) return false
    if (!b.turn) return true
    for (let i = 0; i <= 16; i++)
      if (
        covers(b, a.u0 + ((a.u1 - a.u0) * (i % 4)) / 4, a.v0 + ((a.v1 - a.v0) * Math.floor(i / 4)) / 4, -gap)
      )
        return true
    return false
  }
  for (const [k, areas] of footprints.entries())
    for (let u = -22.03; u < 22; u += 0.5)
      for (let v = -16.93; v < 12; v += 0.5) {
        const count = finishes.filter((f) => f.level === k && holds(f.rect, u, v)).length
        assert.equal(count, Number(areas.some((r) => holds(r, u, v))), `floor ${k} at ${u}, ${v}`)
      }
  for (const { box, id, kind } of lamps) {
    const [u0, u1, v0, v1, y0, y1] = box
    const lamp = { u0, u1, v0, v1, y0, y1: y1 - 0.03 }
    assert.ok(!parts.some((p) => clash(lamp, p, 0.01)), `${kind} ${id} at ${u0}, ${v0}`)
  }
  const loose = parts.filter((p) => p.look === 'prop'),
    fixed = parts.filter((p) => !['prop', 'seat'].includes(p.look))
  for (const [i, a] of loose.entries()) {
    assert.ok(!fixed.some((b) => clash(a, b, 0.02)), `piece at ${a.u0}, ${a.v0} on ${a.level}`)
    assert.ok(!loose.slice(i + 1).some((b) => overlap(a, b, 0.02)), `pieces at ${a.u0}, ${a.v0}`)
  }
  assert.ok(fragile.length > house.plan.first)
})
