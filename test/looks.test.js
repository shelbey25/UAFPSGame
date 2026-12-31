import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { MeshoptDecoder as codec } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { Game } from '../game.js'
import { cast, tones, look, looks, roster, defaultLooks, defaultSquad } from '../public/rules.js'
import { teams, houses } from '../public/world.js'

const worn = ({ style, tone }) => ({ style, tone })

test('two characters play for each side, and a fresh match shows all four', () => {
  assert.equal(cast.length, teams.length * 2)
  cast.forEach(({ name }, id) => assert(name.startsWith(houses[id >> 1]), name))
  const g = new Game()
  for (const { style, tone } of g.units) assert([0, 1].includes(style) && tone in tones)
  assert.equal(new Set(g.units.map((u) => u.team * 2 + u.style)).size, cast.length)
})

test('commanders and teammates wear what was picked for their side, in both snapshots', () => {
  const g = new Game(),
    squad = [
      { style: 0, tone: 7 },
      { style: 1, tone: 6 },
      { style: 0, tone: 2 },
      { style: 1, tone: 1 },
    ]
  // Each player keeps a look per side. Only the one for the side they lead counts.
  const mine = [
    { style: 1, tone: 7 },
    { style: 0, tone: 0 },
  ]
  g.load(0, { looks: mine, squad })
  g.load(1, { looks: [mine[1], { style: 1, tone: 4 }] })
  assert.deepEqual(worn(g.units[0]), mine[0])
  assert.deepEqual(worn(g.units[1]), { style: 1, tone: 4 })
  assert.deepEqual(g.units.slice(2, 6).map(worn), squad)
  assert.deepEqual(g.units.slice(6).map(worn), defaultSquad.map(worn))
  for (const t of [0, 1]) assert.deepEqual(g.state(t).units.map(worn), g.units.map(worn))
})

test('a new look can arrive mid-match without touching weapons', () => {
  const g = new Game()
  g.load(0, { weapon: 1, squad: [{ weapon: 2, mod: 1 }] })
  g.elapsed = 0 // Weapons lock when the countdown ends.
  g.tick()
  g.load(0, { weapon: 2, looks: [{ style: 1, tone: 3 }], squad: [{ weapon: 0, mod: 0, style: 0, tone: 4 }] })
  assert.deepEqual(worn(g.units[0]), { style: 1, tone: 3 })
  assert.deepEqual(worn(g.units[2]), { style: 0, tone: 4 })
  assert.equal(g.units[0].weapon, 1)
  assert.deepEqual([g.units[2].weapon, g.units[2].mod], [2, 1])
})

test('unknown characters and skin tones fall back to the defaults', () => {
  for (const k of [undefined, null, 7, 'x', {}, { style: 2, tone: tones.length }, { style: '1', tone: -1 }])
    assert.deepEqual(look(k), defaultLooks[0])
  for (const tone of [1.5, NaN, '3', 'length']) assert.equal(look({ tone }).tone, defaultLooks[0].tone)
  assert.deepEqual(look({ style: 1, tone: 9 }), { style: 1, tone: defaultLooks[0].tone })
  assert.deepEqual(looks('x'), defaultLooks)
  assert.deepEqual(roster({ 0: { style: 5 } }).map(worn), defaultSquad.map(worn))
})

test('every character ships complete for each weapon, distance, the steering wheel and a Veo', async () => {
  await codec.ready
  const holds = ['rifle', 'pistol', 'wheel', 'bars']
  for (const { file } of cast) {
    const path = new URL(`../public/assets/characters/${file}`, import.meta.url).pathname,
      data = new Uint8Array(readFileSync(path + '.bin')),
      size = new DataView(data.buffer).getUint32(0, true),
      head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size))),
      part = ([at, length]) => data.subarray(4 + size + at, 4 + size + at + length)
    assert(statSync(path + '.jpg').size > 1000)
    assert.deepEqual(Object.keys(head.guns), holds)
    assert.deepEqual(
      Object.keys(head.meshes).sort(),
      ['core', ...holds, ...holds.map((h) => h + 'Far'), 'rifleArms', 'pistolArms'].sort(),
    )
    // On a Veo the arms follow the bars, so they need their own joints, and a grip for the weapon.
    for (const side of 'LR') {
      assert.deepEqual(
        head.arms[side].map((joint) => joint.length),
        [3, 3, 3],
      )
      assert.equal(head.hands[side].length, 3)
    }
    assert.deepEqual([head.grip.at.length, head.grip.turn.length], [3, 9])
    for (const [name, { count, pos, rest, index }] of Object.entries(head.meshes)) {
      const place = new Uint8Array(count * 8),
        extra = new Uint8Array(count * 24),
        [at, length, total, wide] = index,
        order = new Uint8Array(total * wide)
      codec.decodeVertexBuffer(place, count, 8, part(pos))
      codec.decodeVertexBuffer(extra, count, 24, part(rest))
      codec.decodeIndexBuffer(order, total, wide, part([at, length]))
      const corners = wide === 2 ? new Uint16Array(order.buffer) : new Uint32Array(order.buffer)
      assert(total % 3 === 0 && corners.every((i) => i < count), file + ' ' + name)
      // Joint weights are bytes that add up to one.
      for (let i = 0; i < count; i++)
        assert.equal(
          extra.subarray(i * 24 + 20, i * 24 + 24).reduce((a, b) => a + b),
          255,
        )
    }
  }
})
