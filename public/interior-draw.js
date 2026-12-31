// The pen that draws everything inside the buildings open on every floor. Quads that share a material end up in
// one mesh per floor.
import * as T from './three.module.js'
import { KIND, prints } from './interior-finishes.js'

const { plain, metal, print } = KIND
export const quarter = Math.PI / 2
const tones = new Map(),
  color = new T.Color()
// Accepts a hex colour, or red, green and blue as they are.
export function tone(hex) {
  if (Array.isArray(hex)) return hex
  if (!tones.has(hex)) tones.set(hex, color.set(hex).toArray())
  return tones.get(hex)
}

// A form collects quads that share a material. A pen draws into named forms from wherever it has been moved to.
class Form {
  at = []
  face = []
  uv = []
  rgb = []
  look = []
  index = []
  extra = []
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.at, 3))
    g.setAttribute(
      'normal',
      new T.Int8BufferAttribute(
        this.face.map((v) => Math.round(v * 127)),
        3,
        true,
      ),
    )
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setAttribute('look', new T.Float32BufferAttribute(this.look, 4))
    if (this.extra.length) g.setAttribute('piece', new T.Float32BufferAttribute(this.extra, 1))
    g.setIndex(
      this.at.length > 196000
        ? new T.Uint32BufferAttribute(this.index, 1)
        : new T.Uint16BufferAttribute(this.index, 1),
    )
    g.computeBoundingSphere()
    return g
  }
}
export class Pen {
  forms = new Map()
  x = 0
  y = 0
  z = 0
  c = 1
  s = 0
  piece = null // Id of the breakable piece being drawn, if any
  move(x, y, z, yaw = 0) {
    Object.assign(this, { x, y, z, c: Math.cos(yaw), s: Math.sin(yaw) })
    return this
  }
  // Draw something from a spot given relative to the current one.
  from(x, y, z, yaw, draw) {
    const { x: a, y: b, z: d, c, s } = this
    Object.assign(this, {
      x: a + x * c + z * s,
      y: b + y,
      z: d - x * s + z * c,
      c: c * Math.cos(yaw) - s * Math.sin(yaw),
      s: s * Math.cos(yaw) + c * Math.sin(yaw),
    })
    draw()
    Object.assign(this, { x: a, y: b, z: d, c, s })
  }
  form(name) {
    if (!this.forms.has(name)) this.forms.set(name, new Form())
    return this.forms.get(name)
  }
  // Corners run counterclockwise as seen from the front: [x, y, z, ...]. `look` is roughness, kind, and two more.
  // `bend` has a normal for each corner, for quads that are part of something round.
  quad(name, p, uv, rgb, look, bend) {
    const f = this.form(name),
      { x, y, z, c, s } = this,
      start = f.at.length / 3
    // Crossing the diagonals still works when two corners meet in one point.
    const ax = p[6] - p[0],
      ay = p[7] - p[1],
      az = p[8] - p[2],
      bx = p[9] - p[3],
      by = p[10] - p[4],
      bz = p[11] - p[5]
    let nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx
    const size = Math.hypot(nx, ny, nz) || 1
    nx /= size
    ny /= size
    nz /= size
    for (let i = 0; i < 4; i++) {
      const u = p[i * 3],
        w = p[i * 3 + 2]
      if (bend) [nx, ny, nz] = bend.slice(i * 3, i * 3 + 3)
      f.at.push(x + u * c + w * s, y + p[i * 3 + 1], z - u * s + w * c)
      f.face.push(nx * c + nz * s, ny, nz * c - nx * s)
      f.uv.push(uv[i * 2], uv[i * 2 + 1])
      f.rgb.push(rgb[0], rgb[1], rgb[2])
      f.look.push(look[0], look[1], look[2], look[3])
      if (this.piece !== null) f.extra.push(this.piece)
    }
    f.index.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  // A box standing on `y`. `faces` picks sides: 1 right, 2 left, 4 top, 8 bottom, 16 front, 32 back.
  box(name, x, y, z, w, h, d, hex, kind = plain, rough = 0.7, faces = 55) {
    const [l, r] = [x - w / 2, x + w / 2],
      [n, f] = [z - d / 2, z + d / 2],
      t = y + h,
      rgb = tone(hex),
      look = [rough, kind, 1, 1]
    // Grain runs along the longer side.
    const uv = (a, b) => (a >= b ? [0, y, a, y, a, y + b, 0, y + b] : [y, a, y, 0, y + b, 0, y + b, a])
    if (faces & 1) this.quad(name, [r, y, f, r, y, n, r, t, n, r, t, f], uv(d, h), rgb, look)
    if (faces & 2) this.quad(name, [l, y, n, l, y, f, l, t, f, l, t, n], uv(d, h), rgb, look)
    if (faces & 4) this.quad(name, [l, t, f, r, t, f, r, t, n, l, t, n], uv(w, d), rgb, look)
    if (faces & 8) this.quad(name, [l, y, n, r, y, n, r, y, f, l, y, f], uv(w, d), rgb, look)
    if (faces & 16) this.quad(name, [l, y, f, r, y, f, r, t, f, l, t, f], uv(w, h), rgb, look)
    if (faces & 32) this.quad(name, [r, y, n, l, y, n, l, t, n, r, t, n], uv(w, h), rgb, look)
  }
  // A bar between two points
  bar(name, [ax, ay, az], [bx, by, bz], thick, hex, kind = metal, rough = 0.4, sides = 6) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      len = Math.hypot(dx, dy, dz),
      [ux, uy, uz] = [dx / len, dy / len, dz / len]
    // Two directions across the bar
    const flat = Math.hypot(ux, uz),
      p = flat > 0.01 ? [uz / flat, 0, -ux / flat] : [1, 0, 0],
      q = [uy * p[2] - uz * p[1], uz * p[0] - ux * p[2], ux * p[1] - uy * p[0]]
    const rgb = tone(hex),
      look = [rough, kind, 1, 1],
      ring = (i) => {
        const a = ((i % sides) / sides) * Math.PI * 2,
          [m, n] = [(Math.cos(a) * thick) / 2, (Math.sin(a) * thick) / 2]
        return [p[0] * m + q[0] * n, p[1] * m + q[1] * n, p[2] * m + q[2] * n]
      }
    for (let i = 0; i < sides; i++) {
      const [a, b, c] = ring(i),
        [d, e, f] = ring(i + 1)
      this.quad(
        name,
        [ax + a, ay + b, az + c, ax + d, ay + e, az + f, bx + d, by + e, bz + f, bx + a, by + b, bz + c],
        [0, i * 0.05, 0, i * 0.05 + 0.05, len, i * 0.05 + 0.05, len, i * 0.05],
        rgb,
        look,
      )
    }
  }
  // An upright round, r at the foot and `top` at the head
  drum(name, x, y, z, r, h, hex, kind = plain, rough = 0.6, top = r, sides = 16, caps = true) {
    const rgb = tone(hex),
      look = [rough, kind, 1, 1]
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2,
        b = ((i + 1) / sides) * Math.PI * 2,
        [ca, sa, cb, sb] = [Math.cos(a), -Math.sin(a), Math.cos(b), -Math.sin(b)],
        t = y + h
      this.quad(
        name,
        [
          x + ca * r,
          y,
          z + sa * r,
          x + cb * r,
          y,
          z + sb * r,
          x + cb * top,
          t,
          z + sb * top,
          x + ca * top,
          t,
          z + sa * top,
        ],
        [a * r, 0, b * r, 0, b * r, h, a * r, h],
        rgb,
        look,
      )
      if (caps && i % 2 === 0) {
        const m = ((i + 2) / sides) * Math.PI * 2
        this.quad(
          name,
          [
            x,
            t,
            z,
            x + ca * top,
            t,
            z + sa * top,
            x + cb * top,
            t,
            z + sb * top,
            x + Math.cos(m) * top,
            t,
            z - Math.sin(m) * top,
          ],
          [0, 0, ca * top, sa * top, cb * top, sb * top, Math.cos(m) * top, -Math.sin(m) * top],
          rgb,
          look,
        )
      }
    }
  }
  // A picture from the print sheet, facing the front of the current spot
  print(name, x, y, z, w, h, glow = 0, hex = 0xffffff, rough = 0.5) {
    const [a, b, c, d] = prints[name]
    this.quad(
      'print',
      [x - w / 2, y - h / 2, z, x + w / 2, y - h / 2, z, x + w / 2, y + h / 2, z, x - w / 2, y + h / 2, z],
      [a, b, c, b, c, d, a, d],
      tone(hex),
      [rough, print, glow, 1],
    )
  }
}
