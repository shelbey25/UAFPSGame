// Light inside a building. A coarse volume of air remembers how much light reaches every spot and from which
// side, worked out once from the lamps and windows and put right again whenever a lamp is shot out.
// No renderer or DOM dependencies: interior.js uploads the volume, tests can read it directly.
import { covers } from './blueprint.js'

export const cell = 0.5, // Metres
  slices = 6 // Between floor and ceiling
const fine = 0.25
const opaque = new Set([
  'brick',
  'stone',
  'base',
  'mass',
  'plaster',
  'core',
  'well',
  'spine',
  'column',
  'dug',
  'curve',
])
const down1 = (x) => Math.max(0, x)
// Strength straight below, and how it spreads with `d`, the cosine from straight down.
const fixtures = {
  tube: [3.3, (d) => (d > -0.12 ? 0.42 + 0.58 * down1(d) : 0.06)],
  panel: [6.8, (d) => down1(d)],
  strip: [5.8, (d) => (d > 0 ? 0.25 + 0.75 * d : 0.5 * -d)],
  can: [11.5, (d) => down1(d) ** 2.2],
  globe: [6.4, () => 1],
  sconce: [2.4, () => 1],
  exit: [0.09, () => 1],
  ring: [5.2, () => 1],
  crystal: [8.4, () => 1],
  candles: [7.6, () => 1],
  candle: [1.5, () => 1],
  shade: [2.3, (d) => 0.35 + 0.65 * Math.abs(d)],
  bowl: [4.6, (d) => (d > -0.1 ? 0.45 + 0.55 * down1(d) : 0.32)],
  pendant: [3.4, (d) => (d > 0 ? 0.35 + 0.65 * d : 0.3)],
  vanity: [3, () => 1],
}
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

export function lighting(plan) {
  const { footprints, lamps, levels, openings, outdoors, panes, parts, wells, sun, shade, least } = plan,
    { u: U, v: V, nu, nv } = plan.air
  const plane = nu * nv,
    size = plane * slices * levels.length
  const across = (nu * cell) / fine,
    down = (nv * cell) / fine

  // Whether a part set at an angle fills enough of a cell, judged by nine spots in it
  const crosses = (p, u, v) => {
    let filled = 0
    for (let k = 0; k < 9; k++)
      filled += covers(p, u + ((k % 3) + 0.5) * (fine / 3), v + (Math.floor(k / 3) + 0.5) * (fine / 3))
    return filled > 3
  }
  // What stands in the way on each floor, seen from above: solid up to `low` and again from `high`.
  // Open bookshelves let some light through.
  const solids = levels.map(({ y, ceiling }) => {
    const low = new Float32Array(across * down).fill(-99),
      high = new Float32Array(across * down).fill(99),
      leafy = new Uint8Array(across * down)
    for (const p of parts) {
      const shelf = p.look === 'shelf'
      if ((!shelf && !opaque.has(p.look)) || p.y1 < y + 0.05 || p.y0 > ceiling - 0.05) continue
      for (let j = Math.max(0, Math.floor((p.v0 - V) / fine)); j < down && V + j * fine < p.v1; j++) {
        const deep = Math.min(p.v1, V + (j + 1) * fine) - Math.max(p.v0, V + j * fine)
        for (let i = Math.max(0, Math.floor((p.u0 - U) / fine)); i < across && U + i * fine < p.u1; i++) {
          const wide = Math.min(p.u1, U + (i + 1) * fine) - Math.max(p.u0, U + i * fine)
          // Even the thinnest partition fills more than this share of one cell across its width.
          if (p.turn ? !crosses(p, U + i * fine, V + j * fine) : deep * wide < 0.38 * fine * fine) continue
          const c = j * across + i
          if (p.y0 <= y + 0.05) {
            if (p.y1 > low[c]) {
              low[c] = p.y1
              leafy[c] = +shelf
            }
          } else if (p.y1 >= ceiling - 0.05) high[c] = Math.min(high[c], p.y0)
        }
      }
    }
    return { low, high, leafy }
  })
  // Share of the light that gets from one point to another on the same floor.
  function clear({ low, high, leafy }, u, y, v, du, dy, dv) {
    const n = Math.ceil(Math.sqrt(du * du + dv * dv) * 4)
    let left = 1,
      a = (u - U) / fine,
      b = (v - V) / fine,
      h = y
    const da = du / fine / n,
      db = dv / fine / n,
      dh = dy / n
    for (let i = 1; i < n; i++) {
      a += da
      b += db
      h += dh
      const c = (b | 0) * across + (a | 0)
      if (h > low[c] && h < high[c]) continue
      if (h >= high[c] || !leafy[c]) return 0
      left *= 0.55
    }
    return left
  }
  // Height of the middle of a slice. Slices share out the space between floor and ceiling.
  const heights = levels.map(({ y, ceiling }) =>
    Array.from({ length: slices }, (_, s) => y + ((s + 0.5) / slices) * (ceiling - y)),
  )
  // Below a lintel the air ends early. Buildings with deep openings set `lintels`, or their heads would look sooty.
  const lids = levels.map((_, k) =>
    Float32Array.from({ length: plan.air.lintels ? plane : 0 }, (_, c) => {
      const f = 2 * Math.floor(c / nu) * across + 2 * (c % nu)
      return Math.min(...[0, 1, across, across + 1].map((d) => solids[k].high[f + d])) - 0.4
    }),
  )
  const usable = levels.map((level, k) => {
    const { low, high } = solids[k]
    return Uint8Array.from({ length: plane }, (_, c) => {
      const u = U + ((c % nu) + 0.5) * cell,
        v = V + (Math.floor(c / nu) + 0.5) * cell,
        f = Math.floor((v - V) / fine) * across + Math.floor((u - U) / fine)
      return +(
        low[f] < level.ceiling - 0.3 &&
        high[f] > level.y + 0.3 &&
        footprints[k].some(([a, b, s, t]) => u > a && u < b && v > s && v < t)
      )
    })
  })

  // ---- Sources ---------------------------------------------------------------------------------------------
  function lampSource(l) {
    const [strength, spread] = fixtures[l.kind],
      [u0, u1, v0, v1, y0, y1] = l.box
    const mid = [(u0 + u1) / 2, (y0 + y1) / 2 - 0.04, (v0 + v1) / 2],
      long = Math.max(u1 - u0, v1 - v0)
    // Long fittings light from both halves, so their shadows have soft edges.
    const ends = long > 1 ? [-long / 4, long / 4] : [0]
    const well =
      l.kind === 'sconce' && wells.find((w) => l.v > w.v0 && l.v < w.v1 && l.u > w.u0 && l.u < w.u1)
    if (well) mid[0] -= well.dir * 0.3
    return {
      points: ends.map((e) =>
        l.turn && !well ? [mid[0], mid[1], mid[2] + e] : [mid[0] + e, mid[1], mid[2]],
      ),
      strength: (strength * l.power) / ends.length,
      spread: (du, dy, dv, d) => spread(-dy / d),
      soft: l.kind === 'sconce' ? 0.8 : 0.12,
      bounce: l.level ? 0.055 : 0.02,
      reach: l.reach,
      tint: l.light || l.tint,
      flicker: l.flicker,
      levels: well
        ? levels.map((_, k) => k).filter((k) => levels[k].y < mid[1] + 3 && levels[k].ceiling > mid[1] - 3)
        : l.floors || [l.level],
      well,
    }
  }
  // Daylight through one opening. Sun on that side of the building warms and brightens it.
  function daylight({ along, n, at, w, y0, y1, out, level }, share = 1) {
    const area = w * (y1 - y0),
      facing = Math.max(0, out * (along === 'u' ? sun[2] : sun[0])),
      into = along === 'u' ? [0, -out] : [-out, 0]
    return {
      points: [-0.25, 0.25].map((f) => {
        const s = at + w * f,
          y = (y0 + y1) / 2
        return along === 'u' ? [s, y, n - out * 0.3] : [n - out * 0.3, y, s]
      }),
      strength: 0.5 * area * share * 0.62 * (1 + 0.75 * facing),
      spread: (du, dy, dv, d) => Math.max(0, (du * into[0] + dv * into[1]) / d),
      soft: area / Math.PI,
      bounce: 0.05,
      reach: 11,
      tint: [0.74 + 0.4 * facing, 0.88 + 0.08 * facing, 1.1 - 0.3 * facing],
      levels: [level],
    }
  }
  const windows = [
    ...panes.filter((p) => p.kind === 'sash' && p.level < levels.length).map((p) => daylight(p, shade(p))),
    // Doorways that lead outside
    ...openings
      .filter((o) => ['brick', 'stone'].includes(o.look))
      .map((o) => {
        const out = o.along === 'u' ? (o.n0 < 0 ? -1 : 1) : Math.sign(o.n0)
        return daylight({ ...o, n: out > 0 ? o.n1 : o.n0, out }, 1.25 * shade({ ...o, n: o.n0 - 0.4 }))
      }),
  ]

  // ---- The volume ------------------------------------------------------------------------------------------
  // `glow` holds red, green and blue plus the share that comes from flickering tubes. `from` points toward the
  // light, weighted by how much arrives from there. Light from every side cancels out and leaves it short.
  const glow = new Float32Array(size * 4),
    from = new Float32Array(size * 4)
  // The part of each floor touched since the last upload, in cells
  let touched = []
  function touch(level, i0, i1, j0, j1) {
    const t = touched[level]
    touched[level] = t
      ? [Math.min(t[0], i0), Math.max(t[1], i1), Math.min(t[2], j0), Math.max(t[3], j1)]
      : [i0, i1, j0, j1]
  }
  function pour(s, sign = 1) {
    const { points, strength, spread, soft, bounce, reach, tint, flicker, well } = s,
      weight = luma(tint)
    for (const k of s.levels) {
      const { y, ceiling } = levels[k]
      for (const [pu, py, pv] of points) {
        const at = Math.min(ceiling - 0.05, Math.max(y + 0.05, py))
        const [i0, i1] = [pu - reach, pu + reach].map((u) => Math.floor((u - U) / cell)),
          [j0, j1] = [pv - reach, pv + reach].map((v) => Math.floor((v - V) / cell))
        touch(k, Math.max(0, i0 - 1), Math.min(nu - 1, i1 + 1), Math.max(0, j0 - 1), Math.min(nv - 1, j1 + 1))
        for (let j = Math.max(0, j0); j <= Math.min(nv - 1, j1); j++)
          for (let i = Math.max(0, i0); i <= Math.min(nu - 1, i1); i++) {
            const c = j * nu + i
            if (!usable[k][c]) continue
            const u = U + (i + 0.5) * cell,
              v = V + (j + 0.5) * cell
            if (well && (u < well.u0 - 1.6 || u > well.u1 + 1.6 || v < well.v0 || v > well.v1)) continue
            const flat = (u - pu) ** 2 + (v - pv) ** 2
            if (flat > reach * reach) continue
            const lid = lids[k][c] ?? 99
            let open = 0
            for (let s = 0; s < slices; s++) {
              const h = Math.min(heights[k][s], lid),
                square = flat + (h - py) * (h - py),
                d = Math.sqrt(square) || 0.01
              // One sight line serves two slices.
              if (!(s & 1))
                open = clear(
                  solids[k],
                  pu,
                  at,
                  pv,
                  u - pu,
                  (h + Math.min(heights[k][s + 1], lid)) / 2 - at,
                  v - pv,
                )
              if (d >= reach) continue
              const near = square / (reach * reach),
                fade = (1 - near * near) * (1 - near * near)
              const direct =
                (sign * open * strength * spread(u - pu, h - py, v - pv, d) * fade) / (square + soft + 0.25)
              const round = (sign * 4 * strength * bounce * (0.25 + 0.75 * open) * fade) / (1 + square / 9)
              const e = (k * slices + s) * plane + c,
                sum = direct + round
              if (flicker) glow[e * 4 + 3] += sum
              else {
                for (let n = 0; n < 3; n++) glow[e * 4 + n] += sum * tint[n]
                from[e * 4] += ((pu - u) / d) * direct * weight
                from[e * 4 + 1] += ((py - h) / d) * direct * weight
                from[e * 4 + 2] += ((pv - v) / d) * direct * weight
              }
            }
          }
      }
    }
  }
  // Cells inside walls borrow from their neighbours, so surfaces next to them don't turn dark.
  const borrow = levels.map((_, k) => {
    const list = []
    for (let c = 0; c < plane; c++) {
      if (usable[k][c]) continue
      const i = c % nu,
        j = Math.floor(c / nu),
        near = []
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const x = i + a,
          z = j + b
        if (x >= 0 && x < nu && z >= 0 && z < nv && usable[k][z * nu + x]) near.push(z * nu + x)
      }
      if (near.length) list.push([i, j, near])
    }
    return list
  })
  function fill(k) {
    const [i0, i1, j0, j1] = touched[k]
    for (const [i, j, near] of borrow[k]) {
      if (i < i0 || i > i1 || j < j0 || j > j1) continue
      for (let s = 0; s < slices; s++) {
        const base = (k * slices + s) * plane
        for (const field of [glow, from])
          for (let n = 0; n < 4; n++) {
            let sum = 0
            for (const o of near) sum += field[(base + o) * 4 + n]
            field[(base + j * nu + i) * 4 + n] = sum / near.length
          }
      }
    }
  }
  const sources = lamps.map((l, i) => (i < outdoors && l.power ? lampSource(l) : null))
  const lit = new Uint8Array(lamps.length)
  let ready = false
  function build() {
    ready = true
    for (const k of levels.keys())
      for (let c = k * slices * plane; c < (k + 1) * slices * plane; c++) {
        glow[c * 4] = least[k] * 0.94
        glow[c * 4 + 1] = least[k]
        glow[c * 4 + 2] = least[k] * 1.06
      }
    for (const s of windows) pour(s)
    for (const [i, s] of sources.entries()) if (s) pour(s, (lit[i] = 1))
    for (const k of levels.keys()) {
      touch(k, 0, nu - 1, 0, nv - 1)
      fill(k)
    }
  }
  // Bring the volume in line with the lamps that are still in one piece. Returns the parts that changed since the
  // last time, each as { level, box: [i0, i1, j0, j1] } in cells.
  function relight(broken) {
    if (!ready) build()
    const changed = new Set()
    for (const [i, s] of sources.entries()) {
      const on = s && !broken?.[lamps[i].id]
      if (!s || !!lit[i] === on) continue
      lit[i] = +on
      pour(s, on ? 1 : -1)
      for (const k of s.levels) changed.add(k)
    }
    for (const k of changed) fill(k)
    const list = touched.flatMap((box, level) => (box ? [{ level, box }] : []))
    touched = []
    return list
  }
  // Total light arriving at a point in the building's frame, with the level it is on.
  function sample(level, u, y, v) {
    if (!ready) build()
    const { y: base, ceiling } = levels[level]
    const i = Math.min(nu - 1, Math.max(0, Math.floor((u - U) / cell))),
      j = Math.min(nv - 1, Math.max(0, Math.floor((v - V) / cell))),
      s = Math.min(slices - 1, Math.max(0, Math.floor(((y - base) / (ceiling - base)) * slices)))
    const e = ((level * slices + s) * plane + j * nu + i) * 4
    return [glow[e], glow[e + 1], glow[e + 2]]
  }
  return { glow, from, relight, sample }
}
