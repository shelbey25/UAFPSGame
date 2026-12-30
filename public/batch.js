import * as T from './three.module.js'

const plane = new T.PlaneGeometry(1, 1)
const cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 18),
  turned = new T.CylinderGeometry(0.5, 0.5, 1, 44),
  oval = new T.SphereGeometry(0.5, 20, 14),
  dome = new T.SphereGeometry(0.5, 36, 24)
const normalMatrix = new T.Matrix3(),
  normal = new T.Vector3(),
  matrix = new T.Matrix4(),
  v = new T.Vector3(),
  q = new T.Quaternion(),
  color = new T.Color()
// Chamfered hard-surface parts catch a narrow highlight along each edge.
function rounded(segments) {
  const g = new T.BoxGeometry(1, 1, 1, segments, segments, segments)
  const p = g.attributes.position,
    n = g.attributes.normal
  const corner = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    corner.copy(v).set(Math.sign(v.x) * 0.38, Math.sign(v.y) * 0.38, Math.sign(v.z) * 0.38)
    const inner = 1 / (segments * 2)
    for (const a of ['x', 'y', 'z']) v[a] = Math.sign(v[a]) * Math.max(0, Math.abs(v[a]) - inner)
    v.normalize()
    n.setXYZ(i, v.x, v.y, v.z)
    v.multiplyScalar(0.12).add(corner)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}
const bevel = rounded(3),
  hero = rounded(5)
export class Batch {
  constructor(smooth = false) {
    this.smooth = smooth
    this.parts = new Map()
  }
  add(geom, x, y, z, w, h, d, c, type = 'plain', ry = 0, rx = 0, rz = 0) {
    if (!this.parts.has(type)) this.parts.set(type, { pos: [], uv: [], rgb: [], normals: [], indices: [] })
    const { pos, uv, rgb, normals, indices } = this.parts.get(type),
      start = pos.length / 3
    q.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    matrix.compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d))
    normalMatrix.getNormalMatrix(matrix)
    const a = geom.attributes
    color.set(c)
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(matrix)
      pos.push(v.x, v.y, v.z)
      normal.fromBufferAttribute(a.normal, i).applyNormalMatrix(normalMatrix)
      normals.push(normal.x, normal.y, normal.z)
      const f =
        geom === bevel || geom === hero
          ? 0.86 + 0.24 * Math.max(0, 1 - Math.abs(a.normal.getZ(i))) + 0.18 * Math.max(0, normal.y)
          : 1
      rgb.push(color.r * f, color.g * f, color.b * f)
      const face = i >> 2,
        unit = {
          tile: 3.1,
          timber: 3.4,
          roof: 3.9,
          heritage: 3.35,
          wood: 4.25,
          brick: 3.6,
          asphalt: 5.8,
          grass: 4.6,
          concrete: 4.4,
          bark: 2.7,
        }[type]
      const isBox = geom === cube
      const u = unit ? (isBox ? (face < 2 ? d : w) : w * Math.PI) / unit : 1,
        t = unit ? (isBox && (face === 2 || face === 3) ? d : h) / unit : 1
      if (geom === plane && unit) uv.push(v.x / unit, -v.z / unit)
      else uv.push(a.uv.getX(i) * u, a.uv.getY(i) * t)
    }
    if (geom.index) for (const i of geom.index.array) indices.push(i + start)
    else for (let i = 0; i < a.position.count; i++) indices.push(i + start)
  }
  box(...a) {
    this.add(this.smooth === 'hero' ? hero : this.smooth ? bevel : cube, ...a)
  }
  cyl(x, y, z, w, h, c, type = 'plain', ry = 0, rx = 0, rz = 0) {
    this.add(this.smooth === 'hero' || w > 1.5 ? turned : cylinder, x, y, z, w, h, w, c, type, ry, rx, rz)
  }
  oval(...args) {
    this.add(this.smooth === 'hero' ? dome : oval, ...args)
  }
  // Axially symmetric profiles support tapered armor, curved trim and turned metal.
  profile(x, y, z, points, w, h, d, c, type = 'plain', ry = 0, rx = 0, rz = 0, segments = 24) {
    const form = new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      segments,
    )
    this.add(form, x, y, z, w, h, d, c, type, ry, rx, rz)
  }
  build(parent, materials = {}, cast = true) {
    const out = new T.Group()
    for (const [key, data] of this.parts) {
      const g = new T.BufferGeometry()
      for (const [k, name, size] of [
        ['pos', 'position', 3],
        ['uv', 'uv', 2],
        ['rgb', 'color', 3],
        ['normals', 'normal', 3],
      ])
        g.setAttribute(name, new T.Float32BufferAttribute(data[k], size))
      g.setIndex(data.indices)

      const mesh = new T.Mesh(
        g,
        materials[key] ||
          materials.plain ||
          new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      )
      mesh.castShadow = cast
      mesh.receiveShadow = true
      out.add(mesh)
    }
    parent?.add(out)
    this.parts.clear()
    return out
  }
}
export class Ground extends Batch {
  // Subdivide broad planes so low-angle rasterization keeps sufficient precision.
  box(x, y, z, w, h, d, c, type) {
    const nx = Math.ceil(w / 16),
      nz = Math.ceil(d / 16)
    const dx = w / nx,
      dz = d / nz
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        super.add(
          plane,
          x - w / 2 + (i + 0.5) * dx,
          y + h / 2,
          z - d / 2 + (j + 0.5) * dz,
          dx,
          dz,
          1,
          c,
          type,
          0,
          -Math.PI / 2,
        )
  }
}
