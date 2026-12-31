import { Box3, Frustum, Matrix4, Vector3 } from 'three'
import { local } from './district.js'

// A rectangle on a wall, in world coordinates. The four planes through its
// edges and the eye bound everything that could be seen through it.
class Portal {
  constructor(matrix, along, n, left, right, low, high, level) {
    const point = (a, y) => (along === 'u' ? new Vector3(a, y, n) : new Vector3(n, y, a)).applyMatrix4(matrix)
    this.level = level
    this.corners = [point(left, low), point(right, low), point(right, high), point(left, high)]
    this.center = point((left + right) / 2, (low + high) / 2)
    this.box = new Box3().setFromPoints(this.corners)
    this.cone = new Frustum()
    this.cone.planes[4].setFromCoplanarPoints(...this.corners)
  }
  project(eye) {
    const { planes } = this.cone
    if (planes[4].distanceToPoint(eye) > 0) planes[4].negate()
    for (let i = 0; i < 4; i++) {
      const p = planes[i].setFromCoplanarPoints(eye, this.corners[i], this.corners[(i + 1) % 4])
      if (p.distanceToPoint(this.center) < 0) p.negate()
    }
    // Open at the far end. The camera already checks the real far plane.
    planes[5].copy(planes[4])
    return this.cone
  }
}

// A wall can reject a box only if every corner is behind it and within
// its silhouette. Partial coverage must stay visible at doors and corners.
function covers(planes, box) {
  const { min, max } = box
  for (let i = 0; i < 5; i++) {
    const { normal: n, constant } = planes[i]
    if (
      n.x * (n.x > 0 ? min.x : max.x) +
        n.y * (n.y > 0 ? min.y : max.y) +
        n.z * (n.z > 0 ? min.z : max.z) +
        constant <
      0.02
    )
      return false
  }
  return true
}

function survey(hall) {
  const { openings, panes, parts } = hall.plan
  const matrix = hall.group.matrixWorld
  const exits = [],
    walls = []
  for (const p of [...panes, ...openings]) {
    if (p.kind !== 'sash' && p.look !== 'brick' && p.look !== 'stone') continue
    const half = p.w / 2 + 0.12
    exits.push(
      new Portal(
        matrix,
        p.along,
        p.n ?? (p.n0 + p.n1) / 2,
        p.at - half,
        p.at + half,
        p.y0 - 0.12,
        p.y1 + 0.12,
        p.level,
      ),
    )
  }
  for (const p of parts) {
    if (!['core', 'plaster', 'well', 'spine', 'brick', 'stone', 'base'].includes(p.look) || p.turn) continue
    const { u0, u1, v0, v1, y0, y1 } = p
    if (y1 - y0 < 2 || Math.max(u1 - u0, v1 - v0) < 1) continue
    walls.push(
      u1 - u0 > v1 - v0
        ? new Portal(matrix, 'u', (v0 + v1) / 2, u0, u1, y0, y1)
        : new Portal(matrix, 'v', (u0 + u1) / 2, v0, v1, y0, y1),
    )
  }
  // A stair flight can be the ceiling above the next one. Its footprint is
  // open vertically even when the rooms on that floor are completely hidden.
  const shafts = hall.plan.wells.map(({ u0, u1, v0, v1 }) =>
    new Box3(new Vector3(u0, hall.plan.levels[0].y, v0), new Vector3(u1, hall.plan.roof, v1))
      .expandByScalar(0.4)
      .applyMatrix4(matrix),
  )
  const galleries = hall.plan.voids?.map((outline, k) => {
    const box = new Box3()
    for (const [u, v] of outline) box.expandByPoint(new Vector3(u, hall.plan.levels[k].y, v))
    // Include the width of the surrounding rail and the hanging fixtures.
    return box.expandByScalar(1.6).applyMatrix4(matrix)
  })
  return { exits, walls, shafts, galleries }
}

// Beyond this range the outer facade and glass supply the distant silhouette.
export const interiorRange = 250

// Keep floor selection boolean. Three skips a subtree only for a literal false.
// A stair landing and an open gallery can expose the next floor through the slab.
export function updateFloors(hall, eye) {
  const { levels, storey, voids = [], well } = hall.plan
  const [u, v] = hall.local(eye.x, eye.z)
  const level = storey(u, v, eye.y - 0.5, 0.1)
  const stairs = level >= 0 && !!well(u, v)
  const distance = hall.away(eye.x, eye.z)
  const close = distance < 72
  hall.level = level
  hall.buried = level === 0 && eye.y < -0.8
  for (const [k, { y, ceiling }] of levels.entries()) {
    const adjacent = Math.abs(k - level) === 1
    const joined = adjacent && !!voids[Math.max(k, level)]
    const landing = adjacent && stairs && eye.y >= y - 1.8 && eye.y <= ceiling + 2
    const show = level < 0 ? k > 0 && distance <= interiorRange : k === level || joined || landing
    hall.floors[k].visible = show
    hall.props[k].visible = show && close
  }
  hall.shaft.visible = close
}

// The smaller lobbies and two-storey galleries have one open doorway. Their
// walls, stairs and contents share the exterior batches of the surrounding block.
function lobby({ entry, plan }) {
  const { x, z, yaw, width, depth, rise = 0 } = entry
  const frame = new Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
  const room = plan?.room
  const half = (room?.w ?? width) / 2
  const box = new Box3(
    new Vector3(-half, rise, -(room?.d ?? depth)),
    new Vector3(half, plan?.roof ?? rise + 4.2, 0),
  )
  if (room) box.translate(new Vector3(local(entry, room.x, room.z)[0], 0, 0))
  return {
    box: box.expandByScalar(0.6).applyMatrix4(frame),
    door: new Portal(frame, 'u', 0, -width / 2 - 0.15, width / 2 + 0.15, rise - 0.15, rise + 4.2),
  }
}

// One per camera. Never use visibility to filter snapshots, collision or AI.
export class Sight {
  frustum = new Frustum()
  vp = new Matrix4()
  plans = new WeakMap()
  exits = []
  walls = []
  box = new Box3()

  update(camera, hall, building) {
    this.frustum.setFromProjectionMatrix(
      this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    this.hall = hall?.level >= 0 ? hall : null
    this.exits.length = this.walls.length = 0
    this.open = !this.hall
    this.bottom = -Infinity
    this.top = Infinity
    this.lobby = this.shaft = null
    if (!this.hall) {
      if (building?.entry) {
        const eye = camera.position
        const { entry, plan } = building
        const [u, v] = local(plan?.room ?? entry, eye.x, eye.z)
        if (
          Math.abs(u) > (plan?.room.w ?? entry.width) / 2 ||
          (plan?.room ? Math.abs(v) > plan.room.d / 2 : v > 0 || v < -entry.depth)
        )
          return
        if (!this.plans.has(building)) this.plans.set(building, lobby(building))
        const { box, door } = this.plans.get(building)
        this.lobby = box
        this.open = door.box.distanceToPoint(eye) < 0.75
        if (!this.open && this.frustum.intersectsBox(door.box)) this.exits.push(door.project(eye))
      }
      return
    }
    if (!this.plans.has(hall)) this.plans.set(hall, survey(hall))
    const { walls, exits, shafts, galleries } = this.plans.get(hall)
    const eye = camera.position
    this.shaft = shafts.find((box) => box.distanceToPoint(eye) < 1.5)
    // updateFloors initially admits both sides of an open gallery. Discard
    // the adjoining storey when the opening is entirely outside this view.
    if (galleries && !this.shaft) {
      galleries.forEach((box, k) => {
        if (this.frustum.intersectsBox(box)) return
        const other = hall.level === k ? k - 1 : hall.level === k - 1 ? k : -1
        if (other >= 0) hall.floors[other].visible = hall.props[other].visible = false
      })
    }
    const levels = hall.plan.levels
    this.bottom = levels[hall.floors.findIndex((f) => f.visible)].y - 0.35
    const last = hall.floors.findLastIndex((f) => f.visible)
    this.top = levels[last].ceiling + 0.35
    if (last === levels.length - 1 && hall.plan.oval) this.top = hall.plan.oval.crown + 0.35
    for (const wall of walls) {
      if (wall.box.max.y < this.bottom || wall.box.min.y > this.top || !this.frustum.intersectsBox(wall.box))
        continue
      if (Math.abs(wall.cone.planes[4].distanceToPoint(eye)) > 0.25) this.walls.push(wall.project(eye).planes)
    }
    if (hall.buried) return
    for (const exit of exits) {
      if (!hall.floors[exit.level]?.visible) continue
      // The near clip plane can be beyond the opening while crossing it.
      if (exit.box.distanceToPoint(eye) < 0.75) {
        this.open = true
        return
      }
      if (this.room(exit.box)) this.exits.push(exit.project(eye))
    }
  }
  room(box) {
    if (!this.frustum.intersectsBox(box)) return false
    for (const wall of this.walls) if (covers(wall, box)) return false
    return true
  }
  exterior(box) {
    if (!this.frustum.intersectsBox(box)) return false
    if (this.open || this.lobby?.intersectsBox(box)) return true
    for (const cone of this.exits) if (cone.intersectsBox(box)) return true
    return false
  }
  // Shared stair and facade batches can span several floors.
  onLevel(box) {
    return (box.max.y >= this.bottom && box.min.y <= this.top) || !!this.shaft?.intersectsBox(box)
  }
  interior(box) {
    return this.onLevel(box) ? this.room(box) : this.exterior(box)
  }
  // Dynamic models have explicit extents, including movement and equipment.
  model({ x, y = 0, z }, radius, height, below = 0, marked = false) {
    const b = this.box
    b.min.set(x - radius, y - below, z - radius)
    b.max.set(x + radius, y + height, z + radius)
    if (marked) return this.frustum.intersectsBox(b)
    if (!this.hall || this.hall.away(x, z) > radius + 1) return this.exterior(b)
    return this.onLevel(b) && this.room(b)
  }
}
