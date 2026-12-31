import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { joyride, veo, barrierBox } from '../public/rules.js'
import { sag, rise, MUZZLE } from '../public/ballistics.js'
import { Chase, eyeOf, heading } from '../public/chase.js'
import {
  bikePads,
  carPads,
  cartFits,
  cartPoint,
  cartsTouch,
  carHit,
  distance,
  free,
  kits,
  maxX,
  maxZ,
  minX,
  minZ,
  onVeo,
  pads,
  plate,
  rideOf,
  spawns,
  zones,
} from '../public/world.js'

const PLAIN = 3, // An attachment that doesn't change the aim.
  EAST = Math.PI / 2
// A clear, level stretch of the map 60 m long, running east.
function lane() {
  const busy = [...zones, ...spawns, ...pads.map(([x, z]) => ({ x, z }))]
  for (let z = minZ + 60; z < maxZ - 60; z += 4)
    candidate: for (let x = minX + 60; x < maxX - 70; x += 8) {
      if (busy.some((p) => Math.abs(p.x - x - 25) < 42 && Math.abs(p.z - z) < 14)) continue
      for (let i = -8; i <= 52; i += 2)
        for (let j = -6; j <= 6; j += 2) if (!free(x + i, z + j, 1.6)) continue candidate
      return (dx = 0, dz = 0) => ({ x: x + dx, z: z + dz })
    }
  assert.fail('No clear lane')
}
const at = lane()
// Both commanders alone in the lane, with the first Veo beside the frat guys' one. Everyone else sits this out.
function meet() {
  const g = new Game()
  g.elapsed = 1
  for (const u of g.units) Object.assign(u, { shield: 0, mod: PLAIN, dead: u.bot ? 999 : 0 })
  const [p, q] = g.units,
    bike = g.cars[carPads.length]
  Object.assign(bike, at(), { yaw: EAST })
  Object.assign(p, at(0, 1))
  Object.assign(q, at(30))
  return { g, p, q, bike }
}
function ride() {
  const all = meet()
  all.g.command(0, { type: 'car' })
  assert.equal(all.p.car, all.bike.id)
  return all
}
const steer = (g, more = {}) => g.input(0, { f: 0, s: 0, yaw: EAST, pitch: 0, ...more })
function ticks(g, n, each = () => {}) {
  for (let i = 0; i < n; i++) {
    g.tick()
    each(i)
    g.fx = []
  }
}
const near = (a, b, slack, what) => assert(Math.abs(a - b) <= slack, `${what}: ${a} is not ${b}`)

test('Veos wait around the map, each with its own number, room beside it and a clear way out', () => {
  assert(bikePads.length > carPads.length)
  assert.equal(new Set(pads.map((_, id) => plate(id))).size, pads.length)
  assert.equal(plate(0), 'Joyride 35')
  assert.equal(plate(carPads.length), 'Veo 118')
  for (const s of spawns)
    assert(bikePads.filter(([x, z]) => distance(s, { x, z }) < 20).length >= 2, 'a pair at each start')
  for (const zone of zones)
    assert(
      pads.some(([x, z]) => distance(zone, { x, z }) < 75),
      'nothing to ride near ' + zone.name,
    )
  for (let id = carPads.length; id < pads.length; id++) {
    const g = new Game(),
      [x, z, yaw] = pads[id],
      bike = g.cars[id],
      [p] = g.units
    g.elapsed = 1
    for (const u of g.units) if (u.bot) u.dead = 999
    assert.equal(rideOf(id), veo)
    assert(cartFits(x, z, yaw, [], veo), plate(id) + ' is parked in something')
    assert(!g.cars.some((c) => c !== bike && cartsTouch(c, bike)))
    const beside = [-1, 1].map((k) => cartPoint(bike, k, veo.seats[0].z)).find(({ x, z }) => free(x, z))
    assert(beside, 'no room beside ' + plate(id))
    Object.assign(p, beside)
    g.board(p, bike)
    steer(g, { f: 1 })
    ticks(g, 60)
    assert(distance(bike, { x, z }) > 24, plate(id) + ' has no way out')
  }
})
test('a Veo carries one rider, and nobody can take it from under them', () => {
  const { g, p, q, bike } = ride(),
    mate = g.units[2]
  Object.assign(mate, at(1, 1), { dead: 0 })
  g.command(0, { type: 'order', group: 4, mode: 'follow' })
  Object.assign(q, at(-1, 1))
  g.command(1, { type: 'car' })
  g.command(0, { type: 'seat' })
  ticks(g, 30)
  assert.deepEqual(bike.seats, [0])
  assert.deepEqual([p.seat, mate.car, q.car], [0, -1, -1])
  g.command(0, { type: 'car' })
  assert.equal(p.car, -1)
  assert(distance(p, bike) > veo.w + 0.46 && free(p.x, p.z))
  // Once they hop off, the rival can ride away on it.
  g.command(1, { type: 'car' })
  assert.equal(q.car, bike.id)
})
test('a rider steers, shoots, reloads and swaps weapons all at once', () => {
  const { g, p, q, bike } = ride(),
    start = { ...bike }
  // Look off to the side, where nothing but the camera turns.
  steer(g, { f: 1, s: -0.3, yaw: 0, fire: true, aim: true })
  let shots = 0
  ticks(g, 30, () => {
    shots += g.fx.filter((f) => f.type === 'shot').length
    near(p.yaw, 0, 1e-9, 'the rider faces where they look')
  })
  assert(shots >= 5, shots + ' shots')
  assert(bike.speed > 14 && distance(bike, start) > 6)
  assert(bike.yaw < start.yaw - 0.1, 'the bike turns with the keys')
  assert(distance(p, cartPoint(bike, 0, veo.seats[0].z)) < 1e-9)
  assert.equal(g.state(1).units[0].raised, true, 'others see the weapon come up')
  steer(g, { f: 1 })
  g.command(0, { type: 'reload' })
  assert(p.reload > 0)
  g.command(0, { type: 'weapon', id: 2 })
  assert.equal(p.weapon, 2)
  // Both hands are taken, so gadgets stay put.
  g.command(0, { type: 'item', id: 0, yaw: 0, pitch: 0 })
  assert.equal(g.items.length, 0)
  assert.equal(q.hp, 100)
  g.command(0, { type: 'car' })
  steer(g, { fire: true })
  assert.equal(g.state(1).units[0].raised, undefined)
})
test('a rider keeps turning toward the point under their crosshair, and nonsense for a point is ignored', () => {
  const { g, p, bike } = ride(),
    spot = [bike.x + 25, 3, bike.z - 9]
  steer(g, { f: 1, at: spot })
  for (let i = 0; i < 40; i++) {
    const { x, z } = p
    g.tick()
    near(p.yaw, Math.atan2(spot[0] - x, z - spot[2]), 1e-9, 'yaw')
    near(p.pitch, Math.atan2(3 - veo.eye, Math.hypot(spot[0] - x, spot[2] - z)), 1e-9, 'pitch')
  }
  for (const bad of [null, 'x', 7, {}, [], [1, 2], [1, 2, 3, 4], [1, null, 3], [1, '2', 3], [NaN, 1, 1]]) {
    steer(g, { yaw: 1.1, pitch: 0.2, at: bad })
    g.tick()
    assert.deepEqual([p.yaw, p.pitch], [1.1, 0.2])
  }
  // On foot, and in the seat of a Joyride, the look alone decides.
  g.command(0, { type: 'car' })
  steer(g, { yaw: 1.1, at: spot })
  g.tick()
  assert.equal(p.yaw, 1.1)
  Object.assign(g.cars[0], at(8, 5))
  Object.assign(p, at(8, 3.4))
  g.board(p, g.cars[0])
  g.command(0, { type: 'seat' })
  steer(g, { yaw: 1.1, at: spot })
  g.tick()
  assert.deepEqual([onVeo(p), p.seat, p.yaw], [false, 1, 1.1])
})
test('a rider is more exposed than anyone in a Joyride, and the frame takes the rest of each hit', () => {
  const { damage } = kits[0]
  const hit = (id) => {
    const { g, p, q } = meet(),
      c = g.cars[id]
    Object.assign(c, at(), { yaw: 0 })
    g.board(p, c)
    Object.assign(q, cartPoint(c, 9, rideOf(id).seats[0].z), {
      yaw: -EAST,
      pitch: -0.05,
      input: { aim: true },
    })
    g.shoot(q)
    return [100 - p.hp, rideOf(id).hp - c.hp]
  }
  const [rider, frame] = hit(carPads.length),
    [driver] = hit(0)
  assert.equal(rider, Math.ceil(damage * veo.guard))
  near(frame, damage * (1 - veo.guard), 1e-9, 'dent')
  assert(rider > driver)
})
test('a Veo is slim: shots pass close beside it, and it fits through gaps a Joyride cannot', () => {
  const { g, p, q, bike } = ride(),
    past = (y, side) => carHit([bike], bike.x - 5, y, bike.z + side, 1, 0, 0, 10).car
  assert.equal(past(0.4, 0), bike)
  for (const [y, side] of [
    [0.4, 0.3],
    [1.3, 0],
    [2.05, 0],
  ])
    assert.equal(past(y, side), null, 'solid at ' + y)
  // Nothing covers a rider's legs, ahead of the seat. In a Joyride the same shot hits the bodywork.
  const shins = (id) => {
    const c = g.cars[id]
    Object.assign(c, at(), { yaw: 0 })
    if (p.car !== id) g.exit(p)
    if (p.car < 0) g.board(p, c)
    p.hp = 100
    Object.assign(q, cartPoint(c, 6, rideOf(id).seats[0].z + 0.35), { cd: 0, yaw: -EAST, ammo: [30, 5, 14] })
    q.pitch = Math.atan2(0.5 - 1.6, 6)
    q.input = { aim: true }
    g.shoot(q)
    return 100 - p.hp
  }
  assert(shins(bike.id) > 0)
  Object.assign(bike, at(-20))
  assert.equal(shins(0), 0)
  const posts = [-1, 1].map((k) => ({
    l: at(5).x,
    r: at(6).x,
    t: at(0, k * 1.6).z - 1,
    b: at(0, k * 1.6).z + 1,
    base: 0,
    h: 2,
  }))
  assert(cartFits(at(5.5).x, at().z, EAST, posts, veo))
  assert(!cartFits(at(5.5).x, at().z, EAST, posts, joyride))
})
test('a Veo that takes too much burns, goes off with a small blast and comes back to its pad', () => {
  const { g, p, q, bike } = ride(),
    [mate, far] = [g.units[2], g.units[3]]
  Object.assign(q, at(40))
  assert(g.dent(bike, veo.hp - veo.burn, q))
  Object.assign(mate, at(2.5), { dead: 0, hp: 85, rooted: 99 })
  Object.assign(far, at(-(veo.blast.reach + 0.5)), { dead: 0, hp: 85, rooted: 99 })
  let boom = null
  ticks(g, veo.fuse * 30 + 5, () => (boom ||= g.fx.find((f) => f.type === 'boom')))
  assert.deepEqual([boom.car, boom.by], [bike.id, 1])
  assert(p.dead > 0, 'staying aboard is fatal')
  assert(mate.hp < 85 && !mate.dead)
  assert.equal(far.hp, 85)
  assert(veo.blast.reach < joyride.blast.reach && veo.blast.harm < joyride.blast.harm)
  Object.assign(p, at(1), { dead: 0 })
  g.command(0, { type: 'car' })
  assert.equal(p.car, -1, 'nobody rides a wreck')
  ticks(g, veo.wreck * 30 + 2)
  const [x, z] = bikePads[0]
  assert.deepEqual([bike.hp, bike.wreck, bike.x, bike.z], [veo.hp, 0, x, z])
})
test('running a rival over with a Veo hurts, but takes several goes', () => {
  const { g, q, bike } = ride()
  bike.speed = 24
  steer(g, { f: 1 })
  Object.assign(q, at(3))
  for (let i = 0; i < 10 && q.hp === 100; i++) ticks(g, 1)
  assert(q.hp < 70 && q.hp > 50, q.hp + ' health left')
  assert(bike.speed < 10, 'the bump slows it down')
  assert.equal(bike.hp, veo.hp)
})
test('AI rivals miss a rider more the faster they go, and a Joyride just as often as before', () => {
  const share = (id, speed) => {
    const { g, p, q } = meet(),
      foe = g.units[6],
      c = g.cars[id]
    q.dead = 999
    Object.assign(c, at(), { yaw: 0 })
    g.board(p, c)
    Object.assign(foe, cartPoint(c, 12, rideOf(id).seats[0].z), { dead: 0, weapon: 0, target: p })
    let hits = 0
    for (let i = 0; i < 600; i++) {
      Object.assign(foe, { cd: 0, reload: 0 })
      foe.ammo[0] = 30
      Object.assign(c, { speed, hp: rideOf(id).hp })
      p.hp = 100
      g.face(foe, p)
      g.shoot(foe)
      hits += p.hp < 100
    }
    return hits / 600
  }
  const [parked, slow, fast] = [0, 13, 26].map((speed) => share(carPads.length, speed))
  assert(parked > 0.85, 'parked ' + parked)
  assert(slow < parked - 0.05 && fast < slow - 0.1, [parked, slow, fast].join())
  assert(fast > 0.2, 'fast ' + fast)
  near(share(0, 26), share(0, 0), 0.08, 'Joyride')
})
test('teammates walk around a parked Veo, even one left right where they are going', () => {
  for (const [name, spots, goal] of [
    ['across the way', [[12, 0, 0]], at(24)],
    [
      'two end to end',
      [
        [12, 0.9, 0],
        [12, -0.9, 0],
      ],
      at(24),
    ],
    ['along the way', [[12, 0.1, EAST]], at(24)],
    ['on the spot', [[24, 0, 0.6]], at(24)],
  ]) {
    const { g } = meet(),
      mate = g.units[2]
    spots.forEach(([x, z, yaw], i) => Object.assign(g.cars[carPads.length + i], at(x, z), { yaw }))
    for (const u of g.units) if (u !== mate) u.dead = 999
    Object.assign(mate, at(), { dead: 0 })
    g.orders[0][0] = { mode: 'move', points: [goal] }
    ticks(g, 210)
    assert(distance(mate, goal) < 1.8, `${name}: stopped ${distance(mate, goal).toFixed(1)} m short`)
  }
})

test('a Veo left right on a corner of a route holds nobody up', () => {
  const first = carPads.length,
    zone = zones[1]
  // One teammate walks from the frat guys' start to the next terminal. Returns how long it took, and each corner.
  const walk = (left) => {
    const g = new Game(),
      mate = g.units[2],
      corners = []
    g.elapsed = 1
    for (const c of g.cars) if (c.id >= first) Object.assign(c, { x: 1e4 + c.id * 9, z: 1e4 })
    Object.assign(g.cars[first], left)
    Object.assign(mate, { x: spawns[0].x, z: spawns[0].z, weapon: 0 })
    g.orders[0][0] = { mode: 'move', points: [{ x: zone.x, z: zone.z }] }
    let n = 0
    while (n < 2700 && distance(mate, zone) > 3) {
      for (const u of g.units) u.dead = u === mate ? 0 : 999
      g.tick()
      n++
      if (mate.mark && !corners.some((q) => distance(q, mate.mark) < 0.5)) corners.push({ ...mate.mark })
    }
    return { time: n / 30, corners }
  }
  const alone = walk({})
  assert(alone.corners.length > 4)
  for (const { x, z } of alone.corners) {
    if (!cartFits(x, z, 0.8, [], veo) || distance({ x, z }, zone) < 5) continue
    const { time } = walk({ x, z, yaw: 0.8 })
    assert(time < alone.time + 6, `held up at ${x}, ${z} for ${(time - alone.time).toFixed(0)} s`)
  }
})

// Let the camera settle for a second, then read what it sees.
function watch(g, p, bike, look, chase = new Chase()) {
  let eye, c
  for (let i = 0; i < 60; i++) {
    eye = eyeOf(bike)
    c = chase.hang(eye, look, { aim: +p.input.aim, speed: bike.speed }, g.walls, 1 / 60)
    chase.mark(
      c,
      eye,
      look,
      { walls: g.walls, items: g.items, cars: g.cars, units: g.units, team: p.team },
      1 / 60,
    )
  }
  return { chase, eye, c }
}
test('the view hangs behind the shoulder, closes in to aim and never ends up behind a wall', () => {
  const { g, p, bike } = ride(),
    look = { yaw: EAST, pitch: -0.05 }
  const from = watch(g, p, bike, look),
    back = from.eye.x - from.c.x
  assert(back > 4 && back < 4.8, back + ' m back')
  assert(from.c.z - from.eye.z > 0.4, 'over the right shoulder')
  p.input.aim = true
  assert(watch(g, p, bike, look).chase.back < 2.5)
  p.input.aim = false
  // A barrier just behind the rider pushes the camera in at once.
  const wall = barrierBox({ ...at(-2.2), y: 0, axis: true })
  g.walls = [wall]
  const tight = from.chase.hang(from.eye, look, {}, g.walls, 1 / 60)
  assert(tight.x > wall.r, 'camera at ' + tight.x + ', wall at ' + wall.r)
  // Looking up, it stays above the ground.
  g.walls = []
  assert(watch(g, p, bike, { yaw: EAST, pitch: 1.2 }).c.y > 0.2)
})
test('a shot from the saddle goes where the crosshair rests, whatever is in the way', (t) => {
  t.mock.method(Math, 'random', () => 0) // Straight down the middle of the cone.
  const { g, p, q, bike } = ride(),
    k = kits[0]
  for (const [far, yaw, pitch] of [
    [7, EAST, -0.02],
    [18, EAST + 0.3, 0],
    [35, EAST - 0.2, 0.01],
  ]) {
    Object.assign(q, { x: maxX, z: maxZ })
    const look = { yaw, pitch },
      d = heading(yaw, pitch),
      { c } = watch(g, p, bike, look)
    Object.assign(q, { x: c.x + d.x * far, z: c.z + d.z * far, y: c.y + d.y * far - 1.1, hp: 100 })
    const { chase } = watch(g, p, bike, look)
    near(Math.hypot(chase.at.x - c.x, chase.at.z - c.z), far, 0.3, 'range to the rival')
    assert.equal(chase.blocked, false)
    Object.assign(p, { cd: 0, kick: 0, veer: 0, spray: 0, ammo: [30, 5, 14] })
    steer(g, { ...look, at: Object.values(chase.at), fire: true })
    g.fx = []
    g.sight(p)
    g.shoot(p)
    const shot = g.fx.find((f) => f.type === 'shot'),
      len = (shot.x - c.x) * d.x + (shot.y - c.y) * d.y + (shot.z - c.z) * d.z,
      off = Math.hypot(shot.x - c.x - d.x * len, shot.y - c.y - d.y * len, shot.z - c.z - d.z * len)
    // The round itself still rises to its zero and falls away after it.
    const away = distance(shot, p),
      drop = Math.abs(rise(k) * away - MUZZLE - sag(k, away))
    assert(off < drop + 0.12, off.toFixed(2) + ' m off at ' + far)
    assert(q.hp < 100, 'missed at ' + far)
  }
})
test('the crosshair looks past anything behind the rider and past vehicles their team is in, as shots do', () => {
  const { g, p, q, bike } = ride(),
    look = { yaw: EAST, pitch: 0 },
    { c, eye } = watch(g, p, bike, look),
    ahead = () => watch(g, p, bike, look).chase.at.x - eye.x
  // The rival stands level with the crosshair, between the camera and the rider.
  Object.assign(q, { x: c.x + 1.6, z: c.z, y: c.y - 1.1 })
  assert(ahead() > 20, 'aiming ' + ahead().toFixed(1) + ' m ahead')
  Object.assign(g.cars[0], at(9), { yaw: EAST + 0.02 })
  look.pitch = -0.12
  near(ahead(), 7, 1, 'an empty cart')
  g.cars[0].seats[0] = 2
  assert(ahead() > 12, 'a teammate at the wheel')
})
test('the crosshair warns when something beside the rider blocks a shot the camera can see past', () => {
  const { g, p, bike } = ride(),
    look = { yaw: EAST, pitch: 0 }
  assert.equal(watch(g, p, bike, look).chase.blocked, false)
  // A post a little to the left hides the target from the rider, but not from the camera over their right shoulder.
  g.walls = [{ l: bike.x + 2, r: bike.x + 2.4, t: bike.z - 2, b: bike.z + 0.12, base: 0, h: 3 }]
  const { chase } = watch(g, p, bike, look)
  assert.equal(chase.blocked, true)
  assert(chase.at.x > bike.x + 20)
  near(chase.stop.x, bike.x + 2, 0.05, 'where the shot ends')
})
