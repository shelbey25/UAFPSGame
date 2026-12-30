// Original architectural studies. X east, -Z north, dimensions in metres.
// The campus street grid is 8° clockwise from north, the field about 3.5°.
// Every facade is drawn in its own frame with the visitor looking down -Z.
import * as T from './three.module.js'
import { landmarkPlan } from './walking-plan.js'
import { Batch } from './batch.js'

const pi = Math.PI,
  sides = [-1, 1]
const limestone = 0xe5d7bd,
  chalk = 0xfffae8,
  sand = 0xcab89b,
  masonry = 0xf3d6be
const bronze = 0x5a4936,
  slate = 0x555a5c,
  charcoal = 0x25272a,
  metal = 0x444445
const glass = 0x527082,
  crimson = 0x8b1933
const renderers = { chimes, library, mansion, house, smith, stadium }

export function special(scene, mat, buildings) {
  const { ids, entries, placements } = landmarkPlan(buildings)
  for (const frame of placements) buildLandmark(scene, mat, frame)
  return { ids, entries }
}

export function buildLandmark(scene, mat, { kind, name, x, z, yaw, entry }) {
  const group = new T.Group()
  group.name = name
  group.position.set(x, 0, z)
  group.rotation.y = yaw
  const b = new Batch()
  renderers[kind](b, group, entry)
  // The facade scans cover roughly fourteen standard brick courses.
  for (const key of ['brick', 'heritage']) {
    const part = b.parts.get(key)
    if (!part) continue
    const factor = key === 'brick' ? 2.68 : 2.39
    for (let i = 0; i < part.uv.length; i++) part.uv[i] *= factor
    if (key === 'heritage') {
      // Buff ironspot facing brick at Smith Hall.
      for (let i = 0; i < part.rgb.length; i++) part.rgb[i] *= 1.6
    }
  }
  b.build(group, mat)
  scene.add(group)
  return group
}

// The letters are rasterized locally. The stone face remains visible between letters.
function letters(group, text, x, y, z, w, h, ink = '#392d21', yaw = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(2048, Math.max(256, text.length * 66))
  canvas.height = 112
  const ctx = canvas.getContext('2d')
  ctx.font = '600 96px Georgia,serif'
  ctx.fillStyle = ink
  const pitch = canvas.width / text.length
  ctx.textAlign = 'center'
  for (let i = 0; i < text.length; i++) ctx.fillText(text[i], (i + 0.5) * pitch, 86, pitch * 0.9)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, roughness: 0.86 }),
  )
  mesh.position.set(x, y, z)
  mesh.rotation.y = yaw
  mesh.receiveShadow = true
  group.add(mesh)
}

function beam(b, x, y, z, dx, dy, dz, thick, color = metal) {
  const len = Math.hypot(dx, dz)
  b.box(
    x + dx / 2,
    y + dy / 2,
    z + dz / 2,
    thick,
    thick,
    Math.hypot(len, dy),
    color,
    'plain',
    Math.atan2(dx, dz),
    -Math.atan2(dy, len),
  )
}

function rail(b, x, y, z, dx, dy, dz, count, height = 0.98, ornate = false) {
  beam(b, x, y + height, z, dx, dy, dz, 0.048, charcoal)
  for (let i = 0; i <= count; i++) {
    const u = i / count,
      width = i && i < count ? 0.026 : 0.06
    b.box(x + u * dx, y + u * dy + height / 2, z + u * dz, width, height, width, charcoal)
    if (ornate && i % 2)
      b.box(
        x + u * dx,
        y + u * dy + height / 2,
        z + u * dz,
        0.115,
        0.115,
        0.085,
        bronze,
        'plain',
        0,
        0,
        pi / 4,
      )
  }
}

// Flat framed glass for curtain walls and divided sash windows.
function windowGrid(b, x, y, z, w, h, nx = 3, ny = 5, frame = limestone, yaw = 0, tint = glass) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  function pane(u, v, off, width, height, thick, color, key = 'plain') {
    b.box(x + u * c + off * s, y + v, z - u * s + off * c, width, height, thick, color, key, yaw)
  }
  pane(0, 0, 0.045, w, h, 0.08, tint, 'sash')
  // Darker sill and brighter sky along the upper half of each window.
  const { pos, rgb } = b.parts.get('sash')
  for (let i = pos.length - 72; i < pos.length; i += 3) {
    const f = pos[i + 1] > y ? 1.67 : 0.44
    rgb[i] *= f
    rgb[i + 1] *= f
    rgb[i + 2] *= f
  }
  const muntin = w > 4 ? 0.108 : w > 1.35 ? 0.064 : 0.04
  for (let i = 0; i <= nx; i++)
    pane(w * (i / nx - 0.5), 0, 0.095, i && i < nx ? muntin : 0.105, h, 0.048, frame)
  for (let j = 0; j <= ny; j++)
    pane(0, h * (j / ny - 0.5), 0.106, w + 0.07, j && j < ny ? muntin : 0.105, 0.04, frame)
  if (w < 4) pane(0, -h / 2 - 0.07, 0.119, w + 0.28, 0.122, 0.224, frame)
}

function shutters(b, x, y, z, w, h) {
  windowGrid(b, x, y, z, w, h, 4, 7, chalk)
  for (const side of sides) {
    const a = x + side * w * 0.8
    b.box(a, y, z + 0.06, w * 0.53, h + 0.18, 0.12, 0x212a2a)
    for (let i = -6; i <= 6; i++) b.box(a, y + (i * h) / 14, z + 0.13, w * 0.4, 0.048, 0.045, 0x35403e)
  }
}

function crown(b, x, y, z, w, d, color = limestone) {
  for (const [offset, h, extra] of [
    [0, 0.12, 0.25],
    [0.16, 0.22, 0.44],
    [0.34, 0.15, 0.78],
    [0.48, 0.14, 0.58],
  ])
    b.box(x, y + offset, z, w + extra, h, d + extra, color)
}

function gable(b, x, y, z, width, rise, depth, color, trim = limestone) {
  const shape = new T.Shape()
  shape.moveTo(-width / 2, 0)
  shape.lineTo(width / 2, 0)
  shape.lineTo(0, rise)
  shape.closePath()
  b.add(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), x, y, z - depth, 1, 1, 1, color)
  for (const s of sides)
    b.box(
      x + (s * width) / 4,
      y + rise / 2,
      z - depth / 2,
      Math.hypot(width / 2, rise) + 0.21,
      0.16,
      depth + 0.29,
      trim,
      'plain',
      0,
      0,
      -s * Math.atan2(2 * rise, width),
    )
  b.box(x, y, z - depth / 2, width + 0.21, 0.13, depth + 0.22, trim)
}

function column(b, x, z, floor, height, d, color = limestone, fluted = true) {
  const base = d * 0.39
  b.box(x, floor + 0.065 * d, z, d * 1.35, 0.13 * d, d * 1.35, color)
  for (const [y, w, h] of [
    [0.18, 1.22, 0.13],
    [0.29, 1.08, 0.1],
    [0.36, 1.14, 0.08],
  ])
    b.cyl(x, floor + y * d, z, d * w, d * h, color)
  const shaft = height - base - 0.55 * d
  const shape = new T.CylinderGeometry(0.43, 0.5, 1, fluted ? 72 : 24, 1, true)
  if (fluted) {
    const a = shape.attributes.position
    for (let i = 0; i < a.count; i++)
      if ((i % 73) % 3) a.setXYZ(i, a.getX(i) * 0.96, a.getY(i), a.getZ(i) * 0.96)
    shape.computeVertexNormals()
  }
  b.add(shape, x, floor + base + shaft / 2, z, d, shaft, d, color)
  const top = floor + height
  for (const [offset, dia] of [
    [0.54, 0.93],
    [0.43, 1.04],
    [0.3, 1.14],
  ])
    b.cyl(x, top - offset * d, z, d * dia, 0.14 * d, color)
  for (const s of sides) {
    b.cyl(x + s * 0.59 * d, top - d * 0.35, z, d * 0.42, d * 1.14, color, 'plain', 0, pi / 2)
    b.cyl(x + s * 0.59 * d, top - d * 0.35, z + 0.58 * d, d * 0.24, d * 0.045, sand, 'plain', 0, pi / 2)
  }
  b.box(x, top - 0.11 * d, z, 1.55 * d, 0.22 * d, 1.21 * d, color)
}

// Simple invented interiors leave the entire entry rectangle walkable.
// The thicker exterior blocks surround a real void rather than a painted door.
function lobby(b, entry, span, back, top, color, type, clear = 3.55) {
  const { door, width, depth, rise = 0 } = entry
  const sideWidth = (span - width) / 2
  for (const s of sides) {
    const x = (s * (span + width)) / 4
    b.box(x, top / 2, (door + back) / 2, sideWidth, top, door - back, color, type)
    b.box(s * (width / 2 + 0.014), rise + clear / 2, door - depth / 2, 0.05, clear, depth, chalk)
    b.box(s * (width / 2 - 0.02), rise + 0.42, door - depth / 2, 0.08, 0.84, depth, slate)
    b.box(s * (width / 2 + 0.1), rise + clear / 2, door + 0.067, 0.21, clear, 0.24, limestone)
  }
  const roof = rise + clear
  b.box(0, (roof + top) / 2, (door + back) / 2, width, top - roof, door - back, color, type)
  b.box(0, top / 2, (door - depth + back) / 2, width, top, door - depth - back, color, type)
  b.box(0, rise + clear / 2, door - depth + 0.021, width, clear, 0.08, chalk)
  b.box(0, (rise - 0.09) / 2, door - depth / 2, width, rise + 0.18, depth, limestone, 'concrete')
  b.box(0, roof - 0.02, door - depth / 2, width, 0.1, depth, chalk)
  b.box(0, roof - 0.05, door + 0.08, width + 0.7, 0.22, 0.35, limestone)
  // Interior finishes stay flush to leave a clear path back to the threshold.
  const leaves = Math.min(2.3, width * 0.9),
    z = door - depth + 0.087
  const matWidth = Math.min(width - 0.18, 2.45)
  b.box(0, rise + 0.053, door - 1.05, matWidth, 0.017, 1.44, crimson)
  b.box(0, rise + 0.064, door - 1.05, matWidth - 0.15, 0.011, 1.29, sand)
  b.box(0, rise + 0.073, door - 1.05, matWidth - 0.18, 0.011, 1.26, 0x622130)
  b.box(0, rise + 2.3, z, leaves + 0.16, 0.13, 0.19, bronze)
  for (const s of sides) {
    const x = (s * leaves) / 4,
      y = rise + 1.18
    b.box(x, y, z, leaves * 0.492, 2.22, 0.12, 0xa47352, 'timber')
    b.box(x, y - 0.61, z + 0.072, leaves * 0.38, 0.65, 0.024, bronze)
    windowGrid(b, x, y + 0.41, z + 0.079, leaves * 0.361, 0.96, 2, 3, bronze)
    b.cyl(s * 0.094, y - 0.17, z + 0.162, 0.041, 0.32, 0xbd8d4e, 'iron')
    b.box(s * (width / 2 - 0.047), rise + 0.91, door - depth / 2, 0.099, 0.095, depth, bronze)
    for (let d = 2.4; d < depth - 1.6; d += 2.7) {
      const a = (s * width) / 2,
        h = rise + 1.72
      b.box(a, h, door - d, 0.1, 1.08, 1.48, bronze)
      b.box(a - 0.05 * s, h, door - d, 0.039, 0.97, 1.38, sand)
      b.box(a - 0.066 * s, h, door - d, 0.027, 0.78, 1.19, 0x4e3d36)
      b.box(a - 0.08 * s, h + 0.21, door - d, 0.016, 0.061, 0.71, 0xe6c58d)
      for (let k = 0; k < 6; k++) {
        b.box(a - 0.08 * s, h + 0.05 - k * 0.051, door - d, 0.015, 0.012, 0.89 - (k % 3) * 0.057, limestone)
      }
    }
  }
  for (let i = 1; i < depth; i += 2.4) {
    b.cyl(0, roof - 0.14, door - i, 0.59, 0.15, bronze)
    b.cyl(0, roof - 0.23, door - i, 0.49, 0.045, chalk, 'lamp')
  }
}

function steps(b, { stairs, rise, landing, stairWidth, door }, fullWidth = stairWidth) {
  const n = Math.round(rise / 0.155),
    run = (stairs - landing) / n
  b.box(0, rise / 2, door + landing / 2, fullWidth, rise + 0.03, landing, limestone)
  for (let i = 0; i < n; i++) {
    const y = rise * (1 - i / n),
      z = door + landing + run * (i + 0.5)
    b.box(0, y / 2, z, stairWidth, y, run, limestone)
    b.box(0, y - 0.023, z + run / 2, stairWidth, 0.056, 0.075, chalk)
  }
  for (const s of sides) {
    const a = s * (stairWidth / 2 - 0.09)
    rail(b, a, rise, door + landing, 0, -rise, stairs - landing, Math.ceil(stairs - landing))
    if (stairWidth < 22)
      b.box(
        s * (stairWidth / 2 + 0.44),
        rise * 0.4,
        door + (stairs + landing) / 2,
        0.81,
        0.8 * rise,
        stairs - landing,
        sand,
      )
  }
}

function chimes(b, group, { compact = false } = {}) {
  // Four courses at the foot support an ashlar plinth with recessed door bays.
  for (let i = 0; i < 4; i++) {
    const side = compact ? 7.2 - i * 0.1 : 11.1 - i * 0.72
    b.box(0, 0.096 + i * 0.16, 0, side, 0.16, side, limestone)
    b.box(0, 0.162 + i * 0.16, 0, side + 0.06, 0.042, side + 0.06, chalk)
  }
  b.box(0, 3.4, 0, 6.12, 5.5, 6.12, sand)
  for (const s of sides)
    for (const t of sides) {
      const x = s * 2.38,
        z = t * 2.38
      b.box(x, 3.04, z, 2.02, 4.82, 2.02, limestone)
      for (let j = 1; j <= 8; j++) b.box(x, 0.67 + 0.56 * j, z, 2.028, 0.013, 2.028, sand)
    }
  for (const [y, span, h] of [
    [0.78, 6.91, 0.26],
    [5.41, 6.93, 0.23],
    [5.58, 6.79, 0.12],
    [5.93, 6.68, 0.61],
    [6.28, 6.83, 0.13],
    [6.46, 7.03, 0.24],
    [6.63, 7.34, 0.12],
    [6.84, 6.65, 0.35],
    [7.07, 6.43, 0.13],
    [7.23, 6.16, 0.21],
    [7.44, 5.87, 0.26],
  ])
    b.box(0, y, 0, span, h, span, limestone)

  for (const s of sides) {
    const yaw = s > 0 ? 0 : pi
    letters(group, 'DENNY CHIMES', 0, 5.94, s * 3.355, 4.02, 0.5, '#2d281f', yaw)
    b.box(0, 2.12, s * 3.117, 1.58, 2.92, 0.15, 0x352b20, 'iron')
    windowGrid(b, 0, 3.83, s * 3.127, 1.45, 0.63, 4, 2, charcoal, yaw)
    for (const j of sides) {
      b.box(0.94 * j, 2.48, s * 3.22, 0.25, 3.68, 0.36, limestone)
      for (const [y, height] of [
        [1.84, 1.63],
        [3, 0.47],
      ]) {
        b.box(0.38 * j, y, s * 3.202, 0.58, height, 0.052, bronze)
        b.box(0.38 * j, y, s * 3.23, 0.485, height - 0.13, 0.042, 0x3a3022)
      }
      b.cyl(0.114 * j, 2.15, s * 3.258, 0.043, 0.39, 0xaf905b, 'iron')
      for (let k = 0; k < 4; k++)
        b.box(j * 1.04, 3.97 + k * 0.127, s * 3.41, 0.166 + k * 0.04, 0.144, 0.173 + k * 0.069, limestone)
      for (const k of sides)
        beam(b, j * 0.34 - 0.34, 3.83 - k * 0.31, s * 3.254, 0.68, k * 0.62, 0, 0.031, charcoal)
    }
    b.box(0, 4.53, s * 3.35, 2.64, 0.23, 0.73, chalk)
    b.box(0, 4.76, s * 3.35, 2.48, 0.28, 0.4, limestone)
    b.box(s * 3.16, 2.8, 0, 0.2, 4.15, 2.6, limestone)
    b.box(s * 3.308, 2.11, 0, 0.11, 1.3, 1.5, bronze, 'iron')
    b.box(s * 3.37, 2.11, 0, 0.025, 1.17, 1.37, 0x44382a)
    for (const [text, y, w, h] of [
      ['DENNY CHIMES', 2.44, 1.15, 0.132],
      ['1929', 2.19, 0.44, 0.142],
      ['IN HONOR OF', 1.97, 0.78, 0.075],
      ['GEORGE H. DENNY', 1.83, 1.12, 0.085],
    ])
      letters(group, text, s * 3.39, y, 0, w, h, '#ead9a0', (s * pi) / 2)
  }
  // The brick shaft narrows continuously up to the limestone bell chamber.
  const shaft = new T.BoxGeometry()
  const pos = shaft.attributes.position,
    uv = shaft.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const taper = pos.getY(i) > 0 ? 0.873 : 1
    pos.setXYZ(i, pos.getX(i) * taper, pos.getY(i), pos.getZ(i) * taper)
    uv.setX(i, uv.getX(i) / pi)
  }
  shaft.computeVertexNormals()
  b.add(shaft, 0, 17.33, 0, 5.18, 19.62, 5.18, 0xffd1b8, 'brick')
  for (let i = 0; i < 4; i++) {
    const yaw = (i * pi) / 2,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    for (const y of [10.5, 17.86, 25.12]) {
      const r = 2.59 - 0.01675 * (y - 7.52)
      b.box(r * s, y, r * c, 0.365, 1.39, 0.065, 0x251c18, 'plain', yaw, -0.01675)
      b.box((r + 0.044) * s, y - 0.113, (r + 0.044) * c, 0.21, 1, 0.028, 0x746351, 'iron', yaw, -0.01675)
    }
    // Compact stone eagle silhouettes on the four corner piers.
    const angle = yaw + pi / 4,
      a = Math.sin(angle),
      d = Math.cos(angle)
    const x = 3.36 * a,
      z = 3.36 * d
    b.oval(x, 7.93, z, 0.67, 1.08, 0.65, limestone)
    b.oval(x + 0.13 * a, 8.43, z + 0.13 * d, 0.35, 0.38, 0.41, chalk)
    b.box(x + 0.33 * a, 8.41, z + 0.33 * d, 0.12, 0.11, 0.19, sand, 'plain', angle, 0.22)
    for (const side of sides) {
      for (let k = 0; k < 4; k++) {
        const dist = side * (0.19 + 0.093 * k)
        b.box(
          x + d * dist,
          7.87 + 0.04 * k,
          z - a * dist,
          0.126,
          1 - k * 0.13,
          0.35,
          limestone,
          'plain',
          angle,
          -0.23,
          side * 0.45,
        )
      }
    }
    const grid = (u, y, r, w, h, depth, col, roll = 0) =>
      b.box(u * c + r * s, y, r * c - u * s, w, h, depth, col, 'plain', yaw, 0, roll)
    for (let j = -1.5; j <= 1.5; j++) {
      grid(j * 1.094, 29.82, 1.94, 0.552, 4.19, 0.57, limestone)
      grid(j * 1.094, 31.53, 1.94, 0.627, 0.14, 0.66, chalk)
      grid(j * 1.094, 31.88, 1.94, 0.716, 0.147, 0.72, chalk)
    }
    for (let j = -1; j <= 1; j++) {
      const u = j * 1.094
      grid(u, 29.77, 1.784, 0.61, 4, 0.084, charcoal)
      grid(u, 29.77, 2.026, 0.026, 4, 0.035, slate)
      for (let k = 0; k < 5; k++) {
        const y = 28.17 + 0.767 * k
        grid(u, y, 2.02, 0.59, 0.033, 0.038, slate)
        for (const side of sides)
          for (const e of sides)
            grid(u + e * 0.14, y + side * 0.186, 2.026, 0.029, 0.482, 0.038, slate, side * e * 0.642)
      }
    }
  }
  for (const [y, w, h] of [
    [27.19, 4.86, 0.19],
    [27.46, 4.59, 0.41],
    [27.71, 4.45, 0.16],
    [32.01, 4.51, 0.23],
    [32.32, 4.38, 0.43],
    [32.63, 4.67, 0.22],
    [32.84, 4.93, 0.22],
    [33.03, 5.13, 0.16],
  ])
    b.box(0, y, 0, w, h, w, limestone)
  for (let i = 0; i < 6; i++) b.box(0, 33.26 + 0.28 * i, 0, 4.58 - 0.66 * i, 0.29, 4.58 - 0.66 * i, limestone)
  b.box(0, 34.927, 0, 1.17, 0.25, 1.17, limestone)
}

// A shallow arch of radial stone voussoirs frames the upper sash.
function arch(b, x, y, z, radius, width, color, depth = 0.24) {
  for (let i = 0; i < 13; i++) {
    const a = (pi * (i + 0.5)) / 13
    b.box(
      x + Math.cos(a) * radius,
      y + Math.sin(a) * radius,
      z,
      width,
      (radius + width * 0.33) * 0.248,
      depth,
      i === 6 ? chalk : color,
      'plain',
      0,
      0,
      a,
    )
  }
}

function library(b, group, entry) {
  lobby(b, entry, 27.8, -25.4, 20.6, limestone, 'plain', 3.72)
  // Three mapped stair axes run from local Z 26.8 to the edges of the
  // fan-shaped plaza at Z 37.9–39.6. The central flight meets the axial path.
  steps(b, entry, 28)
  for (const s of sides) {
    const x = s * 13.42
    b.box(x, 1.73, 30.37, 2.75, 3.46, 7.64, limestone)
    b.box(x, 3.52, 30.37, 2.91, 0.22, 7.81, chalk)
    b.box(x, 2.14, 34.21, 1.35, 0.83, 0.087, bronze, 'iron')
    for (let i = 0; i < 6; i++) b.box(x, 2.32 - 0.067 * i, 34.258, 0.9 - i * 0.061, 0.02, 0.013, sand)
    for (const y of [4.82, 10.62])
      windowGrid(b, s * 13.92, y, 18.57, 1.87, 3.39, 4, 8, limestone, (s * pi) / 2)
  }
  // The setback main stack, brick galleries and two lower pitched wings.
  b.box(0, 18.6, -8, 44.8, 7.1, 37.4, masonry, 'brick')
  b.box(0, 10.4, -25.4, 44.8, 20.8, 2.6, masonry, 'brick')
  crown(b, 0, 22.1, -8, 44.8, 37.4)
  for (const s of sides) {
    const x = s * 31.2
    const back = s === 1 ? -16 : -22
    b.box(x, 7.55, (17.58 + back) / 2, 16.25, 15.1, 17.58 - back, masonry, 'brick')
    b.box(s * 18.54, 7.55, -3.45, 9.28, 15.1, 37.9, masonry, 'brick')
    b.box(x, 1.47, 17.65, 16.28, 2.94, 0.32, sand)
    b.box(s * 18.53, 1.47, 15.56, 9.32, 2.94, 0.27, sand)
    for (const y of [3.1, 14.2]) {
      b.box(x, y, 17.69, 16.44, 0.49, 0.58, limestone)
      b.box(s * 18.5, y, 15.61, 9.42, 0.49, 0.47, limestone)
      b.box(s * 39.37, y, (17.55 + back) / 2, 0.44, 0.49, 17.7 - back, limestone)
    }
    crown(b, x, 14.9, (17.58 + back) / 2, 16.25, 17.58 - back)
    gable(b, x, 15.42, 17.95, 16.55, 3.92, 1.1, 0x99614c)
    gable(b, x, 15.42, back + 0.46, 16.55, 3.92, 0.61, 0x99614c)
    for (let i = -2; i <= 2; i++) {
      for (const y of [5.66, 11.65]) windowGrid(b, x + i * 3.03, y, back - 0.04, 1.47, 3, 3, 6, limestone, pi)
    }
    b.cyl(x, 17, 17.99, 1.45, 0.16, limestone, 'plain', 0, pi / 2)
    b.cyl(x, 17, 18.09, 1.18, 0.11, charcoal, 'plain', 0, pi / 2)
    for (const k of sides)
      b.box(x + k * 4.16, 17.25, (17.6 + back) / 2, 9.41, 0.31, 18 - back, slate, 'roof', 0, 0, -k * 0.431)
    for (let i = -2; i <= 2; i++) {
      const u = x + 3.05 * i
      b.box(u, 8.78, 17.62, 2.37, 10.57, 0.22, limestone)
      b.box(u, 8.78, 17.755, 1.65, 1.77, 0.07, sand)
      for (const y of [5.69, 11.65]) windowGrid(b, u, y, 17.79, 1.64, 3.53, 4, 8)
      windowGrid(b, u, 1.53, 17.85, 1.33, 1.65, 3, 4)
    }
    for (let i = 0; i < 3; i++) {
      const u = s * (15.64 + i * 3.04)
      windowGrid(b, u, 5.63, 15.52, 1.53, 3.12, 3, 7)
      arch(b, u, 7.23, 15.6, 0.83, 0.19, limestone)
      windowGrid(b, u, 11.57, 15.52, 1.54, 2.9, 3, 6)
    }
    for (let j = 0; j < 8; j++)
      for (const y of [5.7, 11.6])
        windowGrid(b, s * 39.36, y, back + 2 + 4.1 * j, 1.55, 3.2, 3, 6, limestone, (s * pi) / 2)
  }
  for (let i = -6; i <= 6; i++) {
    for (const y of [5.3, 10.2, 15.1]) windowGrid(b, i * 3.24, y, -26.71, 1.7, 2.93, 3, 6, limestone, pi)
  }
  // Eight fluted Ionic columns stand in front of the recessed stone wall.
  for (let j = -3.5; j <= 3.5; j++) column(b, 3.13 * j, 25.79, entry.rise, 10.81, 1.23)
  for (const s of sides) {
    b.box(s * 13.24, 9.02, 24.17, 1.37, 10.8, 5.2, limestone)
    b.box(s * 12.93, 3.86, 25.07, 1.99, 0.68, 3.24, sand)
    for (const x of [3.2, 6.4, 9.6]) windowGrid(b, s * x, 10.9, 21.63, 1.61, x === 9.6 ? 4.25 : 2.6, 4, 7)
    windowGrid(b, s * 3.23, 5.69, 21.64, 1.97, 3.82, 4, 7, limestone)
    b.cyl(s * 6.25, 13.1, 24.13, 0.041, 2.8, charcoal)
    b.cyl(s * 6.25, 11.65, 24.13, 0.4, 0.7, bronze)
    b.cyl(s * 6.25, 11.59, 24.13, 0.415, 0.49, chalk, 'lamp')
    b.box(s * 11.76, 18.28, 26.86, 1.6, 2.34, 0.24, sand)
    for (let j = -3; j <= 3; j++)
      b.box(
        s * 11.76 + j * 0.166,
        18.07 + 0.29 * Math.abs(j),
        27.03,
        0.13,
        1.21 - 0.164 * Math.abs(j),
        0.18,
        limestone,
        'plain',
        0,
        0,
        j * -0.16,
      )
  }
  for (let j = 6; j < 16; j++) b.box(0, 4.1 + 0.634 * j, 21.631, 27.2, 0.016, 0.025, sand)
  gable(b, 0, 7.69, 22.11, 3.25, 0.83, 0.56, sand)
  b.box(0, 17.52, 24.16, 28.07, 6.16, 5.46, limestone)
  crown(b, 0, 15.69, 24.29, 28.14, 5.46)
  crown(b, 0, 20.41, 24.12, 28.1, 5.48)
  for (let j = -48; j <= 48; j++) b.box(j * 0.29, 15.57, 27.09, 0.144, 0.19, 0.23, limestone)
  letters(group, 'AMELIA  GAYLE  GORGAS  LIBRARY', 0, 15.09, 26.918, 14.17, 0.59)
}

// Six Ionic columns, five shuttered bays and a matched pair of iron-railed stairs.
function mansion(b, group, e) {
  const y = e.rise,
    face = e.door
  lobby(b, e, 21.4, -4.07, 11.6, chalk, 'plain', 3.04)
  b.box(0, 4.2, -5.52, 14.5, 8.4, 3, chalk)
  b.box(0, 2.35, -10.88, 8.47, 4.7, 7.78, chalk)
  b.box(0, 4.79, -10.9, 8.89, 0.23, 8.18, slate, 'roof')
  crown(b, 0, 8.26, -5.52, 14.52, 3.02, chalk)
  for (const s of sides) {
    for (const h of [2, 5.49, 9.31]) windowGrid(b, s * 8.96, h, -4.09, 1.29, 2.16, 3, 6, chalk, pi)
    for (const z of [-9, -12.47]) windowGrid(b, s * 4.26, 2.34, z, 1.11, 2.05, 3, 5, chalk, (s * pi) / 2)
    windowGrid(b, s * 5.53, 6.3, -7.06, 1.17, 2.34, 3, 5, chalk, pi)
    windowGrid(b, s * 2.69, 2.33, -14.81, 1.24, 2.29, 3, 6, chalk, pi)
  }
  b.box(0, y / 2, face + 1.7, 21.48, y, 3.44, chalk)
  b.box(0, y - 0.15, face + 1.84, 21.66, 0.3, 3.68, chalk)
  b.box(0, 11.91, 5.41, 21.74, 1.04, 19.12, chalk)
  crown(b, 0, 12.5, 5.4, 21.79, 19.15, chalk)
  for (let j = -2.5; j <= 2.5; j++) {
    const x = 4.07 * j
    column(b, x, 14.32, y, 7.99, 0.87, chalk, false)
    b.box(x, 13.52, 14.37, 0.6, 1.06, 0.6, chalk)
    b.box(x, 14.12, 14.37, 0.81, 0.16, 0.81, chalk)
  }
  b.box(0, 13.86, 14.37, 21.16, 0.19, 0.32, chalk)
  for (let j = -36; j <= 36; j++) {
    b.box(0.286 * j, 13.46, 14.37, 0.106, 0.81, 0.106, chalk)
    b.box(0.286 * j, 12.29, 15.02, 0.151, 0.16, 0.18, chalk)
  }
  b.box(0, 7.98, 12.07, 11.22, 0.14, 1.56, charcoal)
  rail(b, -5.48, 8.02, 12.75, 10.96, 0, 0, 62, 0.96, true)
  windowGrid(b, 0, 9.61, face + 0.01, 1.58, 2.84, 4, 7, chalk)
  for (const s of sides) {
    rail(b, s * 1.66, y, 14.77, s * 8.55, 0, 0, 44, 0.87, true)
    for (const h of [4.93, 9.49]) {
      for (const x of [4.06, 8.04]) shutters(b, x * s, h, face + 0.01, 1.16, 2.79)
      for (let i = -2; i <= 2; i++)
        windowGrid(b, s * 10.71, h, 4 + i * 3.02, 1.2, 2.7, 4, 7, chalk, (s * pi) / 2)
    }
    windowGrid(b, s * 8.31, 1.36, 14.84, 1.34, 2.17, 2, 4, chalk)
    arch(b, s * 8.31, 2.39, 14.87, 0.71, 0.14, chalk)
    const { start, end, width } = e.twin
    const dx = s * (start[0] - end[0]),
      dz = start[1] - end[1],
      n = 21
    const dist = Math.hypot(dx, dz),
      angle = Math.atan2(dx, dz)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        h = y * (1 - i / n)
      const x = s * end[0] + dx * u,
        z = face + end[1] + dz * u
      b.box(x, h / 2, z, width, h, dist / n + 0.018, chalk, 'plain', angle)
      b.box(x, h - 0.029, z, width + 0.085, 0.058, dist / n + 0.028, 0xadb2b6, 'plain', angle)
    }
    for (const dir of sides) {
      const side = (dir * width) / 2
      rail(b, s * end[0] + side * Math.cos(angle), y, face + end[1] - side * Math.sin(angle), dx, -y, dz, 31)
    }
  }
  b.box(0, y / 2, face + 3.81, 2.78, y, 1.08, chalk)
  b.box(0, 6.84, face + 0.18, 3.38, 0.25, 0.54, sand)
  // A carved urn in front of the projecting stair landing.
  b.box(0, 0.49, face + 5.33, 0.84, 0.98, 0.84, limestone)
  b.profile(
    0,
    1,
    face + 5.33,
    [
      [0.42, 0],
      [0.43, 0.12],
      [0.29, 0.16],
      [0.21, 0.46],
      [0.51, 0.58],
      [0.69, 0.86],
      [0.72, 1.36],
      [0.83, 1.41],
      [0.77, 1.53],
      [0, 1.53],
    ],
    1,
    1,
    1,
    limestone,
  )
}

// Gorgas House has an intimate brick arcade beneath the columned gallery.
function house(b, group, e) {
  const z = e.door
  lobby(b, e, 17.87, -6.03, 7.16, 0xecc4a7, 'brick', 2.56)
  b.box(3.76, 3.53, -8.53, 10.27, 7.06, 5.13, masonry, 'brick')
  crown(b, 3.76, 7.09, -8.64, 10.29, 5.05, chalk)
  b.box(3.76, 7.7, -8.64, 10.73, 0.19, 5.39, slate, 'roof')
  for (const x of [-7, -3.41, 0.66, 3.88, 7.03]) {
    const back = x < -2 ? -6.05 : -11.12
    for (const h of [1.68, 5.24]) windowGrid(b, x, h, back, 1.12, 1.81, 3, 5, chalk, pi)
  }
  for (const s of sides) {
    const shape = new T.Shape()
    shape.moveTo(-4.23, 0)
    shape.lineTo(4.23, 0)
    shape.lineTo(0, 1.86)
    shape.closePath()
    const end = new T.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false })
    b.add(end, s * 8.61, 7.54, 1.25, 2, 1, 1, 0x865440, 'plain', (s * pi) / 2)
  }
  b.box(0, 3.06, 9.72, 10.74, 0.31, 2.84, sand)
  b.box(0, 0.021, 9.9, 10.69, 0.072, 3.09, 0xe8d5be, 'tile')
  b.box(0, 7.12, 9.72, 11.28, 0.43, 3.22, chalk)
  crown(b, 0, 7.19, 1.29, 18.2, 14.42, chalk)
  crown(b, 0, 7.22, 9.77, 11.27, 3.25, chalk)
  for (const j of [-1.5, -0.5, 0.5, 1.5]) {
    const x = j * 3.23
    b.box(x, 1.53, 10.74, 0.69, 3.06, 0.66, masonry, 'brick')
    b.box(x, 2.24, 10.74, 0.86, 0.21, 0.79, limestone)
    column(b, x, 10.76, 3.2, 3.72, 0.35, chalk)
  }
  for (let j = -1; j <= 1; j++) {
    const x = j * 3.23
    // A shallow elliptical soffit spanning the brick piers.
    const curve = new T.Shape()
    curve.moveTo(-1.275, 2.96)
    curve.lineTo(-1.275, 2.15)
    curve.bezierCurveTo(-1.275, 2.87, 1.275, 2.87, 1.275, 2.15)
    curve.lineTo(1.275, 2.96)
    curve.closePath()
    const arcade = new T.ExtrudeGeometry(curve, { depth: 0.65, bevelEnabled: false })
    const uv = arcade.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / pi)
    b.add(arcade, x, 0, 10.414, 1, 1, 1, masonry, 'brick')
    b.box(x, 3.85, 11.31, 1.63, 0.24, 0.34, 0x916142)
    for (let k = -4; k <= 4; k++) {
      b.oval(x + k * 0.18, 4.03, 11.31, 0.34, 0.25, 0.31, k % 2 ? 0x64753f : 0x456536)
      b.cyl(
        x + k * 0.18,
        4.17 - Math.abs(k) * 0.015,
        11.37,
        0.124,
        0.106,
        k % 3 ? 0xc65466 : chalk,
        'plain',
        0,
        1.04,
      )
    }
  }
  rail(b, -5.18, 3.19, 11.06, 10.36, 0, 0, 64, 0.99, true)
  windowGrid(b, 0, 4.72, z, 1.56, 2.94, 3, 4, chalk)
  for (const s of sides) {
    for (const x of [3.32, 7.28]) {
      shutters(b, s * x, 5.14, z, 1.25, 1.94)
      shutters(b, s * x, 1.57, z, 1.13, 1.65)
    }
    for (let j = 0; j < 19; j++) {
      const h = 3.2 * (1 - j / 19)
      b.box(s * (5.33 + j * 0.183), h / 2, 9.88, 0.19, h, 1.52, limestone)
    }
    rail(b, s * 5.28, 3.22, 10.67, s * 3.48, -3.2, 0, 24, 0.91, true)
    b.box(s * 6.3, 8.1, -2.43, 0.9, 3.6, 1.29, masonry, 'brick')
    b.box(s * 6.3, 9.97, -2.43, 1.15, 0.21, 1.5, sand)
    b.box(0, 8.43, 1.25 + s * 4.08, 18.91, 0.24, 8.54, slate, 'roof', 0, s * 0.204)
    for (let j = -1; j <= 1; j++)
      for (const h of [1.48, 5.08])
        windowGrid(b, 8.97 * s, h, 1.1 + j * 3.8, 1.34, 1.84, 3, 5, chalk, (s * pi) / 2)
  }
  b.box(0, 7.78, 9.88, 11.82, 0.12, 2.95, slate, 'roof')
}

// The museum's taller central block has seven round-headed windows between
// pairs of engaged columns. Both lower galleries return towards the street.
function smith(b, group, e) {
  const z = e.door,
    buff = 0xffe6b3
  lobby(b, e, 29.44, -10.3, 15.41, buff, 'heritage', 2.82)
  steps(b, e, 9)
  b.box(2, 13.41, z + 0.09, 33.6, 1.12, 0.28, sand)
  b.box(2, 4.16, z + 0.08, 33.6, 0.46, 0.34, sand)
  b.box(16.54, 7.7, 0.51, 3.81, 15.4, 21.62, buff, 'heritage')
  b.box(2.14, 6.42, -11.87, 11.34, 12.84, 3.29, buff, 'heritage')
  crown(b, 2, 14.26, 0.51, 33.48, 21.89, limestone)
  b.box(2, 15.37, 0.51, 33.59, 0.2, 21.83, chalk)
  for (let j = -3.5; j <= 3.5; j++) column(b, j * 3.71, z + 0.11, 4.37, 8.48, 0.84, sand, false)
  for (let j = -3; j <= 3; j++) {
    const x = j * 3.71
    if (j) windowGrid(b, x, 2.44, z + 0.04, 1.32, 2.28, 3, 5, chalk)
    windowGrid(b, x, 11.36, z + 0.04, 1.47, 1.96, 4, 5, chalk)
    b.cyl(x, 7.68, z + 0.063, 2.17, 0.15, glass, 'iron', 0, pi / 2)
    windowGrid(b, x, 6.17, z + 0.07, 2.08, 3.1, 5, 6, chalk)
    arch(b, x, 7.71, z + 0.16, 1.11, 0.15, limestone)
    for (let i = 1; i < 6; i++) {
      const a = (i * pi) / 6
      beam(b, x, 7.71, z + 0.173, Math.cos(a), Math.sin(a), 0, 0.038, chalk)
    }
    b.box(x, 8.99, z + 0.14, 0.29, 0.35, 0.37, limestone)
  }
  for (const s of sides) {
    const x = 2 + s * 23.03
    for (let i = -1; i <= 1; i++) {
      for (const y of [2.3, 7.94])
        windowGrid(b, x + i * 3.1, y, -15.31, 1.42, y < 3 ? 2.14 : 4.48, 3, 6, chalk, pi)
    }
    b.box(x, 6.19, 0, 12.8, 12.38, 30.58, buff, 'heritage')
    crown(b, x, 11.96, 0, 12.84, 30.68)
    b.box(x, 4.11, 0, 12.9, 0.48, 30.97, sand)
    for (let i = -1; i <= 1; i++) {
      const a = x + i * 3.12
      windowGrid(b, a, 2.23, 15.35, 1.46, 2.35, 3, 5, chalk)
      windowGrid(b, a, 8.03, 15.35, 1.7, 4.5, 4, 8, chalk)
    }
    for (let i = -3; i <= 3; i++)
      for (const y of [2.46, 7.88])
        windowGrid(b, 2 + s * 29.45, y, i * 4.12, 1.58, y > 5 ? 4.27 : 2.41, 3, 6, chalk, (s * pi) / 2)
  }
  b.box(15.73, 7.53, z + 0.13, 0.64, 14.89, 0.37, sand)
  b.box(-14.21, 7.53, z + 0.13, 0.57, 14.89, 0.37, sand)
  for (let i = -4; i <= 4; i++) {
    const x = 2 + 3.57 * i
    for (const y of [2.13, 6.38, 10.71]) {
      windowGrid(b, x, y, Math.abs(i) < 2 ? -13.56 : -10.35, 1.52, 2.55, 3, 5, chalk, pi)
    }
  }
  for (let j = -30; j <= 30; j++) b.box(2 + j * 0.541, 14.1, z + 0.36, 0.22, 0.23, 0.43, limestone)
  gable(b, 0, 4.01, z + 1.19, 4.2, 0.96, 1.23, limestone)
  letters(group, 'SMITH  HALL', 0, 13.38, z + 0.25, 6.67, 0.55)
  letters(group, 'NATURAL HISTORY', 0, 3.82, z + 1.194, 3.6, 0.26)
  b.box(0, 3.82, z + 0.61, 4.17, 0.37, 1.13, sand)
}

function stadium(b, group, e) {
  // Continuous rounded arcs for a two-tier open bowl. The field is regulation
  // length and the visible perimeter follows the OSM stadium's two long axes.
  const segments = 96,
    concrete = 0xbcb8ae,
    deep = 0x454547
  function ring(x1, z1, y1, x2, z2, y2, color) {
    const p = [],
      uv = [],
      idx = []
    for (let j = 0; j <= segments; j++) {
      const t = (2 * pi * j) / segments
      const x = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.79
      const z = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.72
      p.push(x * x1, y1, z * z1, x * x2, y2, z * z2)
      uv.push(j / segments, 0, j / segments, 1)
      const a = j * 2
      if (j) idx.push(a - 2, a - 1, a, a, a - 1, a + 1)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    b.add(geo, 0, 0, 0, 1, 1, 1, color)
  }
  b.box(0, 0.03, 0, 96, 0.062, 128, 0xe4ffb5, 'grass')
  for (const s of sides) {
    b.box(24.38 * s, 0.07, 0, 0.15, 0.016, 109.74, chalk)
    b.box(0, 0.07, 50.3 * s, 48.75, 0.016, 9.1, crimson)
    b.cyl(0, 1.58, 55 * s, 0.2, 3.02, 0xf5bc42)
    b.box(0, 3.08, 55 * s, 5.8, 0.15, 0.15, 0xf5bc42)
    for (const k of sides) b.cyl(k * 2.85, 6.61, 55 * s, 0.15, 7.1, 0xf5bc42)
  }
  for (let i = -10; i <= 10; i++) b.box(0, 0.084, 4.572 * i, 48.7, 0.013, 0.12, chalk)
  ring(49, 65, 0, 49, 65, 2.1, deep)
  for (let i = 0; i < 46; i++) {
    const upper = i >= 26,
      row = upper ? i - 26 : i
    const x = (upper ? 78 : 49) + row * 1.52
    const z = (upper ? 99 : 65) + row * 1.65
    const y = (upper ? 28 : 2.1) + row * (upper ? 0.98 : 0.81)
    ring(x, z, y, x, z, y + 0.81, i % 7 ? 0x983345 : sand)
    ring(x, z, y + 0.81, x + 1.55, z + 1.67, y + (upper ? 0.98 : 0.81), concrete)
  }
  ring(78, 99, 22, 78, 99, 28, charcoal)
  ring(77.92, 98.92, 25.9, 77.92, 98.92, 27.5, crimson)
  ring(109, 132, 46.7, 109, 132, 48.8, concrete)
  ring(109, 132, 48.8, 109, 132, 46.7, concrete)
  // Concrete ribs and shaded decks on the long elevations.
  for (let j = 0; j < segments; j++) {
    const t = (2 * pi * j) / segments
    const u = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.79
    const v = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.72
    const angle = Math.atan2(u, v)
    if (Math.abs(u) < 0.46) continue
    b.box(u * 96, 18, v * 116, 10, 36, 1, deep, 'plain', angle)
    b.box(u * 99, 19.23, v * 119, 1.05, 38.46, 2.35, concrete, 'plain', angle)
    beam(b, u * 91, 28, v * 113, u * 18, 19, v * 19, 1.5, concrete)
    if (j % 4 === 0) b.cyl(u * 109, 50.97, v * 132, 0.17, 6.1, metal)
  }
  for (let y = 6; y <= 36; y += 6) {
    ring(101, 119, y + 1.35, 101, 119, y, concrete)
    ring(101, 119, y, 93, 112, y, deep)
  }
  // Round corner ramps, thin perimeter guardwalls and vertical supports.
  for (const s of sides)
    for (const k of sides) {
      const a = s * 61,
        c = k * 113
      b.cyl(a, 13, c, 21.2, 26, deep)
      for (let j = 0; j < 5; j++) b.cyl(a, 4.1 + j * 5.3, c, 29.4, 1.51, concrete)
      for (let j = 0; j < 16; j++) {
        const t = (pi * j) / 8
        b.cyl(a + Math.cos(t) * 14.2, 13.6, c + Math.sin(t) * 14.2, 0.52, 27.2, slate)
      }
    }
  lobby(b, e, 44.8, 115.2, 32.8, deep, 'plain', 4.1)
  steps(b, e, 21.4)
  const face = e.door
  for (const s of sides) {
    const x = s * 31.24
    b.box(x, 17, 125, 17.8, 34, 15.61, 0x302e2d)
    for (let i = 0; i < 5; i++) b.box(x, 6.1 + 6.42 * i, 132.94, 16.49, 2.31, 1.27, concrete)
    for (const a of sides) {
      const u = x + 5.85 * a
      b.box(u, 17.77, 132.38, 5.1, 35.54, 3.86, masonry, 'brick')
      for (const y of [5, 15.7, 26.4, 34.5]) {
        b.box(u, y, 132.52, 5.24, 0.48, 3.75, limestone)
        b.box(u, y + 1.12, 134.36, 0.87, 0.87, 0.16, chalk)
      }
    }
    b.box(x, 37.4, 124, 17.9, 5.21, 20.65, sand)
    b.cyl(x, 37.41, 134.39, 3.78, 0.23, limestone, 'plain', 0, pi / 2)
    b.box(x, 37.41, 134.56, 1.73, 1.73, 0.16, sand, 'plain', 0, 0, pi / 4)
    b.box(s * 44.8, 14.9, 120, 10.04, 29.8, 15.4, masonry, 'brick')
    for (const y of [6.2, 16, 26]) {
      b.box(s * 44.8, y, 127.72, 9.78, 0.52, 0.34, sand)
      windowGrid(b, s * 44.8, y - 3.06, 127.74, 6.21, 4.76, 4, 3, charcoal)
    }
    b.box(s * 13.85, 8.76, 133.4, 3.24, 17.52, 3.16, limestone)
    windowGrid(b, s * 7.24, 5.78, 133.03, 8.71, 8.67, 8, 9, charcoal)
    windowGrid(b, s * 18.84, 8.8, 133.02, 7, 15.58, 7, 13, charcoal)
  }
  windowGrid(b, 0, 9.58, 133.03, 5.72, 8.37, 5, 8, charcoal)
  for (let i = -1; i <= 1; i++) windowGrid(b, i * 14.55, 23.57, 132.96, 13.88, 11.82, 12, 7, charcoal)
  b.box(0, 14.52, 133.06, 30.81, 5.58, 4.93, limestone)
  b.box(0, 31, 130.18, 45.1, 2.67, 6.92, concrete)
  b.box(0, 33.65, 129.13, 37.51, 3.92, 4.9, masonry, 'brick')
  letters(group, 'UNIVERSITY OF ALABAMA', 0, 14.87, 135.56, 22.76, 1.43, '#756044')
  letters(group, 'SABAN  FIELD', 0, 30.98, 133.67, 13.4, 1.61, '#6c2925')
  // A projecting, raked concrete balcony at the two ends, open above the field.
  for (const s of sides) {
    for (let j = 0; j < 12; j++) {
      const z = s * (100 + 2.68 * j)
      b.box(0, 29.03 + j * 1.46, z, 108.87, 1.19, 3.1, concrete)
    }
    for (let j = -5; j <= 5; j++) {
      beam(b, 10.84 * j, 27.4, 100 * s, 0, 18.52, 31.21 * s, 1.24, concrete)
      const f = 10.84 * j
      b.cyl(f, 50.65, s * 131.42, 0.14, 7.18, charcoal)
      b.box(f + 1.47, 53.1, s * 131.42, 2.98, 1.55, 0.09, j % 2 ? crimson : chalk, 'plain', 0, 0, -0.12)
      b.box(f + 1.47, 53.1, s * 131.42, 2.98, 0.2, 0.11, j % 2 ? chalk : crimson, 'plain', 0, 0, -0.12)
    }
    b.box(0, 46.17, s * 131.42, 110, 2.43, 1.38, concrete)
    b.box(0, 18.41, s * 110, 95.55, 36.8, 8.69, deep)
    // Solid rear concourse and regular open-air decks beneath the south rake.
    if (s < 0) {
      b.box(0, 14.6, -116.7, 97.4, 29.2, 18.35, deep)
      for (let j = -6; j <= 6; j++) {
        const x = 7.59 * j
        b.box(x, 15.3, -126.8, 2.2, 30.6, 3.62, masonry, 'brick')
        b.box(x, 31.1, -126.8, 2.65, 1.03, 4.08, limestone)
        if (j < 6) windowGrid(b, x + 3.79, 3.48, -125.91, 5.35, 6.67, 4, 5, charcoal, pi)
      }
      for (let i = 1; i <= 4; i++) {
        b.box(0, 7.1 * i, -126.7, 94, 1.43, 2.75, concrete)
      }
      b.box(0, 27.61, -128.88, 43.89, 4.56, 1.46, crimson)
      letters(group, 'BRYANT–DENNY  STADIUM', 0, 27.61, -129.71, 38.21, 2.54, '#fdf3df', pi)
    }
  }
}
