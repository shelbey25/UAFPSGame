import * as T from './three.module.js'
import { Batch } from './batch.js'
import { vegetation } from './grove.js'
import { rng } from './random.js'
import { texture } from './materials.js'
import { at } from './district.js'

function standards(scene, mat, data) {
  const b = new Batch(),
    cloth = []
  for (const {
    kind,
    pt: [x, z],
  } of data.landmarks)
    if (kind === 'flagpole') {
      const tall = Math.abs(x) < 40,
        height = tall ? 15.5 : 10.6
      b.cyl(x, height * 0.5, z, 0.117, height, 0xb8b5ae, 'iron')
      b.cyl(x, 0.21, z, 0.56, 0.42, 0xbab5b1, 'concrete')
      b.oval(x, height, z, 0.217, 0.217, 0.217, 0xd8ab4d, 'iron')
      if (!tall) continue
      const map = texture(510, 270, (g, w, h) => {
        g.fillStyle = '#fdf2d7'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#9a142f'
        if (x < 17) {
          for (let i = 0; i < 13; i += 2) g.fillRect(0, (i * h) / 13, w, h / 13)
          g.fillStyle = '#1e3453'
          g.fillRect(0, 0, w * 0.41, (h * 7) / 13)
          g.fillStyle = 'white'
          for (let j = 0; j < 9; j++)
            for (let k = 0; k < 6 - (j % 2); k++) {
              g.beginPath()
              g.arc(18 + k * 34 + (j % 2) * 17, 10 + 15.5 * j, 4.6, 0, Math.PI * 2)
              g.fill()
            }
        } else {
          g.strokeStyle = '#a80e26'
          g.lineWidth = 44
          g.beginPath()
          g.moveTo(0, 0)
          g.lineTo(w, h)
          g.moveTo(0, h)
          g.lineTo(w, 0)
          g.stroke()
        }
      })
      const flag = new T.Mesh(
        new T.PlaneGeometry(3.6, 1.9, 36, 9),
        new T.MeshStandardMaterial({ map, roughness: 0.87, side: T.DoubleSide }),
      )
      flag.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
      flag.position.set(x + 1.78, height - 1.12, z)
      scene.add(flag)
      cloth.push(flag)
    }
  b.build(scene, mat)
  return (t) => {
    for (const f of cloth) {
      const g = f.geometry,
        a = g.attributes.position
      for (let i = 0; i < a.count; i++) {
        const u = a.getX(i) + 1.8,
          v = a.getY(i)
        a.setZ(
          i,
          u * 0.17 * Math.sin(u * 2.37 - t * 4 + 0.29 * v) + u * 0.04 * Math.cos(v * 4 + t * 5 + u * 5),
        )
      }
      a.needsUpdate = true
      g.computeVertexNormals()
    }
  }
}
// No trees grow where `open` says so, and no grass where `bare` does.
export function grounds(scene, mat, data, plan, paved, { open, bare, bushes }) {
  const flag = standards(scene, mat, data)
  plan.block(data.landmarks.filter((l) => l.kind === 'flagpole').map(({ pt: [x, z] }) => ({ x, z, r: 0.28 })))
  const grove = vegetation(scene, (x, z, pad) => paved(x, z, pad) || plan.building(x, z, 0.12) || bare(x, z))
  const plots = new Map(),
    rand = rng(11987),
    trees = []
  const notHere = (x, z, r) =>
    plan.near(x, z, r) || plan.building(x, z, r) || plan.entrance(x, z, r + 1) || paved(x, z, r)
  function oak(x, z, known = false) {
    if (Math.hypot(x, z) < 15 || Math.hypot(x + 78.81, z + 174.07) < 10 || notHere(x, z, known ? 0.34 : 1.06))
      return
    if (trees.some((a) => Math.hypot(a.x - x, a.z - z) < (known ? 2.7 : 12))) return
    if (x < -250 && z > 40 && z < 390 && plan.building(x, z, 9)) return
    const age = 1.14 + rand() * 0.76,
      felled = open(x, z)
    // A tree left out still holds its place, so the rest of the campus stays as it is.
    trees.push({ x, z, r: 0.42, felled })
    if (felled) return
    const k = Math.floor(x / 78) * 256 + Math.floor(z / 78)
    if (!plots.has(k)) plots.set(k, new Batch())
    const b = plots.get(k)
    grove.tree(b, x, z, age)
    b.cyl(x, 0.005, z, 1.86 * age, 0.026, 0x735239, 'bark')
  }
  for (const [x, z] of data.trees) oak(x, z, true)
  // The southern half of the Quad is only partially tagged in the tree data.
  // Keep the east lawn and the broad library sightline open.
  for (let i = 0; i < 400; i++) {
    const x = rand() * 308 - 146,
      z = rand() * 174 - 160
    if (x > -29 && x < 135 && z > -140 && z < 7 + 0.15 * x) continue
    if (x < -141 || z < -150 + 0.14 * x) continue
    oak(x, z)
  }
  for (let j = 0; j < 17; j++) {
    const x = -150 + j * 19
    oak(x, 14 + 0.17 * x)
    oak(x, 46 + 0.17 * x)
  }
  for (let i = 0; i < 1450; i++) {
    const x = rand() * 1120 - 680,
      z = rand() * 955 - 420
    if ((x > -160 && x < 175 && z > -227 && z < 42) || (Math.abs(x) < 38 && z < 140 && z > 42)) continue
    if (trees.length > 595) break
    oak(x, z)
  }
  const b = new Batch(),
    f = { x: 0, z: 0, yaw: -0.14 }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [x, z] = at(f, sx * 8.31, sz * 6.35)
      b.box(x, 0.02, z, 4.84, 0.08, 3.84, 0x513027, 'bark', f.yaw)
      for (const [u, v, w, d] of [
        [0, -1.47, 4.45, 0.72],
        [-1.89, 0, 0.78, 2.83],
        [1.89, 0, 0.78, 2.83],
        [0, 1.44, 4.46, 0.72],
      ]) {
        const [a, c] = at(f, sx * 8.31 + u, sz * 6.35 + v)
        b.box(a, 0.36, c, w, 0.68, d, 0x485528, 'grass', f.yaw)
        grove.hedge(a, 1.03, c, w, d)
      }
      for (let j = 0; j < 68; j++) {
        const [a, c] = at(f, sx * 8.31 + (rand() - 0.5) * 2.8, sz * 6.35 + (rand() - 0.5) * 1.92)
        b.cyl(a, 0.41, c, 0.024, 0.78, 0x5b8430)
        b.oval(a, 0.76 + rand() * 0.13, c, 0.166, 0.135, 0.18, j % 4 ? 0xc72447 : 0xf8f1cf)
      }
      for (let i = -1; i <= 1; i++) plan.block([{ x: x + i * 1.4, z, r: 1.45 }])
    }
  for (const batch of [...plots.values(), b]) batch.build(scene, mat)
  plan.block(trees.filter((t) => !t.felled))
  for (const { x, z, r, h, y } of bushes) grove.bush(x, z, r, h, y)
  const breeze = grove.build()
  return (t, eye, test) => {
    flag(t)
    breeze(t, eye, test)
  }
}
