import * as T from './three.module.js'
import { Batch } from './batch.js'
import { loftInterior } from './loft-art.js'
import { at } from './district.js'
import { rng } from './random.js'
import { plans } from './plans.js'
const limestone = 0xebdfc8,
  trim = 0xfcf5e7,
  iron = 0x393533,
  mahogany = 0x6a3927
const pane = new T.PlaneGeometry()
const column = new T.CylinderGeometry(0.438, 0.5, 1, 12)
const names = new Map([
  ['Presidents Hall', 'Presidents Hall'],
  ['Gorgas House', 'Gorgas House Museum'],
])
const stories = {
  'Carmichael Hall': 3,
  'Tuomey Hall': 2,
  'Oliver-Barnard Hall': 2,
  'Alston Hall': 4,
  'Little Round House': 1,
  'Honors Hall': 3,
  'Doster Hall': 3,
  'Gallalee Hall': 3,
  'Rose Administration Building': 4,
  'Farrah Hall': 3,
  'McLure Education Library': 3,
  'English Building': 3,
  'Clark Hall': 3,
}
function tools(b, frame) {
  const { yaw } = frame
  function box(u, y, v, w, h, d, color, material = 'plain', tilt = 0) {
    const [x, z] = at(frame, u, v)
    b.box(x, y, z, w, h, d, color, material, yaw, 0, tilt)
  }
  function shaft(u, y, v, w, h, color, material = 'plain') {
    const [x, z] = at(frame, u, v)
    b.add(column, x, y, z, w, h, w, color, material, yaw)
  }
  return { box, shaft }
}
// A single atlas holds the freestanding cast signs and bronze lobby lettering.
function signmaker(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 4096
  const g = canvas.getContext('2d')
  const material = new T.MeshStandardMaterial({ roughness: 0.58, metalness: 0.15 })
  const pos = [],
    uv = [],
    indices = []
  const signs = new Map()
  function sign(title, frame, u, y, v, w, h, heading) {
    if (!title) return
    const label = names.get(title) || title
    const key = heading ? heading + '/' + label : label
    if (!signs.has(key)) {
      const i = signs.size,
        l = (i % 4) * 512,
        t = Math.floor(i / 4) * 96
      if (t + 96 > 4096) return
      signs.set(key, [l, t])
      g.fillStyle = heading ? '#37202a' : '#312a22'
      g.fillRect(l, t, 512, 96)
      g.strokeStyle = '#c8a56a'
      g.lineWidth = 2
      g.strokeRect(l + 5, t + 5, 502, 86)
      g.fillStyle = '#ebd6a6'
      g.textAlign = 'center'
      g.font = '16px Georgia, serif'
      g.fillText(
        heading ||
          (/Hall$|Library$|Museum$|Stadium$|Mansion$/.test(label)
            ? 'T H E   U N I V E R S I T Y   O F   A L A B A M A'
            : 'T U S C A L O O S A   ·   A L A B A M A'),
        l + 256,
        t + 30,
        446,
      )
      g.font = 'bold 36px Georgia, serif'
      g.fillText(label.toUpperCase(), l + 256, t + 72, 474)
    }
    const [l, t] = signs.get(key),
      base = pos.length / 3
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const [x, z] = at(frame, u + w * (a - 0.5), v)
      pos.push(x, y + (b - 0.5) * h, z)
      uv.push((l + 1 + a * 510) / 2048, 1 - (t + 95 - 94 * b) / 4096)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  function finish() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 8
    material.map = tex
    const mesh = new T.Mesh(geometry, material)
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  return { sign, finish }
}
function roofShape(b, h, batch, tone) {
  const contour = b.pts.map(([x, z]) => new T.Vector2(x, -z))
  const shape = new T.Shape(contour)
  for (const hole of b.holes || []) shape.holes.push(new T.Path(hole.map(([x, z]) => new T.Vector2(x, -z))))
  const g = new T.ShapeGeometry(shape)
  const attr = g.attributes.uv
  for (let j = 0; j < attr.count; j++) attr.setXY(j, attr.getX(j) / 4, attr.getY(j) / 4)
  batch.add(g, 0, h, 0, 1, 1, 1, tone, 'plain', 0, -Math.PI / 2)
}
function portico(b, e, h) {
  const { box, shaft } = tools(b, e)
  const { w, d, columns } = e.portico
  const top = Math.min(h - 0.7, 9.3)
  box(0, e.rise ? 0.06 : -0.03, 1, w + 0.34, 0.1, 2.6, limestone, 'concrete')
  for (const u of columns) {
    shaft(u, top / 2, d, 0.58, top - 0.4, trim)
    for (const [y, t, s] of [
      [0.19, 0.2, 0.82],
      [0.35, 0.15, 0.68],
      [top - 0.4, 0.22, 0.69],
      [top - 0.22, 0.15, 0.87],
    ])
      box(u, y, d, s, t, s, limestone)
  }
  box(0, top, 1.17, w + 0.3, 0.48, 2.65, trim)
  box(0, top + 0.38, 1.17, w + 0.65, 0.19, 2.92, limestone)
  for (let u = -w / 2 + 0.1; u < w / 2; u += 0.38) box(u, top + 0.22, 2.57, 0.2, 0.14, 0.21, trim)
  const height = Math.min(1.9, w * 0.21),
    rise = Math.atan2(height, w * 0.5)
  const tri = new T.Shape()
  tri.moveTo(-w / 2, 0)
  tri.lineTo(w / 2, 0)
  tri.lineTo(0, height)
  tri.closePath()
  const [x, z] = at(e, 0, 2.49)
  b.add(new T.ShapeGeometry(tri), x, top + 0.41, z, 1, 1, 1, limestone, 'plain', e.yaw)
  for (const side of [-1, 1]) {
    box(
      side * w * 0.25,
      top + 0.5 + height / 2,
      1.23,
      Math.hypot(w / 2, height) + 0.57,
      0.17,
      2.91,
      trim,
      'plain',
      -side * rise,
    )
    box(
      side * w * 0.25,
      top + 0.62 + height / 2,
      1.23,
      Math.hypot(w / 2, height) + 0.56,
      0.085,
      2.97,
      0x706a63,
      'iron',
      -side * rise,
    )
  }
}
function vestibule(b, e, sign, custom) {
  const { box, shaft } = tools(b, e)
  const d = e.depth,
    half = e.width / 2,
    y = e.rise || 0
  if (!custom) {
    box(0, y - 0.04, -d * 0.5, e.width + 0.3, 0.08, d + 0.38, 0xefe7dc, 'tile')
    box(0, y + 3.22, -d * 0.5, e.width + 0.2, 0.14, d, 0xf3e4d1)
    box(0, y + 1.6, -d, e.width + 0.1, 3.28, 0.2, 0xd7c09b)
    for (const s of [-1, 1]) {
      box(s * (half + 0.056), y + 1.59, -d * 0.5, 0.15, 3.19, d, 0xf4e0c2)
      box(s * (half - 0.02), y + 0.47, -d * 0.5, 0.065, 0.94, d, 0x76442f, 'timber')
      box(s * (half - 0.04), y + 0.97, -d * 0.5, 0.085, 0.066, d, 0x5d3521)
      box(s * (half - 0.064), y + 1.53, 0, 0.15, 3.07, 0.37, trim)
      box(s * (half - 0.04), y + 1.45, 0.04, 0.055, 2.93, 0.26, iron, 'iron')
      box(s * half * 0.5, y + 1.13, -d + 0.11, half * 0.92, 2.26, 0.17, 0x72422e, 'timber')
      box(s * half * 0.5, y + 1.62, -d + 0.21, half * 0.63, 0.76, 0.047, 0x47525a, 'glass')
      shaft(s * 0.11, y + 0.94, -d + 0.25, 0.042, 0.43, 0xe6bc6b, 'iron')
    }
    box(0, y + 2.91, 0.04, e.width, 0.25, 0.13, 0x909ea0, 'glass')
    box(0, y + 3.06, 0.11, e.width + 0.33, 0.16, 0.36, trim)
    box(0, y + 0.006, -0.8, e.width * 0.84, 0.012, 1.23, 0x702131)
    box(0, y + 0.012, -0.8, e.width * 0.78, 0.013, 1.11, 0x481b21)
    box(0, 0.035, 0.27, e.width + 0.3, 0.08, 0.75, limestone, 'concrete')
    for (let z = 1; z < d; z += 2.24) {
      box(0, y + 3.12, -z, 0.58, 0.1, 0.58, 0x75451e, 'iron')
      box(0, y + 3.052, -z, 0.46, 0.05, 0.46, 0xffe3a2, 'lamp')
    }
    if (d > 4) {
      for (const side of [-1, 1]) {
        const x = side * (half - 0.14)
        box(x, y + 1.72, -2.5, 0.065, 1.04, 1.65, 0x624125)
        box(x - side * 0.05, y + 1.72, -2.5, 0.045, 0.92, 1.53, 0xe6d5b7)
        box(x - side * 0.075, y + 1.72, -2.5, 0.022, 0.74, 1.36, 0x672131)
        for (let j = 0; j < 6; j++)
          box(x - side * 0.09, y + 1.54 + j * 0.07, -2.5, 0.012, 0.014, 1.08 - j * 0.057, limestone)
      }
    }
  }
  if (e.name) {
    const w = Math.min(2.08, e.width * 0.85)
    if (!custom) sign(e.name, e, 0, y + 2.66, -d + 0.19, w, 0.41)
    const [px, pz] = e.plaque
    box(px, 0.095, pz, 2.62, 0.18, 0.65, 0xbaa785, 'concrete')
    box(px, 0.63, pz, 2.34, 1, 0.38, 0xdebca0, 'brick')
    box(px, 1.17, pz, 2.53, 0.115, 0.54, trim)
    box(px, 0.73, pz + 0.21, 2.12, 0.51, 0.075, iron, 'iron')
    sign(e.name, e, px, 0.73, pz + 0.255, 2.07, 0.465)
  }
}
// Bake each block into material groups. Window sashes and glass stay visible
// far away. Small masonry features, sconces and furnishings fade out earlier.
export function architecture(scene, mat, data, plan) {
  const { sign, finish } = signmaker(scene),
    random = rng(1831)
  const tiles = new Map(),
    visible = []
  for (const b of data.buildings) {
    const key = Math.floor(b.x / 83) + Math.floor(b.z / 83) * 32
    if (!tiles.has(key)) tiles.set(key, [new Batch(), new Batch()])
    const [shell, detail] = tiles.get(key),
      e = b.entry
    if (e) vestibule(detail, e, sign, b.special || b.plan?.stairs)
    if (b.plan?.stairs) loftInterior(detail, b.plan, e, sign)
    if (b.special) continue
    const small = Math.min(b.r - b.l, b.b - b.t) < 10
    const residential = ['terrace', 'house', 'apartments', 'residential'].includes(b.kind)
    const floors = Math.min(9, stories[b.name] || b.levels || (small ? 1 : residential ? 2 : 3))
    const h = Math.max(3.85, b.height || floors * (residential ? 3.33 : 4.22) + 0.71)
    const fh = (h - 0.66) / floors,
      centered = hypot(b.x, b.z + 97) < 262
    const wallType = b.id % 4 === 0 ? 'heritage' : 'brick'
    const brick = [0xefd0bf, 0xd9b9af, 0xffdfc7, 0xffeee2, 0xc6b5a7][Math.abs(b.id) % 5]
    const stone = b.name === 'Rose Administration Building' || b.name === 'Alston Hall'
    const tone = stone ? 0xe6dbc4 : brick
    for (const edge of b.edges) {
      const { box } = tools(shell, edge),
        trimBox = tools(detail, edge).box
      const w = edge.length,
        door = edge === e?.wall
      const wall = (u, y, width, height) =>
        box(u, y, -0.144, width + 0.055, height, 0.31, tone, stone ? 'concrete' : wallType)
      if (door) {
        const left = w * 0.5 + e.offset - e.width * 0.5,
          right = w * 0.5 - e.offset - e.width * 0.5
        wall((left - w) * 0.5, h / 2, left, h)
        wall((w - right) * 0.5, h / 2, right, h)
        wall(e.offset, (h + 3.13) / 2, e.width, h - 3.13)
        if (e.portico) portico(shell, e, h)
        else {
          box(e.offset, 3.17, 0.32, e.width + 0.78, 0.18, 1.12, limestone)
          for (const s of [-1, 1])
            box(e.offset + s * (e.width * 0.5 + 0.22), 1.53, 0.06, 0.28, 3.08, 0.32, limestone)
        }
      } else {
        wall(0, h / 2, w, h)
        box(0, 0.33, 0.017, w + 0.07, 0.62, 0.12, 0xc0b59e, 'concrete')
      }
      if (w < 0.35) continue
      box(0, h - 0.14, 0, w + 0.31, 0.35, 0.46, limestone)
      box(0, h + 0.1, 0, w + 0.56, 0.15, 0.61, 0xb5b0a4)
      if (w < 1.63) continue
      if (centered) {
        trimBox(0, h - 0.53, 0, w + 0.18, 0.13, 0.29, trim)
        if (floors > 1) trimBox(0, fh + 0.025, 0, w + 0.12, 0.21, 0.22, limestone)
      }
      const bays = Math.max(1, Math.round((w - 0.34) / (residential ? 3.3 : 3.12)))
      const ww = Math.min((w / bays) * 0.58, residential ? 1.11 : 1.42),
        wh = Math.min(2.48, fh * 0.59)
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays - 0.5) * w
        for (let floor = 0; floor < floors; floor++) {
          const y = (floor + 0.538) * fh + 0.12
          if (door && !floor && Math.abs(u - e.offset) < e.width / 2 + ww * 0.5 + 0.44) continue
          const [x, z] = at(edge, u, 0.038)
          const shade = random()
          shell.add(
            pane,
            x,
            y,
            z,
            ww,
            wh,
            1,
            shade < 0.15 ? 0xeebb86 : shade < 0.52 ? 0x96adbd : 0xced7db,
            'glass',
            edge.yaw,
          )
          if (centered || door) {
            trimBox(u, y - wh * 0.5 - 0.04, 0.083, ww + 0.24, 0.125, 0.24, limestone)
            trimBox(u, y + wh * 0.5 + 0.046, 0.036, ww + 0.18, 0.174, 0.165, trim)
            if (centered) {
              for (const side of [-1, 1]) trimBox(u + side * ww * 0.5, y, 0.052, 0.058, wh, 0.093, 0xdccfbb)
              trimBox(u, y, 0.057, ww, 0.068, 0.066, 0xc0b699)
            }
          }
        }
      }
    }
    roofShape(b, h + 0.03, shell, 0x70685b)
    if (
      small ||
      residential ||
      [
        'Tuomey Hall',
        'Oliver-Barnard Hall',
        'Carmichael Hall',
        'Clark Hall',
        'Garland Hall',
        'Presidents Hall',
        'Bidgood Hall',
        'Lloyd Hall',
        'Autherine Lucy Hall',
      ].includes(b.name)
    ) {
      const cx = b.x,
        cz = b.z,
        top = h + Math.min(5.1, (b.r - b.l) * 0.21, (b.b - b.t) * 0.24)
      const roof = new T.BufferGeometry(),
        pos = [],
        norm = [],
        uv = []
      for (let i = 0; i < b.pts.length; i++) {
        const [x, z] = b.pts[i],
          [a, d] = b.pts[(i + 1) % b.pts.length]
        const points = [
          new T.Vector3(x, h + 0.18, z),
          new T.Vector3(a, h + 0.18, d),
          new T.Vector3(cx, top, cz),
        ]
        const n = new T.Vector3()
        T.Triangle.getNormal(...points, n)
        if (n.y < 0) {
          points.reverse()
          n.negate()
        }
        for (const p of points) {
          pos.push(p.x, p.y, p.z)
          norm.push(n.x, n.y, n.z)
          uv.push(p.x / 4, p.z / 4)
        }
      }
      roof.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      roof.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
      roof.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      shell.add(roof, 0, 0, 0, 1, 1, 1, 0xc8c2bf, 'plain')
    }
  }
  for (const [shell, detail] of tiles.values()) {
    shell.build(scene, mat)
    const group = detail.build(scene, mat, false)
    if (group.children.length) visible.push([group, new T.Box3().setFromObject(group)])
  }
  finish()
  const lamps = [0, 1].map(() => {
    const l = new T.PointLight(0xffdcaa, 0, 7)
    scene.add(l)
    return l
  })
  return (pos) => {
    const room = plan.entrance(pos.x, pos.z, 3)
    const loft = plan.building(pos.x, pos.z)?.plan
    for (const [o, box] of visible) o.visible = box.distanceToPoint(pos) < 142
    lamps.forEach((l, i) => {
      if (loft?.stairs) {
        // Keep the fixtures above the occupied floor, with a second light
        // on the stairwell to ease the transition to the upper gallery.
        const { stairs, room: hall } = loft
        const upper = pos.y > stairs.top
        const [x, z] = at(hall, 0, hall.d * (i ? -0.22 : 0.22))
        l.position.set(x, (upper ? loft.roof : loft.ceiling) - 0.29, z)
        if (i && Math.hypot(pos.x - stairs.x, pos.z - stairs.z) < 4)
          l.position.set(stairs.x, loft.roof - 0.42, stairs.z)
        l.intensity = 15
        return
      }
      // The buildings open on every floor light themselves.
      if (!room || plans.some((p) => p.id === room.id)) {
        l.intensity = 0
        return
      }
      const [x, z] = at(room, 0, -(i ? 0.75 : 0.23) * room.depth)
      l.position.set(x, (room.rise || 0) + 2.8, z)
      l.intensity = 8.2
    })
  }
}
const hypot = Math.hypot
