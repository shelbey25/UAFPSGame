import { coliseumPlan } from './coliseum.js'

// Geometry, collision and navigation use the same plans, in arena metres.
export function plan(o) {
  const { kind, name, x, z, w, d, h } = o
  const stadium = kind === 'stadium',
    tower = kind === 'chimes',
    arena = kind === 'coliseum',
    home = kind === 'house',
    store = kind === 'shop'
  const library = name === 'Gorgas Library',
    center = kind === 'center'
  const ceiling = arena ? 11 : stadium ? 5.5 : tower ? 4.6 : store ? 3.55 : home ? 3.7 : 4.15
  const entry = arena ? 2.8 : stadium ? 3.2 : tower ? 1.19 : 1.6
  const parts = [],
    lights = []
  function put(type, u, v, a, b, top = ceiling, base = 0, dir = 1) {
    parts.push({
      type,
      x: x + u,
      z: z + v,
      w: a,
      d: b,
      l: x + u - a / 2,
      r: x + u + a / 2,
      t: z + v - b / 2,
      b: z + v + b / 2,
      h: top,
      base,
      dir,
    })
  }
  const W = w / 2,
    D = d / 2
  const stairs =
    !stadium && !arena && w >= 14 && d >= 12 && h >= 8 ? secondFloor(o, ceiling, put, lights) : null
  if (tower) {
    put('upper', 0, 0, w, d, h - 6.4, ceiling)
    put('belfry', 0, 0, w, d, h, h - 1.6)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) put('belfry', a * 2.15, b * 2.15, 1.02, 1.02, h - 1.6, h - 6.4)
  } else if (!stadium && !stairs) put('upper', 0, 0, w, d, h, ceiling)
  for (const side of [-1, 1]) {
    // Two opposite open entrances and a clear central passage.
    put('shell', side * (W - 0.2), 0, 0.4, d)
    for (const k of [-1, 1]) put('shell', (k * (W + entry)) / 2, side * (D - 0.2), W - entry, 0.4)
    put('lintel', 0, side * (D - 0.2), 2 * entry, 0.4, ceiling, stadium ? 4.4 : 3.1)
  }
  if (arena) {
    coliseumPlan(o, put, lights)
    return { parts, lights, label: 'Court', ceiling, entry, stairs }
  }
  const labels = {
    'Gorgas Library': 'Reading room',
    'Gorgas House Museum': 'History gallery',
    'Smith Hall': 'Natural history',
    Rounders: 'Lounge',
    Records: 'Vinyl & audio',
  }
  const defaults = {
    stadium: 'Concourse',
    chimes: 'Bell gallery',
    center: 'Commons',
    house: 'Residence',
    shop: 'Café',
  }
  const label = labels[name] || defaults[kind] || 'Lecture hall'
  if (stadium) {
    for (const k of [-1, 1]) {
      put('stand', k * 16.55, 0, 5.7, 32, 13.5, 0, k)
      put('deck', k * 19.1, 0, 10.8, d, 21, ceiling, k)
      put('deck', 0, k * 19.6, 27.4, 6.8, 21, ceiling, k)
      for (const s of [-1, 1]) {
        put('pier', k * 20.8, s * 19.3, 6.5, 6.6)
        put('counter', k * 9, s * 20.7, 6, 1.25, 1.16, 0, s)
        lights.push([x + k * 8, z + s * 18.5], [x + k * 21, z + s * 8])
      }
    }
  } else if (tower) lights.push([x, z])
  else {
    lights.push([x, z - D * 0.41], [x, z + D * 0.41])
    for (const k of [-1, 1]) {
      const mid = (W + 1.95) / 2
      const wing = W - 2.45
      const east = k === 1 && stairs
      if (east && !store) {
        // Leave both ends of the stair accessible from the main passage.
        if (W >= 8) lights.push([x + (W + 4.8) / 2, z])
        if (library) {
          for (let j = 0; j < 3; j++) {
            put('shelf', 8 + j * 4.8, -D * 0.5, 0.95, 4.6, 2.36)
            put('study', 8 + j * 4.8, D * 0.5, 3.5, 2.2, 1.05)
          }
        } else if (center) {
          put('counter', 13, -5.3, 11, 1.27, 1.1)
          for (const u of [9, 15]) {
            put('sofa', u, D - 1.35, 3.35, 1.16, 1)
            put('cafe', u, D - 3, 1.3, 1.3, 0.78)
          }
        } else if (home) put('bed', W - 1.62, 0, 1.8, 2.9, 1.1)
        else if (W >= 9) {
          for (const f of [-1, 1]) put('study', (W + 4.8) / 2, f * D * 0.52, 2.85, 1.74, 1.03)
        }
        continue
      }
      if (W >= 6.8) lights.push([x + k * mid, z])
      if (store) {
        const bar = k === (o.rot ? -1 : 1)
        if (bar) {
          put(
            name === 'Records' ? 'shelf' : 'bar',
            k * (W - 0.85),
            0,
            0.76,
            d * 0.62,
            name === 'Records' ? 2.05 : 2.55,
            0,
            k,
          )
          if (W >= 6 && (!east || W >= 9)) put('counter', k * (W - 2.85), 0, 1.1, d * 0.52, 1.14, 0, k)
        } else
          for (const f of [-1, 1]) {
            if (name === 'Records') put('shelf', k * (W - 1.15), f * D * 0.49, 1.05, 3.1, 1.88, 0, k)
            else {
              put('sofa', k * (W - 0.98), f * D * 0.52, 1.1, 2.55, 1.07, 0, k)
              if (W >= 5.4) put('cafe', k * (W - 2.48), f * D * 0.52, 1.18, 1.18, 0.84, 0, k)
            }
          }
        continue
      }
      // Internal wings open onto a central lobby through wide paired doorways.
      if (W >= 6) {
        for (const f of [-1, 1]) put('partition', 2.08 * k, f * (D - 1.15), 0.22, 2.3)
        put('partition', 2.08 * k, 0, 0.22, Math.max(1, d - 10.2))
        put('partition', (k * (W + 3.95)) / 2, 0, W - 3.95, 0.22)
      }
      if (library) {
        for (let j = 0; j < 4; j++) put('shelf', k * (5.3 + j * 4.28), -D * 0.5, 0.95, 4.6, 2.36, 0, k)
        for (let j = 0; j < 3; j++) put('study', k * (6 + j * 5.5), D * 0.5, 3.5, 2.2, 1.05, 0, k)
      } else if (home) {
        put('sofa', k * (W - 1.06), D * 0.5, 1.12, 2.9, 1.04, 0, k)
        put('cafe', k * (W - 2.8), D * 0.5, 1.14, 1.14, 0.76)
        put(k > 0 ? 'bed' : 'study', k * 5.7, -D * 0.55, 2.67, 1.9, 1.1, 0, k)
      } else if (center) {
        put('counter', k * 11, -5.3, 11, 1.27, 1.1, 0, k)
        for (let i = 0; i < 3; i++) {
          put('sofa', k * (6 + i * 5.2), D - 1.35, 3.35, 1.16, 1, 0, k)
          put('cafe', k * (6 + i * 5.2), D - 3, 1.3, 1.3, 0.78)
        }
      } else {
        for (const f of [-1, 1]) {
          put('board', k * (W - 0.54), f * D * 0.52, 0.17, D * 0.66, 2.63, 0.94, k)
          const count = W > 10 ? 2 : 1
          for (let i = 0; i < count; i++)
            put(
              'study',
              k * (mid + ((i - (count - 1) / 2) * wing) / count),
              f * D * 0.52,
              Math.min(3.25, wing / count - 0.75),
              1.74,
              1.03,
              0,
              k,
            )
        }
      }
    }
  }
  return { parts, lights, label, ceiling, entry, stairs }
}

// The stairs rise north from the east side of each lobby. Use separate
// treads and a cutout in the slab, so a shot can travel up the stairwell.
function secondFloor({ x, z, w, d, h, name }, ceiling, put, lights) {
  const top = ceiling + 0.25,
    roof = Math.min(h - 0.5, top + 3.8)
  const offset = 3.4
  const stairs = { x: x + offset, z, w: 2.4, d: 6.4, top, roof }
  const W = w / 2,
    D = d / 2,
    run = stairs.d / 2
  const west = offset - stairs.w / 2,
    east = west + stairs.w
  put('slab', (west - W) / 2, 0, W + west, d, top, ceiling)
  put('slab', (east + W) / 2, 0, W - east, d, top, ceiling)
  for (const side of [-1, 1]) {
    put('slab', offset, (side * (D + run)) / 2, stairs.w, D - run, top, ceiling)
    put('stairwall', offset + side * (stairs.w / 2 + 0.08), 0, 0.16, stairs.d, top + 1, 0, side)
  }
  put('rail', offset, run + 0.08, stairs.w + 0.32, 0.16, top + 1, top)
  const count = 20,
    step = stairs.d / count
  for (let i = 1; i <= count; i++)
    put('tread', offset, run - (i - 0.5) * step, stairs.w, step, (top * i) / count)

  put('upper', 0, 0, w, d, h, roof)
  const bays = Math.floor(w / 3.4),
    span = w / bays
  for (const side of [-1, 1]) {
    put('shell', side * (W - 0.2), 0, 0.4, d, roof, top)
    const face = side * (D - 0.2)
    put('sill', 0, face, w - 0.8, 0.4, top + 0.98, top)
    put('shell', 0, face, w - 0.8, 0.4, roof, top + 2.65)
    for (let i = 0; i <= bays; i++) {
      const end = !i || i === bays
      put(
        'jamb',
        -W + i * span + (end ? (i ? -0.66 : 0.66) : 0),
        face,
        end ? 0.52 : 1.12,
        0.4,
        top + 2.65,
        top + 0.98,
      )
    }
    lights.push([x - W * 0.35, z + side * D * 0.55, roof - 0.42])
    if (W >= 9) lights.push([x + W * 0.72, z + side * D * 0.55, roof - 0.42])
  }
  // Low archive cabinets give the gallery cover without obstructing its
  // perimeter, the windows or the path to the landing.
  put('cabinet', -W * 0.52, 0, Math.min(W * 0.5, 4.2), 1.3, top + 1.21, top)
  if (W >= 10) put('cabinet', (W + east) / 2, 1.2, 1.25, 3.2, top + 1.21, top)
  if (name === 'Gorgas Library') {
    for (const u of [-16, -6.5, 8, 17])
      for (const side of [-1, 1]) put('shelf', u, side * 4.5, 0.95, 3.7, top + 2.12, top)
  }
  return stairs
}
