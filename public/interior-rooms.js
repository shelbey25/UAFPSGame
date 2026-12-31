// Builds what every building open on every floor has in common from its plan: walls room by room, floors,
// ceilings, stairwells, doorways and light fittings. `decor` holds the colours and materials of this one.
import { covers, cut, lane, pitch, sides, spine } from './blueprint.js'
import { quarter, tone } from './interior-draw.js'
import { KIND, slabs } from './interior-finishes.js'
import { fittings } from './interior-lamps.js'

const { plain, metal, ashlar, block } = KIND
// The four upright faces of a solid: which way each looks, where it lies, and what it spans.
export const upright = (p) => [
  ['u', -1, p.u0, p.v0, p.v1],
  ['u', 1, p.u1, p.v0, p.v1],
  ['v', -1, p.v0, p.u0, p.u1],
  ['v', 1, p.v1, p.u0, p.u1],
]
// Corners of an upright rectangle, counterclockwise from outside. Faces overlap by a hair to hide the seams.
export function panel(axis, out, n, a, b, y0, y1) {
  const s = axis === 'u' ? out < 0 : out > 0,
    [p, q] = s ? [a - 0.002, b + 0.002] : [b + 0.002, a - 0.002]
  return axis === 'u' ? [n, y0, p, n, y0, q, n, y1, q, n, y1, p] : [p, y0, n, q, y0, n, q, y1, n, p, y1, n]
}
const metre = (axis, p) => [0, 1, 2, 3].flatMap((i) => [p[i * 3 + (axis === 'u' ? 2 : 0)], p[i * 3 + 1]])

// Whatever has a surface to paint
const walls = new Set([
  'brick',
  'stone',
  'base',
  'plaster',
  'core',
  'well',
  'spine',
  'column',
  'frame',
  'kick',
  'dug',
  'slab',
])

const gold = 0xe0a83a

export function chambers(plan, decor) {
  const { finishes, flights, lamps, levels, openings, outdoors, panes, parts, wells } = plan
  const bulk = parts.filter((p) => walls.has(p.look) || ['mass', 'curve'].includes(p.look)),
    bins = new Map()
  for (const p of bulk)
    for (let i = Math.floor(p.u0 / 4); i <= Math.floor(p.u1 / 4); i++)
      for (let j = Math.floor(p.v0 / 4); j <= Math.floor(p.v1 / 4); j++) {
        const key = i * 64 + j
        if (!bins.has(key)) bins.set(key, [])
        bins.get(key).push(p)
      }
  // Is this point inside something solid?
  const buried = (u, y, v) =>
    !!bins
      .get(Math.floor(u / 4) * 64 + Math.floor(v / 4))
      ?.some((p) => covers(p, u, v) && y > p.y0 && y < p.y1)
  // The same, for walls alone
  const lined = (u, y, v) =>
    !!bins
      .get(Math.floor(u / 4) * 64 + Math.floor(v / 4))
      ?.some((p) => p.look !== 'slab' && covers(p, u, v) && y > p.y0 && y < p.y1)
  const inWell = (u, v) => wells.find((w) => u > w.u0 && u < w.u1 && v > w.v0 && v < w.v1)
  const roomAt = (k, u, v) =>
    finishes.find(({ level, rect: [a, b, c, d] }) => level === k && u > a && u < b && v > c && v < d)
  const edges = levels.map((_, k) => {
    const list = finishes.filter((f) => f.level === k).map((f) => f.rect),
      shaft = wells.map((w) => [w.u0, w.u1, w.v0, w.v1])
    return {
      u: [...list, ...shaft].flatMap((r) => [r[2], r[3]]),
      v: [...list, ...shaft].flatMap((r) => [r[0], r[1]]),
    }
  })
  // A moulding along the top of a wall. `line` lists how far it stands out and how far below the ceiling, from the
  // bottom up, and `teeth` the size, spacing and place of its dentils.
  function cornice(pen, axis, out, n, a, b, top, { line, hex, teeth }) {
    const rgb = tone(hex),
      look = [0.65, plain, 1, 1]
    pen.move(0, 0, 0)
    for (let j = 1; j < line.length; j++) {
      const c = panel(axis, out, 0, a, b, 0, 1)
      for (let i = 0; i < 4; i++) {
        const [d, h] = line[i < 2 ? j - 1 : j]
        c[i * 3 + 1] = top - h
        c[i * 3 + (axis === 'u' ? 0 : 2)] = n + out * d
      }
      pen.quad('plain', c, metre(axis, c), rgb, look)
    }
    if (!teeth) return
    const { w, h, d, every, from, low } = teeth,
      many = Math.floor((b - a) / every)
    for (let i = 0; i < many; i++) {
      const s = (a + b) / 2 + (i - (many - 1) / 2) * every,
        at = n + out * (from + d / 2)
      if (axis === 'u') pen.box('plain', at, top - low, s, d, h, w, hex, plain, 0.65, 59)
      else pen.box('plain', s, top - low, at, w, h, d, hex, plain, 0.65, 59)
    }
  }
  function raise(floors, shaft) {
    for (const p of bulk) {
      if (!walls.has(p.look) || p.turn) continue
      const top = p.look === 'dug' ? 0 : p.y1
      for (const [axis, out, n, a, b] of upright(p)) {
        const stops = (k) =>
          [...new Set([a, b, ...edges[k][axis].filter((s) => s > a + 0.01 && s < b - 0.01)])].sort(
            (s, t) => s - t,
          )
        const spot = (s, y) => (axis === 'u' ? [n + out * 0.04, y, s] : [s, y, n + out * 0.04])
        // Faces inside a stairwell run the full height, floor slabs included.
        const all = stops(
          Math.max(
            0,
            levels.findLastIndex((l) => l.y <= p.y0 + 0.4),
          ),
        )
        for (let i = 1; i < all.length; i++) {
          const mid = (all[i - 1] + all[i]) / 2,
            [u, y, v] = spot(mid, (p.y0 + top) / 2)
          if (!inWell(u, v) || buried(u, y, v)) continue
          // Where a wall runs past the edge of a floor, only the wall shows.
          if (
            p.look === 'slab' &&
            lined(axis === 'u' ? n - out * 0.02 : u, y, axis === 'u' ? v : n - out * 0.02)
          )
            continue
          const face = panel(axis, out, n, all[i - 1], all[i], p.y0, top)
          shaft.quad('plain', face, metre(axis, face), tone(p.look === 'slab' ? 0x8f8b80 : 0xc9c6b8), [
            0.55,
            block,
            9,
            9,
          ])
        }
        if (p.look === 'slab') continue
        for (const [k, { y: low, ceiling }] of levels.entries()) {
          const [y0, y1] = [Math.max(p.y0, low), Math.min(p.y1, ceiling)]
          if (y1 - y0 < 0.01) continue
          const list = stops(k)
          for (let i = 1; i < list.length; i++) {
            if (list[i] - list[i - 1] < 0.01) continue
            const [u, y, v] = spot((list[i - 1] + list[i]) / 2, (y0 + y1) / 2)
            if (inWell(u, v) || buried(u, y, v)) continue
            const room = roomAt(k, u, v)
            if (!room) continue
            const face = panel(axis, out, n, list[i - 1], list[i], y0, y1)
            let [hex, kind] = decor.walls[k][room.name],
              rough = kind === ashlar ? 0.62 : 0.8
            if (p.look === 'frame' || p.look === 'kick') [hex, kind, rough] = [0x6d7174, metal, 0.45]
            if (p.look === 'column') [hex, kind] = decor.column(k, u)
            floors[k].quad('plain', face, metre(axis, face), tone(hex), [rough, kind, 0, 0])
            // Heights above the floor and below the ceiling change up the face.
            const { look } = floors[k].form('plain'),
              e = look.length - 16
            for (let c = 0; c < 4; c++) {
              look[e + c * 4 + 2] = face[c * 3 + 1] - low
              look[e + c * 4 + 3] = ceiling - face[c * 3 + 1]
            }
            if (y1 < ceiling - 0.01 || p.look === 'column') continue
            const crown = decor.cornice?.(k, room.name)
            if (crown) cornice(floors[k], axis, out, n, list[i - 1], list[i], ceiling, crown)
          }
        }
      }
    }
  }

  // Floors and ceilings in pieces of at most 8 m. The stairwells are left open.
  function lay(floors, shaft) {
    const holes = wells.map((w) => [w.u0, w.u1, w.v0, w.v1])
    const look = [1, plain, 9, 9]
    for (const { level: k, floor, ceiling, rect } of finishes) {
      const { y, ceiling: top } = levels[k],
        pen = floors[k]
      const sheet = (name, [a, b, c, d], h, up) => {
        const size = slabs[name].size || 1,
          nu = Math.ceil((b - a) / 8),
          nv = Math.ceil((d - c) / 8)
        for (let i = 0; i < nu; i++)
          for (let j = 0; j < nv; j++) {
            const [l, r] = [a + ((b - a) * i) / nu, a + ((b - a) * (i + 1)) / nu],
              [t, e] = [c + ((d - c) * j) / nv, c + ((d - c) * (j + 1)) / nv]
            pen.quad(
              'slab:' + name,
              up ? [l, h, e, r, h, e, r, h, t, l, h, t] : [l, h, t, r, h, t, r, h, e, l, h, e],
              (up ? [l, e, r, e, r, t, l, t] : [l, t, r, t, r, e, l, e]).map((m) => m / size),
              [1, 1, 1],
              look,
            )
          }
      }
      pen.move(0, 0, 0)
      if (floor) for (const piece of cut(rect, k ? holes : [])) sheet(floor, piece, y, true)
      if (ceiling)
        for (const piece of cut(rect, k < levels.length - 1 ? holes : [])) sheet(ceiling, piece, top, false)
    }
    shaft.move(0, 0, 0)
  }

  // ---- Stairs ----------------------------------------------------------------------------------------------
  function climb(shaft) {
    shaft.move(0, 0, 0)
    for (const { look, u0, u1, v0, v1, y0, y1, front } of parts) {
      const at = [(u0 + u1) / 2, y0, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0]
      if (look === 'tread') {
        shaft.box('plain', ...at, 0x8d887c, plain, 0.6, 63)
        // Gold nosing on the edge you climb from
        const edge = front > 0 ? u1 : u0
        shaft.box(
          'plain',
          edge - front * 0.022,
          y1 - 0.03,
          at[2],
          0.05,
          0.034,
          at[5] - 0.02,
          gold,
          plain,
          0.5,
          63,
        )
      } else if (look === 'landing') shaft.box('plain', ...at, 0x928d80, plain, 0.55, 63)
      else if (look === 'rail') {
        for (const h of [0.5, 0.97]) shaft.bar('plain', [u0, y0 + h, v0], [u0, y0 + h, v1], 0.045, 0x2e3336)
        for (let v = v0 + 0.06; v < v1; v += 0.13)
          shaft.bar('plain', [u0, y0, v], [u0, y0 + 0.97, v], 0.018, 0x2e3336, metal, 0.4, 4)
      }
    }
    // Handrails on both sides of every flight
    for (const { turn, dir, v0, v1 } of wells)
      for (const [k, { treads, turns }] of flights.entries()) {
        const from = levels[k].y,
          half = (levels[k + 1].y - from) / (2 * turns)
        for (let t = 0; t < turns; t++) {
          const y = from + 2 * t * half + 0.92
          const [foot, head] = [turn - dir * (treads * pitch + 0.1), turn]
          for (const [v, a, b] of [
            [v0 + 0.07, y, y + half],
            [v0 + lane - 0.07, y, y + half],
            [v0 + lane + spine + 0.07, y + 2 * half, y + half],
            [v1 - 0.07, y + 2 * half, y + half],
          ]) {
            // The dividing wall is only ten treads long.
            shaft.bar('plain', [foot, a, v], [head, b, v], 0.044, 0x34393c, metal, 0.35, 8)
            for (const f of [0.15, 0.5, 0.85]) {
              const u = foot + (head - foot) * f,
                h = a + (b - a) * f,
                into = v - v0 < 0.3 || (v - v0 > lane && v - v0 < lane + 0.6) ? -0.07 : 0.07
              shaft.bar('plain', [u, h - 0.02, v], [u, h - 0.07, v + into], 0.016, 0x34393c, metal, 0.4, 4)
            }
          }
        }
      }
    // Foot and head of each shaft, and a big number at every floor
    for (const { u0, u1, v0, v1, e, dir } of wells) {
      const top = levels.at(-1).ceiling
      shaft.quad(
        'plain',
        [u0, top, v0, u1, top, v0, u1, top, v1, u0, top, v1],
        [u0, v0, u1, v0, u1, v1, u0, v1],
        tone(0xcfcabb),
        [0.9, plain, 9, 9],
      )
      for (const [k, { y }] of levels.entries()) {
        shaft.move(e + dir * 0.75, y + 1.9, v1 - 0.012, Math.PI)
        shaft.print(decor.floor(k), 0, 0, 0, 0.42, 0.42)
        shaft.move(0, 0, 0)
      }
    }
  }

  // ---- Doorways --------------------------------------------------------------------------------------------
  function frames(floors) {
    for (const o of openings) {
      // Doorways to the outside and glazed walls have frames of their own.
      if (['frame', 'brick', 'stone'].includes(o.look)) continue
      const paint = decor.casing(o)
      if (!paint) continue
      const { along, n0, n1, at, w, y0, y1, level } = o,
        mid = (n0 + n1) / 2,
        deep = n1 - n0,
        h = y1 - y0
      const pen = floors[level],
        [hex, kind] = paint
      if (along === 'u') pen.move(at, y0, mid)
      else pen.move(mid, y0, at, quarter)
      for (const s of sides) {
        pen.box('plain', s * (w / 2 - 0.012), 0, 0, 0.026, h, deep + 0.03, hex, kind, 0.55)
        for (const q of sides)
          pen.box(
            'plain',
            s * (w / 2 + 0.05),
            0,
            q * (deep / 2 + 0.012),
            0.12,
            h + 0.11,
            0.026,
            hex,
            kind,
            0.55,
            55,
          )
      }
      pen.box('plain', 0, h - 0.026, 0, w, 0.026, deep + 0.03, hex, kind, 0.55, 63)
      pen.box(
        'plain',
        0,
        0,
        0,
        w,
        0.006,
        deep + 0.04,
        ...(decor.threshold?.(o) || [0x6a6760, metal, 0.5]),
        55,
      )
      for (const q of sides)
        pen.box('plain', 0, h, q * (deep / 2 + 0.012), w - 0.02, 0.11, 0.026, hex, kind, 0.55, 63)
    }
  }

  // Steel posts between the panes of the glazed partitions, with a rail along the top
  function partitions(floors) {
    for (const { kind, along, n, at, w, y0, y1, level } of panes) {
      if (kind !== 'screen') continue
      const pen = along === 'u' ? floors[level].move(at, 0, n) : floors[level].move(n, 0, at, quarter)
      for (const s of sides)
        pen.box('plain', s * (w / 2 + 0.018), y0, 0, 0.036, y1 - y0, 0.07, 0x6d7174, metal, 0.4)
      pen.box('plain', 0, y1, 0, w + 0.07, 0.035, 0.07, 0x6d7174, metal, 0.4, 59)
    }
  }

  // ---- Lamps -----------------------------------------------------------------------------------------------
  // Housings are drawn as fittings. The part that shines goes to its own form, tagged with the lamp's number, so
  // it can flicker, go dark or disappear.
  function fit(floors, shaft) {
    const kinds = { ...fittings, ...decor.fittings }
    for (const l of lamps.slice(0, outdoors)) {
      const [u0, u1, v0, v1, y0, y1] = l.box,
        pen = l.kind === 'sconce' ? shaft : floors[l.level]
      pen.move((u0 + u1) / 2, y0, (v0 + v1) / 2, l.yaw ?? (l.turn ? quarter : 0))
      kinds[l.kind](pen, {
        lamp: l,
        tint: l.tint,
        long: Math.max(u1 - u0, v1 - v0),
        h: y1 - y0,
        top: levels[l.level].ceiling - y0, // How far up the ceiling is
        lens(draw) {
          pen.piece = l.id
          draw()
          pen.piece = null
        },
      })
    }
  }

  return { buried, roomAt, raise, lay, climb, frames, partitions, fit }
}
