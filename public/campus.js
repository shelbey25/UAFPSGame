import { interiors } from './furnish.js'
import { REACH } from './rules.js'
import * as T from './three.module.js'
import { X, Z, blocks, streets, walks, zones, buildings, free, indoors, rng } from './world.js'

import { campusMaterials, texture, lightCampus } from './materials.js'
import { vegetation } from './grove.js'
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
        unit = { wood: 4.25, brick: 3.6, asphalt: 5.8, grass: 4.6, concrete: 4.4, bark: 2.7 }[type]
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
class Ground extends Batch {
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

// A single court texture keeps the hardwood seams and curved lines coplanar.
function paintCourt(g, w, h) {
  const rand = rng(1829)
  g.fillStyle = '#871d30'
  g.fillRect(0, 0, w, h)
  g.translate(w / 2, h / 2)
  g.scale(w / 30, h / 17)
  g.save()
  g.beginPath()
  g.rect(-14, -7.5, 28, 15)
  g.clip()
  for (let j = -50; j < 50; j++) {
    for (let x = -14 - rand() * 2; x < 14; x += 2) {
      g.fillStyle = `hsl(${30 + 6 * rand()} 58% ${64 + rand() * 11}%)`
      g.fillRect(x, j * 0.15, 2.02, 0.17)
      g.fillStyle = '#6c482a56'
      g.fillRect(x, j * 0.15, 2, 0.013)
    }
  }
  g.restore()
  g.strokeStyle = '#fff3dc'
  g.lineWidth = 0.08
  g.strokeRect(-14, -7.5, 28, 15)
  g.fillStyle = '#932338'
  g.fillRect(-0.04, -7.5, 0.08, 15)
  g.beginPath()
  g.arc(0, 0, 2, 0, 2 * Math.PI)
  g.fill()
  g.stroke()
  for (const side of [-1, 1]) {
    g.rotate(Math.PI)
    g.fillStyle = '#96263a'
    g.fillRect(-14, -2.42, 5.8, 4.84)
    g.strokeRect(-14, -2.42, 5.8, 4.84)
    g.beginPath()
    g.arc(-8.2, 0, 1.8, 0, 2 * Math.PI)
    g.stroke()
    g.strokeStyle = '#872538'
    g.beginPath()
    g.moveTo(-14, -6.4)
    g.arc(-12.5, 0, 6.4, -Math.PI / 2, Math.PI / 2)
    g.lineTo(-14, 6.4)
    g.stroke()
    g.strokeStyle = '#fff3dc'
    g.fillStyle = '#fff3dc'
    g.textAlign = 'center'
    g.font = 'bold 0.72px Georgia'
    g.fillText(side < 0 ? 'COLEMAN COLISEUM' : 'CRIMSON FRONT', 0, 8.27)
    g.beginPath()
    g.moveTo(0, 1.55)
    g.lineTo(1.35, 0)
    g.lineTo(0, -1.55)
    g.lineTo(0.92, 0)
    g.fill()
  }
}

export function buildCampus(scene, renderer) {
  const lighting = lightCampus(scene, renderer)
  const mat = campusMaterials()
  const grove = vegetation(scene)
  const roomLights = interiors(scene, mat, Batch, buildings)
  const land = new Ground(),
    b = new Batch(),
    fine = new Batch()
  const cream = 0xf1e6cc,
    stone = 0xc8b8a1,
    iron = 0x313542,
    red = 0xbe1530
  land.box(0, -0.16, 0, X * 2 + 40, 0.3, Z * 2 + 40, 0xd8d78d, 'grass')
  const crossings = streets.filter(([, z, w, d]) => w < d && Math.abs(z - 16) <= d / 2 + 5)
  for (const [x, z, w, d] of walks) if (d) land.box(x, 0, z, w, 0.018, d, 0xe7d8c4, 'concrete')
  for (const [x, z, w, d] of streets) land.box(x, 0.003, z, w + 4, 0.022, d + 4, 0xe2d9cc, 'concrete')
  for (const [x, z, w, d] of streets) {
    land.box(x, 0.012, z, w, 0.024, d, 0xc9cacf, 'asphalt')
    const horiz = w > d,
      length = horiz ? w : d,
      width = horiz ? d : w
    const stripe = (a, l, off, col) =>
      land.box(
        x + (horiz ? a : off),
        0.027,
        z + (horiz ? off : a),
        horiz ? l : 0.095,
        0.005,
        horiz ? 0.095 : l,
        col,
        'paint',
      )
    // Interrupted curb stones and drain gratings along the main boulevard.
    if (horiz && z === 16)
      for (const side of [-1, 1]) {
        for (let dx = -X + 1; dx < X; dx += 1.5) {
          if (crossings.some(([t, , width]) => Math.abs(dx - t) < width / 2 + 2)) continue
          b.box(dx, 0.067, z + side * 5.09, 1.484, 0.13, 0.255, 0xb6ac9a, 'concrete')
        }
        for (let dx = -X + 14; dx < X; dx += 23) {
          fine.box(dx, 0.036, z + side * 4.68, 1.04, 0.02, 0.43, 0x252429, 'iron')
          for (let t = -4; t <= 4; t++)
            fine.box(dx + t * 0.11, 0.046, z + side * 4.68, 0.044, 0.015, 0.44, 0x545258, 'iron')
        }
      }
    for (let j = -length / 2 + 3; j < length / 2; j += 6) stripe(j, 3, 0, 0xf9ce71)
    for (let k of [-1, 1]) stripe(0, length, k * (width * 0.5 - 0.35), 0xdcd6c6)
  }
  for (const [x, , width] of crossings)
    for (let side of [-1, 1])
      for (let j = -4; j < 5; j++)
        land.box(x + side * (width / 2 + 2), 0.032, 16 + j, 0.92, 0.006, 0.46, 0xf3eade)
  land.build(scene, mat, false)
  const signCache = new Map()
  function sign(text, x, y, z, w, h, rot = 0, bg = '#7c1228') {
    const key = text + bg
    if (!signCache.has(key)) {
      const t = texture(1024, 128, (g, W, H) => {
        g.fillStyle = bg
        g.fillRect(0, 0, W, H)
        g.strokeStyle = '#ecdec299'
        g.lineWidth = 4
        g.strokeRect(9, 8, W - 18, H - 16)
        g.fillStyle = '#fff5da'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = 'bold 78px Georgia,serif'
        g.fillText(text.toUpperCase(), W / 2, H * 0.55, W - 70)
      })
      t.anisotropy = 8
      signCache.set(
        key,
        new T.MeshStandardMaterial({
          map: t,
          roughness: 0.74,
          emissive: 0xffe1ad,
          emissiveMap: t,
          emissiveIntensity: 0.41,
        }),
      )
    }
    b.box(x, y, z - Math.cos(rot) * 0.089, w + 0.13, h + 0.127, 0.149, 0x423832, 'iron')
    const m = new T.Mesh(new T.PlaneGeometry(w, h), signCache.get(key))
    m.position.set(x, y, z)
    m.rotation.y = rot
    scene.add(m)
  }
  function building(o) {
    const { w, d, x, z, h, name, kind, rot } = o,
      side = rot ? -1 : 1,
      f = z + (side * d) / 2,
      shop = kind === 'shop',
      house = kind === 'house'
    for (const side of [-1, 1]) {
      b.box(x + (side * w) / 2, 0.44, z, 0.27, 0.84, d + 0.22, stone)
      for (const k of [-1, 1])
        b.box(x + k * (w / 4 + 0.82), 0.44, z + (side * d) / 2, w / 2 - 1.6, 0.84, 0.31, stone)
    }
    b.box(x, h - 0.22, z, w + 0.68, 0.5, d + 0.72, cream)
    b.box(x, h - 0.82, z, w + 0.15, 0.2, d + 0.15, stone)
    b.box(x, h + 0.14, z, w + 0.2, 0.26, d + 0.24, iron)
    if (house || kind === 'hall') {
      const span = d * 0.5
      for (const side of [-1, 1])
        b.box(
          x,
          h + 1.2,
          z + side * span * 0.5,
          w + 0.4,
          0.27,
          Math.hypot(span, 2.3) + 0.4,
          0x444350,
          'plain',
          0,
          side * Math.atan2(2.3, span),
        )
      b.box(x + w * 0.33, h + 1, z, 1, 3, 1.5, 0xd8cac2, 'brick')
    }
    const levels = Math.max(2, Math.floor(h / 3.4))
    for (let r = 0; r < levels; r++) {
      const y = 1.96 + r * ((h - 1.8) / levels)
      for (let v = -d / 2 + 1.7; v < d / 2 - 1; v += 3.1)
        for (const s of [-1, 1]) fine.box(x + s * (w / 2 + 0.045), y, z + v, 0.12, 2, 1.32, 0xfffafa, 'glass')
      // The upper gallery has its own open windows in the shared floor plan.
      if (r > 0 && o.plan.stairs) continue
      for (let i = 0; i < Math.floor(w / 3.05); i++) {
        const a = x + ((i + 0.5) * w) / Math.floor(w / 3.05) - w / 2
        const width = shop && r === 0 ? 2.65 : 1.38
        if (r === 0 && Math.abs(a - x) < 1.77 + width / 2) continue
        if (!(shop && r > 0) && Math.abs(a - x) > 1.41) {
          for (const k of [-1, 1])
            fine.box(
              a + k * (width * 0.5 + 0.047),
              y,
              f + side * 0.083,
              0.101,
              2.18,
              0.13,
              shop ? iron : stone,
            )
          fine.box(a, y + 1.068, f + side * 0.086, width + 0.32, 0.141, 0.22, shop ? iron : cream)
          if (house)
            for (const k of [-1, 1])
              fine.box(a + k * 0.96, y, f + side * 0.094, 0.356, 2, 0.086, 0x2f3839, 'iron')
        }
        for (const s of [1, -1]) {
          fine.box(a, y, z + s * (d / 2 + 0.04), width, 2, 0.1, 0xffffef, 'glass')
          fine.box(a, y - 1.02, z + s * (d / 2 + 0.08), width + 0.25, 0.16, 0.26, cream)
        }
      }
    }
    for (const i of [-1, 1]) {
      b.box(x + i * 1.53, 1.63, f + side * 0.216, 0.172, 3.26, 0.285, shop ? iron : cream)
      b.box(x + i * 1.93, 2.5, f + side * 0.173, 0.192, 0.367, 0.21, 0xffce85, 'lamp')
      for (const y of [2.28, 2.72]) b.box(x + i * 1.93, y, f + side * 0.173, 0.277, 0.079, 0.283, iron)
    }
    b.box(x, 3.18, f + side * 0.236, 3.36, 0.175, 0.39, shop ? iron : stone)
    if (shop) {
      const round = name === 'Rounders'
      b.box(x, 3.45, f + side * 0.75, w - 0.6, 0.17, 1.8, round ? iron : red, 'plain', 0, side * 0.18)
      const frill = round ? 0x181a1f : 0x80142b
      b.box(x, 3.204, f + side * 1.61, w - 0.59, 0.224, 0.079, frill)
      for (let i = -w * 0.5 + 0.63; i < w * 0.5 - 0.45; i += 0.435) {
        if (round) fine.cyl(x + i, 3.054, f + side * 1.593, 0.087, 0.151, 0xffc578, 'lamp')
        else fine.box(x + i, 3.206, f + side * 1.663, 0.072, 0.217, 0.013, 0xfcebc8)
      }
      sign(name, x, 4.1, f + side * 0.33, Math.min(w - 1, 12), 1.15, rot, round ? '#1d2229' : '#85112a')
      if (round) for (let i = 0; i < 19; i++) b.box(x + i - 9, h + 0.7, f, 0.07, 1.2, 0.07, iron)
      if (round) b.box(x, h + 1.32, f, w + 0.4, 0.1, 0.1, iron)
    } else if (name) {
      const sw = Math.min(24, w - 1),
        col = sw > 17 ? 8 : 6,
        porch = o.porch
      for (let i = 0; i < col; i++) {
        const a = x + (i / (col - 1) - 0.5) * (sw - 1.6)
        b.cyl(a, porch * 0.5, f + side * 1.35, 0.61, porch, cream)
        for (const y of [0.41, porch - 0.35]) b.box(a, y, f + side * 1.35, 0.87, 0.55, 0.87, cream)
      }
      const pediment = house || name === 'Gorgas Library' || name === 'Clark Hall' || name === 'Smith Hall'
      if (pediment) {
        const height = house ? 2 : 2.65
        const shape = new T.Shape()
        shape.moveTo(-sw * 0.5, 0)
        shape.lineTo(0, height)
        shape.lineTo(sw * 0.5, 0)
        shape.closePath()
        const ped = new T.ExtrudeGeometry(shape, { depth: 2.58, bevelEnabled: false })
        b.add(ped, x, porch + 0.71, f - side * 0.39, 1, 1, 1, stone, 'plain', rot)
        for (const i of [-1, 1]) {
          b.box(
            x + i * sw * 0.25,
            porch + 0.85 + height * 0.5,
            f + side * 1.04,
            Math.hypot(sw * 0.5, height) + 0.54,
            0.239,
            3.03,
            cream,
            'plain',
            0,
            0,
            -i * Math.atan2(height, sw * 0.5),
          )
          b.box(
            x + i * sw * 0.25,
            porch + 0.65 + height * 0.5,
            f + side * 2.26,
            Math.hypot(sw * 0.5, height) + 0.1,
            0.091,
            0.24,
            0xfaf0d3,
            'plain',
            0,
            0,
            -i * Math.atan2(height, sw * 0.5),
          )
        }
        for (let j = -sw * 0.5 + 0.25; j < sw * 0.5; j += 0.51)
          fine.box(x + j, porch + 0.54, f + side * 2.35, 0.166, 0.182, 0.141, cream)
        for (const [r, l, c] of [
          [0.94, 2.226, cream],
          [0.735, 2.31, iron],
        ])
          b.cyl(x, porch + 1.58, f + side * l, r, 0.129, c, 'plain', 0, Math.PI / 2)
      }
      for (const i of [0, 1, 2])
        b.box(
          x,
          0.042 + i * 0.094,
          f + side * (2.82 - i * 0.278),
          sw + 0.18,
          0.093,
          0.68,
          i === 2 ? cream : stone,
        )
      for (let i = 0; i < col; i++) {
        const a = x + (i / (col - 1) - 0.5) * (sw - 1.6)
        for (const [y, diam] of [
          [0.71, 0.785],
          [0.816, 0.683],
          [porch - 0.682, 0.81],
        ]) {
          b.cyl(a, y, f + side * 1.35, diam, 0.12, cream)
        }
      }
      b.box(x, 0.14, f + side * 1.15, sw, 0.24, 2.7, stone)
      b.box(x, porch, f + side * 1, sw, 1.27, 2.6, cream)
      b.box(x, porch + 0.7, f + side * 1, sw + 0.45, 0.24, 2.8, stone)
      const museum = name === 'Gorgas House Museum'
      if (!house || museum || x === 10 || x === 95)
        sign(
          name,
          x,
          porch,
          f + side * 2.33,
          Math.min(sw - 0.3, 14),
          1.16,
          rot,
          museum ? '#22463e' : '#692636',
        )
      if (museum) {
        sign('Est. 1829', x, 3.56, f + side * 0.42, 2.9, 0.48, rot, '#22463e')
        b.box(x - w * 0.33, h + 1, z, 1, 3, 1.5, 0xd8cac2, 'brick')
        for (const k of [-1, 1]) b.box(x + k * w * 0.33, h + 2.55, z, 1.24, 0.2, 1.7, cream)
      }
      if (name === 'Smith Hall')
        sign('Alabama Museum of Natural History', x, 3.62, f + side * 0.42, 10.2, 0.68, rot, '#22463e')
      if (kind === 'center' && !o.plan.stairs)
        b.box(x, (h + 4.4) / 2, z, w * 0.34, h - 4.6, d + 0.6, 0xddddee, 'glass')
    }
  }
  function tower({ x, z, h, w }) {
    // Keep the belfry at a fixed size and extend the shaft to the tour's tower height.
    const lift = h - 27,
      face = w / 2 + 0.042
    for (const [y, w, h, c] of [
      [19.8, 5.84, 0.4, cream],
      [20.5, 6.16, 0.7, stone],
      [25.65, 5.85, 0.48, cream],
      [26.15, 6.2, 0.36, stone],
      [26.6, 5.7, 0.6, cream],
    ])
      b.box(x, y + lift, z, w, h, w, c)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        b.box(x + s * 2.15, 23 + lift, z + t * 2.15, 1.02, 4.8, 1.02, cream)
        b.box(x + s * 2.16, 24.9 + lift, z + t * 2.16, 1.42, 0.82, 1.42, stone)
      }
    }
    // Arched stone belfry, bronze bell, trim and the recessed entrance.
    const arch = new T.Shape()
    arch.moveTo(-1.704, 0)
    arch.lineTo(-1.704, 1.92)
    arch.lineTo(1.704, 1.92)
    arch.lineTo(1.704, 0)
    arch.absarc(0, 0, 1.704, 0, Math.PI, false)
    const geometry = new T.ExtrudeGeometry(arch, {
      depth: 0.47,
      bevelThickness: 0.024,
      bevelSize: 0.027,
      curveSegments: 20,
    })
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      b.add(
        geometry,
        x + Math.sin(a) * 2.153,
        23.58 + lift,
        z + Math.cos(a) * 2.153,
        1,
        1,
        1,
        cream,
        'plain',
        a,
      )
      for (let j = -4; j <= 4; j++) {
        const u = j * 0.57
        fine.box(
          x + Math.sin(a) * 2.838 + Math.cos(a) * u,
          25.957 + lift,
          z + Math.cos(a) * 2.838 - Math.sin(a) * u,
          0.239,
          0.25,
          0.31,
          stone,
          'plain',
          a,
        )
      }
      const px = x + face * Math.sin(a),
        pz = z + face * Math.cos(a)
      for (let y = 8; y < h - 9; y += 4) {
        b.box(px, y, pz, 0.4, 1.9, 0.08, iron, 'plain', a)
        for (const side of [-1, 1]) {
          fine.box(
            px + Math.cos(a) * side * 0.24,
            y,
            pz - Math.sin(a) * side * 0.24,
            0.066,
            2,
            0.132,
            stone,
            'plain',
            a,
          )
          fine.box(px, y + side * 0.986, pz, 0.59, 0.11, 0.173, stone, 'plain', a)
        }
      }
      for (const side of [-1, 1]) {
        const sx = px + Math.cos(a) * side * 1.042,
          sz = pz - Math.sin(a) * side * 1.042
        b.box(sx, 3.77, sz, 0.281, 2.729, 0.29, cream, 'plain', a)
        b.box(sx, 5.136, sz, 0.41, 0.193, 0.45, stone, 'plain', a)
      }
    }
    b.profile(
      x,
      22.01 + lift,
      z,
      [
        [0, 0],
        [1.03, 0],
        [1.06, 0.17],
        [0.84, 0.331],
        [0.612, 0.81],
        [0.546, 1.46],
        [0.402, 1.63],
        [0, 1.75],
      ],
      1,
      1,
      1,
      0xb18859,
      'iron',
      0,
      0,
      0,
      54,
    )
    b.cyl(x, 24.53 + lift, z, 0.152, 2.1, iron, 'iron')
    b.box(x, 25.24 + lift, z, 3.81, 0.239, 0.304, iron, 'iron')
    b.box(x, 5.822, z, w + 0.24, 0.155, w + 0.24, cream)
    for (const [y, w] of [
      [19.36, 5.82],
      [21.03, 5.78],
      [26.87, 5.92],
    ])
      b.box(x, y + lift, z, w, 0.15, w, cream)

    sign('Denny Chimes', x, 5.36, z + face + 0.16, 4.4, 0.73)
  }
  function stadium({ x, z, w, d, h, name }) {
    for (let j = 0; j < 4; j++)
      for (const s of [-1, 1]) {
        for (const v of [0, 0.88]) {
          const c = v ? iron : cream
          b.box(x, 15 + j * 2 + v, z + s * (d / 2 + j * 0.28), w + j * 0.68, 0.84, 1.08, c)
          b.box(x + s * (w / 2 + j * 0.28), 15 + j * 2 + v, z, 1.08, 0.84, d + j * 0.68, c)
        }
      }
    for (const s of [-1, 1])
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue
        b.box(x + i * 4, 10, z + (s * d) / 2, 1.3, 20, 3.8, stone)
        b.box(x + (s * w) / 2, 10, z + i * 4, 3, 20, 1.3, stone)
        b.box(x + i * 4, 4, z + s * (d / 2 + 0.14), 2.7, 7, 0.4, 0x26232b)
        b.box(x + i * 4, 11, z + s * (d / 2 + 0.14), 1.7, 5, 0.4, red)
      }
    for (const a of [-1, 1])
      for (const c of [-1, 1]) {
        const xx = x + a * (w / 2 - 2.2),
          zz = z + c * (d / 2 - 2)
        b.cyl(xx, 11, zz, 8, 22, 0xffebdd, 'brick')
        for (let j = 0; j < 4; j++) b.cyl(xx, 5 + j * 5.5, zz, 8.3, 0.55, cream)
        b.cyl(xx, 24, zz, 0.2, 7, iron)
        b.box(xx + 1.55, 26, zz, 3, 1.8, 0.2, red)
      }
    for (const side of [-1, 1]) {
      for (let i = -4; i <= 4; i++) {
        if (i === 0) continue
        const px = x + i * 4,
          pz = z + side * (d / 2 + 0.55)
        fine.box(px, 4.61, pz, 2.49, 3.54, 0.145, 0x8f8573, 'glass')
        for (let k = -2; k < 3; k++) fine.box(px + k * 0.474, 1.89, pz, 0.049, 3.74, 0.196, 0x9d9d89, 'iron')
        for (const y of [7.39, 14.38]) b.box(px, y, pz, 4, 0.28, 1.55, cream)
        for (const dy of [-1, 1]) fine.box(px, 11 + dy * 1.87, pz, 1.786, 0.173, 0.139, cream)
      }
      for (let i = -9; i <= 9; i++) {
        fine.box(x + i * 2, 22.1, z + side * 24.2, 0.066, 1.23, 0.08, iron)
        fine.box(x + side * 25, 22.1, z + i * 2, 0.066, 1.23, 0.08, iron)
      }
      b.box(x, 22.72, z + side * 24.2, 38, 0.061, 0.119, iron)
      b.box(x + side * 25, 22.72, z, 0.119, 0.061, 38, iron)
    }
    b.box(x, 22, z - 21, 32, 6, 3, 0x363340)
    sign(name, x, 22, z - 22.6, 31, 4, Math.PI)
    for (const s of [-1, 1])
      for (let i = -1; i <= 1; i++) {
        b.box(x + s * 21, 23, z + i * 14, 0.25, 11, 0.25, iron)
        b.box(x + s * 21, 28, z + i * 14, 6, 2, 0.47, cream)
        for (let j = 0; j < 6; j++)
          b.box(x + s * 21 + j - 2.5, 28, z + i * 14 - 0.3, 0.82, 1.6, 0.26, 0xfffbdc)
      }
  }
  function coliseum({ x, z, w, d, h, name, plan }) {
    // Folded roof and the two glazed entry halls distinguish Coleman from the open stadium.
    const roof = new T.Shape()
    roof.moveTo(-w / 2, 0)
    for (let u = -w / 2; u < w / 2; u += 3) {
      roof.lineTo(u + 1.5, 1.12)
      roof.lineTo(u + 3, 0)
      for (const side of [-1, 1])
        b.box(
          x + u + 1.5 + side * 0.75,
          h + 0.56,
          z,
          1.92,
          0.2,
          d + 2.6,
          0xd2cabb,
          'roof',
          0,
          0,
          -side * Math.atan2(1.12, 1.5),
        )
    }
    roof.closePath()
    const gable = new T.ExtrudeGeometry(roof, { depth: d, bevelEnabled: false })
    b.add(gable, x, h - 0.02, z - d / 2, 1, 1, 1, cream)
    for (const s of [-1, 1]) {
      const edge = z + (s * d) / 2,
        rot = s > 0 ? 0 : Math.PI
      for (let j = -6; j <= 6; j++) {
        const u = x + j * 3
        b.box(u, 10, edge + s * 0.06, 2.86, 8, 0.16, 0xfaf6ec, 'glass')
        b.box(u, 10, edge + s * 0.25, 0.27, 9.9, 0.5, cream)
      }
      b.box(x, h - 0.55, edge, w + 0.4, 0.8, 0.8, iron)
      b.box(x, 5.05, edge, w + 0.25, 1.98, 1.24, red)
      b.box(x, 3.9, edge + s, 19, 0.32, 3.4, cream)
      b.box(x, 3.68, edge + s * 2.4, 17.6, 0.08, 0.28, cream, 'lamp')
      sign(name, x, 5.09, edge + s * 0.8, 17.6, 1.8, rot)
      for (const k of [-1, 1]) {
        b.box(x + k * plan.entry, 1.65, edge, 0.16, 3.3, 0.6, iron)
        for (let j = 0; j < 4; j++)
          b.box(x + k * (3.8 + 1.48 * j), 1.8, edge + s * 0.08, 1.38, 3.35, 0.17, 0xfefbea, 'glass')
      }
      for (let j = -5; j <= 5; j++) {
        b.box(x + (s * w) / 2, 9.9, z + 3 * j, 0.18, 6.8, 2.75, 0xd5d8ea, 'glass')
        b.box(x + (s * w) / 2, 9.9, z + 3 * j + 1.5, 0.65, 8.9, 0.3, cream)
      }
      b.box(x + (s * w) / 2, 5.05, z, 0.86, 1.98, d, red)
    }
    const map = texture(2048, 1152, paintCourt)
    map.anisotropy = 8
    const court = new T.Mesh(
      new T.PlaneGeometry(30, 17),
      new T.MeshStandardMaterial({ map, roughness: 0.43 }),
    )
    court.rotation.x = -Math.PI / 2
    court.position.set(x, 0.065, z)
    court.receiveShadow = true
    scene.add(court)
    const inside = new Batch()
    inside.box(x, 0.032, z, w - 0.6, 0.04, d - 0.6, 0xd6cabb, 'concrete')
    inside.box(x, 10.92, z, w - 0.6, 0.18, d - 0.6, iron)
    for (let j = -6; j <= 6; j++) inside.box(x + 3 * j, 10.6, z, 0.22, 0.6, d - 0.6, stone)
    for (const s of [-1, 1]) {
      for (const y of [4.1, 5.98]) {
        inside.box(x, y, z + s * (d / 2 - 0.62), w - 0.8, 0.08, 0.09, cream)
        inside.box(x + s * (w / 2 - 0.45), y, z, 0.09, 0.08, d - 1.2, cream)
      }
      sign(s > 0 ? 'South gate' : 'North gate', x, 5, z + s * (d / 2 - 0.8), 5.5, 0.95, s < 0 ? 0 : Math.PI)
    }
    for (const [px, pz, y] of plan.lights) {
      inside.cyl(px, (y + 11) / 2, pz, 0.06, 11 - y, iron)
      inside.cyl(px, y + 0.22, pz, 1.18, 0.36, iron)
      inside.cyl(px, y, pz, 1.1, 0.1, cream, 'lamp')
    }
    for (const { type, x: a, z: c, w, d, base, h, dir } of plan.parts) {
      if (type === 'bleacher') {
        inside.box(a, (h - 0.63) / 2, c, w, h - 0.63, d, stone, 'concrete')
        for (let i = -10; i <= 10; i++) {
          if (!i) continue
          const seat = a + i * 0.64
          inside.box(seat, h - 0.54, c, 0.57, 0.16, 0.61, 0x7e152d)
          inside.box(seat, h - 0.25, c + dir * 0.25, 0.57, 0.5, 0.12, red)
        }
      } else if (type === 'stanchion') {
        inside.box(a, h / 2, c, w, h, d, red)
        inside.box(a - dir * 1.55, h - 0.2, c, 2, 0.31, 0.52, iron)
      } else if (type === 'backboard') {
        inside.box(a, (h + base) / 2, c, w, h - base, d, cream)
        for (const k of [-1, 1]) {
          inside.box(a - dir * 0.07, 3.3, c + k * 0.3, 0.025, 0.5, 0.045, red)
          inside.box(a - dir * 0.07, 3.3 + k * 0.23, c, 0.025, 0.045, 0.6, red)
        }
        const rim = a - dir * 0.31
        inside.add(
          new T.TorusGeometry(0.236, 0.027, 6, 24),
          rim,
          3.05,
          c,
          1,
          1,
          1,
          0xff632e,
          'plain',
          0,
          Math.PI / 2,
        )
        for (let j = 0; j < 10; j++) {
          const angle = (j * Math.PI) / 5
          inside.cyl(
            rim + 0.2 * Math.sin(angle),
            2.86,
            c + 0.2 * Math.cos(angle),
            0.012,
            0.4,
            cream,
            'plain',
            angle,
            0.2,
          )
        }
      } else if (type === 'scoreboard') {
        inside.box(a, (base + h) / 2, c, w, h - base, d, iron)
        inside.box(a, base, c, w + 0.08, 0.18, d + 0.08, red)
        for (const s of [-1, 1]) {
          inside.cyl(a + s, (11 + h) / 2, c, 0.16, 11 - h, iron)
          const face = a + (s * w) / 2
          inside.box(face, 8, c, 0.05, 1.48, 1.48, cream, 'plain', 0, Math.PI / 4)
          inside.box(face + s * 0.03, 8, c, 0.06, 1.22, 1.22, red, 'plain', 0, Math.PI / 4)
          sign('Crimson Front', a, 8, c + s * (d / 2 + 0.18), 4.5, 1.34, s > 0 ? 0 : Math.PI)
        }
      }
    }
    inside.build(scene, mat, false)
  }
  for (const o of blocks) {
    const { x, z, w, d, h } = o
    switch (o.kind) {
      case 'tree':
        grove.tree(b, x, z)
        break
      case 'hedge':
        b.box(x, h / 2, z, w, h, d, 0x55672b, 'grass')
        grove.hedge(x, h, z, w, d)
        break
      case 'cover': {
        const tall = h > 2
        for (const side of [-1, 1]) {
          for (const i of [-1, 1]) {
            fine.box(
              x + side * w * 0.472,
              h * 0.5,
              z + i * d * 0.467,
              0.172,
              h + 0.059,
              0.151,
              0x414540,
              'iron',
            )
            fine.box(x + side * w * 0.486, h * 0.831, z + i * d * 0.352, 0.101, 0.23, 0.203, 0xa28a5e, 'iron')
          }
          if (tall) {
            for (const r of [0.21, 0.43, 0.65, 0.87]) {
              fine.box(x, h * r, z + side * d * 0.506, w - 0.35, 0.048, 0.115, 0x3a4644, 'iron')
              fine.box(x + side * w * 0.506, h * r, z, 0.115, 0.048, d - 0.35, 0x3a4644, 'iron')
            }
          }
          fine.box(
            x,
            h * 0.651,
            z + side * (d * 0.5 + 0.034),
            0.378,
            0.179,
            0.068,
            tall ? 0xe1ab45 : 0x2e2e32,
            'iron',
          )
        }
        b.box(x, h / 2, z, w, h, d, tall ? 0x555c54 : 0xc5bfaf, tall ? 'plain' : 'concrete')
        for (let y of [0.1, h - 0.15]) b.box(x, y, z, w + 0.08, 0.15, d + 0.08, tall ? 0x29313a : 0xa19e92)
        for (let f of [-0.34, 0.34]) {
          b.box(x + f * w, h / 2, z, 0.13, h + 0.04, d + 0.1, tall ? 0x262e37 : red)
          b.box(x, h / 2, z + f * d, w + 0.1, h + 0.04, 0.13, tall ? 0x262e37 : red)
        }
        break
      }
      case 'chimes':
        tower(o)
        break
      case 'stadium':
        stadium(o)
        break
      case 'coliseum':
        coliseum(o)
        break
      default:
        building(o)
    }
  }
  for (const dir of [-1, 1]) {
    b.box(0, 1.4, Z * dir, X * 2, 2.8, 0.36, 0xdfc2ab, 'brick')
    b.box(X * dir, 1.4, 0, 0.36, 2.8, Z * 2, 0xdfc2ab, 'brick')
    for (let x = -X; x < X; x += 10) grove.tree(b, x, (Z + 7) * dir)
    for (let z = -Z; z < Z; z += 10) grove.tree(b, (X + 8) * dir, z)
  }
  for (let j = -1; j <= 1; j += 2)
    for (let x = -145; x < 156; x += 18) {
      const z = 16 + j * 6.5
      if (!free(x, z, 1) || crossings.some(([t, , width]) => Math.abs(x - t) <= width / 2)) continue
      b.cyl(x, 2.65, z, 0.14, 5.3, iron)
      b.cyl(x, 0.51, z, 0.34, 1, iron)
      b.cyl(x, 5.42, z, 0.42, 0.74, 0xffefc1, 'lamp')
      for (const a of [-1, 1])
        for (const d of [-1, 1]) b.cyl(x + a * 0.16, 5.42, z + d * 0.16, 0.036, 0.78, iron)
      b.add(new T.ConeGeometry(0.32, 0.37, 8), x, 6.11, z, 1, 1, 1, iron)
      b.cyl(x, 6.32, z, 0.086, 0.25, iron)
      b.cyl(x, 5.86, z, 0.64, 0.18, iron)
      b.box(x, 4.81, z + j * 0.77, 0.09, 0.07, 1.62, iron)
      b.box(x, 3.58, z + j * 0.77, 0.05, 2.36, 1.26, red)
      for (const k of [-1, 1]) {
        b.box(x, 3.89, z + j * 0.77 + k * 0.168, 0.064, 0.84, 0.085, cream, 'plain', 0, k * 0.39)
        b.box(x, 3.59, z + j * 0.77 + k * 0.14, 0.064, 0.45, 0.084, cream, 'plain', 0, k * 0.39)
      }
      for (let d of [0, 0.21]) b.box(x, 2.7 + d, z + j * 0.77, 0.07, 0.1, 1.26, cream)
    }
  b.build(scene, mat)
  fine.build(scene, mat, false)
  const flags = zones.map(({ x, z, id }) => {
    const m = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
    const ring = new T.Mesh(new T.RingGeometry(REACH - 0.12, REACH, 80), m)
    const unit = new Batch(true)
    unit.cyl(x, 0.115, z, 1.77, 0.136, 0x353942, 'iron')
    unit.cyl(x, 0.21, z, 1.38, 0.114, 0xa59c84, 'iron')
    unit.cyl(x, 0.49, z, 0.69, 0.55, 0x232832, 'iron')
    unit.cyl(x, 0.786, z, 0.83, 0.122, 0xeeeabd, 'iron')
    unit.box(x, 1.17, z, 1.12, 0.85, 0.63, 0x242632, 'iron')
    unit.box(x, 1.17, z, 0.976, 0.664, 0.677, 0x667479, 'glass')
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 2; i++)
        unit.box(x + i * 0.157, 0.83, z + side * 0.39, 0.125, 0.038, 0.1, i === 0 ? 0xdf2946 : cream, 'iron')
      for (let j = 0; j < 4; j++)
        unit.box(x + side * 0.564, 1.02 + j * 0.09, z, 0.024, 0.034, 0.323, 0xbdb5a0, 'iron')
      sign(id + '  /  LINK', x, 1.38, z + side * 0.405, 0.89, 0.24, side === 1 ? 0 : Math.PI, '#101923')
    }
    unit.build(scene, mat, false)
    for (const side of [-1, 1]) {
      const screen = new T.Mesh(new T.BoxGeometry(0.82, 0.108, 0.042), m)
      screen.position.set(x, 1.063, z + side * 0.36)
      scene.add(screen)
    }
    const band = new T.Mesh(new T.CylinderGeometry(0.43, 0.43, 0.057, 48), m)
    band.position.set(x, 0.68, z)
    scene.add(band)

    ring.rotation.x = -Math.PI / 2
    // The stadium's raised turf and field markings sit above the outdoor pavement.
    ring.position.set(x, indoors(x, z)?.kind === 'stadium' ? 0.125 : 0.07, z)
    scene.add(ring)
    const pole = new T.Mesh(new T.CylinderGeometry(0.052, 0.082, 5), mat.plain.clone())
    pole.material.vertexColors = false
    pole.material.color.set(iron)
    pole.position.set(x, 2.5, z)
    scene.add(pole)
    const cloth = texture(512, 320, (g, w, h) => {
      g.fillStyle = '#fff'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#47484b'
      g.lineWidth = 6
      g.beginPath()
      g.moveTo(256, 29)
      g.lineTo(393, 160)
      g.lineTo(256, 291)
      g.lineTo(119, 160)
      g.closePath()
      g.stroke()
      g.fillStyle = '#373934'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = 'bold 159px Arial'
      g.fillText(id, 256, 173)
      g.fillRect(9, 0, 7, h)
      g.fillRect(w - 17, 0, 6, h)
    })
    const flag = new T.Mesh(
      new T.PlaneGeometry(2.3, 1.4, 24, 4),
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        map: cloth,
        roughness: 0.92,
        emissiveMap: cloth,
        emissive: 0x777165,
        emissiveIntensity: 0.78,
      }),
    )

    // Print the objective letter facing outward on each side of the cloth.
    flag.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          T.ShaderChunk.map_fragment.replace('vMapUv', '(gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y))'),
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= sampledDiffuseColor.rgb;')
    }
    flag.rotation.y = -0.89
    flag.position.set(x + 1.15 * Math.cos(0.89), 4.25, z + 1.15 * Math.sin(0.89))
    scene.add(flag)
    return { m, flag }
  })
  return { ...lighting, flags, roomLights, breeze: grove.build() }
}
