// Original procedural pedestrians for the Quad, in metres. A shared skeleton
// lets the distant students all use one draw call, with a detailed mesh for
// each nearby student. No browser globals or downloaded character assets.
import * as T from './three.module.js'

const tau = 2 * Math.PI
const clamp = (a, min, max) => Math.min(max, Math.max(min, a))
const lerp = (a, b, t) => a + (b - a) * t
const bonesPerPerson = 13
const hip = 0.094,
  thigh = 0.447,
  shin = 0.432,
  ankle = -thigh - shin
const shoulderY = 0.451,
  upperArm = 0.312,
  elbow = shoulderY - upperArm

function generator(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function wardrobe(rand) {
  const pick = (xs) => xs[Math.floor(rand() * xs.length)]
  const slender = rand() < 0.51
  const width = (slender ? 0.89 : 1.04) + rand() * 0.086
  const style = Math.floor(rand() * 4)
  const top = pick([
    0x8d1533, 0xb7203e, 0xbdbcb9, 0xf4eee6, 0x334357, 0x1c2730, 0x682237, 0x976f62, 0x749998, 0xd8d8cc,
    0x527596, 0x981c3b, 0xe0c19d, 0x384439,
  ])
  return {
    slender,
    width,
    top,
    shoulder: 0.19 * width,
    scale: (slender ? 0.896 : 0.963) + rand() * 0.102,
    skin: pick([0x784634, 0x55352b, 0x99634a, 0xe1a47a, 0xe5b898, 0xae785a, 0xcf8d66, 0xf0c3a5]),
    hair: pick([0x241c18, 0x683a2a, 0x17151a, 0x422e23, 0x1a1716, 0x553124, 0x9b6743, 0xc4a26a]),
    pants: pick([0x31435b, 0x263343, 0x697d92, 0x151a24, 0x212127, 0x484a43, 0x26313a, 0x9b896d]),
    shoes: pick([0xece9e1, 0x26272c, 0x647281, 0x913238, 0x384257, 0xd4c7b7]),
    pack: rand() < 0.72 ? pick([0x272832, 0x4c4644, 0x243446, 0x36463b, 0x936757, 0x732733]) : 0,
    accent: pick([0xc6d5dd, 0xe1ba85, 0xbd4240, 0x91b8b2]),
    cut: style,
    long: rand() < 0.34,
    shorts: rand() < 0.41,
    cap: style === 0 && rand() < 0.68,
    glasses: rand() < 0.18,
    print: rand() < 0.45,
    phone: rand() < 0.185,
    offset: rand() * tau,
  }
}

function fabric() {
  const positions = [],
    indices = [],
    colors = [],
    joints = [],
    weights = []
  const paint = new T.Color()
  let bone, next, blend
  function bind(index, child = index, centre = 0, radius = 0.05) {
    bone = index
    next = child
    blend = (y) => (child === index ? 0 : clamp((centre - y + radius) / (2 * radius), 0, 1))
  }
  // Each section specifies height, half width, half depth, forward offset,
  // optional shading and lateral shift. Adjacent rings share normals.
  function loft(x, color, rows, n, square = 1) {
    paint.set(color)
    const start = positions.length / 3
    const rings = rows[0][0] > rows.at(-1)[0] ? rows.reverse() : rows
    for (let j = 0; j < rings.length; j++) {
      const [y, rx, rz, z = 0, shade = 1, shift = 0] = rings[j]
      const mix = Math.round(blend(y) * 255)
      for (let k = 0; k < n; k++) {
        const angle = (k * tau) / n
        const u = Math.sin(angle),
          v = Math.cos(angle)
        const sx = square === 1 ? u : Math.sign(u) * Math.abs(u) ** square
        const sz = square === 1 ? v : Math.sign(v) * Math.abs(v) ** square
        positions.push(x + shift + rx * sx, y, z + rz * sz)
        colors.push(paint.r * shade, paint.g * shade, paint.b * shade)
        joints.push(bone, next, 0, 0)
        weights.push(255 - mix, mix, 0, 0)
        if (j) {
          const a = start + (j - 1) * n + k,
            b = start + (j - 1) * n + ((k + 1) % n)
          indices.push(a, b, a + n, b, b + n, a + n)
        }
      }
    }
    for (let j = 1; j < n - 1; j++) {
      const end = start + (rings.length - 1) * n
      indices.push(start, start + j + 1, start + j, end, end + j, end + j + 1)
    }
  }
  function oval(x, y, z, rx, ry, rz, c, n = 8) {
    loft(
      x,
      c,
      [
        [y - ry, rx * 0.28, rz * 0.28, z, 0.77],
        [y - ry * 0.57, rx * 0.84, rz * 0.84, z, 0.89],
        [y, rx, rz, z],
        [y + ry * 0.65, rx * 0.77, rz * 0.77, z],
        [y + ry, rx * 0.2, rz * 0.2, z],
      ],
      n,
    )
  }
  function band(x, y, z, w, h, d, c) {
    loft(
      x,
      c,
      [
        [y - h * 0.5, w * 0.5, d * 0.5, z, 0.86],
        [y + h * 0.5, w * 0.5, d * 0.5, z],
      ],
      8,
      0.22,
    )
  }
  function finish() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
    geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4, true))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }
  return { bind, loft, oval, band, finish, indices }
}

function face(mesh, b, style, fine) {
  const { bind, loft, oval, band } = mesh
  const { skin, hair, slender, cap, glasses, cut } = style
  const s = slender ? 0.95 : 1
  bind(b + 2)
  if (fine) {
    loft(
      0,
      skin,
      [
        [0.573, 0.032, 0.046, 0.067, 0.75],
        [0.592, 0.056 * s, 0.069, 0.052, 0.89],
        [0.625, 0.076 * s, 0.087, 0.037],
        [0.652, 0.083 * s, 0.092, 0.03],
        [0.681, 0.082 * s, 0.094, 0.023, 0.92],
        [0.693, 0.083 * s, 0.098, 0.025, 0.9],
        [0.741, 0.083 * s, 0.089, 0.018],
        [0.774, 0.064, 0.071, 0.02],
        [0.789, 0.025, 0.031, 0.02],
      ],
      16,
      0.84,
    )
    loft(
      0,
      skin,
      [
        [0.632, 0.015, 0.012, 0.122, 0.73],
        [0.643, 0.015, 0.019, 0.125],
        [0.673, 0.009, 0.015, 0.116],
        [0.688, 0.007, 0.006, 0.11],
      ],
      8,
    )
    for (const side of [-1, 1]) {
      oval(side * 0.081 * s, 0.651, 0.014, 0.014, 0.033, 0.018, skin)
      const x = side * 0.033 * s
      oval(x, 0.668, 0.114, 0.015, 0.0055, 0.005, 0xe8d6c3)
      oval(x, 0.669, 0.118, 0.0065, 0.0052, 0.0045, 0x271c19)
      oval(x, 0.674, 0.116, 0.016, 0.0018, 0.003, 0x39251d)
      oval(x, 0.688, 0.118, 0.019, 0.0033, 0.005, hair)
      if (glasses) {
        oval(x, 0.667, 0.127, 0.031, 0.021, 0.006, 0x23252b)
        band(0.069 * side, 0.673, 0.074, 0.004, 0.005, 0.103, 0x312623)
      }
    }
    if (glasses) band(0, 0.67, 0.129, 0.027, 0.004, 0.003, 0x312623)
    oval(0, 0.616, 0.124, 0.021, 0.0038, 0.0035, slender ? 0xa85852 : 0x814739)
    oval(0, 0.618, 0.127, 0.018, 0.0011, 0.0018, 0x4a251e)
    if (!slender && cut === 1)
      loft(
        0,
        hair,
        [
          [0.566, 0.032, 0.046, 0.068],
          [0.582, 0.054, 0.059, 0.067],
          [0.6, 0.074, 0.06, 0.058, 0.93],
        ],
        12,
      )
  } else {
    loft(
      0,
      skin,
      [
        [0.578, 0.05, 0.058, 0.055, 0.8],
        [0.643, 0.088 * s, 0.099, 0.028],
        [0.731, 0.085 * s, 0.093, 0.019],
      ],
      7,
    )
  }
  const thick = cut === 3 ? 1.13 : 1
  const color = cap ? style.pants : hair
  loft(
    0,
    color,
    [
      [0.699, 0.087 * thick, 0.104, 0.016, 0.83],
      [0.75, 0.097 * thick, 0.114, 0.023],
      [0.795, 0.077 * thick, 0.091, 0.02],
      [0.81, 0.037, 0.056, 0.012],
    ],
    fine ? 14 : 7,
  )
  oval(0, 0.691, -0.021, 0.087 * thick, 0.098, 0.073, hair, fine ? 12 : 6)
  if (cap) {
    oval(0, 0.708, 0.128, 0.088, 0.009, 0.068, color)
    if (fine) band(0, 0.748, 0.139, 0.024, 0.019, 0.002, 0xe0ded6)
  } else if (slender && cut === 1) {
    oval(0, 0.789, -0.079, 0.065, 0.059, 0.058, hair)
    oval(0, 0.625, -0.098, 0.046, 0.119, 0.052, hair)
  } else if (slender && cut !== 0) {
    loft(
      0,
      hair,
      [
        [0.463, 0.087, 0.046, -0.073, 0.76],
        [0.524, 0.112, 0.064, -0.064],
        [0.631, 0.103, 0.052, -0.053],
        [0.729, 0.093, 0.048, -0.039, 0.95],
      ],
      fine ? 12 : 6,
    )
    for (const side of [-1, 1]) oval(side * 0.08, 0.612, 0.016, 0.029, 0.126, 0.048, hair, fine ? 9 : 6)
  }
  if (fine && !cap && (cut !== 2 || slender)) {
    for (let j = 0; j < 9; j++) {
      const a = j * 0.68 - 0.1
      const r = cut === 3 ? 0.032 : 0.022
      oval(
        0.069 * thick * Math.sin(a),
        0.754 + 0.022 * Math.cos(a * 3),
        0.022 + 0.084 * Math.cos(a),
        r,
        0.037,
        r,
        hair,
        7,
      )
    }
  }
}

function outfit(mesh, b, s, fine) {
  const { bind, loft, oval, band } = mesh
  const { width: w, top, skin, pants, pack, accent, slender, shoulder } = s
  const n = fine ? 14 : 7
  const cream = 0xeeeae1
  bind(b)
  loft(
    0,
    pants,
    [
      [-0.086, 0.145, 0.089, -0.006, 0.76],
      [-0.053, 0.172, 0.105, -0.006],
      [0.024, 0.163, 0.104, -0.003],
    ],
    n,
  )
  bind(b + 1)
  loft(
    0,
    skin,
    [
      [0.455, 0.07, 0.065, 0, 0.65],
      [0.54, 0.053, 0.052, 0.014, 0.81],
      [0.62, 0.049, 0.05, 0.022],
    ],
    n,
  )
  const waist = slender ? 0.151 : 0.172
  const hem = slender ? 0.186 : 0.197
  const chest = 0.196 * w
  loft(
    0,
    top,
    fine
      ? [
          [-0.048, hem, 0.137, -0.004, 0.72],
          [-0.031, hem + 0.002, 0.135, -0.004],
          [0.015, hem - 0.005, 0.128, -0.005, 0.88],
          [0.07, hem - 0.014, 0.12, -0.005],
          [0.112, waist + 0.007, 0.108, 0, 0.88],
          [0.16, waist, 0.106, 0.002],
          [0.236, waist + 0.007, 0.111, 0.005, 0.92],
          [0.307, chest - 0.01, 0.129, 0.005],
          [0.378, chest, 0.126, 0.006],
          [0.436, chest + 0.013, 0.105, 0],
          [0.47, chest + 0.004, 0.095, -0.005],
          [0.494, chest - 0.031, 0.087, -0.006],
          [0.516, 0.071, 0.075, 0, 0.83],
        ]
      : [
          [-0.043, hem, 0.134, 0, 0.85],
          [0.15, waist, 0.106, 0],
          [0.37, chest, 0.13, 0.003],
          [0.461, chest + 0.019, 0.106],
          [0.516, 0.071, 0.072],
        ],
    n,
    0.73,
  )
  if (fine) {
    loft(
      0,
      s.long ? top : pants,
      [
        [0.505, 0.083, 0.085, 0, 0.83],
        [0.52, 0.074, 0.074, 0.002, 0.72],
        [0.526, 0.066, 0.067, 0.002],
      ],
      14,
    )
    if (s.long) oval(0, 0.486, -0.085, 0.136, 0.072, 0.106, top, 12)
    if (s.print) {
      const ink = new T.Color(top).g > 0.31 ? 0x82233a : cream
      // A small collegiate block print laid over the chest.
      const glyphs = {
        B: ['110', '101', '110', '101', '110'],
        A: ['010', '101', '111', '101', '101'],
        M: ['10001', '11011', '10101', '10001', '10001'],
      }
      let column = -8.5
      for (const letter of 'BAMA') {
        const glyph = glyphs[letter]
        for (let row = 0; row < 5; row++) {
          const line = glyph[row]
          for (let k = 0; k < line.length; k++) {
            if (line[k] !== '1') continue
            const x = (column + k) * 0.008,
              y = 0.352 - row * 0.008 - 0.8 * x * x
            band(x, y, 0.135 - 0.233 * x * x, 0.0082, 0.0082, 0.002, ink)
          }
        }
        column += glyph[0].length + 1
      }
    }
  }
  if (pack) {
    loft(
      0,
      pack,
      [
        [0.06, 0.106, 0.049, -0.179, 0.71],
        [0.095, 0.149, 0.076, -0.18],
        [0.345, 0.147, 0.07, -0.171],
        [0.431, 0.121, 0.055, -0.157],
        [0.46, 0.062, 0.039, -0.137],
      ],
      fine ? 12 : 6,
      0.61,
    )
    if (fine) {
      loft(
        0,
        pack,
        [
          [0.092, 0.114, 0.021, -0.244, 0.68],
          [0.121, 0.123, 0.032, -0.25],
          [0.217, 0.118, 0.03, -0.25],
          [0.249, 0.1, 0.022, -0.24, 0.83],
        ],
        12,
        0.51,
      )
      band(0, 0.208, -0.281, 0.181, 0.006, 0.004, 0x13161c)
      band(0.07, 0.197, -0.285, 0.006, 0.031, 0.006, accent)
      band(0, 0.321, -0.245, 0.056, 0.032, 0.006, accent)
      band(0, 0.326, -0.249, 0.038, 0.006, 0.003, pack)
    }
    for (const side of [-1, 1]) {
      loft(
        side * 0.126 * w,
        pack,
        [
          [0.081, 0.014, 0.048, -0.07, 0.79, side * 0.026],
          [0.171, 0.017, 0.067, 0.022, 1, side * 0.024],
          [0.35, 0.019, 0.019, 0.11],
          [0.466, 0.019, 0.03, 0.078],
          [0.513, 0.019, 0.084, -0.001],
          [0.519, 0.018, 0.069, -0.032],
        ],
        fine ? 8 : 5,
        0.55,
      )
      if (fine) band(side * 0.126 * w, 0.363, 0.133, 0.032, 0.019, 0.005, 0x232426)
    }
  }
  for (const side of [-1, 1]) {
    const j = b + (side === -1 ? 3 : 8)
    const x = side * shoulder
    bind(j, j + 1, elbow, 0.057)
    const sleeve = s.long ? -0.088 : 0.251
    loft(
      x,
      top,
      fine
        ? [
            [0.48, 0.023, 0.05, -0.003, 0.96, -side * 0.014],
            [0.451, 0.055, 0.067, 0, 1, -side * 0.009],
            [0.402, 0.06, 0.07],
            [0.341, 0.061, 0.067],
            [0.291, 0.057, 0.062, 0.001, 0.87],
            ...(s.long
              ? [
                  [0.224, 0.052, 0.06],
                  [0.164, 0.058, 0.061, 0, 0.8],
                  [0.139, 0.056, 0.062],
                  [0.084, 0.056, 0.058],
                  [0.052, 0.053, 0.052, 0, 0.84],
                  [-0.041, 0.044, 0.041],
                ]
              : []),
            [sleeve, 0.052, 0.056, 0, 0.87],
          ]
        : [
            [0.471, 0.048, 0.057],
            [0.392, 0.068, 0.074],
            [sleeve, 0.047, 0.053],
          ],
      fine ? 11 : 6,
    )
    if (!s.long)
      loft(
        x,
        skin,
        [
          [0.261, 0.046, 0.051, 0, 0.8],
          [0.143, 0.039, 0.044],
          [0.069, 0.042, 0.041],
          [-0.11, 0.028, 0.027, 0.002],
        ],
        fine ? 10 : 6,
      )
    bind(j + 1)
    if (fine) {
      if (s.long) band(x, -0.083, 0.001, 0.082, 0.035, 0.082, top)
      if (side === -1) band(x, -0.071, 0.001, 0.066, 0.027, 0.064, 0x28282a)
      loft(
        x,
        skin,
        [
          [-0.089, 0.028, 0.026],
          [-0.13, 0.026, 0.043],
          [-0.178, 0.022, 0.042, 0.003],
          [-0.22, 0.016, 0.031, 0.013, 0.78],
        ],
        9,
      )
      oval(x - side * 0.019, -0.157, 0.032, 0.012, 0.033, 0.016, skin)
      if (side === 1 && s.phone) {
        band(x - 0.011, -0.154, 0.043, 0.078, 0.015, 0.149, 0x16171b)
        band(x - 0.011, -0.144, 0.05, 0.064, 0.004, 0.114, 0x667489)
      }
    } else oval(x, -0.152, 0.001, 0.03, 0.073, 0.036, skin, 6)
    const leg = hip * side
    bind(j + 2, j + 3, -thigh, 0.067)
    const full = s.slender && !s.shorts
    if (s.shorts) {
      loft(
        leg,
        pants,
        [
          [-0.036, 0.081, 0.083, -0.007],
          [-0.102, 0.092, 0.101, -0.011],
          [-0.251, 0.08, 0.087, 0.003],
          [-0.268, 0.081, 0.088, 0.004, 0.86],
        ],
        fine ? 12 : 6,
      )
      if (fine)
        loft(
          leg,
          cream,
          [
            [-0.25, 0.082, 0.09, 0.004],
            [-0.239, 0.083, 0.091, 0.004],
          ],
          10,
        )
    }
    loft(
      leg,
      s.shorts ? skin : pants,
      fine
        ? [
            [s.shorts ? -0.242 : -0.036, s.shorts ? 0.064 : 0.078, s.shorts ? 0.082 : 0.083, -0.009, 0.9],
            ...(!s.shorts
              ? [
                  [-0.116, 0.086, 0.097, -0.009],
                  [-0.223, 0.076, 0.084, -0.003, 0.95],
                ]
              : []),
            [-0.358, 0.061, 0.067, 0.003],
            [-0.414, 0.059, 0.063, 0.013, 0.91],
            [-0.45, 0.058, 0.065, 0.009],
            [-0.492, 0.057, 0.056, -0.005, 0.93],
            [-0.575, 0.058, 0.067, -0.017],
            [-0.641, 0.052, 0.062, -0.016],
            [-0.733, full || s.shorts ? 0.038 : 0.049, full || s.shorts ? 0.042 : 0.055, -0.011],
            [-0.825, full || s.shorts ? 0.033 : 0.053, full || s.shorts ? 0.034 : 0.054, -0.002, 0.89],
            [-0.871, full || s.shorts ? 0.032 : 0.051, full || s.shorts ? 0.036 : 0.051, 0.001],
          ]
        : [
            [s.shorts ? -0.245 : -0.031, s.shorts ? 0.063 : 0.079, s.shorts ? 0.077 : 0.083],
            [-0.445, 0.06, 0.064, 0.008],
            [-0.567, 0.056, 0.061, -0.015],
            [-0.869, 0.043, 0.045],
          ],
      fine ? 11 : 6,
    )
    bind(j + 3)
    if (s.shorts)
      loft(
        leg,
        cream,
        [
          [-0.746, 0.043, 0.047, -0.008],
          [-0.762, 0.044, 0.046, -0.006, 0.92],
          [-0.879, 0.035, 0.039, 0],
        ],
        fine ? 10 : 6,
      )
    bind(j + 4)
    const y = ankle
    loft(
      leg,
      s.shoes,
      [
        [y - 0.068, 0.059, 0.134, 0.045, 0.78],
        [y - 0.039, 0.057, 0.133, 0.045],
        [y - 0.025, 0.055, 0.119, 0.036],
        [y + 0.012, 0.051, 0.076, -0.002],
        [y + 0.024, 0.047, 0.063, -0.005],
      ],
      fine ? 12 : 6,
      0.71,
    )
    loft(
      leg,
      cream,
      [
        [y - 0.093, 0.056, 0.124, 0.04, 0.79],
        [y - 0.078, 0.06, 0.134, 0.046],
        [y - 0.063, 0.061, 0.136, 0.046],
      ],
      fine ? 12 : 6,
      0.68,
    )
    if (fine) {
      for (let k = 0; k < 3; k++)
        band(leg, y + 0.001 - k * 0.008, 0.067 + k * 0.016, 0.067, 0.006, 0.006, cream)
      band(leg, y - 0.029, -0.087, 0.041, 0.022, 0.005, s.accent)
    }
  }
  face(mesh, b, s, fine)
}

// The map has shared waypoints at intersections. Trim dead ends so students
// walk through the plaza and turn corners instead of shuttling back and forth.
function streets(paths, bounds, walkable) {
  const nodes = new Map(),
    edges = []
  function node(x, z) {
    const key = x + ',' + z
    if (!nodes.has(key)) nodes.set(key, { x, z, exits: [] })
    return nodes.get(key)
  }
  for (const { kind, pts, width } of paths) {
    if (kind !== 'footway') continue
    segment: for (let j = 1; j < pts.length; j++) {
      const a = node(...pts[j - 1]),
        b = node(...pts[j])
      if (
        bounds &&
        [a, b].some((p) => p.x < bounds[0] || p.x > bounds[2] || p.z < bounds[1] || p.z > bounds[3])
      )
        continue
      const dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz)
      if (length < 0.05 || a.exits.some((e) => e.end === b)) continue
      const t = clamp((-a.x * dx - a.z * dz) / (length * length), 0, 1)
      if (Math.hypot(a.x + t * dx, a.z + t * dz) < 5) continue
      // Some mapped public walkways pass through a building or its steps.
      if (walkable) {
        const samples = Math.ceil(length / 3)
        const sideX = (0.43 * dz) / length,
          sideZ = (-0.43 * dx) / length
        for (let k = 0; k <= samples; k++) {
          const x = a.x + (dx * k) / samples,
            z = a.z + (dz * k) / samples
          if (!walkable(x, z) || !walkable(x + sideX, z + sideZ) || !walkable(x - sideX, z - sideZ))
            continue segment
        }
      }
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2
      const area =
        x >= -169 && x <= 99 && z >= -174 && z <= 11
          ? 0
          : x >= -459 && x <= -328 && z >= -28 && z <= 112
            ? 1
            : x >= -612 && x <= 180 && z >= -32 && z <= 55
              ? 2
              : 3
      for (const [start, end, d] of [
        [a, b, 1],
        [b, a, -1],
      ]) {
        const edge = {
          start,
          end,
          dx: (d * dx) / length,
          dz: (d * dz) / length,
          length,
          width: width || 2.2,
          area,
        }
        start.exits.push(edge)
        edges.push(edge)
      }
    }
  }
  const ends = [...nodes.values()].filter((n) => n.exits.length === 1)
  while (ends.length) {
    const p = ends.pop()
    if (!p.exits.length) continue
    const q = p.exits.pop().end
    q.exits = q.exits.filter((e) => e.end !== p)
    if (q.exits.length === 1) ends.push(q)
  }
  const routes = edges.filter((e) => e.start.exits.length && e.end.exits.length)
  // A small caller-supplied path need not contain a circuit.
  if (!routes.length) {
    for (const e of edges) e.start.exits.push(e)
    return edges
  }
  return routes
}

function turn(edge, rand) {
  const exits = edge.end.exits
  let best = -Infinity,
    next = exits[0]
  for (const e of exits) {
    if (e.end === edge.start) continue
    const value = rand() + 0.5 * (edge.dx * e.dx + edge.dz * e.dz)
    if (value > best) {
      best = value
      next = e
    }
  }
  return next
}

function walkers(count, rand, edges, local) {
  const students = []
  const pools = [0, 1, 2, 3].map((area) =>
    (local[area]?.length ? local[area] : edges).filter((e) => e.area === area),
  )
  for (let id = 0; id < count; ) {
    const k = id % 20
    const area = k < 13 ? 0 : k < 15 ? 1 : k < 17 ? 2 : 3
    const pool = pools[area].length ? pools[area] : edges
    const weight = pool.reduce((a, b) => a + b.length, 0)
    let edge, d, x, z
    for (let attempt = 0; attempt < 24; attempt++) {
      d = rand() * weight
      for (const e of pool) {
        edge = e
        if (d < e.length) break
        d -= e.length
      }
      x = edge.start.x + d * edge.dx
      z = edge.start.z + d * edge.dz
      if (!students.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 14)) break
    }
    const paired = rand() < 0.21 && id + 1 < count
    const group = { edge, d, rand, next: turn(edge, rand), speed: (paired ? 1.075 : 1.18) + rand() * 0.42 }
    for (let i = 0; i < (paired ? 2 : 1); i++) {
      const style = wardrobe(rand)
      students.push({
        id: id++,
        group,
        style,
        x,
        z,
        yaw: Math.atan2(edge.dx, edge.dz),
        partner: paired ? (i === 0 ? 1 : -1) : 0,
        lane: paired ? (i === 0 ? -0.38 : 0.38) : 0.22 + rand() * 0.21,
        phase: rand(),
        stride: (1.285 + rand() * 0.105) * style.scale,
        driftX: 0,
        driftZ: 0,
        detail: null,
        level: 0,
      })
    }
  }
  return students
}
function follow(p, dt) {
  const g = p.group
  if (p.partner !== -1) {
    g.d += g.speed * dt
    while (g.d >= g.edge.length) {
      g.d -= g.edge.length
      g.edge = g.next
      g.next = turn(g.edge, g.rand)
    }
  }
  const e = g.edge
  const lead = 0.5 * clamp(1 - (e.length - g.d) / 0.95, 0, 1)
  const yaw = Math.atan2(lerp(e.dx, g.next.dx, lead), lerp(e.dz, g.next.dz, lead))
  const diff = yaw - p.yaw
  p.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 8))
  const lane = p.lane * Math.min(e.width / 2, 1)
  p.tx = e.start.x + g.d * e.dx - Math.cos(p.yaw) * lane
  p.tz = e.start.z + g.d * e.dz + Math.sin(p.yaw) * lane
}

function avoid(p, dt, students, eye) {
  let x = 0,
    z = 0
  const dx = Math.sin(p.yaw),
    dz = Math.cos(p.yaw)
  for (const q of students) {
    if (q === p || q.group === p.group) continue
    const u = q.tx - p.tx,
      v = q.tz - p.tz
    if (u * u + v * v > 3.6) continue
    const ahead = u * dx + v * dz
    const across = v * dx - u * dz
    if (ahead < -0.6 || Math.abs(across) > 0.82) continue
    const dir = across > 0.045 ? -1 : 1
    const push = dir * (0.82 - Math.abs(across)) * clamp(1.3 - ahead * 0.76, 0, 1) * 0.56
    x -= dz * push
    z += dx * push
  }
  const u = eye.x - p.tx,
    v = eye.z - p.tz
  if (u * u + v * v < 8) {
    const ahead = u * dx + v * dz,
      across = v * dx - u * dz
    const push =
      (across > 0.1 ? -1 : 1) *
      Math.max(0, 0.96 - Math.abs(across)) *
      clamp(1.55 - 0.81 * Math.abs(ahead), 0, 1)
    x -= dz * push
    z += dx * push
  }
  const response = 1 - Math.exp(-dt * 6)
  p.driftX = lerp(p.driftX, clamp(x, -1, 1), response)
  p.driftZ = lerp(p.driftZ, clamp(z, -1, 1), response)
}

// Make room at crossings, including when a pair and an oncoming student
// would otherwise both yield in the same direction.
function separate(students, eye) {
  for (let i = 0; i < students.length; i++) {
    const p = students[i]
    for (let j = i + 1; j <= students.length; j++) {
      const q = students[j]
      const dx = p.tx + p.driftX - (q ? q.tx + q.driftX : eye.x)
      const dz = p.tz + p.driftZ - (q ? q.tz + q.driftZ : eye.z)
      const min = q ? 0.56 : 0.68
      const d2 = dx * dx + dz * dz
      if (d2 >= min * min || !d2) continue
      const force = (min / Math.sqrt(d2) - 1) * (q ? 0.5 : 1)
      p.driftX += dx * force
      p.driftZ += dz * force
      if (q) {
        q.driftX -= dx * force
        q.driftZ -= dz * force
      }
    }
    const nx = p.tx + p.driftX,
      nz = p.tz + p.driftZ
    p.phase = (p.phase + Math.hypot(nx - p.x, nz - p.z) / p.stride) % 1
    p.x = nx
    p.z = nz
  }
}

// Rest coordinates are local to the pelvis. Articulate from the parents'
// moving pivots, writing the final transforms straight into the shared rig.
function makeAnimator(skeleton) {
  const root = new T.Matrix4(),
    rotate = new T.Matrix4(),
    offset = new T.Matrix4()
  const euler = new T.Euler(0, 0, 0, 'YXZ')
  function joint(index, parent, x, y, z, pitch, yaw = 0, roll = 0) {
    const m = skeleton.bones[index].matrixWorld
    rotate.makeRotationFromEuler(euler.set(pitch, yaw, roll))
    rotate.setPosition(x, y, z).multiply(offset.makeTranslation(-x, -y, -z))
    return m.multiplyMatrices(parent, rotate)
  }
  return (p, time, y) => {
    const b = p.id * bonesPerPerson,
      s = p.style,
      cycle = p.phase * tau,
      swing = Math.cos(cycle)
    const bounce = 0.943 - 0.022 * Math.cos(2 * cycle)
    const look = Math.sin(time * 0.83 + s.offset)
    const scale = s.scale
    root.makeRotationY(p.yaw).scale(offsetScale.setScalar(scale))
    root.setPosition(p.x, y + bounce * scale, p.z)
    root.multiply(offset.makeTranslation(-0.021 * Math.sin(cycle), 0, 0))
    joint(b, root, 0, 0, 0, 0, 0.072 * swing, 0.032 * Math.sin(cycle))
    const torso = joint(
      b + 1,
      root,
      0,
      0.032,
      0,
      (s.pack ? 0.061 : 0.033) + 0.009 * Math.sin(cycle * 2),
      -0.111 * swing,
      -0.04 * Math.sin(cycle),
    )
    joint(
      b + 2,
      torso,
      0,
      0.576,
      0.024,
      s.phone ? 0.29 + 0.11 * look : -0.037 + 0.035 * Math.sin(time * 1.29 + s.offset),
      0.088 * swing + 0.109 * look - p.partner * (0.28 + 0.27 * look),
      0.017 * Math.sin(time * 1.34 + s.offset),
    )
    for (const side of [-1, 1]) {
      const i = b + (side === -1 ? 3 : 8)
      const holding = side === 1 && s.phone
      const x = s.shoulder * side
      const arm = joint(
        i,
        torso,
        x,
        shoulderY,
        0,
        holding ? -0.305 + 0.032 * swing : side * 0.31 * swing + 0.09,
        holding ? -0.18 : 0,
        side * (0.127 + 0.03 * look),
      )
      joint(
        i + 1,
        arm,
        x,
        elbow,
        0,
        holding ? -1.238 : -0.29 - 0.086 * Math.sin(cycle) * side,
        0,
        -side * (holding ? 0.25 : 0.103),
      )

      // For half a stride the foot travels backwards by exactly the distance
      // the student moves forward. Lift the heel first, then land heel first.
      const phase = (p.phase + (side < 0 ? 0.5 : 0)) % 1
      const step = (p.stride / scale) * 0.5
      const t = Math.max(0, phase * 2 - 1)
      const lift = Math.sin(Math.PI * t)
      const z = phase < 0.5 ? step * (0.5 - 2 * phase) : -step * 0.5 * Math.cos(Math.PI * t)
      const foot =
        0.46 * Math.exp(-((phase - 0.55) ** 2) / 0.009) -
        0.155 * Math.exp(-(Math.min(phase, 1 - phase) ** 2) / 0.004)
      const down =
        bounce -
        0.093 -
        0.104 * lift -
        0.161 * Math.max(0, Math.sin(foot)) -
        0.08 * Math.max(0, -Math.sin(foot))
      const knee = Math.acos(
        clamp((z * z + down * down - thigh * thigh - shin * shin) / (2 * thigh * shin), -0.99, 0.9999),
      )
      const femur = -Math.atan2(z, down) - Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee))
      const axis = hip * side
      const upper = joint(i + 2, root, axis, 0, 0, femur)
      const lower = joint(i + 3, upper, axis, -thigh, 0, knee)
      joint(i + 4, lower, axis, ankle, 0, foot - femur - knee, side * 0.066)
    }
  }
}
const offsetScale = new T.Vector3()

export function createCrowd(
  scene,
  paths,
  {
    count = 112,
    seed = 14233,
    groundY = 0.047,
    shadows = true,
    bounds = null,
    walkable = null,
    detailDistance = 27,
    viewDistance = 205,
  } = {},
) {
  const network = streets(paths, bounds, walkable)
  // Keep the Quad busy beyond the first minute while other students cross
  // the surrounding blocks. Each circuit still branches at intersections.
  const local = bounds
    ? []
    : [
        [-170, -188, 108, 15],
        [-451, -62, -292, 113],
        [-600, -61, 119, 88],
      ].map((rect) => streets(paths, rect, walkable))
  const students = network.length
    ? walkers(clamp(Math.floor(count), 0, 300), generator(seed), network, local)
    : []
  const rig = new T.Skeleton(Array.from({ length: students.length * bonesPerPerson }, () => new T.Bone()))
  const animate = makeAnimator(rig)
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
  const group = new T.Group()
  group.name = 'Campus pedestrians'
  scene.add(group)
  function attach(geometry) {
    const mesh = new T.SkinnedMesh(geometry, material)
    mesh.bind(rig, new T.Matrix4())
    mesh.frustumCulled = false
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), 1500)
    mesh.castShadow = shadows
    mesh.receiveShadow = true
    mesh.layers.enable(2)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const base = fabric()
  for (const p of students) {
    p.start = base.indices.length
    outfit(base, p.id * bonesPerPerson, p.style, false)
    p.end = base.indices.length
  }
  const distant = attach(base.finish())
  const index = distant.geometry.index
  index.setUsage(T.DynamicDrawUsage)
  const triangles = index.array.slice()
  let time = 0
  function update(delta, camera, sight) {
    const dt = clamp(delta, 0, 0.1),
      eye = camera.position
    time += dt
    let dirty = false
    for (const p of students) follow(p, dt)
    for (const p of students) avoid(p, dt, students, eye)
    separate(students, eye)
    for (const p of students) {
      const dx = eye.x - p.x,
        dz = eye.z - p.z
      const distance = dx * dx + dz * dz
      const near = detailDistance + (p.level === 2 ? 3 : 0)
      let level = 0,
        y
      if (distance <= viewDistance * viewDistance) {
        y = typeof groundY === 'function' ? groundY(p.x, p.z) : groundY
        if (!sight || sight.model({ x: p.x, y, z: p.z }, 1, 2.3)) level = distance < near * near ? 2 : 1
      }
      if (level !== p.level) {
        dirty = true
        if (level === 2 && !p.detail) {
          const builder = fabric()
          outfit(builder, p.id * bonesPerPerson, p.style, true)
          p.detail = attach(builder.finish())
        }
        if (p.detail) p.detail.visible = level === 2
        p.level = level
      }
      if (level) animate(p, time, y)
    }
    if (dirty) {
      let n = 0
      for (const p of students) {
        if (p.level !== 1) continue
        index.array.set(triangles.subarray(p.start, p.end), n)
        n += p.end - p.start
      }
      index.needsUpdate = true
      distant.geometry.setDrawRange(0, n)
      distant.visible = n > 0
    }
  }
  function dispose() {
    scene.remove(group)
    for (const mesh of group.children) mesh.geometry.dispose()
    material.dispose()
    rig.dispose()
  }
  return { update, dispose, group, count: students.length }
}
