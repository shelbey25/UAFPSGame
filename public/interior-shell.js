// The outside walls of the buildings open on every floor, drawn from the same plan as the rooms, so every opening
// goes right through. `decor` has the stone and paint of each one.
import * as T from './three.module.js'
import { ease, sides, thick } from './blueprint.js'
import { KIND } from './interior-finishes.js'
import { panel, upright } from './interior-rooms.js'
import { quarter } from './interior-draw.js'

const inset = 0.2, // From the outer face of a wall to the glass
  color = new T.Color()

// A spot on a wall as seen by someone facing it: x to the right, y up and d toward them.
export const facing = ({ along, n, at, out }) =>
  along === 'u' ? (x, y, d) => [at + out * x, y, n + out * d] : (x, y, d) => [n + out * d, y, at - out * x]
// Corners of a flat rectangle, and of the four faces inside a rectangular hole between two depths.
export const flat = (p, x0, x1, y0, y1, d) => [p(x0, y0, d), p(x1, y0, d), p(x1, y1, d), p(x0, y1, d)].flat()
export const rim = (p, x0, x1, y0, y1, d0, d1) => ({
  left: [p(x0, y0, d1), p(x0, y0, d0), p(x0, y1, d0), p(x0, y1, d1)].flat(),
  right: [p(x1, y0, d0), p(x1, y0, d1), p(x1, y1, d1), p(x1, y1, d0)].flat(),
  sill: [p(x0, y0, d1), p(x1, y0, d1), p(x1, y0, d0), p(x0, y0, d0)].flat(),
  head: [p(x0, y1, d0), p(x1, y1, d0), p(x1, y1, d1), p(x0, y1, d1)].flat(),
})
// Metres covered by each texture. special.js scales the brick once more.
const span = { brick: 3.6, ashlar: 4.96, concrete: 4.4 }
export function face(b, type, c, uv, hex) {
  if (!b.parts.has(type)) b.parts.set(type, { pos: [], uv: [], rgb: [], normals: [], indices: [] })
  const part = b.parts.get(type),
    start = part.pos.length / 3,
    size = span[type] || 3
  const [ax, ay, az] = [c[6] - c[0], c[7] - c[1], c[8] - c[2]],
    [bx, by, bz] = [c[9] - c[3], c[10] - c[4], c[11] - c[5]]
  const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx],
    len = Math.hypot(...n) || 1
  if (Array.isArray(hex)) color.fromArray(hex)
  else color.set(hex)
  part.pos.push(...c)
  for (let i = 0; i < 4; i++) {
    part.uv.push(uv[i * 2] / size, uv[i * 2 + 1] / size)
    part.rgb.push(color.r, color.g, color.b)
    part.normals.push(n[0] / len, n[1] / len, n[2] / len)
  }
  part.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
}
// Texture coordinates that carry on from one piece of wall to the next
export const upon = (c) => {
  const wide = Math.abs(c[3] - c[0]) + Math.abs(c[6] - c[0]) > 1e-4
  return [0, 1, 2, 3].flatMap((i) => [c[i * 3 + (wide ? 0 : 2)], c[i * 3 + 1]])
}
export const level = (c) => [0, 1, 2, 3].flatMap((i) => [c[i * 3], c[i * 3 + 2]])

// `rooms` comes from interior-rooms.js.
export function masonry(plan, { buried, roomAt }, decor) {
  const { levels, openings, panes, parts } = plan
  const exits = openings.filter((o) => decor.skins[o.look])
  const gaps = [
    ...panes
      .filter((p) => p.kind === 'sash')
      .map(({ along, n, at, w, y0, y1, out }) => {
        const mid = n + out * (inset - thick / 2)
        return { along, mid, at, half: w / 2 + ease, y0: y0 - ease, y1: y1 + ease }
      }),
    ...exits.map(({ along, n0, n1, at, w, y0, y1 }) => ({
      along,
      mid: (n0 + n1) / 2,
      at,
      half: w / 2,
      y0,
      y1,
    })),
  ]
  const inGap = (u, y, v) =>
    gaps.some(({ along, mid, at, half, y0, y1 }) => {
      const [s, n] = along === 'u' ? [u, v] : [v, u]
      return Math.abs(n - mid) < thick / 2 && Math.abs(s - at) < half && y > y0 && y < y1
    })
  function walls(b) {
    for (const p of parts) {
      const skin = decor.skins[p.look]
      if (!skin || p.turn) continue
      for (const [axis, out, n, from, to] of upright(p)) {
        const mid = (from + to) / 2,
          y = (p.y0 + p.y1) / 2,
          [u, v] = axis === 'u' ? [n + out * 0.04, mid] : [mid, n + out * 0.04]
        if (buried(u, y, v) || (p.level < levels.length && roomAt(p.level, u, v)) || inGap(u, y, v)) continue
        const c = panel(axis, out, n, from, to, p.y0, p.y1)
        face(b, skin[0], c, upon(c), decor.tone?.(skin[0], axis, out) || skin[1])
      }
    }
  }

  // Whether a row of panes sits over this window or doorway
  const topped = ({ along, at, level, look, y1 }) =>
    panes.some(
      (q) =>
        q.style === 'transom' &&
        q.along === along &&
        q.at === at &&
        q.level === level &&
        q.look === look &&
        Math.abs(q.y0 - y1 - 2 * ease) < 0.001,
    )

  // ---- Windows: stone sill, wooden casing and reveals, the inner half drawn with the room behind it ---------
  function sashes(b, floors) {
    for (const p of panes) {
      if (p.kind !== 'sash') continue
      // Glass doors stand on the floor. A transom sits on the casing below it, or spans the top of a doorway.
      const at = facing(p),
        { along, w, y0, y1, out, style } = p,
        under = topped(p),
        over = style === 'transom',
        spans =
          over && exits.some((o) => o.along === along && o.at === p.at && o.level === p.level && topped(o)),
        footed = !over && style !== 'door',
        [x, low, high] = [w / 2 + ease, y0 - (spans ? 2 : 1) * ease, y1 + ease],
        [type, tone] = decor.skins[p.look]
      const ring = (q, d, draw, side = draw) => {
        draw(flat(q, -x, -w / 2, low, high, d))
        draw(flat(q, w / 2, x, low, high, d))
        draw(flat(q, -w / 2, w / 2, low, y0, d))
        draw(flat(q, -w / 2, w / 2, y1, high, d))
        Object.values(rim(q, -w / 2, w / 2, y0, y1, 0, d)).forEach(side)
        if (spans) draw(rim(q, -x, x, low, low, 0, d).head)
      }
      const { left, right, head } = rim(at, -x, x, low, high, 0.05, inset)
      for (const c of [left, right]) face(b, type, c, [0, low, 0.15, low, 0.15, high, 0, high], tone)
      if (!under) face(b, type, head, level(head), tone)
      const paint = (hex) => (c) => face(b, 'plain', c, upon(c), hex)
      // Door leaves are almost flush with their frame. A dark step there would be a dotted line from afar.
      ring(at, 0.05, paint(decor.casement), paint((style !== 'door' && decor.rebate) || decor.casement))
      if (footed) {
        const [u, y, v] = at(0, low - 0.045, 0.17),
          wide = 2 * x + 0.14
        b.box(u, y, v, along === 'u' ? wide : 0.25, 0.115, along === 'u' ? 0.25 : wide, decor.sill)
      }
      if (p.level >= levels.length) continue
      const pen = floors[p.level],
        here = (a, h, d) => [a, h, d],
        room = roomAt(p.level, at(0, 0, -0.6)[0], at(0, 0, -0.6)[2])?.name,
        [hex, grain] = decor.trim(p, room)
      const look = [grain === KIND.wood ? 0.45 : 0.6, grain, 1, 1],
        rgb = color.set(hex).toArray()
      pen.move(...at(0, 0, 0), along === 'u' ? (out > 0 ? Math.PI : 0) : -out * quarter)
      const inner = (c) => pen.quad('plain', c, upon(c), rgb, look)
      ring(here, 0.05, inner)
      const jambs = rim(here, -x, x, low, high, 0.05, thick - inset)
      for (const c of [jambs.left, jambs.right, ...(under ? [] : [jambs.head])]) inner(c)
      // Sill board and a flat trim around the opening
      const kind = look[1],
        d = thick - inset
      if (footed)
        pen.box('plain', 0, low - 0.022, (d + 0.13) / 2, 2 * x + 0.2, 0.034, d + 0.07, hex, kind, 0.4, 63)
      const tall = high - low + (under ? 0 : 0.09)
      for (const s of sides)
        pen.box('plain', s * (x + 0.045), low, d + 0.011, 0.09, tall, 0.022, hex, kind, 0.5, 55)
      if (!under) pen.box('plain', 0, high, d + 0.013, 2 * x, 0.09, 0.024, hex, kind, 0.5, 60)
      if (footed) pen.box('plain', 0, low - 0.1, d + 0.01, 2 * x + 0.1, 0.08, 0.02, hex, kind, 0.5, 59)
      if (style === 'door') {
        // Its threshold, half outside and half in the room
        const { y } = levels[p.level],
          [u, , v] = at(0, 0, inset / 2)
        b.box(
          u,
          y + 0.012,
          v,
          along === 'u' ? 2 * x : inset,
          0.026,
          along === 'u' ? inset : 2 * x,
          decor.sill,
        )
        pen.box('plain', 0, y, d / 2, 2 * x, 0.024, d, hex, kind, 0.5, 63)
      }
    }
  }

  // ---- Doorways --------------------------------------------------------------------------------------------
  function doorways(b, floors) {
    for (const o of exits) {
      const { along, n0, n1, at, w, y0, y1 } = o,
        out = along === 'u' ? (n0 < 0 ? -1 : 1) : Math.sign(n0),
        p = facing({ along, n: out > 0 ? n1 : n0, at, out })
      const { left, right, sill, head } = rim(p, -w / 2, w / 2, y0, y1, -thick, 0),
        glazed = topped(o)
      const [stone, shade] = decor.jamb?.(o) || ['ashlar', decor.sill]
      for (const c of [left, right]) face(b, stone, c, [0, y0, thick, y0, thick, y1, 0, y1], shade)
      if (!glazed) face(b, 'plain', head, level(head), decor.sill)
      face(
        b,
        'plain',
        sill.map((q, i) => (i % 3 === 1 ? q + 0.006 : q)),
        level(sill),
        0x8f8674,
      )
      // The building hangs its own doors, and says how the opening is trimmed on the room side.
      const trim = decor.leaf(b, o, p, out)
      if (!trim) continue
      const pen = floors[o.level],
        [hex, kind] = trim
      pen.move(...p(0, y0, -thick), along === 'u' ? (out > 0 ? Math.PI : 0) : -out * quarter)
      // Panes over the doorway bring the rest of the trim.
      const [side, tall] = glazed ? [0.09, y1 - y0] : [0.14, y1 - y0 + 0.14]
      for (const s of sides)
        pen.box('plain', s * ((w + side) / 2), 0, 0.013, side, tall, 0.026, hex, kind, 0.5)
      if (!glazed) pen.box('plain', 0, y1 - y0, 0.013, w, 0.14, 0.026, hex, kind, 0.5, 63)
    }
  }
  // One mesh of plain boxes casts every shadow of the building, inside and out. It is only drawn into the shadow
  // map, where it is far cheaper than the detailed rooms.
  function caster(group) {
    const loose = new Set(['seat', 'tread', 'kick', 'rail', 'railing', 'curb', 'bar']),
      boxes = parts.filter((p) => !loose.has(p.look)),
      at = new Float32Array(boxes.length * 24),
      index = new Uint32Array(boxes.length * 36)
    const faces = [
      1, 5, 7, 1, 7, 3, 0, 2, 6, 0, 6, 4, 2, 3, 7, 2, 7, 6, 0, 4, 5, 0, 5, 1, 4, 6, 7, 4, 7, 5, 0, 1, 3, 0, 3,
      2,
    ]
    boxes.forEach((p, i) => {
      const { u0, u1, v0, v1, y0, y1 } = p,
        [cos, sin] = [Math.cos(p.turn || 0), Math.sin(p.turn || 0)]
      for (let c = 0; c < 8; c++) {
        const y = c & 2 ? y1 : y0
        if (p.turn) {
          const [a, d] = [(c & 4 ? p.w : -p.w) / 2, (c & 1 ? p.d : -p.d) / 2]
          at.set([p.u + a * cos + d * sin, y, p.v - a * sin + d * cos], (i * 8 + c) * 3)
        } else at.set([c & 4 ? u1 : u0, y, c & 1 ? v1 : v0], (i * 8 + c) * 3)
      }
      index.set(
        faces.map((f) => i * 8 + f),
        i * 36,
      )
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(at, 3))
    g.setIndex(new T.BufferAttribute(index, 1))
    g.computeBoundingSphere()
    g.setDrawRange(0, 0)
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial())
    mesh.castShadow = true
    mesh.onBeforeShadow = () => g.setDrawRange(0, Infinity)
    mesh.onAfterShadow = () => g.setDrawRange(0, 0)
    group.add(mesh)
  }

  return { exits, walls, sashes, doorways, caster }
}
