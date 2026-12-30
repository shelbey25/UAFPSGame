import * as T from './three.module.js'
import { landmarkObstacles, landmarkPlan } from './walking-plan.js'
import { at, district, local } from './district.js'
import { special } from './special.js'
import { paving } from './paving.js'
import { streetFurniture } from './streetscape.js'
import { architecture } from './architecture.js'
import { grounds } from './grounds.js'
import { monuments } from './monuments.js'
import { LIBRARY, pit } from './gorgas.js'

// Both modes use one set of meshes, street furniture and vegetation. A tour
// can yield between stages to paint progress. The match preloads synchronously.
export function* landscape(scene, mat, data, existing) {
  // Everything around the library hangs on one node, which is left out while you are in the windowless basement.
  const campus = new T.Group()
  scene.add(campus)
  const library = landmarkPlan(data.buildings).placements.find((p) => p.id === LIBRARY)
  const paved = paving(campus, mat, data, library && pit.map(([u, v]) => at(library, u, v)))
  const landmarks = special(campus, mat, data.buildings),
    { gorgas } = landmarks
  if (gorgas) scene.add(gorgas.group)
  const plan = existing || district(data, landmarks.ids, landmarks.entries)
  plan.block(streetFurniture(campus, mat, data))
  plan.block(monuments(campus, mat, data))
  plan.block(landmarkObstacles(plan))
  yield [0.28, 'Raising the landmarks']
  const illuminate = architecture(campus, mat, data, plan)
  yield [0.46, 'Planting the oaks']
  // Keep the street front of the library in view and the walk along it clear.
  const strip = (wide, near, far) => (x, z) => {
    const [u, v] = library ? local(library, x, z) : [99, 0]
    return Math.abs(u) < wide && v < near && v > far
  }
  const clear = { open: strip(26, -26, -52), bare: strip(23.6, -23, -31.6) }
  const sway = grounds(campus, mat, data, plan, paved, clear)
  // `bake` is set for the frames that redraw the sun's shadows, which need every building and tree.
  const breeze = (t, eye, bake) => {
    campus.visible = bake || !gorgas?.buried
    if (campus.visible) sway(t, eye, bake)
  }
  return { plan, paved, illuminate, breeze, gorgas }
}

export function entryLighting(plan, position, uniforms) {
  const { x, z } = position
  const hall = plan.entrance(x, z) || plan.entrance(x, z, 6)
  if (hall && hall.id !== LIBRARY) {
    uniforms.entry.value.set(hall.x, hall.z, Math.sin(hall.yaw), Math.cos(hall.yaw))
    uniforms.jamb.value.set(hall.rise || 0, hall.width * 0.5, hall.depth)
  } else uniforms.jamb.value.y = 0
}
