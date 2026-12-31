import * as T from './three.module.js'
import { Batch } from './campus.js'
import { breakup } from './materials.js'

// What the vehicles are made with: molded panels, tubes, lettering, stickers, finishes that burn, and the rig that
// lets one come apart. In model space X is right, Y up and the nose points down -Z.
export const PI = Math.PI,
  vec = (...a) => new T.Vector3(...a)
const black = 0x1c1f22

// Lettering is stroked from single-line glyphs, so the logo and cart numbers need no font file.
const glyphs = {
  J: 'M48 6V70Q48 94 27 94Q8 94 6 76',
  O: 'M30 6Q55 6 55 30V70Q55 94 30 94Q5 94 5 70V30Q5 6 30 6Z',
  Y: 'M4 10Q7 50 30 54Q53 50 56 10M30 54V94',
  r: 'M8 94V30Q8 8 30 8H50',
  I: 'M10 8V94',
  D: 'M8 8H26Q54 8 54 36V66Q54 94 26 94H8Z',
  E: 'M50 8H26Q8 8 8 26V76Q8 94 26 94H50M8 51H45',
  0: 'M30 6Q54 6 54 30V70Q54 94 30 94Q6 94 6 70V30Q6 6 30 6Z',
  1: 'M14 24L34 8V94',
  2: 'M7 30Q8 8 30 8Q53 8 53 30Q53 44 38 58L7 94H55',
  3: 'M7 24Q11 8 30 8Q52 8 52 28Q52 48 28 48Q55 48 55 71Q55 94 30 94Q10 94 5 78',
  4: 'M41 94V8L5 68H57',
  5: 'M51 8H14L10 47Q19 38 32 38Q55 40 55 66Q55 94 28 94Q12 94 5 82',
  6: 'M50 12Q36 4 24 12Q6 26 6 66Q6 94 30 94Q54 94 54 69Q54 44 30 44Q11 44 6 66',
  7: 'M6 8H54L24 94',
  8: 'M30 7Q50 7 50 27Q50 48 30 48Q10 48 10 27Q10 7 30 7ZM30 48Q55 48 55 71Q55 94 30 94Q5 94 5 71Q5 48 30 48Z',
}
export function letters(g, text, x, y, size, weight, color, slant = 0) {
  g.save()
  g.translate(x, y)
  g.transform(size / 100, 0, (-slant * size) / 100, size / 100, slant * size, 0)
  g.lineWidth = weight
  g.lineJoin = g.lineCap = 'round'
  g.strokeStyle = color
  for (const c of text) {
    g.stroke(new Path2D(glyphs[c]))
    g.translate(c === 'I' ? 20 + weight * 1.25 : 60 + weight * 1.1, 0)
  }
  g.restore()
}

// Printed film, wrapped onto a curved panel by casting a grid of rays at it.
const caster = new T.Raycaster()
export function touch(panel, from, out) {
  caster.set(from.clone().addScaledVector(out, 0.6), out.clone().negate())
  return caster.intersectObject(panel, true)[0]
}
// The part of a panel that lies under a sticker. Casting at a few triangles is far quicker than at thousands.
function under(panel, corners, right, up) {
  const part = new T.Group(),
    v = vec(),
    [xs, ys] = [right, up].map((axis) => corners.map((c) => c.dot(axis)))
  const [left, end, low, high] = [
    Math.min(...xs) - 0.001,
    Math.max(...xs) + 0.001,
    Math.min(...ys) - 0.001,
    Math.max(...ys) + 0.001,
  ]
  panel.traverse((m) => {
    if (!m.isMesh) return
    const { index, attributes } = m.geometry,
      p = attributes.position,
      misses = new Uint8Array(p.count),
      kept = []
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const x = v.dot(right),
        y = v.dot(up)
      misses[i] = (x < left) | ((x > end) << 1) | ((y < low) << 2) | ((y > high) << 3)
    }
    // A triangle is clear of the sticker when all three corners lie beyond the same edge.
    for (let i = 0; i < (index || p).count; i += 3) {
      const [a, b, c] = [i, i + 1, i + 2].map((k) => (index ? index.getX(k) : k))
      if (!(misses[a] & misses[b] & misses[c])) kept.push(a, b, c)
    }
    const g = new T.BufferGeometry()
    g.attributes = attributes
    part.add(new T.Mesh(g.setIndex(kept), m.material))
  })
  return part
}
export function decal(b, sheet, rect, panel, center, right, up, w, h, nx = 1, ny = 1, flip = false) {
  const g = new T.PlaneGeometry(1, 1, nx, ny),
    { position: p, normal: n, uv } = g.attributes
  const out = right.clone().cross(up).normalize(),
    facing = vec()
  const spots = Array.from({ length: p.count }, (_, i) =>
    center
      .clone()
      .addScaledVector(right, p.getX(i) * w)
      .addScaledVector(up, p.getY(i) * h),
  )
  const near = panel && under(panel, spots, right, up)
  spots.forEach((v, i) => {
    let normal = out
    const hit = near && touch(near, v, out)
    if (hit) {
      v.copy(hit.point)
      normal = facing.copy(hit.normal)
    }
    p.setXYZ(i, v.x + normal.x * 0.004, v.y + normal.y * 0.004, v.z + normal.z * 0.004)
    n.setXYZ(i, normal.x, normal.y, normal.z)
    const s = flip ? 1 - uv.getX(i) : uv.getX(i)
    uv.setXY(i, (rect[0] + s * rect[2]) / sheet[0], 1 - (rect[1] + (1 - uv.getY(i)) * rect[3]) / sheet[1])
  })
  b.add(g, 0, 0, 0, 1, 1, 1, 0xffffff, 'film')
}

// Distant vehicles are built from the same parts with coarser curves.
export let fine = true
export function coarse(make) {
  fine = false
  const made = make()
  fine = true
  return made
}
const pads = new Map()
// Rounded box with a true corner radius in metres, whatever its proportions.
export function pad(w, h, d, r) {
  const n = fine ? 5 : 1,
    key = [w, h, d, r, n].join()
  if (pads.has(key)) return pads.get(key)
  const g = new T.BoxGeometry(1, 1, 1, n, n, n),
    p = g.attributes.position,
    normal = g.attributes.normal,
    v = vec(),
    half = [w / 2, h / 2, d / 2],
    inner = 1 / (n * 2)
  if (n === 1) {
    g.scale(w, h, d)
    pads.set(key, g)
    return g
  }
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)]
    v.set(...at.map((a) => Math.sign(a) * Math.max(0, Math.abs(a) - inner))).normalize()
    const [x, y, z] = at.map((a, k) => Math.sign(a) * (half[k] - Math.min(r, half[k])))
    p.setXYZ(
      i,
      x + v.x * Math.min(r, half[0]),
      y + v.y * Math.min(r, half[1]),
      z + v.z * Math.min(r, half[2]),
    )
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  pads.set(key, g)
  return g
}
// Average normals across gentle bends and keep hard folds crisp.
export function crease(source, limit = 0.76) {
  const g = source.index ? source.toNonIndexed() : source,
    p = g.attributes.position,
    faces = [],
    shared = new Map()
  const [a, b, c] = [vec(), vec(), vec()]
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((n) => Math.round(n * 2000)).join()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1).sub(a)
    c.fromBufferAttribute(p, i + 2).sub(a)
    const cross = vec().crossVectors(b, c),
      face = { cross, unit: cross.clone().normalize() }
    faces.push(face)
    for (let k = 0; k < 3; k++) {
      const id = key(i + k)
      if (!shared.has(id)) shared.set(id, [])
      shared.get(id).push(face)
    }
  }
  const normals = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const own = faces[Math.floor(i / 3)].unit
    a.set(0, 0, 0)
    for (const f of shared.get(key(i))) if (f.unit.dot(own) > limit) a.add(f.cross)
    a.normalize().toArray(normals, i * 3)
  }
  g.setAttribute('normal', new T.BufferAttribute(normals, 3))
  return g
}
// Halve long edges until broad faces have enough vertices to bend. Neighbors split at the same midpoints.
export function refine(source, limit) {
  const p = source.attributes.position,
    todo = [],
    out = []
  for (let i = 0; i < p.count; i += 3) todo.push([0, 1, 2].map((k) => vec().fromBufferAttribute(p, i + k)))
  while (todo.length) {
    const [a, b, c] = todo.pop()
    const [ab, bc, ca] = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)],
      long = Math.max(ab, bc, ca)
    if (long <= limit) {
      for (const q of [a, b, c]) out.push(q.x, q.y, q.z)
      continue
    }
    const [u, v, w] = long === ab ? [a, b, c] : long === bc ? [b, c, a] : [c, a, b],
      mid = u.clone().add(v).multiplyScalar(0.5)
    todo.push([u, mid, w], [mid, v, w])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array((out.length / 3) * 2), 2))
  return g
}
// Extrude a side profile, given as z and y, across the vehicle and then sculpt it.
export function shell(shape, width, bevel, warp) {
  const form = new T.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    steps: fine ? 14 : 4,
    curveSegments: fine ? 20 : 5,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: fine ? 5 : 1,
  })
  const g = refine(form, fine ? 0.11 : 0.4),
    p = g.attributes.position,
    v = vec()
  for (let i = 0; i < p.count; i++) {
    v.set(width / 2 - bevel - p.getZ(i), p.getY(i), p.getX(i))
    warp?.(v)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  return crease(g)
}
export function tube(b, points, r, color = black, type = 'metal') {
  const path = new T.CatmullRomCurve3(
    points.map((p) => vec(...p)),
    false,
    'catmullrom',
    0.12,
  )
  const form = new T.TubeGeometry(path, points.length * (fine ? 7 : 2), r, fine ? 9 : 4)
  b.add(form, 0, 0, 0, 1, 1, 1, color, type)
}
export const soft = (b, x, y, z, w, h, d, r, color, type, ry = 0, rx = 0, rz = 0) =>
  b.add(pad(w, h, d, r), x, y, z, 1, 1, 1, color, type, ry, rx, rz)

// Every finish shares one damage layer. Soot spreads from noise as `burn` rises, a wreck's
// panels buckle with `crush`, and embers glow in the char while `heat` lasts.
function finishes(state, sheet) {
  const base = { vertexColors: true }
  const set = {
    paint: new T.MeshPhysicalMaterial({
      ...base,
      roughness: 0.36,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    }),
    plastic: new T.MeshStandardMaterial({ ...base, roughness: 0.66, metalness: 0.06 }),
    metal: new T.MeshStandardMaterial({ ...base, roughness: 0.38, metalness: 0.62 }),
    rim: new T.MeshStandardMaterial({ ...base, roughness: 0.44, metalness: 0.5, side: T.DoubleSide }),
    vinyl: new T.MeshPhysicalMaterial({ ...base, roughness: 0.6, clearcoat: 0.14, clearcoatRoughness: 0.5 }),
    tire: new T.MeshStandardMaterial({ ...base, roughness: 0.92 }),
    lamp: new T.MeshStandardMaterial({
      ...base,
      roughness: 0.2,
      emissive: 0xffe2b0,
      emissiveIntensity: 1.25,
    }),
    amber: new T.MeshStandardMaterial({
      ...base,
      roughness: 0.3,
      emissive: 0xff7a12,
      emissiveIntensity: 0.6,
    }),
    tail: new T.MeshStandardMaterial({ ...base, roughness: 0.3, emissive: 0xc00508, emissiveIntensity: 0.3 }),
    film: new T.MeshStandardMaterial({
      ...base,
      map: sheet,
      roughness: 0.5,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    glass: new T.MeshPhysicalMaterial({
      ...base,
      color: 0xdfeaee,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      envMapIntensity: 1.7,
    }),
  }
  for (const [name, m] of Object.entries(set)) {
    const rolling = name === 'tire' || name === 'rim' // Wheels char but keep their shape.
    m.name = name
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, state, { grain: { value: breakup } })
      s.vertexShader =
        'uniform float crush; varying vec3 part;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          part=position;
          ${
            rolling
              ? ''
              : `vec3 dent=sin(position.yzx*vec3(7.3,5.1,6.7)+position.zxy*vec3(3.7,8.3,4.9)+1.7);
          transformed+=dent*vec3(.055,.07,.06)*crush;
          transformed.y-=crush*.1*smoothstep(.3,1.3,position.y);`
          }
        `,
        )
      s.fragmentShader =
        'uniform sampler2D grain; uniform float burn,heat,fade,clock; varying vec3 part; float soot,cinder;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          float coarse=texture2D(grain,part.zy*.29+part.x*.21).r,fine=texture2D(grain,part.xz*1.3+part.y*.9).r;
          cinder=coarse*.62+fine*.38;
          if(cinder<fade)discard;
          ${name === 'film' ? 'if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.69,.66),.86);' : ''}
          ${
            name === 'paint' || name === 'film'
              ? `float dust=smoothstep(.95,.32,part.y)*smoothstep(.36,.62,cinder)*.5+smoothstep(.56,.72,coarse)*.07;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.42,.32),dust);`
              : ''
          }
          soot=burn<=0.?0.:smoothstep(.86-burn*.72,1.02-burn*.62,cinder+.12*smoothstep(-.4,1.9,part.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.015,.014)*(.5+fine),soot);
          ${name === 'glass' ? 'diffuseColor.a=mix(diffuseColor.a,.82,soot);' : ''}
        `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor*(.86+.3*cinder),.96,soot);
        `,
          )
          .replace(
            '#include <metalnessmap_fragment>',
            `#include <metalnessmap_fragment>
          metalnessFactor*=1.-soot*.8;
        `,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
          totalEmissiveRadiance*=1.-soot;
          float vein=smoothstep(.03,.0,abs(fine-.5))*smoothstep(.47,.6,coarse);
          totalEmissiveRadiance+=vec3(3.4,.52,.03)*${rolling ? '.35' : '1.'}*soot*heat*vein*(.6+.4*sin(clock*3.1+cinder*70.));
          totalEmissiveRadiance+=vec3(7.,1.7,.2)*smoothstep(fade+.05,fade,cinder)*step(.001,fade);
        `,
          )
          .replace(
            '#include <lights_physical_fragment>',
            `#include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
            material.clearcoat*=1.-soot;
          #endif
        `,
          )
    }
    m.customProgramCacheKey = () => 'bodywork-' + name
  }
  return set
}

// Collect some parts into one mesh per finish.
const named = finishes({}, null)
export function make(smooth, ...paint) {
  const b = new Batch(smooth)
  for (const p of paint) p(b)
  return b.build(null, named, false)
}
// The moving frame every vehicle hangs from. The root sits on the ground, `roll` turns about the center of mass,
// `base` carries the wheels and `body` sways on the springs. `use` hangs a copy of some parts in it.
export class Rig {
  constructor(clock, sheet, height) {
    this.state = { burn: { value: 0 }, crush: { value: 0 }, heat: { value: 0 }, fade: { value: 0 }, clock }
    this.looks = finishes(this.state, sheet)
    this.loose = []
    this.casters = []
    this.shy = [] // Parts that cast a shadow of their own only once they break away

    for (const k of ['root', 'roll', 'base', 'body']) this[k] = new T.Group()
    this.roll.position.y = height
    this.base.position.y = -height
    this.root.add(this.roll.add(this.base.add(this.body)))
  }
  use(proto, parent) {
    const o = proto.clone()
    o.traverse((m) => {
      if (!m.isMesh) return
      m.material = this.looks[m.material.name]
      // Printed film draws over the clear windshield it sits on. Neither casts a shadow.
      m.renderOrder = { glass: 1, film: 2 }[m.material.name] || 0
      if (!m.renderOrder) this.casters.push(m)
    })
    parent.add(o)
    return o
  }
  // Hang a part from the middle of its bounds so it can tumble once it breaks away.
  hinge(proto, down, at, parent = this.body) {
    const pivot = new T.Group(),
      o = this.use(proto, pivot),
      box = new T.Box3().setFromObject(o)
    if (at) pivot.position.set(...at)
    else o.position.copy(box.getCenter(pivot.position)).negate()
    pivot.half = box.getSize(vec()).multiplyScalar(0.5)
    pivot.down = vec(...down)
    parent.add(pivot)
    this.loose.push(pivot)
    return pivot
  }
  // Remember where every loose part belongs.
  settle() {
    this.root.updateMatrixWorld(true)
    for (const o of this.loose) {
      o.home = { parent: o.parent, position: o.position.clone(), quaternion: o.quaternion.clone() }
      o.spot = o.getWorldPosition(vec())
    }
    return this
  }
}
