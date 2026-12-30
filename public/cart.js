import * as T from './three.module.js'
import { Batch } from './campus.js'
import { texture, breakup } from './materials.js'
import { joyride } from './rules.js'
import { rng } from './world.js'

// A stretched Joyride golf cart. In model space X is right, Y up and the nose points down -Z.
const white = 0xf4f2ec,
  black = 0x1c1f22,
  coal = 0x2b2e31,
  stone = 0xc3b59d,
  steel = 0xb9bcbd
const PI = Math.PI,
  { smoothstep, clamp } = T.MathUtils,
  vec = (...a) => new T.Vector3(...a)
export const TIRE = 0.31,
  AXLES = [-1.62, 1.52],
  TRACK = 0.735,
  MASS = 0.72 // Height the wreck tumbles about.

// Lettering is stroked from single-line glyphs, so the logo and cart numbers need no font file.
const glyphs = {
  J: 'M48 6V70Q48 94 27 94Q8 94 6 76',
  O: 'M30 6Q55 6 55 30V70Q55 94 30 94Q5 94 5 70V30Q5 6 30 6Z',
  Y: 'M4 10Q7 50 30 54Q53 50 56 10M30 54V94',
  r: 'M8 94V30Q8 8 30 8H50',
  I: 'M10 8V94',
  D: 'M8 8H26Q54 8 54 36V66Q54 94 26 94H8Z',
  E: 'M50 8H26Q8 8 8 26V76Q8 94 26 94H50M8 51H45',
  0: 'M30 6Q54 6 54 30V70Q54 94 30 94Q6 94 6 70V30Q6 6 30 6Z',
  1: 'M14 24L34 8V94',
  2: 'M7 30Q8 8 30 8Q53 8 53 30Q53 44 38 58L7 94H55',
  3: 'M7 24Q11 8 30 8Q52 8 52 28Q52 48 28 48Q55 48 55 71Q55 94 30 94Q10 94 5 78',
  4: 'M41 94V8L5 68H57',
  5: 'M51 8H14L10 47Q19 38 32 38Q55 40 55 66Q55 94 28 94Q12 94 5 82',
  6: 'M50 12Q36 4 24 12Q6 26 6 66Q6 94 30 94Q54 94 54 69Q54 44 30 44Q11 44 6 66',
  7: 'M6 8H54L24 94',
  8: 'M30 7Q50 7 50 27Q50 48 30 48Q10 48 10 27Q10 7 30 7ZM30 48Q55 48 55 71Q55 94 30 94Q5 94 5 71Q5 48 30 48Z',
}
function letters(g, text, x, y, size, weight, color, slant = 0) {
  g.save()
  g.translate(x, y)
  g.transform(size / 100, 0, (-slant * size) / 100, size / 100, slant * size, 0)
  g.lineWidth = weight
  g.lineJoin = g.lineCap = 'round'
  g.strokeStyle = color
  for (const c of text) {
    g.stroke(new Path2D(glyphs[c]))
    g.translate(c === 'I' ? 20 + weight * 1.25 : 60 + weight * 1.1, 0)
  }
  g.restore()
}
// The map-pin badge with its tilted cross.
function pin(g, x, y, r, ink) {
  const drop = (k) => {
    g.beginPath()
    g.arc(x, y, r * k, PI * 0.86, PI * 0.14)
    g.quadraticCurveTo(x + r * k * 0.72, y + r * k * 0.95, x, y + r * (1.02 + k * 0.78))
    g.quadraticCurveTo(x - r * k * 0.72, y + r * k * 0.95, x + r * k * Math.cos(PI * 0.86), y + r * k * 0.43)
    g.fill()
  }
  g.fillStyle = ink
  drop(1)
  g.fillStyle = '#c9cbcb'
  drop(0.83)
  g.fillStyle = ink
  drop(0.74)
  g.fillStyle = '#fbfaf6'
  g.beginPath()
  g.arc(x, y, r * 0.62, 0, PI * 2)
  g.fill()
  g.save()
  g.translate(x, y)
  g.rotate(-0.24)
  g.fillStyle = '#cf1f2e'
  for (let i = 0; i < 4; i++) {
    g.rotate(PI / 2)
    g.beginPath()
    g.moveTo(-r * 0.05, -r * 0.05)
    g.lineTo(-r * 0.13, -r * 0.5)
    g.lineTo(r * 0.13, -r * 0.5)
    g.lineTo(r * 0.05, -r * 0.05)
    g.fill()
  }
  g.restore()
}
// One sheet holds every printed graphic. Areas are pixel rectangles: x, y, width, height.
const SHEET = [1024, 640],
  area = {
    banner: [0, 0, 1024, 164],
    badge: [0, 176, 240, 330],
    code: [252, 176, 172, 214],
    notice: [436, 176, 172, 214],
    lamp: [620, 176, 392, 214],
    number: (i) => [252 + (i % 3) * 250, 402 + Math.floor(i / 3) * 118, 244, 112],
  }
const sheet = texture(...SHEET, (g) => {
  const [, , w, h] = area.banner
  const fade = g.createLinearGradient(0, 0, 0, h)
  fade.addColorStop(0, '#dcdad4')
  fade.addColorStop(0.35, '#f6f4ee')
  fade.addColorStop(1, '#e4e2dc')
  g.fillStyle = fade
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#b9b7b1'
  for (const x of [22, 1002]) for (const y of [20, 144]) g.fillRect(x - 5, y - 5, 10, 10)
  pin(g, 160, 62, 45, '#26282b')
  letters(g, 'JOY', 238, 34, 98, 23, '#d01c2d', 0.06)
  g.fillStyle = '#26282b'
  g.beginPath()
  g.arc(465, 40, 12.5, 0, PI * 2)
  g.fill()
  letters(g, 'rIDE', 486, 34, 98, 16, '#34373b', 0.06)
  pin(g, area.badge[0] + 120, area.badge[1] + 116, 104, '#191b1d')
  // A decorative code sticker. The pattern is noise and does not encode a link.
  const rand = rng(35)
  {
    const [x, y, w, h] = area.code,
      n = 21,
      s = 7
    g.fillStyle = '#f7f6f1'
    g.fillRect(x, y, w, h)
    g.fillStyle = '#17181a'
    const ox = x + (w - n * s) / 2,
      oy = y + 13
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const corner = [
          [0, 0],
          [n - 7, 0],
          [0, n - 7],
        ].find(([a, b]) => i >= a - 1 && i < a + 8 && j >= b - 1 && j < b + 8)
        const d = corner && Math.max(Math.abs(i - corner[0] - 3), Math.abs(j - corner[1] - 3))
        if (corner ? d < 4 && d !== 2 : rand() > 0.52) g.fillRect(ox + i * s, oy + j * s, s, s)
      }
    g.fillRect(x + 24, y + h - 40, w - 48, 9)
    g.fillStyle = '#cf1f2e'
    g.fillRect(x + 44, y + h - 23, w - 88, 8)
  }
  {
    const [x, y, w, h] = area.notice
    g.fillStyle = '#efeee9'
    g.fillRect(x, y, w, h)
    g.fillStyle = '#cf1f2e'
    g.fillRect(x + 14, y + 14, w - 28, 24)
    g.fillStyle = '#5a5c5f'
    for (let i = 0; i < 9; i++) g.fillRect(x + 16, y + 56 + i * 16, (w - 32) * (0.6 + rand() * 0.4), 5)
  }
  {
    // Swept black lamp housing. The amber turn signal sits at its inner end and the tail follows the fender.
    const [x, y] = area.lamp
    g.translate(x, y)
    g.fillStyle = '#141619'
    g.fill(
      new Path2D(
        'M8 176Q2 168 6 156L40 52Q46 34 66 30L352 4Q392 2 378 26Q340 96 256 150Q190 194 92 206Q22 210 8 176Z',
      ),
    )
    g.strokeStyle = '#3a3e42'
    g.lineWidth = 4
    g.stroke(new Path2D('M66 40L346 15'))
    g.fillStyle = '#e2590a'
    g.fill(new Path2D('M22 168L56 60Q60 50 72 48L104 45L62 190Q28 190 22 168Z'))
    g.strokeStyle = '#ffa648'
    g.lineWidth = 3
    for (let i = 0; i < 6; i++) g.stroke(new Path2D(`M${64 + i * 6} ${52}L${26 + i * 6} ${174 + i * 2}`))
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
  joyride.numbers.forEach((n, i) => {
    const [x, y, w] = area.number(i),
      text = String(n)
    letters(g, text, x + w / 2 - text.length * 38 + 2, y + 11, 90, 21, '#c81d2b', 0.12)
  })
})
sheet.anisotropy = 8

// Printed film, wrapped onto a curved panel by casting a grid of rays at it.
const caster = new T.Raycaster()
function touch(panel, from, out) {
  caster.set(from.clone().addScaledVector(out, 0.6), out.clone().negate())
  return caster.intersectObject(panel, true)[0]
}
function decal(b, rect, panel, center, right, up, w, h, nx = 1, ny = 1, flip = false) {
  const g = new T.PlaneGeometry(1, 1, nx, ny),
    { position: p, normal: n, uv } = g.attributes
  const out = right.clone().cross(up).normalize(),
    facing = vec()
  for (let i = 0; i < p.count; i++) {
    const v = center
      .clone()
      .addScaledVector(right, p.getX(i) * w)
      .addScaledVector(up, p.getY(i) * h)
    let normal = out
    const hit = panel && touch(panel, v, out)
    if (hit) {
      v.copy(hit.point)
      normal = facing.copy(hit.normal)
    }
    p.setXYZ(i, v.x + normal.x * 0.004, v.y + normal.y * 0.004, v.z + normal.z * 0.004)
    n.setXYZ(i, normal.x, normal.y, normal.z)
    const s = flip ? 1 - uv.getX(i) : uv.getX(i)
    uv.setXY(i, (rect[0] + s * rect[2]) / SHEET[0], 1 - (rect[1] + (1 - uv.getY(i)) * rect[3]) / SHEET[1])
  }
  b.add(g, 0, 0, 0, 1, 1, 1, 0xffffff, 'film')
}

// Rounded box with a true corner radius in metres, whatever its proportions.
let fine = true // Distant carts are built from the same parts with coarser curves.
const pads = new Map()
function pad(w, h, d, r) {
  const n = fine ? 5 : 1,
    key = [w, h, d, r, n].join()
  if (pads.has(key)) return pads.get(key)
  const g = new T.BoxGeometry(1, 1, 1, n, n, n),
    p = g.attributes.position,
    normal = g.attributes.normal,
    v = vec(),
    half = [w / 2, h / 2, d / 2],
    inner = 1 / (n * 2)
  if (n === 1) {
    g.scale(w, h, d)
    pads.set(key, g)
    return g
  }
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)]
    v.set(...at.map((a) => Math.sign(a) * Math.max(0, Math.abs(a) - inner))).normalize()
    const [x, y, z] = at.map((a, k) => Math.sign(a) * (half[k] - Math.min(r, half[k])))
    p.setXYZ(
      i,
      x + v.x * Math.min(r, half[0]),
      y + v.y * Math.min(r, half[1]),
      z + v.z * Math.min(r, half[2]),
    )
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  pads.set(key, g)
  return g
}
// Average normals across gentle bends and keep hard folds crisp.
function crease(source, limit = 0.76) {
  const g = source.index ? source.toNonIndexed() : source,
    p = g.attributes.position,
    faces = [],
    shared = new Map()
  const [a, b, c] = [vec(), vec(), vec()]
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((n) => Math.round(n * 2000)).join()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1).sub(a)
    c.fromBufferAttribute(p, i + 2).sub(a)
    const cross = vec().crossVectors(b, c),
      face = { cross, unit: cross.clone().normalize() }
    faces.push(face)
    for (let k = 0; k < 3; k++) {
      const id = key(i + k)
      if (!shared.has(id)) shared.set(id, [])
      shared.get(id).push(face)
    }
  }
  const normals = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const own = faces[Math.floor(i / 3)].unit
    a.set(0, 0, 0)
    for (const f of shared.get(key(i))) if (f.unit.dot(own) > limit) a.add(f.cross)
    a.normalize().toArray(normals, i * 3)
  }
  g.setAttribute('normal', new T.BufferAttribute(normals, 3))
  return g
}
// Halve long edges until broad faces have enough vertices to bend. Neighbors split at the same midpoints.
function refine(source, limit) {
  const p = source.attributes.position,
    todo = [],
    out = []
  for (let i = 0; i < p.count; i += 3) todo.push([0, 1, 2].map((k) => vec().fromBufferAttribute(p, i + k)))
  while (todo.length) {
    const [a, b, c] = todo.pop()
    const [ab, bc, ca] = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)],
      long = Math.max(ab, bc, ca)
    if (long <= limit) {
      for (const q of [a, b, c]) out.push(q.x, q.y, q.z)
      continue
    }
    const [u, v, w] = long === ab ? [a, b, c] : long === bc ? [b, c, a] : [c, a, b],
      mid = u.clone().add(v).multiplyScalar(0.5)
    todo.push([u, mid, w], [mid, v, w])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array((out.length / 3) * 2), 2))
  return g
}
// Sweep the ends of a straight bar back around the nose.
function bow(source) {
  const g = refine(source.toNonIndexed(), fine ? 0.12 : 0.5),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.34 * p.getX(i) ** 2)
  return crease(g)
}
// Extrude a side profile, given as z and y, across the cart and then sculpt it.
function shell(shape, width, bevel, warp) {
  const form = new T.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    steps: fine ? 14 : 4,
    curveSegments: fine ? 20 : 5,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: fine ? 5 : 1,
  })
  const g = refine(form, fine ? 0.11 : 0.4),
    p = g.attributes.position,
    v = vec()
  for (let i = 0; i < p.count; i++) {
    v.set(width / 2 - bevel - p.getZ(i), p.getY(i), p.getX(i))
    warp?.(v)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  return crease(g)
}
function tube(b, points, r, color = black, type = 'metal') {
  const path = new T.CatmullRomCurve3(
    points.map((p) => vec(...p)),
    false,
    'catmullrom',
    0.12,
  )
  const form = new T.TubeGeometry(path, points.length * (fine ? 7 : 2), r, fine ? 9 : 4)
  b.add(form, 0, 0, 0, 1, 1, 1, color, type)
}
const soft = (b, x, y, z, w, h, d, r, color, type, ry = 0, rx = 0, rz = 0) =>
  b.add(pad(w, h, d, r), x, y, z, 1, 1, 1, color, type, ry, rx, rz)

function cowl() {
  const s = new T.Shape(),
    [axle] = AXLES
  s.moveTo(-1.12, 0.38)
  s.lineTo(-1.17, 1.05)
  s.quadraticCurveTo(-1.18, 1.09, -1.25, 1.09)
  s.bezierCurveTo(-1.62, 1.08, -1.94, 0.97, -2.07, 0.76)
  s.quadraticCurveTo(-2.15, 0.63, -2.13, 0.52)
  s.lineTo(-2.1, 0.42)
  s.absarc(axle, 0.31, 0.385, PI * 0.9, PI * 0.06, true)
  s.closePath()
  return shell(s, 1.42, 0.055, (v) => {
    // Crown the hood, taper it toward the nose and sweep the corners back.
    const nose = smoothstep(-v.z, 1.3, 2.13),
      high = smoothstep(v.y, 0.5, 0.95),
      side = v.x / 0.7
    v.y -= high * (0.03 * side ** 2 + 0.045 * side ** 6)
    v.z += nose * 0.17 * side ** 2
    v.x *= 1 - 0.13 * nose - 0.04 * high
  })
}
function tail() {
  const s = new T.Shape(),
    axle = AXLES[1]
  s.moveTo(1.02, 0.39)
  s.lineTo(1.08, 0.7)
  s.quadraticCurveTo(1.09, 0.74, 1.14, 0.74)
  s.lineTo(2.1, 0.74)
  s.quadraticCurveTo(2.19, 0.73, 2.19, 0.62)
  s.lineTo(2.17, 0.46)
  s.lineTo(2.02, 0.39)
  s.absarc(axle, 0.31, 0.385, PI * 0.07, PI * 0.93, false)
  s.closePath()
  return shell(s, 1.46, 0.05, (v) => {
    const back = smoothstep(v.z, 1.7, 2.2)
    v.z -= back * 0.09 * (v.x / 0.7) ** 2
  })
}
function canopy(w, l, h, r, crown) {
  const s = new T.Shape(),
    x = w / 2,
    z = l / 2
  s.moveTo(-x + r, -z)
  s.lineTo(x - r, -z)
  s.quadraticCurveTo(x, -z, x, -z + r)
  s.lineTo(x, z - r)
  s.quadraticCurveTo(x, z, x - r, z)
  s.lineTo(-x + r, z)
  s.quadraticCurveTo(-x, z, -x, z - r)
  s.lineTo(-x, -z + r)
  s.quadraticCurveTo(-x, -z, -x + r, -z)
  const g = new T.ExtrudeGeometry(s, {
    depth: h,
    bevelSize: 0.026,
    bevelThickness: 0.026,
    bevelOffset: -0.026,
    bevelSegments: fine ? 4 : 1,
    curveSegments: fine ? 8 : 2,
  })
  g.rotateX(-PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + crown * (1 - (p.getX(i) / x) ** 2))
  return crease(g)
}

// Where each headlamp housing lies on the cowl, and the directions it runs in.
function housing(i) {
  const out = vec(i * 0.6, 0.36, -0.72).normalize(),
    right = vec(-0.34, -i * 0.12, -i * 0.4)
  right.addScaledVector(out, -right.dot(out)).normalize()
  return { center: vec(i * 0.5, 0.8, -1.86), out, right, up: out.clone().cross(right) }
}
// The front end: cowl, bumper, lamps and arch lips. It blows clear of the frame as one piece.
function nose(b) {
  const skin = new T.Mesh(cowl())
  b.add(skin.geometry, 0, 0, 0, 1, 1, 1, white, 'paint')
  b.add(bow(pad(1.06, 0.2, 0.24, 0.07)), 0, 0.45, -2.13, 1, 1, 1, coal, 'plastic')
  b.add(bow(pad(0.94, 0.11, 0.2, 0.045)), 0, 0.32, -2.06, 1, 1, 1, black, 'plastic')
  b.add(bow(pad(0.5, 0.045, 0.02, 0.01)), 0, 0.455, -2.247, 1, 1, 1, black, 'plastic')
  for (const i of [-1, 1]) {
    const { center, out, right, up } = housing(i),
      at = touch(skin, center.addScaledVector(right, i * 0.03).addScaledVector(up, -0.012), out)
    const { x, y, z } = at.point,
      n = at.normal,
      turn = Math.atan2(n.x, n.z),
      tip = -Math.asin(n.y)
    b.cyl(x, y, z, 0.17, 0.05, black, 'plastic', turn, tip + PI / 2)
    b.cyl(x + n.x * 0.008, y + n.y * 0.008, z + n.z * 0.008, 0.146, 0.05, steel, 'metal', turn, tip + PI / 2)
    b.oval(x + n.x * 0.026, y + n.y * 0.026, z + n.z * 0.026, 0.132, 0.132, 0.06, 0xfff2d6, 'lamp', turn, tip)
    soft(b, i * 0.714, 0.585, -1.255, 0.014, 0.05, 0.115, 0.006, 0xb8101a, 'tail', 0, 0.2)
    arch(b, i * 0.672, AXLES[0])
  }
}
function arch(b, x, z) {
  const rim = new T.TorusGeometry(0.412, 0.03, fine ? 8 : 3, fine ? 26 : 8, PI * 0.8)
  b.add(rim, x, 0.31, z, 1, 1, 1, black, 'plastic', PI / 2, 0, PI * 0.1)
}
// Ladder frame, floor, running boards, dashboard and rear body.
function chassis(b) {
  soft(b, 0, 0.33, 0.12, 1.24, 0.09, 3.3, 0.02, coal, 'plastic')
  for (const i of [-1, 1]) {
    soft(b, i * 0.34, 0.26, 0, 0.09, 0.1, 3.9, 0.02, black, 'metal')
    soft(b, i * 0.665, 0.335, 0, 0.17, 0.105, 2.2, 0.035, black, 'plastic')
    soft(b, i * 0.725, 0.36, 0, 0.035, 0.05, 2.14, 0.015, coal, 'plastic')
    for (const z of AXLES) {
      soft(b, i * 0.36, 0.31, z, 0.3, 0.07, 0.07, 0.02, steel, 'metal')
      b.cyl(i * 0.47, 0.42, z + 0.09, 0.055, 0.25, steel, 'metal')
    }
    arch(b, i * 0.708, AXLES[1])
    soft(b, i * 0.56, 0.62, 2.165, 0.17, 0.1, 0.05, 0.02, black, 'plastic', i * 0.12)
    soft(b, i * 0.575, 0.62, 2.185, 0.09, 0.07, 0.04, 0.015, 0xb8101a, 'tail', i * 0.12)
    soft(b, i * 0.505, 0.62, 2.19, 0.045, 0.07, 0.04, 0.015, 0xf27a1a, 'amber', i * 0.12)
  }
  // Dark inner wells keep daylight out of the wheel arches.
  soft(b, 0, 0.55, -1.52, 0.92, 0.38, 0.72, 0.05, black, 'plastic')
  soft(b, 0, 0.53, AXLES[1], 0.98, 0.36, 1, 0.05, black, 'plastic')
  // Ribbed rubber mats in the footwells.
  if (fine)
    for (const [z, d] of [
      [-0.93, 0.5],
      [0.14, 0.42],
    ])
      for (let i = -8; i <= 8; i++) soft(b, i * 0.071, 0.384, z, 0.03, 0.016, d, 0.006, 0x33363a, 'plastic')
  b.add(tail(), 0, 0, 0, 1, 1, 1, white, 'paint')
  soft(b, 0, 0.42, 2.2, 1.24, 0.13, 0.13, 0.045, coal, 'plastic')
  // Panels under the first two benches, with a shallow raised face on each side.
  for (const z of [-0.39, 0.63]) {
    soft(b, 0, 0.555, z, 1.42, 0.345, 0.6, 0.06, white, 'paint')
    for (const i of [-1, 1]) {
      soft(b, i * 0.708, 0.55, z, 0.02, 0.225, 0.44, 0.01, 0xe9e6de, 'paint')
      soft(b, i * 0.72, 0.655, z, 0.012, 0.022, 0.2, 0.005, black, 'plastic')
    }
  }
  // Dashboard with open bins, a switch panel, pedals and the steering column.
  soft(b, 0, 0.92, -1.17, 1.28, 0.27, 0.12, 0.035, coal, 'plastic')
  soft(b, 0, 1.068, -1.19, 1.3, 0.05, 0.14, 0.02, black, 'plastic')
  for (const x of [-0.02, 0.4]) {
    soft(b, x, 0.93, -1.112, 0.35, 0.16, 0.02, 0.01, 0x0d0f10, 'plastic')
    soft(b, x, 0.852, -1.09, 0.35, 0.03, 0.06, 0.012, coal, 'plastic')
  }
  soft(b, -0.13, 1.02, -1.105, 0.13, 0.05, 0.015, 0.007, steel, 'metal')
  b.cyl(-0.56, 0.98, -1.1, 0.034, 0.03, steel, 'metal', 0, PI / 2)
  const column = [
    [-0.36, 0.84, -1.19],
    [-0.36, 0.98, -1.03],
    [-0.36, 1.08, -0.915],
  ]
  tube(b, column, 0.026)
  for (const x of [-0.43, -0.27]) soft(b, x, 0.43, -1.09, 0.08, 0.13, 0.03, 0.012, 0x3b3f42, 'metal', 0, -0.5)
  // Rear step and grab rail.
  soft(b, 0, 0.345, 2.27, 1, 0.05, 0.2, 0.02, black, 'plastic')
  const rail = [
    [-0.62, 0.42, 2.24],
    [-0.62, 1.0, 2.26],
    [-0.52, 1.1, 2.27],
    [0.52, 1.1, 2.27],
    [0.62, 1.0, 2.26],
    [0.62, 0.42, 2.24],
  ]
  tube(b, rail, 0.021)
  const bar = [
    [-0.62, 0.78, 2.25],
    [0.62, 0.78, 2.25],
  ]
  tube(b, bar, 0.016)
}
// Split cushions with dark piping, a hard-backed rest and a hip rail at each end.
function bench(b, z) {
  for (const i of [-1, 1]) {
    soft(b, i * 0.342, 0.742, z - 0.03, 0.672, 0.125, 0.53, 0.052, stone, 'vinyl')
    soft(b, i * 0.342, 1, z + 0.262, 0.672, 0.4, 0.105, 0.05, stone, 'vinyl', 0, 0.1)
    soft(b, i * 0.342, 1.005, z + 0.215, 0.47, 0.25, 0.03, 0.015, 0xd6cab5, 'vinyl', 0, 0.1)
    soft(b, i * 0.342, 0.8, z - 0.04, 0.47, 0.02, 0.36, 0.01, 0xd6cab5, 'vinyl')
    const rail = [
      [i * 0.7, 0.72, z - 0.2],
      [i * 0.728, 0.9, z - 0.16],
      [i * 0.728, 0.945, z - 0.04],
      [i * 0.728, 0.955, z + 0.16],
      [i * 0.7, 0.93, z + 0.3],
    ]
    tube(b, rail, 0.017)
  }
  soft(b, 0, 0.7, z - 0.03, 1.35, 0.035, 0.55, 0.015, black, 'plastic')
  soft(b, 0, 1, z + 0.325, 1.3, 0.37, 0.028, 0.014, black, 'plastic', 0, 0.1)
}
function top(b) {
  // Molded roof with a raised center panel, dark headliner and marker lamps.
  b.add(canopy(1.64, 3.56, 0.052, 0.17, 0.03), 0, 2.008, 0.44, 1, 1, 1, white, 'paint')
  b.add(canopy(1.3, 3.16, 0.012, 0.13, 0.034), 0, 2.066, 0.44, 1, 1, 1, white, 'paint')
  for (const x of [-0.36, 0, 0.36])
    soft(b, x, 2.128 - Math.abs(x) * 0.04, 0.44, 0.07, 0.022, 2.7, 0.011, white, 'paint')
  soft(b, 0, 2.006, 0.44, 1.5, 0.02, 3.4, 0.01, 0x3a3c3e, 'plastic')
  for (const i of [-1, 1]) {
    soft(b, i * 0.815, 2.032, -1.13, 0.02, 0.042, 0.15, 0.01, 0xb8101a, 'tail')
    soft(b, i * 0.6, 2.032, -1.338, 0.15, 0.042, 0.02, 0.01, 0xb8101a, 'tail')
    soft(b, i * 0.62, 2.032, 2.218, 0.15, 0.042, 0.02, 0.01, 0xb8101a, 'tail')
    soft(b, i * 0.745, 1.875, -1.05, 0.12, 0.17, 0.12, 0.03, black, 'plastic')
    b.cyl(i * 0.745, 1.875, -0.986, 0.094, 0.014, coal, 'metal', 0, PI / 2)
    // Uprights: the raked windshield frame, then one pair behind each bench.
    tube(
      b,
      [
        [i * 0.635, 1.02, -1.235],
        [i * 0.655, 1.5, -1.175],
        [i * 0.668, 1.985, -1.105],
      ],
      0.024,
    )
    for (const [low, z] of [
      [0.72, -0.075],
      [0.72, 0.945],
      [0.72, 1.985],
    ])
      tube(
        b,
        [
          [i * 0.705, low, z],
          [i * 0.712, 1.3, z + 0.012],
          [i * 0.7, 1.84, z + 0.02],
          [i * 0.655, 1.995, z + 0.02],
        ],
        0.021,
      )
    soft(b, i * 0.655, 1.983, 0.44, 0.045, 0.04, 3.16, 0.015, black, 'metal')
  }
  for (const z of [-1.105, -0.055, 0.965, 2.005])
    soft(b, 0, 1.985, z, 1.31, 0.035, 0.04, 0.014, black, 'metal')
  // A second banner hangs from the frame and faces the road behind.
  soft(b, 0, 1.876, 2.05, 1.26, 0.2, 0.008, 0.004, 0xdddbd4, 'paint')
  decal(b, area.banner, null, vec(0, 1.876, 2.054), vec(1, 0, 0), vec(0, 1, 0), 1.25, 0.195)
}
function screen(b) {
  // Raked acrylic windshield with a fold line, and the banner along its upper edge.
  const slope = Math.atan2(0.13, 0.93)
  soft(b, 0, 1.525, -1.172, 1.25, 0.95, 0.008, 0.004, 0xffffff, 'glass', 0, slope)
  soft(b, 0, 1.43, -1.186, 1.25, 0.014, 0.014, 0.005, coal, 'plastic', 0, slope)
  soft(b, 0, 1.066, -1.235, 1.26, 0.022, 0.022, 0.008, black, 'plastic')
  const up = vec(0, Math.cos(slope), Math.sin(slope)),
    right = vec(-1, 0, 0),
    at = (x, y) =>
      vec(x, 0, -1.172)
        .addScaledVector(up, (y - 1.525) / up.y)
        .setX(x)
        .add(vec(0, 1.525, -0.008))
  decal(b, area.banner, null, at(0, 1.868), right, up, 1.25, 0.2)
  decal(b, area.code, null, at(0.49, 1.2), right, up, 0.135, 0.168)
  decal(b, area.notice, null, at(0.574, 1.715), right, up, 0.072, 0.09)
}
const tread = [
  [0.17, -0.112],
  [0.2, -0.122],
  [0.262, -0.12],
  [0.291, -0.104],
  [0.3, -0.08],
  [0.302, 0],
  [0.3, 0.08],
  [0.291, 0.104],
  [0.262, 0.12],
  [0.2, 0.122],
  [0.17, 0.112],
]
const dish = [
  [0.176, -0.112],
  [0.183, -0.1],
  [0.172, -0.086],
  [0.158, -0.05],
  [0.15, -0.046],
  [0.09, -0.062],
  [0.05, -0.084],
  [0, -0.086],
]
function wheel(b, x = 0, y = 0, z = 0) {
  const segments = fine ? 36 : 14
  b.profile(x, y, z, tread, 1, 1, 1, 0x232425, 'tire', 0, 0, PI / 2, segments)
  // Staggered all-terrain lugs wrap onto the shoulders.
  if (fine)
    for (let i = 0; i < 22; i++)
      for (const side of [-1, 1]) {
        const a = ((i + (side > 0 ? 0.5 : 0)) * PI) / 11,
          up = Math.sin(a),
          out = Math.cos(a)
        b.box(side * 0.058, up * 0.302, out * 0.302, 0.098, 0.052, 0.024, 0x1f2021, 'tire', 0, -a, 0)
        b.box(side * 0.113, up * 0.284, out * 0.284, 0.02, 0.036, 0.04, 0x1f2021, 'tire', 0, -a, 0)
      }
  for (const side of [-1, 1]) {
    const face = dish.map(([r, h]) => [r, -h])
    b.profile(x, y, z, face, 1, 1, 1, 0x24272a, 'rim', 0, 0, (-side * PI) / 2, segments)
    if (!fine) continue
    b.cyl(side * 0.092, 0, 0, 0.066, 0.03, 0x34383b, 'rim', 0, 0, PI / 2)
    for (let i = 0; i < 5; i++) {
      const a = (i * PI * 2) / 5,
        c = a + PI / 5
      b.cyl(side * 0.077, Math.sin(a) * 0.062, Math.cos(a) * 0.062, 0.019, 0.026, steel, 'rim', 0, 0, PI / 2)
      b.cyl(
        side * 0.05,
        Math.sin(c) * 0.118,
        Math.cos(c) * 0.118,
        0.034,
        0.012,
        0x0a0b0c,
        'rim',
        0,
        0,
        PI / 2,
      )
    }
  }
}
function helm(b) {
  b.add(new T.TorusGeometry(0.17, 0.0155, fine ? 10 : 4, fine ? 44 : 12), 0, 0, 0, 1, 1, 1, black, 'plastic')
  b.cyl(0, 0, -0.012, 0.085, 0.04, coal, 'plastic', 0, PI / 2)
  for (const a of [PI / 2, PI * 1.17, PI * 1.83])
    soft(b, Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.004, 0.15, 0.028, 0.012, 0.006, coal, 'metal', 0, 0, a)
}

// Every finish shares one damage layer. Soot spreads from noise as `burn` rises, a wreck's
// panels buckle with `crush`, and embers glow in the char while `heat` lasts.
function finishes(state) {
  const base = { vertexColors: true }
  const set = {
    paint: new T.MeshPhysicalMaterial({
      ...base,
      roughness: 0.36,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    }),
    plastic: new T.MeshStandardMaterial({ ...base, roughness: 0.66, metalness: 0.06 }),
    metal: new T.MeshStandardMaterial({ ...base, roughness: 0.38, metalness: 0.62 }),
    rim: new T.MeshStandardMaterial({ ...base, roughness: 0.44, metalness: 0.5, side: T.DoubleSide }),
    vinyl: new T.MeshPhysicalMaterial({ ...base, roughness: 0.6, clearcoat: 0.14, clearcoatRoughness: 0.5 }),
    tire: new T.MeshStandardMaterial({ ...base, roughness: 0.92 }),
    lamp: new T.MeshStandardMaterial({
      ...base,
      roughness: 0.2,
      emissive: 0xffe2b0,
      emissiveIntensity: 1.25,
    }),
    amber: new T.MeshStandardMaterial({
      ...base,
      roughness: 0.3,
      emissive: 0xff7a12,
      emissiveIntensity: 0.6,
    }),
    tail: new T.MeshStandardMaterial({ ...base, roughness: 0.3, emissive: 0xc00508, emissiveIntensity: 0.3 }),
    film: new T.MeshStandardMaterial({
      ...base,
      map: sheet,
      roughness: 0.5,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    glass: new T.MeshPhysicalMaterial({
      ...base,
      color: 0xdfeaee,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      envMapIntensity: 1.7,
    }),
  }
  for (const [name, m] of Object.entries(set)) {
    const rolling = name === 'tire' || name === 'rim' // Wheels char but keep their shape.
    m.name = name
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, state, { grain: { value: breakup } })
      s.vertexShader =
        'uniform float crush; varying vec3 part;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          part=position;
          ${
            rolling
              ? ''
              : `vec3 dent=sin(position.yzx*vec3(7.3,5.1,6.7)+position.zxy*vec3(3.7,8.3,4.9)+1.7);
          transformed+=dent*vec3(.055,.07,.06)*crush;
          transformed.y-=crush*.1*smoothstep(.3,1.3,position.y);`
          }
        `,
        )
      s.fragmentShader =
        'uniform sampler2D grain; uniform float burn,heat,fade,clock; varying vec3 part; float soot,cinder;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          float coarse=texture2D(grain,part.zy*.29+part.x*.21).r,fine=texture2D(grain,part.xz*1.3+part.y*.9).r;
          cinder=coarse*.62+fine*.38;
          if(cinder<fade)discard;
          ${name === 'film' ? 'if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.69,.66),.86);' : ''}
          ${
            name === 'paint' || name === 'film'
              ? `float dust=smoothstep(.95,.32,part.y)*smoothstep(.36,.62,cinder)*.5+smoothstep(.56,.72,coarse)*.07;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.42,.32),dust);`
              : ''
          }
          soot=burn<=0.?0.:smoothstep(.86-burn*.72,1.02-burn*.62,cinder+.12*smoothstep(-.4,1.9,part.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.015,.014)*(.5+fine),soot);
          ${name === 'glass' ? 'diffuseColor.a=mix(diffuseColor.a,.82,soot);' : ''}
        `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor*(.86+.3*cinder),.96,soot);
        `,
          )
          .replace(
            '#include <metalnessmap_fragment>',
            `#include <metalnessmap_fragment>
          metalnessFactor*=1.-soot*.8;
        `,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
          totalEmissiveRadiance*=1.-soot;
          float vein=smoothstep(.03,.0,abs(fine-.5))*smoothstep(.47,.6,coarse);
          totalEmissiveRadiance+=vec3(3.4,.52,.03)*${rolling ? '.35' : '1.'}*soot*heat*vein*(.6+.4*sin(clock*3.1+cinder*70.));
          totalEmissiveRadiance+=vec3(7.,1.7,.2)*smoothstep(fade+.05,fade,cinder)*step(.001,fade);
        `,
          )
          .replace(
            '#include <lights_physical_fragment>',
            `#include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
            material.clearcoat*=1.-soot;
          #endif
        `,
          )
    }
    m.customProgramCacheKey = () => 'joyride-' + name
  }
  return set
}

const HELM = [-0.36, 1.115, -0.885],
  RAKE = -0.86 // Tilt of the steering wheel.
export const ROWS = [-0.4, 0.62, 1.64]
// Pieces that blow clear of the frame, and the side each comes to rest on.
const loose = {
  roof: [top, [0, 1, 0]],
  nose: [nose, [0, -1, 0]],
  screen: [screen, [0, 0, 1]],
  front: [(b) => bench(b, ROWS[0]), [0, -1, 0]],
  back: [(b) => bench(b, ROWS[2]), [0, 0, 1]],
}
let kit
function parts() {
  if (kit) return kit
  const named = finishes({})
  const make = (smooth, ...paint) => {
    const b = new Batch(smooth)
    for (const p of paint) p(b)
    return b.build(null, named, false)
  }
  const wheels = (b) => {
    for (const z of AXLES) for (const i of [-1, 1]) wheel(b, i * TRACK, TIRE, z)
  }
  const helmet = make(true, helm)
  const seats = ROWS.map((z) => (b) => bench(b, z))
  const whole = make(true, chassis, nose, ...seats, top, screen)
  const pieces = Object.fromEntries(Object.entries(loose).map(([k, [paint]]) => [k, make(true, paint)]))
  const hub = make(true, wheel),
    frame = make(true, chassis, seats[1])
  const skin = new T.Mesh(cowl())
  const prints = joyride.numbers.map((_, id) =>
    make(true, (b) => {
      const slope = vec(0, 0.785, 0.62)
      decal(b, area.badge, skin, vec(0, 0.965, -1.8), vec(-1, 0, 0), slope, 0.225, 0.31, 8, 10)
      for (const i of [-1, 1]) {
        // The sheet holds one lamp housing, mirrored for the other side of the nose.
        const { center, right, up } = housing(i)
        decal(b, area.lamp, skin, center, right, up, 0.44, 0.24, 20, 12, i > 0)
        decal(
          b,
          area.number(id),
          skin,
          vec(i * 0.7, 0.86, -1.4),
          vec(0, 0, -i),
          vec(0, 1, 0),
          0.27,
          0.124,
          6,
          4,
        )
      }
    }),
  )
  fine = false
  const far = make(false, chassis, nose, ...seats, top, screen, wheels)
  fine = true
  kit = { whole, far, frame, hub, helm: helmet, pieces, prints }
  return kit
}
export function joyrideCart(id, clock) {
  const { whole, far, frame, hub, helm, pieces, prints } = parts()
  const state = { burn: { value: 0 }, crush: { value: 0 }, heat: { value: 0 }, fade: { value: 0 }, clock }
  const looks = finishes(state)
  const use = (proto, parent) => {
    const o = proto.clone()
    o.traverse((m) => {
      if (!m.isMesh) return
      m.material = looks[m.material.name]
      // Printed film draws over the clear windshield it sits on. Neither casts a shadow.
      m.renderOrder = { glass: 1, film: 2 }[m.material.name] || 0
      if (!m.renderOrder) cart.casters.push(m)
    })
    parent.add(o)
    return o
  }
  // Hang a part from the middle of its bounds so it can tumble once it breaks away.
  const hinge = (proto, down, at, parent = body) => {
    const pivot = new T.Group(),
      o = use(proto, pivot),
      box = new T.Box3().setFromObject(o)
    if (at) pivot.position.set(...at)
    else o.position.copy(box.getCenter(pivot.position)).negate()
    pivot.half = box.getSize(vec()).multiplyScalar(0.5)
    pivot.down = vec(...down)
    parent.add(pivot)
    cart.loose.push(pivot)
    return pivot
  }
  // Root sits on the ground, `roll` turns about the center of mass and `body` sways on the springs.
  const root = new T.Group(),
    roll = new T.Group(),
    base = new T.Group(),
    body = new T.Group()
  roll.position.y = MASS
  base.position.y = -MASS
  root.add(roll.add(base.add(body)))
  const cart = { root, roll, body, state, glass: looks.glass, loose: [], casters: [] }
  cart.whole = use(whole, body)
  use(prints[id], cart.whole)
  cart.far = use(far, body)
  use(prints[id], cart.far)
  cart.frame = use(frame, body)
  cart.panels = Object.entries(loose).map(([k, [, down]]) => hinge(pieces[k], down))
  use(prints[id], cart.panels[1].children[0])
  cart.wheels = AXLES.flatMap((z) => [-1, 1].map((i) => hinge(hub, [i, 0, 0], [i * TRACK, TIRE, z], base)))
  cart.helm = hinge(helm, [0, 0, 1], HELM)
  cart.helm.rotation.x = RAKE
  for (const o of cart.loose)
    o.home = { parent: o.parent, position: o.position.clone(), quaternion: o.quaternion.clone() }
  return cart
}
