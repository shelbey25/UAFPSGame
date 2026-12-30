import * as T from './three.module.js'
import { Batch } from './batch.js'
import { texture } from './materials.js'
import { rng } from './random.js'
const dark = 0x202427,
  grey = 0x3a4045,
  steel = 0x7c8182,
  white = 0xede3d5,
  rubber = 0x15191b
export const palette = [0xbf112b, 0x1573cd, 0xf5eee1]
const rand = rng(8382)
const scratches = texture(512, 512, (g, w, h) => {
  g.fillStyle = '#bababa'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 38000; i++) {
    const x = rand() * w,
      y = rand() * h
    g.fillStyle = rand() > 0.56 ? '#fff5' : '#12151c39'
    g.fillRect(x, y, 1 + rand() * 2, 0.6 + rand())
    if (i % 100 === 0) {
      g.strokeStyle = rand() > 0.45 ? '#ffffffa0' : '#0005'
      g.lineWidth = 0.3 + rand() * 0.9
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + rand() * 42 - 21, y + rand() * 15 - 7)
      g.stroke()
    }
  }
})
scratches.wrapS = scratches.wrapT = T.RepeatWrapping
scratches.colorSpace = T.NoColorSpace
const weave = texture(128, 128, (g, w, h) => {
  g.fillStyle = '#888'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 32; j++) {
      g.fillStyle = (i + j) % 2 ? '#e5e4dd' : '#b3b5b9'
      g.fillRect(i * 4, j * 4, 3, 3)
    }
})
weave.wrapS = weave.wrapT = T.RepeatWrapping
weave.colorSpace = T.NoColorSpace
weave.repeat.set(5, 4)
const base = { vertexColors: true }
const metal = {
  plain: new T.MeshStandardMaterial({
    ...base,
    roughness: 0.72,
    metalness: 0.51,
    map: scratches,
    roughnessMap: scratches,
  }),
  fabric: new T.MeshStandardMaterial({
    ...base,
    roughness: 0.91,
    map: weave,
    bumpMap: weave,
    bumpScale: 0.0008,
  }),
  armor: new T.MeshPhysicalMaterial({
    ...base,
    roughness: 0.38,
    metalness: 0.31,
    clearcoat: 0.41,
    clearcoatRoughness: 0.24,
    map: scratches,
  }),
  visor: new T.MeshPhysicalMaterial({
    ...base,
    roughness: 0.12,
    clearcoat: 0.9,
    metalness: 0.82,
    envMapIntensity: 1.75,
  }),
  tail: new T.MeshStandardMaterial({ ...base, emissive: 0xff1b06, emissiveIntensity: 1.6 }),
}
metal.plain.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <normal_fragment_maps>',
    `
    #include <normal_fragment_maps>
    // Highlight exposed edges with a thin abrasion layer.
    float bend=clamp(length(fwidth(normal))*.43,0.,.24);
    diffuseColor.rgb+=vec3(.39,.38,.36)*bend;
    roughnessFactor=max(.24,roughnessFactor-bend*.6);
  `,
  )
}
const PI = Math.PI
// Receiver origin is on the sight line, 0.32 m ahead of the view camera.
export function firearm(id, team, detail = 'hero') {
  const b = new Batch(detail),
    sniper = id === 1,
    pistol = id === 2,
    red = palette[team]
  const len = sniper ? 0.67 : pistol ? 0.25 : 0.49
  const box = (...a) => b.box(...a)
  const tube = (x, y, z, r, l, c) => b.cyl(x, y, z, r, l, c, 'plain', 0, Math.PI / 2)
  box(0, -0.092, -0.01, 0.088, 0.13, pistol ? 0.22 : 0.39, dark)
  if (!pistol) {
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        tube(s * 0.027, -0.054, 0.158 + j * 0.009, 0.007, 0.006, steel)
        box(s * 0.046, -0.091, 0.085 + j * 0.012, 0.012, 0.047, 0.005, steel)
      }
    for (const s of [-1, 1]) {
      tube(0.032 * s, -0.032, 0.17, 0.018, 0.018, rubber)
      tube(0.032 * s, -0.032, 0.18, 0.01, 0.009, steel)
      tube(0.032 * s, -0.032, 0.186, 0.004, 0.005, dark)
    }
    box(0, -0.048, 0.177, 0.063, 0.027, 0.025, rubber)
    box(0, -0.048, 0.191, 0.045, 0.006, 0.003, red)
  }
  box(0, -0.076, 0.037, 0.092, 0.079, pistol ? 0.18 : 0.308, grey)
  box(0, -0.038, 0, 0.082, 0.024, pistol ? 0.223 : 0.415, rubber)
  for (let s of [-1, 1]) {
    box(s * 0.047, -0.08, -0.026, 0.006, 0.045, 0.18, dark)
    box(s * 0.051, -0.071, -0.05, 0.005, 0.006, 0.103, steel)
    for (let j = 0; j < 6; j++) box(s * 0.048, -0.071, 0.04 + j * 0.01, 0.007, 0.043, 0.004, rubber)
    tube(s * 0.032, -0.099, 0.117, 0.011, 0.096, steel)
  }
  if (!pistol) {
    box(0, -0.099, 0.212, 0.082, 0.119, 0.233, rubber)
    box(0, -0.062, 0.222, 0.086, 0.043, 0.123, dark)
    for (let i = 0; i < 8; i++) box(0, -0.04, 0.153 + i * 0.014, 0.059, 0.004, 0.007, grey)
    box(0, -0.08, -len * 0.72, 0.079, 0.102, len * 0.76, grey)
    box(0, -0.121, -len * 0.69, 0.085, 0.028, len * 0.75, dark)
    for (let j = 0; j < 18; j++) box(0, -0.023, 0.13 - j * 0.029, 0.077, 0.012, 0.014, j % 4 ? grey : dark)
    for (let j = 0; j < 11; j++)
      for (let s of [-1, 1]) box(0.04 * s, -0.072, -0.158 - j * 0.027, 0.01, 0.035, 0.019, rubber)
    tube(0, -0.079, -len - 0.066, 0.049, 0.23, rubber)
    tube(0, -0.079, -len - 0.16, sniper ? 0.071 : 0.058, 0.097, steel)
    box(0, -0.078, -0.176, 0.09, 0.116, 0.029, red, 'armor')
    box(0, -0.078, -0.21, 0.09, 0.116, 0.012, white)
    box(-0.056, -0.083, -0.299, 0.042, 0.052, 0.164, dark)
    tube(-0.056, -0.083, -0.39, 0.033, 0.022, red)
    if (sniper) {
      tube(0, 0.024, -0.014, 0.128, 0.38, dark)
      for (const z of [-0.182, -0.15, 0.117, 0.158, 0.17]) tube(0, 0.024, z, 0.14, 0.02, grey)
      tube(0, 0.024, 0.183, 0.109, 0.015, 0x1d4151)
      b.cyl(0, 0.113, -0.018, 0.069, 0.06, grey)
    } else {
      // A milled, hollow reflex housing with a curved crown and recessed control bezel.
      const outline = new T.Shape()
      outline.moveTo(-0.055, -0.026)
      outline.lineTo(-0.055, 0.028)
      outline.quadraticCurveTo(-0.052, 0.074, 0, 0.074)
      outline.quadraticCurveTo(0.052, 0.074, 0.055, 0.028)
      outline.lineTo(0.055, -0.026)
      outline.closePath()
      const aperture = new T.Path()
      aperture.moveTo(-0.044, -0.012)
      aperture.lineTo(0.044, -0.012)
      aperture.lineTo(0.044, 0.029)
      aperture.quadraticCurveTo(0.04, 0.062, 0, 0.062)
      aperture.quadraticCurveTo(-0.04, 0.062, -0.044, 0.029)
      aperture.closePath()
      outline.holes.push(aperture)
      for (const [scale, z, col, thickness] of [
        [1, -0.036, dark, 0.049],
        [1.017, 0.014, grey, 0.003],
        [0.982, 0.017, rubber, 0.005],
      ]) {
        const hood = new T.ExtrudeGeometry(outline, {
          depth: thickness,
          curveSegments: 20,
          bevelThickness: 0.0015,
          bevelSize: 0.0015,
          bevelSegments: 3,
        })
        b.add(hood, 0, 0, z, scale, scale, 1, col)
      }
      box(0, -0.027, 0, 0.119, 0.022, 0.096, rubber)
      for (const x of [-0.046, 0.046]) {
        tube(x, -0.01, 0.023, 0.011, 0.005, steel)
        tube(x, -0.01, 0.026, 0.0064, 0.001, rubber)
        box(x, -0.01, 0.027, 0.007, 0.001, 0.001, steel)
        box(x, 0.014, 0.023, 0.002, 0.027, 0.001, grey)
      }
      b.cyl(-0.06, 0, 0, 0.038, 0.025, dark, 'plain', 0, 0, PI / 2)
      b.cyl(-0.072, 0, 0, 0.028, 0.006, steel, 'plain', 0, 0, PI / 2)
      b.cyl(-0.077, 0, 0, 0.017, 0.005, red, 'armor', 0, 0, PI / 2)
      for (let i = 0; i < 18; i++) {
        const a = (i * PI) / 9
        box(-0.061, 0.019 * Math.sin(a), 0.019 * Math.cos(a), 0.018, 0.003, 0.003, grey, 'plain', 0, -a)
      }
      box(0, -0.019, 0.027, 0.024, 0.004, 0.004, 0xe92322, 'tail')
    }
  } else {
    tube(0, -0.072, -0.135, 0.052, 0.06, rubber)
    box(0, -0.02, -0.118, 0.011, 0.023, 0.015, red)
    for (const s of [-1, 1]) box(0.024 * s, -0.021, 0.083, 0.013, 0.019, 0.037, steel)
  }
  // Slim grip, guard and trigger, sized for a bare hand.
  box(0, -0.2, 0.08, 0.05, 0.158, 0.068, rubber, 'plain', 0, 0.26)
  box(0, -0.272, 0.1, 0.055, 0.016, 0.075, dark, 'plain', 0, 0.26)
  for (const s of [-1, 1])
    for (let j = 0; j < 5; j++)
      box(s * 0.0255, -0.165 - j * 0.019, 0.071 + j * 0.005, 0.004, 0.008, 0.046, dark, 'plain', 0, 0.26)
  box(0, -0.186, 0.005, 0.02, 0.007, 0.085, dark)
  box(0, -0.168, -0.038, 0.02, 0.043, 0.007, dark)
  box(0, -0.16, 0.012, 0.011, 0.036, 0.008, steel, 'plain', 0, -0.32)
  const root = b.build(null, metal, false),
    mag = new Batch(true)
  mag.box(0, 0, 0, 0.068, 0.205, 0.088, grey)
  for (let i = 0; i < 5; i++) mag.box(0, -0.071 + i * 0.033, 0, 0.072, 0.008, 0.091, dark)
  const magazine = mag.build(root, metal, false)
  magazine.position.set(0, -0.224, pistol ? 0.056 : -0.09)
  const label = texture(256, 64, (g) => {
    g.fillStyle = '#262628'
    g.fillRect(0, 0, 256, 64)
    g.fillStyle = '#d3cfbd'
    g.font = 'bold 27px monospace'
    g.fillText(sniper ? 'SR-7   /  6X' : pistol ? 'P-12' : 'CF  //  28', 14, 40)
    for (let j = 0; j < 14; j++) g.fillRect(195 + rand() * 51, 16, 2, 31)
  })
  const stamp = new T.Mesh(new T.PlaneGeometry(0.044, 0.011), new T.MeshStandardMaterial({ map: label }))
  stamp.position.set(0, -0.049, pistol ? 0.109 : 0.19)
  root.add(stamp)
  return { root, magazine }
}
// The same weapon in a handful of blocks, for people far away and for shadows.
export function silhouette(id, team) {
  const b = new Batch(),
    pistol = id === 2,
    len = [0.49, 0.67, 0.25][id]
  b.box(0, -0.085, -0.005, 0.09, 0.115, pistol ? 0.25 : 0.4, grey)
  b.box(0, -0.2, 0.08, 0.05, 0.158, 0.068, rubber, 'plain', 0, 0.26)
  b.box(0, -0.224, pistol ? 0.056 : -0.09, 0.068, 0.205, 0.088, dark)
  if (!pistol) {
    b.box(0, -0.092, 0.225, 0.082, 0.115, 0.21, rubber)
    b.box(0, -0.085, -len * 0.7, 0.08, 0.105, len * 0.76, grey)
    b.box(0, -0.078, -0.18, 0.092, 0.118, 0.04, palette[team])
    b.cyl(0, -0.079, -len - 0.08, 0.052, 0.26, steel, 'plain', 0, Math.PI / 2)
    if (id === 1) b.cyl(0, 0.024, 0, 0.13, 0.37, dark, 'plain', 0, Math.PI / 2)
    else b.box(0, 0.02, -0.01, 0.1, 0.09, 0.05, dark)
  }
  return b.build(null, metal, false)
}
