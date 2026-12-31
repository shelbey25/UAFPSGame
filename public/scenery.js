import { ArrayCamera, Box3, DynamicDrawUsage, Vector3 } from 'three'
import { Sight, interiorRange } from './visibility.js'

// A material batch may contain hundreds of windows or an entire floor of
// furniture. Group its triangles once, keeping the original vertex buffers.
// The GPU still gets one draw per material, even when many cells are visible.
function cells(mesh, size, height) {
  const g = mesh.geometry,
    index = g.index
  if (!index || index.count < 600) return
  const positions = g.attributes.position,
    groups = new Map()
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  // Bin by centroid but test the entire triangle, including long walls crossing cell edges.
  for (let i = 0; i < index.count; i += 3) {
    const x = index.array[i],
      y = index.array[i + 1],
      z = index.array[i + 2]
    a.fromBufferAttribute(positions, x)
    b.fromBufferAttribute(positions, y)
    c.fromBufferAttribute(positions, z)
    const u = Math.floor((a.x + b.x + c.x) / (3 * size))
    const v = Math.floor((a.z + b.z + c.z) / (3 * size))
    const h = Math.floor((a.y + b.y + c.y) / (3 * height))
    const key = u + v * 1024 + h * 1024 * 1024
    let cell = groups.get(key)
    if (!cell) {
      cell = { box: new Box3(), indices: [], shown: true }
      groups.set(key, cell)
    }
    cell.box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
    cell.indices.push(x, y, z)
  }
  if (groups.size < 2) return
  const parts = [...groups.values()]
  for (const part of parts) {
    part.box.applyMatrix4(mesh.matrixWorld)
    part.indices = new index.array.constructor(part.indices)
  }
  index.setUsage(DynamicDrawUsage)
  return (test) => {
    let dirty = false
    for (const part of parts) {
      const shown = !test || test(part.box)
      if (shown !== part.shown) dirty = true
      part.shown = shown
    }
    if (dirty) {
      let count = 0
      for (const part of parts) {
        if (!part.shown) continue
        index.array.set(part.indices, count)
        count += part.indices.length
      }
      g.setDrawRange(0, count)
      if (count) {
        index.clearUpdateRanges()
        index.addUpdateRange(0, count)
        index.needsUpdate = true
      }
    }
    return g.drawRange.count > 0
  }
}

export function staticView(root, size, height = size) {
  const list = []
  root.updateMatrixWorld(true)
  root.traverse((mesh) => {
    // Instanced foliage and street furniture have their own visibility lists.
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.frustumCulled || !mesh.geometry.drawRange.count) return
    const box = new Box3().setFromObject(mesh)
    const moving = mesh.geometry.attributes.position.usage === DynamicDrawUsage
    if (moving) box.expandByScalar(1)
    list.push({ mesh, box, select: !moving && cells(mesh, size, height) })
  })
  return (test) => {
    for (const { mesh, box, select } of list) {
      if (!test && !mesh.castShadow) continue
      if (!mesh.parent.visible) continue
      mesh.visible = (!test || test(box)) && (!select || select(test))
    }
  }
}

export function scenery(scene, campus, halls, sway, street, plan) {
  const sight = new Sight()
  const outside = (box) => sight.exterior(box)
  const inside = (box) => sight.interior(box)
  const land = staticView(campus, 32, 8)
  const sites = halls.list.map((hall) => ({
    hall,
    select: staticView(hall.group, 7, 2),
    box: new Box3().setFromObject(hall.group),
  }))
  // An empty array of color views runs only Three's shadow pass. Refresh the
  // cached sun map on a move, independently of the direction the player faces.
  const shadows = new ArrayCamera()
  function prepare(time, camera, renderer) {
    const eye = camera.position
    if (renderer.shadowMap.needsUpdate) {
      campus.visible = true
      land(null)
      for (const { hall, select } of sites) {
        hall.group.visible = true
        select(null)
      }
      street(null)
      sway(time, eye, null)
      renderer.render(scene, shadows)
    }
    const building = plan.building(eye.x, eye.z, 0)
    const lobby = building && !sites.some(({ hall }) => hall.plan.id === building.id) ? building : null
    sight.update(camera, halls.near, lobby)
    campus.visible = !sight.hall || sight.open || sight.exits.length > 0
    if (campus.visible) {
      land(outside)
      street(outside)
      sway(time, eye, outside)
    }
    for (const { hall, select, box } of sites) {
      const occupied = hall === sight.hall
      // At street level, intervening blocks screen the distant hall. From
      // higher windows its roof can be visible across the Quad.
      const screened = sight.hall && sight.hall.level <= 1 && box.distanceToPoint(eye) > interiorRange
      hall.group.visible = occupied || (!screened && outside(box))
      if (hall.group.visible) select(occupied ? inside : outside)
    }
    return sight
  }
  return prepare
}
