import { landmarkObstacles } from './walking-plan.js'
import { district } from './district.js'
import { special } from './special.js'
import { paving } from './paving.js'
import { streetFurniture } from './streetscape.js'
import { architecture } from './architecture.js'
import { grounds } from './grounds.js'
import { monuments } from './monuments.js'

// Both modes use one set of meshes, street furniture and vegetation. A tour
// can yield between stages to paint progress. The match preloads synchronously.
export function* landscape(scene, mat, data, existing) {
  const paved = paving(scene, mat, data)
  const landmarks = special(scene, mat, data.buildings)
  const plan = existing || district(data, landmarks.ids, landmarks.entries)
  plan.block(streetFurniture(scene, mat, data))
  plan.block(monuments(scene, mat, data))
  plan.block(landmarkObstacles(plan))
  yield [0.28, 'Raising the landmarks']
  const illuminate = architecture(scene, mat, data, plan)
  yield [0.46, 'Planting the oaks']
  const breeze = grounds(scene, mat, data, plan, paved)

  return { plan, paved, illuminate, breeze }
}

export function entryLighting(plan, position, uniforms) {
  const { x, z } = position
  const hall = plan.entrance(x, z) || plan.entrance(x, z, 6)
  if (hall) {
    uniforms.entry.value.set(hall.x, hall.z, Math.sin(hall.yaw), Math.cos(hall.yaw))
    uniforms.jamb.value.set(hall.rise || 0, hall.width * 0.5, hall.depth)
  } else uniforms.jamb.value.y = 0
}
