// What only the Alpha Omicron Pi house has outside, after a photograph: red brick wings with limestone quoins, a white
// porch two storeys high with a balcony, a dentilled cornice, dormers behind a criss-cross balustrade and a hipped roof.
import * as T from './three.module.js'
import { ease, sides } from './blueprint.js'
import * as plan from './aoii.js'
import { beam, letters, rail, windowGrid } from './facade-parts.js'
import { KIND } from './interior-finishes.js'
import { dim, turned } from './interior-lamps.js'
import { outside } from './aoii-rooms.js'
import { face, facing, level, upon } from './interior-shell.js'

const {
  annex,
  bay,
  chimneys,
  deck,
  dormers,
  eaves,
  furniture,
  garden,
  hip,
  lamps,
  levels,
  outdoors,
  panes,
  parapet,
  posts,
} = plan
const { porch, wing, rear, back, near, far, bulge } = plan.face
const pi = Math.PI,
  quarter = pi / 2
const white = 0xfffdf4,
  limestone = 0xcbbb9d,
  // Shutters and iron. The sky adds blue to whatever is dark, so these lean toward brown.
  slate = new T.Color(0.046, 0.032, 0.014),
  gloom = new T.Color(0.016, 0.009, 0.002), // Between the slats
  black = new T.Color(0.021, 0.012, 0.003),
  // The low sun is behind the house, so whatever faces the street or the right starts out brighter.
  sunny = [1.12, 0.74, 0.5],
  sunless = [2, 1.3, 0.8],
  pale = [0.9, 0.78, 0.6],
  paving = [1.75, 1.6, 1.36],
  paver = [1.9, 1.05, 0.52],
  // Ceilings outside get warm light from the ground and floors blue light from the sky. Their paint makes up for it.
  overhead = [1.1, 1.5, 1.95],
  underfoot = [0.44, 0.36, 0.28],
  shingle = [1.5, 1.32, 1.14],
  stack = [1.35, 0.86, 0.56]
export const facade = {
  skins: { brick: ['brick', sunny], stone: ['ashlar', pale] },
  tone: (type, axis, out) => type === 'brick' && out > 0 && sunless,
  casement: 0xfbf8ee,
  rebate: [0.36, 0.33, 0.28],
  sill: limestone,
  jamb: ({ look }) => (look === 'brick' ? ['plain', white] : ['ashlar', limestone]),
  bars: { outside: 0xfbf8ee, inside: () => 0xe9e5da, edge: 0.4 },
  trim: () => [0xe6e1d6, KIND.plain],
  leaf(b, { along, w, y0, y1 }, p) {
    // The doors at the front and the back stand open inside. Those at the sides are folded back against the wall.
    if (along === 'v') {
      const slab = (x, y, l, h, t, hex) => {
        const [u, , v] = p(w + 0.06 + x, 0, 0.05 + t / 2)
        b.box(u, y, v, t, h, l, hex)
      }
      slab(0, (y0 + y1) / 2, w - 0.05, y1 - y0 - 0.05, 0.05, 0x2b1a13)
      for (const s of sides)
        for (const [y, h] of [
          [0.5, 0.62],
          [1.45, 0.95],
        ])
          slab((s * w) / 4.4, y, w * 0.34, h, 0.064, 0x3a2419)
      slab(w / 2 - 0.14, 1.02, 0.05, 0.22, 0.12, 0xb48a3c)
    }
    return [0xe6e1d6, KIND.plain]
  },
}

// ---- Porch -----------------------------------------------------------------------------------------------
function portico(b, group) {
  const edge = 16.43,
    mid = 16.06,
    side = 12.79
  // Floor with a border of brick
  b.box(
    0,
    0.004,
    (porch + edge) / 2 - 0.1,
    26.1,
    0.03,
    edge - porch + 0.25,
    new T.Color(...paving),
    'concrete',
  )
  b.box(0, 0.006, edge + 0.1, 26.6, 0.034, 0.3, new T.Color(...paver), 'brick')
  for (const s of sides)
    b.box(s * 13.15, 0.006, (porch + edge) / 2, 0.3, 0.034, edge - porch, new T.Color(...paver), 'brick')
  const post = (u, v, w, d) => {
    for (const [y, h, grow] of [
      [0.02, 0.16, 0.14],
      [0.18, 0.1, 0.09],
      [0.28, 0.05, 0.05],
      [0.33, eaves - 0.33, 0],
      [eaves - 0.62, 0.06, 0.05],
      [eaves - 0.34, 0.08, 0.05],
      [eaves - 0.26, 0.1, 0.1],
      [eaves - 0.16, 0.16, 0.17],
    ])
      b.box(u, y + h / 2, v, w + grow, h, d + grow, white)
  }
  for (const u of posts) post(u, mid, 0.5, 0.5)
  for (const s of sides) post(s * side, porch + 0.08, 0.5, 0.18)
  // Entablature: two bands, a frieze with the letters, dentils and a cornice
  const layer = (y, h, out, hex = white) => {
    b.box(0, y + h / 2, mid, 2 * side + 0.56 + 2 * out, h, 0.56 + 2 * out, hex)
    for (const s of sides) b.box(s * side, y + h / 2, (porch + mid) / 2, 0.56 + 2 * out, h, mid - porch, hex)
  }
  layer(eaves, 0.17, 0)
  layer(eaves + 0.17, 0.16, 0.03)
  layer(eaves + 0.33, 0.05, 0.07)
  layer(eaves + 0.38, 0.32, 0.01)
  layer(eaves + 0.7, 0.05, 0.06)
  layer(eaves + 0.75, 0.11, 0.05)
  layer(eaves + 0.86, 0.11, 0.42)
  layer(eaves + 0.97, 0.13, 0.52)
  const front = mid + 0.28,
    end = side + 0.28
  for (let i = -61; i <= 61; i++) b.box(i * 0.215, eaves + 0.8, front + 0.1, 0.12, 0.11, 0.14, white)
  for (const s of sides)
    for (let i = 0; i < 22; i++)
      b.box(s * (end + 0.1), eaves + 0.8, front - 0.1 - i * 0.215, 0.14, 0.11, 0.12, white)
  letters(group, 'ΑΟΠ', 0, eaves + 0.545, front + 0.018, 0.9, 0.27, '#2b2724')
  // Ceiling, divided by a beam from every column to the wall, and the flat roof on top
  const joist = (u, y, v0, v1) => {
    b.box(u, y + 0.07, (v0 + v1) / 2, 0.42, 0.14, v1 - v0, white)
    const c = [
      u - 0.21,
      y - 0.002,
      v0,
      u + 0.21,
      y - 0.002,
      v0,
      u + 0.21,
      y - 0.002,
      v1,
      u - 0.21,
      y - 0.002,
      v1,
    ]
    face(b, 'plain', c, level(c), overhead)
  }
  const sheet = (u, v0, v1, y, up, type, hex) => {
    const c = up ? [-u, y, v1, u, y, v1, u, y, v0, -u, y, v0] : [-u, y, v0, u, y, v0, u, y, v1, -u, y, v1]
    face(b, type, c, level(c), hex)
  }
  sheet(side, porch, mid, eaves + 0.03, false, 'plain', overhead)
  for (const u of [-10.48, -5.24, 0, 5.24, 10.48].map((u) => u + 2.62).slice(0, 4))
    joist(u, eaves - 0.1, porch, mid - 0.28)
  // White under the beam that rests on the columns as well
  const lintel = (u0, u1, v0, v1) => {
    const c = [u0, eaves - 0.003, v0, u1, eaves - 0.003, v0, u1, eaves - 0.003, v1, u0, eaves - 0.003, v1]
    face(b, 'plain', c, level(c), overhead)
  }
  lintel(-end, end, mid - 0.28, front)
  for (const s of sides) lintel(...(s < 0 ? [-end, -side + 0.28] : [side - 0.28, end]), porch, mid - 0.28)
  sheet(end + 0.4, 10.9, front + 0.4, parapet + 0.012, true, 'plain', underfoot)

  // Balustrade: pedestals over the columns, with crossed laths between them
  const pedestal = (u, v) => {
    b.box(u, parapet + 0.53, v, 0.56, 1.06, 0.56, white)
    b.box(u, parapet + 0.09, v, 0.68, 0.16, 0.68, white)
    b.box(u, parapet + 1.09, v, 0.74, 0.1, 0.74, white)
    b.box(u, parapet + 1.17, v, 0.62, 0.07, 0.62, white)
  }
  const fence = (u0, v0, u1, v1) => {
    const [du, dv] = [u1 - u0, v1 - v0],
      long = Math.hypot(du, dv),
      many = Math.max(1, Math.round(long / 1.12)),
      spot = (f) => [u0 + du * f, v0 + dv * f]
    for (const [y, h] of [
      [0.12, 0.07],
      [0.93, 0.1],
    ])
      beam(b, u0, parapet + y, v0, du, 0, dv, h, white)
    const lath = (f0, y0, f1, y1, thick = 0.042) => {
      const [p, q] = [spot(f0), spot(f1)]
      beam(b, p[0], parapet + y0, p[1], q[0] - p[0], y1 - y0, q[1] - p[1], thick, white)
    }
    for (let i = 0; i < many; i++) {
      const [f0, f1] = [i / many, (i + 1) / many],
        m = (f0 + f1) / 2,
        [low, high] = [0.15, 0.89]
      lath(f0, low, f1, high)
      lath(f0, high, f1, low)
      for (const [a, c] of [
        [f0, low],
        [f0, high],
        [f1, low],
        [f1, high],
      ])
        lath(a, 0.52, (a + m) / 2, (c + 0.52) / 2 + (c - 0.52) * 0.0)
      if (i) lath(f0, low, f0, high, 0.055)
      // A small diamond where they cross
      const w = (f1 - f0) * 0.2
      for (const s of sides) for (const t of sides) lath(m + s * w, 0.52, m, 0.52 + t * 0.15)
    }
  }
  for (const u of posts) pedestal(u, mid)
  const row = [...posts].sort((p, q) => p - q)
  for (let i = 1; i < row.length; i++) fence(row[i - 1] + 0.28, mid, row[i] - 0.28, mid)
  for (const s of sides) {
    pedestal(s * side, porch + 0.42)
    fence(s * side, mid - 0.28, s * side, porch + 0.7)
  }
}

function balcony(b) {
  const { u, v, low } = deck,
    up = levels[2].y
  b.box(0, (low + up) / 2, (porch + v) / 2, 2 * u - 0.1, up - low - 0.01, v - porch - 0.1, white)
  for (const [y, h, out] of [
    [low, 0.1, 0],
    [low + 0.1, 0.2, -0.03],
    [up - 0.09, 0.09, 0.05],
  ])
    b.box(0, y + h / 2, (porch + v) / 2 + out / 2, 2 * u + 2 * out, h, v - porch + out, white)
  const floor = [-u, up + 0.008, v, u, up + 0.008, v, u, up + 0.008, porch, -u, up + 0.008, porch]
  face(b, 'plain', floor, level(floor), underfoot)
  const under = [
    -u + 0.1,
    low - 0.004,
    porch,
    u - 0.1,
    low - 0.004,
    porch,
    u - 0.1,
    low - 0.004,
    v - 0.1,
    -u + 0.1,
    low - 0.004,
    v - 0.1,
  ]
  face(b, 'plain', under, level(under), overhead)
  // Black iron between posts, with a double rail at the top
  const [a, e] = [u - 0.07, v - 0.07]
  rail(b, -a, up, e, 2 * a, 0, 0, 132, 1)
  for (const s of sides) rail(b, s * a, up, porch, 0, 0, e - porch, 33, 1)
  for (const y of [0.09, 0.86]) {
    beam(b, -a, up + y, e, 2 * a, 0, 0, 0.03, black)
    for (const s of sides) beam(b, s * a, up + y, porch, 0, 0, e - porch, 0.03, black)
  }
  for (const x of [-a, -bay / 2, bay / 2, a]) {
    b.box(x, up + 0.54, e, 0.055, 1.08, 0.055, black, 'iron')
    b.oval(x, up + 1.1, e, 0.09, 0.09, 0.09, black, 'iron')
  }
}

// ---- Brick wings -----------------------------------------------------------------------------------------
// A cornice along a wall whose face is at `n`, between a and c. Corners meet because every layer runs on a little.
function cornice(b, along, n, out, a, c) {
  const strip = (y, h, d, hex = white) => {
    const long = c - a + 2 * d,
      mid = (a + c) / 2,
      at = n + (out * (d - 0.1)) / 2
    if (along === 'u') b.box(mid, y + h / 2, at, long, h, d + 0.1, hex)
    else b.box(at, y + h / 2, mid, d + 0.1, h, long, hex)
  }
  strip(6.86, 0.12, 0.05)
  strip(6.98, 0.3, 0.035)
  strip(7.28, 0.06, 0.08)
  strip(7.34, 0.14, 0.06)
  strip(7.48, 0.05, 0.22)
  strip(7.53, 0.15, 0.42)
  strip(7.68, 0.1, 0.46)
  strip(7.78, 0.17, 0.54)
  const many = Math.round((c - a) / 0.22)
  for (let i = 0; i <= many; i++) {
    const s = a + ((c - a) * i) / many,
      at = n + out * 0.12
    if (along === 'u') b.box(s, 7.41, at, 0.12, 0.13, 0.14, white)
    else b.box(at, 7.41, s, 0.14, 0.13, 0.12, white)
  }
}
// Long and short stones by turns up a corner that points toward (su, sv)
function quoins(b, u, v, su, sv, deep = 0.64) {
  const course = 0.4
  for (let i = 0; i < 17; i++) {
    const [l, d] = i % 2 ? [deep, 0.31] : [0.31, deep],
      out = 0.035
    b.box(
      u + (su * (out - l)) / 2,
      0.06 + (i + 0.5) * course,
      v + (sv * (out - d)) / 2,
      l + out,
      course - 0.022,
      d + out,
      i % 3 ? limestone : 0xe0d3bb,
    )
  }
}
function shutters(b) {
  for (const p of panes) {
    if (p.kind !== 'sash' || p.style || p.w > 1.5 || (p.along === 'u' && p.out < 0)) continue
    const spot = facing(p),
      { along, w, y0, y1 } = p,
      wide = 0.47,
      h = y1 - y0 + 0.2,
      mid = (y0 + y1) / 2
    const slab = (x, y, l, tall, d, t, hex) => {
      const [u, , v] = spot(x, 0, 0.2 + d + t / 2)
      b.box(u, y, v, along === 'u' ? l : t, tall, along === 'u' ? t : l, hex)
    }
    for (const s of sides) {
      const x = s * (w / 2 + ease + 0.03 + wide / 2)
      slab(x, mid, wide, h, 0.012, 0.03, gloom)
      for (const q of sides) slab(x + q * (wide / 2 - 0.035), mid, 0.07, h, 0.03, 0.032, slate)
      for (const y of [mid - h / 2 + 0.05, mid, mid + h / 2 - 0.05])
        slab(x, y, wide - 0.1, 0.1, 0.03, 0.03, slate)
      // Every slat is one sloping face, so that no thin edges glint in the distance.
      const n = 22,
        r = wide / 2 - 0.065,
        out = along === 'u' ? p.out : -p.out,
        tall = ((h - 0.2) / n) * 0.7
      for (let i = 0; i < n; i++) {
        const low = mid - h / 2 + 0.1 + ((h - 0.2) * i) / n
        const c = [
          [x - out * r, low, 0.264],
          [x + out * r, low, 0.264],
          [x + out * r, low + tall, 0.244],
          [x - out * r, low + tall, 0.244],
        ].flatMap(([q, y, d]) => {
          const [u, , v] = spot(q, 0, d)
          return [u, y, v]
        })
        face(b, 'plain', c, upon(c), slate.toArray())
      }
    }
  }
}

// ---- Roofs -----------------------------------------------------------------------------------------------
function roofs(b) {
  const { u, front, rear: behind, low, high, ridge, run } = hip
  // Up each slope the shingles are measured along it.
  const plane = (c, hex = shingle) => {
    const [ax, , az] = c,
      [dx, dz] = [c[3] - ax, c[5] - az],
      wide = Math.hypot(dx, dz),
      [ux, uz] = [dx / wide, dz / wide]
    const uv = [0, 3, 6, 9].flatMap((i) => {
      const [x, y, z] = [c[i] - ax, c[i + 1] - c[1], c[i + 2] - az],
        s = x * ux + z * uz
      return [s, Math.hypot(y, Math.hypot(x - s * ux, z - s * uz))]
    })
    face(b, 'roof', c, uv, hex)
  }
  plane([-u, low, front, u, low, front, run, high, ridge, -run, high, ridge])
  plane([u, low, behind, -u, low, behind, -run, high, ridge, run, high, ridge])
  plane([u, low, front, u, low, behind, run, high, ridge, run, high, ridge])
  plane([-u, low, behind, -u, low, front, -run, high, ridge, -run, high, ridge])
  // Lower roof over the dining hall wing. Its ridge runs into the slope behind.
  const { u: w, end, high: top, run: r, ridge: head, meets } = annex
  plane([w, low, end, -w, low, end, -r, top, head, r, top, head])
  plane([w, low, behind, w, low, end, r, top, head, r, top, meets])
  plane([-w, low, end, -w, low, behind, -r, top, meets, -r, top, head])
  plane(
    [-r, top, head, r, top, head, r, top, meets, -r, top, meets].map((x, i) => (i % 3 === 1 ? x + 0.002 : x)),
  )
  const cap = (p, q) =>
    beam(b, ...p, q[0] - p[0], q[1] - p[1], q[2] - p[2], 0.13, new T.Color(0.2, 0.18, 0.165))
  cap([-run, high, ridge], [run, high, ridge])
  for (const s of sides) {
    cap([s * u, low, front], [s * run, high, ridge])
    cap([s * u, low, behind], [s * run, high, ridge])
    cap([s * w, low, end], [s * r, top, head])
    // The eaves step forward in front of the first bays beside the porch.
    b.box(s * 15.5, 7.93, 11.3, 4.9, 0.05, 1.1, new T.Color(...underfoot))
  }
}
// A small gabled window house on a slope of the main roof. Its front is at (u, v) and looks the way of `yaw`.
function dormer(b, u, v, yaw, foot) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)],
    w = 1.6,
    eave = foot + 1.98,
    rise = 0.8,
    slope = Math.atan2(rise, w / 2 + 0.16)
  const box = (x, y, z, l, h, d, hex, type, rx, rz) =>
    b.box(u + x * c + z * s, y, v - x * s + z * c, l, h, d, hex, type, yaw, rx, rz)
  const flat = (list, hex, type = 'plain') => {
    const c4 = list.flatMap(([x, y, z]) => [u + x * c + z * s, y, v - x * s + z * c])
    face(
      b,
      type,
      c4,
      list.flatMap(([x, y, z]) => [
        type === 'roof' ? z : x,
        type === 'roof' ? -Math.hypot(x, y - eave - 0.2 - rise) : y,
      ]),
      hex,
    )
  }
  box(0, foot + 0.6, -2.3, w, 3, 4.6, white)
  windowGrid(b, u + 0.012 * s, foot + 1.06, v + 0.012 * c, 0.84, 1.34, 3, 4, 0xfbf8ee, yaw)
  for (const q of sides) {
    box(q * (w / 2 - 0.12), foot + 0.98, 0.03, 0.22, 1.96, 0.07, white)
    box(q * (w / 2 - 0.12), foot + 1.85, 0.05, 0.28, 0.1, 0.12, white)
  }
  box(0, eave + 0.03, -2.1, w + 0.34, 0.13, 4.6, white)
  box(0, eave + 0.02, 0.11, w + 0.42, 0.15, 0.24, white)
  const half = w / 2 + 0.16
  flat(
    [
      [-half, eave + 0.08, 0.06],
      [half, eave + 0.08, 0.06],
      [0, eave + 0.08 + rise, 0.06],
      [0, eave + 0.08 + rise, 0.06],
    ],
    white,
  )
  for (const q of sides) {
    // Raking cornice and roof
    box(
      (q * half) / 2,
      eave + 0.13 + rise / 2,
      0.12,
      Math.hypot(half, rise) + 0.16,
      0.12,
      0.26,
      white,
      'plain',
      0,
      -q * slope,
    )
    const roof = [
      [q * (half + 0.12), eave + 0.08 - 0.1, 0.24],
      [q * (half + 0.12), eave + 0.08 - 0.1, -5.9],
      [0, eave + 0.2 + rise, -5.9],
      [0, eave + 0.2 + rise, 0.24],
    ]
    flat(q > 0 ? roof : [...roof].reverse(), shingle, 'roof')
  }
}
function stacks(b) {
  for (const { u, v, w, d, top } of chimneys) {
    const y = 8.6
    b.box(u, (y + top - 0.7) / 2, v, w, top - 0.7 - y, d, new T.Color(...stack), 'brick')
    for (const [h, tall, grow] of [
      [top - 0.7, 0.14, 0.1],
      [top - 0.56, 0.14, 0.2],
      [top - 0.42, 0.24, 0.3],
      [top - 0.18, 0.1, 0.18],
    ])
      b.box(u, h + tall / 2, v, w + grow, tall, d + grow, new T.Color(...stack), 'brick')
    b.box(u, top - 0.05, v, w + 0.1, 0.08, d + 0.1, 0xb9ae9d, 'concrete')
    for (const s of sides) b.cyl(u + s * 0.36, top + 0.14, v, 0.34, 0.36, 0xa8593c)
  }
}

// ---- The open pavilion on the left -----------------------------------------------------------------------
function pavilion(b) {
  const { u0, u1, v0, v1, ceiling, top } = plan.pavilion,
    [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2],
    [w, d] = [u1 - u0, v1 - v0]
  b.box(u, 0.004, v, w + 0.2, 0.03, d + 0.2, new T.Color(...paving), 'concrete')
  const pier = (x, z) => {
    b.box(x, ceiling / 2, z, 0.5, ceiling, 0.5, new T.Color(...sunny), 'brick')
    b.box(x, 0.1, z, 0.58, 0.2, 0.58, limestone)
    b.box(x, ceiling - 0.09, z, 0.6, 0.18, 0.6, limestone)
  }
  for (const z of [v0 + 0.2, -7.9, -3.2, v1 - 0.2]) pier(u0 + 0.2, z)
  for (const z of [v0 + 0.2, v1 - 0.2]) pier(-24.6, z)
  b.box(u, ceiling + 0.17, v, w, 0.33, d, white)
  b.box(u - 0.1, ceiling + 0.38, v, w + 0.3, 0.1, d + 0.4, white)
  b.box(u - 0.2, ceiling + 0.51, v, w + 0.5, 0.18, d + 0.8, white)
  const under = [
    u0,
    ceiling - 0.004,
    v0,
    u1,
    ceiling - 0.004,
    v0,
    u1,
    ceiling - 0.004,
    v1,
    u0,
    ceiling - 0.004,
    v1,
  ]
  face(b, 'plain', under, level(under), overhead)
  const lid = [
    u0 - 0.4,
    top + 0.006,
    v1 + 0.35,
    u1,
    top + 0.006,
    v1 + 0.35,
    u1,
    top + 0.006,
    v0 - 0.35,
    u0 - 0.4,
    top + 0.006,
    v0 - 0.35,
  ]
  face(b, 'plain', lid, level(lid), underfoot)
}

// ---- Lanterns, chairs and plants -------------------------------------------------------------------------
function lanterns(b, pen) {
  for (const l of lamps.slice(outdoors)) {
    const [, , , , y0, y1] = l.box,
      { u, v } = l
    // Four posts around the glass, a flared roof and a ring on top
    for (const s of sides)
      for (const t of sides) b.box(u + s * 0.1, y0 + 0.21, v + t * 0.1, 0.02, 0.32, 0.02, black, 'iron')
    b.box(u, y0 + 0.04, v, 0.25, 0.03, 0.25, black, 'iron')
    b.cyl(u, y0, v, 0.07, 0.07, black, 'iron')
    b.box(u, y0 + 0.38, v, 0.27, 0.03, 0.27, black, 'iron')
    b.box(u, y0 + 0.42, v, 0.17, 0.06, 0.17, black, 'iron')
    b.cyl(u, y1 - 0.01, v, 0.06, 0.09, black, 'iron')
    if (l.wall) {
      b.box(u, y0 + 0.34, porch + 0.02, 0.12, 0.46, 0.04, black, 'iron')
      b.box(u, y1 + 0.03, porch + 0.11, 0.03, 0.03, 0.2, black, 'iron')
    } else b.cyl(u, (y1 + (v > 0 ? deck.low : 3)) / 2, v, 0.025, (v > 0 ? deck.low : 3) - y1, black, 'iron')
    pen.move(u, y0, v)
    pen.piece = l.id
    turned(
      pen,
      'lens',
      [
        [0.03, 0.07],
        [0.055, 0.12],
        [0.05, 0.24],
        [0.012, 0.31],
      ],
      dim(l.tint, 1),
      [0.5, 0, 1, 1],
      8,
    )
    pen.piece = null
  }
}
const things = {
  rocker(b, u, y, v, turn) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const box = (x, h, z, w, t, d, rx = 0) =>
      b.box(u + x * c + z * s, y + h, v - x * s + z * c, w, t, d, black, 'plain', turn, rx)
    box(0, 0.42, 0.02, 0.52, 0.035, 0.48, 0.06)
    for (let i = -3; i <= 3; i++) box(i * 0.072, 0.76, -0.27, 0.03, 0.6, 0.016, -0.2)
    box(0, 1.05, -0.33, 0.56, 0.1, 0.03, -0.2)
    box(0, 0.5, -0.22, 0.54, 0.05, 0.03, -0.2)
    for (const q of sides) {
      box(q * 0.27, 0.62, 0.02, 0.07, 0.03, 0.56)
      box(q * 0.26, 0.34, 0.24, 0.04, 0.56, 0.04)
      box(q * 0.26, 0.56, -0.28, 0.04, 1.0, 0.04, -0.2)
      for (const [z, h, rx] of [
        [-0.3, 0.05, 0.2],
        [0, 0.022, 0],
        [0.29, 0.05, -0.2],
      ])
        box(q * 0.26, h, z, 0.04, 0.035, 0.32, rx)
    }
  },
  // A clipped ball on a stem, in an urn
  topiary(b, u, y, v) {
    b.profile(
      u,
      y,
      v,
      [
        [0.18, 0],
        [0.19, 0.05],
        [0.08, 0.1],
        [0.07, 0.2],
        [0.2, 0.32],
        [0.24, 0.5],
        [0.27, 0.54],
        [0.25, 0.57],
        [0, 0.55],
      ],
      1,
      1,
      1,
      0x2a2b2c,
    )
    b.cyl(u, y + 0.95, v, 0.045, 0.85, 0x5b4632, 'bark')
  },
}
// Walks, mulch under the bushes, and the bushes' dense middles. Their leaves grow in grove.js.
function yard(b) {
  b.box(0, 0.006, (16.68 + 21.1) / 2, 2.7, 0.03, 21.1 - 16.68, new T.Color(...paving), 'concrete')
  const path = 19.5
  b.box(path, 0.006, (11 + 21.1) / 2, 1.9, 0.03, 10.1, new T.Color(...paver), 'brick')
  for (const s of sides)
    b.box(path + s * 1.05, 0.008, (11 + 21.1) / 2, 0.2, 0.034, 10.1, new T.Color(...paving), 'concrete')
  for (const [u0, u1, v0, v1] of garden.beds)
    b.box((u0 + u1) / 2, 0.004, (v0 + v1) / 2, u1 - u0, 0.03, v1 - v0, 0x7d5a42, 'bark')
  for (const [u, v, r, h, y = 0] of garden.bushes)
    if (h > 3 * r)
      b.add(new T.ConeGeometry(0.5, 1, 12), u, h * 0.5, v, r * 1.7, h * 0.92, r * 1.7, 0x3c4d25, 'grass')
    else b.oval(u, y + h * (y ? 0.5 : 0.4), v, r * 1.82, h * (y ? 0.9 : 1), r * 1.82, 0x3f5026, 'grass')
}

export function shell(b, floors, { walls, sashes, doorways }, group) {
  walls(b)
  sashes(b, floors)
  doorways(b, floors)
  portico(b, group)
  balcony(b)
  for (const s of sides) {
    const run = (a, c) => (s < 0 ? [-c, -a] : [a, c])
    cornice(b, 'u', porch, 1, ...run(13.1, near))
    cornice(b, 'v', s * near, s, wing, porch)
    cornice(b, 'u', wing, 1, ...run(near, far))
    cornice(b, 'v', s * far, s, rear, wing)
    cornice(b, 'u', rear, -1, ...run(bulge, far))
    cornice(b, 'v', s * bulge, s, back, rear)
    quoins(b, s * near, porch, s, 1)
    quoins(b, s * far, wing, s, 1)
    quoins(b, s * far, rear, s, -1)
    quoins(b, s * bulge, back, s, -1)
    // A plain band of brick stands out along the ground.
    for (const [u, v, w, d] of [
      [s * 15.2, porch + 0.02, 4.2, 0.04],
      [s * 19.75, wing + 0.02, 4.9, 0.04],
    ])
      b.box(u, 0.2, v, w, 0.4, d, new T.Color(...sunless), 'brick')
  }
  cornice(b, 'u', back, -1, -bulge, bulge)
  shutters(b)
  roofs(b)
  for (const { u, v, turn, foot } of dormers) dormer(b, u, v, turn * quarter, foot)
  stacks(b)
  pavilion(b)
  lanterns(b, floors[1])
  for (const f of furniture) if (outside(f)) things[f.kind](b, f.u, f.y, f.v, f.turn * quarter)
  yard(b)
  under(b)
}
// White paint looks tan from below in the light that comes up from the ground, and limestone even more so. Whatever is
// pale and faces down gets the shade that ceilings outside have.
function under(b) {
  for (const [type, extra] of [
    ['plain', [1, 1, 1]],
    ['ashlar', [0.92, 0.98, 1.3]],
  ]) {
    const { normals, rgb } = b.parts.get(type)
    for (let i = 0; i < rgb.length; i += 3) {
      if (normals[i + 1] > -0.98 || rgb[i + 2] < 0.25 || rgb[i + 2] > 1) continue
      for (let k = 0; k < 3; k++) rgb[i + k] *= overhead[k] * extra[k]
    }
  }
}
