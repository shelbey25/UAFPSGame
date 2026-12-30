import * as T from './three.module.js'
import { texture, breakup } from './materials.js'
import { rng } from './world.js'

// Reuse a plank atlas for floors and joinery. Broad irregularities in the
// varnish catch the light differently across neighboring boards.
function timber() {
  const rand = rng(612)
  const t = texture(1024, 1024, (g, w, h) => {
    for (let j = 0; j < 16; j++) {
      const y = j * 64
      for (let i = -1; i < 3; i++) {
        const x = i * 512 + ((j * 211) % 512)
        g.fillStyle = `hsl(${23 + rand() * 11} 39% ${49 + rand() * 12}%)`
        g.fillRect(x, y, 512, 64)
        for (let k = 0; k < 90; k++) {
          const v = y + rand() * 62
          g.beginPath()
          g.moveTo(x, v)
          g.bezierCurveTo(x + 130, v + 2, x + 300, v - 2, x + 512, v)
          g.strokeStyle = rand() > 0.6 ? '#ffce8721' : '#3a1a090e'
          g.lineWidth = rand() * 2
          g.stroke()
        }
        g.strokeStyle = '#3d261b9c'
        g.lineWidth = 2
        g.strokeRect(x, y, 512, 64)
      }
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  return new T.MeshStandardMaterial({
    vertexColors: true,
    map: t,
    bumpMap: t,
    bumpScale: 0.024,
    roughnessMap: breakup,
    roughness: 0.82,
  })
}
export function interiors(scene, materials, Batch, buildings) {
  const wood = 0xa77b5c,
    brass = 0xd1ac6a,
    dark = 0x2a2a32,
    ivory = 0xefdfc3,
    claret = 0x923040
  const mat = { ...materials, wood: timber() }
  const rand = rng(236),
    rooms = [],
    lamps = []
  const paths = new Map()
  const signs = (label, x, y, z, rot, w) => {
    if (!paths.has(label)) {
      const map = texture(512, 92, (g, w, h) => {
        g.fillStyle = '#1c2729'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#d6ae77'
        g.lineWidth = 3
        g.strokeRect(4, 4, w - 8, h - 8)
        g.fillStyle = '#fff4d3'
        g.font = '600 54px Georgia'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(label.toUpperCase(), w / 2, h * 0.55, w - 32)
      })
      paths.set(label, new T.MeshBasicMaterial({ map }))
    }
    const mesh = new T.Mesh(new T.PlaneGeometry(w, w * 0.18), paths.get(label))
    mesh.position.set(x, y, z)
    mesh.rotation.y = rot
    scene.add(mesh)
  }
  const shell = new Batch()
  for (const o of buildings) {
    const { x, z, w, d, kind, plan } = o
    const { entry, ceiling: H } = plan
    const stadium = kind === 'stadium',
      tower = kind === 'chimes'
    if (kind === 'coliseum') {
      for (const part of plan.parts)
        if (['upper', 'shell', 'lintel'].includes(part.type))
          shell.box(
            part.x,
            (part.base + part.h) / 2,
            part.z,
            part.w,
            part.h - part.base,
            part.d,
            0xffe7d7,
            'brick',
          )
      for (const [px, pz, py] of plan.lights) lamps.push(new T.Vector3(px, py, pz))
      continue
    }
    const b = new Batch(),
      soft = new Batch(true)
    const accent = kind === 'house' ? 0x22463e : kind === 'shop' ? 0x323038 : 0x335052
    const plank = kind === 'shop' || kind === 'house' || o.name === 'Gorgas Library'
    const W = w / 2,
      D = d / 2
    if (!stadium) {
      b.box(x, 0.047, z, w - 0.64, 0.04, d - 0.64, plank ? 0xf6d7bc : 0xefdecd, plank ? 'wood' : 'concrete')
      if (!plan.stairs) b.box(x, H - 0.054, z, w - 0.72, 0.11, d - 0.72, ivory)
      for (let i = -D + 1.4; i < D - 0.35; i += 2.55) {
        if (plan.stairs && Math.abs(i) < plan.stairs.d / 2 + 0.2) continue
        b.box(x, H - 0.142, z + i, w - 0.65, 0.085, 0.125, wood, 'wood')
        b.box(x, H - 0.195, z + i, w - 0.64, 0.016, 0.086, brass, 'iron')
      }
      if (!tower) {
        b.box(x, 0.074, z, 2.98, 0.012, d - 1.4, claret, 'paint')
        for (const s of [-1, 1]) b.box(x + s * 1.34, 0.082, z, 0.043, 0.012, d - 1.65, brass)
      }
    } else {
      b.box(x, 0.043, z, w - 0.4, 0.022, d - 0.6, 0xb9b7ab, 'concrete')
      b.box(x, 0.07, z, 27.6, 0.032, 32.6, 0x5ba35c, 'grass')
      for (const side of [-1, 1]) {
        b.box(x + side * 12.2, 0.09, z, 0.112, 0.013, 31.3, ivory)
        for (let j = -5; j <= 5; j++) b.box(x + side * 4, 0.096, z + j * 2.8, 0.13, 0.025, 0.48, ivory)
        b.box(x, 0.09, z + side * 13.6, 24.4, 0.01, 3.7, claret)
        for (const offset of [-1, 1]) {
          b.cyl(x + offset * 2.4, 5.3, z + side * 14.56, 0.13, 4.6, 0xfdbd31)
          b.cyl(x + offset * 0.06, 1.55, z + side * 14.56, 0.13, 3, 0xfdbd31)
        }
        b.box(x, 3, z + side * 14.56, 5, 0.13, 0.13, 0xfdbd31)
      }
      for (let j = -5; j <= 5; j++) b.box(x, 0.092, z + j * 2.8, 24.4, 0.009, 0.095, ivory)
      for (const s of [-1, 1]) {
        // Upper seating and a lit ribbon board wrap the two end zones.
        for (let row = 0; row < 12; row++) {
          const y = 6.48 + row * 1.08,
            cz = z + s * (15.46 + row * 0.049)
          b.box(x, y, cz, 27.38, 0.98, 1.82, 0x34383e)
          for (let j = -11; j <= 11; j += 3.65) {
            b.box(x + j, y + 0.23, cz - s * 0.95, 3.16, 0.61, 0.21, row % 5 === 0 ? ivory : claret)
            for (let t = -2; t <= 2; t++)
              b.box(
                x + j + t * 0.56,
                y + 0.39,
                cz - s * 1.08,
                0.49,
                0.4,
                0.115,
                row % 5 === 0 ? ivory : 0xb02d45,
              )
          }
        }
        for (const y of [6, 12.54, 18.86]) {
          b.box(x, y, z + s * 14.17, 27.4, 0.64, 0.26, 0x6e1524)
          b.box(x, y - 0.31, z + s * 14.06, 27.4, 0.042, 0.12, 0xffb254, 'lamp')
        }
        signs('CRIMSON     •     FRONT', x, 13.5, z + s * 13.97, s < 0 ? 0 : Math.PI, 14)
        for (let i = -12; i <= 12; i += 4) {
          if (i === 0) continue
          b.box(x + i, 3, z + s * 16.8, 0.41, 6, 0.42, ivory)
          b.box(x + i, 5.26, z + s * 16.8, 1.3, 0.68, 1.04, ivory)
        }
      }
    }
    for (const side of [-1, 1]) {
      const front = z + side * D
      for (const k of [-1, 1]) {
        shell.box(x + k * entry, 1.56, front, 0.14, 3.16, 0.64, dark, 'iron')
        b.box(x + k * entry, 1.56, front - side * 0.431, 0.09, 3.14, 0.095, brass, 'iron')
      }
      shell.box(x, 3.08, front, entry * 2 + 0.2, 0.12, 0.74, dark, 'iron')
      b.box(x, 3, front - side * 0.4, entry * 2, 0.048, 0.12, 0xfff4b1, 'lamp')
      signs(
        plan.label,
        x,
        3.39,
        front - side * 0.474,
        side === -1 ? 0 : Math.PI,
        Math.min(entry * 1.86, 2.55),
      )
      if (!stadium && !tower) {
        for (const k of [-1, 1]) {
          const u = x + (k * (W + entry)) / 2
          b.box(u, 1.9, front - side * 0.42, W - entry, 3.76, 0.045, ivory)
          b.box(u, 0.57, front - side * 0.454, W - entry, 1.06, 0.049, accent)
          b.box(u, 1.123, front - side * 0.48, W - entry, 0.081, 0.093, brass, 'iron')
          const n = Math.floor((W - entry) / 2.6)
          for (let i = 0; i < n; i++) {
            const xx = x + k * (entry + 1.51 + i * 2.6)
            b.box(xx, 2.16, front - side * 0.48, 1.38, 1.86, 0.085, wood, 'wood')
            b.box(xx, 2.16, front - side * 0.532, 1.22, 1.63, 0.044, 0xeddbc4, 'glass')
            for (const j of [-1, 0, 1])
              b.box(xx, 2.16 + j * 0.51, front - side * 0.56, 1.25, 0.045, 0.063, brass, 'iron')
          }
        }
        b.box(x + side * (W - 0.411), H / 2, z, 0.06, H, d - 0.8, ivory)
        b.box(x + side * (W - 0.45), 0.57, z, 0.06, 1.08, d - 0.82, accent)
        b.box(x + side * (W - 0.47), 1.12, z, 0.074, 0.064, d - 0.82, wood, 'wood')
      }
    }
    if (plan.stairs) {
      const { x: sx, top, roof, d: run, w: width } = plan.stairs
      // The arrows are visible from both entrances. The runner and brass
      // edge continue up the steps to make the walkable route easy to read.
      signs('↑   Floor 2', sx, H - 0.44, z + run / 2 + 0.04, 0, 2.16)
      signs('Stairs   →', sx - width / 2 - 0.18, 2.25, z, -Math.PI / 2, 2.25)
      signs('↓   Floor 1', sx, top + 0.55, z + run / 2 - 0.02, Math.PI, 2)
      b.box(sx, H - 0.45, z + run / 2, 2.28, 0.51, 0.07, dark)
      b.box(sx, H - 0.73, z + run / 2, 2.06, 0.038, 0.064, 0xffdc97, 'lamp')
      lamps.push(new T.Vector3(sx, H - 0.92, z + run / 2 + 0.1))
      b.box(x, roof - 0.042, z, w - 0.74, 0.09, d - 0.74, ivory)
      b.box(x, top + 0.017, z, 2.78, 0.02, d - 1.36, claret, 'paint')
      for (const s of [-1, 1]) {
        b.box(x + s * 1.27, top + 0.03, z, 0.035, 0.012, d - 1.5, brass)
        b.box(x + s * (W - 0.42), (roof + top) / 2, z, 0.06, roof - top, d - 0.8, ivory)
        b.box(x + s * (W - 0.46), top + 0.48, z, 0.08, 0.95, d - 0.8, accent)
        b.box(x + s * (W - 0.48), top + 0.97, z, 0.11, 0.08, d - 0.8, wood, 'wood')
        b.box(
          sx + s * (width / 2 - 0.11),
          top / 2 + 0.94,
          z,
          0.084,
          0.084,
          Math.hypot(run, top),
          brass,
          'iron',
          0,
          Math.atan2(top, run),
        )
        for (const t of [-1, 1])
          b.box(
            sx + s * (width / 2 - 0.06),
            top * (0.5 - t * 0.38) + 0.87,
            z + run * t * 0.38,
            0.14,
            0.1,
            0.08,
            dark,
            'iron',
          )
      }
      for (let i = -D + 1.5; i < D - 0.4; i += 3.1)
        b.box(x, roof - 0.13, z + i, w - 0.7, 0.09, 0.13, wood, 'wood')
    }
    for (const part of plan.parts) {
      const { x: a, z: c, w: u, d: v, h, base, dir: k, type } = part
      if (['shell', 'upper', 'lintel', 'pier', 'deck'].includes(type)) {
        shell.box(a, (base + h) / 2, c, u, h - base, v, kind === 'center' ? 0xf5f5f5 : 0xffe7d7, 'brick')
        continue
      }
      if (type === 'slab') {
        shell.box(a, (base + h) / 2, c, u, h - base, v, ivory)
        b.box(a, h - 0.018, c, u - 0.01, 0.045, v - 0.01, 0xebd0b5, 'wood')
      } else if (type === 'sill' || type === 'jamb') {
        if (type === 'sill') {
          shell.box(a, (base + h) / 2, c, u, h - base, v, 0xffe7d7, 'brick')
          shell.box(a, h - 0.045, c, u, 0.105, v + 0.26, ivory)
          shell.box(a, h + 1.72, c, u, 0.14, v + 0.18, ivory)
          b.box(a, h - 0.54, c - Math.sign(c - z) * 0.22, u, 0.86, 0.1, accent)
        } else shell.box(a, (base + h) / 2, c, u + 0.035, h - base, v + 0.095, ivory)
      } else if (type === 'tread') {
        shell.box(a, h / 2, c, u, h, v, wood, 'wood')
        b.box(a, h + 0.008, c, 1.46, 0.016, v, claret, 'paint')
        b.box(a, h - 0.026, c + v / 2, u, 0.035, 0.048, brass, 'iron')
        for (const side of [-1, 1]) b.box(a + side * 0.68, h + 0.018, c, 0.034, 0.01, v, brass)
      } else if (type === 'stairwall' || type === 'rail') {
        shell.box(a, (base + h) / 2, c, u, h - base, v, accent)
        b.box(a, h - 0.036, c, u + 0.065, 0.095, v + 0.066, wood, 'wood')
        b.box(a, h - 0.18, c, u + 0.026, 0.036, v + 0.026, brass, 'iron')
        if (type === 'stairwall') {
          b.box(a + k * 0.092, 0.51, c, 0.04, 1.02, v, wood, 'wood')
          b.box(a + k * 0.106, 1.04, c, 0.06, 0.061, v, brass)
        }
      } else if (type === 'cabinet') {
        shell.box(a, (base + h) / 2, c, u - 0.06, h - base, v - 0.06, wood, 'wood')
        b.box(a, h - 0.06, c, u, 0.12, v, ivory)
        for (const side of [-1, 1]) {
          for (let i = 0; i < Math.round(u); i++) {
            const cx = a + u * ((i + 0.5) / Math.round(u) - 0.5)
            for (const y of [base + 0.33, base + 0.8]) {
              b.box(cx, y, c + (side * v) / 2, u / Math.round(u) - 0.06, 0.44, 0.064, 0x71422f, 'wood')
              b.box(cx, y, c + side * (v / 2 + 0.05), 0.21, 0.045, 0.052, brass, 'iron')
            }
          }
        }
      } else if (type === 'partition') {
        b.box(a, H / 2, c, u, H, v, ivory)
        b.box(a, 0.57, c, u + 0.02, 1.07, v + 0.02, accent)
        for (let y of [0.14, 1.11, H - 0.24]) b.box(a, y, c, u + 0.066, 0.1, v + 0.066, wood, 'wood')
      } else if (type === 'stand') {
        for (let j = 0; j < 9; j++) {
          b.box(a + k * (j - 4) * 0.63, 1.05 + j * 0.65, c, 0.65, 2.1 + j * 1.3, v, 0x9e978d, 'concrete')
          for (let t = -14; t <= 14; t += 4)
            b.box(a + k * (j - 4) * 0.63, 2.36 + j * 1.3, c + t, 0.6, 0.43, 3.45, claret)
        }
        for (let row = 0; row < 13; row++) {
          const y = 6.12 + row * 1.08
          b.box(a - k * 2.88, y, c, 0.54, 0.99, 32.1, 0x34383e)
          for (let i = -14; i < 16; i += 4) {
            b.box(a - k * 3.16, y + 0.13, c + i, 0.16, 0.58, 3.42, row % 6 ? claret : ivory)
            for (let j = -2; j <= 2; j++)
              b.box(a - k * 3.3, y + 0.26, c + i + j * 0.61, 0.18, 0.46, 0.54, row % 6 ? 0xb02d45 : ivory)
          }
        }
        for (const y of [6, 12.54, 18.86]) {
          b.box(a - k * 3.46, y, c, 0.26, 0.68, 32, claret)
          b.box(a - k * 3.6, y - 0.33, c, 0.12, 0.04, 32, 0xffb254, 'lamp')
        }
        b.box(a + k * 2.7, 9.35, c, 0.2, 8.27, v, dark)
      } else if (type === 'shelf' || type === 'bar') {
        const bar = type === 'bar'
        const height = h - base
        b.box(a, base + height / 2, c, 0.29, height, v - 0.09, 0x794e37, 'wood')
        for (const side of [-1, 1])
          b.box(a, base + height / 2, c + side * (v / 2 - 0.04), u, height, 0.08, wood, 'wood')
        for (let j = 0; j <= 5; j++) {
          const y = base + 0.12 + ((height - 0.16) * j) / 5
          b.box(a, y, c, u - 0.014, 0.068, v - 0.14, 0xe5bc91, 'wood')
          if (j === 5) continue
          for (let f = -v / 2 + 0.17; f < v / 2 - 0.12; f += bar ? 0.26 : 0.137) {
            const tint = [0x8c3140, 0x39565b, 0x573a32, 0xc7834b, 0x2f3c54, 0x777354][Math.floor(rand() * 6)]
            const tall = ((0.65 + 0.25 * rand()) * (height - 0.16)) / 5
            if (bar) {
              b.cyl(a - k * 0.23, y + 0.154, c + f, 0.138, 0.27, tint, 'iron')
              b.cyl(a - k * 0.23, y + 0.324, c + f, 0.069, 0.12, brass, 'iron')
            } else b.box(a, y + tall / 2 + 0.03, c + f, u * 0.87, tall, 0.128, tint)
          }
        }
      } else if (type === 'counter') {
        b.box(a, 0.53, c, u * 0.92, 1.02, v * 0.92, wood, 'wood')
        b.box(a, h - 0.065, c, u, 0.13, v, 0xf6dfbf, 'concrete')
        for (const y of [0.14, 0.96]) b.box(a, y, c, u * 0.96, 0.046, v * 0.95, brass, 'iron')
        b.box(a, h + 0.13, c, 0.36, 0.3, 0.27, dark, 'iron')
        b.box(a, h + 0.17, c, 0.372, 0.16, 0.19, 0x83bbae, 'glass')
      } else if (type === 'study') {
        b.box(a, 0.82, c, u, 0.105, 1.13, 0xdaba90, 'wood')
        b.box(a, 0.665, c, u - 0.18, 0.23, 0.86, wood, 'wood')
        for (const side of [-1, 1]) {
          for (const k of [-1, 1])
            b.box(a + side * (u / 2 - 0.12), 0.4, c + k * 0.4, 0.071, 0.8, 0.071, dark, 'iron')
          const xx = a + side * u * 0.26
          b.box(xx, 0.52, c + 0.66, 0.58, 0.14, 0.49, claret)
          b.box(xx, 0.8, c + 0.86, 0.59, 0.57, 0.093, accent)
          b.cyl(xx, 0.3, c + 0.66, 0.082, 0.47, dark, 'iron')
          b.cyl(xx, 0.112, c + 0.66, 0.42, 0.069, dark, 'iron')
          b.box(xx, 0.91, c, 0.42, 0.068, 0.28, side > 0 ? accent : claret)
          b.box(xx, 0.948, c, 0.36, 0.014, 0.26, ivory)
        }
      } else if (type === 'board') {
        b.box(a, 1.81, c, u, 1.75, v, wood, 'wood')
        b.box(a - k * 0.09, 1.81, c, 0.04, 1.58, v - 0.23, 0x294340)
        b.box(a - k * 0.12, 1, c, 0.23, 0.048, v, brass, 'iron')
        for (let j = 0; j < 5; j++)
          b.box(a - k * 0.119, 2.3 - j * 0.2, c - v * 0.17, 0.015, 0.012, 0.4 + rand() * 0.72, ivory)
      } else if (type === 'cafe') {
        b.cyl(a, h - 0.05, c, u, 0.095, 0xeac6a1, 'wood')
        b.cyl(a, h * 0.48, c, 0.124, h * 0.85, brass, 'iron')
        b.cyl(a, 0.104, c, 0.65, 0.058, dark, 'iron')
        b.cyl(a + 0.17, h + 0.088, c, 0.13, 0.175, ivory)
      } else if (type === 'bed') {
        soft.box(a, 0.35, c, u, 0.48, v, wood, 'wood')
        soft.box(a, 0.69, c, u, 0.29, v, ivory)
        soft.box(a, 0.79, c, 1.54, 0.17, v + 0.03, accent)
        soft.box(a + k * 0.94, 0.92, c, 0.59, 0.24, 1.52, ivory)
      } else if (type === 'sofa') {
        const long = u > v
        soft.box(a, 0.39, c, u, 0.56, v, claret)
        soft.box(
          a + (long ? 0 : k * 0.416),
          0.74,
          c + (long ? 0.388 : 0),
          long ? u : 0.26,
          0.64,
          long ? 0.28 : v,
          claret,
        )
        for (const j of [-1, 1])
          soft.box(
            a + (long ? j * (u * 0.5 - 0.14) : 0),
            0.63,
            c + (long ? 0 : j * (v * 0.5 - 0.14)),
            long ? 0.29 : u,
            0.43,
            long ? v : 0.29,
            claret,
          )
      }
    }
    for (const [px, pz, y = H - 0.45] of plan.lights) {
      b.cyl(px, y + 0.15, pz, 0.066, 0.49, dark, 'iron')
      b.cyl(px, y, pz, 0.96, 0.164, dark, 'iron')
      b.cyl(px, y - 0.11, pz, 0.87, 0.084, 0xffe7b5, 'lamp')
      b.cyl(px, y - 0.11, pz, 0.93, 0.032, brass, 'iron')
      lamps.push(new T.Vector3(px, y - 0.28, pz))
    }
    const root = b.build(scene, mat, false)
    soft.build(root, mat, false)
    rooms.push({ root, o })
  }
  shell.build(scene, mat)
  const fill = [0, 1, 2].map(() => {
    const l = new T.PointLight(0xffcc92, 0, 10, 1.74)
    scene.add(l)
    return l
  })
  let last = new T.Vector3(1e4, 0, 0),
    near = []
  return (pos) => {
    if (last.distanceToSquared(pos) > 1) {
      last.copy(pos)
      for (const { root, o } of rooms) root.visible = Math.hypot(pos.x - o.x, pos.z - o.z) < 46 + o.w
      near = lamps.sort((a, b) => a.distanceToSquared(pos) - b.distanceToSquared(pos)).slice(0, 3)
    }
    fill.forEach((l, i) => {
      l.position.copy(near[i])
      l.intensity = 26 * T.MathUtils.smoothstep(14 - near[i].distanceTo(pos), 0, 8)
    })
  }
}
