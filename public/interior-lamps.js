// Light fittings, one way to draw each kind. A fitting stands at the foot of its lamp's box and looks along +z. What
// shines is drawn through `lens`, so it can flicker, go dark or be shot out. A building can bring its own.
import { sides } from './blueprint.js'
import { tone } from './interior-draw.js'
import { KIND, prints } from './interior-finishes.js'

const { plain, metal } = KIND
const brass = 0xa07c3c,
  gold = 0xb98d3e,
  iron = 0x736b5f,
  bronze = 0x4c3c2e,
  wax = 0xeee6d2
const square = [0, 0, 1, 0, 1, 1, 0, 1],
  lit = [0.5, plain, 1, 1],
  around = (n, f) => {
    for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i)
  }
export const dim = (tint, share) => tint.map((c) => c * share)
// A surface turned about the upright axis: `line` lists [radius, height] from the bottom up.
export function turned(pen, form, line, hex, look, sides = 14, [x, y, z] = [0, 0, 0]) {
  const rgb = tone(hex),
    at = (r, h, i) => {
      const a = ((i % sides) / sides) * Math.PI * 2
      return [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r]
    }
  for (let j = 1; j < line.length; j++)
    for (let i = 0; i < sides; i++) {
      const [[r0, h0], [r1, h1]] = [line[j - 1], line[j]]
      pen.quad(
        form,
        [at(r0, h0, i), at(r0, h0, i + 1), at(r1, h1, i + 1), at(r1, h1, i)].flat(),
        square,
        rgb,
        look,
      )
    }
}
// A bulb in the shape of a flame
export function flame(pen, x, y, z, tint, size = 1) {
  turned(
    pen,
    'lens',
    [
      [0.008, 0],
      [0.019, 0.022],
      [0.013, 0.05],
      [0.001, 0.078],
    ].map((p) => p.map((v) => v * size)),
    tint,
    lit,
    6,
    [x, y, z],
  )
}
// A candle: drip pan, sleeve and bulb. `lens` tags the bulb.
export function candle(pen, x, y, z, tint, lens, metalwork = gold, sleeve = wax, tall = 0.1) {
  pen.drum('plain', x, y - 0.012, z, 0.018, 0.02, metalwork, metal, 0.35, 0.034, 8)
  pen.drum('plain', x, y + 0.008, z, 0.013, tall, sleeve, plain, 0.6, 0.013, 6, false)
  lens(() => flame(pen, x, y + 0.008 + tall, z, tint))
}
// A chain or stem up to the ceiling, with a cap where it meets it
export function hang(pen, from, top, hex, thick = 0.014, cap = 0.065) {
  pen.bar('plain', [0, from, 0], [0, top, 0], thick, hex, metal, 0.4, 5)
  pen.drum('plain', 0, top - 0.03, 0, cap * 0.7, 0.03, hex, metal, 0.4, cap, 12, false)
}

export const fittings = {
  // A bare tube under a white enamelled batten
  tube(pen, { long, tint, lens }) {
    pen.box('plain', 0, 0.055, 0, long, 0.05, 0.085, 0xd9d8d0, plain, 0.5, 63)
    for (const s of sides)
      pen.box('plain', s * (long / 2 - 0.025), 0, 0, 0.03, 0.07, 0.05, 0xc7c6bd, plain, 0.5, 63)
    const end = long / 2 - 0.04
    lens(() => pen.bar('lens', [-end, 0.026, 0], [end, 0.026, 0], 0.036, tint, plain, 0.4, 8))
  },
  panel(pen, { top, tint, lens }) {
    for (const s of sides) {
      pen.box('plain', s * 0.3, top - 0.016, 0, 0.022, 0.016, 0.62, 0xd6d5cf, plain, 0.6, 63)
      pen.box('plain', 0, top - 0.016, s * 0.3, 0.58, 0.016, 0.022, 0xd6d5cf, plain, 0.6, 63)
    }
    pen.box('plain', 0, top - 0.003, 0, 0.58, 0.002, 0.58, 0x24241f, plain, 0.9, 8)
    lens(() => pen.box('lens', 0, top - 0.008, 0, 0.58, 0.002, 0.58, tint, plain, 0.5, 8))
  },
  strip(pen, { long, top, tint, lens }) {
    pen.box('plain', 0, 0.03, 0, long, 0.05, 0.085, 0xb9bcbd, metal, 0.4, 55)
    lens(() => pen.box('lens', 0, 0.012, 0, long - 0.03, 0.02, 0.07, tint, plain, 0.5, 59))
    for (const s of sides) {
      const x = s * long * 0.38
      pen.bar('plain', [x, 0.08, 0], [x, top, 0], 0.008, 0x6e7274, metal, 0.5, 3)
    }
  },
  can(pen, { top, tint, lens }) {
    pen.drum('plain', 0, top - 0.014, 0, 0.12, 0.013, 0xe3dfd4, plain, 0.6, 0.12, 14, false)
    pen.box('plain', 0, top - 0.003, 0, 0.17, 0.002, 0.17, 0x24241f, plain, 0.9, 8)
    const y = top - 0.007,
      at = (i) => [Math.cos((i / 8) * Math.PI * 2) * 0.1, y, Math.sin((i / 8) * Math.PI * 2) * 0.1]
    lens(() => {
      for (let i = 0; i < 8; i += 2)
        pen.quad('lens', [0, y, 0, ...at(i), ...at(i + 1), ...at(i + 2)], square, tint, lit)
    })
  },
  // Milk glass on a brass stem
  globe(pen, { top, tint, lens }) {
    pen.bar('plain', [0, 0.4, 0], [0, top, 0], 0.022, brass, metal, 0.35, 6)
    pen.drum('plain', 0, 0.385, 0, 0.1, 0.05, brass, metal, 0.35, 0.06, 12)
    pen.drum('plain', 0, top - 0.04, 0, 0.07, 0.04, brass, metal, 0.35, 0.07, 12, false)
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
  },
  sconce(pen, { long, h, tint, lens }) {
    pen.box('plain', 0, 0, 0, long, h, 0.03, 0x54595c, plain, 0.5, 63)
    lens(() => pen.box('lens', 0, 0.02, 0, long - 0.06, h - 0.04, 0.12, tint, plain, 0.5, 63))
  },
  // Lettered on both sides
  exit(pen, { long, h, lens }) {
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
  },
  // Strings of beads run from a small crown down to a wide hoop with candles, and gather in a drop below it.
  crystal(pen, { top, tint, lens }) {
    hang(pen, 1.02, top, iron, 0.016)
    pen.drum('plain', 0, 0.9, 0, 0.09, 0.05, iron, metal, 0.5, 0.12, 12)
    around(12, (a) => {
      const [c, s] = [Math.cos(a), Math.sin(a)]
      pen.bar('plain', [c * 0.115, 0.94, s * 0.115], [c * 0.15, 1.06, s * 0.15], 0.022, iron, metal, 0.5, 4)
      // Two sagging lengths of beads, then a rib of the basket
      pen.bar('plain', [c * 0.11, 0.92, s * 0.11], [c * 0.2, 0.64, s * 0.2], 0.012, 0xb9b0a0, plain, 0.4, 3)
      pen.bar('plain', [c * 0.2, 0.64, s * 0.2], [c * 0.41, 0.47, s * 0.41], 0.012, 0xb9b0a0, plain, 0.4, 3)
      pen.bar('plain', [c * 0.41, 0.36, s * 0.41], [c * 0.29, 0.16, s * 0.29], 0.014, iron, metal, 0.5, 3)
      pen.bar('plain', [c * 0.29, 0.16, s * 0.29], [c * 0.04, 0.07, s * 0.04], 0.014, iron, metal, 0.5, 3)
    })
    const hoop = (r, r1, y, h, hex, inside) =>
      turned(
        pen,
        'plain',
        inside
          ? [
              [r1, y + h],
              [r, y],
            ]
          : [
              [r, y],
              [r1, y + h],
            ],
        hex,
        [0.7, plain, 1, 1],
        28,
      )
    hoop(0.42, 0.42, 0.36, 0.13, 0xa39c8e)
    hoop(0.4, 0.4, 0.36, 0.13, 0x8c8577, true)
    hoop(0.44, 0.42, 0.345, 0.02, iron)
    hoop(0.42, 0.44, 0.48, 0.02, iron)
    around(6, (a) => {
      const [c, s] = [Math.cos(a + 0.3), Math.sin(a + 0.3)]
      pen.bar('plain', [c * 0.42, 0.4, s * 0.42], [c * 0.5, 0.45, s * 0.5], 0.02, iron, metal, 0.5, 5)
      pen.drum('plain', c * 0.5, 0.44, s * 0.5, 0.015, 0.05, iron, metal, 0.5, 0.032, 8)
      candle(pen, c * 0.5, 0.49, s * 0.5, tint, lens, iron, 0x8f8676, 0.075)
    })
    turned(
      pen,
      'plain',
      [
        [0.001, 0],
        [0.035, 0.035],
        [0.05, 0.075],
        [0.02, 0.1],
      ],
      [0.86, 0.9, 0.94],
      [0.12, metal, 1, 1],
      8,
    )
  },
  // Arms swing out and up in two tiers from a bronze stem.
  candles(pen, { top, tint, lens }) {
    hang(pen, 0.86, top, bronze, 0.016)
    turned(
      pen,
      'plain',
      [
        [0.001, 0.0],
        [0.026, 0.03],
        [0.012, 0.07],
        [0.04, 0.12],
        [0.05, 0.17],
        [0.018, 0.24],
        [0.016, 0.42],
        [0.036, 0.48],
        [0.016, 0.55],
        [0.014, 0.72],
        [0.03, 0.8],
        [0.006, 0.88],
      ],
      [0.075, 0.048, 0.03],
      [0.4, metal, 1, 1],
      9,
    )
    const arm = (a, line) => {
      const [c, s] = [Math.cos(a), Math.sin(a)],
        at = ([r, y]) => [c * r, y, s * r]
      for (let i = 1; i < line.length; i++)
        pen.bar('plain', at(line[i - 1]), at(line[i]), 0.016, bronze, metal, 0.4, 4)
      const [r, y] = line.at(-1)
      candle(pen, c * r, y + 0.012, s * r, tint, lens, bronze, 0x54463a, 0.07)
    }
    const swoop = [
      [0.03, 0.78],
      [0.17, 0.6],
      [0.24, 0.36],
    ]
    around(8, (a) => {
      arm(a, [
        [0.03, 0.17],
        [0.22, 0.09],
        [0.4, 0.14],
        [0.5, 0.26],
      ])
      // Loose strands of beads close the shape above the lower tier.
      const [c, s] = [Math.cos(a), Math.sin(a)]
      for (let i = 1; i < 3; i++) {
        const [p, q] = [swoop[i - 1], swoop[i]]
        pen.bar(
          'plain',
          [c * p[0], p[1], s * p[0]],
          [c * q[0], q[1], s * q[0]],
          0.009,
          0x6d5c49,
          metal,
          0.4,
          3,
        )
      }
    })
    around(4, (a) =>
      arm(a + 0.39, [
        [0.02, 0.5],
        [0.14, 0.44],
        [0.26, 0.54],
      ]),
    )
  },
  // Two candles on a small shield. The wall is a little further back where it curves away.
  candle(pen, { tint, lens }) {
    pen.box('plain', 0, 0.02, -0.1, 0.075, 0.2, 0.1, gold, metal, 0.35, 63)
    pen.drum('plain', 0, 0.0, -0.075, 0.012, 0.03, gold, metal, 0.35, 0.03, 8)
    pen.drum('plain', 0, 0.22, -0.075, 0.03, 0.05, gold, metal, 0.35, 0.006, 8)
    for (const s of sides) {
      pen.bar('plain', [0, 0.1, -0.05], [s * 0.05, 0.065, 0], 0.014, gold, metal, 0.35, 5)
      pen.bar('plain', [s * 0.05, 0.065, 0], [s * 0.08, 0.12, 0.01], 0.014, gold, metal, 0.35, 5)
      candle(pen, s * 0.08, 0.13, 0.01, tint, lens, gold, wax, 0.11)
    }
  },
  // A table lamp. The base stands on the table below.
  shade(pen, { tint, lens }) {
    turned(
      pen,
      'plain',
      [
        [0.085, -0.34],
        [0.085, -0.32],
        [0.04, -0.3],
        [0.09, -0.2],
        [0.075, -0.12],
        [0.02, -0.06],
        [0.012, 0.02],
      ],
      [0.42, 0.4, 0.37],
      [0.35, plain, 1, 1],
      14,
    )
    const cloth = dim(tint, 0.62)
    lens(() => {
      turned(
        pen,
        'lens',
        [
          [0.2, 0],
          [0.12, 0.25],
        ],
        cloth,
        lit,
        18,
      )
      turned(
        pen,
        'lens',
        [
          [0.119, 0.25],
          [0.199, 0],
        ],
        dim(tint, 1),
        lit,
        18,
      )
    })
    pen.drum('plain', 0, 0.25, 0, 0.006, 0.05, gold, metal, 0.35, 0.012, 6)
  },
  // A shallow glass dish close to the ceiling
  bowl(pen, { top, tint, lens }) {
    turned(
      pen,
      'plain',
      [
        [0.2, top - 0.05],
        [0.21, top - 0.03],
        [0.19, top],
      ],
      [0.24, 0.17, 0.1],
      [0.4, metal, 1, 1],
      18,
    )
    lens(() =>
      turned(
        pen,
        'lens',
        [
          [0.001, top - 0.14],
          [0.09, top - 0.125],
          [0.16, top - 0.09],
          [0.195, top - 0.045],
        ],
        dim(tint, 0.8),
        lit,
        16,
      ),
    )
    pen.drum('plain', 0, top - 0.155, 0, 0.004, 0.018, bronze, metal, 0.4, 0.014, 8)
  },
  pendant(pen, { top, tint, lens }) {
    hang(pen, 0.3, top, 0x2a2623, 0.01, 0.06)
    turned(
      pen,
      'plain',
      [
        [0.05, 0.22],
        [0.045, 0.27],
        [0.014, 0.31],
      ],
      [0.2, 0.14, 0.08],
      [0.35, metal, 1, 1],
      14,
    )
    const bell = [
      [0.145, 0.0],
      [0.135, 0.07],
      [0.085, 0.16],
      [0.05, 0.22],
    ]
    lens(() => {
      turned(pen, 'lens', bell, dim(tint, 0.62), lit, 16)
      turned(pen, 'lens', [...bell].reverse(), tint, lit, 16)
    })
  },
  // Globes along a bar over the mirrors
  vanity(pen, { long, tint, lens }) {
    pen.box('plain', 0, 0.03, 0.05, long - 0.1, 0.06, 0.03, 0xb9bdc0, metal, 0.3, 63)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * long * 0.23
      pen.drum('plain', x, 0.045, 0.02, 0.022, 0.03, 0xb9bdc0, metal, 0.3, 0.022, 8)
      lens(() =>
        turned(
          pen,
          'lens',
          [
            [0.001, -0.02],
            [0.045, 0.0],
            [0.055, 0.03],
            [0.02, 0.06],
          ],
          tint,
          lit,
          9,
          [x, 0, -0.01],
        ),
      )
    }
  },
}
