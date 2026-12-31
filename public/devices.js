import * as T from './three.module.js'
import { Batch } from './campus.js'
import { gadget, fields } from './rules.js'
import { flight } from './ballistics.js'
import { breakup } from './materials.js'

const dark = 0x242e3b,
  steel = 0x677685
function model(k, mat) {
  const b = new Batch(true),
    details = new Batch()
  const color = gadget[k]?.color || '#f0b958'
  if (k === 15) {
    b.box(0, 0.17, 0, 0.83, 0.38, 0.48, 0x334e4c)
    b.box(0, 0.36, 0, 0.87, 0.1, 0.52, steel)
    for (const side of [-1, 1]) {
      b.box(side * 0.29, 0.23, 0, 0.052, 0.42, 0.545, dark)
      for (let i = -1; i < 2; i++) b.box(i * 0.116, 0.216, side * 0.255, 0.062, 0.146, 0.047, color, 'light')
    }
    b.box(0, 0.45, 0, 0.37, 0.062, 0.11, color, 'light')
    b.box(0, 0.89, 0, 0.042, 0.59, 0.042, color, 'light')
  } else if (k === 12) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.855
      b.box(x, 1.16, 0, 0.85, 2.49, 0.4, dark)
      for (const s of [-1, 1]) {
        b.box(x, 1.12, s * 0.184, 0.74, 1.62, 0.083, steel)
        b.box(x, 2.15, s * 0.195, 0.71, 0.077, 0.072, color, 'light')
        b.box(x, 0.2, s * 0.195, 0.71, 0.064, 0.07, 0xffac31)
        for (const j of [-1, 1]) b.box(x + 0.21 * j, 1.18, s * 0.223, 0.066, 1.37, 0.064, dark)
      }
    }
  } else if (k === 10) {
    b.box(0, 0, 0, 1.67, 0.09, 1.67, dark)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        details.add(new T.ConeGeometry(0.12, 0.34, 12), i * 0.33, 0.2, j * 0.33, 1, 1, 1, 0xe8c6a0)
  } else if (k === 3 || k >= 11) {
    b.cyl(0, 0.07, 0, 0.77, 0.18, dark)
    b.cyl(0, 0.149, 0, 0.65, 0.054, color, 'light')
    b.cyl(0, 0.205, 0, 0.57, 0.094, steel)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      b.box(0.285 * Math.cos(a), 0.18, 0.285 * Math.sin(a), 0.22, 0.14, 0.104, dark, 'plain', -a)
    }
    b.cyl(0, 0.3, 0, 0.153, 0.116, color, 'light')
  } else {
    b.cyl(0, 0.01, 0, 0.235, 0.313, steel)
    for (const s of [-1, 1]) {
      b.cyl(0, s * 0.142, 0, 0.25, 0.061, dark)
      b.cyl(0, s * 0.072, 0, 0.248, 0.034, color, 'light')
    }
    b.cyl(0, 0.202, 0, 0.14, 0.087, dark)
    b.box(0.093, 0.179, 0, 0.208, 0.036, 0.09, steel)
  }
  const root = b.build(null, mat, false)
  details.build(root, mat, false)
  return root
}
function field(k, clock) {
  const radius = fields[k] || 1
  const geometry =
    k === 4 ? new T.SphereGeometry(radius, 64, 36) : new T.CylinderGeometry(radius, radius, 0.94, 60, 1, true)
  const material = new T.ShaderMaterial({
    uniforms: { t: clock, ink: { value: new T.Color(gadget[k].color) }, bubble: { value: k === 4 } },
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec3 local,normalV,eyeV;varying vec2 tex;
    void main(){local=position;tex=uv;normalV=normalMatrix*normal;
      vec4 p=modelViewMatrix*vec4(position,1.);eyeV=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 local,normalV,eyeV;varying vec2 tex;
      uniform vec3 ink; uniform float t;uniform bool bubble;
      void main(){
        float edge=pow(1.-abs(dot(normalize(eyeV),normalize(normalV))),2.);
        float a=.05+.6*edge+.28*smoothstep(.91,1.,sin(5.*local.y-t*3.));
        if(!bubble)a=.47*pow(1.-tex.y,3.)+.65*(1.-smoothstep(.0,.08,tex.y));
        gl_FragColor=vec4(ink,a);
      }`,
  })
  const m = new T.Mesh(geometry, material)
  if (k !== 4) m.position.y = 0.47
  return m
}
export class Devices {
  constructor(scene) {
    this.scene = scene
    this.clock = { value: 0 }
    this.protos = []
    const mat = {
      plain: new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.56,
        roughnessMap: breakup,
        roughness: 0.83,
      }),
      light: new T.MeshBasicMaterial({ vertexColors: true }),
    }
    for (let i = 0; i < 16; i++) {
      const root = model(i, mat)
      if (fields[i] && i !== 11) {
        const fx = field(i, this.clock)
        fx.name = 'field'
        root.add(fx)
      }
      this.protos.push(root)
    }
    this.live = new Map()
    this.rings = Array.from({ length: 8 }, () => {
      const mesh = new T.Mesh(
        new T.TorusGeometry(1, 0.016, 8, 88),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
      )
      mesh.rotation.x = Math.PI / 2
      mesh.visible = false
      scene.add(mesh)
      return mesh
    })
  }
  pulse(f) {
    const r = this.rings.find((o) => !o.visible) || this.rings[0]
    r.visible = true
    r.start = this.clock.value
    r.material.color.set(gadget[f.kind].color)
    r.position.set(f.x, f.y + 0.23, f.z)
    r.size = fields[f.kind] || 10
  }
  reset() {
    for (const o of this.live.values()) this.scene.remove(o)
    this.live.clear()
    this.rings.forEach((m) => (m.visible = false))
  }
  update(s, t, walls, broken, age, sight) {
    this.clock.value = t
    const wanted = new Set()
    for (const r of this.rings)
      if (r.visible) {
        const a = (t - r.start) / 0.64
        r.visible = a < 1
        r.scale.setScalar(r.size * Math.sqrt(Math.max(0, a)))
        r.material.opacity = Math.max(0, 1 - a)
      }
    for (const d of [...s.items, ...(s.drops || [])]) {
      const k = d.kind ?? 15
      if (d.active && (k === 0 || k === 11)) continue
      wanted.add(d.id)
      let obj = this.live.get(d.id)
      if (!obj) {
        obj = this.protos[k].clone()
        this.live.set(d.id, obj)
        this.scene.add(obj)
      }
      obj.position.set(d.x, d.y, d.z)
      if (k < 10 && !d.active) {
        // Carry a throwable along its path between snapshots.
        d.path ??= flight(d, walls, broken)
        const along = Math.min(age * 30, d.path.length - 1.001),
          i = Math.floor(along)
        obj.position.lerpVectors(d.path[i], d.path[i + 1], along - i)
      }
      obj.rotation.y = k === 12 && d.axis ? Math.PI / 2 : 0
      obj.rotation.z = k < 10 && !d.active ? t * 8 : 0
      const area = obj.getObjectByName('field')
      if (area) area.visible = !!d.active
      const radius = area?.visible ? fields[k] : k === 12 ? 2.6 : 1.3
      obj.visible = sight.model(obj.position, radius, radius, radius)
    }
    for (const [id, o] of this.live)
      if (!wanted.has(id)) {
        this.scene.remove(o)
        this.live.delete(id)
      }
  }
}
