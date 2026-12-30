// The library's outside walls, drawn from the same plan as the rooms, so every opening goes right through. The
// street side with its limestone arcade follows a photograph. Columns, gables and roofs are in special.js.
import * as T from './three.module.js'
import { ease, furniture, lamps, levels, openings, outdoors, panes, parts, piers, roof } from './gorgas.js'
import { KIND } from './gorgas-finishes.js'
import { buried, outside, panel, roomAt, upright } from './gorgas-rooms.js'

const sides = [-1, 1],
  thick = 0.36,
  inset = 0.2 // From the outer face of a wall to the glass
const limestone = 0xe5d7bd,
  sand = 0xcfc0a5,
  masonry = 0xf3d6be,
  sunless = [1.42, 1.05, 0.86], // The street side never sees the sun, so its brick starts out brighter.
  cream = 0xeee5cf,
  black = 0x1a1b1d
const quarter = Math.PI / 2,
  color = new T.Color()

// A spot on a wall as seen by someone facing it: x to the right, y up and d toward them.
export const facing = ({ along, n, at, out }) =>
  along === 'u' ? (x, y, d) => [at + out * x, y, n + out * d] : (x, y, d) => [n + out * d, y, at - out * x]
// Corners of a flat rectangle, and of the four faces inside a rectangular hole between two depths.
export const flat = (p, x0, x1, y0, y1, d) => [p(x0, y0, d), p(x1, y0, d), p(x1, y1, d), p(x0, y1, d)].flat()
export const rim = (p, x0, x1, y0, y1, d0, d1) => ({
  left: [p(x0, y0, d1), p(x0, y0, d0), p(x0, y1, d0), p(x0, y1, d1)].flat(),
  right: [p(x1, y0, d0), p(x1, y0, d1), p(x1, y1, d1), p(x1, y1, d0)].flat(),
  sill: [p(x0, y0, d1), p(x1, y0, d1), p(x1, y0, d0), p(x0, y0, d0)].flat(),
  head: [p(x0, y1, d0), p(x1, y1, d0), p(x1, y1, d1), p(x0, y1, d1)].flat(),
})
// Metres covered by each texture. special.js scales the brick once more.
const span = { brick: 3.6, ashlar: 4.96, concrete: 4.4 }
function face(b, type, c, uv, hex) {
  if (!b.parts.has(type)) b.parts.set(type, { pos: [], uv: [], rgb: [], normals: [], indices: [] })
  const part = b.parts.get(type),
    start = part.pos.length / 3,
    size = span[type] || 3
  const [ax, ay, az] = [c[6] - c[0], c[7] - c[1], c[8] - c[2]],
    [bx, by, bz] = [c[9] - c[3], c[10] - c[4], c[11] - c[5]]
  const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx],
    len = Math.hypot(...n) || 1
  if (Array.isArray(hex)) color.fromArray(hex)
  else color.set(hex)
  part.pos.push(...c)
  for (let i = 0; i < 4; i++) {
    part.uv.push(uv[i * 2] / size, uv[i * 2 + 1] / size)
    part.rgb.push(color.r, color.g, color.b)
    part.normals.push(n[0] / len, n[1] / len, n[2] / len)
  }
  part.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
}
// Texture coordinates that carry on from one piece of wall to the next
const upon = (c) => {
  const wide = Math.abs(c[3] - c[0]) + Math.abs(c[6] - c[0]) > 1e-4
  return [0, 1, 2, 3].flatMap((i) => [c[i * 3 + (wide ? 0 : 2)], c[i * 3 + 1]])
}
const level = (c) => [0, 1, 2, 3].flatMap((i) => [c[i * 3], c[i * 3 + 2]])

// ---- Walls -----------------------------------------------------------------------------------------------
const skins = { brick: ['brick', masonry], stone: ['ashlar', limestone], base: ['ashlar', sand] }
const exits = openings.filter((o) => skins[o.look])
const gaps = [
  ...panes
    .filter((p) => p.kind === 'sash')
    .map(({ along, n, at, w, y0, y1, out }) => {
      const mid = n + out * (inset - thick / 2)
      return { along, mid, at, half: w / 2 + ease, y0: y0 - ease, y1: y1 + ease }
    }),
  ...exits.map(({ along, n0, n1, at, w, y0, y1 }) => ({
    along,
    mid: (n0 + n1) / 2,
    at,
    half: w / 2,
    y0,
    y1,
  })),
]
const inGap = (u, y, v) =>
  gaps.some(({ along, mid, at, half, y0, y1 }) => {
    const [s, n] = along === 'u' ? [u, v] : [v, u]
    return Math.abs(n - mid) < thick / 2 && Math.abs(s - at) < half && y > y0 && y < y1
  })
function walls(b) {
  for (const p of parts) {
    const skin = skins[p.look]
    if (!skin) continue
    for (const [axis, out, n, from, to] of upright(p)) {
      const mid = (from + to) / 2,
        y = (p.y0 + p.y1) / 2,
        [u, v] = axis === 'u' ? [n + out * 0.04, mid] : [mid, n + out * 0.04]
      if (buried(u, y, v) || (p.level < 4 && roomAt(p.level, u, v)) || inGap(u, y, v)) continue
      const c = panel(axis, out, n, from, to, p.y0, p.y1),
        north = axis === 'v' && out < 0 && skin[0] === 'brick'
      face(b, skin[0], c, upon(c), north ? sunless : skin[1])
    }
  }
}

// ---- Windows: stone sill, wooden casing and reveals, the inner half drawn with the room behind it ---------
const paint = [0, 0xd6d0c3, 0xddd7ca, 0xd2cab9]
function sashes(b, floors) {
  for (const p of panes) {
    if (p.kind !== 'sash') continue
    const at = facing(p),
      { along, w, y0, y1, out } = p,
      [x, low, high] = [w / 2 + ease, y0 - ease, y1 + ease],
      [type, tone] = skins[p.look]
    const ring = (q, d, draw) => {
      draw(flat(q, -x, -w / 2, low, high, d))
      draw(flat(q, w / 2, x, low, high, d))
      draw(flat(q, -w / 2, w / 2, low, y0, d))
      draw(flat(q, -w / 2, w / 2, y1, high, d))
      Object.values(rim(q, -w / 2, w / 2, y0, y1, 0, d)).forEach(draw)
    }
    const { left, right, head } = rim(at, -x, x, low, high, 0.05, inset)
    for (const c of [left, right]) face(b, type, c, [0, low, 0.15, low, 0.15, high, 0, high], tone)
    face(b, type, head, level(head), tone)
    ring(at, 0.05, (c) => face(b, 'plain', c, upon(c), cream))
    const [u, y, v] = at(0, low - 0.045, 0.17),
      wide = 2 * x + 0.14
    b.box(u, y, v, along === 'u' ? wide : 0.25, 0.115, along === 'u' ? 0.25 : wide, limestone)
    if (p.level > 3) continue
    const pen = floors[p.level],
      here = (a, h, d) => [a, h, d],
      // Oak upstairs, painted on the street floor, in the entrance hall and in the classrooms
      room = roomAt(p.level, at(0, 0, -0.6)[0], at(0, 0, -0.6)[2])?.name,
      wood = p.level > 1 && room !== 'Entrance hall' && room !== 'Classrooms',
      hex = wood ? 0x8a5a33 : paint[p.level]
    const look = [wood ? 0.45 : 0.6, wood ? KIND.wood : KIND.plain, 1, 1],
      rgb = color.set(hex).toArray()
    pen.move(...at(0, 0, 0), along === 'u' ? (out > 0 ? Math.PI : 0) : -out * quarter)
    const inner = (c) => pen.quad('plain', c, upon(c), rgb, look)
    ring(here, 0.05, inner)
    const jambs = rim(here, -x, x, low, high, 0.05, thick - inset)
    for (const c of [jambs.left, jambs.right, jambs.head]) inner(c)
    // Sill board and a flat trim around the opening
    const kind = look[1],
      d = thick - inset
    pen.box('plain', 0, low - 0.022, (d + 0.13) / 2, 2 * x + 0.2, 0.034, d + 0.07, hex, kind, 0.4, 63)
    for (const s of sides)
      pen.box('plain', s * (x + 0.045), low, d + 0.011, 0.09, high - low + 0.09, 0.022, hex, kind, 0.5, 55)
    pen.box('plain', 0, high, d + 0.013, 2 * x, 0.09, 0.024, hex, kind, 0.5, 60)
    pen.box('plain', 0, low - 0.1, d + 0.01, 2 * x + 0.1, 0.08, 0.02, hex, kind, 0.5, 59)
  }
}

// ---- Doorways --------------------------------------------------------------------------------------------
function doorways(b, floors) {
  for (const o of exits) {
    const { along, n0, n1, at, w, y0, y1 } = o,
      out = along === 'u' ? (n0 < 0 ? -1 : 1) : Math.sign(n0),
      p = facing({ along, n: out > 0 ? n1 : n0, at, out })
    const { left, right, sill, head } = rim(p, -w / 2, w / 2, y0, y1, -thick, 0)
    for (const c of [left, right]) face(b, 'ashlar', c, [0, y0, thick, y0, thick, y1, 0, y1], limestone)
    face(b, 'plain', head, level(head), limestone)
    face(
      b,
      'plain',
      sill.map((q, i) => (i % 3 === 1 ? q + 0.006 : q)),
      level(sill),
      0x8f8674,
    )
    if (w > 5) continue // The glass doors on the street have a frame of their own.
    // A painted steel leaf stands open against the wall outside. The oak pair at the Quad opens inward.
    const steel = w < 2
    if (steel) {
      const [u, , v] = p(w + 0.06, 0, 0.055),
        size = (l, t) => (along === 'u' ? [l, t] : [t, l])
      const slab = (x, y, l, h, t, hex, type) => {
        const [q, , r] = p(w + 0.06 + x, 0, 0.055 + t / 2),
          [a, c] = size(l, t)
        b.box(q, y, r, a, h, c, hex, type)
      }
      const [a, c] = size(w - 0.06, 0.05)
      b.box(u, y0 + (y1 - y0) / 2, v, a, y1 - y0 - 0.06, c, 0x5c1f2b)
      slab(0, y0 + 1.6, 0.5, 0.75, 0.07, 0x3b4146, 'iron')
      slab(w / 2 - 0.2, y0 + 1.03, 0.05, 0.26, 0.13, 0x9a9387, 'iron')
      slab(0, y0 + 0.16, w - 0.12, 0.24, 0.06, 0x8b8579, 'iron')
    }
    // Trim on the room side
    const pen = floors[o.level],
      hex = steel ? 0x565c60 : 0x7d4c28,
      kind = steel ? KIND.plain : KIND.wood
    pen.move(...p(0, y0, -thick), along === 'u' ? (out > 0 ? Math.PI : 0) : -out * quarter)
    for (const s of sides)
      pen.box('plain', s * (w / 2 + 0.07), 0, 0.013, 0.14, y1 - y0 + 0.14, 0.026, hex, kind, 0.5)
    pen.box('plain', 0, y1 - y0, 0.013, w, 0.14, 0.026, hex, kind, 0.5, 63)
  }
}
// Cream frames of the glass doors under the arcade, with the middle pair propped open
function entrance(b, pen, wall) {
  const n = wall + 0.18,
    frame = 0xd9d0b8
  const bar = (u, y, v, w, h, d = 0.09) => b.box(u, y, v, w, h, d, frame)
  bar(0, 2.56, n, 6.24, 0.12, 0.12)
  for (const s of sides) {
    for (const u of [1.06, 2.06, 3.08]) bar(s * u, 1.25, n, u === 1.06 ? 0.05 : 0.07, 2.5, 0.12)
    for (const u of [1.56, 2.56]) {
      for (const t of sides) bar(s * u + t * 0.45, 1.3, n, 0.06, 2.4, 0.055)
      bar(s * u, 0.11, n, 0.96, 0.22, 0.06)
      bar(s * u, 2.45, n, 0.96, 0.1, 0.055)
      for (const t of sides) b.box(s * u, 1.05, n + t * 0.07, 0.8, 0.045, 0.03, 0x6f675a, 'iron')
    }
    // The open leaves stand inside, so they are lit like the hall.
    pen.move(s * 1.03, 0, wall + 0.86, quarter)
    for (const t of sides) pen.box('plain', t * 0.44, 0.02, 0, 0.06, 2.5, 0.055, frame, KIND.plain, 0.5, 63)
    pen.box('plain', 0, 0.02, 0, 0.9, 0.2, 0.056, frame, KIND.plain, 0.5, 63)
    pen.box('plain', 0, 2.42, 0, 0.9, 0.1, 0.055, frame, KIND.plain, 0.5, 63)
    for (const t of sides)
      pen.box('plain', 0, 1.03, t * 0.065, 0.8, 0.045, 0.03, 0x6f675a, KIND.metal, 0.4, 63)
  }
}

// ---- Street side -----------------------------------------------------------------------------------------
function street(b, pen) {
  const back = -26.7,
    wall = -23.2,
    shade = 0xb9c4d6 // Cool paint cancels the warm light that comes up from the ground.
  const stone = (...a) => b.box(...a, limestone, 'ashlar')
  // Band above the arcade, with a small moulding along the top
  b.box(0, 3.75, back - 0.03, 45.32, 1.2, 0.12, limestone)
  for (let i = -7; i <= 7; i++) b.box(i * 3.15, 3.75, back - 0.091, 0.014, 1.12, 0.004, 0x9d9078)
  b.box(0, 4.33, back - 0.07, 45.4, 0.09, 0.2, limestone)
  b.box(0, 3.21, back - 0.05, 45.36, 0.07, 0.17, limestone)
  const soffit = [-22.6, 3.15, back, 22.6, 3.15, back, 22.6, 3.15, wall, -22.6, 3.15, wall]
  face(b, 'plain', soffit, level(soffit), shade)
  for (const u of piers) {
    stone(u, 1.575, back + 0.31, 0.62, 3.15, 0.62)
    b.box(u, 0.13, back + 0.31, 0.7, 0.26, 0.7, limestone)
    b.box(u, 3.05, back + 0.31, 0.71, 0.1, 0.71, limestone)
    b.box(u, 3.03, (back + 0.62 + wall) / 2, 0.36, 0.24, wall - back - 0.62, 0xcdc3b0)
  }
  // Limestone foot of the brick wall behind, between the doors
  for (const s of sides)
    for (const [a, c] of [
      [3.3, 16.45],
      [17.85, 22.6],
    ])
      b.box(s * ((a + c) / 2), 0.25, wall - 0.03, c - a, 0.5, 0.06, sand)
  // Limestone bays climb from the band to the cornice, one over each window.
  for (let i = -3; i <= 3; i++) {
    const u = 6.3 * i
    for (const s of sides) stone(u + s * 1.18, 11.9, back - 0.03, 0.22, 15.1, 0.1)
    for (const [y0, y1] of [
      [7.72, 9.83],
      [13.17, 15.48],
    ]) {
      stone(u, (y0 + y1) / 2, back - 0.02, 2.14, y1 - y0, 0.06)
      b.box(u, (y0 + y1) / 2, back - 0.05, 1.68, y1 - y0 - 0.5, 0.05, sand)
      b.box(u, (y0 + y1) / 2, back - 0.06, 1.5, y1 - y0 - 0.68, 0.05, limestone)
    }
    stone(u, 19.14, back - 0.03, 2.58, 0.64, 0.1)
    b.box(u, 19.46, back - 0.06, 2.74, 0.12, 0.22, limestone)
  }
  // Downspouts, brackets and the notice board beside the doors
  for (const u of [-9.45, 9.45, -22.3, 22.3]) {
    const top = Math.abs(u) > 20 ? 14.1 : 21.7
    b.cyl(u, top / 2 + 0.05, back - 0.16, 0.13, top - 0.1, 0x33322e, 'iron')
    b.box(u, top + 0.05, back - 0.15, 0.32, 0.3, 0.24, 0x33322e, 'iron')
    for (let y = 1; y < top; y += 2.6) b.box(u, y, back - 0.11, 0.2, 0.05, 0.16, 0x33322e, 'iron')
  }
  b.box(-4.6, 1.62, wall - 0.05, 0.62, 0.86, 0.08, 0xc9c1ae)
  b.box(-4.6, 1.62, wall - 0.095, 0.5, 0.74, 0.02, 0xf2eee2)
  for (let i = 0; i < 6; i++)
    b.box(-4.62, 1.86 - i * 0.09, wall - 0.108, 0.34 - (i % 3) * 0.06, 0.018, 0.004, 0x5b5348)
  // Flush lights in the soffit
  for (const l of lamps.slice(outdoors)) {
    const [u0, u1, v0, v1, y0] = l.box
    b.box(l.u, 3.142, l.v, u1 - u0 + 0.1, 0.03, v1 - v0 + 0.1, 0x8f8778)
    pen.move(0, 0, 0)
    pen.piece = l.id
    pen.quad(
      'lens',
      [u0, y0 + 0.01, v0, u1, y0 + 0.01, v0, u1, y0 + 0.01, v1, u0, y0 + 0.01, v1],
      [0, 0, 1, 0, 1, 1, 0, 1],
      l.tint,
      [0.5, 0, 1, 1],
    )
    pen.piece = null
  }
  // Concrete walk from the doors out to the lamp posts
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++) {
      const [u0, u1, v0, v1] = [-23.4 + 7.8 * i, -15.6 + 7.8 * i, -31.4 + 4.1 * j, -27.3 + 4.1 * j]
      const c = [u0, 0.008, v1, u1, 0.008, v1, u1, 0.008, v0, u0, 0.008, v0]
      face(b, 'ashlar', c, level(c), 0x9c8a73)
    }
  b.box(0, 0.012, -31.44, 46.96, 0.05, 0.16, 0xd8cbb2)
  // Capstone Drive runs one way, to the west: two lanes, arrows and a stretch of block marks
  const paint = (points) => {
    const c = points.flatMap(([u, v]) => [u, 0.027, v])
    face(b, 'paint', c, level(c), 0xfff7df)
  }
  const bar = (u, v, w, d) =>
    paint([
      [u - w / 2, v + d / 2],
      [u + w / 2, v + d / 2],
      [u + w / 2, v - d / 2],
      [u - w / 2, v - d / 2],
    ])
  for (const v of [-39.95, -43, -46.05]) bar(0, v, 96, 0.11)
  for (const [u, v] of [
    [-5.6, -41.5],
    [-10.8, -44.5],
    [27, -41.5],
    [21.8, -44.5],
  ]) {
    bar(u + 0.7, v, 2.2, 0.17)
    paint([
      [u - 1.9, v],
      [u - 0.4, v + 0.42],
      [u - 0.4, v],
      [u - 0.4, v - 0.42],
    ])
  }
  for (const u of [4.6, 11.4])
    for (let i = 0; i < 5; i++) for (const s of sides) bar(u + i * 0.62, -41.5 + s * 0.4, 0.36, 0.62)
}
const things = {
  // Black slatted steel, facing the street
  bench(b, u, v) {
    for (let i = 0; i < 5; i++) b.box(u, 0.44, v - 0.22 + i * 0.105, 1.66, 0.022, 0.07, black, 'iron')
    for (let i = 0; i < 4; i++)
      b.box(u, 0.54 + i * 0.09, v + 0.24 + i * 0.016, 1.66, 0.06, 0.022, black, 'iron')
    for (const s of sides) {
      const x = u + s * 0.79
      for (const t of [-0.22, 0.2]) b.box(x, 0.22, v + t, 0.05, 0.44, 0.05, black, 'iron')
      b.box(x, 0.62, v + 0.24, 0.05, 0.44, 0.05, black, 'iron')
      b.box(x, 0.63, v - 0.02, 0.055, 0.04, 0.5, black, 'iron')
      b.box(x, 0.53, v - 0.22, 0.045, 0.2, 0.045, black, 'iron')
    }
  },
  bin(b, u, v) {
    b.cyl(u, 0.42, v, 0.56, 0.84, black, 'iron')
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2
      b.box(
        u + Math.cos(a) * 0.285,
        0.43,
        v + Math.sin(a) * 0.285,
        0.04,
        0.72,
        0.03,
        0x232528,
        'iron',
        quarter - a,
      )
    }
    b.cyl(u, 0.86, v, 0.62, 0.07, black, 'iron')
    b.cyl(u, 0.93, v, 0.44, 0.1, 0x0c0c0d, 'iron')
  },
  // Bent tube in the shape of a leaning triangle
  rack(b, u, v) {
    const pipe = (v0, y0, v1, y1) =>
      b.box(
        u,
        (y0 + y1) / 2,
        v + (v0 + v1) / 2,
        0.06,
        0.06,
        Math.hypot(v1 - v0, y1 - y0) + 0.05,
        black,
        'iron',
        0,
        -Math.atan2(y1 - y0, v1 - v0),
      )
    pipe(-0.72, 0.03, 0.1, 0.9)
    pipe(0.1, 0.9, 0.62, 0.36)
    pipe(0.62, 0.36, -0.72, 0.03)
    b.box(u, 0.02, v - 0.7, 0.2, 0.03, 0.2, black, 'iron')
  },
  post(b, u, v) {
    for (const [y, w, h] of [
      [0.09, 0.46, 0.18],
      [0.27, 0.34, 0.2],
      [0.45, 0.25, 0.18],
      [0.6, 0.18, 0.14],
      [2.05, 0.1, 2.9],
      [3.46, 0.17, 0.09],
      [3.6, 0.13, 0.22],
    ])
      b.cyl(u, y, v, w, h, black, 'iron')
    b.cyl(u, 3.74, v, 0.24, 0.06, black, 'iron')
    b.cyl(u, 4.0, v, 0.21, 0.46, 0xffe9bf, 'lamp')
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * quarter
      b.box(u + Math.cos(a) * 0.12, 4.0, v + Math.sin(a) * 0.12, 0.022, 0.5, 0.022, black, 'iron')
    }
    b.cyl(u, 4.29, v, 0.36, 0.05, black, 'iron')
    b.cyl(u, 4.38, v, 0.24, 0.14, black, 'iron')
    b.cyl(u, 4.5, v, 0.08, 0.12, black, 'iron')
  },
}

// Everything outdoors goes into the landmark's own batch, everything indoors into the pens of its floor.
export function shell(b, floors) {
  walls(b)
  sashes(b, floors)
  doorways(b, floors)
  entrance(b, floors[1], -23.2)
  street(b, floors[1])
  for (const f of furniture) if (outside(f)) things[f.kind](b, f.u, f.v)
  // Flat roofs around the upper stacks
  const top = [
    -23.1,
    roof + 0.01,
    15.4,
    23.1,
    roof + 0.01,
    15.4,
    23.1,
    roof + 0.01,
    -26.4,
    -23.1,
    roof + 0.01,
    -26.4,
  ]
  face(b, 'plain', top, level(top), 0x7d766a)
}
// One mesh of plain boxes casts every shadow of the building, inside and out. It is only drawn into the shadow
// map, where it is far cheaper than the detailed rooms.
export function caster(group) {
  const loose = new Set(['seat', 'tread', 'kick', 'rail']),
    boxes = parts.filter((p) => !loose.has(p.look)),
    at = new Float32Array(boxes.length * 24),
    index = new Uint32Array(boxes.length * 36)
  const faces = [
    1, 5, 7, 1, 7, 3, 0, 2, 6, 0, 6, 4, 2, 3, 7, 2, 7, 6, 0, 4, 5, 0, 5, 1, 4, 6, 7, 4, 7, 5, 0, 1, 3, 0, 3,
    2,
  ]
  boxes.forEach(({ u0, u1, v0, v1, y0, y1 }, i) => {
    for (let c = 0; c < 8; c++) at.set([c & 4 ? u1 : u0, c & 2 ? y1 : y0, c & 1 ? v1 : v0], (i * 8 + c) * 3)
    index.set(
      faces.map((f) => i * 8 + f),
      i * 36,
    )
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(at, 3))
  g.setIndex(new T.BufferAttribute(index, 1))
  g.computeBoundingSphere()
  g.setDrawRange(0, 0)
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial())
  mesh.castShadow = true
  mesh.onBeforeShadow = () => g.setDrawRange(0, Infinity)
  mesh.onAfterShadow = () => g.setDrawRange(0, 0)
  group.add(mesh)
}
