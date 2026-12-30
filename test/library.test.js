import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { deploy, updateItems } from '../equipment.js'
import { storeyAt } from '../navigation.js'
import { at, local } from '../public/district.js'
import { launch, flight, atHand, sag, rise } from '../public/ballistics.js'
import * as plan from '../public/gorgas.js'
import {
  library,
  fragile,
  pack,
  unpack,
  glazing,
  ground,
  rayWall,
  free,
  stepFoot,
  distance,
  kits,
} from '../public/world.js'

const { levels, wells, doors, panes, lamps, parts, footprints, finishes } = plan
const dt = 1 / 30
const spot = (u, v, y = 0) => {
  const [x, z] = at(library, u, v)
  return { x, y, z }
}
const body = (u, v, y) => ({ ...spot(u, v, y), vx: 0, vy: 0, vz: 0, ground: true })
const uv = (p) => local(library, p.x, p.z)
const intact = () => new Uint8Array(fragile.length)

// Drives the real 30 Hz movement code through a list of points, breaking whatever glass it dashes through.
function walk(p, broken, points, { run = false, jump = false, near = 0.3, limit = 400 } = {}) {
  for (const [u, v] of points)
    for (let left = limit; ; left--) {
      const [a, b] = uv(p)
      if (Math.hypot(a - u, b - v) < near) break
      if (!left) return false
      const goal = spot(u, v)
      const input = {
        f: 1,
        s: 0,
        yaw: Math.atan2(goal.x - p.x, p.z - goal.z),
        run,
        jump: jump && left < limit - 3,
      }
      stepFoot(p, input, dt, glazing(p.x, p.z, broken))
      for (const id of p.crash || []) broken[id] = 1
      p.crash = null
    }
  return true
}
const settle = (p, broken) => {
  for (let i = 0; i < 90; i++) stepFoot(p, { f: 0, s: 0, yaw: 0 }, dt, glazing(p.x, p.z, broken))
}
function match() {
  const g = new Game()
  g.elapsed = 1
  for (const u of g.units) u.dead = 999
  return g
}
function place(p, u, v, y, more) {
  Object.assign(p, spot(u, v, y), {
    dead: 0,
    shield: 0,
    vy: 0,
    ground: true,
    cd: 0,
    ammo: [30, 5, 14],
    ...more,
  })
  return p
}
// Turns someone toward a point given in the building's frame. Rounds leave 1.6 m above their feet.
function face(p, u, v, y) {
  const goal = spot(u, v, y)
  p.yaw = p.input.yaw = Math.atan2(goal.x - p.x, p.z - goal.z)
  p.pitch = p.input.pitch = Math.atan2(y - p.y - 1.6, distance(p, goal))
}
function straight(run) {
  const { random } = Math
  Math.random = () => 0.5
  try {
    return run()
  } finally {
    Math.random = random
  }
}

test('every door can be walked through in both directions without breaking anything', () => {
  assert.equal(doors.length, 6)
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
        assert.ok(Math.abs(p.y - rest.at(-1).y) < 0.02, `door ${i} height ${p.y}`)
        assert.ok(!broken.some(Boolean), `door ${i}`)
      }
})

test('all four stairwells run from the basement to floor 3 and let people out on every floor', () => {
  assert.equal(wells.length, 4)
  for (const w of wells)
    for (const run of [false, true]) {
      const lanes = w.path.map((q) => [q.u, q.v]),
        outside = [w.e - w.dir, w.door]
      const p = body(...outside, levels[0].y),
        broken = intact()
      assert.ok(walk(p, broken, [...lanes, outside], { run }), `up ${w.id} at ${uv(p)} ${p.y}`)
      assert.ok(Math.abs(p.y - levels[3].y) < 0.01)
      assert.ok(walk(p, broken, [...lanes.toReversed(), outside], { run }), `down ${w.id} at ${uv(p)} ${p.y}`)
      assert.ok(Math.abs(p.y - levels[0].y) < 0.01)
      for (const [k, { y }] of levels.entries()) {
        const lip = w.path.find((q) => q.level === k),
          q = body(lip.u, lip.v, y)
        assert.ok(walk(q, broken, [outside], { run }), `off ${w.id} at ${k}`)
        assert.ok(Math.abs(q.y - y) < 0.01)
      }
    }
})

test('glass stops someone walking and gives way to a running jump at every window', () => {
  for (const o of panes) {
    if (o.level === 4) continue
    const { y } = levels[o.level],
      inward = o.kind === 'sash' ? -o.out : 1
    const off = (d) => (o.along === 'u' ? [o.at, o.n + inward * d] : [o.n + inward * d, o.at])
    const from = [2.4, 2.1, 1.8, 1.5, 1.2, 1].map(off).find((q) => {
      const { x, z } = spot(...q)
      return free(x, z, 0.46, y)
    })
    assert.ok(from, `no room at pane ${o.id}`)
    const p = body(...from, y),
      broken = intact()
    assert.ok(!walk(p, broken, [off(-2)], { limit: 60 }), `walked through pane ${o.id}`)
    assert.ok(!broken.some(Boolean))
    if (o.kind !== 'sash') continue
    const q = body(...from, y)
    assert.ok(walk(q, broken, [off(-2)], { run: true, jump: true, limit: 60, near: 0.6 }), `stuck at ${o.id}`)
    assert.ok(broken[o.id], `pane ${o.id} did not break`)
    settle(q, broken)
    assert.ok(q.ground && q.y >= 0 && q.y < 6.5, `pane ${o.id} landed at ${q.y}`)
  }
})

test('sprinting into a closed glass door shatters it', () => {
  const door = panes.find((o) => o.kind === 'door' && o.along === 'u')
  const p = body(door.at, door.n + 3, 0),
    broken = intact()
  assert.ok(walk(p, broken, [[door.at, door.n - 2]], { run: true, limit: 60 }))
  assert.ok(broken[door.id])
})

test('a round breaks the windows and lights it crosses and still hits its target', () => {
  // Out through a commons window and into someone under the arcade
  const g = match()
  const o = panes.find(
    (o) => o.kind === 'sash' && o.level === 1 && o.along === 'u' && o.n < -22 && Math.abs(o.at - 6.7) < 0.1,
  )
  const p = place(g.units[0], o.at, o.n + 4, 0),
    foe = place(g.units[1], o.at, o.n - 2.2, 0)
  face(p, o.at, o.n - 2.2, 1.3)
  straight(() => g.shoot(p))
  assert.equal(foe.hp, 72)
  assert.equal(g.broken[o.id], 1)
  assert.deepEqual(
    g.fx.filter((f) => f.type === 'shatter').map((f) => f.id),
    [o.id],
  )
  // Straight up at a lamp in the basement
  const lamp = lamps.find(
    (l) =>
      l.kind === 'tube' &&
      l.power &&
      free(...Object.values(spot(l.u, l.v)).filter((_, i) => i !== 1), 0.46, levels[0].y),
  )
  place(p, lamp.u, lamp.v, levels[0].y)
  p.pitch = p.input.pitch = 1.45
  p.yaw = p.input.yaw = -library.yaw
  g.fx = []
  straight(() => g.shoot(p))
  assert.equal(g.broken[lamp.id], 1)
  assert.equal(g.fx.filter((f) => f.type === 'shatter').length, 1)
  // A second shot has nothing left to break.
  p.cd = 0
  g.fx = []
  straight(() => g.shoot(p))
  assert.ok(!g.fx.some((f) => f.type === 'shatter'))
})

test('a round breaks the glass its falling path meets, and none behind the person who stopped it', () => {
  // From the lawn at a front window on floor 2, far enough for the round to sink below a straight line
  const g = match(),
    o = panes.find((o) => o.kind === 'sash' && o.level === 2 && o.along === 'u' && o.n > 15 && o.at > 20),
    p = place(g.units[0], o.at, o.n + 86, 0, { mod: 3 }),
    k = kits[0]
  assert.ok(o, 'a front window')
  const span = fragile[o.id],
    far = 86,
    drop = sag(k, far) - rise(k) * far
  assert.ok(drop > 0.2, `the round sinks ${drop} m below the crosshair`)
  // With the sights a little above the frame, only a round that sinks gets in.
  p.yaw = p.input.yaw = Math.atan2(spot(o.at, o.n).x - p.x, p.z - spot(o.at, o.n).z)
  p.pitch = p.input.pitch = Math.atan2(span.h + drop / 2 - 1.6, far)
  straight(() => g.shoot(p))
  assert.equal(g.broken[o.id], 1)
  const [piece] = g.fx.filter((f) => f.type === 'shatter')
  assert.ok(piece.y < span.h + 0.05 && piece.y > span.base, `hit the pane at ${piece.y}`)
  // Someone in front of the next pane along shields it.
  const next = panes.find((q) => q.level === 1 && q.kind === 'sash' && q.along === 'u' && q.n < -22)
  place(p, next.at, next.n - 9, 0, { mod: 3 })
  const foe = place(g.units[1], next.at, next.n - 1.6, 0)
  face(p, next.at, next.n, 1.2)
  g.fx = []
  straight(() => g.shoot(p))
  assert.ok(foe.hp < 100)
  assert.ok(!g.broken[next.id])
  foe.dead = 999
  p.cd = 0
  straight(() => g.shoot(p))
  assert.equal(g.broken[next.id], 1)
})

test('the throwing arc on screen is right through glass, at arm’s length from it and in the basement', () => {
  const west = panes.find((o) => o.level === 1 && o.kind === 'sash' && o.along === 'v' && o.out < 0),
    front = panes.find((o) => o.level === 2 && o.kind === 'sash' && o.along === 'u' && o.n > 15)
  const throws = [
    ['in from outside', west.n - 6, west.at, 0, [west.n, west.at, 2], west],
    ['out of floor 2', front.at, front.n - 3, levels[2].y, [front.at, front.n, levels[2].y + 1.9], front],
    [
      'right at the pane',
      front.at,
      front.n - 0.62,
      levels[2].y,
      [front.at, front.n, levels[2].y + 1.6],
      front,
    ],
    ['along a basement aisle', 0, -5.3, levels[0].y, [12, -5.3, levels[0].y + 1.4], null],
  ]
  const round = (o) =>
    JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)))
  for (const [name, u, v, y, aim, pane] of throws)
    for (const kind of [0, 9]) {
      const g = match(),
        p = place(g.units[0], u, v, y, { gear: [kind, 1, 10] })
      face(p, ...aim)
      const { yaw, pitch } = p,
        view = { ...round(p), yaw, pitch },
        held = launch(view, kind, []),
        gone = [...g.broken]
      for (const id of atHand(view, held, gone)) gone[id] = 1
      const path = flight(held, [], gone),
        end = path.at(-1)
      g.command(0, { type: 'item', id: kind, yaw, pitch })
      const [s] = g.items
      let ticks = 0
      for (; s.time > 0 && !s.active && ticks < 200; ticks++) updateItems(g)
      assert.equal(ticks, path.length - 1, name)
      assert.ok(Math.hypot(s.x - end.x, s.y - end.y, s.z - end.z) < 0.03, `${name}, ${kind}`)
      if (pane) assert.equal(g.broken[pane.id], 1, name)
      else assert.ok(s.y < 0, name)
    }
})

test('broken pieces reach the players as a short mask and a new match starts whole', () => {
  const g = match()
  assert.equal(g.state(0).broken, '')
  const ids = [0, 5, 185, 186, 400, fragile.length - 1]
  for (const id of ids) g.smash(id, { x: 0, y: 0, z: 0 }, [0, 0, 0])
  const { broken } = JSON.parse(JSON.stringify(g.state(1)))
  assert.deepEqual(
    [...unpack(broken).entries()].flatMap(([i, n]) => (n ? [i] : [])),
    ids,
  )
  assert.equal(pack(unpack(broken)), broken)
  assert.ok(broken.length <= Math.ceil(fragile.length / 4))
  assert.ok(!new Game().broken.some(Boolean))
})

test('a blast takes out glass and lights around it, but nothing behind a wall or on another floor', () => {
  const g = match()
  const center = spot(-3.9, -9.9, 1)
  g.rattle(center, 7)
  const hit = fragile.filter((o) => g.broken[o.id])
  assert.ok(hit.length > 3)
  for (const o of hit) assert.ok(o.base > 0 && o.h < levels[1].ceiling + 0.05 && distance(o, center) < 7)
  const beyond = lamps.filter((l) => l.level === 2 && distance(fragile[l.id], center) < 5)
  assert.ok(beyond.length && beyond.every((l) => !g.broken[l.id]))
})

test('a frag goes through a window and off in the room behind it', () => {
  const g = match()
  const o = panes.find((o) => o.level === 1 && o.kind === 'sash' && o.along === 'v' && o.n > 0 && o.out > 0)
  const p = place(g.units[0], o.n + 5, o.at, 0, { gear: [9, 1, 10] })
  face(p, o.n, o.at, 1.7)
  deploy(g, p, 9)
  const [frag] = g.items
  assert.ok(frag)
  let inside
  for (let i = 0; i < 90 && g.items.length; i++) {
    updateItems(g)
    if (uv(frag)[0] < o.n - 0.5) inside = true
  }
  assert.ok(inside)
  assert.equal(g.broken[o.id], 1)
  assert.ok(storeyAt(frag) === 1)
})

test('the basement is solid ground for people, rounds, thrown items, traps and dropped ammo', () => {
  const { y } = levels[0],
    g = match()
  const p = place(g.units[0], 0, -5.3, y, { gear: [9, 0, 12] })
  assert.equal(ground(p.x, p.z), y)
  assert.equal(ground(0, 0), 0)
  // A round into the floor stops there, and one along the aisle doesn't come up through the ground.
  assert.ok(Math.abs(rayWall(p.x, y + 1.6, p.z, 0, -1, 0, 10) - 1.6) < 1e-6)
  const far = spot(21, -5.3, y)
  assert.equal(rayWall(p.x, y + 1.6, p.z, far.x - p.x, 0, far.z - p.z, 1), 1)
  face(p, 10, -5.3, y + 1.2)
  deploy(g, p, 0)
  const smoke = g.items[0]
  for (let i = 0; i < 90 && !smoke.active; i++) updateItems(g)
  assert.ok(smoke.active && Math.abs(smoke.y - y - 0.12) < 0.01, `smoke at ${smoke.y}`)
  place(p, 0, 6.3, y)
  face(p, 0, 12, y + 1.6)
  deploy(g, p, 12)
  assert.equal(g.walls.length, 1)
  assert.ok(Math.abs(g.walls[0].base - y) < 0.01)
  assert.ok(Math.abs(g.walls[0].h - y - 2.5) < 0.01)
  const foe = place(g.units[1], 2.1, -10, y)
  g.damage(foe, 999, p, 'test')
  assert.ok(Math.abs(g.drops[0].y - y - 0.15) < 0.01)
})

test('teammates reach every floor on orders, follow their commander inside and hunt rivals there', () => {
  const places = [
    [12.6, -9.5, 0],
    [-30, 0.5, 1],
    [30, -5, 2],
    [-27, -9, 3],
    [35.4, -9.5, 1],
    [0, 12.6, 0],
  ]
  for (const mode of ['move', 'follow', 'hunt'])
    for (const [i, [u, v, k]] of places.entries()) {
      const g = match(),
        p = g.units[2]
      const [a, b, j] = i % 2 ? places[(i + 2) % places.length] : [i * 9 - 20, i < 3 ? 46 : -34, -1]
      place(p, a, b, j < 0 ? 0 : levels[j].y, { nav: 0, mark: null, mod: 0 })
      const goal = spot(u, v, levels[k].y)
      const lead = g.units[mode === 'hunt' ? 1 : 0]
      if (mode !== 'move') Object.assign(lead, goal, { dead: 0, shield: 9999, ground: true, ai: false })
      g.orders[0][0] = { mode, points: mode === 'move' ? [goal] : [] }
      let left = 30 * 70
      for (; left > 0; left--) {
        g.tick([true, true])
        if (Math.abs(p.y - goal.y) < 0.3 && distance(p, goal) < (mode === 'move' ? 1 : 4.5)) break
      }
      assert.ok(
        left,
        `${mode} to ${u},${v} floor ${k}: at ${uv(p).map((n) => n.toFixed(1))} ${p.y.toFixed(2)}`,
      )
    }
})

test('orders on the map land on the floor the commander is on', () => {
  const g = match(),
    p = g.units[0]
  for (const [k, { y }] of levels.entries()) {
    place(p, 0, -5.3, y)
    const { x, z } = spot(8.4, -5.6, y)
    g.command(0, { type: 'order', mode: 'move', group: 0, x, z })
    const [goal] = g.orders[0][0].points
    assert.equal(storeyAt({ ...goal, y: goal.y || 0 }), k)
    assert.ok(distance(goal, { x, z }) < 1.5, `floor ${k}`)
  }
})

test('the plan leaves no floor missing, no lamp buried and no furniture inside a wall', () => {
  const overlap = (a, b, gap) =>
    a.u0 < b.u1 - gap &&
    a.u1 > b.u0 + gap &&
    a.v0 < b.v1 - gap &&
    a.v1 > b.v0 + gap &&
    a.y0 < b.y1 - gap &&
    a.y1 > b.y0 + gap
  const holds = ([a, b, c, d], u, v) => u > a && u < b && v > c && v < d
  for (const [k, areas] of footprints.entries())
    for (let u = -39.05; u < 39.3; u += 0.5)
      for (let v = -26.65; v < 22; v += 0.5) {
        const count = finishes.filter((f) => f.level === k && holds(f.rect, u, v)).length
        assert.equal(count, Number(areas.some((r) => holds(r, u, v))), `floor ${k} at ${u}, ${v}`)
      }
  for (const { box, id } of lamps) {
    const [u0, u1, v0, v1, y0, y1] = box
    const lamp = { u0, u1, v0, v1, y0, y1: y1 - 0.03 }
    assert.ok(!parts.some((p) => overlap(lamp, p, 0.01)), `lamp ${id}`)
  }
  const loose = parts.filter((p) => p.look === 'prop' || p.look === 'shelf'),
    fixed = parts.filter((p) => !['prop', 'shelf', 'seat', 'column'].includes(p.look))
  for (const [i, a] of loose.entries()) {
    assert.ok(!fixed.some((b) => overlap(a, b, 0.02)), `${a.look} at ${a.u0}, ${a.v0} on ${a.level}`)
    assert.ok(!loose.slice(i + 1).some((b) => overlap(a, b, 0.02)), `${a.look} at ${a.u0}, ${a.v0}`)
  }
})
