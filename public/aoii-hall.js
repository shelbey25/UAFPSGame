// The oval stair hall of the Alpha Omicron Pi house, after a photograph: a stair that hugs a curved wall two storeys
// high, a gallery around the opening above it, a dome with taupe panels and a great gold ring of candles.
import { sides } from './blueprint.js'
import * as plan from './aoii.js'
import { quarter, tone } from './interior-draw.js'
import { KIND, slabs } from './interior-finishes.js'
import { candle, turned } from './interior-lamps.js'

const { plain, wood, metal, wall, hall: plaster } = KIND
const { dome, eye, gallery, levels, oval, passages, panes, reachOf, ring, round, winding } = plan
const up = levels[2].y,
  under = levels[1].ceiling,
  { lane } = oval,
  TAU = Math.PI * 2
export const cream = 0xe9e1d0,
  white = 0xeae6dc,
  mahogany = 0x2c1a12
const pale = 0xd8d0c7,
  gold = 0xc2923a,
  square = [0, 0, 1, 0, 1, 1, 0, 1]
const at = (t, off, y) => {
  const [u, v] = round(t, off)
  return [u, y, v]
}
// Toward the middle of the hall from the wall at angle t
const inward = (t) => {
  const [x, z] = [-oval.b * Math.cos(t), -oval.a * Math.sin(t)],
    size = Math.hypot(x, z)
  return [x / size, z / size]
}
// Steps of at most `size` from one angle to another
const steps = (from, to, size = 0.065) => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / size - 0.001))
  return Array.from({ length: n }, (_, i) => [
    from + ((to - from) * i) / n,
    from + ((to - from) * (i + 1)) / n,
  ])
}
// Draws four corners so that they face the way of `want`, whichever way around they are listed.
function sheet(pen, c, want, hex, look = [0.7, plain, 1, 1], form = 'plain', uv = square) {
  const [p, q] = [0, 3].map((i) => [c[i + 6] - c[i], c[i + 7] - c[i + 1], c[i + 8] - c[i + 2]]),
    n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) {
    c = [9, 6, 3, 0].flatMap((i) => c.slice(i, i + 3))
    uv = [6, 4, 2, 0].flatMap((i) => uv.slice(i, i + 2))
  }
  pen.quad(form, c, uv, tone(hex), look)
}
// Pulls a moulding around the hall. `line` lists how far in from the wall and how high it goes; whoever follows it has
// the room on their right. Tall walls keep their height above the floor at `base` for the shader.
function sweep(pen, from, to, line, hex, kind = plain, rough = 0.65, base = 0) {
  const rgb = tone(hex)
  for (const [a, b] of steps(from, to)) {
    const [[ax, az], [bx, bz]] = [inward(a), inward(b)]
    for (let j = 1; j < line.length; j++) {
      const [[d0, h0], [d1, h1]] = [line[j - 1], line[j]],
        len = Math.hypot(d1 - d0, h1 - h0) || 1,
        [out, rise] = [(h1 - h0) / len, (d0 - d1) / len]
      const c = [at(a, d0, h0), at(b, d0, h0), at(b, d1, h1), at(a, d1, h1)].flat(),
        bend = [ax * out, rise, az * out, bx * out, rise, bz * out]
      pen.quad('plain', c, square, rgb, [rough, kind, 1, 1], [...bend, ...bend.slice(3), ...bend.slice(0, 3)])
      if (kind !== plaster) continue
      const { look } = pen.form('plain'),
        e = look.length - 16
      for (let i = 0; i < 4; i++) look[e + i * 4 + 2] = c[i * 3 + 1] - base
    }
  }
}
// Floor or ceiling between two distances from the wall
function band(pen, form, from, to, off0, off1, y, facing, size) {
  const m = slabs[form]?.size || 1
  for (const [a, b] of steps(from, to, size)) {
    const c = [at(b, off0, y), at(a, off0, y), at(a, off1, y), at(b, off1, y)].flat(),
      uv = [0, 3, 6, 9].flatMap((i) => [c[i] / m, c[i + 2] / m])
    sheet(pen, c, [0, facing, 0], [1, 1, 1], [1, plain, 9, 9], 'slab:' + form, uv)
  }
}
const bars = (pen, points, thick, hex, kind = wood, rough = 0.3) => {
  for (let i = 1; i < points.length; i++)
    pen.bar('plain', points[i - 1], points[i], thick, hex, kind, rough, 8)
}

// ---- The wall and the ways through it --------------------------------------------------------------------
function walls(floors) {
  for (const [k, y0, y1] of [
    [1, 0, up],
    [2, up, oval.spring + 0.05],
  ]) {
    const pen = floors[k].move(0, 0, 0),
      gaps = passages[k].map((p) => ({ ...p, reach: reachOf(p) })),
      ends = k > 1 ? [gallery.from, gallery.to - TAU] : [],
      stops = [-Math.PI, Math.PI, ...ends, ...gaps.flatMap((g) => g.reach)].sort((a, b) => a - b)
    for (let i = 1; i < stops.length; i++) {
      const mid = (stops[i - 1] + stops[i]) / 2,
        gap = gaps.find(({ reach: [p, q] }) => mid > p && mid < q),
        // No skirting where the wall rises past the stair
        base = k > 1 && mid < gallery.from && mid > gallery.to - TAU ? -9 : y0
      const strip = (a, b) =>
        b > a + 0.01 &&
        sweep(
          pen,
          stops[i - 1],
          stops[i],
          [
            [0, a],
            [0, b],
          ],
          pale,
          plaster,
          0.85,
          base,
        )
      if (!gap) strip(y0, y1)
      else {
        strip(y0, gap.y0)
        strip(gap.y1, y1)
      }
    }
    for (const gap of gaps) mouth(pen, k, gap)
  }
}
// The sides, head and floor of one opening, and the trim around it
function mouth(pen, k, { along, s, at: mid, w, y0, y1, glazed, reach: [t0, t1] }) {
  const flat = along === 'u',
    [half, middle, across] = flat ? [oval.a, oval.u, oval.b] : [oval.b, oval.v, oval.a],
    base = flat ? oval.v : oval.u,
    edge = (a) => base + s * across * Math.sqrt(1 - ((a - middle) / half) ** 2),
    far = flat ? (s > 0 ? 7.1 : glazed ? -2.6 : -2.7) : s * 4.1,
    spot = (a, n, y) => (flat ? [a, y, n] : [n, y, a]),
    [a0, a1] = [mid - w / 2, mid + w / 2]
  // The lining stands clear of the end of the wall behind it.
  for (const [end, d] of [
    [a0, 1],
    [a1, -1],
  ]) {
    const a = end + d * 0.012
    sheet(
      pen,
      [spot(a, edge(end), y0), spot(a, far, y0), spot(a, far, y1), spot(a, edge(end), y1)].flat(),
      spot(d, 0, 0),
      white,
      [0.6, plain, 1, 1],
    )
  }
  const n = Math.ceil(w / 0.3)
  for (let i = 0; i < n; i++) {
    const [a, b] = [a0 + (w * i) / n, a0 + (w * (i + 1)) / n]
    for (const [end, dir] of [[y1, -1], ...(glazed ? [[y0, 1]] : [])]) {
      const y = end + dir * 0.012
      sheet(
        pen,
        [spot(a, edge(a), y), spot(b, edge(b), y), spot(b, far, y), spot(a, far, y)].flat(),
        [0, dir, 0],
        white,
      )
    }
    // Upstairs the floor of the gallery reaches through the wall.
    if (k === 2 && !glazed) {
      const c = [
        spot(a, edge(a) - s * 0.05, up - 0.003),
        spot(b, edge(b) - s * 0.05, up - 0.003),
        spot(b, far, up - 0.003),
        spot(a, far, up - 0.003),
      ].flat()
      sheet(
        pen,
        c,
        [0, 1, 0],
        [1, 1, 1],
        [1, plain, 9, 9],
        'slab:walnut',
        [0, 3, 6, 9].flatMap((j) => [c[j] / 2.6, c[j + 2] / 2.6]),
      )
    }
  }
  if (glazed) return
  // Casing that follows the curve on this side, and a flat one where the opening meets the next room
  const wide = 0.15 / (flat ? oval.a : oval.b),
    trim = (from, to, lo, hi) =>
      sweep(
        pen,
        from,
        to,
        [
          [0, lo],
          [0.035, lo],
          [0.035, hi],
          [0, hi],
        ],
        white,
      )
  trim(t0 - wide, t0 + 0.004, y0, y1 + 0.17)
  trim(t1 - 0.004, t1 + wide, y0, y1 + 0.17)
  trim(t0, t1, y1 - 0.013, y1 + 0.17)
  sweep(
    pen,
    t0 - wide * 1.4,
    t1 + wide * 1.4,
    [
      [0, y1 + 0.17],
      [0.07, y1 + 0.19],
      [0.07, y1 + 0.23],
      [0, y1 + 0.24],
    ],
    white,
  )
  const yaw = flat ? (s > 0 ? 0 : Math.PI) : s * quarter
  pen.from(...spot(mid, far, y0), yaw, () => {
    for (const q of sides)
      pen.box('plain', q * (w / 2 + 0.058), 0, 0.012, 0.144, y1 - y0 + 0.13, 0.026, white, plain, 0.5)
    pen.box('plain', 0, y1 - y0 - 0.014, 0.012, w, 0.144, 0.026, white, plain, 0.5, 63)
    pen.box('plain', 0, y1 - y0 + 0.13, 0.02, w + 0.34, 0.045, 0.06, white, plain, 0.5, 63)
  })
}

// ---- The stair -------------------------------------------------------------------------------------------
// The line through the edges of the treads, flat along the landing
const slope = (() => {
  const line = []
  for (const { t0, t1, y } of winding) {
    line.push([t0, y])
    if (t0 - t1 > 0.25) line.push([t1 + 0.03, y])
  }
  return [...line, [winding.at(-1).t1, up]]
})()
const height = (t) => {
  let i = slope.findIndex(([a]) => a <= t)
  if (i < 0) i = slope.length - 1
  const [[a, p], [b, q]] = i ? [slope[i - 1], slope[i]] : slope
  return p + ((q - p) * (a - Math.min(a, t))) / (a - b)
}
const baluster = (pen, t, off, low, high) => {
  const [u, v] = round(t, off)
  pen.from(u, low, v, -t, () => {
    pen.box('plain', 0, 0, 0, 0.034, high - low, 0.034, white, plain, 0.5, 51)
    pen.box('plain', 0, 0.1, 0, 0.044, 0.02, 0.044, white, plain, 0.5, 63)
  })
}
const REST = 0.93
function stair(pen) {
  pen.move(0, 0, 0)
  const deep = 0.4,
    open = winding.findIndex(({ y }) => y >= 2.45),
    face = lane + 0.02
  for (const [i, { t0, t1, y }] of winding.entries()) {
    const below = i ? winding[i - 1].y : 0,
      lip = t0 + 0.0085
    // Tread with a rounded edge, riser, and the end that shows past the string
    for (const [a, b] of steps(lip, t1, 0.09)) {
      const c = [at(a, 0, y), at(b, 0, y), at(b, face + 0.03, y), at(a, face + 0.03, y)].flat()
      sheet(pen, c, [0, 1, 0], mahogany, [0.34, wood, 1, 1], 'plain', [0, a, 0, b, lane, b, lane, a])
      sheet(
        pen,
        [
          at(a, face + 0.03, y - 0.04),
          at(b, face + 0.03, y - 0.04),
          at(b, face + 0.03, y),
          at(a, face + 0.03, y),
        ].flat(),
        [inward(a)[0], 0, inward(a)[1]],
        mahogany,
        [0.34, wood, 1, 1],
      )
    }
    const back = [-Math.sin(t0), 0, Math.cos(t0)]
    const across = (t, lo, hi, hex, look) =>
      sheet(pen, [at(t, 0, lo), at(t, face, lo), at(t, face, hi), at(t, 0, hi)].flat(), back, hex, look)
    across(lip, y - 0.04, y, mahogany, [0.34, wood, 1, 1])
    sheet(
      pen,
      [at(lip, 0, y - 0.04), at(lip, face, y - 0.04), at(t0, face, y - 0.04), at(t0, 0, y - 0.04)].flat(),
      [0, -1, 0],
      mahogany,
    )
    across(t0, below, y - 0.04, white)
    // String: closed down to the floor while the stair is low, open with a sloping soffit after that
    for (const [a, b] of steps(t0, t1, 0.09)) {
      const low = (t) => (i < open ? 0 : height(t) - deep),
        want = [inward(a)[0], 0, inward(a)[1]]
      sheet(
        pen,
        [at(a, face, low(a)), at(b, face, low(b)), at(b, face, y - 0.04), at(a, face, y - 0.04)].flat(),
        want,
        white,
      )
      if (i >= open)
        sheet(
          pen,
          [at(a, 0, low(a)), at(b, 0, low(b)), at(b, face, low(b)), at(a, face, low(a))].flat(),
          [0, -1, 0],
          cream,
        )
      // A moulding along the foot of the string, and a white board where the treads meet the wall
      const line = (off, p, q, h, hex) =>
        sheet(pen, [at(a, off, p), at(b, off, q), at(b, off, q + h), at(a, off, p + h)].flat(), want, hex)
      if (i >= open) line(face + 0.012, low(a), low(b), 0.07, cream)
      else line(face + 0.012, height(a) - deep, height(b) - deep, 0.05, cream)
      line(0.014, height(a) - 0.05, height(b) - 0.05, 0.24, white)
    }
    // Two balusters stand on every tread.
    const many = Math.max(2, Math.round((t0 - t1) / 0.045))
    for (let j = 0; j < many; j++) {
      const t = t0 + ((t1 - t0) * (j + 0.3)) / many
      if (i || j) baluster(pen, t, lane - 0.05, y, height(t) + REST - 0.02)
    }
  }
  // Where the soffit starts, a wall closes off the solid part.
  const t = winding[open].t0
  sheet(
    pen,
    [at(t, 0, 0), at(t, face, 0), at(t, face, height(t) - deep), at(t, 0, height(t) - deep)].flat(),
    [Math.sin(t), 0, -Math.cos(t)],
    pale,
    [0.8, wall, 0.3, 3],
  )
  // Plain raised panels on the closed part
  for (const [from, to] of [
    [1, 5],
    [5, 9],
    [9, 13],
  ]) {
    const [a, b] = [winding[from].t0 - 0.03, winding[to].t0 + 0.03],
      top = (t) => height(t) - deep - 0.14
    const edge = (p, q, lo, hi) => {
      for (const [m, n] of steps(p, q, 0.09))
        sheet(
          pen,
          [
            at(m, face + 0.012, lo(m)),
            at(n, face + 0.012, lo(n)),
            at(n, face + 0.012, hi(n)),
            at(m, face + 0.012, hi(m)),
          ].flat(),
          [inward(m)[0], 0, inward(m)[1]],
          cream,
        )
    }
    edge(
      a,
      b,
      () => 0.24,
      () => 0.275,
    )
    edge(a, b, (t) => top(t) - 0.035, top)
    edge(a, a - 0.008, () => 0.24, top)
    edge(b + 0.008, b, () => 0.24, top)
  }
  // Handrails: along the open side, and on brackets along the wall
  const over = (off, h, from = 0) => slope.slice(from).map(([t, y]) => at(t, off, y + h))
  const first = winding[0].t0
  bars(
    pen,
    [at(first + 0.05, lane - 0.05, slope[0][1] + REST - 0.02), ...over(lane - 0.05, REST)],
    0.062,
    mahogany,
  )
  bars(pen, over(0.1, 0.9), 0.046, mahogany)
  for (const [i, [t, y]] of slope.entries())
    if (i % 4 === 1)
      pen.bar('plain', at(t, 0.01, y + 0.82), at(t, 0.1, y + 0.875), 0.018, 0x1d1b1a, metal, 0.4, 5)
  // Newel post at the foot
  const [u, , v] = at(first + 0.03, lane - 0.05, 0)
  pen.from(u, 0, v, 0, () => {
    turned(
      pen,
      'plain',
      [
        [0.085, 0],
        [0.085, 0.09],
        [0.05, 0.12],
        [0.04, 0.3],
        [0.055, 0.62],
        [0.035, 0.9],
        [0.06, 0.98],
        [0.09, 1.05],
        [0.09, 1.09],
        [0.001, 1.13],
      ],
      mahogany,
      [0.3, wood, 1, 1],
    )
  })
}

// ---- The gallery -----------------------------------------------------------------------------------------
function around(floors) {
  const { from, to } = gallery,
    [low, pen] = [floors[1].move(0, 0, 0), floors[2].move(0, 0, 0)]
  band(low, 'sky', from, to, -0.01, lane - 0.4, under, -1)
  band(pen, 'walnut', from, to, -0.01, lane + 0.05, up, 1)
  band(pen, 'cream', from + 0.05, to - 0.12, 0.3, 1.12, up + 0.008, 1)
  // The broad stepped moulding around the opening
  sweep(
    low,
    from,
    to,
    [
      [lane - 0.42, under],
      [lane - 0.42, under - 0.035],
      [lane - 0.3, under - 0.055],
      [lane - 0.29, under - 0.095],
      [lane - 0.17, under - 0.115],
      [lane - 0.13, under - 0.17],
      [lane - 0.03, under - 0.18],
      [lane + 0.01, under - 0.14],
      [lane + 0.01, under + 0.18],
      [lane + 0.04, under + 0.2],
      [lane + 0.06, under + 0.28],
      [lane + 0.06, under + 0.33],
      [lane + 0.03, under + 0.35],
      [lane + 0.05, up],
    ],
    cream,
  )
  // Its end by the stair, seen from below
  const t = from
  const [x, z] = [Math.sin(t), -Math.cos(t)]
  sheet(
    low,
    [at(t, 0, under - 0.02), at(t, lane, under - 0.02), at(t, lane, up), at(t, 0, up)].flat(),
    [x, 0, z],
    cream,
  )
  sheet(
    low,
    [
      at(t, lane - 0.42, under - 0.18),
      at(t, lane, under - 0.18),
      at(t, lane, under),
      at(t, lane - 0.42, under),
    ].flat(),
    [x, 0, z],
    cream,
  )
  const many = Math.round((to - from) / 0.045),
    rest = up + REST + 0.02
  for (let i = 0; i < many; i++)
    baluster(pen, from + ((to - from) * (i + 0.5)) / many, lane - 0.05, up, rest - 0.02)
  bars(
    pen,
    steps(from, to).map(([, b]) => at(b, lane - 0.05, rest)),
    0.062,
    mahogany,
  )
  // Across the end
  for (let i = 1; i < 11; i++) baluster(pen, from + 0.004, (lane * i) / 11, up, rest - 0.02)
  bars(
    pen,
    [at(from, 0, rest), at(from, lane - 0.05, rest), at(from + 0.07, lane - 0.05, rest)],
    0.062,
    mahogany,
  )
  for (const [a, off] of [
    [from, lane - 0.05],
    [to - 0.01, lane - 0.05],
  ]) {
    const [u, v] = round(a, off)
    pen.from(u, up, v, -a, () => {
      pen.box('plain', 0, 0, 0, 0.1, 1.02, 0.1, white, plain, 0.5)
      pen.box('plain', 0, 1.02, 0, 0.13, 0.03, 0.13, mahogany, wood, 0.35, 63)
    })
  }
}

// ---- The dome --------------------------------------------------------------------------------------------
function vault(pen) {
  pen.move(0, 0, 0)
  const spring = oval.spring
  // Cornice with a row of dentils
  sweep(
    pen,
    -Math.PI,
    Math.PI,
    [
      [0, spring - 0.42],
      [0.03, spring - 0.4],
      [0.03, spring - 0.26],
      [0.06, spring - 0.23],
      [0.06, spring - 0.06],
      [0.15, spring],
      [0.19, spring + 0.03],
      [0.19, spring + 0.09],
      [0.02, spring + 0.1],
    ],
    cream,
  )
  const teeth = 170
  for (let i = 0; i < teeth; i++) {
    const t = (i / teeth) * TAU,
      [u, v] = round(t, 0.085)
    pen.from(u, spring - 0.18, v, -t + quarter, () =>
      pen.box('plain', 0, 0, 0, 0.085, 0.085, 0.06, white, plain, 0.6, 59),
    )
  }
  const spot = (s, t, lift = 0) => [
    oval.u + oval.a * s * Math.cos(t),
    dome(s) - lift,
    oval.v + oval.b * s * Math.sin(t),
  ]
  // Looking up from below: normals point down and in.
  const down = (s, t) => {
    const n = [
        (-2 * (oval.crown - spring) * s * Math.cos(t)) / oval.a,
        -1,
        (-2 * (oval.crown - spring) * s * Math.sin(t)) / oval.b,
      ],
      size = Math.hypot(...n)
    return n.map((x) => x / size)
  }
  const shell = (s0, s1, t0, t1, hex, lift) =>
    pen.quad(
      'plain',
      [spot(s1, t0, lift), spot(s1, t1, lift), spot(s0, t1, lift), spot(s0, t0, lift)].flat(),
      square,
      tone(hex),
      [0.85, plaster, 5, 5],
      [down(s1, t0), down(s1, t1), down(s0, t1), down(s0, t0)].flat(),
    )
  const rings = [0.001, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.985]
  for (let j = 1; j < rings.length; j++)
    for (const [a, b] of steps(0, TAU, 0.075)) shell(rings[j - 1], rings[j], a, b, 0xc6beb4)
  // Fourteen panels, narrower toward the top, each with a pale edge
  const count = 14
  for (let i = 0; i < count; i++) {
    const mid = ((i + 0.5) / count) * TAU,
      half = TAU / count / 2
    const wide = (s) => half * (0.42 + 0.3 * s)
    const slab = (s0, s1, trim, hex, lift) => {
      const n = 4
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < n; b++) {
          const [p, q] = [s0 + ((s1 - s0) * a) / 3, s0 + ((s1 - s0) * (a + 1)) / 3],
            edge = (s, f) => mid + (wide(s) - trim / s) * (2 * f - 1)
          pen.quad(
            'plain',
            [
              spot(q, edge(q, b / n), lift),
              spot(q, edge(q, (b + 1) / n), lift),
              spot(p, edge(p, (b + 1) / n), lift),
              spot(p, edge(p, b / n), lift),
            ].flat(),
            square,
            tone(hex),
            [0.85, plaster, 5, 5],
            [down(q, mid), down(q, mid), down(p, mid), down(p, mid)].flat(),
          )
        }
    }
    slab(0.33, 0.9, 0, 0xd3ccc1, 0.012)
    slab(0.345, 0.885, 0.012, 0xa0978d, 0.02)
  }
  // The round medallion the chandelier hangs from
  for (const [s0, s1, hex, lift] of [
    [0.001, 0.25, 0xd3ccc1, 0.02],
    [0.001, 0.225, 0xb0a79c, 0.03],
    [0.001, 0.06, 0xd3ccc1, 0.05],
  ])
    for (const [a, b] of steps(0, TAU, 0.2)) shell(s0, s1, a, b, hex, lift)
}

// ---- The great ring --------------------------------------------------------------------------------------
// One quarter of it, with four candles that go out together
export function quarterRing(pen, { lamp, tint, lens }) {
  pen.move(ring.u, ring.y, ring.v)
  const from = [quarter, 0, Math.PI, Math.PI * 1.5][
      lamp.u > ring.u ? (lamp.v > ring.v ? 1 : 3) : lamp.v > ring.v ? 0 : 2
    ],
    spot = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
  for (const [a, b] of steps(from, from + quarter, 0.13)) {
    const strip = (r0, y0, r1, y1, want) =>
      sheet(pen, [spot(a, r0, y0), spot(b, r0, y0), spot(b, r1, y1), spot(a, r1, y1)].flat(), want, gold, [
        0.34,
        metal,
        1,
        1,
      ])
    const [c, s] = [Math.cos(a), Math.sin(a)]
    strip(ring.r, 0.07, ring.r, 0.2, [c, 0, s])
    strip(ring.r - 0.025, 0.07, ring.r - 0.025, 0.2, [-c, 0, -s])
    strip(ring.r - 0.03, 0.2, ring.r + 0.012, 0.2, [0, 1, 0])
    strip(ring.r - 0.03, 0.07, ring.r + 0.012, 0.07, [0, -1, 0])
    for (const y of [0.075, 0.185]) strip(ring.r + 0.012, y, ring.r + 0.012, y + 0.014, [c, 0, s])
  }
  for (const a of [from, from + quarter / 2]) {
    pen.bar('plain', spot(a, 0.07, 0.12), spot(a, ring.r - 0.01, 0.12), 0.022, gold, metal, 0.35, 5)
  }
  for (let i = 0; i < 4; i++) {
    const a = from + ((i + 0.5) * quarter) / 4
    pen.bar('plain', spot(a, ring.r, 0.12), spot(a, ring.r + 0.08, 0.07), 0.018, gold, metal, 0.35, 5)
    pen.bar('plain', spot(a, ring.r + 0.08, 0.07), spot(a, ring.r + 0.12, 0.13), 0.018, gold, metal, 0.35, 5)
    const [x, , z] = spot(a, ring.r + 0.12, 0)
    candle(pen, x, 0.145, z, tint, lens, gold, 0xd8b36a, 0.12)
  }
}
// The hub, the crown it hangs from and the chain up to the dome
function hanger(pen) {
  pen.move(ring.u, ring.y, ring.v)
  turned(
    pen,
    'plain',
    [
      [0.001, 0.02],
      [0.05, 0.05],
      [0.085, 0.1],
      [0.085, 0.14],
      [0.03, 0.2],
      [0.02, 0.3],
    ],
    gold,
    [0.34, metal, 1, 1],
  )
  const y = 1.12
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.25) * quarter
    pen.bar(
      'plain',
      [Math.cos(a) * 0.12, y, Math.sin(a) * 0.12],
      [Math.cos(a) * ring.r, 0.2, Math.sin(a) * ring.r],
      0.011,
      gold,
      metal,
      0.4,
      4,
    )
  }
  pen.bar('plain', [0, 0.28, 0], [0, y, 0], 0.014, gold, metal, 0.4, 5)
  turned(
    pen,
    'plain',
    [
      [0.05, y - 0.04],
      [0.14, y],
      [0.15, y + 0.07],
      [0.14, y + 0.08],
    ],
    gold,
    [0.34, metal, 1, 1],
    18,
  )
  for (let i = 0; i < 16; i++)
    pen.from(0, y + 0.06, 0, (i / 16) * TAU, () =>
      pen.quad(
        'plain',
        [-0.03, 0, 0.142, 0.03, 0, 0.142, 0.018, 0.17, 0.2, -0.018, 0.17, 0.2],
        square,
        tone(gold),
        [0.34, metal, 1, 1],
      ),
    )
  for (let i = 0; i < 16; i++)
    pen.from(0, y + 0.06, 0, (i / 16) * TAU, () =>
      pen.quad(
        'plain',
        [0.03, 0, 0.14, -0.03, 0, 0.14, -0.018, 0.17, 0.198, 0.018, 0.17, 0.198],
        square,
        tone(gold),
        [0.34, metal, 1, 1],
      ),
    )
  const top = oval.crown - ring.y - 0.05
  for (let h = y + 0.05, i = 0; h < top; h += 0.055, i++)
    pen.from(0, h, 0, (i % 2) * quarter, () =>
      pen.box('plain', 0, 0, 0, 0.03, 0.062, 0.008, gold, metal, 0.4),
    )
  pen.drum('plain', 0, top - 0.06, 0, 0.02, 0.05, gold, metal, 0.35, 0.08, 12)
}

// ---- The leaded window over the landing ------------------------------------------------------------------
function leaded(pen) {
  const pane = panes.find((p) => p.kind === 'oval'),
    mid = (eye.y0 + eye.y1) / 2,
    [a, b] = [eye.w / 2, (eye.y1 - eye.y0) / 2],
    spot = (t, r, z) => [Math.cos(t) * a * r, mid + Math.sin(t) * b * r, z]
  // How far back the curved wall is at this width
  const back = (x) => oval.v - oval.b * Math.sqrt(1 - (x / oval.a) ** 2)
  pen.move(0, 0, 0)
  for (const [s, plane, thick] of [
    [1, back, 0.05],
    [-1, () => -2.7, -0.03],
  ]) {
    const on = (t, r, d) => {
      const [x, y] = spot(t, r, 0)
      return [x, y, plane(x) + d]
    }
    for (const [t0, t1] of steps(0, TAU, 0.18)) {
      const strip = (r0, d0, r1, d1, want, hex = white) =>
        sheet(pen, [on(t0, r0, d0), on(t1, r0, d0), on(t1, r1, d1), on(t0, r1, d1)].flat(), want, hex)
      strip(1, thick, 1.5, thick, [0, 0, s])
      strip(1.12, thick + s * 0.02, 1.36, thick + s * 0.02, [0, 0, s], cream)
      const [c, h] = [Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2)]
      strip(1.5, 0, 1.5, thick, [c, h, 0])
      strip(1.36, thick, 1.36, thick + s * 0.02, [c, h, 0])
      strip(1.12, thick, 1.12, thick + s * 0.02, [-c, -h, 0])
      // The rim down to the glass
      sheet(
        pen,
        [on(t0, 1, thick), on(t1, 1, thick), spot(t1, 1, -2.6), spot(t0, 1, -2.6)].flat(),
        [-c, -h, 0],
        white,
      )
    }
    // Keystones at the four ends of the axes
    for (let i = 0; i < 4; i++) {
      const [x, y] = spot(i * quarter, 1.3, 0)
      pen.from(x, y, plane(x) + thick / 2, 0, () =>
        pen.box(
          'plain',
          0,
          -(i % 2 ? 0.17 : 0.07),
          0,
          i % 2 ? 0.13 : 0.24,
          i % 2 ? 0.34 : 0.14,
          Math.abs(thick) + 0.07,
          white,
          plain,
          0.6,
          63,
        ),
      )
    }
  }
  pen.piece = pane.id
  const lead = (p, q) => pen.bar('bars', p, q, 0.016, 0x4a4a46, metal, 0.5, 4)
  for (const r of [0.34, 0.72])
    for (const [t0, t1] of steps(0, TAU, 0.27)) lead(spot(t0, r, -2.6), spot(t1, r, -2.6))
  for (let i = 0; i < 12; i++) {
    const t = ((i + 0.5) / 12) * TAU
    lead(spot(t, 0.34, -2.6), spot(t, 1, -2.6))
  }
  pen.piece = null
}

export function hall(floors) {
  walls(floors)
  stair(floors[1])
  around(floors)
  vault(floors[2])
  hanger(floors[2])
  leaded(floors[2])
  // An inlaid border on the floor below the dome
  const pen = floors[1].move(0, 0, 0)
  for (const [a, b, hex] of [
    [1.78, 1.86, 0x1c0f09],
    [1.95, 1.98, 0x1c0f09],
  ])
    for (const [t0, t1] of steps(0, TAU))
      sheet(
        pen,
        [at(t0, a, 0.004), at(t1, a, 0.004), at(t1, b, 0.004), at(t0, b, 0.004)].flat(),
        [0, 1, 0],
        hex,
        [0.36, wood, 1, 1],
      )
}
