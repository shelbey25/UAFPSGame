import * as T from './three.module.js'
import { texture } from './materials.js'
import { veo } from './rules.js'
import { rng } from './world.js'
import {
  PI,
  vec,
  letters,
  touch,
  decal as stick,
  fine,
  coarse,
  crease,
  shell,
  tube,
  soft,
  make,
  Rig,
} from './bodywork.js'

// A Veo sit-down scooter. In model space X is right, Y up and the nose points down -Z, with the ground at zero.
const ink = 0x1b1d1f,
  coal = 0x292c2f,
  steel = 0x8d9193,
  teal = 0x35cfc2,
  rubber = 0x202122
const { smoothstep, lerp } = T.MathUtils
export const TIRE = 0.25,
  AXLES = [-0.61, 0.61],
  MASS = 0.5, // Height the wreck tumbles about.
  BARS = [0, 1.12, -0.235], // Middle of the handlebar. The steering turns about a raked line through it.
  RAKE = 0.349,
  STEER = vec(0, Math.cos(RAKE), Math.sin(RAKE)),
  BOARD = 0.212, // Top of the foot board.
  SADDLE = [0, 0.755, 0.31] // Where a rider's weight rests.
const STAND = [0, 0.2, 0.25]
// Where the steering line passes at a height, and a place down it in the handlebar's own space.
const line = (y) => BARS[2] - (BARS[1] - y) * Math.tan(RAKE)
const down = (s, forward = 0) =>
  STEER.clone()
    .multiplyScalar(-s)
    .add(vec(0, STEER.z, -STEER.y).multiplyScalar(forward))
const FORWARD = vec(0, STEER.z, -STEER.y)

// Skin a row of closed outlines and cap both ends.
function loft(rings, limit = 0.76) {
  const out = [],
    face = (...p) => p.forEach((q) => out.push(q.x, q.y, q.z)),
    n = rings[0].length
  for (let k = 1; k < rings.length; k++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [rings[k - 1][i], rings[k - 1][(i + 1) % n]],
        [c, d] = [rings[k][i], rings[k][(i + 1) % n]]
      face(a, b, d)
      face(a, d, c)
    }
  for (const [ring, side] of [
    [rings[0], -1],
    [rings.at(-1), 1],
  ]) {
    const mid = ring.reduce((s, p) => s.add(p), vec()).divideScalar(n)
    for (let i = 0; i < n; i++) {
      const pair = [ring[i], ring[(i + 1) % n]]
      face(mid, ...(side > 0 ? pair : pair.reverse()))
    }
  }
  // Work out which way it faces from the volume it encloses.
  let size = 0
  for (let i = 0; i < out.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => vec(...out.slice(i + k, i + k + 3)))
    size += a.dot(b.cross(c))
  }
  if (size < 0)
    for (let i = 0; i < out.length; i += 9)
      for (let k = 3; k < 6; k++) [out[i + k], out[i + k + 3]] = [out[i + k + 3], out[i + k]]
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array((out.length / 3) * 2), 2))
  return crease(g, limit)
}
// An outline between a circle (n = 2) and a box, `a` wide along `u` and `b` along `v`.
function ring(at, u, v, a, b, n = 2, count = 24) {
  const points = fine ? count : 8
  return Array.from({ length: points }, (_, i) => {
    const t = ((i + 0.5) / points) * PI * 2,
      [c, s] = [Math.cos(t), Math.sin(t)]
    return at
      .clone()
      .addScaledVector(u, a * Math.sign(c) * Math.abs(c) ** (2 / n))
      .addScaledVector(v, b * Math.sign(s) * Math.abs(s) ** (2 / n))
  })
}
const X = vec(1, 0, 0),
  Y = vec(0, 1, 0),
  Z = vec(0, 0, 1)
const put = (b, g, color, type) => b.add(g, 0, 0, 0, 1, 1, 1, color, type)
// A bent sheet with folded edges, such as a mudguard. Stations are a point, the way it faces and half its width.
function guard(stations, crown, lip) {
  const n = fine ? 7 : 2
  return loft(
    stations.map(([at, up, half]) => {
      const edge = (k, thick) =>
        at
          .clone()
          .addScaledVector(X, k * (half - thick / 2))
          .addScaledVector(up, crown * (1 - k * k) - lip * k ** 6 - thick)
      const across = Array.from({ length: n * 2 + 1 }, (_, i) => i / n - 1)
      return [...across.map((k) => edge(k, 0)), ...across.reverse().map((k) => edge(k, 0.007))]
    }),
    0.6,
  )
}

// One sheet holds the printed graphics. Areas are pixel rectangles: x, y, width, height.
const SHEET = [1024, 512],
  area = {
    word: [0, 0, 560, 232],
    code: [580, 8, 170, 216],
    notice: [770, 8, 170, 216],
    number: (i) => [4 + (i % 5) * 204, 246 + Math.floor(i / 5) * 88, 200, 82],
  }
const sheet = texture(...SHEET, (g) => {
  // The wordmark, in round letters with a small slanted cut in the last one.
  g.lineWidth = 34
  g.lineJoin = 'miter'
  g.strokeStyle = '#eef4f1'
  g.stroke(new Path2D('M34 38L104 194L174 38'))
  g.stroke(new Path2D('M214 119H350A70 78 0 1 0 330 172'))
  g.strokeStyle = '#47dccf'
  g.beginPath()
  g.ellipse(466, 118, 68, 78, 0, -PI * 0.36, PI * 1.55)
  g.stroke()
  // A decorative code sticker. The pattern is noise and does not encode a link.
  const rand = rng(118)
  {
    const [x, y, w, h] = area.code,
      n = 19,
      s = 8
    g.fillStyle = '#f7f6f1'
    g.fillRect(x, y, w, h)
    g.fillStyle = '#17181a'
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const corner = [
          [0, 0],
          [n - 7, 0],
          [0, n - 7],
        ].find(([a, b]) => i >= a - 1 && i < a + 8 && j >= b - 1 && j < b + 8)
        const d = corner && Math.max(Math.abs(i - corner[0] - 3), Math.abs(j - corner[1] - 3))
        if (corner ? d < 4 && d !== 2 : rand() > 0.52) g.fillRect(x + 9 + i * s, y + 9 + j * s, s, s)
      }
    g.fillStyle = '#1fb5a8'
    g.fillRect(x + 9, y + h - 40, w - 18, 26)
  }
  {
    const [x, y, w, h] = area.notice
    g.fillStyle = '#e9eae7'
    g.fillRect(x, y, w, h)
    g.fillStyle = '#1fb5a8'
    g.fillRect(x + 12, y + 12, w - 24, 34)
    g.fillStyle = '#5a5d60'
    for (let i = 0; i < 8; i++) g.fillRect(x + 14, y + 64 + i * 18, (w - 28) * (0.6 + rand() * 0.4), 6)
  }
  veo.numbers.forEach((n, i) => {
    const [x, y, w] = area.number(i)
    letters(g, String(n), x + w / 2 - 98, y + 10, 62, 17, '#f1f4f2')
  })
})
sheet.anisotropy = 8
const decal = (b, ...a) => stick(b, SHEET, ...a)

// The line the teal cover follows from the rear axle, along the deck and up to the head tube, as z and y.
const spine = [
  [0.665, 0.272],
  [0.5, 0.277],
  [0.33, 0.283],
  [0.12, 0.29],
  [-0.03, 0.295],
  [-0.115, 0.314],
  [-0.178, 0.37],
  [-0.23, 0.465],
  [-0.286, 0.602],
  [-0.343, 0.748],
]
const path = new T.CatmullRomCurve3(
  spine.map(([z, y]) => vec(0, y, z)),
  false,
  'centripetal',
)
// The frame is widest under the feet and slims toward the head tube.
const slim = (v) => (v.x *= lerp(1, 0.6, smoothstep(v.y, 0.32, 0.74)))
// Points along part of that line, as z and y, sunk `deep` into the frame.
const along = (from, to, deep) =>
  Array.from({ length: fine ? 41 : 11 }, (_, i, n = fine ? 40 : 10) => {
    const t = lerp(from, to, i / n),
      p = path.getPoint(t),
      q = path.getTangent(t)
    return [p.z - deep(t) * q.y, p.y + deep(t) * q.z]
  })
const outline = (points) => new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)))
// The cover, deepest along the deck.
const cover = (t) => 0.029 + 0.009 * smoothstep(t, 0.2, 0.42) - 0.01 * smoothstep(t, 0.72, 1)
const strip = (from, to) => outline([...along(from, to, () => 0), ...along(to, from, cover)])

// Deck, down tube, swingarms and the tower that carries the seat.
function frame(b) {
  const s = outline(along(0.27, 1, () => 0.012))
  s.lineTo(-0.412, 0.722)
  s.lineTo(-0.35, 0.52)
  s.bezierCurveTo(-0.322, 0.36, -0.29, 0.235, -0.16, 0.208)
  s.quadraticCurveTo(-0.08, 0.194, 0, 0.196)
  s.lineTo(0.29, 0.206)
  s.quadraticCurveTo(0.33, 0.212, 0.33, 0.25)
  put(b, shell(s, 0.152, 0.018, slim), ink, 'plastic')
  put(b, shell(strip(0.27, 1), 0.161, 0.009, slim), teal, 'vinyl')
  for (const i of [-1, 1]) {
    // Swingarms either side of the rear wheel, each with its own length of cover.
    const arm = new T.Shape()
    arm.moveTo(0.27, 0.272)
    arm.lineTo(0.655, 0.264)
    arm.quadraticCurveTo(0.682, 0.254, 0.68, 0.238)
    arm.quadraticCurveTo(0.676, 0.216, 0.64, 0.213)
    arm.lineTo(0.27, 0.206)
    put(
      b,
      shell(arm, 0.028, 0.008, (v) => (v.x += i * 0.064)),
      ink,
      'plastic',
    )
    put(
      b,
      shell(strip(0, 0.285), 0.031, 0.009, (v) => (v.x += i * 0.065)),
      teal,
      'vinyl',
    )
    soft(b, i * 0.0795, 0.244, 0.41, 0.008, 0.02, 0.062, 0.004, 0xc3141c, 'tail')
    b.cyl(i * 0.08, 0.243, AXLES[1], 0.05, 0.014, ink, 'plastic', 0, 0, PI / 2)
    b.cyl(i * 0.088, 0.243, AXLES[1], 0.025, 0.02, steel, 'metal', 0, 0, PI / 2)
    // Bolts where the tower is braced against the mudguard.
    if (fine)
      for (const [y, z] of [
        [0.42, 0.352],
        [0.33, 0.338],
      ])
        b.cyl(i * 0.028, y, z, 0.014, 0.01, steel, 'metal', 0, 0, PI / 2)
  }
  // Two bolted plates close the head tube.
  for (const y of [0.688, 0.744]) b.cyl(0, y, line(y), 0.078, 0.012, coal, 'metal', 0, RAKE)
  // The tower flares into the deck and leans back under the saddle.
  const tower = [
    [0.27, 0.088, 0.29, 0.066],
    [0.279, 0.094, 0.284, 0.064],
    [0.289, 0.106, 0.272, 0.058],
    [0.312, 0.116, 0.268, 0.0545],
    [0.4, 0.128, 0.294, 0.0535],
    [0.52, 0.146, 0.331, 0.052],
    [0.62, 0.162, 0.364, 0.051],
    [0.69, 0.173, 0.386, 0.0505],
  ]
  put(
    b,
    loft(
      tower.map(([y, front, back, half]) =>
        ring(vec(0, y, (front + back) / 2), X, Z, half, (back - front) / 2, 3.6, 28),
      ),
      0.86,
    ),
    ink,
    'plastic',
  )
  soft(b, 0, 0.668, 0.178, 0.05, 0.03, 0.06, 0.01, coal, 'metal')
  soft(b, 0, 0.42, 0.32, 0.03, 0.06, 0.07, 0.01, coal, 'plastic')
  // Foot board: one bent plate slung under the frame, ribbed where the shoes go.
  const plate = [
    [0.062, 0.196, 0.118],
    [0.048, 0.197, 0.142],
    [0.0, 0.1985, 0.152],
    [-0.1, 0.1985, 0.154],
    [-0.17, 0.203, 0.15],
    [-0.235, 0.217, 0.142],
    [-0.287, 0.236, 0.13],
    [-0.302, 0.243, 0.112],
  ]
  put(b, loft(plate.map(([z, y, half]) => ring(vec(0, y, z), X, Y, half, 0.0085, 5, 20))), coal, 'plastic')
  if (fine)
    for (let k = 0; k < 11; k++)
      for (const i of [-1, 1])
        soft(b, i * 0.112, 0.2085, 0.03 - k * 0.018, 0.058, 0.005, 0.008, 0.002, 0x3a3e41, 'plastic')
}
function saddle(b) {
  // Stations run from the nose to the tail: z, half width, then the underside, the seam and the top.
  const cut = [
    [0.113, 0.03, 0.717, 0.724, 0.734],
    [0.119, 0.048, 0.705, 0.723, 0.744],
    [0.137, 0.062, 0.694, 0.721, 0.751],
    [0.19, 0.076, 0.687, 0.719, 0.754],
    [0.27, 0.09, 0.684, 0.718, 0.755],
    [0.35, 0.1, 0.684, 0.719, 0.758],
    [0.42, 0.104, 0.688, 0.723, 0.763],
    [0.48, 0.1, 0.694, 0.729, 0.766],
    [0.507, 0.084, 0.703, 0.734, 0.762],
    [0.518, 0.055, 0.717, 0.738, 0.751],
  ]
  const form = (low, high, grow, n) =>
    loft(
      cut.map((c) =>
        ring(vec(0, (c[low] + c[high]) / 2, c[0]), X, Y, c[1] + grow, (c[high] - c[low]) / 2, n),
      ),
      0.6,
    )
  put(b, form(2, 4, 0, 3.4), coal, 'vinyl')
  put(b, form(2, 3, 0.0025, 3), ink, 'plastic')
}
function mudguard(b) {
  const run = new T.CatmullRomCurve3(
    [
      [0.336, 0.28],
      [0.336, 0.36],
      [0.356, 0.45],
      [0.405, 0.528],
      [0.478, 0.58],
      [0.565, 0.604],
      [0.655, 0.607],
      [0.735, 0.596],
      [0.806, 0.574],
    ].map(([z, y]) => vec(0, y, z)),
  )
  const half = [0.046, 0.049, 0.052, 0.054, 0.055, 0.0545, 0.052, 0.047, 0.037]
  const at = (t, more = 0) => {
    const k = Math.min(7.999, t * 8),
      q = run.getTangent(t)
    return [run.getPoint(t), vec(0, q.z, -q.y), lerp(half[k | 0], half[(k | 0) + 1], k % 1) + more]
  }
  const n = fine ? 26 : 8
  put(
    b,
    guard(
      Array.from({ length: n + 1 }, (_, i) => at(i / n)),
      0.018,
      0.034,
    ),
    ink,
    'plastic',
  )
  // The reflector wraps the tip.
  const tip = [0.925, 0.95, 0.975, 1].map((t) => at(t, 0.0025))
  tip.forEach(([p, up]) => p.addScaledVector(up, 0.0025))
  tip.push([tip[3][0].clone().add(vec(0, -0.003, 0.006)), tip[3][1], 0.03])
  put(b, guard(tip, 0.018, 0.036), 0xc3141c, 'tail')
}

// Everything that turns with the handlebar, measured from its middle.
function helm(b) {
  const wing = [
    [0.186, 0.0048, 0.026, 0.0165, 0.0165],
    [0.16, 0.0055, 0.0185, 0.0195, 0.0172],
    [0.115, 0.0065, 0.009, 0.029, 0.0205],
    [0.07, 0.006, 0.001, 0.041, 0.0255],
    [0.03, 0.005, -0.004, 0.049, 0.0295],
    [0, 0.0045, -0.005, 0.051, 0.0305],
  ]
  const half = (i) => wing.map(([x, y, z, deep, high]) => ring(vec(i * x, y, z), Z, Y, deep, high, 2.4))
  put(b, loft([...half(-1), ...half(1).reverse().slice(1)], 0.6), ink, 'plastic')
  // The column flares out to meet it, then runs down through the frame to the fork.
  const column = [
    [0, 0.062, 0.046, 0],
    [0.03, 0.05, 0.05, 0.003],
    [0.06, 0.041, 0.049, 0.006],
    [0.1, 0.0345, 0.044, 0.007],
    [0.15, 0.031, 0.037, 0.005],
    [0.21, 0.0295, 0.0325, 0.002],
    [0.3, 0.029, 0.031, 0],
    [0.5, 0.0285, 0.03, 0],
  ]
  put(
    b,
    loft(
      column.map(([s, wide, deep, f]) => ring(down(s, f), X, FORWARD, wide, deep, 3)),
      0.6,
    ),
    ink,
    'plastic',
  )
  put(
    b,
    loft(
      [0.232, 0.236, 0.352, 0.356].map((s, i) =>
        ring(down(s), X, FORWARD, i % 3 ? 0.0325 : 0.0305, i % 3 ? 0.035 : 0.033, 3),
      ),
    ),
    ink,
    'metal',
  )
  if (fine)
    for (const s of [0.258, 0.284, 0.33]) {
      const { y, z } = down(s, -0.012)
      b.cyl(0.033, y, z, 0.012, 0.006, steel, 'metal', 0, 0, PI / 2)
    }
  // Headlight set into the front of the column.
  const lens = (from, to, grow, f) =>
    [0, 0.6, 1].map((k) =>
      ring(
        down((from + to) / 2, f + k * 0.006),
        X,
        STEER,
        0.0165 + grow - k * 0.002,
        (to - from) / 2 + grow - k * 0.002,
        3.4,
      ),
    )
  put(b, loft(lens(0.052, 0.116, 0.004, 0.046)), 0x0d0e0f, 'plastic')
  put(b, loft(lens(0.054, 0.114, 0, 0.0495)), 0xe9eef0, 'lamp')
  // A display and the unlock code sit on top, facing the rider.
  soft(b, 0, 0.034, 0.004, 0.062, 0.012, 0.05, 0.005, 0x0b0c0d, 'plastic', 0, 0.28)
  for (const i of [-1, 1]) {
    // Rubber grips swept back, a brake lever ahead of each and the cable it pulls.
    const lie = vec(i * 0.952, -0.06, 0.3).normalize(),
      grip = vec(i * 0.262, 0, 0.05),
      out = (d) => grip.clone().addScaledVector(lie, d)
    put(
      b,
      loft(
        [
          [-0.082, 0.0165],
          [-0.08, 0.019],
          [-0.074, 0.019],
          [-0.072, 0.0172],
          [0.068, 0.0172],
          [0.07, 0.019],
          [0.077, 0.019],
          [0.08, 0.015],
        ].map(([d, r]) => ring(out(d), Y, Z, r, r, 2, 18)),
        0.6,
      ),
      rubber,
      'tire',
    )
    if (fine)
      for (let k = 0; k < 13; k++) {
        const p = out(-0.062 + k * 0.0102),
          turn = Math.atan2(-lie.z * i, lie.x * i)
        b.add(
          new T.TorusGeometry(0.0172, 0.0011, 4, 18),
          p.x,
          p.y,
          p.z,
          1,
          1,
          1,
          0x17181a,
          'tire',
          turn + PI / 2,
        )
      }
    const perch = out(-0.095)
    soft(b, perch.x, perch.y, perch.z - 0.012, 0.022, 0.034, 0.045, 0.008, ink, 'plastic', -i * 0.3)
    const lever = [out(-0.09), out(-0.05), out(0.0), out(0.05), out(0.078)].map((p, k) => [
      p.x,
      p.y - 0.006 - k * 0.0015,
      p.z - [0.034, 0.046, 0.045, 0.039, 0.03][k],
    ])
    tube(b, lever, 0.0052, coal, 'metal')
    b.add(new T.SphereGeometry(0.0082, 12, 8), ...lever.at(-1), 1, 1, 1, coal, 'metal')
    const pull = [
      [perch.x - i * 0.004, perch.y - 0.004, perch.z - 0.034],
      [i * 0.115, -0.012, -0.05],
      [i * 0.05, -0.065, -0.058],
      [i * 0.03, -0.15, -0.075],
      [i * 0.031, -0.3, -0.142],
    ]
    if (fine) tube(b, pull, 0.0032, 0x101112, 'plastic')
  }
  // A bell under one side and the throttle under the other.
  b.cyl(-0.168, -0.022, 0.012, 0.034, 0.018, coal, 'metal')
  soft(b, 0.166, -0.018, 0.022, 0.03, 0.022, 0.03, 0.008, coal, 'plastic')
  // Fork: two clamps, the tubes they hold, and a cast leg each side of the wheel.
  const lead = 0.0548,
    leg = (y, f = lead) => down((BARS[1] - y) / Math.cos(RAKE) - f * Math.tan(RAKE), f)
  for (const [y, wide] of [
    [0.77, 0.074],
    [0.606, 0.078],
  ])
    put(
      b,
      loft(
        [-0.011, -0.008, 0.008, 0.011].map((h, i) =>
          ring(leg(y + h, 0.026), X, FORWARD, wide - (i % 3 ? 0 : 0.003), 0.05 - (i % 3 ? 0 : 0.003), 4),
        ),
      ),
      coal,
      'metal',
    )
  const axle = vec(0, TIRE - BARS[1], AXLES[0] - BARS[2])
  for (const i of [-1, 1]) {
    const side = (p, x = 0.058) => p.setX(i * x)
    put(
      b,
      loft([0.785, 0.54].map((y) => ring(side(leg(y)), X, FORWARD, 0.0145, 0.0145, 2, 16))),
      0x25282a,
      'metal',
    )
    put(
      b,
      loft(
        [
          [0.592, 0.013, 0.017],
          [0.588, 0.0165, 0.021],
          [0.56, 0.0165, 0.022],
          [0.5, 0.0135, 0.025],
          [0.4, 0.0115, 0.0245],
          [0.3, 0.0115, 0.022],
          [0.235, 0.012, 0.023],
          [0.222, 0.0105, 0.018],
        ].map(([y, wide, deep]) => ring(side(leg(y), 0.0615), X, FORWARD, wide, deep, 3)),
        0.6,
      ),
      ink,
      'plastic',
    )
    b.cyl(i * 0.079, axle.y, axle.z, 0.03, 0.012, coal, 'metal', 0, 0, PI / 2)
    b.cyl(i * 0.086, axle.y, axle.z, 0.019, 0.02, steel, 'metal', 0, 0, PI / 2)
    // Stay from the foot of the leg back to the mudguard.
    const stay = [
      [i * 0.074, axle.y + 0.012, axle.z + 0.012],
      [i * 0.066, axle.y + 0.02, axle.z + 0.15],
      [i * 0.047, axle.y + 0.026, axle.z + 0.277],
    ]
    tube(b, stay, 0.0055, coal, 'metal')
  }
  // Mudguard hugging the tire from just ahead of the top to low behind.
  const n = fine ? 30 : 8
  put(
    b,
    guard(
      Array.from({ length: n + 1 }, (_, i) => {
        const a = lerp(1.76, -0.3, i / n),
          up = vec(0, Math.sin(a), Math.cos(a)),
          r = 0.277 + 0.016 * smoothstep(a, 1.5, 1.76) + 0.008 * smoothstep(-a, 0, 0.3)
        return [axle.clone().addScaledVector(up, r), up, lerp(0.044, 0.038, smoothstep(a, 1.35, 1.76))]
      }),
      0.01,
      0.02,
    ),
    ink,
    'plastic',
  )
}
function basket(b) {
  // Up the outside, over a rolled rim and down the inside to the floor.
  const walls = [
    [0.632, 0.07, 0.106],
    [0.636, 0.079, 0.118],
    [0.65, 0.087, 0.128],
    [0.72, 0.0965, 0.141],
    [0.822, 0.11, 0.159],
    [0.8275, 0.1155, 0.1645],
    [0.833, 0.118, 0.167],
    [0.8385, 0.1155, 0.1645],
    [0.838, 0.1075, 0.1565],
    [0.72, 0.0915, 0.136],
    [0.655, 0.0815, 0.1225],
    [0.643, 0.071, 0.11],
  ]
  const at = (y) => vec(0, y - BARS[1], -0.543 - BARS[2] + (y - 0.735) * 0.02)
  put(
    b,
    loft(
      walls.map(([y, deep, wide]) => ring(at(y), X, Z, wide, deep, 4.6, 44)),
      0.7,
    ),
    ink,
    'plastic',
  )
  // Bracket back to the clamps, screws, and the teal cable lock on the front.
  soft(b, 0, 0.626 - BARS[1], -0.545 - BARS[2], 0.09, 0.012, 0.17, 0.005, coal, 'metal')
  for (const i of [-1, 1])
    soft(b, i * 0.03, 0.65 - BARS[1], -0.47 - BARS[2], 0.014, 0.05, 0.04, 0.005, coal, 'metal')
  if (fine)
    for (const i of [-1, 1])
      b.cyl(i * 0.152, 0.795 - BARS[1], -0.49 - BARS[2], 0.013, 0.006, steel, 'metal', 0, 0, PI / 2)
  const front = at(0.75).add(vec(0.05, 0, -0.1025))
  soft(b, front.x, front.y, front.z, 0.024, 0.042, 0.012, 0.005, teal, 'vinyl', 0, 0.13)
  soft(b, front.x + 0.012, front.y, front.z + 0.002, 0.014, 0.022, 0.01, 0.004, teal, 'vinyl', 0, 0.13)
  if (fine) b.cyl(front.x, front.y, front.z - 0.0062, 0.01, 0.002, 0x0d0e0f, 'plastic', 0, PI / 2 + 0.13)
}

const tread = [
  [0.196, -0.022],
  [0.2, -0.0265],
  [0.212, -0.0295],
  [0.226, -0.0295],
  [0.2375, -0.0255],
  [0.2455, -0.0165],
  [0.249, -0.007],
  [0.2495, 0],
]
const rim = [
  [0.2, -0.0225],
  [0.183, -0.0215],
  [0.172, -0.018],
  [0.1655, -0.012],
  [0.1635, 0],
]
const both = (half) =>
  [...half, ...half.map(([r, x]) => [r, -x]).reverse()].filter((p, i, a) => !i || p[1] !== a[i - 1][1])
const block = new T.BoxGeometry()
function wheel(b, hub) {
  const segments = fine ? 56 : 14
  b.profile(0, 0, 0, both(tread), 1, 1, 1, rubber, 'tire', 0, 0, PI / 2, segments)
  b.profile(0, 0, 0, both(rim).reverse(), 1, 1, 1, ink, 'rim', 0, 0, PI / 2, segments)
  for (const side of [-1, 1]) {
    const stripe = new T.TorusGeometry(0.1915, 0.0072, fine ? 6 : 3, segments)
    b.add(stripe, side * 0.0222, 0, 0, 1, 1, 0.35, teal, 'vinyl', PI / 2)
  }
  if (fine)
    // Slanted lugs meet over the crown and wrap onto the shoulders.
    for (let i = 0; i < 42; i++)
      for (const side of [-1, 1]) {
        const a = ((i + (side > 0 ? 0.5 : 0)) * PI) / 21
        for (const [x, r, wide, thick, long, roll] of [
          [0.0098, 0.2465, 0.0175, 0.0045, 0.0235, 0.12],
          [0.0225, 0.2385, 0.013, 0.0045, 0.0215, 0.8],
        ]) {
          const spin = new T.Euler(-a, 0, 0),
            turn = new T.Quaternion().setFromEuler(spin),
            tilt = new T.Quaternion().setFromEuler(new T.Euler(0, side * 0.42, -side * roll)),
            e = new T.Euler().setFromQuaternion(turn.multiply(tilt), 'YXZ')
          b.add(
            block,
            side * x,
            Math.cos(a) * r,
            -Math.sin(a) * r,
            wide,
            thick,
            long,
            0x1a1b1c,
            'tire',
            e.y,
            e.x,
            e.z,
          )
        }
      }
  // Hub motor: a finned drum with a bolted cover on each side.
  const drum = [
    [0, -0.047],
    [0.026, -0.046],
    [0.03, -0.041],
    [hub - 0.016, -0.036],
    [hub - 0.004, -0.031],
    [hub, -0.024],
    [hub, 0],
  ]
  b.profile(0, 0, 0, both(drum), 1, 1, 1, coal, 'rim', 0, 0, PI / 2, fine ? 40 : 10)
  for (const side of [-1, 1])
    if (fine)
      for (let i = 0; i < 9; i++) {
        const a = (i * PI * 2) / 9,
          r = (hub + 0.02) / 2
        b.add(
          block,
          side * 0.0385,
          Math.sin(a) * r,
          Math.cos(a) * r,
          0.006,
          0.0045,
          hub - 0.036,
          ink,
          'rim',
          0,
          -a + 0.35,
        )
        b.cyl(
          side * 0.0365,
          Math.sin(a + 0.2) * (hub - 0.01),
          Math.cos(a + 0.2) * (hub - 0.01),
          0.007,
          0.005,
          steel,
          'rim',
          0,
          0,
          PI / 2,
        )
      }
  // Five pairs of cast spokes, joined where they meet the rim.
  for (let i = 0; i < 5; i++) {
    const a = (i * PI * 2) / 5 + PI / 2,
      from = hub - 0.006,
      long = 0.169 - from
    for (const k of fine ? [-1, 1] : [0]) {
      const r = from + long / 2,
        w = k * 0.0125
      const y = Math.sin(a) * r + Math.cos(a) * w,
        z = Math.cos(a) * r - Math.sin(a) * w
      soft(b, 0, y, z, 0.022, fine ? 0.0095 : 0.03, long, 0.004, ink, 'rim', 0, -a)
    }
    if (fine)
      for (const [r, wide] of [
        [0.1615, 0.036],
        [from + 0.006, 0.034],
      ])
        soft(b, 0, Math.sin(a) * r, Math.cos(a) * r, 0.024, wide, 0.012, 0.004, ink, 'rim', 0, -a)
  }
  if (fine) b.cyl(0, Math.sin(-0.9) * 0.15, Math.cos(-0.9) * 0.15, 0.007, 0.028, coal, 'rim', 0, 0.9 - PI / 2)
}
// A two-legged stand on a ribbed rubber boot, measured from its hinge.
function stand(b) {
  const boot = Array.from({ length: 15 }, (_, i) => [i % 2 ? 0.0225 : 0.0275, 0.012 - i * 0.0055])
  b.profile(0, 0, 0, boot.reverse(), 1, 1, 1, 0x141516, 'plastic', 0, 0, 0, fine ? 22 : 8)
  b.cyl(0, -0.03, 0, 0.042, 0.075, 0x141516, 'plastic')
  const leg = (i) =>
    [
      [0, -0.066, 0.021, 0.017],
      [0.026, -0.073, 0.021, 0.016],
      [0.046, -0.094, 0.021, 0.0125],
      [0.07, -0.14, 0.0205, 0.0105],
      [0.104, -0.198, 0.02, 0.0095],
    ].map(([x, y, deep, thick], k, all) => {
      const [p, q] = [all[Math.max(0, k - 1)], all[Math.min(4, k + 1)]],
        along = vec(i * (q[0] - p[0]), q[1] - p[1], 0).normalize()
      return ring(vec(i * x, y, 0), Z, vec(-along.y, along.x, 0), deep, thick, 4, 16)
    })
  put(
    b,
    loft(
      [
        ...leg(-1).reverse(),
        ...leg(1)
          .slice(1)
          .map((r) => [...r].reverse()),
      ],
      0.6,
    ),
    coal,
    'metal',
  )
}

// From further off everything shares one finish, so a whole bike is a single draw.
const plain =
  (paint, x = 0, y = 0, z = 0) =>
  (b) => {
    const flat = Object.create(b)
    flat.add = (form, px, py, pz, w, h, d, color, type, ...turn) =>
      b.add(form, px + x, py + y, pz + z, w, h, d, color, 'plastic', ...turn)
    paint(flat)
  }
// Pieces that blow clear of the frame, and the side each comes to rest on.
const loose = {
  saddle: [saddle, [0, 0, 1]],
  mudguard: [mudguard, [1, 0, 0]],
  basket: [basket, [0, 0, -1]],
  helm: [helm, [1, 0, 0]],
}
let kit
function parts() {
  if (kit) return kit
  const hubs = [0.068, 0.096],
    hub = (i) => (b) => wheel(b, hubs[i])
  const pieces = Object.fromEntries(Object.entries(loose).map(([k, [paint]]) => [k, make(true, paint)]))
  // The wordmark runs down both sides of the seat tower.
  const tower = make(true, frame).children.reduce((a, m) => a.add(m), new T.Group())
  const side = (b) => {
    for (const i of [-1, 1]) {
      const lean = vec(0, -0.96, -0.28)
      decal(
        b,
        area.word,
        tower,
        vec(i * 0.055, 0.475, 0.227),
        lean,
        vec(0, 0.28 * i, -0.96 * i),
        0.232,
        0.0965,
        10,
        5,
      )
    }
  }
  const skin = make(true, mudguard),
    tub = make(true, basket)
  const tag = (id) => (b) => {
    const slope = vec(0, 0.24, -0.97).normalize()
    decal(b, area.number(id), skin, vec(0, 0.62, 0.72), X, slope, 0.07, 0.029, 6, 4)
  }
  const dash = (id) => (b) => {
    const up = vec(0, 0.28, -0.96).normalize()
    decal(b, area.code, null, vec(0, 0.0405, 0.0055), X, up, 0.031, 0.039)
    decal(b, area.number(id), tub, vec(-0.042, 0.755 - BARS[1], -0.42), vec(-1, 0, 0), Y, 0.082, 0.034, 6, 3)
  }
  const [x, y, z] = BARS
  kit = {
    whole: make(true, frame, saddle, mudguard),
    front: make(true, helm, basket),
    frame: make(true, frame),
    hubs: [0, 1].map((i) => make(true, hub(i))),
    stand: make(true, stand),
    pieces,
    word: make(true, side),
    prints: veo.numbers.map((_, id) => make(true, side, tag(id))),
    dashes: veo.numbers.map((_, id) => make(true, dash(id))),
    far: coarse(() =>
      make(
        false,
        plain(frame),
        plain(saddle),
        plain(mudguard),
        plain(helm, x, y, z),
        plain(basket, x, y, z),
        ...AXLES.map((at, i) => plain(hub(i), 0, TIRE, at)),
      ),
    ),
  }
  return kit
}
export function veoBike(id, clock) {
  const { whole, front, frame, hubs, stand, pieces, word, prints, dashes, far } = parts()
  const bike = new Rig(clock, sheet, MASS),
    { base, body } = bike
  bike.whole = bike.use(whole, body)
  bike.use(prints[id], bike.whole)
  bike.far = bike.use(far, body)
  bike.use(word, bike.far)
  bike.frame = bike.use(frame, body)
  bike.use(word, bike.frame)
  bike.fit = { bars: BARS, saddle: SADDLE, board: BOARD }
  bike.stand = new T.Group()
  bike.stand.position.set(...STAND)
  body.add(bike.stand)
  bike.use(stand, bike.stand)
  // The handlebar, basket, fork and front wheel swing together.
  bike.helm = new T.Group()
  bike.helm.position.set(...BARS)
  body.add(bike.helm)
  bike.front = bike.use(front, bike.helm)
  bike.use(dashes[id], bike.front)
  bike.panels = Object.entries(loose).map(([k, [, down]]) =>
    bike.hinge(pieces[k], down, null, k === 'helm' || k === 'basket' ? bike.helm : body),
  )
  bike.wheels = [
    bike.hinge(hubs[0], [1, 0, 0], [0, TIRE - BARS[1], AXLES[0] - BARS[2]], bike.helm),
    bike.hinge(hubs[1], [1, 0, 0], [0, TIRE, AXLES[1]], base),
  ]
  // The simple copy casts the shadow for the detailed one, which saves drawing it all twice. The wheels cast their own
  // only once they come off.
  const meshes = (...groups) => {
    const list = []
    for (const g of groups) g.traverse((m) => m.isMesh && !m.renderOrder && list.push(m))
    return list
  }
  bike.casters = meshes(bike.far, bike.frame, ...bike.panels)
  bike.shy = meshes(...bike.wheels)
  return bike.settle()
}
