import * as T from './three.module.js'
import { Batch } from './batch.js'

const iron = 0x263234,
  rim = 0x455052,
  brass = 0xb99762,
  red = 0x9e2531
const plane = new T.PlaneGeometry(1, 1)
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10)
function post(b, y, d, h, c = iron, x = 0, z = 0) {
  b.add(cylinder, x, y, z, d, h, d, c, 'iron')
}
function turn(b, outline, tint = iron) {
  b.profile(0, 0, 0, outline, 1, 1, 1, tint, 'iron', 0, 0, 0, 12)
}
function canvasMaterial(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 8
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.78,
    emissive: 0xffeec9,
    emissiveMap: map,
    emissiveIntensity: 0.18,
  })
}

// Small, original two-sided campus pennants. The stitched edges follow the folds.
function pennant(g, w, h) {
  const cloth = g.createLinearGradient(0, 0, w, 0)
  for (const [stop, color] of [
    [0, '#710e25'],
    [0.5, '#b12339'],
    [1, '#790b24'],
  ])
    cloth.addColorStop(stop, color)
  g.fillStyle = cloth
  g.fillRect(0, 0, w, h)
  g.strokeStyle = '#e8bf80'
  g.lineWidth = 4
  g.strokeRect(13, 13, w - 26, h - 26)
  g.translate(w / 2, 0)
  g.fillStyle = '#fff2d9'
  g.textAlign = 'center'
  g.font = 'bold 30px Georgia,serif'
  g.fillText('TUSCALOOSA', 0, 85, w - 56)
  g.font = '40px Georgia,serif'
  g.fillText('1831', 0, h - 64)
  g.fillRect(-36, 216, 72, 307)
  for (const [y, a] of [
    [134, 46],
    [146, 41],
    [202, 41],
    [211, 46],
    [516, 44],
    [530, 52],
  ])
    g.fillRect(-a, y, a * 2, 8)
  for (const s of [-1, 1]) g.fillRect(s * 30 - 6, 151, 12, 57)
  g.beginPath()
  g.arc(0, 184, 13, Math.PI, 0)
  g.lineTo(15, 193)
  g.lineTo(-15, 193)
  g.fill()
  g.fillStyle = '#912237'
  for (let j = 0; j < 4; j++) g.fillRect(-4, 248 + j * 68, 8, 31)
}
function lantern(b, banner) {
  turn(b, [
    [0.23, -0.04],
    [0.23, 0.11],
    [0.19, 0.14],
    [0.17, 0.19],
    [0.154, 0.62],
    [0.171, 0.67],
    [0.17, 0.73],
    [0.115, 0.83],
    [0.089, 1.08],
    [0.06, 4.1],
    [0.096, 4.14],
    [0.097, 4.22],
    [0.063, 4.27],
    [0.075, 4.4],
    [0.23, 4.52],
    [0.23, 4.57],
    [0, 4.57],
  ])
  for (const [y, d] of [
    [0.145, 0.406],
    [0.72, 0.355],
    [4.19, 0.206],
    [4.54, 0.47],
  ])
    post(b, y, d, 0.022, brass)
  // Frosted six-sided lantern with tapered ribs and a crown.
  b.add(new T.CylinderGeometry(0.286, 0.195, 0.61, 6), 0, 4.88, 0, 1, 1, 1, 0xffdd94, 'lamp')
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3
    b.box(Math.sin(a) * 0.246, 4.88, Math.cos(a) * 0.246, 0.034, 0.66, 0.036, iron, 'iron', a, 0.15)
  }
  turn(b, [
    [0.325, 5.17],
    [0.325, 5.21],
    [0.36, 5.22],
    [0.36, 5.25],
    [0.16, 5.36],
    [0.11, 5.45],
    [0.105, 5.51],
    [0.045, 5.54],
    [0.045, 5.64],
    [0.062, 5.68],
    [0, 5.78],
  ])
  if (!banner) return
  for (const y of [2.27, 4.06]) {
    post(b, y, 0.19, 0.105, rim)
    b.box(0.48, y, 0, 0.98, 0.038, 0.038, iron, 'iron')
    post(b, y, 0.056, 0.075, brass, 0.97)
  }
  const cloth = new T.PlaneGeometry(1, 1, 8, 4)
  const v = cloth.attributes.position
  for (let i = 0; i < v.count; i++) v.setZ(i, Math.cos(v.getX(i) * 12.56) * (0.033 - 0.123 * v.getY(i) ** 2))
  cloth.computeVertexNormals()

  b.add(cloth, 0.522, 3.165, 0.0015, 0.743, 1.78, 1, 0xffffff, 'pennant')
  for (let i = 0; i < v.count; i++) v.setZ(i, -v.getZ(i))
  cloth.computeVertexNormals()
  b.add(cloth, 0.522, 3.165, -0.0015, 0.743, 1.78, 1, 0xffffff, 'pennant', Math.PI)
}
function bench(b) {
  // Slatted seat and raked back, on two cast-iron frames with brass fixings.
  for (let j = 0; j < 5; j++) {
    const c = [0x915b3a, 0xb47b4f, 0xa36e48, 0x97613d, 0xb9875b][j]
    b.box(0, 0.464, 0.24 - j * 0.11, 1.84, 0.046, 0.098, c)
    b.box(0, 0.56 + j * 0.092, -0.246 - j * 0.016, 1.84, 0.08, 0.041, c, 'plain', 0, -0.17)
  }
  for (const s of [-1, 1]) {
    const x = s * 0.795
    for (const z of [-0.18, 0.2]) {
      b.box(x, 0.196, z, 0.07, 0.48, 0.085, iron, 'iron')
      b.box(x, 0.016, z, 0.13, 0.088, 0.15, rim, 'iron')
    }
    b.box(x, 0.389, 0, 0.076, 0.096, 0.614, rim, 'iron')
    b.box(x, 0.68, -0.318, 0.06, 0.615, 0.064, iron, 'iron', 0, -0.17)
    b.box(x, 0.65, 0.005, 0.076, 0.044, 0.575, iron, 'iron', 0, 0.086)
    b.box(x, 0.556, 0.242, 0.057, 0.165, 0.052, iron, 'iron')
    for (let j = 0; j < 5; j++)
      b.box(x, 0.56 + j * 0.092, -0.225 - j * 0.016, 0.018, 0.018, 0.01, brass, 'iron')
  }
}
function bin(b) {
  post(b, 0.427, 0.572, 0.904)
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 9
    b.box(Math.sin(a) * 0.292, 0.436, Math.cos(a) * 0.292, 0.071, 0.759, 0.027, rim, 'iron', a)
  }
  for (const y of [0.07, 0.82]) post(b, y, 0.632, 0.061)
  turn(
    b,
    [
      [0.319, 0.85],
      [0.32, 0.9],
      [0.26, 0.98],
      [0.16, 1.0],
      [0.16, 0.82],
    ],
    rim,
  )
  post(b, 0.89, 0.645, 0.019, brass)
}
function bollard(b) {
  turn(b, [
    [0.136, -0.03],
    [0.136, 0.07],
    [0.105, 0.12],
    [0.094, 0.69],
    [0.118, 0.72],
    [0.118, 0.76],
    [0.091, 0.79],
    [0.12, 0.86],
    [0.107, 0.91],
    [0.065, 0.955],
    [0, 0.97],
  ])
  post(b, 0.74, 0.242, 0.025, brass)
}
function hydrant(b) {
  turn(
    b,
    [
      [0.18, -0.045],
      [0.18, 0.095],
      [0.137, 0.124],
      [0.137, 0.73],
      [0.16, 0.748],
      [0.16, 0.784],
      [0.127, 0.79],
      [0.116, 0.842],
      [0.055, 0.893],
      [0, 0.9],
    ],
    red,
  )
  post(b, 0.76, 0.328, 0.036, brass)
  post(b, 0.92, 0.084, 0.094, red)
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
    b.add(
      cylinder,
      Math.sin(a) * 0.16,
      0.53,
      Math.cos(a) * 0.16,
      0.157,
      0.17,
      0.157,
      red,
      'iron',
      a,
      Math.PI / 2,
    )
    b.add(
      cylinder,
      Math.sin(a) * 0.25,
      0.53,
      Math.cos(a) * 0.25,
      0.184,
      0.055,
      0.184,
      brass,
      'iron',
      a,
      Math.PI / 2,
    )
    b.box(Math.sin(a) * 0.29, 0.53, Math.cos(a) * 0.29, 0.065, 0.065, 0.063, iron, 'iron', a)
  }
}

const streets = [
  'University Blvd',
  'Colonial Dr',
  '6th Ave',
  'Capstone Dr',
  '7th Ave',
  'Stadium Dr',
  'Elm Dr',
  'McCorvey Dr',
]
function streetNames(g, w, h) {
  const row = h / streets.length
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 86px sans-serif'
  for (const name of streets) {
    g.fillStyle = '#24473f'
    g.fillRect(0, 0, w, row)
    g.strokeStyle = '#e8eddf'
    g.lineWidth = 5
    g.strokeRect(8, 8, w - 16, row - 16)
    g.fillStyle = '#fff9e7'
    g.fillText(name, w / 2, row / 2 + 4, w - 60)
    g.translate(0, row)
  }
}
function signs(b, x, z, a, id1, id2) {
  post(b, 1.56, 0.089, 3.21, iron, x, z)
  post(b, 0.24, 0.15, 0.56, iron, x, z)
  post(b, 3.19, 0.124, 0.076, brass, x, z)
  for (const [j, id] of [id1, id2].entries()) {
    const angle = a + (j * Math.PI) / 2,
      y = 2.668 + j * 0.323
    b.box(x, y, z, 1.91, 0.303, 0.095, iron, 'iron', angle)
    const plate = plane.clone(),
      uv = plate.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (id + 1 - uv.getY(i)) / streets.length)
    for (const side of [-1, 1]) {
      b.add(
        plate,
        x + Math.sin(angle) * side * 0.05,
        y,
        z + Math.cos(angle) * side * 0.05,
        1.88,
        0.276,
        1,
        0xffffff,
        'streetNames',
        angle + (side < 0 ? Math.PI : 0),
      )
    }
  }
}

function crosswalk(g, w, h) {
  g.fillStyle = '#e3ed51'
  g.fillRect(0, 0, w, h)
  g.translate(w / 2, h / 2)
  g.strokeStyle = g.fillStyle = '#202328'
  g.lineWidth = 9
  g.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28)
  g.rotate(Math.PI / 4)
  g.beginPath()
  g.arc(22, -128, 29, 0, Math.PI * 2)
  g.fill()
  g.lineCap = g.lineJoin = 'round'
  for (const [thickness, coords] of [
    [31, [-100, 2, -56, -67, 17, -74, 62, -17, 116, -9]],
    [53, [13, -69, -5, 26]],
    [40, [-5, 13, -38, 92, -101, 149]],
    [39, [-5, 17, 75, 62, 85, 149]],
  ]) {
    g.lineWidth = thickness
    g.beginPath()
    for (let i = 0; i < coords.length; i += 2) g.lineTo(coords[i], coords[i + 1])
    g.stroke()
  }
}
function crossingSign(b) {
  post(b, 1.32, 0.065, 2.7, rim)
  b.box(0, 2.395, 0.052, 0.785, 0.785, 0.027, rim, 'iron', 0, 0, Math.PI / 4)
  b.add(plane, 0, 2.395, 0.069, 0.772, 0.772, 1, 0xffffff, 'crosswalk', 0, 0, Math.PI / 4)
}

function lines(ways) {
  return ways.flatMap((way) =>
    way.pts.slice(1).map(([a, b], i) => {
      const [x, z] = way.pts[i],
        u = a - x,
        v = b - z
      return { x, z, u, v, length2: u * u + v * v, width: way.width, way }
    }),
  )
}
function closest(x, z, segments) {
  let winner,
    best = Infinity
  for (const s of segments) {
    const t = Math.max(0, Math.min(1, ((x - s.x) * s.u + (z - s.z) * s.v) / s.length2))
    const dx = s.x + s.u * t - x,
      dz = s.z + s.v * t - z
    const d = dx * dx + dz * dz
    if (d < best) {
      best = d
      winner = { dx, dz, edge: Math.sqrt(d) - s.width / 2, s }
    }
  }
  return winner
}

// Lamp and bench locations start with the public OSM point features.
// Supplemental street furniture follows the verge, away from path centres.
export function streetFurniture(scene, mat, data) {
  const roads = lines(data.roads),
    paths = lines(data.paths)
  const boulevard = roads.filter((r) => r.way.name === 'University Boulevard')
  const props = new Map(),
    bounds = [],
    plaques = new Batch()
  const materials = {
    ...mat,
    crosswalk: canvasMaterial(512, 512, crosswalk),
    pennant: canvasMaterial(384, 896, pennant),
    streetNames: canvasMaterial(1024, 1152, streetNames),
  }
  const reserved = [...data.trees, ...data.landmarks.map((p) => p.pt), ...data.entrances.map((p) => p.pt)]
  const shells = data.buildings.map(({ pts }) => {
    const xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1])
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
  })
  function available(x, z, r) {
    return (
      x * x + z * z > 12 ** 2 &&
      !shells.some(
        ([l, t, a, b]) => x > l - r - 1.15 && x < a + r + 1.15 && z > t - r - 1.15 && z < b + r + 1.15,
      ) &&
      !reserved.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < (r + 1.1) ** 2) &&
      !bounds.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (r + p.r + 0.46) ** 2) &&
      closest(x, z, roads).edge > r + 0.15 &&
      closest(x, z, paths).edge > r + 0.06
    )
  }
  function place(model, x, z, r, yaw = 0) {
    if (!available(x, z, model === bench ? 0.73 : r)) return false
    if (!props.has(model)) props.set(model, [])
    const m = new T.Matrix4().makeRotationY(yaw)
    m.setPosition(x, 0, z)
    props.get(model).push(m)
    bounds.push({ x, z, r })
    if (model === bench)
      for (const s of [-0.64, 0.64]) bounds.push({ x: x + s * Math.cos(yaw), z: z - s * Math.sin(yaw), r })
    return true
  }
  for (const [x, z, id, other, a] of [
    [-190, -12, 0, 1, -0.206],
    [170, 59, 0, 2, -0.21],
    [206, -236, 3, 2, -0.13],
    [-116, -265, 3, 1, -0.13],
    [104, -246, 3, 4, -0.13],
    [-337, -43, 0, 5, -0.21],
    [71, 59, 0, 6, -0.21],
    [-24, -261, 3, 7, -0.13],
  ]) {
    for (const [dx, dz] of [
      [0, 0],
      [1.5, 0],
      [-1.5, 0],
      [0, 1.6],
      [0, -1.6],
      [2, 2],
      [-2, -2],
      [3, -3],
    ]) {
      if (!available(x + dx, z + dz, 0.18)) continue
      bounds.push({ x: x + dx, z: z + dz, r: 0.16 })
      signs(plaques, x + dx, z + dz, a, id, other)
      break
    }
  }
  for (const [x, z, heading] of [
    [177, 5, 0.06],
    [186.6, -8, 3.2],
    [182.5, -80, 0.06],
    [192, -92, 3.2],
    [-201, -1, -1.78],
    [-166, -5, 1.36],
    [157, 74, -1.78],
    [198, 70, 1.36],
  ]) {
    for (const dx of [0, -0.75, 0.75, -2, 2]) if (place(crossingSign, x + dx, z, 0.11, heading)) break
  }
  for (const [x, z] of data.lamps) place(lantern, x, z, 0.24)
  const banner = (b) => lantern(b, true)
  // Follow the true boulevard heading and adapt to lane-count changes.
  for (let a = -505; a < 362; a += 29) {
    const p = closest(a, 35 + 0.21 * a, boulevard)
    const len = Math.sqrt(p.s.length2),
      u = Math.abs(p.s.u) / len,
      v = (p.s.v * Math.sign(p.s.u)) / len
    for (const side of [-1, 1]) {
      const at = (s, t) => [a + p.dx - v * s * side + t * u, 35 + 0.21 * a + p.dz + u * s * side + t * v]
      for (const d of [1.45, 2.6, 4.9]) {
        const [x, z] = at(p.s.width / 2 + d, side * 2)
        if (place(banner, x, z, 0.24, Math.atan2(u, v) + (side > 0 ? Math.PI : 0))) break
      }
      if (side > 0 && (a + 505) % 87 === 0)
        place(hydrant, ...at(p.s.width / 2 + 1.25, 10), 0.24, Math.atan2(v, -u))
    }
  }
  // Supplement the perimeter only. Keep the main view across the Quad open.
  for (let z = -206; z < 0; z += 28) {
    for (const x of [183 - z * 0.06, -176 - z * 0.21])
      for (const dx of [0, -3, 3]) if (place(lantern, x + dx, z, 0.24)) break
  }
  for (const [x, z] of [
    ...data.benches,
    [-74, 2],
    [-47, 8],
    [39, 25],
    [97, 37],
    [169, -47],
    [-154, -62],
    [90, -158],
    [-70, -177],
  ]) {
    const p = closest(x, z, paths),
      yaw = Math.atan2(p.dx, p.dz)
    for (const d of [0, 0.5, 1.15]) {
      const px = x - Math.sin(yaw) * d,
        pz = z - Math.cos(yaw) * d
      if (!place(bench, px, pz, 0.355, yaw)) continue
      if (props.get(bench).length % 3 === 0)
        place(bin, px + 1.85 * Math.cos(yaw), pz - 1.85 * Math.sin(yaw), 0.33)
      break
    }
  }
  for (const [x, z, a] of [
    [-3, 18.4, 0.13],
    [67.5, 32, 0.2],
    [-46, 9, 0.2],
    [-366, 78, 0.07],
    [-390, 76, 0.07],
    [104, -208, 0.12],
  ]) {
    for (const s of [-1.8, 1.8]) place(bollard, x + s * Math.cos(a), z + s * Math.sin(a), 0.14)
  }
  plaques.build(scene, materials)
  const batches = []
  for (const [model, matrices] of props) {
    const b = new Batch()
    model(b)
    const template = b.build(null, materials)
    const box = new T.Box3().setFromObject(template)
    const placements = matrices.map((matrix) => ({ matrix, box: box.clone().applyMatrix4(matrix) }))
    const meshes = template.children.map((part) => {
      const mesh = new T.InstancedMesh(part.geometry, part.material, matrices.length)
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false // The selection below tests each placement.
      mesh.castShadow = mesh.receiveShadow = true
      scene.add(mesh)
      return mesh
    })
    batches.push({ placements, meshes, visible: matrices.slice() })
  }
  // Keep the parts of each bench, lamp or street sign in the same order.
  function select(test) {
    for (const { placements, meshes, visible } of batches) {
      let count = 0,
        changed = false
      for (const { matrix, box } of placements) {
        if (test && !test(box)) continue
        if (visible[count] !== matrix) {
          changed = true
          visible[count] = matrix
          for (const mesh of meshes) mesh.setMatrixAt(count, matrix)
        }
        count++
      }
      for (const mesh of meshes) {
        mesh.visible = count > 0
        mesh.count = count
        if (changed) mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  return { bounds, select }
}
