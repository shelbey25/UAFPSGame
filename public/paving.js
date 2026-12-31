// WGS84 map extract in local metres, north along -Z. All paint and paving
// is batched. World-space UVs keep the courses continuous at path joins.
import * as T from './three.module.js'
import { Batch } from './batch.js'

const cell = 16
const key = (i, j) => i * 4096 + j
const repeats = { grass: 4.6, asphalt: 5.8, concrete: 4.4, brick: 3.6, paint: 3 }
const turf = 0xe4df98,
  stone = 0xf2e2c9,
  tar = 0xcec9bf,
  ivory = 0xfff7df,
  gold = 0xffcc55

function inside(x, z, ring) {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j]
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) odd = !odd
  }
  return odd
}

function distance2(s, x, z) {
  const a = x - s.x,
    b = z - s.z
  const t = Math.max(0, Math.min(s.length, a * s.u + b * s.v))
  return (a - t * s.u) ** 2 + (b - t * s.v) ** 2
}

// A single spatial lookup serves tree clearance, footsteps and junction detailing.
function network(data) {
  const cells = new Map(),
    segments = []
  function add(s, l, t, r, b) {
    for (let i = Math.floor(l / cell); i <= Math.floor(r / cell); i++)
      for (let j = Math.floor(t / cell); j <= Math.floor(b / cell); j++) {
        const k = key(i, j)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(s)
      }
  }
  for (const ways of [data.roads, data.paths]) {
    for (const way of ways) {
      let start = 0
      for (let i = 1; i < way.pts.length; i++) {
        const [x, z] = way.pts[i - 1],
          [a, b] = way.pts[i]
        const length = Math.hypot(a - x, b - z),
          r = way.width / 2
        if (!length) continue
        const s = {
          way,
          road: ways === data.roads,
          x,
          z,
          r,
          start,
          length,
          u: (a - x) / length,
          v: (b - z) / length,
        }
        add(s, Math.min(a, x) - r, Math.min(b, z) - r, Math.max(a, x) + r, Math.max(b, z) + r)
        segments.push(s)
        start += length
      }
    }
  }
  const lots = data.areas.filter((a) => a.kind === 'parking' || a.kind === 'pedestrian')
  for (const lot of lots) {
    const xs = lot.pts.map((p) => p[0]),
      zs = lot.pts.map((p) => p[1])
    add(lot, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))
  }
  function near(x, z, pad = 0, test) {
    const reach = Math.max(0, pad)
    for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++)
      for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++) {
        const candidates = cells.get(key(i, j))
        if (!candidates) continue
        for (const s of candidates) {
          if (test && !test(s)) continue
          if (s.pts) {
            if (inside(x, z, s.pts) && !s.holes?.some((h) => inside(x, z, h))) return true
          } else if (s.r + pad > 0 && distance2(s, x, z) <= (s.r + pad) ** 2) return true
        }
      }
    return false
  }
  return { near, segments, lots }
}

// `pits` has the outline of every hole to leave in the lawn.
export function paving(scene, mat, data, pits) {
  const { near, segments, lots } = network(data)
  const batches = new Map(),
    color = new T.Color(),
    drains = new Batch()
  // Small local meshes allow frustum culling of the distant street grid.
  function batch(type, x, z) {
    const id = type + ':' + key(Math.floor(x / 192), Math.floor(z / 192))
    if (!batches.has(id)) batches.set(id, { type, pos: [], uv: [], rgb: [], indices: [] })
    return batches.get(id)
  }
  function vertex(m, x, y, z) {
    m.pos.push(x, y, z)
    m.uv.push(x / repeats[m.type], -z / repeats[m.type])
    m.rgb.push(color.r, color.g, color.b)
  }
  // A strip along a centreline, displaced to the right by 'side'.
  function strip(s, a, b, side, width, y, tint, type = 'paint') {
    const { x, z, u, v } = s
    const m = batch(type, x, z),
      i = m.pos.length / 3
    const l = side - width / 2,
      r = side + width / 2
    color.set(tint)
    vertex(m, x + a * u - r * v, y, z + a * v + r * u)
    vertex(m, x + b * u - r * v, y, z + b * v + r * u)
    vertex(m, x + b * u - l * v, y, z + b * v + l * u)
    vertex(m, x + a * u - l * v, y, z + a * v + l * u)
    m.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function disc(x, z, r, y, tint, type) {
    const m = batch(type, x, z),
      i = m.pos.length / 3
    const count = r > 2.5 ? 20 : 12
    color.set(tint)
    for (let j = 0; j < count; j++) {
      const a = (2 * Math.PI * j) / count
      vertex(m, x + Math.cos(a) * r, y, z + Math.sin(a) * r)
      if (j > 1) m.indices.push(i, i + j, i + j - 1)
    }
  }
  function polygon(lot) {
    const parking = lot.kind === 'parking'
    const ring = (pts) => pts.map(([x, z]) => new T.Vector2(x, z))
    const contour = ring(lot.pts),
      holes = (lot.holes || []).map(ring)
    const m = batch(parking ? 'asphalt' : 'concrete', contour[0].x, contour[0].y)
    const i = m.pos.length / 3
    color.set(parking ? 0xafa99f : stone)
    for (const p of [contour, ...holes].flat()) vertex(m, p.x, -0.017, p.y)
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, holes)) m.indices.push(i + a, i + c, i + b)
  }
  // Lawn in 24 m squares. The squares around a cellar become one piece with a hole, so its stairs stay open.
  const [xmin, zmin, xmax, zmax] = data.bounds,
    squares = []
  for (let x = xmin - 96; x < xmax + 96; x += 24)
    for (let z = zmin - 96; z < zmax + 96; z += 24) squares.push([x, z])
  const dug = pits.map((pit) => {
    const near = squares.filter(([x, z]) =>
      pit.some(([a, b]) => a > x - 24 && a < x + 48 && b > z - 24 && b < z + 48),
    )
    const [xs, zs] = [0, 1].map((i) => near.map((s) => s[i]))
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs) + 24, Math.max(...zs) + 24]
  })
  for (const [x, z] of squares)
    if (!dug.some(([l, t, r, b]) => x >= l && x < r && z >= t && z < b))
      strip({ x, z, u: 1, v: 0 }, 0, 24, 12, 24, -0.03, turf, 'grass')
  for (const [k, pit] of pits.entries()) {
    const [l, t, r, b] = dug[k],
      ring = [
        [l, t],
        [r, t],
        [r, b],
        [l, b],
      ].map(([x, z]) => new T.Vector2(x, z)),
      hole = pit.map(([x, z]) => new T.Vector2(x, z)),
      m = batch('grass', l, t),
      i = m.pos.length / 3
    color.set(turf)
    for (const p of [...ring, ...hole]) vertex(m, p.x, -0.03, p.y)
    for (const f of T.ShapeUtils.triangulateShape(ring, [hole])) {
      const [a, b, c] = f.map((k) => [...ring, ...hole][k]),
        up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0
      m.indices.push(...(up ? f : [f[0], f[2], f[1]]).map((k) => i + k))
    }
  }
  for (const lot of lots) polygon(lot)

  const inRoad = (s) => s.road
  const inLot = (s) => s.kind === 'parking'
  const isWalk = (s) => s.way && !s.road
  const isCrossing = (s) => s.way?.footway === 'crossing'
  function sidewalks(s) {
    const { way, x, z, u, v, length, start, r } = s
    // Keep expansion joints off the overlapping arms at intersecting paths.
    const other = (q) => q.way !== way && !q.road
    const pitch = way.kind === 'steps' ? 0.36 : 2.35
    for (let a = pitch - (start % pitch); a < length; a += pitch) {
      const X = x + a * u,
        Z = z + a * v
      if (!near(X, Z, r * 0.4, other)) strip(s, a - 0.011, a + 0.011, 0, r * 2 - 0.15, 0.004, 0x9b8978)
    }
    const n = Math.ceil(length / 3)
    for (let j = 0; j < n; j++) {
      const a = (j * length) / n,
        b = ((j + 1) * length) / n
      for (const sign of [-1, 1]) {
        const side = sign * (r - 0.075),
          t = (a + b) / 2
        if (!near(x + u * t - side * v, z + v * t + side * u, 0.4, other))
          strip(s, a, b, side, 0.12, 0.003, 0xbbaa91, 'concrete')
      }
    }
  }
  function crossing(s) {
    const { x, z, u, v, length, start, r } = s
    for (let t = 1 - (start % 1); t < length; t++) {
      if (near(x + u * t, z + v * t, -0.26, inRoad)) strip(s, t - 0.23, t + 0.23, 0, 2 * r, 0.032, ivory)
    }
  }
  function parking(s) {
    const { x, z, u, v, length, r } = s
    if (length < 7) return
    for (let t = 1.4; t < length; t += 2.75)
      for (const sign of [-1, 1]) {
        const X = x + u * t - sign * (r + 4.9) * v,
          Z = z + v * t + sign * (r + 4.9) * u
        if (near(X, Z, 0, inLot) && !near(X, Z, 0, inRoad))
          strip(s, t, t + 0.09, sign * (r + 2.6), 4.75, 0.022, ivory)
      }
  }
  function streets(s) {
    const { x, z, u, v, length, start, way, r } = s
    const other = (q) => q.road && q.way !== way && Math.abs(q.u * v - q.v * u) > 0.22
    const n = Math.ceil(length / 2.4),
      main = way.kind === 'secondary' || way.kind === 'tertiary'
    const lanes = way.lanes || 2
    for (let j = 0; j < n; j++) {
      const a = (length * j) / n,
        b = (length * (j + 1)) / n,
        t = (a + b) / 2
      const X = x + u * t,
        Z = z + v * t
      const dashed = Math.floor((start + t) / 3.4) % 3 === 0
      if (main && !near(X, Z, 1.3, other) && !near(X, Z, 1, isCrossing)) {
        // Two-way turn lanes get a pair of solid and broken yellow lines.
        for (const sign of [-1, 1]) {
          if (way.oneway !== 'yes') {
            const offset = lanes % 2 ? r / lanes : 0.13
            strip(s, a, b, sign * offset, 0.113, 0.024, gold)
            if (lanes % 2 && dashed) strip(s, a, b, sign * (offset - 0.25), 0.11, 0.024, gold)
          }
          if (dashed && lanes >= 4) strip(s, a, b, sign * (r - (2 * r) / lanes), 0.108, 0.024, ivory)
        }
        if (way.oneway === 'yes' && lanes > 1 && dashed) strip(s, a, b, 0, 0.11, 0.024, ivory)
      }
      for (const sign of [-1, 1]) {
        const px = X - r * v * sign,
          pz = Z + r * u * sign
        if (near(px, pz, 0.95, other) || near(px, pz, 0.85, isWalk)) continue
        strip(s, a, b, sign * (r - 0.18), 0.35, 0.021, 0x8f8980, 'concrete')
        strip(s, a + 0.009, b - 0.009, sign * (r + 0.04), 0.23, 0.047, 0xe0d4bb, 'concrete')
        if (main) strip(s, a, b, sign * (r - 0.48), 0.105, 0.024, ivory)
        if (main && b - a > 1.35 && Math.floor((start + a) / 42) !== Math.floor((start + b) / 42)) {
          const angle = -Math.atan2(v, u)
          const gx = X - sign * v * (r - 0.21),
            gz = Z + sign * u * (r - 0.21)
          drains.box(gx, 0.022, gz, 0.84, 0.01, 0.3, 0x363634, 'iron', angle)
          for (let k = -4; k <= 4; k++)
            drains.box(
              gx + k * 0.083 * u,
              0.033,
              gz + k * 0.083 * v,
              0.034,
              0.012,
              0.3,
              0x69655e,
              'iron',
              angle,
            )
        }
      }
    }
  }

  for (const s of segments) {
    const { way, x, z, u, v, r, length, road } = s
    const brick = way.surface === 'paving_stones'
    const type = brick ? 'brick' : road || way.surface === 'asphalt' ? 'asphalt' : 'concrete'
    const tint = brick ? 0xffeeee : type === 'asphalt' ? tar : stone
    const y = road ? 0.014 : brick ? 0.001 : type === 'asphalt' ? -0.008 : -0.003
    strip(s, 0, length, 0, 2 * r, y, tint, type)
    disc(x, z, r, y, tint, type)
    const end = way.pts[way.pts.length - 1]
    if (Math.hypot(end[0] - x - u * length, end[1] - z - v * length) < 0.01)
      disc(end[0], end[1], r, y, tint, type)
    if (road) {
      if (way.service === 'parking_aisle') parking(s)
      else if (way.kind !== 'service') streets(s)
    } else if (way.footway === 'crossing') crossing(s)
    else if (type === 'concrete') sidewalks(s)
  }
  for (const { type, pos, indices, uv, rgb } of batches.values()) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, mat[type])
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  drains.build(scene, mat, false)
  return (x, z, pad = 0) => near(x, z, pad)
}
