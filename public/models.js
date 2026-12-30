import * as T from './three.module.js'
import { Batch } from './campus.js'
import { texture, scanned, breakup } from './materials.js'
import { rng } from './world.js'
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
  window: new T.MeshPhysicalMaterial({
    ...base,
    roughness: 0.115,
    clearcoat: 1,
    metalness: 0.76,
    envMapIntensity: 1.3,
  }),
  tire: new T.MeshStandardMaterial({ ...base, roughness: 0.89, map: breakup }),
  plate: scanned('metal_plate', 0.85),
  lamp: new T.MeshStandardMaterial({ ...base, emissive: 0xffcd88, emissiveIntensity: 2.3 }),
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
const tireShape = [
  [0, -0.18],
  [0.38, -0.18],
  [0.462, -0.159],
  [0.493, -0.12],
  [0.5, -0.084],
  [0.5, 0.084],
  [0.493, 0.12],
  [0.462, 0.159],
  [0.38, 0.18],
  [0, 0.18],
]
export function rover() {
  const root = new T.Group(),
    b = new Batch(true),
    trim = new Batch()
  const body = 0x59605b
  b.box(0, 0.58, 0, 1.82, 0.45, 3.97, dark)
  b.box(0, 0.94, 0.09, 2.03, 0.65, 3.97, body, 'armor')
  b.box(0, 1.18, -1.42, 2.04, 0.2, 1.39, body, 'armor', 0, -0.068)
  b.box(0, 1.3, -1.32, 1.49, 0.064, 1.02, 0x4b504a, 'armor', 0, -0.068)
  b.box(0, 1.6, 0.51, 1.86, 0.795, 2.17, 0x212c35, 'window')
  b.box(0, 1.589, -0.73, 1.86, 0.81, 0.095, 0x2a3843, 'window', 0, 0.41)
  b.box(0, 2, 0.51, 2, 0.113, 2.36, body, 'armor')
  b.box(0, 1, -1.976, 1.34, 0.408, 0.15, rubber)
  for (let i = -4; i <= 4; i++) b.box(i * 0.148, 1, -2.058, 0.052, 0.365, 0.041, steel)
  for (const i of [-1, 1]) {
    for (const z of [-1, 1]) {
      b.box(i, 1.01, z * 1.3, 0.49, 0.231, 1.48, 0x313636, 'armor')
      for (const side of [-1, 1])
        b.box(i, 0.845, z * 1.3 + side * 0.63, 0.471, 0.149, 0.41, 0x313636, 'armor', 0, side * 0.98)
      b.box(
        i * 0.832,
        1.049,
        z * 2,
        0.325,
        0.177,
        0.153,
        z < 0 ? 0xffebc1 : 0xb72318,
        z < 0 ? 'lamp' : 'tail',
      )
      trim.box(i * 0.83, 1.08, z * 2.082, 0.35, 0.027, 0.018, 0x293138)
    }
    for (const z of [-0.731, 0.42, 1.51])
      b.box(i * 0.94, 1.59, z, 0.118, 0.853, 0.134, body, 'armor', 0, z < 0 ? 0.41 : 0)
    b.box(i * 1.048, 1.58, -0.637, 0.31, 0.185, 0.165, dark)
    b.box(i * 1.09, 1.58, -0.549, 0.18, 0.12, 0.025, 0x718996, 'window')
    b.box(i * 1.066, 0.57, 0.048, 0.256, 0.088, 1.5, 0xbec4c2, 'plate')
    b.box(i * 1.013, 0.947, 0.121, 0.026, 0.037, 1.48, 0xe6c985)
    b.box(i * 0.82, 2.136, 0.51, 0.065, 0.086, 2.245, dark)
    for (let j = 0; j < 2; j++) {
      b.box(i * 1.022, 1.157, 0.202 - j * 0.856, 0.056, 0.053, 0.236, dark)
      trim.box(i * 1.023, 0.938, 0.35 - j * 0.78, 0.013, 0.59, 0.021, rubber)
    }
    b.box(i * 0.91, 1.48, 1.881, 0.2, 0.376, 0.21, rubber)
    b.box(i * 0.91, 1.48, 2.001, 0.157, 0.294, 0.064, 0xdf3318, 'tail')
    b.box(0, 0.604, i * 2, 2.24, 0.226, 0.273, dark)
  }
  for (let j = 0; j < 7; j++) b.box(0, 2.094, -0.46 + j * 0.308, 1.77, 0.068, 0.066, dark)
  b.box(0, 1.413, 1.818, 1.51, 0.798, 0.23, body, 'armor')
  b.box(0, 1.54, 1.964, 1.28, 0.53, 0.112, 0x222b32, 'window')
  b.box(0.632, 1.042, 2.014, 0.36, 0.154, 0.022, 0xffe9bb)
  trim.box(0.67, 2.324, 1.377, 0.021, 1.42, 0.021, dark)
  b.build(root, metal, false)
  trim.build(root, metal, false)
  const wheels = [],
    t = new Batch()
  t.profile(0, 0, 0, tireShape, 1, 1, 1, 0x2a2827, 'tire', 0, 0, PI / 2, 36)
  for (let i = 0; i < 32; i++) {
    const a = (i * PI) / 16
    t.box(0, Math.sin(a) * 0.501, Math.cos(a) * 0.501, 0.334, 0.081, 0.048, 0x252526, 'tire', 0, -a)
  }
  for (const side of [-1, 1]) {
    t.cyl(0.19 * side, 0, 0, 0.683, 0.052, steel, 'plain', 0, 0, PI / 2)
    t.cyl(0.22 * side, 0, 0, 0.589, 0.032, rubber, 'plain', 0, 0, PI / 2)
    t.cyl(0.244 * side, 0, 0, 0.218, 0.048, steel, 'plain', 0, 0, PI / 2)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      t.box(0.242 * side, Math.sin(a) * 0.207, Math.cos(a) * 0.207, 0.044, 0.074, 0.203, grey, 'plain', 0, -a)
    }
  }
  const wheel = t.build(null, metal, false)
  for (const side of [-1, 1])
    for (const z of [-1, 1]) {
      const w = wheel.clone()
      w.position.set(side * 1.035, 0.517, z * 1.296)
      root.add(w)
      wheels.push(w)
    }
  const spare = wheel.clone()
  spare.rotation.y = PI / 2
  spare.position.set(-0.182, 1.28, 2.129)
  root.add(spare)
  return { root, wheels }
}
const torso = [
  [0, 0],
  [0.166, 0.0],
  [0.189, 0.053],
  [0.197, 0.24],
  [0.248, 0.41],
  [0.261, 0.5],
  [0.196, 0.556],
  [0.126, 0.587],
  [0, 0.59],
]
const sleeve = [
  [0, 0],
  [0.074, 0.003],
  [0.09, 0.055],
  [0.105, 0.143],
  [0.088, 0.19],
  [0.102, 0.229],
  [0.099, 0.289],
  [0.079, 0.341],
  [0, 0.36],
]
const thigh = [
  [0, -0.458],
  [0.083, -0.453],
  [0.092, -0.365],
  [0.109, -0.323],
  [0.12, -0.208],
  [0.124, -0.075],
  [0.101, 0],
  [0, 0],
]
const calf = [
  [0, -0.38],
  [0.07, -0.379],
  [0.085, -0.3],
  [0.102, -0.196],
  [0.098, -0.14],
  [0.082, 0],
  [0, 0],
]
const helmet = [
  [0, -0.16],
  [0.099, -0.143],
  [0.143, -0.074],
  [0.149, 0.008],
  [0.144, 0.068],
  [0.126, 0.105],
  [0.091, 0.139],
  [0.057, 0.152],
  [0, 0.157],
]
export function operator(team, close = true) {
  const root = new T.Group(),
    b = new Batch(close),
    detail = new Batch(),
    red = palette[team],
    segs = close ? 26 : 9
  function shell(x, y, z, points, w, h, d, c, type, rx = 0, rz = 0) {
    b.profile(x, y, z, points, w, h, d, c, close ? type : 'plain', 0, rx, rz, segs)
  }
  shell(0, 0.867, 0, torso, 1, 1, 0.71, 0x2d3031, 'fabric')
  shell(0, 1.682, -0.038, helmet, 1.09, 1.12, 1.26, red, 'armor')
  b.box(0, 0.899, 0, 0.455, 0.168, 0.319, 0x252527)
  b.box(0, 1.217, 0.146, 0.38, 0.487, 0.166, 0x303434)
  b.box(0, 1.245, -0.146, 0.401, 0.354, 0.112, red, close ? 'armor' : 'plain')
  b.box(0, 1.298, -0.212, 0.302, 0.198, 0.075, dark)
  b.cyl(0, 1.475, -0.034, 0.304, 0.115, red)
  if (close) {
    b.oval(0, 1.695, -0.104, 0.322, 0.169, 0.314, 0x5b5149, 'visor')
    b.oval(0, 1.585, -0.137, 0.246, 0.117, 0.208, dark)
    for (let i = 0; i < 5; i++) {
      detail.box(0, 1.071 + i * 0.048, 0.24, 0.298, 0.017, 0.022, grey)
      detail.box(0, 1.57 + i * 0.012, -0.242, 0.105, 0.006, 0.022, rubber)
    }
    b.box(0, 1.373, 0.24, 0.206, 0.061, 0.029, red, 'armor')
    for (const i of [-1, 1]) {
      b.cyl(i * 0.157, 1.658, -0.026, 0.119, 0.053, rubber, 'plain', 0, 0, PI / 2)
      b.cyl(i * 0.182, 1.658, -0.026, 0.068, 0.025, steel, 'plain', 0, 0, PI / 2)
      for (let j = -5; j <= 5; j++) {
        const a = j * 0.265
        detail.box(
          i * 0.036,
          1.687 + 0.169 * Math.cos(a),
          -0.031 + 0.175 * Math.sin(a),
          0.019,
          0.009,
          0.054,
          white,
          'plain',
          0,
          a,
        )
      }
      b.box(i * 0.146, 1.198, 0.246, 0.043, 0.428, 0.028, rubber)
      b.box(i * 0.156, 1.37, -0.139, 0.059, 0.246, 0.096, grey, 'fabric')
      b.box(i * 0.167, 0.902, -0.157, 0.124, 0.135, 0.111, grey, 'fabric')
      b.box(i * 0.171, 1.021, 0.162, 0.12, 0.211, 0.151, 0x3b3b34, 'fabric')
    }
  } else b.box(0, 1.69, -0.195, 0.275, 0.101, 0.069, 0x302928)
  for (const i of [-1, 1]) {
    const shoulder = i * 0.244
    shell(i * 0.28, 1.034, -0.05, sleeve, 1, 1, 0.96, 0x282c2d, 'fabric', 0.1, i * 0.155)
    shell(i * 0.213, 1.111, -0.422, sleeve, 0.91, 1.11, 0.88, 0x313333, 'fabric', 1.85, -i * 0.26)
    if (close) {
      b.oval(shoulder, 1.329, -0.028, 0.25, 0.255, 0.253, red, 'armor')
      b.oval(shoulder, 1.291, -0.026, 0.254, 0.049, 0.263, white)
      b.oval(i * 0.151, 1.149, -0.406, 0.157, 0.137, 0.213, dark, 'fabric')
    } else b.box(shoulder, 1.319, -0.024, 0.209, 0.221, 0.223, red)
  }
  const body = b.build(root, metal, false)
  for (let weapon = 0; weapon < 3; weapon++) {
    const gun = new Batch(close)
    const pistol = weapon === 2,
      sniper = weapon === 1
    gun.box(0.077, 1.27, pistol ? -0.485 : -0.451, 0.092, 0.124, pistol ? 0.298 : 0.701, grey)
    gun.box(0.077, 1.16, -0.448, 0.071, 0.16, 0.099, dark)
    if (!pistol) {
      gun.box(0.077, 1.338, -0.423, 0.083, 0.081, 0.152, rubber)
      gun.cyl(
        0.077,
        1.27,
        sniper ? -1 : -0.857,
        0.054,
        sniper ? 0.605 : 0.292,
        steel,
        'plain',
        0,
        Math.PI / 2,
      )
      gun.box(0.077, 1.25, -0.615, 0.1, 0.146, 0.041, red)
      if (sniper) {
        gun.cyl(0.077, 1.404, -0.429, 0.108, 0.398, dark, 'plain', 0, Math.PI / 2)
        gun.cyl(0.077, 1.404, -0.637, 0.087, 0.034, 0x408eaa, 'plain', 0, Math.PI / 2)
      }
    }
    gun.build(body, metal, false).name = 'weapon' + weapon
  }
  if (close) detail.build(body, metal, false)
  for (const side of [-1, 1]) {
    const upper = new Batch(close),
      lower = new Batch(close)
    upper.profile(0, 0, 0, thigh, 1, 1, 1.09, 0x3c4142, 'plain', 0, 0, 0, segs)
    lower.profile(0, 0, 0, calf, 1, 1, 1.09, 0x333839, 'plain', 0, 0, 0, segs)
    lower.box(0, -0.392, -0.052, 0.184, 0.165, 0.306, dark)
    lower.box(0, -0.454, -0.049, 0.19, 0.053, 0.322, rubber)
    lower.box(0, -0.028, -0.089, 0.165, 0.201, 0.1, dark)
    if (close) {
      upper.box(side * 0.09, -0.188, 0, 0.096, 0.152, 0.189, dark)
      upper.cyl(0, -0.247, 0, 0.245, 0.033, rubber)
      lower.cyl(0, -0.323, 0, 0.184, 0.069, dark)
      lower.box(0, -0.03, -0.138, 0.117, 0.127, 0.031, grey)
    }
    const hip = upper.build(root, metal, false),
      knee = lower.build(hip, metal, false)
    hip.position.set(side * 0.125, 0.905, 0)
    knee.position.set(0, -0.422, 0)
    knee.name = 'shin'
  }
  return root
}
// Receiver origin is on the sight line, 0.32 m ahead of the view camera.
export function firearm(id, team) {
  const b = new Batch('hero'),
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
    b.oval(-0.026, -0.153, -0.307, 0.133, 0.091, 0.163, dark, 'fabric')
    b.oval(-0.075, -0.113, -0.295, 0.057, 0.103, 0.131, grey, 'fabric')
    for (let i = 0; i < 4; i++) {
      b.oval(-0.086, -0.098, -0.246 - i * 0.03, 0.048, 0.079, 0.034, dark, 'fabric')
      b.oval(-0.104, -0.101, -0.246 - i * 0.03, 0.026, 0.046, 0.027, grey)
    }
    b.oval(-0.071, -0.077, -0.258, 0.047, 0.064, 0.127, dark, 'fabric', -0.17, -0.21)
    // Tapered sleeve, wrist seal, raised seam and fastening strap.
    b.profile(
      -0.139,
      -0.245,
      -0.182,
      [
        [0.027, -0.22],
        [0.078, -0.2],
        [0.085, -0.13],
        [0.074, -0.109],
        [0.083, -0.086],
        [0.08, -0.051],
        [0.072, -0.035],
        [0.076, -0.023],
        [0.065, 0.054],
        [0.059, 0.102],
        [0.029, 0.168],
        [0, 0.17],
      ],
      1,
      1,
      1,
      0x343b39,
      'fabric',
      -0.49,
      -0.92,
      -0.09,
      42,
    )
    for (const [i, r, h, col] of [
      [0, 0.145, 0.041, rubber],
      [0.027, 0.143, 0.013, red],
      [0.041, 0.126, 0.013, grey],
    ]) {
      b.cyl(-0.13 + i * 0.35, -0.212 + i * 0.56, -0.223 - i * 0.77, r, h, col, 'plain', -0.49, -0.92, -0.09)
    }
    box(-0.194, -0.203, -0.236, 0.022, 0.039, 0.054, dark, 'plain', -0.49, -0.92, -0.09)
    box(-0.206, -0.198, -0.237, 0.012, 0.023, 0.037, steel, 'plain', -0.49, -0.92, -0.09)
  } else {
    tube(0, -0.072, -0.135, 0.052, 0.06, rubber)
    box(0, -0.02, -0.118, 0.011, 0.023, 0.015, red)
    for (const s of [-1, 1]) box(0.024 * s, -0.021, 0.083, 0.013, 0.019, 0.037, steel)
  }
  box(0.015, -0.191, 0.066, 0.089, 0.155, 0.113, rubber, 'plain', 0, 0.22)
  box(0.063, -0.186, 0.099, 0.098, 0.137, 0.148, grey)
  box(0.115, -0.275, 0.172, 0.143, 0.173, 0.24, dark, 'plain', 0.44, 0.63)
  box(0.122, -0.268, 0.17, 0.151, 0.166, 0.092, red, 'plain', 0.44, 0.63)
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
