import * as T from './three.module.js'
import { landmarkObstacles, landmarkPlan } from './walking-plan.js'
import { at, district, local } from './district.js'
import { special } from './special.js'
import { paving } from './paving.js'
import { streetFurniture } from './streetscape.js'
import { architecture } from './architecture.js'
import { grounds } from './grounds.js'
import { monuments } from './monuments.js'
import { plans } from './plans.js'

// Both modes use one set of meshes, street furniture and vegetation. A tour
// can yield between stages to paint progress. The match preloads synchronously.
export function* landscape(scene, mat, data, existing) {
  // Everything out here hangs on one node, which is left out while you are in a windowless basement.
  const campus = new T.Group()
  scene.add(campus)
  const { placements } = landmarkPlan(data.buildings),
    sites = plans.map((plan) => ({ plan, frame: placements.find((p) => p.id === plan.id) }))
  const paved = paving(
    campus,
    mat,
    data,
    sites.map(({ plan, frame }) => plan.pit.map(([u, v]) => at(frame, u, v))),
  )
  const landmarks = special(campus, mat, data.buildings),
    { halls } = landmarks
  for (const { group } of halls.list) scene.add(group)
  const plan = existing || district(data, landmarks.ids, landmarks.entries)
  plan.block(streetFurniture(campus, mat, data))
  plan.block(monuments(campus, mat, data))
  plan.block(landmarkObstacles(plan))
  yield [0.28, 'Raising the landmarks']
  const illuminate = architecture(campus, mat, data, plan)
  yield [0.46, 'Planting the oaks']
  // Keep the fronts of these buildings in view and the walks along them clear.
  const strips = (kind) => {
    const list = sites.flatMap(({ plan, frame }) => plan.grounds[kind].map((rect) => ({ frame, rect })))
    return (x, z) =>
      list.some(({ frame, rect: [u0, u1, v0, v1] }) => {
        const [u, v] = local(frame, x, z)
        return u > u0 && u < u1 && v > v0 && v < v1
      })
  }
  const bushes = sites.flatMap(({ plan, frame }) =>
    (plan.garden?.bushes || []).map(([u, v, r, h, y]) => {
      const [x, z] = at(frame, u, v)
      return { x, z, r, h, y }
    }),
  )
  const around = { open: strips('open'), bare: strips('bare'), bushes }
  const sway = grounds(campus, mat, data, plan, paved, around)
  // `bake` is set for the frames that redraw the sun's shadows, which need every building and tree.
  const breeze = (t, eye, bake) => {
    campus.visible = bake || !halls.buried
    for (const hall of halls.list) hall.group.visible = campus.visible || hall === halls.near
    if (campus.visible) sway(t, eye, bake)
  }
  return { plan, paved, illuminate, breeze, halls }
}

export function entryLighting(plan, position, uniforms) {
  const { x, z } = position
  const hall = plan.entrance(x, z) || plan.entrance(x, z, 6)
  if (hall && !plans.some((p) => p.id === hall.id)) {
    uniforms.entry.value.set(hall.x, hall.z, Math.sin(hall.yaw), Math.cos(hall.yaw))
    uniforms.jamb.value.set(hall.rise || 0, hall.width * 0.5, hall.depth)
  } else uniforms.jamb.value.y = 0
}
