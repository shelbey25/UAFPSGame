// What only Gorgas Library has outside: its stone and paint, the doors, and the street side with its limestone
// arcade, which follows a photograph. Columns, gables and roofs are in special.js.
import { sides } from './blueprint.js'
import { furniture, lamps, outdoors, piers, roof } from './gorgas.js'
import { KIND } from './interior-finishes.js'
import { quarter } from './interior-draw.js'
import { outside } from './gorgas-rooms.js'
import { face, level } from './interior-shell.js'

const limestone = 0xe5d7bd,
  sand = 0xcfc0a5,
  masonry = 0xf3d6be,
  sunless = [1.42, 1.05, 0.86], // The street side never sees the sun, so its brick starts out brighter.
  black = 0x1a1b1d
const painted = [0, 0xd6d0c3, 0xddd7ca, 0xd2cab9]
export const facade = {
  skins: { brick: ['brick', masonry], stone: ['ashlar', limestone], base: ['ashlar', sand] },
  tone: (type, axis, out) => axis === 'v' && out < 0 && type === 'brick' && sunless,
  casement: 0xeee5cf,
  sill: limestone,
  bars: { outside: 0xe9e0ca, inside: (level) => (level > 1 ? 0xb9a98c : 0xd6d0c3) },
  // Oak upstairs, painted on the street floor, in the entrance hall and in the classrooms
  trim: ({ level }, room) =>
    level > 1 && room !== 'Entrance hall' && room !== 'Classrooms'
      ? [0x8a5a33, KIND.wood]
      : [painted[level], KIND.plain],
  leaf(b, { along, w, y0, y1 }, p) {
    if (w > 5) return null // The glass doors on the street have a frame of their own.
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
    return steel ? [0x565c60, KIND.plain] : [0x7d4c28, KIND.wood]
  },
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
export function shell(b, floors, { walls, sashes, doorways }) {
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
