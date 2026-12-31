// Furniture for a house people live in: sitting rooms, a dining hall with its kitchen, bedrooms, bathrooms, a laundry
// and a chapter room. Each piece stands at the origin and faces +z, like those in interior-furniture.js.
import { sides } from './blueprint.js'
import { quarter, tone } from './interior-draw.js'
import { KIND } from './interior-finishes.js'
import { left, luck, papers, pick, volumes } from './interior-furniture.js'
import { turned } from './interior-lamps.js'

const { plain, wood, metal, cloth } = KIND
const ivory = 0xd8d0c0,
  walnut = 0x3a261a,
  steel = 0xaab0b3,
  enamel = 0xe4e4df,
  brass = 0xb48a3c,
  cardinal = 0x7d1a2d,
  square = [0, 0, 1, 0, 1, 1, 0, 1]
const soft = (pen, x, y, z, w, h, d, hex, rough = 0.88) =>
  pen.box('plain', x, y, z, w, h, d, hex, cloth, rough, 63)
const legs = (pen, x, z, h, hex, thick = 0.04, kind = wood) => {
  for (const s of sides)
    for (const q of sides) pen.box('plain', s * x, 0, q * z, thick, h, thick, hex, kind, 0.45)
}
// An upright oval, such as the back of a dining chair: a frame around a padded middle
function medallion(pen, x, y, z, a, b, frame, pad, stripes) {
  const n = 16,
    at = (i, r, d) => {
      const t = (i / n) * Math.PI * 2
      return [x + Math.cos(t) * a * r, y + Math.sin(t) * b * r, z + d]
    }
  const look = [0.4, wood, 1, 1]
  for (let i = 0; i < n; i++) {
    for (const s of sides) {
      const [p, q] = s > 0 ? [i, i + 1] : [i + 1, i]
      pen.quad(
        'plain',
        [at(p, 0.84, s * 0.02), at(p, 1, s * 0.02), at(q, 1, s * 0.02), at(q, 0.84, s * 0.02)].flat(),
        square,
        tone(frame),
        look,
      )
      const hex = stripes ? (Math.floor((i % 8) / 2) % 2 ? 0x8f8a80 : pad) : pad
      pen.quad(
        'plain',
        [
          x,
          y,
          z + s * 0.018,
          ...at(p, 0.84, s * 0.014),
          ...at(q, 0.84, s * 0.014),
          ...at(q, 0.84, s * 0.014),
        ],
        square,
        tone(hex),
        [0.5, cloth, 1, 1],
      )
    }
    pen.quad(
      'plain',
      [at(i, 1, 0.02), at(i, 1, -0.02), at(i + 1, 1, -0.02), at(i + 1, 1, 0.02)].flat(),
      square,
      tone(frame),
      look,
    )
  }
}
// Oval backs in dark wood with pale leather. Some of the backs are striped, and a few chairs are high and tan.
function diningChair(pen) {
  const kind = luck()
  if (kind > 0.86) {
    soft(pen, 0, 0.36, 0, 0.48, 0.13, 0.46, 0xc4b08d)
    soft(pen, 0, 0.42, -0.23, 0.48, 0.66, 0.08, 0xc4b08d)
    legs(pen, 0.2, 0.19, 0.37, walnut)
    return
  }
  soft(pen, 0, 0.42, 0.01, 0.46, 0.07, 0.44, ivory, 0.55)
  pen.box('plain', 0, 0.37, 0.01, 0.48, 0.05, 0.46, walnut, wood, 0.4)
  for (const s of sides) {
    pen.box('plain', s * 0.2, 0, 0.2, 0.038, 0.38, 0.038, walnut, wood, 0.4)
    pen.bar('plain', [s * 0.2, 0, -0.26], [s * 0.2, 0.4, -0.2], 0.042, walnut, wood, 0.4, 4)
    pen.bar('plain', [s * 0.16, 0.4, -0.21], [s * 0.12, 0.56, -0.23], 0.034, walnut, wood, 0.4, 4)
  }
  medallion(pen, 0, 0.75, -0.235, 0.245, 0.225, walnut, ivory, kind > 0.6)
}
const cushion = (pen, x, y, z, size, hex, lean = -0.3) => {
  const [c, s] = [Math.cos(lean), Math.sin(lean)],
    h = size / 2
  // Tilted back against whatever is behind it
  const spot = (a, b, d) => [x + a, y + h + b * c - d * s, z + b * s + d * c]
  const mid = 0.07
  for (const [d, flip] of [
    [mid, false],
    [-mid, true],
  ])
    for (let i = 0; i < 4; i++) {
      const corner = [
          [-h, -h],
          [h, -h],
          [h, h],
          [-h, h],
        ],
        [p, q] = [corner[i], corner[(i + 1) % 4]],
        list = [spot(0, 0, d), spot(...p, 0), spot(...q, 0), spot(...q, 0)]
      pen.quad('plain', (flip ? [list[0], list[2], list[1], list[1]] : list).flat(), square, tone(hex), [
        0.92,
        cloth,
        1,
        1,
      ])
    }
}
function flowers(pen, x, y, z, hex = 0xb01f33) {
  turned(
    pen,
    'plain',
    [
      [0.04, 0],
      [0.065, 0.06],
      [0.05, 0.17],
      [0.036, 0.2],
      [0.046, 0.23],
    ],
    0xdfe3e2,
    [0.15, plain, 1, 1],
    10,
    [x, y, z],
  )
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.03 + (i / 9) * 0.1,
      [u, v, w] = [x + Math.cos(a) * r, y + 0.38 - r * 0.7 + luck() * 0.04, z + Math.sin(a) * r]
    pen.bar('plain', [x, y + 0.2, z], [u, v, w], 0.008, 0x3d5a2d, plain, 0.8, 3)
    turned(
      pen,
      'plain',
      [
        [0.008, 0],
        [0.034, 0.018],
        [0.03, 0.044],
        [0.004, 0.05],
      ],
      hex,
      [0.75, cloth, 1, 1],
      7,
      [u, v - 0.01, w],
    )
  }
  for (let i = 0; i < 6; i++)
    pen.from(x, y + 0.22, z, i * 1.05, () =>
      pen.quad(
        'plain',
        [-0.03, 0, 0.03, 0.03, 0, 0.03, 0.012, 0.07, 0.15, -0.012, 0.07, 0.15],
        square,
        tone(0x44622f),
        [0.85, plain, 1, 1],
      ),
    )
}
// Drawers with round knobs, on a front that is `w` wide
const drawers = (pen, w, y0, h, z, rows, columns, hex, knob = brass) => {
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const [a, b] = [w / columns, h / rows],
        x = (i - (columns - 1) / 2) * a
      pen.box('plain', x, y0 + j * b + 0.012, z, a - 0.024, b - 0.024, 0.016, hex, plain, 0.45, 16)
      for (const s of a > 0.7 ? sides : [0])
        pen.box(
          'plain',
          x + s * a * 0.27,
          y0 + (j + 0.5) * b - 0.012,
          z + 0.016,
          0.03,
          0.024,
          0.02,
          knob,
          metal,
          0.35,
          55,
        )
    }
}

export const household = {
  // ---- Sitting rooms -------------------------------------------------------------------------------------
  wing(pen) {
    const hex = 0xddd6c7
    legs(pen, 0.31, 0.3, 0.2, 0xb7a891)
    soft(pen, 0, 0.19, 0, 0.72, 0.14, 0.7, hex)
    soft(pen, 0, 0.33, 0.05, 0.54, 0.13, 0.6, 0xe3ddd0)
    soft(pen, 0, 0.33, -0.31, 0.7, 0.83, 0.12, hex)
    for (const s of sides) {
      soft(pen, s * 0.33, 0.33, 0.04, 0.1, 0.28, 0.6, hex)
      soft(pen, s * 0.35, 0.6, -0.17, 0.07, 0.52, 0.28, hex)
      pen.box('plain', s * 0.395, 0.2, 0.02, 0.012, 0.42, 0.66, 0xb7a891, wood, 0.5)
    }
    soft(pen, 0, 0.47, -0.17, 0.46, 0.2, 0.12, 0xcfc2ab)
  },
  settee(pen, { pale, red }) {
    const hex = red ? cardinal : 0xd3c9b8,
      w = 2.2
    legs(pen, w / 2 - 0.12, 0.34, 0.14, walnut, 0.05)
    soft(pen, 0, 0.13, 0.02, w - 0.06, 0.2, 0.82, hex)
    soft(pen, 0, 0.3, -0.35, w, 0.54, 0.18, hex)
    for (const s of sides) {
      soft(pen, s * (w / 2 - 0.09), 0.13, 0.04, 0.18, 0.5, 0.84, hex)
      soft(
        pen,
        s * (w - 0.36) * 0.25,
        0.33,
        0.1,
        (w - 0.38) / 2 - 0.012,
        0.13,
        0.66,
        red ? 0x8a2135 : 0xddd5c6,
      )
    }
    if (pale || red)
      // Buttons draw the back into a grid of tufts.
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 9 - (j % 2); i++)
          pen.box(
            'plain',
            (i - (8 - (j % 2)) / 2) * 0.21,
            0.5 + j * 0.12,
            -0.259,
            0.02,
            0.02,
            0.012,
            red ? 0x55101e : 0xa3967f,
            cloth,
            0.8,
            16,
          )
    for (const [x, tint] of red
      ? [
          [-0.72, 0xd9cdb8],
          [0.7, 0xc49a55],
        ]
      : [
          [-0.74, 0xb9bcbb],
          [-0.42, 0xc9c1b2],
          [0.74, 0xb9bcbb],
        ])
      cushion(pen, x, 0.45, -0.16, 0.4, tint)
  },
  // An open armchair with a carved frame and a woven seat
  armchair(pen) {
    const frame = 0x9c8a72,
      seat = pick([0xa49b8e, 0xb1a78f, 0x8d9aa0])
    soft(pen, 0, 0.36, 0.02, 0.56, 0.12, 0.54, seat)
    pen.box('plain', 0, 0.3, 0.02, 0.62, 0.07, 0.6, frame, wood, 0.5)
    medallion(pen, 0, 0.72, -0.28, 0.27, 0.24, frame, seat)
    for (const s of sides) {
      pen.bar('plain', [s * 0.27, 0, 0.27], [s * 0.28, 0.31, 0.28], 0.045, frame, wood, 0.5, 5)
      pen.bar('plain', [s * 0.25, 0, -0.32], [s * 0.26, 0.34, -0.25], 0.045, frame, wood, 0.5, 5)
      pen.bar('plain', [s * 0.24, 0.62, -0.28], [s * 0.33, 0.61, 0.1], 0.045, frame, wood, 0.5, 5)
      pen.bar('plain', [s * 0.33, 0.61, 0.1], [s * 0.3, 0.34, 0.2], 0.045, frame, wood, 0.5, 5)
    }
  },
  // Clear acrylic: only its edges and what lies on the lower shelf can be seen.
  crystalTable(pen) {
    const edge = 0xdfe4e2,
      [w, d] = [1.5, 1.1]
    for (const y of [0.11, 0.415]) {
      for (const s of sides) {
        pen.box('plain', 0, y, s * (d / 2 - 0.008), w, 0.026, 0.016, edge, plain, 0.12, 63)
        pen.box('plain', s * (w / 2 - 0.008), y, 0, 0.016, 0.026, d, edge, plain, 0.12, 63)
      }
    }
    for (const s of sides)
      for (const q of sides)
        pen.box('plain', s * (w / 2 - 0.05), 0, q * (d / 2 - 0.05), 0.022, 0.42, 0.022, edge, plain, 0.12)
    pen.box('plain', 0, 0.112, 0, w - 0.2, 0.012, d - 0.2, 0xa6957a, wood, 0.6, 5)
    for (let i = 0; i < 5; i++)
      pen.box(
        'plain',
        (i - 2) * 0.24,
        0.124,
        0,
        0.12,
        0.006,
        d - 0.34,
        i % 2 ? 0x7e6b52 : 0xc3b498,
        wood,
        0.6,
      )
    // Candles among greens, and a couple of large books
    for (const [x, h] of [
      [-0.05, 0.2],
      [0.07, 0.15],
      [0.01, 0.11],
    ])
      pen.drum('plain', x, 0.441, x * 1.4, 0.032, h, 0xeee7d6, plain, 0.6, 0.032, 10)
    for (let i = 0; i < 14; i++)
      pen.from(0.01, 0.445, 0, i * 0.45, () =>
        pen.quad(
          'plain',
          [
            -0.03,
            0,
            0.06,
            0.03,
            0,
            0.06,
            0.012,
            0.05 + (i % 3) * 0.02,
            0.2,
            -0.012,
            0.05 + (i % 3) * 0.02,
            0.2,
          ],
          square,
          tone(i % 2 ? 0x55743a : 0x3f5c2e),
          [0.8, plain, 1, 1],
        ),
      )
    for (const [i, hex] of [0xd9d2c4, 0x7b1428].entries())
      pen.from(0.46, 0.441 + i * 0.03, 0.1, 0.2 - i * 0.3, () =>
        pen.box('plain', 0, 0, 0, 0.3 - i * 0.05, 0.03, 0.22, hex, cloth, 0.6),
      )
  },
  stool(pen) {
    soft(pen, 0, 0.3, 0, 1.4, 0.15, 0.48, 0x8f9495)
    pen.box('plain', 0, 0.27, 0, 1.36, 0.035, 0.44, 0x9c8a72, wood, 0.5)
    legs(pen, 0.62, 0.18, 0.28, 0x9c8a72)
  },
  lampTable(pen, { bare }) {
    turned(
      pen,
      'plain',
      [
        [0.2, 0],
        [0.2, 0.03],
        [0.04, 0.07],
        [0.03, 0.32],
        [0.05, 0.4],
        [0.03, 0.62],
        [0.12, 0.645],
      ],
      walnut,
      [0.4, wood, 1, 1],
      12,
    )
    pen.drum('plain', 0, 0.645, 0, 0.27, 0.03, 0x4a3122, wood, 0.35, 0.27, 20)
    if (bare) flowers(pen, 0.02, 0.675, 0, 0xd9a9ad)
    else pen.box('plain', 0.13, 0.675, 0.12, 0.13, 0.02, 0.18, 0x34506b, cloth, 0.6)
  },
  console(pen, { roses }) {
    pen.box('plain', 0, 0.82, 0, 1.5, 0.035, 0.42, 0x4a3122, wood, 0.32, 63)
    pen.box('plain', 0, 0.7, 0, 1.4, 0.12, 0.36, 0x432b1d, wood, 0.4)
    pen.box('plain', 0, 0.14, 0, 1.36, 0.025, 0.34, 0x4a3122, wood, 0.4, 63)
    legs(pen, 0.67, 0.15, 0.72, 0x432b1d, 0.05)
    drawers(pen, 1.3, 0.715, 0.09, 0.18, 1, 2, 0x4f3525)
    if (roses) flowers(pen, 0, 0.855, 0)
    else {
      turned(
        pen,
        'plain',
        [
          [0.05, 0],
          [0.14, 0.05],
          [0.17, 0.1],
          [0.16, 0.1],
          [0.05, 0.03],
        ],
        0x7f97a5,
        [0.2, plain, 1, 1],
        16,
        [0, 0.855, 0],
      )
      for (let i = 0; i < 3; i++)
        pen.box(
          'plain',
          0.5,
          0.855 + i * 0.03,
          0,
          0.24 - i * 0.02,
          0.03,
          0.17,
          [0x7b1428, 0xd9d2c4, 0x2f4a5c][i],
          cloth,
          0.6,
        )
    }
    for (const x of [-0.55, -0.42])
      turned(
        pen,
        'plain',
        [
          [0.045, 0],
          [0.012, 0.03],
          [0.012, 0.2],
          [0.03, 0.22],
          [0.012, 0.22],
          [0.012, 0.4],
        ],
        brass,
        [0.35, metal, 1, 1],
        9,
        [x, 0.855, 0.02],
      )
  },
  // Fireplace with a carved surround and a mirror above
  mantel(pen) {
    const stone = 0xd9d5cb,
      paint = 0xd3d1ca
    pen.box('plain', 0, 0, -0.06, 2.1, 3.2, 0.3, paint, plain, 0.6)
    pen.box('plain', 0, 0, 0.1, 1.06, 0.86, 0.02, 0x0d0b0a, plain, 0.9, 16)
    for (const s of sides) {
      pen.box('plain', s * 0.62, 0, 0.11, 0.18, 0.92, 0.05, stone, plain, 0.35)
      pen.box('plain', s * 0.82, 0, 0.13, 0.24, 1.2, 0.1, 0xe2dfd7, plain, 0.5)
      pen.box('plain', s * 0.82, 0.1, 0.182, 0.13, 0.94, 0.012, 0xcfccc3, plain, 0.5, 16)
      pen.box('plain', s * 0.82, 0, 0.14, 0.28, 0.14, 0.13, 0xe2dfd7, plain, 0.5)
    }
    pen.box('plain', 0, 0.86, 0.11, 1.42, 0.14, 0.05, stone, plain, 0.35)
    pen.box('plain', 0, 1.0, 0.13, 1.9, 0.2, 0.1, 0xe2dfd7, plain, 0.5)
    for (let i = -8; i <= 8; i++)
      pen.box('plain', i * 0.1, 1.15, 0.185, 0.055, 0.045, 0.02, 0xe2dfd7, plain, 0.5, 63)
    pen.box('plain', 0, 1.2, 0.1, 2.06, 0.05, 0.22, 0xe2dfd7, plain, 0.45, 63)
    // Birch logs
    for (const [x, y, a] of [
      [-0.12, 0.05, 0.2],
      [0.1, 0.06, -0.15],
      [0, 0.15, 0.04],
    ])
      pen.bar(
        'plain',
        [x - 0.24, y, 0.13 - a * 0.1],
        [x + 0.24, y + 0.02, 0.13 + a * 0.1],
        0.09,
        0xc7bfb0,
        cloth,
        0.9,
        7,
      )
    // Mirror in a gilt frame
    pen.box('plain', 0, 1.46, 0.1, 1.1, 1.36, 0.03, 0xa98444, metal, 0.4)
    pen.box('plain', 0, 1.54, 0.12, 0.94, 1.2, 0.014, 0x8e979b, metal, 0.08, 16)
    for (const s of sides) flowers(pen, s * 0.74, 1.25, 0.12, s > 0 ? 0xe8e2d6 : 0xb01f33)
  },
  // Glazed doors above, panels below, and a shallow arch on top
  cabinet(pen) {
    const paint = 0xd3d1ca,
      w = 1.7
    pen.box('plain', 0, 0, 0, w, 0.78, 0.46, paint, plain, 0.55)
    pen.box('plain', 0, 0.78, 0, w + 0.04, 0.04, 0.5, paint, plain, 0.5, 63)
    pen.box('plain', 0, 0.82, -0.04, w, 1.42, 0.38, paint, plain, 0.55)
    for (const s of sides) {
      const x = s * 0.41
      pen.box('plain', x, 0.12, 0.232, 0.7, 0.56, 0.012, 0xc3c1ba, plain, 0.55, 16)
      pen.box('plain', x, 0.9, 0.152, 0.68, 1.26, 0.008, 0x4a5359, plain, 0.12, 16)
      for (let j = 0; j < 3; j++) {
        pen.box('plain', x, 1.2 + j * 0.31, 0.158, 0.66, 0.014, 0.01, 0x7d7a72, plain, 0.5, 16)
        for (let i = 0; i < 4; i++)
          pen.drum(
            'plain',
            x - 0.24 + i * 0.16,
            0.91 + j * 0.31,
            0.162,
            0.035,
            0.08 + luck() * 0.1,
            pick([0xe6e4dc, 0xcfd6d6, 0xb9a77c, 0xe6e4dc, 0x8d2438]),
            plain,
            0.25,
            0.045,
            7,
          )
      }
      // Two rows of interlaced ovals in the glass
      for (const q of sides) pen.box('plain', x + q * 0.33, 0.88, 0.17, 0.04, 1.3, 0.03, paint, plain, 0.5)
      for (const y of [1.22, 1.84])
        for (const q of [-1, 0, 1])
          for (let i = 0; i < 14; i++) {
            const [a, b] = [i, i + 1].map((j) => (j / 14) * Math.PI * 2),
              spot = (t) => [
                Math.min(x + 0.32, Math.max(x - 0.32, x + q * 0.16 + Math.cos(t) * 0.16)),
                y + Math.sin(t) * 0.31,
                0.172,
              ]
            pen.bar('plain', spot(a), spot(b), 0.013, paint, plain, 0.5, 3)
          }
      for (const y of [0.88, 2.14]) pen.box('plain', x, y, 0.17, 0.7, 0.04, 0.03, paint, plain, 0.5, 63)
    }
    const n = 12
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((j) => (j / n - 0.5) * w),
        rise = (x) => 2.24 + 0.26 * Math.cos((x / w) * Math.PI)
      const [p, q] = [rise(a), rise(b)]
      pen.quad('plain', [a, 2.24, 0.15, b, 2.24, 0.15, b, q, 0.15, a, p, 0.15], square, tone(paint), [
        0.55,
        plain,
        1,
        1,
      ])
      pen.quad('plain', [a, p, 0.19, b, q, 0.19, b, q, -0.22, a, p, -0.22], square, tone(paint), [
        0.55,
        plain,
        1,
        1,
      ])
      pen.quad(
        'plain',
        [a, p - 0.05, 0.19, b, q - 0.05, 0.19, b, q, 0.19, a, p, 0.19],
        square,
        tone(0xdedcd5),
        [0.55, plain, 1, 1],
      )
    }
  },
  bookcase(pen) {
    const paint = 0x4a3324
    pen.box('plain', 0, 0, -0.165, 1.2, 2.3, 0.02, 0x2c1d14, wood, 0.6)
    for (const s of sides) pen.box('plain', s * 0.585, 0, 0, 0.03, 2.3, 0.34, paint, wood, 0.45)
    pen.box('plain', 0, 2.27, 0, 1.22, 0.05, 0.37, paint, wood, 0.45, 63)
    pen.box('plain', 0, 0, 0, 1.14, 0.1, 0.32, paint, wood, 0.5)
    for (let r = 0; r < 6; r++) {
      const y = 0.1 + r * 0.362
      pen.box('plain', 0, y - 0.02, 0, 1.14, 0.024, 0.32, paint, wood, 0.45, 28)
      const fill = luck() < 0.65 ? 1.12 : 0.3 + luck() * 0.5
      volumes(pen, -0.56, y + 0.004, 0.12, fill, 0.29, 0.2)
      if (fill > 1) continue
      const x = -0.56 + fill + 0.2
      if (luck() < 0.5)
        turned(
          pen,
          'plain',
          [
            [0.04, 0],
            [0.075, 0.08],
            [0.03, 0.2],
            [0.045, 0.23],
          ],
          pick([0xd9d2c4, 0x7f97a5, 0xb8893f]),
          [0.3, plain, 1, 1],
          10,
          [x, y + 0.004, 0.02],
        )
      else
        for (let j = 0; j < 3; j++)
          pen.box(
            'plain',
            x,
            y + 0.004 + j * 0.032,
            0.02,
            0.22,
            0.031,
            0.17,
            pick([0x7b1428, 0x34506b, 0xcfc6b4]),
            cloth,
            0.6,
          )
    }
  },
  // A low cabinet with a television over it, or the pull-down screen of the chapter room
  screen(pen, { projector }) {
    if (projector) {
      pen.box('plain', 0, 2.36, -0.16, 2.9, 0.1, 0.1, 0xd9d9d4, plain, 0.5, 63)
      pen.box('plain', 0, 0.72, -0.2, 2.76, 1.68, 0.012, 0x0c0c0d, plain, 0.8, 16)
      pen.print('slide', 0, 1.57, -0.19, 2.6, 1.58, 0.62)
      pen.box('plain', 0, 0, 0, 2, 0.6, 0.42, 0x3a261a, wood, 0.45)
      return
    }
    pen.box('plain', 0, 0.06, 0, 2, 0.5, 0.42, 0x432b1d, wood, 0.42)
    pen.box('plain', 0, 0.56, 0, 2.04, 0.035, 0.44, 0x4f3525, wood, 0.35, 63)
    drawers(pen, 1.96, 0.1, 0.42, 0.21, 1, 4, 0x4f3525)
    pen.box('plain', 0, 1.0, -0.17, 1.5, 0.86, 0.05, 0x121315, plain, 0.3, 63)
    pen.print('slide', 0, 1.43, -0.143, 1.32, 0.8, 0.5)
  },
  // A fern in a tall planter
  fern(pen) {
    turned(
      pen,
      'plain',
      [
        [0.13, 0],
        [0.13, 0.04],
        [0.06, 0.1],
        [0.07, 0.42],
        [0.2, 0.62],
        [0.22, 0.72],
        [0.19, 0.72],
        [0.02, 0.68],
      ],
      0xcac3b5,
      [0.7, plain, 1, 1],
      14,
    )
    for (let i = 0; i < 26; i++)
      pen.from(0, 0.7, 0, i * 2.4, () => {
        const long = 0.24 + luck() * 0.22,
          lift = 0.3 + luck() * 0.36,
          hex = tone(pick([0x4c6e33, 0x3e5c2b, 0x5d8040]))
        const line = [
          [0, 0.02, 0],
          [0.045, lift * 0.75, long * 0.45],
          [0.035, lift * 0.9, long * 0.8],
          [0.004, lift * 0.55, long * 1.1],
        ]
        for (let j = 1; j < 4; j++) {
          const [[a, y, z], [b, y1, z1]] = [line[j - 1], line[j]]
          pen.quad('plain', [-a, y, z, a, y, z, b, y1, z1, -b, y1, z1], square, hex, [0.8, plain, 1, 1])
          pen.quad('plain', [a, y, z, -a, y, z, -b, y1, z1, b, y1, z1], square, hex, [0.8, plain, 1, 1])
        }
      })
  },

  // ---- Dining hall and kitchen ---------------------------------------------------------------------------
  // White tables for four, set in runs, with chairs down both sides
  banquet(pen) {
    pen.box('plain', 0, 0.715, 0, 1.88, 0.045, 1.04, 0xebe9e4, plain, 0.22, 63)
    pen.box('plain', 0, 0.68, 0, 1.76, 0.035, 0.92, 0x4a3a2e, wood, 0.5, 59)
    for (const s of sides) {
      pen.box('plain', s * 0.6, 0.03, 0, 0.09, 0.66, 0.09, walnut, wood, 0.4)
      pen.box('plain', s * 0.6, 0, 0, 0.1, 0.04, 0.74, walnut, wood, 0.4)
    }
    for (const q of sides)
      for (const x of [-0.47, 0.47]) {
        if (luck() < 0.95) left(pen, x, q * 0.74, q, () => diningChair(pen))
        if (luck() > 0.24) continue
        // A plate, a cup or a napkin someone left
        const [u, v] = [x + (luck() - 0.5) * 0.2, q * (0.2 + luck() * 0.12)]
        if (luck() < 0.5) {
          pen.drum('plain', u, 0.76, v, 0.09, 0.012, 0xf4f2ec, plain, 0.25, 0.125, 16)
          pen.box('plain', u + 0.18, 0.76, v, 0.02, 0.004, 0.18, 0xb9bdc0, metal, 0.3)
        } else
          pen.drum(
            'plain',
            u,
            0.76,
            v,
            0.032,
            0.11,
            pick([0xd9e3e4, 0x7b1428, 0xe8e2d2]),
            plain,
            0.25,
            0.04,
            10,
          )
      }
    if (luck() < 0.3) flowers(pen, 0, 0.76, 0, pick([0xb01f33, 0xe3c9c6, 0xe8e2d6]))
  },
  round(pen, { small }) {
    const r = small ? 0.72 : 0.84
    pen.drum('plain', 0, 0.72, 0, r, 0.035, small ? 0x4a3122 : 0xebe9e4, small ? wood : plain, 0.3, r, 28)
    pen.drum('plain', 0, 0.69, 0, r - 0.05, 0.03, walnut, wood, 0.5, r - 0.05, 28, false)
    turned(
      pen,
      'plain',
      [
        [0.32, 0],
        [0.32, 0.04],
        [0.07, 0.1],
        [0.05, 0.36],
        [0.08, 0.5],
        [0.05, 0.62],
        [0.2, 0.7],
      ],
      walnut,
      [0.4, wood, 1, 1],
      14,
    )
    flowers(pen, 0, 0.755, 0, pick([0xb01f33, 0xe3c9c6]))
    for (let i = 0; i < 4; i++)
      pen.from(0, 0, 0, (i + 0.5) * quarter, () => left(pen, 0, r + 0.22, 1, () => diningChair(pen)))
  },
  buffet(pen, { coffee, hot, index }) {
    pen.box('plain', 0, 0, 0, 1.6, 0.88, 0.68, hot ? 0xb3a68f : 0x4a3122, wood, 0.45)
    pen.box('plain', 0, 0.88, 0, 1.62, 0.05, 0.72, 0x34302c, plain, 0.18, 63)
    for (const x of [-0.53, 0, 0.53])
      pen.box('plain', x, 0.12, 0.342, 0.48, 0.66, 0.012, hot ? 0xa3967f : 0x553a29, wood, 0.5, 16)
    if (hot) {
      // Chafing dishes with rolled lids
      for (const x of [-0.42, 0.42]) {
        pen.box('plain', x, 0.93, 0, 0.62, 0.12, 0.42, steel, metal, 0.28)
        for (let i = 0; i < 6; i++) {
          const [a, b] = [i, i + 1].map((j) => (j / 6) * Math.PI),
            [y0, z0, y1, z1] = [
              Math.sin(a) * 0.17,
              Math.cos(a) * 0.21,
              Math.sin(b) * 0.17,
              Math.cos(b) * 0.21,
            ]
          pen.quad(
            'plain',
            [
              x - 0.31,
              1.05 + y0,
              z0,
              x + 0.31,
              1.05 + y0,
              z0,
              x + 0.31,
              1.05 + y1,
              z1,
              x - 0.31,
              1.05 + y1,
              z1,
            ],
            square,
            tone(steel),
            [0.22, metal, 1, 1],
          )
          for (const s of sides)
            pen.quad(
              'plain',
              [
                x + s * 0.31,
                1.05,
                0,
                x + s * 0.31,
                1.05 + (s > 0 ? y0 : y1),
                s > 0 ? z0 : z1,
                x + s * 0.31,
                1.05 + (s > 0 ? y1 : y0),
                s > 0 ? z1 : z0,
                x + s * 0.31,
                1.05,
                0,
              ],
              square,
              tone(steel),
              [0.3, metal, 1, 1],
            )
        }
        pen.box('plain', x, 1.13, 0.2, 0.2, 0.025, 0.05, 0x1b1c1e, plain, 0.4, 63)
      }
    } else if (coffee && index % 2 === 0) {
      for (const x of [-0.45, -0.08]) {
        pen.drum('plain', x, 0.93, 0, 0.13, 0.42, steel, metal, 0.25, 0.13, 16)
        pen.drum('plain', x, 1.35, 0, 0.13, 0.06, 0x1b1c1e, plain, 0.4, 0.05, 16)
        pen.box('plain', x, 0.99, 0.14, 0.04, 0.05, 0.06, 0x1b1c1e, plain, 0.4, 63)
      }
      for (let i = 0; i < 8; i++)
        pen.drum(
          'plain',
          0.28 + (i % 4) * 0.1,
          0.93,
          -0.1 + Math.floor(i / 4) * 0.12,
          0.034,
          0.2,
          0xf0ece2,
          plain,
          0.6,
          0.042,
          9,
        )
    } else {
      turned(
        pen,
        'plain',
        [
          [0.05, 0],
          [0.16, 0.04],
          [0.2, 0.1],
          [0.19, 0.1],
          [0.05, 0.03],
        ],
        0xd9d2c4,
        [0.3, plain, 1, 1],
        16,
        [-0.3, 0.93, 0],
      )
      for (let i = 0; i < 7; i++)
        turned(
          pen,
          'plain',
          [
            [0.01, 0],
            [0.036, 0.03],
            [0.03, 0.06],
            [0.006, 0.072],
          ],
          pick([0xa8231f, 0x7b9a3c, 0xd08a2c]),
          [0.4, plain, 1, 1],
          7,
          [-0.3 + Math.cos(i * 2.4) * 0.09, 0.99, Math.sin(i * 2.4) * 0.09],
        )
      flowers(pen, 0.4, 0.93, 0)
    }
  },
  bar(pen, { index }) {
    pen.box('plain', 0, 0, 0, 1, 1.02, 0.6, 0x3f5058, plain, 0.5, 51)
    pen.box('plain', 0, 1.02, 0, 1.02, 0.05, 0.74, 0xd9d5cb, plain, 0.16, 63)
    pen.box('plain', 0, 0, 0, 1.005, 0.1, 0.61, 0x1c1b1a, plain, 0.7, 51)
    for (const x of [-0.25, 0.25]) {
      pen.box('plain', x, 0.18, 0.302, 0.42, 0.74, 0.012, 0x4a5d66, plain, 0.5, 16)
      pen.box('plain', x, 0.25, 0.31, 0.32, 0.6, 0.008, 0x3a4a52, plain, 0.5, 16)
    }
    if (index === 0) {
      // Espresso machine with its cups on top
      pen.box('plain', 0, 1.07, -0.08, 0.66, 0.4, 0.42, steel, metal, 0.25, 63)
      pen.box('plain', 0, 1.16, 0.135, 0.54, 0.16, 0.02, 0x1c1d1f, plain, 0.4)
      for (const x of [-0.15, 0.15])
        pen.bar('plain', [x, 1.32, 0.12], [x, 1.28, 0.24], 0.03, 0x141414, plain, 0.4)
      for (let i = 0; i < 6; i++)
        pen.drum('plain', -0.22 + i * 0.09, 1.47, -0.1, 0.034, 0.055, 0xf0ece2, plain, 0.4, 0.04, 8)
    } else if (index === 1) {
      pen.drum('plain', 0.1, 1.07, 0, 0.14, 0.02, 0xe9e5da, plain, 0.3, 0.17, 18)
      for (let i = 0; i < 7; i++)
        pen.drum(
          'plain',
          0.1 + Math.cos(i * 2.4) * 0.08,
          1.09 + (i > 4 ? 0.035 : 0),
          Math.sin(i * 2.4) * 0.08,
          0.035,
          0.035,
          pick([0xb67a3c, 0x7a4a24, 0xd1a05e]),
          plain,
          0.8,
          0.042,
          8,
        )
    } else flowers(pen, 0, 1.07, 0, 0xe3c9c6)
  },
  barstool(pen) {
    pen.drum('plain', 0, 0.68, 0, 0.18, 0.09, 0x4a3a30, cloth, 0.6, 0.19, 16)
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * quarter,
        [c, s] = [Math.cos(a), Math.sin(a)]
      pen.bar('plain', [c * 0.2, 0, s * 0.2], [c * 0.13, 0.69, s * 0.13], 0.03, 0x2a2622, metal, 0.4, 5)
      const [d, t] = [Math.cos(a + quarter), Math.sin(a + quarter)]
      pen.bar('plain', [c * 0.18, 0.24, s * 0.18], [d * 0.18, 0.24, t * 0.18], 0.02, 0x2a2622, metal, 0.4, 4)
    }
  },
  range(pen) {
    pen.box('plain', 0, 0.08, 0, 1.2, 0.82, 0.8, steel, metal, 0.32)
    pen.box('plain', 0, 0.9, 0, 1.2, 0.03, 0.82, 0x1a1a1b, plain, 0.5, 63)
    pen.box('plain', 0, 0.9, -0.39, 1.2, 0.5, 0.04, steel, metal, 0.3)
    pen.box('plain', 0, 0.14, 0.402, 1.06, 0.5, 0.014, 0x8f969a, metal, 0.3, 16)
    pen.box('plain', 0, 0.68, 0.43, 0.9, 0.03, 0.03, 0xc9cdd0, metal, 0.2, 63)
    for (let i = 0; i < 6; i++)
      pen.box('plain', -0.46 + i * 0.184, 0.78, 0.415, 0.05, 0.05, 0.03, 0x141414, plain, 0.4)
    for (const x of [-0.4, 0, 0.4])
      for (const z of [-0.18, 0.2]) pen.drum('plain', x, 0.93, z, 0.13, 0.018, 0x0d0d0d, metal, 0.5, 0.12, 12)
    if (luck() < 0.8) pen.drum('plain', 0.4, 0.95, -0.18, 0.15, 0.24, steel, metal, 0.28, 0.15, 16)
    // Hood
    pen.box('plain', 0, 2.05, -0.02, 1.2, 0.3, 0.9, steel, metal, 0.32, 63)
    pen.box('plain', 0, 2.35, -0.16, 1.2, 1.28, 0.56, 0x9aa1a5, metal, 0.35, 51)
  },
  steel(pen, { sink }) {
    pen.box('plain', 0, 0.87, 0, 1.5, 0.045, 0.8, steel, metal, 0.24, 63)
    pen.box('plain', 0, 0.24, 0, 1.4, 0.03, 0.7, 0x9aa1a5, metal, 0.35, 63)
    legs(pen, 0.7, 0.35, 0.87, 0x9aa1a5, 0.045, metal)
    if (sink) {
      pen.box('plain', 0, 0.6, 0, 0.9, 0.27, 0.56, 0x9aa1a5, metal, 0.3, 51)
      pen.box('plain', 0, 0.916, 0, 0.8, 0.003, 0.48, 0x4a4f52, metal, 0.3)
      pen.bar('plain', [0, 0.91, -0.34], [0, 1.26, -0.34], 0.03, 0xc3c8cb, metal, 0.2, 7)
      pen.bar('plain', [0, 1.26, -0.34], [0, 1.2, -0.06], 0.026, 0xc3c8cb, metal, 0.2, 7)
      return
    }
    for (let i = 0; i < 3; i++) {
      const x = -0.5 + i * 0.45 + luck() * 0.1
      if (luck() < 0.5) pen.box('plain', x, 0.915, luck() * 0.2 - 0.1, 0.32, 0.03, 0.22, 0xc9a878, wood, 0.6)
      else
        turned(
          pen,
          'plain',
          [
            [0.06, 0],
            [0.15, 0.07],
            [0.17, 0.12],
            [0.16, 0.12],
            [0.04, 0.02],
          ],
          0xc3c8cb,
          [0.22, metal, 1, 1],
          14,
          [x, 0.915, 0],
        )
    }
    for (const x of [-0.4, 0.3]) pen.drum('plain', x, 0.27, 0, 0.16, 0.2, 0x9aa1a5, metal, 0.3, 0.16, 14)
  },
  fridge(pen) {
    pen.box('plain', 0, 0.08, 0, 1.3, 1.95, 0.76, steel, metal, 0.3)
    pen.box('plain', 0, 0, -0.02, 1.2, 0.08, 0.66, 0x1b1c1e, plain, 0.7)
    for (const s of sides) {
      pen.box('plain', s * 0.325, 0.12, 0.385, 0.62, 1.74, 0.02, 0xb7bdc0, metal, 0.26, 55)
      pen.box('plain', s * 0.07, 0.85, 0.41, 0.03, 0.5, 0.05, 0xd6dadc, metal, 0.2, 63)
    }
    pen.box('plain', 0, 1.9, 0.386, 1.24, 0.1, 0.02, 0x222426, plain, 0.4)
  },
  // Glass front with rows of bottles
  cooler(pen) {
    pen.box('plain', 0, 0, -0.03, 0.9, 1.95, 0.7, 0x24272a, plain, 0.45)
    pen.box('plain', 0, 0.2, 0.322, 0.78, 1.45, 0.01, 0xc3ccd0, plain, 0.8, 16)
    for (let j = 0; j < 5; j++) {
      pen.box('plain', 0, 0.2 + j * 0.29, 0.34, 0.78, 0.014, 0.03, 0x8d9296, metal, 0.4)
      for (let i = 0; i < 8; i++)
        pen.drum(
          'plain',
          -0.33 + i * 0.094,
          0.216 + j * 0.29,
          0.345,
          0.032,
          0.19,
          [0xa8231f, 0x2f6a3c, 0x7a4a24, 0xd9d2c4, 0x33608f][(i + j * 3) % 5],
          plain,
          0.2,
          0.018,
          7,
        )
    }
    for (const s of sides) pen.box('plain', s * 0.42, 0.1, 0.37, 0.06, 1.65, 0.05, 0x1b1d20, plain, 0.4)
    for (const y of [0.1, 1.69]) pen.box('plain', 0, y, 0.37, 0.86, 0.06, 0.05, 0x1b1d20, plain, 0.4, 63)
    pen.box('plain', 0, 1.76, 0.33, 0.86, 0.16, 0.02, 0x9c1b32, plain, 0.4)
  },

  // ---- Bedrooms and bathrooms ----------------------------------------------------------------------------
  // Every bed has a set of colours: spread, blanket and pillows.
  bed(pen, { tones }) {
    const [spread, blanket, pillow] = [
      [0xe6dfd2, 0xc9a1a1, 0xd9b7b5],
      [0xdfe3e2, 0x8fa9b8, 0xb9cad3],
      [0xe9e2d3, 0xa9b494, 0xc9d0b7],
      [0xe3dccd, 0x8a2135, 0xc9939c],
      [0xe4ddd4, 0xb9a9c6, 0xd3c8da],
      [0xe6e0d2, 0xd1b06c, 0xe3cf9d],
      [0xdedad2, 0x5d7484, 0x9fb1ba],
      [0xe9e3d8, 0xc98f7a, 0xe0bba9],
    ][tones % 8]
    const frame = tones % 2 ? 0xe3ded2 : 0x5a3d29
    pen.box('plain', 0, 0.16, 0, 1.1, 0.16, 2.04, frame, wood, 0.5)
    legs(pen, 0.5, 0.96, 0.17, frame, 0.07)
    soft(pen, 0, 0.32, 0.01, 1.06, 0.22, 1.98, 0xe9e6de)
    soft(pen, 0, 0.38, 0.28, 1.14, 0.2, 1.46, spread)
    soft(pen, 0, 0.42, 0.66, 1.16, 0.175, 0.64, blanket)
    // Padded headboard
    soft(pen, 0, 0.2, -1.01, 1.14, 0.94, 0.07, tones % 3 ? 0xc9beab : blanket)
    for (const s of sides) cushion(pen, s * 0.26, 0.52, -0.8, 0.46, 0xefece4, -0.55)
    cushion(pen, 0, 0.55, -0.58, 0.36, pillow, -0.5)
    if (luck() < 0.35)
      turned(
        pen,
        'plain',
        [
          [0.02, 0],
          [0.07, 0.05],
          [0.05, 0.12],
          [0.06, 0.17],
          [0.05, 0.22],
          [0.01, 0.25],
        ],
        0xb08a62,
        [0.95, cloth, 1, 1],
        9,
        [0.24, 0.58, -0.42],
      )
  },
  desk(pen, { mirror }) {
    const paint = mirror ? 0xe4dfd4 : pick([0xe4dfd4, 0x6b4a30, 0xe4dfd4])
    const kind = paint === 0x6b4a30 ? wood : plain
    pen.box('plain', 0, 0.72, 0, 1.15, 0.035, 0.6, paint, kind, 0.4, 63)
    pen.box('plain', 0, 0.58, 0, 1.08, 0.14, 0.5, paint, kind, 0.5)
    drawers(pen, 1.06, 0.585, 0.13, 0.252, 1, 2, paint)
    for (const s of sides) {
      pen.box('plain', s * 0.52, 0, 0.22, 0.05, 0.6, 0.05, paint, kind, 0.5)
      pen.box('plain', s * 0.52, 0, -0.24, 0.05, 0.6, 0.05, paint, kind, 0.5)
    }
    if (mirror) {
      pen.box('plain', 0, 0.86, -0.27, 0.72, 0.9, 0.03, 0xe4dfd4, plain, 0.5)
      pen.box('plain', 0, 0.91, -0.252, 0.62, 0.8, 0.008, 0x929ca1, metal, 0.07, 16)
      // Bulbs all around it, unlit
      for (let i = 0; i < 4; i++)
        for (const s of sides)
          pen.drum('plain', s * 0.335, 0.98 + i * 0.2, -0.25, 0.016, 0.03, 0xf2ecdc, plain, 0.3, 0.02, 7)
      for (let i = 0; i < 5; i++)
        pen.drum(
          'plain',
          -0.4 + luck() * 0.8,
          0.755,
          0.02 + luck() * 0.16,
          0.014 + luck() * 0.014,
          0.05 + luck() * 0.09,
          pick([0xc9939c, 0xb8893f, 0xe9e4d8, 0x3a3d40]),
          plain,
          0.3,
          0.014,
          7,
        )
    } else {
      if (luck() < 0.6) {
        // A laptop, open
        const x = luck() * 0.3 - 0.15
        pen.box('plain', x, 0.756, 0.02, 0.33, 0.014, 0.23, 0x9ba0a4, metal, 0.35)
        pen.box('plain', x, 0.77, -0.1, 0.33, 0.21, 0.012, 0x2a2c2f, metal, 0.4)
        pen.print('screen' + Math.floor(luck() * 8), x, 0.878, -0.093, 0.31, 0.19, 0.55)
      } else papers(pen, 0.756, 0.7, 0.3)
      pen.drum(
        'plain',
        0.44,
        0.756,
        -0.16,
        0.034,
        0.1,
        pick([0xd9d2c4, 0x7f97a5, 0xc9939c]),
        plain,
        0.4,
        0.038,
        9,
      )
      if (luck() < 0.6) {
        // A picture board above the desk
        pen.box('plain', 0, 1.1, -0.285, 0.8, 0.55, 0.02, 0xc39a69, cloth, 0.9)
        for (let i = 0; i < 9; i++)
          pen.box(
            'plain',
            -0.3 + (i % 5) * 0.15 + luck() * 0.03,
            1.14 + Math.floor(i / 5) * 0.24,
            -0.273,
            0.1,
            0.14,
            0.004,
            pick([0xf3efe6, 0xe8b3b1, 0xa9c3cf, 0xe6cf9e]),
            plain,
            0.6,
            16,
          )
      }
    }
    left(pen, 0, 0.5, 1, () => {
      const seat = pick([0xc9939c, 0xd9d2c4, 0x8fa9b8, 0xe4dfd4])
      soft(pen, 0, 0.42, 0, 0.42, 0.06, 0.4, seat)
      soft(pen, 0, 0.56, -0.2, 0.4, 0.34, 0.04, seat)
      for (const s of sides) {
        pen.box('plain', s * 0.18, 0, 0.17, 0.034, 0.42, 0.034, 0xb89a70, wood, 0.5)
        pen.box('plain', s * 0.18, 0, -0.19, 0.034, 0.88, 0.03, 0xb89a70, wood, 0.5)
      }
    })
  },
  wardrobe(pen) {
    const paint = 0xdcd6ca
    pen.box('plain', 0, 0, 0, 1.2, 2.1, 0.58, paint, plain, 0.5)
    pen.box('plain', 0, 2.06, 0, 1.24, 0.05, 0.62, paint, plain, 0.5, 63)
    for (const s of sides) {
      pen.box('plain', s * 0.295, 0.12, 0.294, 0.56, 1.88, 0.014, 0xe6e1d6, plain, 0.45, 16)
      for (const [y, h] of [
        [0.2, 0.7],
        [1.0, 0.92],
      ])
        pen.box('plain', s * 0.295, y, 0.302, 0.42, h, 0.008, 0xd3cdc0, plain, 0.5, 16)
      pen.box('plain', s * 0.05, 0.92, 0.315, 0.02, 0.16, 0.03, brass, metal, 0.3)
    }
  },
  dresser(pen) {
    const paint = pick([0xe4dfd4, 0x6b4a30, 0xb9c2bd])
    pen.box('plain', 0, 0.06, 0, 1.08, 0.8, 0.48, paint, paint === 0x6b4a30 ? wood : plain, 0.5)
    pen.box('plain', 0, 0.86, 0, 1.12, 0.035, 0.52, paint, paint === 0x6b4a30 ? wood : plain, 0.4, 63)
    drawers(pen, 1.04, 0.1, 0.74, 0.242, 3, 2, paint)
    pen.box('plain', 0, 1.0, -0.23, 0.66, 0.86, 0.03, 0x6b4a30, wood, 0.5)
    pen.box('plain', 0, 1.05, -0.212, 0.56, 0.76, 0.006, 0x929ca1, metal, 0.07, 16)
    if (luck() < 0.7) flowers(pen, 0.36, 0.895, 0, pick([0xe3c9c6, 0xb01f33, 0xe6cf9e]))
    for (let i = 0; i < 4; i++)
      pen.drum(
        'plain',
        -0.42 + i * 0.09,
        0.895,
        0.06,
        0.018 + luck() * 0.012,
        0.06 + luck() * 0.1,
        pick([0xc9939c, 0xb8893f, 0x7f97a5, 0xe9e4d8]),
        plain,
        0.25,
        0.016,
        7,
      )
  },
  nightstand(pen) {
    pen.box('plain', 0, 0.06, 0, 0.44, 0.5, 0.4, 0xe4dfd4, plain, 0.5)
    pen.box('plain', 0, 0.56, 0, 0.46, 0.035, 0.42, 0xe4dfd4, plain, 0.4, 63)
    drawers(pen, 0.42, 0.1, 0.42, 0.2, 2, 1, 0xe9e4da)
    pen.box('plain', -0.08, 0.595, 0.05, 0.14, 0.035, 0.2, pick([0x7b1428, 0x34506b, 0x5d8040]), cloth, 0.6)
    pen.drum('plain', 0.12, 0.595, -0.05, 0.03, 0.12, 0xb9cad3, plain, 0.2, 0.036, 9)
  },
  // Marble top with a basin, under a wide mirror
  sinks(pen) {
    pen.box('plain', 0, 0.08, 0, 1.5, 0.74, 0.5, 0xd8d6cf, plain, 0.5)
    pen.box('plain', 0, 0.82, 0, 1.5, 0.05, 0.56, 0xe3e1dc, plain, 0.16, 63)
    drawers(pen, 1.46, 0.12, 0.66, 0.252, 1, 3, 0xe2e0d9)
    turned(
      pen,
      'plain',
      [
        [0.02, 0.012],
        [0.14, 0.03],
        [0.2, 0.056],
        [0.215, 0.056],
        [0.215, 0.05],
      ],
      0xf2f1ed,
      [0.14, plain, 1, 1],
      20,
      [0, 0.82, 0.03],
    )
    pen.bar('plain', [0, 0.87, -0.2], [0, 1.07, -0.2], 0.026, 0xc3c8cb, metal, 0.18, 7)
    pen.bar('plain', [0, 1.07, -0.2], [0, 1.04, -0.05], 0.022, 0xc3c8cb, metal, 0.18, 7)
    pen.box('plain', 0, 1.08, -0.262, 1.36, 0.9, 0.02, 0xc9c6bd, metal, 0.35)
    pen.box('plain', 0, 1.11, -0.249, 1.3, 0.84, 0.006, 0x98a3a8, metal, 0.06, 16)
    pen.drum('plain', 0.4, 0.87, -0.12, 0.03, 0.14, pick([0xc9939c, 0x7f97a5, 0xd9d2c4]), plain, 0.3, 0.02, 9)
  },
  stall(pen) {
    const wall = 0xc9cfcf
    for (const s of sides) pen.box('plain', s * 0.485, 0.18, -0.02, 0.03, 1.85, 1.46, wall, plain, 0.45, 63)
    for (const s of sides) pen.box('plain', s * 0.42, 0.18, 0.72, 0.16, 1.85, 0.03, wall, plain, 0.45, 63)
    pen.box('plain', 0, 0.18, 0.725, 0.67, 1.72, 0.024, 0xd3d8d8, plain, 0.45, 63)
    pen.box('plain', 0.26, 0.98, 0.745, 0.05, 0.1, 0.03, 0x9aa1a5, metal, 0.3)
    pen.box('plain', 0, 1.98, 0.72, 1, 0.05, 0.04, 0x9aa1a5, metal, 0.35, 63)
    for (const s of sides) pen.box('plain', s * 0.42, 0, 0.72, 0.04, 0.18, 0.04, 0x9aa1a5, metal, 0.35)
    turned(
      pen,
      'plain',
      [
        [0.1, 0],
        [0.12, 0.2],
        [0.19, 0.38],
        [0.19, 0.42],
        [0.02, 0.42],
      ],
      0xf2f1ed,
      [0.15, plain, 1, 1],
      16,
      [0, 0, -0.3],
    )
    pen.box('plain', 0, 0.36, -0.62, 0.42, 0.4, 0.18, 0xf2f1ed, plain, 0.15, 63)
  },
  shower(pen) {
    for (const s of sides) pen.box('plain', s * 0.53, 0, 0, 0.04, 2.2, 1.08, 0xc4d0d2, plain, 0.2, 63)
    pen.box('plain', 0, 0, 0, 1.06, 0.1, 1.08, 0xe3e1dc, plain, 0.3)
    pen.bar('plain', [-0.52, 2.06, 0.5], [0.52, 2.06, 0.5], 0.026, 0xc3c8cb, metal, 0.2, 7)
    pen.bar('plain', [0, 2.08, -0.52], [0, 2.0, -0.32], 0.024, 0xc3c8cb, metal, 0.2, 7)
    pen.drum('plain', 0, 1.95, -0.3, 0.07, 0.05, 0xc3c8cb, metal, 0.2, 0.03, 12)
    // Curtain, drawn halfway
    const n = 16,
      hex = pick([0xe6dfd2, 0xb9cad3, 0xe3c9c6])
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((j) => -0.5 + (j / n) * 0.72),
        [c, d] = i % 2 ? [0.53, 0.47] : [0.47, 0.53]
      pen.quad('plain', [a, 0.12, c, b, 0.12, d, b, 2.03, d, a, 2.03, c], square, tone(hex), [
        0.9,
        cloth,
        1,
        1,
      ])
      pen.quad('plain', [b, 0.12, d, a, 0.12, c, a, 2.03, c, b, 2.03, d], square, tone(hex), [
        0.9,
        cloth,
        1,
        1,
      ])
    }
  },

  // ---- Basement ------------------------------------------------------------------------------------------
  // Chapter room chairs: gilt frames with red seats
  rows(pen) {
    left(pen, 0, 0, -1, () => {
      const frame = 0xa98444
      soft(pen, 0, 0.43, 0.01, 0.42, 0.05, 0.42, cardinal)
      for (const s of sides) {
        pen.box('plain', s * 0.19, 0, 0.19, 0.028, 0.43, 0.028, frame, metal, 0.4)
        pen.box('plain', s * 0.19, 0, -0.2, 0.028, 0.9, 0.028, frame, metal, 0.4)
        pen.box('plain', s * 0.19, 0.2, 0, 0.018, 0.018, 0.38, frame, metal, 0.4)
      }
      pen.box('plain', 0, 0.84, -0.2, 0.4, 0.06, 0.026, frame, metal, 0.4, 63)
      for (const x of [-0.1, 0, 0.1]) pen.box('plain', x, 0.48, -0.2, 0.014, 0.37, 0.014, frame, metal, 0.4)
    })
  },
  lectern(pen) {
    pen.box('plain', 0, 0, 0, 0.62, 0.08, 0.46, walnut, wood, 0.4)
    pen.box('plain', 0, 0.08, 0, 0.52, 0.96, 0.36, 0x4a3122, wood, 0.42)
    pen.box('plain', 0, 1.04, 0, 0.7, 0.12, 0.5, 0x4a3122, wood, 0.38, 63)
    pen.from(0, 0.62, 0.184, 0, () => pen.print('crest', 0, 0, 0, 0.32, 0.32, 0, 0xffffff, 0.4))
    pen.box('plain', 0, 1.16, -0.03, 0.22, 0.004, 0.3, 0xece8dd, plain, 0.9)
    pen.bar('plain', [0.24, 1.16, 0.1], [0.12, 1.42, 0], 0.012, 0x1b1c1e, metal, 0.4, 5)
    pen.drum('plain', 0.12, 1.4, 0, 0.016, 0.05, 0x141414, plain, 0.6, 0.02, 8)
  },
  upright(pen) {
    const black = 0x1a100b
    pen.box('plain', 0, 0, -0.12, 1.46, 1.2, 0.38, black, wood, 0.18)
    pen.box('plain', 0, 1.2, -0.11, 1.5, 0.035, 0.42, black, wood, 0.16, 63)
    pen.box('plain', 0, 0.6, 0.16, 1.46, 0.09, 0.3, black, wood, 0.18, 63)
    pen.box('plain', 0, 0.69, 0.18, 1.26, 0.022, 0.16, 0xefeadd, plain, 0.3, 63)
    for (let i = 0; i < 36; i++)
      if (![2, 6].includes(i % 7))
        pen.box('plain', -0.6 + i * 0.0345, 0.712, 0.15, 0.014, 0.012, 0.09, 0x101012, plain, 0.3)
    for (const s of sides) pen.box('plain', s * 0.68, 0, 0.27, 0.07, 0.6, 0.07, black, wood, 0.2)
    pen.box('plain', 0, 0.84, 0.075, 0.9, 0.24, 0.02, 0x2a1a12, wood, 0.3)
    pen.box('plain', 0, 0.86, 0.09, 0.42, 0.29, 0.008, 0xece8dd, plain, 0.9, 16)
    // Bench
    soft(pen, 0, 0.42, 0.62, 0.8, 0.07, 0.32, cardinal, 0.7)
    for (const s of sides)
      for (const q of sides)
        pen.box('plain', s * 0.35, 0, 0.62 + q * 0.12, 0.045, 0.42, 0.045, black, wood, 0.3)
  },
  // A washer with a dryer on top
  washer(pen) {
    for (const y of [0, 0.95]) {
      pen.box('plain', 0, y + 0.01, 0, 0.68, 0.93, 0.7, enamel, plain, 0.28)
      pen.box('plain', 0, y + 0.78, 0.354, 0.66, 0.14, 0.012, 0xc9ccc9, plain, 0.35, 16)
      pen.box('plain', 0.18, y + 0.82, 0.362, 0.2, 0.06, 0.006, 0x16191b, plain, 0.2, 16)
      const door = (r0, r1, z0, z1, hex, rough, kind = plain) => {
        for (let i = 0; i < 20; i++) {
          const [a, b] = [i, i + 1].map((j) => (j / 20) * Math.PI * 2),
            spot = (t, r, z) => [Math.cos(t) * r, y + 0.42 + Math.sin(t) * r, z]
          pen.quad(
            'plain',
            [spot(a, r1, z1), spot(a, r0, z0), spot(b, r0, z0), spot(b, r1, z1)].flat(),
            square,
            tone(hex),
            [rough, kind, 1, 1],
          )
        }
      }
      door(0.24, 0.17, 0.356, 0.385, 0xb7bdc0, 0.25, metal)
      door(0.17, 0.001, 0.385, 0.365, 0x1d2226, 0.1)
    }
  },
  folding(pen) {
    pen.box('plain', 0, 0.86, 0, 1.8, 0.04, 0.8, 0xd9d5cb, plain, 0.35, 63)
    pen.box('plain', 0, 0.2, 0, 1.7, 0.03, 0.7, 0xd9d5cb, plain, 0.5, 63)
    legs(pen, 0.84, 0.35, 0.86, 0x9aa1a5, 0.05, metal)
    for (const [i, x] of [-0.6, -0.2, 0.25].entries())
      for (let j = 0; j < 2 + i; j++)
        soft(
          pen,
          x + luck() * 0.02,
          0.9 + j * 0.05,
          luck() * 0.04,
          0.3,
          0.048,
          0.26,
          pick([0xe6dfd2, 0x7b1428, 0x8fa9b8, 0xc9939c, 0xdfe3e2]),
        )
    turned(
      pen,
      'plain',
      [
        [0.18, 0],
        [0.24, 0.3],
        [0.25, 0.3],
        [0.2, 0.02],
      ],
      0xe9e4d8,
      [0.5, plain, 1, 1],
      14,
      [0.62, 0.9, 0],
    )
    for (const x of [-0.5, 0.3])
      turned(
        pen,
        'plain',
        [
          [0.2, 0],
          [0.26, 0.3],
          [0.27, 0.3],
          [0.2, 0.02],
        ],
        0x8fa9b8,
        [0.6, plain, 1, 1],
        14,
        [x, 0.23, 0],
      )
  },
  boiler(pen) {
    pen.box('plain', 0, 0.1, 0, 1.1, 1.7, 1.1, 0x8c9a94, plain, 0.5)
    pen.box('plain', 0, 0, 0, 1.2, 0.1, 1.2, 0x55524b, plain, 0.8)
    pen.box('plain', 0, 0.34, 0.56, 0.7, 0.5, 0.05, 0x3a3d3c, metal, 0.5)
    pen.box('plain', 0, 1.2, 0.555, 0.6, 0.3, 0.03, 0x2a2d2f, plain, 0.4)
    for (const x of [-0.18, 0.02, 0.2])
      pen.drum('plain', x, 1.33, 0.57, 0.05, 0.05, 0xd9d5c8, plain, 0.3, 0.05, 10)
    pen.drum('plain', 0.2, 1.8, -0.2, 0.17, 0.75, 0x9a9b93, metal, 0.5, 0.17, 16, false)
    for (const x of [-0.35, -0.12])
      pen.bar('plain', [x, 1.7, 0.2], [x, 2.55, 0.2], 0.1, x < -0.2 ? 0x7a4a34 : 0x55605f, plain, 0.6, 9)
  },
  tank(pen) {
    turned(
      pen,
      'plain',
      [
        [0.3, 0],
        [0.32, 0.06],
        [0.32, 1.42],
        [0.26, 1.56],
        [0.05, 1.62],
      ],
      0xd3d1c8,
      [0.4, plain, 1, 1],
      20,
    )
    pen.box('plain', 0, 0.3, 0.32, 0.2, 0.26, 0.03, 0x3a3d3c, plain, 0.5)
    for (const x of [-0.13, 0.13])
      pen.bar('plain', [x, 1.55, 0], [x, 2.55, 0], 0.05, x < 0 ? 0xa8552f : 0x8b8c84, metal, 0.4, 7)
  },
  racking(pen, { pans }) {
    for (const s of sides)
      for (const q of sides) pen.box('plain', s * 0.57, 0, q * 0.22, 0.04, 2, 0.04, 0x7f868a, metal, 0.4)
    for (let j = 0; j < 4; j++) {
      const y = 0.16 + j * 0.56
      pen.box('plain', 0, y, 0, 1.18, 0.025, 0.48, 0x8d9499, metal, 0.4, 63)
      for (let x = -0.42; x < 0.5; x += 0.29) {
        if (luck() < 0.18) continue
        if (pans)
          turned(
            pen,
            'plain',
            luck() < 0.5
              ? [
                  [0.1, 0],
                  [0.12, 0.18],
                  [0.125, 0.18],
                  [0.1, 0.01],
                ]
              : [
                  [0.1, 0],
                  [0.1, 0.09],
                  [0.11, 0.09],
                  [0.09, 0.01],
                ],
            0xb3b9bc,
            [0.25, metal, 1, 1],
            12,
            [x, y + 0.026, 0],
          )
        else {
          const h = 0.18 + luck() * 0.2
          pen.from(x, y + 0.026, 0, (luck() - 0.5) * 0.2, () => {
            pen.box(
              'plain',
              0,
              0,
              0,
              0.26,
              h,
              0.38,
              pick([0x9c7748, 0x9c7748, 0x7b1428, 0x5d7484, 0xd9d5cb]),
              cloth,
              0.85,
            )
            pen.box('plain', 0, h - 0.05, 0.192, 0.1, 0.04, 0.004, 0xece8dd, plain, 0.8, 16)
          })
        }
      }
    }
  },
}
