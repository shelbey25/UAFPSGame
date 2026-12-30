// Map coordinates and names come from quad.json. The sculptures are original
// abstractions. The bronze figures have no individual facial features.
import { Batch } from './batch.js'
import * as T from './three.module.js'

const tau = 2 * Math.PI,
  stone = 0xc4bba5,
  pale = 0xe9dfc8,
  bronze = 0x805b3d
const shadow = 0x544031,
  brass = 0xbf9061,
  patina = 0x537b70

function orientation(x, z, paths) {
  let best = Infinity,
    yaw = 0
  for (const { pts, kind } of paths) {
    if (kind !== 'footway') continue
    for (let i = 1; i < pts.length; i++) {
      const [x1, z1] = pts[i - 1],
        [x2, z2] = pts[i],
        u = x2 - x1,
        v = z2 - z1
      const f = Math.max(0, Math.min(1, ((x - x1) * u + (z - z1) * v) / (u * u + v * v || 1)))
      const dx = x1 + u * f - x,
        dz = z1 + v * f - z
      const d = dx * dx + dz * dz
      if (d < best) {
        best = d
        yaw = Math.atan2(dx, dz)
      }
    }
  }
  return yaw
}

// Shared atlas of routed name plates. No invented dates or quotations.
function plaques(landmarks) {
  if (typeof document === 'undefined') return null
  const names = landmarks.map((p) => p.name).filter(Boolean)
  const rows = Math.ceil(names.length / 4)
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = rows * 128
  const g = canvas.getContext('2d')
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  names.forEach((name, i) => {
    g.save()
    g.translate((i % 4) * 512, Math.floor(i / 4) * 128)
    g.fillStyle = '#302922'
    g.fillRect(0, 0, 512, 128)
    g.strokeStyle = '#cea36e'
    g.lineWidth = 3
    g.strokeRect(9, 9, 494, 110)
    g.lineWidth = 1
    g.strokeRect(14, 14, 484, 100)
    g.fillStyle = '#ffe4ae'
    for (const x of [24, 488])
      for (const y of [24, 104]) {
        g.beginPath()
        g.arc(x, y, 4, 0, tau)
        g.fill()
      }
    const text = name.toUpperCase()
    g.font = 'bold 37px Georgia, serif'
    const split = text.indexOf(' ', Math.floor(text.length * 0.37))
    if (g.measureText(text).width > 445 && split > 0) {
      g.font = 'bold 33px Georgia, serif'
      g.fillText(text.slice(0, split), 256, 46, 437)
      g.fillText(text.slice(split + 1), 256, 84, 437)
    } else g.fillText(text, 256, 67, 444)
    g.restore()
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshStandardMaterial({ map, metalness: 0.23, roughness: 0.52 })
  function panel(name) {
    const i = names.indexOf(name)
    const geometry = new T.PlaneGeometry(1, 1),
      uv = geometry.attributes.uv
    for (let k = 0; k < uv.count; k++)
      uv.setXY(
        k,
        ((i % 4) + 0.005 + 0.99 * uv.getX(k)) / 4,
        1 - (Math.floor(i / 4) + 0.01 + 0.98 * (1 - uv.getY(k))) / rows,
      )
    return geometry
  }
  return { material, panel }
}

function localModel(batch, labels, obstacles, { pt: [x, z], name }, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  function world(u, v) {
    return [x + u * c + v * s, z - u * s + v * c]
  }
  function add(geo, u, y, v, w, h, d, color, key = 'cast', ry = 0, rx = 0, rz = 0) {
    const [a, b] = world(u, v)
    batch.add(geo, a, y, b, w, h, d, color, key, yaw + ry, rx, rz)
  }
  function box(u, y, v, w, h, d, color, key = 'plain', ry = 0, rx = 0, rz = 0) {
    const [a, b] = world(u, v)
    batch.box(a, y, b, w, h, d, color, key, yaw + ry, rx, rz)
  }
  function oval(u, y, v, w, h, d, color, ry = 0, rx = 0, rz = 0) {
    const [a, b] = world(u, v)
    batch.oval(a, y, b, w, h, d, color, 'cast', yaw + ry, rx, rz)
  }
  function pipe(points, r, color, q = 10) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const steps = points.length * 4
    const geo = new T.TubeGeometry(curve, steps, 1, q, false)
    const pos = geo.attributes.position
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        mid = curve.getPointAt(t)
      const rad = typeof r === 'number' ? r : r(t)
      for (let j = 0; j <= q; j++) {
        const k = i * (q + 1) + j
        pos.setXYZ(
          k,
          mid.x + (pos.getX(k) - mid.x) * rad,
          mid.y + (pos.getY(k) - mid.y) * rad,
          mid.z + (pos.getZ(k) - mid.z) * rad,
        )
      }
    }
    add(geo, 0, 0, 0, 1, 1, 1, color)
  }
  function label(y, v, w, u = 0) {
    box(u, y, v, w + 0.045, w * 0.25 + 0.045, 0.049, brass, 'cast')
    if (labels) add(labels.panel(name), u, y, v + 0.028, w, w * 0.25, 1, 0xffffff, 'lettering')
  }
  function block(u, v, r) {
    const [a, b] = world(u, v)
    obstacles.push({ x: a, z: b, r })
  }
  return { world, add, box, oval, pipe, label, block }
}

function mound({ add, box, label, block }) {
  // Match the smooth walkable hill used by district.floor().
  const rings = 24,
    sides = 60,
    vertices = [],
    uv = [],
    faces = []
  for (let i = 0; i <= rings; i++) {
    const r = i / rings
    for (let k = 0; k < sides; k++) {
      const x = 9.2 * r * Math.sin((tau * k) / sides),
        z = 7.2 * r * Math.cos((tau * k) / sides)
      vertices.push(x, 1.45 * (1 - r * r) ** 2, z)
      uv.push(x / 4.6, z / 4.6)
      if (!i) continue
      const a = (i - 1) * sides + k,
        b = (i - 1) * sides + ((k + 1) % sides)
      faces.push(a, a + sides, b + sides)
      if (i > 1) faces.push(a, b + sides, b)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  add(geo, 0, 0, 0, 1, 1, 1, 0xedf3e0, 'sod')
  box(0, 0.35, 6.55, 1.16, 0.75, 0.5, stone, 'concrete')
  box(0, 0.745, 6.55, 1.24, 0.11, 0.58, pale)
  label(0.485, 6.818, 0.86)
  block(0, 6.55, 0.6)
}

function historicMarker({ box, label, block }) {
  box(0, 0.09, 0, 0.68, 0.18, 0.52, stone, 'concrete')
  box(0, 0.183, 0, 0.56, 0.044, 0.43, pale)
  box(0, 0.652, 0, 0.373, 0.925, 0.266, stone, 'tile')
  box(0, 1.07, 0, 0.465, 0.128, 0.35, pale)
  box(0, 1.314, 0, 0.985, 0.44, 0.112, shadow, 'cast')
  box(0, 1.54, 0, 1.026, 0.05, 0.15, brass, 'cast')
  label(1.312, 0.062, 0.914)
  block(0, 0, 0.39)
}

function figure({ box, add, oval, pipe, label, block }, i) {
  box(0, 0.111, 0, 1.89, 0.221, 1.54, stone, 'concrete')
  box(0, 0.259, 0, 1.668, 0.105, 1.37, pale)
  box(0, 0.746, 0, 1.547, 0.9, 1.278, stone, 'tile')
  box(0, 1.216, 0, 1.677, 0.119, 1.387, pale)
  box(0, 1.295, 0, 1.396, 0.065, 1.184, shadow, 'cast')
  label(0.77, 0.656, 1.15)
  block(0, 0, 0.983)
  // Faceted, non-portrait figures on the curved Walk of Champions.
  const form = new T.IcosahedronGeometry(0.5, 1)
  const sign = i % 2 ? 1 : -1
  for (const a of [-1, 1]) {
    const v = 0.145 * a * sign,
      x = a * (0.219 + 0.022 * (i % 3))
    oval(x, 1.394, v + 0.055, 0.215, 0.161, 0.4, shadow, 0.09 * a)
    pipe(
      [
        [x, 1.394, v],
        [a * 0.212, 1.933, 0.058 + v * 0.47],
        [a * 0.136, 2.44, -0.04],
      ],
      (t) => 0.1 + 0.059 * t,
      bronze,
    )
  }
  const profile = [
    [0.115, 2.354],
    [0.305, 2.398],
    [0.313, 2.47],
    [0.249, 2.683],
    [0.351, 3],
    [0.352, 3.058],
    [0.184, 3.141],
    [0.103, 3.171],
  ]
  add(
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      11,
    ),
    0,
    0,
    0,
    1,
    1,
    0.694,
    bronze,
  )
  oval(0, 3.16, 0.011, 0.18, 0.34, 0.198, shadow)
  add(form, 0.027 * sign, 3.358, 0.04, 0.266, 0.405, 0.287, brass, 'cast', sign * 0.21, 0.043)
  for (const a of [-1, 1]) {
    const up = (i === 1 || i === 4) && a === sign
    const wrist = up
      ? [a * 0.49, 3.298, 0.239]
      : i === 2 || i === 0
        ? [-a * 0.17, 2.73 + a * 0.084, 0.276]
        : [a * 0.371, 2.303, 0.157]
    const middle = up ? [a * 0.494, 2.886, 0.25] : [a * 0.405, 2.666, 0.071]
    pipe([[a * 0.225, 3.016, 0], middle, wrist], (t) => 0.123 - 0.057 * t, bronze)
    oval(...wrist, 0.138, 0.189, 0.123, brass)
  }
}

function elephant({ box, add, oval, pipe, block, label }) {
  box(0, 0.19, 0, 3.17, 0.362, 5.58, stone, 'concrete')
  box(0, 0.42, 0, 3.26, 0.151, 5.673, pale)
  label(0.235, 2.794, 1.03)
  block(0, -1.26, 1.72)
  block(0, 1.26, 1.72)
  oval(0, 2.768, -0.348, 2.11, 2.482, 3.831, bronze)
  oval(0, 3.26, 1.295, 1.732, 1.971, 1.626, bronze)
  oval(0, 2.751, 1.598, 1.147, 1.241, 0.95, shadow)
  const ridge = new T.TorusGeometry(0.5, 0.022, 6, 24)
  for (const a of [-1, 1]) {
    for (const v of [-1.456, 0.822]) {
      const x = a * 0.662
      const offset = v > 0 ? a * 0.222 : -a * 0.155
      const foot = v + offset
      pipe(
        [
          [x, 0.66, foot],
          [x, 1.196, foot - 0.012],
          [x, 1.748, v - 0.105],
          [x * 0.876, 2.24, v],
          [x * 0.705, 2.82, v],
        ],
        (t) => 0.237 + 0.146 * t + 0.048 * Math.cos(t * 2 * tau),
        bronze,
        16,
      )
      oval(x, 0.646, foot, 0.582, 0.308, 0.666, bronze)
      for (let i = -1; i <= 1; i++)
        oval(x + i * 0.14, 0.58, foot + 0.274 - i * i * 0.045, 0.13, 0.155, 0.096, brass)
      for (let j = 0; j < 3; j++)
        add(ridge, x, 0.789 + 0.053 * j, foot, 0.559, 0.558, 0.559, shadow, 'cast', 0, Math.PI / 2)
    }
    // Swept ears, a raised trunk and tapering tusks distinguish this
    // original elephant study from the smaller monuments on the walk.
    oval(a * 1.07, 3.329, 1.02, 1.616, 1.752, 0.277, bronze, a * 0.53, 0, -a * 0.268)
    oval(a * 1.125, 3.361, 1.157, 1.283, 1.471, 0.23, shadow, a * 0.53, 0, -a * 0.268)
    oval(a * 0.529, 3.403, 1.907, 0.184, 0.113, 0.084, shadow, a * 0.34)
    oval(a * 0.529, 3.404, 1.945, 0.074, 0.071, 0.051, brass)
    pipe(
      [
        [a * 0.444, 2.901, 1.807],
        [a * 0.622, 2.775, 2.168],
        [a * 0.842, 2.912, 2.57],
        [a * 0.924, 3.063, 2.822],
      ],
      (t) => 0.139 * (1 - t) ** 0.72 + 0.004,
      0xb7894b,
      12,
    )
  }
  pipe(
    [
      [0, 3.363, 1.714],
      [0.016, 3.212, 2.162],
      [-0.073, 3.528, 2.614],
      [-0.21, 4.262, 2.833],
      [-0.335, 5.101, 2.514],
      [-0.178, 5.635, 2.763],
    ],
    (t) => 0.353 - 0.252 * t + 0.009 * Math.sin(t * 115),
    bronze,
    18,
  )
  oval(-0.173, 5.642, 2.762, 0.266, 0.146, 0.241, bronze, 0, 0.384)
  pipe(
    [
      [0, 3.021, -2.076],
      [0.167, 2.42, -2.31],
      [0.214, 1.594, -2.486],
    ],
    0.052,
    shadow,
  )
  oval(0.215, 1.517, -2.492, 0.123, 0.381, 0.147, shadow)
}

function artwork({ add, oval, pipe, box, label, block }, name) {
  box(0, 0.103, 0, 1.272, 0.207, 1.233, stone, 'concrete')
  box(0, 0.358, 0, 1.036, 0.347, 0.988, stone, 'tile')
  label(0.36, 0.501, 0.855)
  block(0, 0, 0.757)
  const hoop = new T.TorusGeometry(0.5, 0.052, 10, 44)
  if (name.includes('Spiral')) {
    const pts = []
    for (let i = 0; i <= 40; i++) {
      const a = -i * 0.327,
        r = 0.956 * Math.exp(-i * 0.041)
      pts.push([Math.sin(a) * r, 1.433 - r * Math.cos(a), Math.sin(a * 0.5) * 0.152])
    }
    pipe(pts, 0.075, brass)
  } else if (name.includes('Rings')) {
    box(0, 0.61, 0, 0.16, 0.235, 0.17, shadow, 'cast')
    for (let i = 0; i < 3; i++)
      add(
        hoop,
        0.282 * Math.sin((tau * i) / 3),
        1.32 + 0.24 * Math.cos((tau * i) / 3),
        0,
        1.13,
        1.13,
        1.13,
        [bronze, brass, patina][i],
        'cast',
        i * 0.31 - 0.245,
        i * 0.25,
      )
  } else if (name.includes('Riverstone') || name.includes('Brancusi')) {
    for (let i = 0; i < 4; i++)
      add(
        new T.DodecahedronGeometry(0.5, 1),
        Math.sin(i) * 0.107,
        0.77 + i * 0.392,
        0,
        1.082 - i * 0.103,
        0.568,
        0.779 - i * 0.079,
        i % 2 ? bronze : patina,
        'cast',
        i * 0.62,
        0.081,
        0.097 * Math.cos(i),
      )
  } else if (name.includes('Vessel') || name.includes('Pent')) {
    const p = [
      [0.231, 0.529],
      [0.414, 0.789],
      [0.637, 1.317],
      [0.288, 1.847],
      [0.345, 2.086],
      [0.267, 2.087],
      [0.231, 1.894],
      [0, 1.525],
    ]
    add(
      new T.LatheGeometry(
        p.map((a) => new T.Vector2(...a)),
        name.includes('Pent') ? 5 : 12,
      ),
      0,
      0,
      0,
      1,
      1,
      1,
      patina,
    )
    add(hoop, 0, 1.323, 0, 1.201, 1.201, 1.174, brass, 'cast', 0, Math.PI / 2)
  } else if (name.includes('Wagon')) {
    for (const a of [-1, 1])
      for (const j of [-1, 1]) add(hoop, a * 0.429, 0.841, 0.41 * j, 0.598, 0.598, 0.598, bronze)
    box(0, 1.072, 0, 1.391, 0.28, 0.707, patina, 'cast')
    pipe(
      [
        [-0.51, 1.095, 0],
        [0.236, 1.768, 0.1],
        [0.662, 2.083, 0.183],
      ],
      0.052,
      brass,
    )
  } else if (name.includes('Phoenix') || name.includes('Icarus')) {
    const span = name.includes('Icarus') ? 1.311 : 0.832
    for (const a of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const k = i * 0.121
        pipe(
          [
            [0, 0.518, 0],
            [a * (0.221 + k), 1.37, 0.175],
            [a * span * (1.35 - k), 1.787 + k * 1.795, -0.14],
          ],
          (t) => 0.012 + 0.072 * Math.sin(t * Math.PI),
          i % 2 ? brass : bronze,
        )
      }
  } else {
    const gold = name.includes('Goldie')
    add(
      new T.TorusKnotGeometry(0.525, 0.091, 74, 8, gold ? 2 : 3, name.includes('Flourish') ? 4 : 5),
      0,
      1.33,
      0,
      1.19,
      1.093,
      0.838,
      gold ? brass : patina,
      'cast',
      gold ? 0.36 : -0.48,
      0.228,
    )
    oval(0, 0.688, 0, 0.273, 0.466, 0.215, bronze)
  }
}

export function monuments(scene, mat, data) {
  const batch = new Batch()
  const obstacles = []
  const labels = plaques(data.landmarks)
  let i = 0
  for (const marker of data.landmarks) {
    const {
      pt: [x, z],
      kind,
      name,
    } = marker
    if (!name || kind === 'flagpole') continue
    const m = localModel(
      batch,
      labels,
      obstacles,
      marker,
      kind === 'mound' ? 0 : orientation(x, z, data.paths),
    )
    if (kind === 'mound') mound(m)
    else if (kind === 'plaque') historicMarker(m)
    else if (name === 'Tuska') elephant(m)
    else if (kind === 'statue' && name.endsWith('Statue')) figure(m, i++)
    else artwork(m, name)
  }
  const cast = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.67, roughness: 0.49 })
  const group = batch.build(scene, { ...mat, cast, sod: mat.grass, lettering: labels?.material })
  group.name = 'Quad and campus monuments'
  return obstacles
}
