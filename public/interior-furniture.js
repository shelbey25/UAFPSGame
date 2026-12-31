// The furniture catalogue: how each piece named in a plan is drawn, with everyday clutter on it.
import { KIND, ROW, ROWS, RUN, prints } from './interior-finishes.js'
import { sides } from './blueprint.js'
import { quarter, tone } from './interior-draw.js'
import { rng } from './random.js'

const { plain, wood, metal, print, cloth } = KIND
let random = rng(20241)
// Every building starts its own run of luck, so one never rearranges another.
export const shuffle = (seed) => (random = rng(seed))
export const luck = () => random()
export const pick = (list) => list[Math.floor(random() * list.length)]
// A run of books `len` long on a shelf at height y, facing the front. `room` is the clear height above.
export function volumes(pen, x, y, z, len, room = 0.285, deep = 0.18) {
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

// ---- Pieces ----------------------------------------------------------------------------------------------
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
export function oakChair(pen) {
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
export const left = (pen, x, z, facing, draw) =>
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
export function papers(pen, y, w, d) {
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

// Draw the furniture of a plan into the pens of its floors. `skip` picks what is drawn elsewhere, and `more` has
// pieces that only this building uses.
export function furnish({ furniture }, floors, skip = () => false, more = {}) {
  const catalogue = { ...pieces, ...more }
  for (const f of furniture) {
    const pen = floors[f.level]
    if (skip(f)) continue
    if (f.kind === 'shelf') range(pen, f)
    else
      for (let i = 0; i < f.n; i++) {
        pen.move(f.u, f.y, f.v, f.turn * quarter)
        pen.from((i - (f.n - 1) / 2) * f.w, 0, 0, 0, () => catalogue[f.kind](pen, { ...f, index: i }))
      }
  }
}
