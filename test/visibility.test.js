import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BufferGeometry, Float32BufferAttribute, Group, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { Game } from '../game.js'
import { halls, library, quad } from '../public/arena.js'
import { at, local } from '../public/district.js'
import { Sight, updateFloors } from '../public/visibility.js'
import { staticView } from '../public/scenery.js'

const point = (frame, u, v, y = 0) => {
  const [x, z] = at(frame, u, v)
  return new Vector3(x, y, z)
}
function view(frame = library) {
  const { plan } = frame,
    camera = new PerspectiveCamera(78, 16 / 9, 0.085, 1350),
    sight = new Sight()
  const hall = {
    plan,
    group: new Group(),
    floors: plan.levels.map(() => new Group()),
    props: plan.levels.map(() => new Group()),
    shaft: new Group(),
    local: (x, z) => local(frame, x, z),
    away: (x, z) => Math.max(0, Math.hypot(x - frame.x, z - frame.z) - 40),
  }
  hall.group.position.set(frame.x, 0, frame.z)
  hall.group.rotation.y = frame.yaw
  hall.group.updateMatrixWorld()
  function look(u, v, y, angle = 0) {
    camera.position.copy(point(frame, u, v, y))
    camera.rotation.y = frame.yaw - angle
    camera.updateMatrixWorld()
    updateFloors(hall, camera.position)
    sight.update(camera, hall)
    return hall.floors.map((o) => o.visible)
  }
  return { sight, look, hall, camera }
}

test('only the occupied Gorgas floor is shown, including at low camera heights and after redeployment', () => {
  const { sight, look, hall } = view()
  for (const k of [1, 0, 2, 3, 1]) {
    const expected = hall.plan.levels.map((_, i) => i === k)
    for (const height of [0.54, 1.06, 1.67]) {
      assert.deepEqual(look(0, 3.6, hall.plan.levels[k].y + height), expected)
      assert.deepEqual(
        hall.props.map((o) => o.visible),
        expected,
      )
    }
  }
  assert.equal(sight.model(point(library, 0, -6, 9.2), 1, 2), false)
  assert.equal(
    sight.model(point(library, 0, -6, 9.2), 1, 2, 0, true),
    true,
    'a scan can reveal a marked opponent',
  )
  assert.deepEqual(look(4, 11.84, 1.92), [false, true, true, false])
  assert.deepEqual(look(0, 3.6, 1.67), [false, true, false, false])
  assert.deepEqual(look(0, 90, 1.67), [false, true, true, true])
  assert.deepEqual(look(0, 400, 1.67), [false, false, false, false])
})

test('looking down a stairwell keeps the next flight visible without drawing the rooms below it', () => {
  const { sight, look, camera, hall } = view()
  assert.deepEqual(look(3.3, 13.41, 9.2 + 1.67, Math.PI / 2), [false, false, false, true])
  camera.lookAt(point(library, 7.4, 13.41, 7.8))
  camera.updateMatrixWorld()
  sight.update(camera, hall)
  const landing = new Box3().setFromCenterAndSize(point(library, 7.4, 13.41, 7.8), new Vector3(1, 0.25, 1))
  assert(sight.interior(landing))
  assert(!sight.model(point(library, 14, 13.41, 3.65), 1, 2))
})

test('indoor sight follows doorways, solid walls and the basement, even when facing across campus', () => {
  const { sight, look } = view()
  const target = point(library, 0, 70)
  const building = new Box3().setFromCenterAndSize(point(halls[1], 0, 0, 5), new Vector3(54, 20, 55))
  look(0, 20, 1.67, Math.PI)
  assert(sight.frustum.intersectsBox(building))
  assert(!sight.exterior(building))
  assert(!sight.model(target, 1, 2))
  look(0, 19, 5.32, Math.PI)
  assert(sight.model(target, 1, 2))
  look(0, 0, -1.48, Math.PI)
  assert(!sight.model(target, 1, 2))
  assert(!sight.exits.length)
  look(0, 23, 5.32, Math.PI)
  assert(sight.model(target, 1, 2))
})

test('the oval stair hall includes the gallery and domed ceiling, but excludes the basement', () => {
  const { sight, look } = view(halls[1])
  assert.deepEqual(look(0, 7.5, 1.67), [false, true, true])
  const dome = new Box3().setFromCenterAndSize(point(halls[1], 0, 2.2, 9.1), new Vector3(8, 1, 9))
  assert(sight.interior(dome))
  assert.deepEqual(look(0, -10, 1.67), [false, true, false])
  assert.deepEqual(look(0, 7.5, 1.67), [false, true, true])
  assert.deepEqual(look(0, -4, -1.48), [true, false, false])
})

test('the same camera reacts to aspect, scope, partial visibility and rotation on the very next frame', () => {
  const { sight, look, camera } = view()
  const target = point(library, 8, 70)
  look(0, 80, 1.67)
  assert(sight.model(target, 1, 2))
  camera.aspect = 0.5
  camera.updateProjectionMatrix()
  look(0, 80, 1.67)
  assert(!sight.model(target, 1, 2))
  camera.aspect = 16 / 9
  camera.fov = 14
  camera.updateProjectionMatrix()
  look(0, 80, 1.67)
  assert(!sight.model(target, 1, 2))
  assert(sight.model(point(library, 2.6, 70), 1, 2))
  look(0, 80, 1.67, Math.PI)
  assert(!sight.model(point(library, 2.6, 70), 1, 2))
})

test('turning around inside a smaller gallery exposes its doorway and leaving restores the outdoor view', () => {
  const building = quad.buildings.find((b) => b.plan?.stairs)
  const {
    entry,
    plan: { room },
  } = building
  const sight = new Sight(),
    camera = new PerspectiveCamera(70, 1, 0.1, 1350)
  camera.position.set(room.x, 1.67, room.z)
  const outside = point(entry, 0, 50, 1)
  camera.lookAt(outside)
  camera.updateMatrixWorld()
  sight.update(camera, null, building)
  assert(sight.model(outside, 1, 2))
  camera.rotateY(Math.PI)
  camera.updateMatrixWorld()
  sight.update(camera, null, building)
  const behind = point(entry, 0, -50, 1)
  assert(!sight.model(behind, 1, 2))
  sight.update(camera)
  assert(sight.model(behind, 1, 2))
})

test('a single material draw drops hidden cells, reuses its index buffer and restores every shadow caster', () => {
  const root = new Group(),
    geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([-5, 0, 0, -4, 0, 0, -4, 1, 0, 4, 0, 0, 5, 0, 0, 5, 1, 0], 3),
  )
  geometry.setIndex(Array.from({ length: 120 }, () => [0, 1, 2, 3, 4, 5]).flat())
  const mesh = new Mesh(geometry)
  mesh.castShadow = true
  root.position.x = 100
  root.add(mesh)
  const select = staticView(root, 7)
  const left = (box) => box.min.x < 100
  select(left)
  const { index, drawRange } = geometry,
    version = index.version
  assert.equal(drawRange.count, 360)
  assert(index.array.subarray(0, 360).every((i) => i < 3))
  select(left)
  assert.equal(index.version, version)
  select((box) => box.max.x > 100)
  assert(index.array.subarray(0, 360).every((i) => i >= 3))
  select(() => false)
  assert.equal(mesh.visible, false)
  select(null)
  assert(mesh.visible)
  assert.equal(drawRange.count, 720)
  assert.equal(index, geometry.index)
})

test('off-screen rivals still move, acquire each other and expend ammunition before the player turns', () => {
  const game = new Game(),
    { sight, look } = view()
  game.elapsed = 1
  const pair = [game.units[2], game.units[6]]
  for (const unit of game.units) if (!pair.includes(unit)) unit.dead = 999
  for (const [i, unit] of pair.entries()) {
    Object.assign(unit, point(library, 0, -10 + i * 6), { shield: 0, weapon: 0 })
    unit.ammo[0] = 30
  }
  look(0, 3.6, 1.67, Math.PI)
  const visible = (unit) => sight.model(unit, 1.35, 2.5)
  assert(!pair.some(visible))
  for (let i = 0; i < 12; i++) game.tick()
  assert(!pair.some(visible))
  for (const [i, unit] of pair.entries()) {
    assert.equal(unit.target?.id, pair[1 - i].id)
    assert(unit.ammo[0] < 30 && unit.speed > 0)
  }
  look(0, 3.6, 1.67)
  assert(pair.every(visible))
})
