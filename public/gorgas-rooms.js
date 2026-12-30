// Builds what stands inside the library from the plan in gorgas.js: walls room by room, floors, ceilings, stairs,
// bookshelves, furniture and light fittings. Everything ends up in a handful of meshes per floor.
import * as T from './three.module.js'
import {
  columns,
  finishes,
  flights,
  furniture,
  lamps,
  lane,
  levels,
  openings,
  outdoors,
  panes,
  parts,
  pitch,
  spine,
  wells,
} from './gorgas.js'
import { KIND, ROW, ROWS, RUN, prints, slabs } from './gorgas-finishes.js'
import { rng } from './random.js'

const { plain, wood, metal, wall, rail, ashlar, twotone, panelled, print, cloth, block } = KIND
const sides = [-1, 1],
  quarter = Math.PI / 2
const tones = new Map(),
  color = new T.Color()
// Accepts a hex colour, or red, green and blue as they are.
function tone(hex) {
  if (Array.isArray(hex)) return hex
  if (!tones.has(hex)) tones.set(hex, color.set(hex).toArray())
  return tones.get(hex)
}

// ---- Drawing ---------------------------------------------------------------------------------------------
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
  quad(name, p, uv, rgb, look) {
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

// ---- Walls -----------------------------------------------------------------------------------------------
const rooms = {
  0: { Stacks: [0xb8aa8a, twotone] },
  1: {
    Hall: [0xd0c8b6, rail],
    'Java City': [0xb7785a, panelled],
    'Computer classroom': [0xc6bfb2, rail],
    'Digital Humanities': [0xb3bab8, wall],
    'Computer lab': [0xc3beb3, wall],
    'Music Library': [0xcdc0a5, wall],
    Commons: [0xbdb8ae, wall],
  },
  2: {
    'Entrance hall': [0xdcd3c0, ashlar],
    Classrooms: [0xbcae9b, rail],
    'Learning commons': [0xc5beb2, wall],
    'Reading room': [0xddd1b6, panelled],
  },
  3: {
    'Quiet study': [0xcdc5b3, panelled],
    'Special collections': [0x93a08f, panelled],
    Stacks: [0xcac2b0, wall],
  },
}
const walls = new Set([
  'brick',
  'stone',
  'base',
  'plaster',
  'core',
  'well',
  'spine',
  'column',
  'frame',
  'kick',
  'dug',
  'slab',
])
const bulk = parts.filter((p) => walls.has(p.look) || p.look === 'mass'),
  bins = new Map()
for (const p of bulk)
  for (let i = Math.floor(p.u0 / 4); i <= Math.floor(p.u1 / 4); i++)
    for (let j = Math.floor(p.v0 / 4); j <= Math.floor(p.v1 / 4); j++) {
      const key = i * 64 + j
      if (!bins.has(key)) bins.set(key, [])
      bins.get(key).push(p)
    }
// Is this point inside something solid?
export const buried = (u, y, v) =>
  !!bins
    .get(Math.floor(u / 4) * 64 + Math.floor(v / 4))
    ?.some((p) => u > p.u0 && u < p.u1 && v > p.v0 && v < p.v1 && y > p.y0 && y < p.y1)
// The same, for walls alone
const lined = (u, y, v) =>
  !!bins
    .get(Math.floor(u / 4) * 64 + Math.floor(v / 4))
    ?.some((p) => p.look !== 'slab' && u > p.u0 && u < p.u1 && v > p.v0 && v < p.v1 && y > p.y0 && y < p.y1)
const inWell = (u, v) => wells.find((w) => u > w.u0 && u < w.u1 && v > w.v0 && v < w.v1)
export const roomAt = (k, u, v) =>
  finishes.find(({ level, rect: [a, b, c, d] }) => level === k && u > a && u < b && v > c && v < d)
// The four upright faces of a solid: which way each looks, where it lies, and what it spans.
export const upright = (p) => [
  ['u', -1, p.u0, p.v0, p.v1],
  ['u', 1, p.u1, p.v0, p.v1],
  ['v', -1, p.v0, p.u0, p.u1],
  ['v', 1, p.v1, p.u0, p.u1],
]
// Corners of an upright rectangle, counterclockwise from outside. Faces overlap by a hair to hide the seams.
export function panel(axis, out, n, a, b, y0, y1) {
  const s = axis === 'u' ? out < 0 : out > 0,
    [p, q] = s ? [a - 0.002, b + 0.002] : [b + 0.002, a - 0.002]
  return axis === 'u' ? [n, y0, p, n, y0, q, n, y1, q, n, y1, p] : [p, y0, n, q, y0, n, q, y1, n, p, y1, n]
}
const metre = (axis, p) => [0, 1, 2, 3].flatMap((i) => [p[i * 3 + (axis === 'u' ? 2 : 0)], p[i * 3 + 1]])
const edges = levels.map((_, k) => {
  const list = finishes.filter((f) => f.level === k).map((f) => f.rect),
    shaft = wells.map((w) => [w.u0, w.u1, w.v0, w.v1])
  return {
    u: [...list, ...shaft].flatMap((r) => [r[2], r[3]]),
    v: [...list, ...shaft].flatMap((r) => [r[0], r[1]]),
  }
})
function raise(floors, shaft) {
  for (const p of bulk) {
    if (p.look === 'mass') continue
    const top = p.look === 'dug' ? 0 : p.y1
    for (const [axis, out, n, a, b] of upright(p)) {
      const stops = (k) =>
        [...new Set([a, b, ...edges[k][axis].filter((s) => s > a + 0.01 && s < b - 0.01)])].sort(
          (s, t) => s - t,
        )
      const spot = (s, y) => (axis === 'u' ? [n + out * 0.04, y, s] : [s, y, n + out * 0.04])
      // Faces inside a stairwell run the full height, floor slabs included.
      const all = stops(
        Math.max(
          0,
          levels.findLastIndex((l) => l.y <= p.y0 + 0.4),
        ),
      )
      for (let i = 1; i < all.length; i++) {
        const mid = (all[i - 1] + all[i]) / 2,
          [u, y, v] = spot(mid, (p.y0 + top) / 2)
        if (!inWell(u, v) || buried(u, y, v)) continue
        // Where a wall runs past the edge of a floor, only the wall shows.
        if (
          p.look === 'slab' &&
          lined(axis === 'u' ? n - out * 0.02 : u, y, axis === 'u' ? v : n - out * 0.02)
        )
          continue
        const face = panel(axis, out, n, all[i - 1], all[i], p.y0, top)
        shaft.quad('plain', face, metre(axis, face), tone(p.look === 'slab' ? 0x8f8b80 : 0xc9c6b8), [
          0.55,
          block,
          9,
          9,
        ])
      }
      if (p.look === 'slab') continue
      for (const [k, { y: low, ceiling }] of levels.entries()) {
        const [y0, y1] = [Math.max(p.y0, low), Math.min(p.y1, ceiling)]
        if (y1 - y0 < 0.01) continue
        const list = stops(k)
        for (let i = 1; i < list.length; i++) {
          if (list[i] - list[i - 1] < 0.01) continue
          const [u, y, v] = spot((list[i - 1] + list[i]) / 2, (y0 + y1) / 2)
          if (inWell(u, v) || buried(u, y, v)) continue
          const room = roomAt(k, u, v)
          if (!room) continue
          const face = panel(axis, out, n, list[i - 1], list[i], y0, y1)
          let [hex, kind] = rooms[k][room.name],
            rough = kind === ashlar ? 0.62 : 0.8
          if (p.look === 'frame' || p.look === 'kick') [hex, kind, rough] = [0x6d7174, metal, 0.45]
          if (p.look === 'column')
            [hex, kind] = [
              [0xa9a08c, plain],
              [0x9c9992, wall],
              [0xddd6c6, k === 2 && Math.abs(u) > 23 ? wall : rail],
              [0xcfc8b8, wall],
            ][k]
          floors[k].quad('plain', face, metre(axis, face), tone(hex), [rough, kind, 0, 0])
          // Heights above the floor and below the ceiling change up the face.
          const { look } = floors[k].form('plain'),
            e = look.length - 16
          for (let c = 0; c < 4; c++) {
            look[e + c * 4 + 2] = face[c * 3 + 1] - low
            look[e + c * 4 + 3] = ceiling - face[c * 3 + 1]
          }
        }
      }
    }
  }
}
// Floors and ceilings in pieces of at most 8 m. The stairwells are left open.
function lay(floors, shaft) {
  const holes = wells.map((w) => [w.u0, w.u1, w.v0, w.v1])
  const without = (rect, list) =>
    list.reduce(
      (pieces, [a, b, c, d]) =>
        pieces.flatMap(([l, r, t, e]) => {
          if (a >= r || b <= l || c >= e || d <= t) return [[l, r, t, e]]
          const [p, q] = [Math.max(a, l), Math.min(b, r)]
          return [
            [l, p, t, e],
            [q, r, t, e],
            [p, q, t, c],
            [p, q, d, e],
          ].filter(([m, n, s, z]) => n - m > 1e-6 && z - s > 1e-6)
        }),
      [rect],
    )
  const look = [1, plain, 9, 9]
  for (const { level: k, floor, ceiling, rect } of finishes) {
    const { y, ceiling: top } = levels[k],
      pen = floors[k]
    const sheet = (name, [a, b, c, d], h, up) => {
      const size = slabs[name].size || 1,
        nu = Math.ceil((b - a) / 8),
        nv = Math.ceil((d - c) / 8)
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
          const [l, r] = [a + ((b - a) * i) / nu, a + ((b - a) * (i + 1)) / nu],
            [t, e] = [c + ((d - c) * j) / nv, c + ((d - c) * (j + 1)) / nv]
          pen.quad(
            'slab:' + name,
            up ? [l, h, e, r, h, e, r, h, t, l, h, t] : [l, h, t, r, h, t, r, h, e, l, h, e],
            (up ? [l, e, r, e, r, t, l, t] : [l, t, r, t, r, e, l, e]).map((m) => m / size),
            [1, 1, 1],
            look,
          )
        }
    }
    pen.move(0, 0, 0)
    for (const piece of without(rect, k ? holes : [])) sheet(floor, piece, y, true)
    for (const piece of without(rect, k < 3 ? holes : [])) sheet(ceiling, piece, top, false)
  }
  shaft.move(0, 0, 0)
}

// ---- Stairs ----------------------------------------------------------------------------------------------
const gold = 0xe0a83a
function climb(shaft) {
  shaft.move(0, 0, 0)
  for (const { look, u0, u1, v0, v1, y0, y1, front } of parts) {
    const at = [(u0 + u1) / 2, y0, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0]
    if (look === 'tread') {
      shaft.box('plain', ...at, 0x8d887c, plain, 0.6, 63)
      // Gold nosing on the edge you climb from
      const edge = front > 0 ? u1 : u0
      shaft.box(
        'plain',
        edge - front * 0.022,
        y1 - 0.03,
        at[2],
        0.05,
        0.034,
        at[5] - 0.02,
        gold,
        plain,
        0.5,
        63,
      )
    } else if (look === 'landing') shaft.box('plain', ...at, 0x928d80, plain, 0.55, 63)
    else if (look === 'rail') {
      for (const h of [0.5, 0.97]) shaft.bar('plain', [u0, y0 + h, v0], [u0, y0 + h, v1], 0.045, 0x2e3336)
      for (let v = v0 + 0.06; v < v1; v += 0.13)
        shaft.bar('plain', [u0, y0, v], [u0, y0 + 0.97, v], 0.018, 0x2e3336, metal, 0.4, 4)
    }
  }
  // Handrails on both sides of every flight
  for (const { turn, dir, v0, v1 } of wells)
    for (const [k, { treads, turns }] of flights.entries()) {
      const from = levels[k].y,
        half = (levels[k + 1].y - from) / (2 * turns)
      for (let t = 0; t < turns; t++) {
        const y = from + 2 * t * half + 0.92
        const [foot, head] = [turn - dir * (treads * pitch + 0.1), turn]
        for (const [v, a, b] of [
          [v0 + 0.07, y, y + half],
          [v0 + lane - 0.07, y, y + half],
          [v0 + lane + spine + 0.07, y + 2 * half, y + half],
          [v1 - 0.07, y + 2 * half, y + half],
        ]) {
          // The dividing wall is only ten treads long.
          shaft.bar('plain', [foot, a, v], [head, b, v], 0.044, 0x34393c, metal, 0.35, 8)
          for (const f of [0.15, 0.5, 0.85]) {
            const u = foot + (head - foot) * f,
              h = a + (b - a) * f,
              into = v - v0 < 0.3 || (v - v0 > lane && v - v0 < lane + 0.6) ? -0.07 : 0.07
            shaft.bar('plain', [u, h - 0.02, v], [u, h - 0.07, v + into], 0.016, 0x34393c, metal, 0.4, 4)
          }
        }
      }
    }
  // Foot and head of each shaft, and a big number at every floor
  for (const { u0, u1, v0, v1, e, dir } of wells) {
    const top = levels[3].ceiling
    shaft.quad(
      'plain',
      [u0, top, v0, u1, top, v0, u1, top, v1, u0, top, v1],
      [u0, v0, u1, v0, u1, v1, u0, v1],
      tone(0xcfcabb),
      [0.9, plain, 9, 9],
    )
    for (const [k, { y }] of levels.entries()) {
      shaft.move(e + dir * 0.75, y + 1.9, v1 - 0.012, Math.PI)
      shaft.print('floor' + k, 0, 0, 0, 0.42, 0.42)
      shaft.move(0, 0, 0)
    }
  }
}

// ---- Doorways --------------------------------------------------------------------------------------------
function frames(floors) {
  for (const o of openings) {
    // Doorways to the outside, glazed walls and the gap in the folding partition have frames of their own.
    if (['frame', 'brick', 'stone'].includes(o.look) || (o.n0 > 0.8 && o.n1 < 1.2)) continue
    const { along, n0, n1, at, w, y0, y1, level, look } = o,
      mid = (n0 + n1) / 2,
      deep = n1 - n0,
      h = y1 - y0
    const pen = floors[level],
      steel = look === 'well' || level === 0,
      hex = steel ? 0x4d5559 : level === 1 ? 0x8a8379 : 0x8b5a33,
      kind = steel || level === 1 ? plain : wood
    if (along === 'u') pen.move(at, y0, mid)
    else pen.move(mid, y0, at, quarter)
    for (const s of sides) {
      pen.box('plain', s * (w / 2 - 0.012), 0, 0, 0.026, h, deep + 0.03, hex, kind, 0.55)
      for (const q of sides)
        pen.box(
          'plain',
          s * (w / 2 + 0.05),
          0,
          q * (deep / 2 + 0.012),
          0.12,
          h + 0.11,
          0.026,
          hex,
          kind,
          0.55,
          55,
        )
    }
    pen.box('plain', 0, h - 0.026, 0, w, 0.026, deep + 0.03, hex, kind, 0.55, 63)
    pen.box('plain', 0, 0, 0, w, 0.006, deep + 0.04, 0x6a6760, metal, 0.5, 55)
    for (const q of sides)
      pen.box('plain', 0, h, q * (deep / 2 + 0.012), w - 0.02, 0.11, 0.026, hex, kind, 0.55, 63)
  }
}

// Steel posts between the panes of the glazed partitions, with a rail along the top
function partitions(floors) {
  for (const { kind, along, n, at, w, y0, y1, level } of panes) {
    if (kind !== 'screen') continue
    const pen = along === 'u' ? floors[level].move(at, 0, n) : floors[level].move(n, 0, at, quarter)
    for (const s of sides)
      pen.box('plain', s * (w / 2 + 0.018), y0, 0, 0.036, y1 - y0, 0.07, 0x6d7174, metal, 0.4)
    pen.box('plain', 0, y1, 0, w + 0.07, 0.035, 0.07, 0x6d7174, metal, 0.4, 59)
  }
}

// ---- Bookshelves -----------------------------------------------------------------------------------------
const random = rng(20241)
const pick = (list) => list[Math.floor(random() * list.length)]
// A run of books `len` long on a shelf at height y, facing the front. `room` is the clear height above.
function volumes(pen, x, y, z, len, room = 0.285, deep = 0.18) {
  const row = Math.floor(random() * ROWS),
    from = random(),
    h = Math.min(room, ROW),
    v = 1 - (row + 1) / ROWS
  pen.quad(
    'book',
    [x, y, z, x + len, y, z, x + len, y + h, z, x, y + h, z],
    [
      from,
      v + 0.0014,
      from + len / RUN,
      v + 0.0014,
      from + len / RUN,
      v + h / ROW / ROWS,
      from,
      v + h / ROW / ROWS,
    ],
    [1, 1, 1],
    [0.6, 0, 0, h],
  )
  const { look } = pen.form('book'),
    e = look.length - 16
  for (const [c, up] of [0, 0, 1, 1].entries()) {
    look[e + c * 4 + 2] = up * h
    look[e + c * 4 + 3] = (1 - up) * h
  }
  // Page tops show behind the uneven spines.
  const t = y + 0.172
  pen.quad(
    'plain',
    [x, t, z - 0.004, x + len, t, z - 0.004, x + len, t, z - deep, x, t, z - deep],
    [0, 0, len, 0, len, deep, 0, deep],
    tone(0x5f5748),
    [0.95, plain, 9, 9],
  )
}
function range(pen, { u, v, y, turn, len, tall, deep, level }) {
  pen.move(u, y, v, turn * quarter)
  const low = level === 0,
    steel = low ? 0x2a2e2f : 0x5c5a50,
    end = low ? 0x62673f : 0x7b5230,
    kind = low ? plain : wood
  const rows = Math.round((tall - 0.1) / 0.31),
    gap = (tall - 0.12) / rows,
    bays = Math.max(1, Math.round(len / 0.92)),
    bay = (len - 0.08) / bays,
    [l, half] = [-len / 2 + 0.04, deep / 2]
  const full = low ? 0.9 : 0.72
  for (const s of sides)
    pen.from(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      pen.quad(
        'plain',
        [l, 0.02, 0.012, -l, 0.02, 0.012, -l, tall - 0.02, 0.012, l, tall - 0.02, 0.012],
        [0, 0, len, 0, len, tall, 0, tall],
        tone(0x17181a),
        [0.9, plain, 9, 9],
      )
      pen.box('plain', 0, 0, half - 0.03, len - 0.06, 0.075, 0.02, steel, plain, 0.6, 20)
      for (let r = 0; r < rows; r++) {
        const at = 0.075 + r * gap
        // Shelf: lip, top and underside
        pen.box('plain', 0, at - 0.022, half / 2, len - 0.06, 0.024, half - 0.02, steel, plain, 0.5, 28)
        for (let b = 0; b < bays; b++) {
          const x = l + b * bay + 0.018,
            wide = bay - 0.036,
            luck = random()
          const fill = luck < full ? 1 : luck < 0.985 ? 0.2 + random() * 0.65 : 0
          if (!fill) continue
          const z = half - 0.035 - random() * 0.016,
            room = Math.min(0.29, gap - 0.026)
          volumes(pen, x, at + 0.003, z, wide * fill, room, half - 0.06)
          if (fill < 1) {
            // A bookend, and now and then a few books lying flat
            pen.box(
              'plain',
              x + wide * fill + 0.006,
              at + 0.003,
              z - 0.07,
              0.004,
              0.16,
              0.13,
              0x6e7376,
              metal,
              0.5,
              51,
            )
            if (random() < 0.4 && fill < 0.7) {
              const many = 1 + Math.floor(random() * 4),
                q = x + wide * fill + 0.17 + random() * 0.1
              for (let j = 0; j < many; j++)
                pen.box(
                  'plain',
                  q,
                  at + 0.003 + j * 0.031,
                  z - 0.1,
                  0.21 - j * 0.014,
                  0.03,
                  0.16,
                  pick([0x5a1f22, 0x24344f, 0x33492f, 0x6b4a2a, 0x8c8471]),
                  cloth,
                  0.7,
                )
            }
          }
        }
      }
      for (let b = 0; b <= bays; b++)
        pen.box('plain', l + b * bay, 0, half - 0.018, 0.03, tall, 0.026, steel, metal, 0.5, 23)
    })
  pen.box('plain', 0, tall - 0.03, 0, len - 0.06, 0.03, deep, steel, plain, 0.6, 63)
  // Ends: a full panel with the call numbers
  for (const s of sides)
    pen.from(s * (len / 2 - 0.02), 0, 0, s * quarter, () => {
      pen.box('plain', 0, 0, 0, deep + 0.03, tall + 0.02, 0.04, end, kind, 0.55)
      pen.box('plain', 0, 1.4, 0.022, 0.21, 0.27, 0.012, 0x22262a, plain, 0.5)
      pen.print('range' + Math.floor(random() * 8), 0, 1.535, 0.03, 0.17, 0.227)
    })
}

// Shelves behind the topmost windows. Those stacks are closed, so this is all anyone sees of them.
function closed(pen) {
  const back = -24.79,
    front = -26.34,
    [low, high] = [14.32, 19.7],
    edge = 22,
    flat = [0.9, plain, 9, 9]
  pen.move(0, 0, 0)
  const sheet = (c, hex) => pen.quad('plain', c, [0, 0, 1, 0, 1, 1, 0, 1], tone(hex), flat)
  sheet([edge, low, back, -edge, low, back, -edge, high, back, edge, high, back], 0x3a3630)
  sheet([-edge, low, back, edge, low, back, edge, low, front, -edge, low, front], 0x6f6a60)
  sheet([-edge, high, front, edge, high, front, edge, high, back, -edge, high, back], 0xb9b2a2)
  for (let i = -3; i <= 3; i++) {
    pen.move(6.3 * i, low, back, Math.PI)
    for (let r = 0; r < 16; r++) {
      pen.box('plain', 0, 0.06 + r * 0.33, 0.15, 3.9, 0.025, 0.3, 0x5c5a50, plain, 0.6, 28)
      for (let j = 0; j < 4; j++)
        if (random() < 0.9) volumes(pen, -1.92 + j * 0.98, 0.087 + r * 0.33, 0.27, 0.9, 0.29, 0.2)
    }
    for (let j = 0; j <= 4; j++) pen.box('plain', -1.95 + j * 0.975, 0, 0.15, 0.03, high - low, 0.3, 0x5c5a50)
  }
}

// ---- Furniture -------------------------------------------------------------------------------------------
// Each piece is drawn standing at the origin and facing +z.
const swivels = [0xa3332b, 0x3f7a45, 0x33608f, 0x2c2f33, 0x2c2f33]
function taskChair(pen, hex = pick(swivels)) {
  pen.box('plain', 0, 0.43, 0, 0.46, 0.06, 0.45, hex, cloth, 0.85, 63)
  pen.box('plain', 0, 0.56, -0.235, 0.42, 0.42, 0.04, hex, cloth, 0.85, 63)
  pen.box('plain', 0, 0.46, -0.245, 0.06, 0.14, 0.03, 0x1b1c1e, plain, 0.5)
  pen.box('plain', 0, 0.12, 0, 0.05, 0.32, 0.05, 0x8d9296, metal, 0.35)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    pen.from(0, 0, 0, a, () => {
      pen.box('plain', 0, 0.075, 0.14, 0.045, 0.035, 0.27, 0x8d9296, metal, 0.4)
      pen.box('plain', 0, 0, 0.27, 0.035, 0.07, 0.05, 0x17181a)
    })
  }
}
// Black seat and back on a chrome frame, from the classroom
function sledChair(pen) {
  pen.box('plain', 0, 0.44, 0.01, 0.47, 0.035, 0.44, 0x17181b, plain, 0.45, 63)
  pen.box('plain', 0, 0.6, -0.225, 0.46, 0.31, 0.03, 0x17181b, plain, 0.45, 63)
  for (const s of sides) {
    const x = s * 0.225
    pen.bar('plain', [x, 0, 0.21], [x, 0.45, 0.19], 0.024, 0xb9bfc4, metal, 0.25, 6)
    pen.bar('plain', [x, 0, -0.26], [x, 0.9, -0.235], 0.024, 0xb9bfc4, metal, 0.25, 6)
    pen.bar('plain', [x, 0.42, 0.2], [x, 0.42, -0.24], 0.02, 0xb9bfc4, metal, 0.25, 6)
  }
}
function oakChair(pen) {
  const hex = 0x8a5530
  pen.box('plain', 0, 0.43, 0, 0.43, 0.04, 0.43, hex, wood, 0.45, 63)
  for (const s of sides) {
    pen.box('plain', s * 0.19, 0, 0.18, 0.038, 0.43, 0.038, hex, wood, 0.5)
    pen.box('plain', s * 0.19, 0, -0.195, 0.038, 0.95, 0.034, hex, wood, 0.5)
    pen.box('plain', s * 0.19, 0.2, -0.01, 0.022, 0.03, 0.34, hex, wood, 0.5)
  }
  pen.box('plain', 0, 0.83, -0.195, 0.38, 0.1, 0.022, hex, wood, 0.45, 63)
  for (let i = -2; i <= 2; i++)
    pen.box('plain', i * 0.066, 0.47, -0.195, 0.026, 0.37, 0.012, hex, wood, 0.5, 51)
}
// Pushed in, pulled out a little or turned aside, as people leave them
const left = (pen, x, z, facing, draw) =>
  pen.from(
    x + (random() - 0.5) * 0.12,
    0,
    z + facing * random() * 0.12,
    (facing > 0 ? Math.PI : 0) + (random() - 0.5) * 0.55,
    draw,
  )
function monitor(pen, x, y, z, on = random() < 0.86) {
  pen.box('plain', x, y, z - 0.02, 0.2, 0.012, 0.16, 0x1a1c1f, plain, 0.4)
  pen.box('plain', x, y, z - 0.055, 0.045, 0.16, 0.025, 0x1a1c1f, plain, 0.4)
  pen.box('plain', x, y + 0.11, z - 0.025, 0.55, 0.345, 0.035, 0x141517, plain, 0.35, 63)
  if (on) pen.print('screen' + Math.floor(random() * 8), x, y + 0.285, z - 0.0065, 0.515, 0.305, 0.75)
  else pen.box('plain', x, y + 0.13, z - 0.008, 0.515, 0.305, 0.003, 0x08090a, plain, 0.12, 16)
}
function computer(pen, x, y, z) {
  monitor(pen, x, y, z)
  pen.box('plain', x - 0.02, y, z + 0.2, 0.42, 0.016, 0.14, 0x202226, plain, 0.5)
  pen.box('plain', x + 0.27, y, z + 0.2, 0.06, 0.024, 0.1, 0x202226, plain, 0.4)
}
function papers(pen, y, w, d) {
  const many = Math.floor(random() * 4)
  for (let i = 0; i < many; i++)
    pen.from((random() - 0.5) * w, y, (random() - 0.5) * d, random() * 3, () => {
      if (random() < 0.45) pen.box('plain', 0, 0, 0, 0.21, 0.004, 0.297, 0xe9e6dd, plain, 0.9)
      else {
        const thick = 0.02 + random() * 0.035
        pen.box(
          'plain',
          0,
          0,
          0,
          0.17,
          thick,
          0.24,
          pick([0x67262a, 0x25385a, 0x3d5636, 0x7a5a33, 0x8d8772, 0x2d2d30]),
          cloth,
          0.6,
        )
        pen.box('plain', 0.004, 0.003, 0, 0.17, thick - 0.006, 0.232, 0xddd5c0, plain, 0.95, 51)
      }
    })
}
// Half of a barrel armchair or a whole couch in the commons tapestry
function upholstered(pen, w) {
  const steps = 14,
    [r, thick] = [0.41, 0.115]
  const swatch = random() * 3
  const strip = (a, b, r0, y0, r1, y1, flip) => {
    const p = (t, q) => [Math.sin(t) * q, Math.cos(t) * q * 0.95]
    const [[x0, z0], [x1, z1], [x2, z2], [x3, z3]] = [p(a, r0), p(b, r0), p(b, r1), p(a, r1)]
    const c = flip
      ? [x1, y0, z1, x0, y0, z0, x3, y1, z3, x2, y1, z2]
      : [x0, y0, z0, x1, y0, z1, x2, y1, z2, x3, y1, z3]
    const [m, n] = flip ? [b, a] : [a, b],
      tall = y1 - y0 || 0.12
    pen.quad(
      'cloth',
      c,
      [m * 0.5 + swatch, y0, n * 0.5 + swatch, y0, n * 0.5 + swatch, y0 + tall, m * 0.5 + swatch, y0 + tall],
      [1, 1, 1],
      [0.92, cloth, 1, 1],
    )
  }
  if (!w) {
    // Open toward +z: the shell runs round the back from one arm to the other.
    for (let i = 0; i < steps; i++) {
      const at = (j) => 0.62 + (j / steps) * (Math.PI * 2 - 1.24),
        [a, b] = [at(i), at(i + 1)],
        back = (t) => 0.62 + 0.13 * Math.max(0, -Math.cos(t))
      const h = (back(a) + back(b)) / 2
      strip(a, b, r, 0.07, r, h, false)
      strip(a, b, r - thick, 0.3, r - thick, h, true)
      strip(a, b, r, h, r - thick, h, false)
    }
    for (const s of sides)
      pen.from(0, 0, 0, s * 0.62, () =>
        pen.quad(
          'cloth',
          s > 0
            ? [0, 0.07, r - thick, 0, 0.07, r, 0, 0.64, r, 0, 0.64, r - thick]
            : [0, 0.07, r, 0, 0.07, r - thick, 0, 0.64, r - thick, 0, 0.64, r],
          [0, 0, 0.12, 0, 0.12, 0.5, 0, 0.5],
          [1, 1, 1],
          [0.92, cloth, 1, 1],
        ),
      )
    pen.drum('cloth', 0, 0.09, 0.02, 0.32, 0.34, 0xffffff, cloth, 0.92, 0.31, 16)
    for (const s of sides)
      for (const q of sides)
        pen.drum('plain', s * 0.24, 0, q * 0.24, 0.025, 0.09, 0x17181a, plain, 0.5, 0.025, 6, false)
    return
  }
  const soft = (x, y, z, a, h, d) => pen.box('cloth', x, y, z, a, h, d, 0xffffff, cloth, 0.92, 63)
  soft(0, 0.12, 0, w, 0.2, 0.8)
  soft(0, 0.12, -0.33, w, 0.68, 0.19)
  for (const s of sides) soft(s * (w / 2 - 0.08), 0.12, 0.02, 0.17, 0.5, 0.8)
  for (const s of sides) soft(s * (w - 0.36) * 0.25, 0.32, 0.06, (w - 0.36) / 2 - 0.015, 0.13, 0.62)
  for (const s of sides)
    for (const q of sides) pen.box('plain', s * (w / 2 - 0.1), 0, q * 0.32, 0.05, 0.12, 0.05, 0x17181a)
}
const pieces = {
  oak(pen) {
    const hex = 0x94602f
    pen.box('plain', 0, 0.715, 0, 3, 0.05, 1.15, hex, wood, 0.36, 63)
    pen.box('plain', 0, 0.62, 0, 2.7, 0.095, 0.88, hex, wood, 0.45, 51)
    for (const s of sides) {
      for (const q of sides) pen.box('plain', s * 1.3, 0, q * 0.42, 0.085, 0.72, 0.085, hex, wood, 0.45)
      pen.box('plain', s * 1.3, 0.14, 0, 0.05, 0.07, 0.8, hex, wood, 0.5)
    }
    pen.box('plain', 0, 0.15, 0, 2.6, 0.05, 0.05, hex, wood, 0.5, 63)
    papers(pen, 0.766, 2.5, 0.8)
    for (const q of sides)
      for (const x of [-0.95, 0, 0.95]) if (random() < 0.93) left(pen, x, q * 0.72, q, () => oakChair(pen))
  },
  white(pen) {
    pen.box('plain', 0, 0.715, 0, 1.83, 0.032, 0.7, 0xe9e8e4, plain, 0.3, 63)
    for (const s of sides) {
      pen.bar('plain', [s * 0.66, 0.06, 0], [s * 0.66, 0.72, 0], 0.055, 0xa3a7aa, metal, 0.35, 8)
      pen.box('plain', s * 0.66, 0.055, 0, 0.05, 0.035, 0.62, 0xa3a7aa, metal, 0.35)
      for (const q of sides)
        pen.drum('plain', s * 0.66, 0, q * 0.28, 0.03, 0.06, 0x141517, plain, 0.5, 0.03, 8)
    }
    for (const x of [-0.46, 0.46]) left(pen, x, 0.42, 1, () => sledChair(pen))
  },
  station(pen, { index, n }) {
    pen.box('plain', 0, 0.72, 0, 1.22, 0.035, 1.5, 0x83807a, plain, 0.5, 63)
    pen.box('plain', 0, 0.755, 0, 1.22, 0.26, 0.03, 0x55585c, cloth, 0.8, 55)
    pen.box('plain', 0, 0.1, 0, 1.16, 0.62, 0.03, 0x3a3c3f, plain, 0.7, 51)
    for (const s of sides)
      if (s < 0 || index === n - 1) pen.box('plain', s * 0.6, 0, 0, 0.03, 0.72, 1.4, 0x3f4144, plain, 0.6)
    for (const q of sides)
      pen.from(0, 0, 0, q > 0 ? 0 : Math.PI, () => {
        computer(pen, 0, 0.757, 0.24)
        pen.box('plain', 0.42, 0.02, 0.3, 0.17, 0.4, 0.4, 0x1c1e21, plain, 0.5)
        left(pen, 0, 1.02, 1, () => taskChair(pen))
      })
  },
  bay(pen) {
    pen.box('plain', 0, 0.72, 0, 1.22, 0.035, 0.8, 0x83807a, plain, 0.5, 63)
    pen.box('plain', 0, 0, -0.385, 1.22, 1.1, 0.03, 0x55585c, cloth, 0.8, 55)
    for (const s of sides) pen.box('plain', s * 0.6, 0, 0, 0.03, 0.72, 0.76, 0x3f4144, plain, 0.6)
    computer(pen, 0, 0.757, -0.1)
    left(pen, 0, 0.66, 1, () => taskChair(pen))
  },
  // The three-bladed "propeller" tables of the computer lab
  trefoil(pen) {
    pen.drum('plain', 0, 0.02, 0, 0.13, 0.7, 0x3a3c3f, plain, 0.6)
    pen.drum('plain', 0, 0.72, 0, 0.42, 0.035, 0x9d978c, plain, 0.45, 0.42, 18)
    for (let i = 0; i < 3; i++)
      pen.from(0, 0, 0, (i * Math.PI * 2) / 3, () => {
        pen.box('plain', 0, 0.72, 0.5, 0.7, 0.035, 0.75, 0x9d978c, plain, 0.45, 63)
        pen.box('plain', 0, 0, 0.62, 0.06, 0.72, 0.4, 0x3a3c3f, plain, 0.6)
      })
    for (let i = 0; i < 3; i++)
      pen.from(0, 0, 0, ((i * 2 + 1) * Math.PI) / 3, () => {
        computer(pen, 0, 0.757, 0.12)
        left(pen, 0, 0.78, 1, () => taskChair(pen))
      })
  },
  tub: (pen) => upholstered(pen),
  couch: (pen) => upholstered(pen, 2.05),
  low(pen) {
    pen.box('plain', 0, 0.42, 0, 0.8, 0.04, 0.8, 0x4a3a2c, wood, 0.4, 63)
    for (const s of sides)
      for (const q of sides) pen.box('plain', s * 0.34, 0, q * 0.34, 0.05, 0.42, 0.05, 0x2a2724)
    papers(pen, 0.461, 0.5, 0.5)
  },
  counter(pen, { index, n, desk, cafe, level }) {
    const oak = cafe ? 0x6b3b24 : 0x8c5a30
    pen.box('plain', 0, 0, 0, 1, 1.03, 0.66, oak, wood, 0.45, 51)
    pen.box('plain', 0, 1.03, 0, 1.02, 0.045, 0.74, cafe ? 0x2a2624 : 0x3a3f42, plain, 0.22, 63)
    pen.box('plain', 0, 0, 0, 1.005, 0.1, 0.675, 0x1c1b1a, plain, 0.7, 51)
    for (const s of sides)
      pen.from(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        for (const x of [-0.25, 0.25]) {
          pen.box('plain', x, 0.2, 0.333, 0.42, 0.72, 0.012, oak, wood, 0.5, 55)
          pen.box('plain', x, 0.26, 0.341, 0.34, 0.6, 0.008, cafe ? 0x52301f : 0x7a4b27, wood, 0.5, 55)
        }
      })
    if (desk && index % 2 === 0)
      pen.from(0, 0, 0, level === 2 ? Math.PI : 0, () => computer(pen, 0.1, 1.076, 0))
    else if (desk) papers(pen, 1.077, 0.6, 0.4)
    if (!cafe) return
    if (index === 0) {
      // Pastry case
      pen.box('plain', 0, 1.076, 0, 0.8, 0.03, 0.5, 0x8d9296, metal, 0.35, 63)
      pen.box('plain', 0, 1.42, 0, 0.8, 0.025, 0.5, 0x8d9296, metal, 0.35, 63)
      for (const s of sides)
        for (const q of sides)
          pen.box('plain', s * 0.38, 1.1, q * 0.23, 0.022, 0.33, 0.022, 0x8d9296, metal, 0.35)
      for (let i = 0; i < 9; i++)
        pen.drum(
          'plain',
          -0.28 + (i % 3) * 0.28,
          1.107,
          -0.14 + Math.floor(i / 3) * 0.14,
          0.045,
          0.045,
          pick([0xb67a3c, 0x7a4a24, 0xd1a05e]),
          plain,
          0.8,
          0.052,
          8,
        )
    } else if (index === 1) {
      // Espresso machine and a stack of cups
      pen.box('plain', -0.12, 1.076, 0, 0.62, 0.42, 0.42, 0xb3b7ba, metal, 0.28, 63)
      pen.box('plain', -0.12, 1.16, 0.215, 0.5, 0.16, 0.02, 0x1c1d1f, plain, 0.4)
      for (const x of [-0.26, 0.02])
        pen.bar('plain', [x, 1.32, 0.2], [x, 1.28, 0.32], 0.03, 0x141414, plain, 0.4)
      for (let i = 0; i < 3; i++)
        pen.drum(
          'plain',
          0.3 + (i % 2) * 0.09,
          1.076,
          -0.12 + i * 0.1,
          0.034,
          0.2,
          0xf0ece2,
          plain,
          0.6,
          0.042,
          9,
        )
    } else {
      pen.box('plain', 0, 1.076, 0, 0.34, 0.09, 0.36, 0x26282b, plain, 0.5)
      pen.box('plain', 0, 1.166, -0.05, 0.3, 0.24, 0.05, 0x26282b, plain, 0.4)
    }
  },
  printer(pen) {
    pen.box('plain', 0, 0.03, 0, 0.64, 0.68, 0.6, 0xc9c8c3, plain, 0.5)
    for (let i = 0; i < 3; i++)
      pen.box('plain', 0, 0.09 + i * 0.19, 0.304, 0.56, 0.155, 0.012, 0xb1b0ab, plain, 0.5, 55)
    pen.box('plain', 0, 0.83, 0, 0.64, 0.2, 0.56, 0x3a3d41, plain, 0.45, 63)
    for (const s of sides) pen.box('plain', s * 0.29, 0.71, 0, 0.06, 0.12, 0.56, 0xc9c8c3, plain, 0.5)
    pen.box('plain', 0, 1.03, -0.06, 0.6, 0.09, 0.44, 0xd3d2cd, plain, 0.5)
    pen.box('plain', 0.16, 1.03, 0.24, 0.3, 0.025, 0.16, 0x1b1d20, plain, 0.4)
    pen.from(0.16, 1.056, 0.24, 0, () =>
      pen.quad(
        'print',
        [-0.12, 0, 0.06, 0.12, 0, 0.06, 0.12, 0.03, -0.06, -0.12, 0.03, -0.06],
        [0, 1, 2, 3].flatMap((i) => [prints.screen1[i % 3 ? 2 : 0], prints.screen1[i < 2 ? 1 : 3]]),
        [1, 1, 1],
        [0.4, print, 0.7, 1],
      ),
    )
    pen.box('plain', 0, 0.725, 0.04, 0.34, 0.03, 0.3, 0xefece2, plain, 0.9)
  },
  carrel(pen) {
    const hex = 0x8a5a31
    pen.box('plain', 0, 0.72, 0, 0.96, 0.035, 0.68, hex, wood, 0.4, 63)
    pen.box('plain', 0, 0, -0.33, 0.98, 1.3, 0.035, hex, wood, 0.5)
    pen.box('plain', 0, 1.02, -0.22, 0.92, 0.025, 0.22, hex, wood, 0.45, 63)
    for (const s of sides) {
      pen.box('plain', s * 0.475, 0, -0.02, 0.03, 0.72, 0.64, hex, wood, 0.5)
      pen.box('plain', s * 0.475, 0.75, -0.12, 0.03, 0.55, 0.42, hex, wood, 0.5)
    }
    if (random() < 0.7)
      pen.from(-0.2, 1.045, -0.2, 0, () => volumes(pen, 0, 0, 0.05, 0.14 + random() * 0.4, 0.25, 0.12))
    papers(pen, 0.756, 0.6, 0.3)
    left(pen, 0, 0.55, 1, () => oakChair(pen))
  },
  catalogue(pen) {
    const hex = 0x85501f
    pen.box('plain', 0, 0, 0, 1.05, 0.12, 0.46, 0x4a2c14, wood, 0.5)
    pen.box('plain', 0, 0.12, 0, 1.05, 1.24, 0.5, hex, wood, 0.42)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 9; j++) {
        const [x, y] = [-0.43 + i * 0.172, 0.165 + j * 0.128]
        pen.box('plain', x, y, 0.252, 0.158, 0.112, 0.006, 0x9c6430, wood, 0.42, 55)
        pen.box('plain', x, y + 0.052, 0.257, 0.074, 0.036, 0.004, 0xe0d8c2, plain, 0.8, 16)
        pen.box('plain', x, y + 0.02, 0.262, 0.046, 0.016, 0.014, 0xb28a3c, metal, 0.35)
      }
  },
  truck(pen) {
    const hex = 0x7f8a80
    for (const s of sides) {
      pen.box('plain', s * 0.4, 0.13, 0, 0.025, 0.92, 0.42, hex, plain, 0.5)
      for (const q of sides)
        pen.drum('plain', s * 0.33, 0, q * 0.16, 0.045, 0.09, 0x1b1c1e, plain, 0.6, 0.045, 8)
    }
    for (const y of [0.2, 0.62]) {
      pen.box('plain', 0, y, 0, 0.78, 0.02, 0.42, hex, plain, 0.5, 63)
      pen.box('plain', 0, y, 0, 0.78, 0.2, 0.015, hex, plain, 0.5, 48)
      for (const s of sides)
        pen.from(0, 0, 0, s > 0 ? 0 : Math.PI, () =>
          volumes(pen, -0.37, y + 0.021, 0.18, 0.74 * (0.4 + random() * 0.6), 0.285, 0.16),
        )
    }
  },
  crates(pen) {
    const carton = (x, y, z, w, h, d, spin) =>
      pen.from(x, y, z, spin, () => {
        pen.box('plain', 0, 0, 0, w, h, d, 0x9c7748, cloth, 0.9)
        pen.box('plain', 0, 0, 0, 0.06, h + 0.002, d + 0.003, 0xb89a68, plain, 0.5)
      })
    carton(-0.2, 0, 0, 0.46, 0.34, 0.6, 0.04)
    carton(0.24, 0, 0.03, 0.4, 0.31, 0.56, -0.07)
    carton(-0.16, 0.342, 0.02, 0.44, 0.31, 0.5, 0.2)
    carton(0.22, 0.312, -0.04, 0.38, 0.28, 0.44, -0.12)
    if (random() < 0.7) carton(-0.1, 0.654, 0, 0.42, 0.3, 0.42, -0.3)
  },
  piano(pen) {
    // Lacquered body with the bent side, lid up on its prop, keys toward -z
    const black = 0x0d0d0f,
      line = [
        [-0.74, -0.42],
        [0.74, -0.42],
        [0.74, -0.1],
        [0.7, 0.25],
        [0.52, 0.5],
        [0.3, 0.66],
        [0.06, 0.86],
        [-0.22, 0.95],
        [-0.55, 0.93],
        [-0.74, 0.7],
      ]
    for (let i = 0; i < line.length; i++) {
      const [a, b] = line[i],
        [c, d] = line[(i + 1) % line.length]
      pen.quad(
        'plain',
        [c, 0.62, d, a, 0.62, b, a, 0.95, b, c, 0.95, d],
        [0, 0, 1, 0, 1, 0.3, 0, 0.3],
        tone(black),
        [0.12, plain, 1, 1],
      )
    }
    for (let i = 2; i < line.length; i += 2) {
      const p = [line[0], line[i - 1], line[i], line[i + 1] || line[0]]
      const flat = p.map(([x, z]) => [x, 0.93, z]).reverse()
      pen.quad('plain', flat.flat(), [0, 0, 1, 0, 1, 1, 0, 1], tone(0x9a6a2c), [0.4, metal, 1, 1])
    }
    // Lid, hinged on the straight side
    const up = ([x, z]) => [-0.74 + (x + 0.74) * 0.76, 0.96 + (x + 0.74) * 0.62, z]
    for (let i = 2; i < line.length; i += 2) {
      const p = [line[0], line[i - 1], line[i], line[i + 1] || line[0]].map(up)
      pen.quad('plain', p.flat(), [0, 0, 1, 0, 1, 1, 0, 1], tone(black), [0.12, plain, 1, 1])
      pen.quad('plain', [...p].reverse().flat(), [0, 0, 1, 0, 1, 1, 0, 1], tone(black), [0.12, plain, 1, 1])
    }
    pen.bar('plain', [0.55, 0.95, 0.1], [0.24, 1.55, 0.1], 0.025, black, plain, 0.2)
    pen.box('plain', 0, 0.66, -0.52, 1.4, 0.05, 0.22, black, plain, 0.15, 63)
    pen.box('plain', 0, 0.71, -0.54, 1.24, 0.022, 0.15, 0xefeadd, plain, 0.3, 63)
    for (let i = 0; i < 36; i++)
      if (![2, 6].includes(i % 7))
        pen.box('plain', -0.59 + i * 0.0345, 0.732, -0.505, 0.014, 0.012, 0.085, 0x101012, plain, 0.3)
    for (const [x, z] of [
      [-0.62, -0.3],
      [0.62, -0.3],
      [-0.2, 0.75],
    ])
      pen.box('plain', x, 0, z, 0.1, 0.64, 0.1, black, plain, 0.15)
    pen.box('plain', 0, 0.42, -0.84, 0.72, 0.07, 0.3, 0x1b1716, cloth, 0.5, 63)
    for (const s of sides)
      for (const q of sides)
        pen.box('plain', s * 0.31, 0, -0.84 + q * 0.11, 0.04, 0.42, 0.04, black, plain, 0.2)
  },
  low5(pen) {
    const hex = 0x83532b
    pen.box('plain', 0, 0, -0.16, 0.92, 1.12, 0.02, 0x3a2614, wood, 0.6)
    pen.box('plain', 0, 1.12, 0, 0.94, 0.035, 0.36, hex, wood, 0.4, 63)
    for (const s of sides) pen.box('plain', s * 0.45, 0, 0, 0.025, 1.12, 0.33, hex, wood, 0.5)
    for (let r = 0; r < 3; r++) {
      pen.box('plain', 0, 0.06 + r * 0.36, 0, 0.88, 0.022, 0.32, hex, wood, 0.5, 60)
      const fill = random() < 0.7 ? 0.86 : 0.3 + random() * 0.4
      volumes(pen, -0.43, 0.083 + r * 0.36, 0.13, fill, 0.29, 0.2)
    }
  },
  bench(pen) {
    // Indoors these are oak settles, facing -z.
    const hex = 0x7d4c26
    pen.box('plain', 0, 0.42, 0, 1.7, 0.05, 0.5, hex, wood, 0.4, 63)
    pen.box('plain', 0, 0.5, 0.25, 1.7, 0.42, 0.04, hex, wood, 0.45, 63)
    for (const s of sides) {
      pen.box('plain', s * 0.8, 0, 0, 0.06, 0.42, 0.5, hex, wood, 0.5)
      pen.box('plain', s * 0.8, 0.62, 0, 0.07, 0.04, 0.5, hex, wood, 0.45, 63)
      pen.box('plain', s * 0.8, 0.46, -0.2, 0.05, 0.16, 0.05, hex, wood, 0.5)
    }
  },
}
const street = new Set(['bench', 'bin', 'rack', 'post'])
export const outside = ({ kind, level, v }) => level === 1 && street.has(kind) && v < -23.2
function furnish(floors) {
  for (const f of furniture) {
    const pen = floors[f.level]
    if (f.kind === 'shelf') range(pen, f)
    else if (!outside(f))
      for (let i = 0; i < f.n; i++) {
        pen.move(f.u, f.y, f.v, f.turn * quarter)
        pen.from((i - (f.n - 1) / 2) * f.w, 0, 0, 0, () => pieces[f.kind](pen, { ...f, index: i }))
      }
  }
}

// ---- Fittings: signs, pictures, screens, elevators --------------------------------------------------------
// `facing` is the direction a thing on a wall looks: n, s, e or w.
const yaws = { s: 0, e: quarter, n: Math.PI, w: -quarter }
function dress(floors) {
  const on = (k, u, y, v, facing, draw) => draw(floors[k].move(u, levels[k].y + y, v, yaws[facing]))
  const sign = (k, name, u, y, v, facing, w = 1.7, h = 0.28) =>
    on(k, u, y, v, facing, (p) => {
      p.box('plain', 0, -h / 2 - 0.02, 0.012, w + 0.04, h + 0.04, 0.024, 0x1d1c1b, plain, 0.5)
      p.print(name, 0, 0, 0.026, w, h, 0.04)
    })
  const picture = (k, i, u, y, v, facing, w = 0.72, h = 0.96) =>
    on(k, u, y, v, facing, (p) => {
      p.box(
        'plain',
        0,
        -h / 2 - 0.045,
        0.014,
        w + 0.09,
        h + 0.09,
        0.028,
        i % 2 ? 0x1b1a19 : 0x5a3a1e,
        wood,
        0.4,
      )
      p.print('picture' + (i % 6), 0, 0, 0.03, w, h)
    })
  const poster = (k, name, u, y, v, facing, w = 0.6, h = 0.9) =>
    on(k, u, y, v, facing, (p) => p.print(name, 0, 0, 0.012, w, h, 0, 0xffffff, 0.8))
  // A pair of elevators in each tower
  const lifts = (k, u, vs) => {
    for (const v of vs)
      on(k, u, 0, v, 'w', (p) => {
        for (const s of sides) p.box('plain', s * 0.62, 0, 0.02, 0.1, 2.2, 0.05, 0x9aa0a4, metal, 0.35)
        p.box('plain', 0, 2.1, 0.02, 1.34, 0.12, 0.05, 0x9aa0a4, metal, 0.35, 63)
        for (const s of sides) p.box('plain', s * 0.284, 0, 0.008, 0.563, 2.1, 0.014, 0xaeb4b8, metal, 0.3)
        p.print('lift', 0, 2.32, 0.012, 0.3, 0.125, 0.9)
      })
    const v = (vs[0] + vs[1]) / 2
    on(k, u, 1.1, v, 'w', (p) => {
      p.box('plain', 0, -0.1, 0.008, 0.12, 0.22, 0.014, 0x8f9498, metal, 0.35)
      for (const s of sides)
        p.box('plain', 0, s * 0.045 - 0.012, 0.017, 0.035, 0.025, 0.006, 0xf1e6c8, plain, 0.4)
    })
    sign(k, 'elevator', u, 2.72, v, 'w', 1.1, 0.18)
  }
  lifts(0, 4.6, [-2.35, -0.05])
  lifts(1, 4.8, [-2.6, -0.3])
  for (const k of [2, 3]) lifts(k, 4.8, [-2.6, -0.3])
  const slab = (k, u, v, facing, name, hex = 0x8b5a33) => {
    on(k, u, 0, v, facing, (p) => {
      p.box('plain', 0, 0, 0.012, 1.08, 2.16, 0.026, 0x4f4a42, plain, 0.6)
      p.box('plain', 0, 0, 0.022, 0.92, 2.08, 0.03, hex, wood, 0.45)
      p.box('plain', 0.38, 0.98, 0.044, 0.03, 0.16, 0.04, 0xb9bdc0, metal, 0.3)
    })
    if (name) on(k, u, 1.62, v, facing, (p) => p.print(name, 0, 0, 0.042, 0.3, 0.17))
  }
  for (const k of [1, 2, 3]) {
    slab(k, -4.8, -3.4, 'e', 'women')
    slab(k, -4.8, -1.2, 'e', 'men')
  }
  slab(1, 9.6, 2.8, 's', null)
  slab(1, 7, 14.32, 'n', null, 0x6f767b)
  slab(1, -7, 14.32, 'n', null, 0x6f767b)
  on(1, -4.8, 1.05, 0.9, 'e', (p) => {
    p.box('plain', 0, -0.2, 0.16, 0.42, 0.36, 0.32, 0xa8adb0, metal, 0.35, 63) // Drinking fountain
    p.drum('plain', 0, 0.161, 0.18, 0.13, 0.004, 0x55595c, metal, 0.3)
  })
  // Floor 1
  on(1, 4.8, 1.62, 1.75, 'w', (p) => p.print('directory', 0, 0, 0.014, 0.88, 1.1, 0.12))
  for (const [u, y, v, w, h] of [[-5.32, 2.72, -7.35, 2, 0.32]])
    for (const f of ['e', 'w']) sign(1, 'information', u, y, v, f, w, h)
  for (const f of ['e', 'w']) sign(1, 'javacity', -5.4, 2.72, 4.95, f, 2.3, 0.43)
  on(1, -9.8, 2.06, 4.9, 'e', (p) => {
    p.box('plain', 0, -0.4, 0.02, 2.5, 0.82, 0.04, 0x2c1b12, wood, 0.5)
    p.print('menu', 0, 0, 0.044, 2.4, 0.75, 0.35)
  })
  on(1, -9.8, 0, 4.9, 'e', (p) => {
    // Back bar with brewers and cups
    p.box('plain', 0, 0, 0.26, 3.4, 0.88, 0.5, 0x6b3b24, wood, 0.5)
    p.box('plain', 0, 0.88, 0.26, 3.44, 0.04, 0.54, 0x2a2624, plain, 0.2, 63)
    for (const x of [-1.2, -0.75]) {
      p.box('plain', x, 0.92, 0.26, 0.3, 0.5, 0.36, 0x222427, plain, 0.35)
      p.drum('plain', x, 0.95, 0.4, 0.075, 0.17, 0x3a2418, plain, 0.15, 0.085, 10)
    }
    p.box('plain', 0.2, 0.92, 0.24, 0.5, 0.36, 0.34, 0xb3b7ba, metal, 0.3)
    for (let i = 0; i < 6; i++)
      p.drum(
        'plain',
        0.75 + (i % 3) * 0.11,
        0.92,
        0.2 + Math.floor(i / 3) * 0.12,
        0.036,
        0.24,
        0xf0ece2,
        plain,
        0.6,
        0.043,
        9,
      )
  })
  sign(1, 'lab', -22.24, 2.94, -8.4, 'e', 1.9, 0.26)
  sign(1, 'lab', -22.24, 2.94, 10.7, 'e', 1.9, 0.26)
  sign(1, 'music', 22.24, 2.72, 8.6, 'w', 1.9, 0.3)
  sign(1, 'music', 22.24, 2.72, -5.8, 'w', 1.9, 0.3)
  sign(1, 'digital', 15.13, 2.84, -13.4, 'w', 2.4, 0.3)
  for (const [i, { u, v }] of columns.filter((c) => c.from <= 1 && c.to >= 1).entries()) {
    if (i % 3 === 1) picture(1, i, u, 1.62, v + 0.3, 's', 0.42, 0.56)
    if (i % 4 === 2) poster(1, 'poster' + (i % 2), u, 1.6, v - 0.3, 'n', 0.42, 0.63)
  }
  on(1, -22.22, 1.5, 2, 'e', (p) => {
    p.box('plain', 0, -0.62, 0.012, 2.9, 1.28, 0.024, 0xb4b8ba, metal, 0.4)
    p.print('whiteboard', 0, 0, 0.026, 2.8, 1.18, 0.02)
  })
  on(1, 22.22, 1.5, -13.4, 'w', (p) => {
    p.box('plain', 0, -0.62, 0.012, 2.9, 1.28, 0.024, 0xb4b8ba, metal, 0.4)
    p.print('whiteboard', 0, 0, 0.026, 2.8, 1.18, 0.02)
  })
  on(1, 10, 1.55, 14.32, 'n', (p) => p.print('board', 0, 0, 0.014, 1.8, 1.2))
  on(1, -10.4, 1.55, 14.32, 'n', (p) => p.print('board', 0, 0, 0.014, 1.8, 1.2))
  for (const [i, u] of [-11.6, -8.2, -4.8, 4.8, 8.2, 11.6].entries()) picture(1, i, u, 1.6, 17.7, 's')
  picture(1, 1, 0, 1.66, 20.5, 'n', 1.35, 1.8)
  for (const [i, u] of [-9.5, -6, 6, 9.5].entries()) picture(1, i + 2, u, 1.6, 20.5, 'n', 0.9, 1.2)
  // Floor 2: the classrooms' wall screens, on a boxed-out panel as in the photograph
  for (const v of [-12.1, 5.5])
    on(2, 22.6, 0, v, 'e', (p) => {
      p.box('plain', 0, 0, 0.1, 5.2, 3.5, 0.2, 0xb5a794, plain, 0.8)
      p.box('plain', 0, 3.5, 0.13, 5.4, 0.16, 0.26, 0xe6e1d6, plain, 0.6, 63)
      p.box('plain', 0, 0.9, 0.205, 5.22, 0.05, 0.03, 0xe6e1d6, plain, 0.6, 63)
      p.box('plain', 0, 1.08, 0.22, 3.72, 2.12, 0.05, 0x111214, plain, 0.35, 63)
      p.print('sign', 0, 2.14, 0.247, 3.6, 2.02, 0.95)
    })
  sign(2, 'classroomA', 22.24, 2.64, 11.4, 'w', 1.6, 0.27)
  sign(2, 'classroomB', 22.24, 2.64, -7.4, 'w', 1.6, 0.27)
  sign(2, 'commons', -22.24, 3.3, 9.4, 'e', 2.1, 0.34)
  sign(2, 'commons', -22.24, 3.3, -9.6, 'e', 2.1, 0.34)
  for (const s of sides) sign(2, 'reading', s * 10.9, 3.1, 15.14, 's', 2.1, 0.34)
  // Folding partition between the classrooms, run back to either side
  for (const [a, b] of [
    [22.7, 25.4],
    [31.8, 38.9],
  ]) {
    const many = Math.round((b - a) / 0.44)
    for (let i = 0; i < many; i++)
      on(2, a + ((i + 0.5) * (b - a)) / many, 0, 1, 's', (p) => {
        for (const q of sides)
          p.box(
            'plain',
            0,
            0.02,
            q * 0.105,
            (b - a) / many - 0.012,
            4.52,
            0.024,
            i % 2 ? 0xa79884 : 0xaf9f8a,
            cloth,
            0.85,
            51,
          )
      })
  }
  for (const u of [28.6])
    on(2, u, 3.1, 1, 's', (p) => p.box('plain', 0, 0, 0, 6.4, 0.09, 0.3, 0x5e6265, metal, 0.4, 63))
  // Beam soffits with a stepped white edge cross the classroom ceilings.
  for (const v of [-8.4, -3.2, 8.2, 13.2])
    on(2, 30.8, 4.55 - 0.4, v, 's', (p) => {
      p.box('plain', 0, 0, 0, 16.3, 0.4, 0.5, 0xd8d2c5, plain, 0.85, 63)
      p.box('plain', 0, 0.3, 0, 16.3, 0.1, 0.72, 0xe6e1d6, plain, 0.8, 63)
    })
  for (const [i, v] of [-20, -14.6, 0.2, 6.2].entries()) picture(2, i, -22.24, 1.9, v, 'e', 0.9, 1.2)
  for (const [i, v] of [-13.6, -3.6, 0.6, 7].entries()) picture(2, i + 1, 22.24, 1.9, v, 'w', 0.9, 1.2)
  on(2, 0, 0, 21.24, 'n', (p) => {
    // Oak doors stand open against the wall on either side of the entrance.
    for (const s of sides) {
      p.box('plain', s * 1.86, 0.02, 0.045, 1.16, 3.05, 0.055, 0x7b4a26, wood, 0.42)
      for (const y of [0.3, 1.75])
        p.box('plain', s * 1.86, y, 0.075, 0.82, 1.1, 0.012, 0x693d1e, wood, 0.42, 55)
      p.box('plain', s * 1.4, 1.02, 0.1, 0.03, 0.4, 0.05, 0xb28a3c, metal, 0.3)
    }
  })
  for (const f of ['s', 'n']) sign(2, 'circulation', -8.6, 3.2, 18.9, f, 2.2, 0.36)
  for (const s of sides) picture(2, s + 3, s * 13.52, 2.2, 16.2, s < 0 ? 'e' : 'w', 1.1, 1.46)
  // The founders' wall opposite the entrance
  on(2, -5.4, 1.75, 14.32, 's', (p) => {
    p.box('plain', 0, -0.95, 0.016, 1.52, 1.9, 0.032, 0x3a2614, wood, 0.4)
    p.print('directory', 0, 0, 0.034, 1.42, 1.78, 0.1)
  })
  picture(2, 5, 5.4, 2.05, 14.32, 's', 1.35, 1.8)
  sign(2, 'name', 5.4, 0.86, 14.32, 's', 1.7, 0.17)
  for (const k of [2, 3])
    for (const s of sides) {
      picture(k, k + s, s * 10.2, 1.95, -0.9, s < 0 ? 'w' : 'e', 1.1, 1.46)
      picture(k, k + s + 3, s * 7.6, 1.85, 2.8, 's', 0.9, 1.2)
    }
  picture(3, 1, -7, 1.9, 14.32, 's', 1, 1.33)
  picture(3, 4, 7, 1.9, 14.32, 's', 1, 1.33)
  // Floor 3
  sign(3, 'study', -22.24, 3.05, 9.4, 'e', 1.9, 0.3)
  sign(3, 'study', -22.24, 3.05, -9.6, 'e', 1.9, 0.3)
  sign(3, 'special', 22.24, 3.05, 9.4, 'w', 2.2, 0.32)
  sign(3, 'special', 22.24, 3.05, -9.6, 'w', 2.2, 0.32)
  for (const v of [-4.2, 2.4]) poster(3, v < 0 ? 'poster0' : 'poster1', -22.24, 1.6, v, 'e')
  for (const [i, v] of [-3.4, 1.6, 5.4].entries()) picture(3, i, 22.24, 1.8, v, 'w')
  sign(3, 'quiet', 0, 1.3, 4.96, 's', 1.1, 0.27)
  // Basement: pipes along the cross aisle, beams between the columns, and steel braces over the ranges
  const cellar = floors[0].move(0, 0, 0)
  for (const [v, r, hex] of [
    [-6.0, 0.17, 0x9a9b93],
    [-5.62, 0.11, 0x7a4a34],
    [-4.72, 0.13, 0x8b8c84],
  ])
    cellar.bar('plain', [-22.2, -0.6, v], [22.2, -0.6, v], r, hex, plain, 0.6, 10)
  for (const v of [-18.6, -12.9, -7.2, 8.4])
    cellar.box('plain', 0, -0.62, v, 44.4, 0.27, 0.42, 0xb9b3a2, plain, 0.85, 59)
  for (const v of [-20.2, -16.4, -10.8, -3.6, 0.4, 3.9])
    for (const s of sides) cellar.box('plain', s * 15.2, -0.9, v, 13.9, 0.05, 0.05, 0x2f3332, metal, 0.5, 59)
  for (const v of [-20.2, -16.4, -10.8])
    cellar.box('plain', 0, -0.9, v, 16.6, 0.05, 0.05, 0x2f3332, metal, 0.5, 59)
}

// ---- Lamps -----------------------------------------------------------------------------------------------
// Housings are drawn as fittings. The part that shines goes to its own form, tagged with the lamp's number, so
// it can flicker, go dark or disappear.
function fit(floors, shaft) {
  for (const l of lamps.slice(0, outdoors)) {
    const [u0, u1, v0, v1, y0, y1] = l.box,
      { kind, tint } = l,
      pen = kind === 'sconce' ? shaft : floors[l.level],
      long = Math.max(u1 - u0, v1 - v0),
      h = y1 - y0,
      top = levels[l.level].ceiling - y0 // How far up the ceiling is
    pen.move((u0 + u1) / 2, y0, (v0 + v1) / 2, l.turn ? quarter : 0)
    const lens = (draw) => {
      pen.piece = l.id
      draw()
      pen.piece = null
    }
    if (kind === 'tube') {
      // A bare tube under a white enamelled batten
      pen.box('plain', 0, 0.055, 0, long, 0.05, 0.085, 0xd9d8d0, plain, 0.5, 63)
      for (const s of sides)
        pen.box('plain', s * (long / 2 - 0.025), 0, 0, 0.03, 0.07, 0.05, 0xc7c6bd, plain, 0.5, 63)
      const end = long / 2 - 0.04
      lens(() => pen.bar('lens', [-end, 0.026, 0], [end, 0.026, 0], 0.036, tint, plain, 0.4, 8))
    } else if (kind === 'panel') {
      for (const s of sides) {
        pen.box('plain', s * 0.3, top - 0.016, 0, 0.022, 0.016, 0.62, 0xd6d5cf, plain, 0.6, 63)
        pen.box('plain', 0, top - 0.016, s * 0.3, 0.58, 0.016, 0.022, 0xd6d5cf, plain, 0.6, 63)
      }
      pen.box('plain', 0, top - 0.003, 0, 0.58, 0.002, 0.58, 0x24241f, plain, 0.9, 8)
      lens(() => pen.box('lens', 0, top - 0.008, 0, 0.58, 0.002, 0.58, tint, plain, 0.5, 8))
    } else if (kind === 'strip') {
      pen.box('plain', 0, 0.03, 0, long, 0.05, 0.085, 0xb9bcbd, metal, 0.4, 55)
      lens(() => pen.box('lens', 0, 0.012, 0, long - 0.03, 0.02, 0.07, tint, plain, 0.5, 59))
      for (const s of sides) {
        const x = s * long * 0.38
        pen.bar('plain', [x, 0.08, 0], [x, top, 0], 0.008, 0x6e7274, metal, 0.5, 3)
      }
    } else if (kind === 'can') {
      pen.drum('plain', 0, top - 0.014, 0, 0.12, 0.013, 0xe3dfd4, plain, 0.6, 0.12, 14, false)
      pen.box('plain', 0, top - 0.003, 0, 0.17, 0.002, 0.17, 0x24241f, plain, 0.9, 8)
      const y = top - 0.007,
        at = (i) => [Math.cos((i / 8) * Math.PI * 2) * 0.1, y, Math.sin((i / 8) * Math.PI * 2) * 0.1]
      lens(() => {
        for (let i = 0; i < 8; i += 2)
          pen.quad('lens', [0, y, 0, ...at(i), ...at(i + 1), ...at(i + 2)], square, tint, lit)
      })
    } else if (kind === 'globe') {
      // Milk glass on a brass stem
      pen.bar('plain', [0, 0.4, 0], [0, top, 0], 0.022, 0xa07c3c, metal, 0.35, 6)
      pen.drum('plain', 0, 0.385, 0, 0.1, 0.05, 0xa07c3c, metal, 0.35, 0.06, 12)
      pen.drum('plain', 0, top - 0.04, 0, 0.07, 0.04, 0xa07c3c, metal, 0.35, 0.07, 12, false)
      const rings = 7,
        across = 14
      const p = (a, b) => {
        const t = (a / rings) * Math.PI,
          q = (b / across) * Math.PI * 2
        return [Math.sin(t) * Math.cos(q) * 0.21, 0.2 - Math.cos(t) * 0.19, -Math.sin(t) * Math.sin(q) * 0.21]
      }
      lens(() => {
        for (let i = 0; i < rings; i++)
          for (let j = 0; j < across; j++)
            pen.quad('lens', [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)].flat(), square, tint, lit)
      })
    } else if (kind === 'sconce') {
      pen.box('plain', 0, 0, 0, long, h, 0.03, 0x54595c, plain, 0.5, 63)
      lens(() => pen.box('lens', 0, 0.02, 0, long - 0.06, h - 0.04, 0.12, tint, plain, 0.5, 63))
    } else {
      // Exit sign, lettered on both sides
      const [a, b, c, d] = prints.exit,
        x = long / 2 - 0.01
      pen.box('plain', 0, h, 0, 0.05, 0.05, 0.03, 0x3c3f42, plain, 0.5)
      pen.box('plain', 0, 0, 0, long, h, 0.05, 0x0f0f10, plain, 0.5, 63)
      const face = [-x, 0.01, 0.027, x, 0.01, 0.027, x, h - 0.01, 0.027, -x, h - 0.01, 0.027]
      lens(() => {
        for (const s of sides)
          pen.from(0, 0, 0, s > 0 ? 0 : Math.PI, () =>
            pen.quad('sign', face, [a, b, c, b, c, d, a, d], [1, 1, 1], lit),
          )
      })
    }
  }
}
const square = [0, 0, 1, 0, 1, 1, 0, 1],
  lit = [0.5, plain, 1, 1]

// Every floor as a pen full of forms, with the four stairwells apart.
export function interior() {
  const floors = levels.map(() => new Pen()),
    shaft = new Pen()
  raise(floors, shaft)
  lay(floors, shaft)
  climb(shaft)
  frames(floors)
  partitions(floors)
  const props = levels.map(() => new Pen())
  furnish(props)
  closed(props[3])
  dress(floors)
  fit(floors, shaft)
  return { floors, props, shaft }
}
