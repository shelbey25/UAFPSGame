// What only Gorgas Library has inside: its colours, the shelves behind the topmost windows, and the signs,
// pictures, screens and elevators on its walls. Everything else is drawn from the plan by interior-rooms.js.
import { sides } from './blueprint.js'
import * as plan from './gorgas.js'
import { KIND } from './interior-finishes.js'
import { quarter, tone } from './interior-draw.js'
import { furnish, luck, shuffle, volumes } from './interior-furniture.js'

const { plain, wood, metal, wall, rail, ashlar, twotone, panelled, cloth } = KIND
const { columns, levels } = plan
// Colour and kind of every room's walls, of the columns and of the frames around doorways
export const paint = {
  walls: {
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
  },
  column: (k, u) =>
    [
      [0xa9a08c, plain],
      [0x9c9992, wall],
      [0xddd6c6, k === 2 && Math.abs(u) > 23 ? wall : rail],
      [0xcfc8b8, wall],
    ][k],
  casing({ look, level, n0, n1 }) {
    if (n0 > 0.8 && n1 < 1.2) return null // The gap in the folding partition
    if (look === 'well' || level === 0) return [0x4d5559, plain]
    return level === 1 ? [0x8a8379, plain] : [0x8b5a33, wood]
  },
  floor: (k) => 'floor' + k,
}
const street = new Set(['bench', 'bin', 'rack', 'post'])
export const outside = ({ kind, level, v }) => level === 1 && street.has(kind) && v < -23.2
export function furniture(floors) {
  shuffle(20241)
  furnish(plan, floors, outside)
  closed(floors[3])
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
        if (luck() < 0.9) volumes(pen, -1.92 + j * 0.98, 0.087 + r * 0.33, 0.27, 0.9, 0.29, 0.2)
    }
    for (let j = 0; j <= 4; j++) pen.box('plain', -1.95 + j * 0.975, 0, 0.15, 0.03, high - low, 0.3, 0x5c5a50)
  }
}

// ---- Fittings: signs, pictures, screens, elevators --------------------------------------------------------
// `facing` is the direction a thing on a wall looks: n, s, e or w.
const yaws = { s: 0, e: quarter, n: Math.PI, w: -quarter }
export function dress(floors) {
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
