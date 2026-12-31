// What only the Alpha Omicron Pi house has inside: its colours, cornices and panelling, the drapes, chandelier
// medallions and glass niches of the sitting rooms, the beams and arches of the dining hall, and the pictures on its
// walls. The stair hall is in aoii-hall.js, the furniture in house-furniture.js.
import { ease, sides, thick } from './blueprint.js'
import * as plan from './aoii.js'
import { cream, hall, quarterRing, white } from './aoii-hall.js'
import { quarter, tone } from './interior-draw.js'
import { KIND } from './interior-finishes.js'
import { furnish, luck, pick, shuffle } from './interior-furniture.js'
import { turned } from './interior-lamps.js'
import { household } from './house-furniture.js'

const { plain, wood, metal, wall, twotone, cloth, block, tiles, grand } = KIND
const { arches, bay, coffers, face, levels, panes } = plan
export const paint = {
  walls: {
    0: {
      Laundry: [0xc3c6c2, twotone],
      'Boiler room': [0xb5afa0, block],
      Hallway: [0xc9c0ac, twotone],
      'Chapter room': [0xd3cab9, grand],
    },
    1: {
      'Stair hall': [0xd8d0c7, wall],
      Foyer: [0xd6d2c9, grand],
      'Sitting room': [0xcfcbc2, grand],
      'Coffee bar': [0xaebbbf, grand],
      'Dining hall': [0xcfc1a4, grand],
      Kitchen: [0xcfcdc4, tiles],
      Den: [0xbfb29b, grand],
      Study: [0xa9b3a8, grand],
      Lounge: [0xcfc3b0, grand],
      Gallery: [0xd5cdbe, grand],
    },
    2: {
      'Stair hall': [0xd8d0c7, wall],
      'Upper lounge': [0xd6cfc2, grand],
      Bathroom: [0xc4d0d2, tiles],
      'Vanity room': [0xdfcac3, grand],
      'Study room': [0xc2cac5, grand],
      Bedroom: [0xe2d8c8, grand],
      Corridor: [0xd8d0c0, grand],
    },
  },
  column: () => [0xcfc7b7, grand],
  // The arches and the openings around the stair hall have trims of their own.
  casing({ along, arch, at, level, look, n0 }) {
    if (arch) return null
    if (along === 'u' ? !at && (n0 === 6.9 || n0 === -2.7) : level === 2 && at === 3.55) return null
    if (look === 'well') return [0x8d918f, plain]
    return level ? [white, plain] : [0xb9b4a6, plain]
  },
  threshold: ({ level }) => (level ? [0x2a1910, wood, 0.36] : null),
  floor: (k) => 'floor' + k,
  cornice(k, name) {
    if (!k || ['Kitchen', 'Bathroom', 'Stair hall'].includes(name)) return null
    if (name === 'Sitting room' || name === 'Foyer') return stately
    return k === 1 ? handsome : modest
  },
  fittings: { ring: quarterRing },
}
const stately = {
    hex: 0xdedcd5,
    line: [
      [0, 0.42],
      [0.025, 0.4],
      [0.025, 0.3],
      [0.05, 0.28],
      [0.05, 0.15],
      [0.14, 0.13],
      [0.16, 0.06],
      [0.21, 0.04],
      [0.21, 0],
    ],
    teeth: { w: 0.07, h: 0.1, d: 0.05, every: 0.125, from: 0.05, low: 0.265 },
  },
  handsome = {
    hex: 0xe4ddce,
    line: [
      [0, 0.24],
      [0.025, 0.22],
      [0.025, 0.16],
      [0.07, 0.11],
      [0.12, 0.04],
      [0.15, 0.03],
      [0.15, 0],
    ],
  },
  modest = {
    hex: 0xe4ddce,
    line: [
      [0, 0.13],
      [0.02, 0.11],
      [0.07, 0.03],
      [0.09, 0],
    ],
  }

export const outside = ({ kind }) => kind === 'rocker' || kind === 'topiary'
export function furniture(floors) {
  shuffle(1897)
  furnish(plan, floors, outside, household)
}

// `facing` is the direction a thing on a wall looks: n, s, e or w. The front of the house is south.
const yaws = { s: 0, e: quarter, n: Math.PI, w: -quarter }
const drab = 0xb3a591 // Drapes in the sitting rooms
export function dress(floors) {
  const on = (k, u, y, v, facing, draw) => draw(floors[k].move(u, levels[k].y + y, v, yaws[facing]))
  hall(floors)

  // ---- Shared pieces -------------------------------------------------------------------------------------
  const framed = (k, name, u, y, v, facing, w, h, hex = 0x2f241b, kind = wood) =>
    on(k, u, y, v, facing, (p) => {
      p.box('plain', 0, -h / 2 - 0.05, 0.016, w + 0.1, h + 0.1, 0.032, hex, kind, 0.4)
      p.box('plain', 0, -h / 2 - 0.012, 0.019, w + 0.024, h + 0.024, 0.03, 0xece6da, plain, 0.8)
      p.print(name, 0, 0, 0.036, w, h, 0, 0xffffff, 0.35)
    })
  // A raised moulding around a panel, seen by someone facing the wall. Its thin upper edges are left out: they catch the
  // light and break up into dots from afar.
  const moulding = (p, x, y, w, h, hex, wide = 0.035, deep = 0.018) => {
    for (const s of sides) {
      p.box('plain', x + s * (w / 2 - wide / 2), y, deep / 2, wide, h, deep, hex, plain, 0.6, 19)
      p.box('plain', x, y + (s > 0 ? h - wide : 0), deep / 2, w, wide, deep, hex, plain, 0.6, 24)
    }
  }
  // Panelling between two points: a low row of panels, a rail and a tall row
  const panelling = (k, along, n, facing, from, to, hex, { rail = 0.95, top = 2.95 } = {}) => {
    const many = Math.max(1, Math.round((to - from) / 1.05)),
      w = (to - from) / many,
      mid = (from + to) / 2
    on(k, along === 'u' ? mid : n, 0, along === 'u' ? n : mid, facing, (p) => {
      p.box('plain', 0, rail, 0.02, to - from, 0.055, 0.04, hex, plain, 0.6, 63)
      for (let i = 0; i < many; i++) {
        const x = (i - (many - 1) / 2) * w
        moulding(p, x, 0.3, w - 0.16, rail - 0.4, hex)
        moulding(p, x, rail + 0.14, w - 0.16, top - rail - 0.14, hex)
      }
    })
  }
  // One length of cloth from a rod to the floor, in even folds
  const curtain = (p, x, w, y0, y1, z, hex) => {
    const folds = Math.max(3, Math.round(w / 0.085)),
      rgb = tone(hex)
    for (let i = 0; i < folds * 2; i++) {
      const [a, b] = [i, i + 1].map((j) => x - w / 2 + (w * j) / (folds * 2)),
        [c, d] = i % 2 ? [z + 0.055, z] : [z, z + 0.055],
        shade = rgb.map((v) => v * (i % 2 ? 0.86 : 1.02))
      p.quad('plain', [a, y0, c, b, y0, d, b, y1, d, a, y1, c], [a, y0, b, y0, b, y1, a, y1], shade, [
        0.92,
        cloth,
        1,
        1,
      ])
    }
  }
  const rod = (p, half, y, z, hex) => {
    p.bar('plain', [-half, y, z], [half, y, z], 0.03, hex, metal, 0.4, 7)
    for (const s of sides) {
      p.drum('plain', s * (half + 0.02), y - 0.03, z, 0.02, 0.06, hex, metal, 0.4, 0.02, 8)
      p.box('plain', s * (half - 0.08), y - 0.015, z / 2, 0.02, 0.03, z, hex, metal, 0.4, 63)
    }
  }
  // Stand in front of a window, on the floor and with your back to the room: x to the right, z into the room
  const before = (pane, draw) => {
    const { along, n, at, out, level } = pane,
      depth = n - out * (thick - 0.2)
    draw(
      floors[level].move(
        ...(along === 'u' ? [at, levels[level].y, depth] : [depth, levels[level].y, at]),
        along === 'u' ? (out > 0 ? Math.PI : 0) : -out * quarter,
      ),
    )
  }
  // A patterned rug, `tint` being the colour it is dyed in
  const carpet = (k, u, v, w, d, tint = [1, 1, 1]) => {
    const pen = floors[k].move(u, levels[k].y + 0.012, v),
      [x, z] = [w / 2, d / 2]
    pen.quad('slab:rug', [-x, 0, z, x, 0, z, x, 0, -z, -x, 0, -z], [0, 0, 1, 0, 1, 1, 0, 1], tint, [
      1,
      plain,
      9,
      9,
    ])
    pen.box('plain', 0, -0.011, 0, w, 0.01, d, 0x9b907c, cloth, 0.95, 51)
  }
  const medallion = (k, u, v, r, hex = white) =>
    on(k, u, levels[k].ceiling - levels[k].y, v, 's', (p) => {
      const line = [
        [r, 0],
        [r, -0.02],
        [r * 0.93, -0.035],
        [r * 0.86, -0.02],
        [r * 0.62, -0.012],
        [r * 0.52, -0.03],
        [r * 0.3, -0.035],
        [r * 0.2, -0.05],
        [0.04, -0.055],
      ]
      turned(p, 'plain', line.reverse(), hex, [0.75, plain, 1, 1], 28)
      // Leaves in relief around it
      for (let i = 0; i < 16; i++)
        p.from(0, 0, 0, (i / 16) * Math.PI * 2, () =>
          p.box('plain', 0, -0.034, r * 0.74, r * 0.13, 0.024, r * 0.2, hex, plain, 0.75, 59),
        )
    })

  // ---- Foyer and stair hall ------------------------------------------------------------------------------
  medallion(1, 0, 9.1, 0.42)
  // Dark double doors stand open against the wall, one on either side of the way in.
  for (const [k, w, h, reach] of [
    [1, 1.1, 2.34, 1.12],
    [2, 0.78, 2.32, 0.8],
  ])
    on(k, 0, 0, face.porch - thick, 'n', (p) => {
      for (const s of sides)
        p.from(s * (reach + 0.13 + w / 2), 0.02, 0.05, 0, () => {
          if (k === 1) {
            p.box('plain', 0, 0, 0, w, h, 0.055, 0x2b1a13, wood, 0.32)
            for (const x of sides)
              for (const [y, tall] of [
                [0.16, 0.52],
                [0.84, 0.62],
                [1.62, 0.54],
              ]) {
                moulding(p, x * w * 0.235, y, w * 0.36, tall, 0x382218, 0.03, 0.045)
                p.box(
                  'plain',
                  x * w * 0.235,
                  y + 0.07,
                  0.03,
                  w * 0.36 - 0.14,
                  tall - 0.14,
                  0.018,
                  0x332017,
                  wood,
                  0.32,
                  55,
                )
              }
            p.box('plain', -s * (w / 2 - 0.08), 0.94, 0.06, 0.04, 0.3, 0.07, 0xc49a45, metal, 0.25, 63)
          } else {
            // White, with panes; the glass is folded back out of harm's way.
            for (const x of sides) p.box('plain', x * (w / 2 - 0.05), 0, 0, 0.1, h, 0.045, white, plain, 0.5)
            for (const [y, tall] of [
              [0, 0.24],
              [h - 0.11, 0.11],
            ])
              p.box('plain', 0, y, 0, w - 0.18, tall, 0.045, white, plain, 0.5, 63)
            for (let j = 1; j < 5; j++)
              p.box('plain', 0, 0.24 + j * 0.39, 0, w - 0.18, 0.028, 0.03, white, plain, 0.5, 63)
            p.box('plain', 0, 0.24, 0, 0.028, h - 0.35, 0.03, white, plain, 0.5)
          }
        })
    })
  for (const [i, s] of sides.entries())
    framed(1, 'picture' + (1 + i * 3), s * 2.95, 1.75, 7.1, 's', 0.66, 0.88)

  // ---- Sitting rooms, as in the photograph -----------------------------------------------------------------
  const moss = 0xd7d3cb
  for (const s of sides) {
    const [inner, outer] = [s * 4.1, s * 12.9],
      [toward, away] = s > 0 ? ['e', 'w'] : ['w', 'e']
    medallion(1, s * 7.86, 7.3, 0.72, 0xd9d8d2)
    // Drapes on either side of the glass doors
    for (const u of [bay, 2 * bay])
      before(
        panes.find((p) => p.style === 'door' && p.level === 1 && p.at === s * u),
        (p) => {
          const half = Math.min(1.36, (u === bay ? bay - 4.1 : 12.9 - 2 * bay) - 0.06)
          rod(p, half, 3.16, 0.14, 0x3a332c)
          for (const q of sides) {
            const w = (half === 1.36 ? 1.36 : half) - 0.8
            curtain(p, q * (0.8 + w / 2), w, 0.01, 3.15, 0.1, drab)
          }
        },
      )
    // Three narrow niches behind dark glass, set in panelling
    on(1, s * 7.86, 0, face.porch - thick, 'n', (p) => {
      p.box('plain', 0, 0.86, 0.02, 2.5, 0.05, 0.04, moss, plain, 0.6, 63)
      for (const i of [-1, 0, 1]) {
        const x = i * 0.72
        p.box('plain', x, 1.02, 0.006, 0.34, 1.42, 0.012, 0x100f10, plain, 0.12, 16)
        moulding(p, x, 0.99, 0.4, 1.48, 0xdad9d4, 0.035, 0.05)
        for (let j = 1; j < 4; j++) {
          p.box('plain', x, 1.02 + j * 0.355, 0.02, 0.33, 0.01, 0.024, 0x8d938f, plain, 0.2, 63)
          const y = 1.03 + (j - 1) * 0.355
          p.drum(
            'plain',
            x + (luck() - 0.5) * 0.08,
            y,
            0.03,
            0.028 + luck() * 0.02,
            0.12 + luck() * 0.12,
            pick([0xb8893f, 0xd9d2c2, 0x8a1c33, 0x6f7f86]),
            plain,
            0.35,
            0.02 + luck() * 0.03,
            9,
          )
        }
        moulding(p, x, 0.3, 0.6, 0.48, moss)
        moulding(p, x, 2.62, 0.6, 0.42, moss)
      }
    })
    // The other walls are panelled up to the cornice.
    panelling(1, 'v', inner, toward, 2, 7.7, moss, { top: 3.05 })
    panelling(1, 'v', outer, away, 2, 5.25, moss, { top: 3.05 })
    panelling(1, 'v', outer, away, 7.55, 8.65, moss, { top: 3.05 })
    if (s > 0) panelling(1, 'u', 1.9, 's', 4.2, 10.9, moss, { top: 3.05 })
    else
      for (const [a, b] of [
        [-12.8, -10.2],
        [-6.8, -4.2],
      ])
        panelling(1, 'u', 1.9, 's', a, b, moss, { top: 3.05 })
    carpet(1, s * 7.86, 7.5, 5.2, 4.1)
  }

  // ---- Coffee bar ------------------------------------------------------------------------------------------
  on(1, -12.9, 0, -0.4, 'e', (p) => {
    p.box('plain', 0, 1.72, 0.02, 2.5, 0.8, 0.04, 0x2c1b12, wood, 0.45)
    p.print('menu', 0, 2.12, 0.045, 2.4, 0.72, 0.12)
    // A shelf of mugs
    p.box('plain', 0, 1.4, 0.12, 2.9, 0.035, 0.22, 0x5a3822, wood, 0.4, 63)
    for (let i = 0; i < 15; i++)
      p.drum(
        'plain',
        -1.3 + i * 0.186,
        1.435,
        0.12,
        0.036,
        0.085,
        pick([0xe9e4d8, 0x7b1428, 0xe9e4d8, 0x40525c]),
        plain,
        0.4,
        0.04,
        9,
      )
  })
  for (const [a, b] of [
    [-10, -7],
    [-6.8, -4.2],
  ])
    framed(1, a < -8 ? 'pastel' : 'roses', (a + b) / 2 - (a < -8 ? 3.1 : 0), 1.75, -2.5, 's', 0.72, 0.96)

  // ---- Lounge, study and den ---------------------------------------------------------------------------------
  carpet(1, -17.6, 6.5, 4.8, 3.7, [0.93, 0.8, 0.74])
  carpet(1, -17.9, -2.6, 4.2, 2.5, [0.74, 0.84, 0.9])
  framed(1, 'roses', -13.1, 1.75, 8.4, 'w', 0.84, 1.12, 0x8b6a34, metal)
  framed(1, 'picture2', -13.1, 1.75, 4.5, 'w', 0.84, 1.12)
  framed(1, 'crest', 13.1, 1.85, 9.3, 'e', 0.8, 0.8)
  framed(1, 'pastel', -14.34, 1.75, -11.8, 'w', 0.84, 1.12, 0x8b6a34, metal)

  // ---- Gallery: portraits of every year's members, and a runner ---------------------------------------------
  for (const [i, u] of [-12, -5.4, -3.2, 3.2, 5.4, 7.6, 9.8].entries())
    framed(
      1,
      i % 3 === 1 ? 'picture' + (i % 6) : 'composite',
      u,
      1.72,
      -2.7,
      'n',
      i % 3 === 1 ? 0.66 : 1.32,
      i % 3 === 1 ? 0.88 : 0.85,
      i % 2 ? 0x2f241b : 0x8b6a34,
      i % 2 ? wood : metal,
    )

  {
    const pen = floors[1].move(0, 0.01, -3.95)
    for (const [x0, x1] of [
      [-14.2, -7.1],
      [-7.1, 0],
      [0, 7.1],
      [7.1, 14.2],
    ])
      pen.quad(
        'slab:cream',
        [x0, 0, 0.72, x1, 0, 0.72, x1, 0, -0.72, x0, 0, -0.72],
        [x0 / 1.6, 0, x1 / 1.6, 0, x1 / 1.6, 0.9, x0 / 1.6, 0.9],
        [0.66, 0.6, 0.56],
        [1, plain, 9, 9],
      )
  }

  // ---- Dining hall -----------------------------------------------------------------------------------------
  dining(floors[1])
  framed(1, 'crest', 14.14, 1.9, -14, 'w', 1.05, 1.05, 0x8b6a34, metal)
  framed(1, 'roses', -14.14, 1.8, -12.6, 'e', 0.9, 1.2, 0x8b6a34, metal)
  framed(1, 'picture5', -14.14, 1.8, -6.65, 'e', 0.75, 1)
  // ---- Upstairs --------------------------------------------------------------------------------------------
  medallion(2, 0, 9.1, 0.36)
  for (const [i, s] of sides.entries()) {
    framed(2, i ? 'roses' : 'pastel', s * 2.7, 1.7, 7.1, 's', 0.72, 0.96, 0x8b6a34, metal)
    for (const [j, u] of [6.6, 10.9].entries())
      framed(2, 'composite', s * u, 1.62, 2.5, 's', 1.24, 0.8, j ? 0x2f241b : 0x8b6a34, j ? wood : metal)
    framed(2, 'picture' + (i + 2), s * 13.1, 1.7, -1.6, s > 0 ? 'e' : 'w', 0.66, 0.88)
    for (const u of [4.72, 9.42, 14.25])
      framed(2, u > 9 ? 'picture' + ((u | 0) % 6) : 'sunshine', s * u, 1.7, -9, 's', 0.5, 0.66)
  }
  for (const s of sides)
    framed(2, s > 0 ? 'picture0' : 'picture3', s * 1.9, 1.7, -2.7, 'n', 0.72, 0.96, 0x8b6a34, metal)
  bedrooms()

  // A rug in every bedroom, two curtains and a rod at every window
  function bedrooms() {
    const dyes = [
      [1, 0.78, 0.78],
      [0.78, 0.87, 0.95],
      [0.84, 0.92, 0.78],
      [1, 0.95, 0.85],
      [0.88, 0.82, 0.96],
    ]
    for (const s of sides)
      for (const [i, [u, v, w, d]] of [
        [6.25, 7.7, 1.7, 2.5],
        [10.75, 7.7, 1.7, 2.5],
        [15, 7.7, 1.7, 2.5],
        [19.5, 7.3, 2.5, 1.8],
        [18.5, -3.9, 2.5, 1.8],
        [2.36, -12.6, 1.7, 2.5],
        [7.07, -12.6, 1.7, 2.5],
        [11.78, -12.6, 1.7, 2.5],
        [18.1, -11, 2.5, 1.7],
      ].entries())
        carpet(2, s * u, v, w, d, dyes[(i * 2 + (s > 0 ? 1 : 0)) % dyes.length])
    carpet(2, 0, -4.4, 3.6, 2.7, [0.93, 0.8, 0.74])
    const shades = [0xe4ded2, 0xb8c6cd, 0xdcc0bb, 0xe4ded2, 0xc2cbb6, 0xcfc6d8]
    for (const [i, pane] of panes.entries()) {
      if (pane.level !== 2 || pane.kind !== 'sash' || pane.out === undefined) continue
      const hex = shades[(i * 5) % shades.length],
        glazed = pane.style === 'door'
      before(pane, (p) => {
        const [y0, y1] = glazed ? [0.02, 2.62] : [0.02, 2.76],
          half = pane.w / 2 + ease + 0.3
        rod(p, half, y1 + 0.02, 0.11, glazed ? 0x3a332c : 0xb9a06a)
        for (const s of sides) curtain(p, s * (half - 0.19), 0.36, y0 + (glazed ? 0 : 0.36), y1, 0.075, hex)
      })
    }
  }

  // ---- Basement --------------------------------------------------------------------------------------------
  on(0, 0.95, 2.52, -0.91, 's', (p) => p.print('chapter', 0, 0, 0.014, 1.15, 0.29, 0.04))

  for (const [u, v, f] of [
    [4, -12.5, 's'],
    [9, -12.5, 's'],
    [-3, -12.5, 's'],
  ])
    framed(0, u === 4 ? 'crest' : 'composite', u, 1.62, v, f, u === 4 ? 0.8 : 1.4, u === 4 ? 0.8 : 0.9)
  on(0, -8.4, 1.55, 2.5, 'n', (p) => p.print('board', 0, 0, 0.014, 1.8, 1.2))
  for (const [i, u] of [2.6, 6.4].entries()) framed(0, 'picture' + i * 3, u, 1.6, 2.5, 'n', 0.66, 0.88)
  const cellar = floors[0].move(0, 0, 0)
  for (const [v, r, hex] of [
    [2.1, 0.16, 0x9a9b93],
    [1.75, 0.1, 0x7a4a34],
    [-0.6, 0.12, 0x8b8c84],
  ])
    cellar.bar('plain', [-14.9, -0.62, v], [14.9, -0.62, v], r, hex, plain, 0.6, 10)
  for (const v of [-11.6, -7.4])
    cellar.bar('plain', [-14.1, -0.6, v], [-6.3, -0.6, v], 0.15, 0x8b8c84, plain, 0.6, 10)
}

// Boxed beams divide the ceiling, and pilasters stand below them. Arches with white trims open to the gallery.
function dining(pen) {
  const { back, bulge } = face,
    [low, high] = [back + thick, -5.4],
    top = levels[1].ceiling,
    soffit = top - 0.36,
    half = bulge - thick
  pen.move(0, 0, 0)
  const beam = (u, v, w, d) => {
    pen.box('plain', u, soffit, v, w, 0.36, d, cream, plain, 0.65, 59)
    pen.box(
      'plain',
      u,
      soffit - 0.02,
      v,
      w * (w < d ? 0.62 : 1),
      0.021,
      d * (w < d ? 1 : 0.62),
      white,
      plain,
      0.65,
      59,
    )
    // Crown mouldings step out to the trays on both sides.
    for (const [y, grow] of [
      [0.24, 0.1],
      [0.29, 0.19],
      [0.33, 0.27],
    ])
      pen.box(
        'plain',
        u,
        soffit + y,
        v,
        w + (w < d ? grow : 0),
        0.36 - y,
        d + (w < d ? 0 : grow),
        white,
        plain,
        0.65,
        59,
      )
  }
  const between = coffers.slice(1).map((u, i) => (u + coffers[i]) / 2),
    middle = (low + high) / 2
  for (const u of between) beam(u, middle, 0.44, high - low)
  beam(0, middle, 2 * half, 0.44)
  const pilaster = (u, v, s, foot = 0) => {
    const box = (y, w, h, d, hex = white) =>
      pen.box('plain', u, y, v + (s * d) / 2, w, h, d, hex, plain, 0.6, 55)
    box(foot, 0.44, soffit - foot, 0.07)
    box(foot, 0.5, 0.24, 0.1)
    box(soffit - 0.2, 0.5, 0.06, 0.11)
    box(soffit - 0.09, 0.54, 0.09, 0.14)
    box(foot + 0.4, 0.24, soffit - foot - 0.75, 0.082, cream)
  }
  for (const u of [...between, -half + 0.2, half - 0.2]) pilaster(u, low, 1)
  for (const s of sides) for (const u of [2.6, 7.8, 12.55]) pilaster(s * u, high, -1)
  // Arches
  const rgb = tone(paint.walls[1]['Dining hall'][0]),
    other = tone(paint.walls[1].Gallery[0]),
    trim = tone(white)
  for (const { at, w, spring, top: crown } of arches) {
    const n = 18,
      r = w / 2,
      spot = (i, grow = 0) => {
        const a = Math.PI * (1 - i / n)
        return [at + Math.cos(a) * (r + grow), spring + Math.sin(a) * (crown - spring + grow)]
      }
    for (const [v, s, hex] of [
      [-5.4, -1, rgb],
      [-5.2, 1, other],
    ]) {
      const up = (c, tint, look = [0.8, wall, 2, 1]) => {
        // Seen from the front the corners run left to right, from the back the other way around.
        const flat = s > 0 ? c : [c[1], c[0], c[3], c[2]]
        pen.quad(
          'plain',
          flat.map(([x, y, d = 0]) => [x, y, v + s * d]).flat(),
          [0, 0, 1, 0, 1, 1, 0, 1],
          tint,
          look,
        )
      }
      for (let i = 0; i < n; i++) {
        const [a, b] = [spot(i), spot(i + 1)]
        up([a, b, [b[0], crown + 0.001], [a[0], crown + 0.001]], hex)
        // Trim that follows the arch, in two steps
        for (const [g0, g1, d] of [
          [0, 0.15, 0.03],
          [0.11, 0.17, 0.05],
        ]) {
          const [p, q, t, u] = [spot(i, g0), spot(i + 1, g0), spot(i + 1, g1), spot(i, g1)]
          up(
            [p, q, t, u].map(([x, y]) => [x, y, d]),
            trim,
            [0.6, plain, 1, 1],
          )
          up(
            [
              [...u, d],
              [...t, d],
              [...t, 0],
              [...u, 0],
            ],
            trim,
            [0.6, plain, 1, 1],
          )
        }
      }
      for (const q of sides) {
        pen.box(
          'plain',
          at + q * (r + 0.075),
          0,
          v + s * 0.015,
          0.15,
          spring,
          0.03,
          white,
          plain,
          0.6,
          s > 0 ? 23 : 39,
        )
        pen.box(
          'plain',
          at + q * (r + 0.14),
          0,
          v + s * 0.025,
          0.06,
          spring,
          0.05,
          white,
          plain,
          0.6,
          s > 0 ? 23 : 39,
        )
      }
      // Keystone, a little wider at the top
      for (const [y, w, h, d] of [
        [-0.04, 0.17, 0.15, 0.085],
        [0.11, 0.2, 0.12, 0.095],
        [0.23, 0.25, 0.035, 0.12],
      ])
        pen.box('plain', at, crown + y, v + (s * d) / 2, w, h, d, white, plain, 0.6, 63)
    }
    // A block on either side where the arch begins, right through the wall
    for (const q of sides)
      pen.box('plain', at + q * (r + 0.08), spring - 0.05, -5.3, 0.22, 0.075, 0.35, white, plain, 0.6, 63)
    // The inside of the arch
    for (let i = 0; i < n; i++) {
      const [a, b] = [spot(i), spot(i + 1)]
      pen.quad(
        'plain',
        [a[0], a[1], -5.4, b[0], b[1], -5.4, b[0], b[1], -5.2, a[0], a[1], -5.2],
        [0, 0, 1, 0, 1, 1, 0, 1],
        trim,
        [0.6, plain, 1, 1],
      )
    }
    for (const q of sides) {
      const x = at + q * r,
        [m, l] = q > 0 ? [-5.2, -5.4] : [-5.4, -5.2]
      pen.quad('plain', [x, 0, m, x, 0, l, x, spring, l, x, spring, m], [0, 0, 0.2, 0, 0.2, 2, 0, 2], trim, [
        0.6,
        plain,
        1,
        1,
      ])
    }
  }
  // Doors to the garden stand open.
  for (const s of sides)
    pen.from(s * 7.07, 0.02, low + 0.045, 0, () => {
      for (const q of sides)
        pen.from(q * 1.52, 0, 0, 0, () => {
          for (const x of sides) pen.box('plain', x * 0.4, 0, 0, 0.1, 2.3, 0.045, white, plain, 0.5)
          for (const [y, tall] of [
            [0, 0.3],
            [2.18, 0.12],
          ])
            pen.box('plain', 0, y, 0, 0.72, tall, 0.045, white, plain, 0.5, 63)
          for (let j = 1; j < 5; j++)
            pen.box('plain', 0, 0.3 + j * 0.376, 0, 0.72, 0.028, 0.03, white, plain, 0.5, 63)
          pen.box('plain', 0, 0.3, 0, 0.028, 1.9, 0.03, white, plain, 0.5)
        })
    })
}
