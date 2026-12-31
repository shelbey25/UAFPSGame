// Building blocks for the fronts of the landmarks: lettering, railings, windows, shutters, cornices, gables and columns.
import * as T from './three.module.js'

const pi = Math.PI,
  sides = [-1, 1]
export const limestone = 0xe5d7bd,
  chalk = 0xfffae8,
  sand = 0xcab89b
export const bronze = 0x5a4936,
  charcoal = 0x25272a,
  metal = 0x444445,
  glass = 0x527082

// The letters are rasterized locally. The stone face remains visible between letters.
export function letters(group, text, x, y, z, w, h, ink = '#392d21', yaw = 0) {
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

export function beam(b, x, y, z, dx, dy, dz, thick, color = metal) {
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

export function rail(b, x, y, z, dx, dy, dz, count, height = 0.98, ornate = false) {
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
export function windowGrid(b, x, y, z, w, h, nx = 3, ny = 5, frame = limestone, yaw = 0, tint = glass) {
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

export function shutters(b, x, y, z, w, h) {
  windowGrid(b, x, y, z, w, h, 4, 7, chalk)
  for (const side of sides) {
    const a = x + side * w * 0.8
    b.box(a, y, z + 0.06, w * 0.53, h + 0.18, 0.12, 0x212a2a)
    for (let i = -6; i <= 6; i++) b.box(a, y + (i * h) / 14, z + 0.13, w * 0.4, 0.048, 0.045, 0x35403e)
  }
}

export function crown(b, x, y, z, w, d, color = limestone) {
  for (const [offset, h, extra] of [
    [0, 0.12, 0.25],
    [0.16, 0.22, 0.44],
    [0.34, 0.15, 0.78],
    [0.48, 0.14, 0.58],
  ])
    b.box(x, y + offset, z, w + extra, h, d + extra, color)
}

export function gable(b, x, y, z, width, rise, depth, color, trim = limestone) {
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

export function column(b, x, z, floor, height, d, color = limestone, fluted = true) {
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

// A shallow arch of radial stone voussoirs frames the upper sash.
export function arch(b, x, y, z, radius, width, color, depth = 0.24) {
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
