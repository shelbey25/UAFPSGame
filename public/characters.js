// The four playable characters: packed models, one shared material, and a light skeleton for each person.
import * as T from './three.module.js'
import { MeshoptDecoder as codec } from './meshopt_decoder.js'
import { cast, tones, joyride } from './rules.js'
import { texture, assetTasks } from './materials.js'
import { firearm, silhouette } from './models.js'
import { rng } from './random.js'

const JOINTS = ['hips', 'chest', 'head', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
const PARENT = { chest: 'hips', head: 'chest', thighL: 'hips', shinL: 'thighL', footL: 'shinL' }
Object.assign(PARENT, { thighR: 'hips', shinR: 'thighR', footR: 'shinR' })
export const holds = ['rifle', 'rifle', 'pistol'] // How each weapon is held.
const HELM = [-0.36, 1.115, -0.885] // Hub of the Joyride's steering wheel.
const HIP = 0.87 // Height of a seated rider's hips above the cart's origin.
const FLOOR = 0.392

const { clamp, lerp } = T.MathUtils
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t

// Red: hair strands, seen across a lock. Green: the weave of cloth.
const detail = texture(256, 256, (g, w, h) => {
  const rand = rng(90210),
    pixels = g.createImageData(w, h),
    strand = Array.from({ length: w }, () => rand())
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const fine = strand[x] * 0.62 + strand[(x + 1) % w] * 0.38,
        broad = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 18 + 3 * strand[x >> 4])
      const over = (x + y) % 8 < 4 ? 1 : 0,
        yarn = Math.sin(((x + y) / 8) * Math.PI) ** 2 * 0.6 + Math.sin(((x - y) / 4) * Math.PI) ** 2 * 0.4
      pixels.data.set(
        [
          255 * (0.5 + 0.34 * fine + 0.16 * broad),
          255 * (0.55 + 0.28 * yarn + 0.1 * over + 0.07 * rand()),
          0,
          255,
        ],
        (y * w + x) * 4,
      )
    }
  g.putImageData(pixels, 0, 0)
})
detail.colorSpace = T.NoColorSpace
detail.wrapS = detail.wrapT = T.RepeatWrapping
detail.anisotropy = 8

// Skin, cloth and hair share one shader. `aux` holds the skin mask, roughness, metalness and openness.
function shade(s) {
  Object.assign(s.uniforms, this.userData.look)
  s.vertexShader =
    `attribute vec4 aux;
    varying vec4 vAux;
    varying vec2 vAt;
    varying vec3 vRest, vFace;
    ` +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vAux=aux; vAt=uv*8.; vRest=position; vFace=normal;`,
    )
  s.fragmentShader =
    `uniform vec3 tone;
    uniform float outdoors;
    uniform sampler2D sheet, detail;
    varying vec4 vAux;
    varying vec2 vAt;
    varying vec3 vRest, vFace;
    vec3 strand;
    ` +
    s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `vec3 base=vColor.rgb*vColor.rgb;
        bool hair=vColor.a>.75, cloth=vColor.a>.25&&!hair;
        vec3 side=abs(vFace);
        vec2 plane=side.x>max(side.y,side.z)?vRest.zy:side.y>side.z?vRest.xz:vRest.xy;
        vec3 painted=texture2D(sheet,vAt).rgb*1.25;
        float thread=texture2D(detail,plane*26.).g, lock=texture2D(detail,vec2(vAt.x*.9,.5)).r;
        base*=hair?vec3(lock*1.34):cloth?vec3(mix(1.,thread*1.28,.5*(1.-vAux.z))):vec3(1.);
        diffuseColor.rgb*=mix(base,base*tone*painted,vAux.x);
        // Hair catches light along its length.
        vec3 ax=dFdx(vViewPosition), ay=dFdy(vViewPosition);
        strand=normalize(ay*dFdx(vAt.x)-ax*dFdy(vAt.x)+vec3(1e-7));`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vAux.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vAux.z;')
      .replace(
        '#include <aomap_fragment>',
        `reflectedLight.indirectDiffuse*=vAux.w;
        reflectedLight.indirectSpecular*=vAux.w;
        reflectedLight.directDiffuse*=mix(1.,vAux.w,.4);
        reflectedLight.directSpecular*=mix(1.,vAux.w,.7);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        // The camera reads this to tell which side of a person the sun can reach.
        gl_FragColor.a=mix(1.,smoothstep(-.02,.2,dot(normal,directionalLights[0].direction)),outdoors);`,
      )
      .replace(
        '#include <lights_physical_pars_fragment>',
        T.ShaderChunk.lights_physical_pars_fragment.replace(
          'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
          `// Light bleeds a little past the terminator on skin, reddest last.
          float facing=dot(geometryNormal,directLight.direction);
          vec3 wrap=vec3(.34,.13,.08)*vAux.x;
          reflectedLight.directDiffuse+=clamp((facing+wrap)/(1.+wrap),0.,1.)*directLight.color*BRDF_Lambert(material.diffuseColor);
          if(vColor.a>.75){
            float across=dot(strand,normalize(directLight.direction+geometryViewDir));
            float sheen=pow(max(0.,1.-across*across),42.)*smoothstep(0.,.5,facing);
            reflectedLight.directSpecular+=directLight.color*sheen*material.diffuseColor*.2;
          }`,
        ),
      )
}

// One in a match, zero on a stage that needs a solid outline.
export const outdoors = { value: 1 }
const loader = new T.TextureLoader(),
  packs = []
function unpack(data, sheet) {
  const size = new DataView(data).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))),
    bytes = ([at, length]) => new Uint8Array(data, 4 + size + at, length)
  const geometry = {}
  for (const [name, m] of Object.entries(head.meshes)) {
    const n = m.count,
      g = (geometry[name] = new T.BufferGeometry()),
      place = new Uint8Array(n * 8),
      rest = new Uint8Array(n * 24)
    codec.decodeVertexBuffer(place, n, 8, bytes(m.pos))
    codec.decodeVertexBuffer(rest, n, 24, bytes(m.rest))
    const p = new Uint16Array(place.buffer),
      [x, y, z, reach] = m.box,
      position = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      position[i * 3] = x + (p[i * 4] / 65535) * reach
      position[i * 3 + 1] = y + (p[i * 4 + 1] / 65535) * reach
      position[i * 3 + 2] = z + (p[i * 4 + 2] / 65535) * reach
    }
    g.setAttribute('position', new T.BufferAttribute(position, 3))
    const field = (at) => {
      const out = new Uint8Array(n * 4)
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = rest[i * 24 + at + k]
      return out
    }
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(field(0).buffer), 4, true))
    g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(field(4).buffer), 2, true))
    g.setAttribute('color', new T.BufferAttribute(field(8), 4, true))
    g.setAttribute('aux', new T.BufferAttribute(field(12), 4, true))
    g.setAttribute('skinIndex', new T.BufferAttribute(field(16), 4))
    g.setAttribute('skinWeight', new T.BufferAttribute(field(20), 4, true))
    const [at, length, count, wide] = m.index,
      index = new Uint8Array(count * wide)
    codec.decodeIndexBuffer(index, count, wide, bytes([at, length]))
    g.setIndex(
      new T.BufferAttribute(wide === 2 ? new Uint16Array(index.buffer) : new Uint32Array(index.buffer), 1),
    )
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.95, 0), 1.35)
  }
  const joints = Object.fromEntries(Object.entries(head.joints).map(([k, v]) => [k, new T.Vector3(...v)]))
  const guns = Object.fromEntries(
    Object.entries(head.guns).map(([k, { r, t, s, twist }]) => {
      const m = new T.Matrix4().set(...r.slice(0, 3), 0, ...r.slice(3, 6), 0, ...r.slice(6), 0, 0, 0, 0, 1)
      return [
        k,
        {
          turn: new T.Quaternion().setFromRotationMatrix(m),
          at: new T.Vector3(...t).sub(joints.chest),
          scale: s,
          twist,
        },
      ]
    }),
  )
  return { eye: head.eye, geometry, joints, guns, sheet, materials: new Map() }
}
const loading = []
// Fetch a character once, however many views ask for it.
export function load(style) {
  const name = '/assets/characters/' + cast[style].file
  loading[style] ??= Promise.all([
    fetch(name + '.bin').then((r) => {
      if (!r.ok) throw Error('Missing character: ' + name)
      return r.arrayBuffer()
    }),
    loader.loadAsync(name + '.jpg'),
    codec.ready,
  ]).then(([data, sheet]) => {
    sheet.colorSpace = T.SRGBColorSpace
    sheet.wrapS = T.RepeatWrapping
    sheet.anisotropy = 8
    packs[style] = unpack(data, sheet)
  })
  return loading[style]
}
// One material per character and skin tone. First-person arms keep their own, as they have no skeleton.
function material(style, tone, posed = true) {
  const { materials, sheet } = packs[style],
    key = tone + (posed ? 'p' : 'a')
  if (!materials.has(key)) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
    m.userData.look = {
      tone: { value: new T.Color(tones[tone][1]) },
      sheet: { value: sheet },
      detail: { value: detail },
      outdoors: posed ? outdoors : { value: 0 },
    }
    // First-person weapons sit under much brighter lights than the world.
    if (!posed) m.color.setScalar(0.58)
    m.onBeforeCompile = shade
    m.customProgramCacheKey = () => 'character'
    materials.set(key, m)
  }
  return materials.get(key)
}

const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  v3 = new T.Vector3(),
  q1 = new T.Quaternion(),
  q2 = new T.Quaternion(),
  q3 = new T.Quaternion(),
  e1 = new T.Euler()
const weapons = [0, 1].map(() => [])
function weapon(team, id, near) {
  const key = id * 2 + Number(near)
  weapons[team][key] ??= near ? firearm(id, team, true).root : silhouette(id, team)
  return weapons[team][key].clone()
}

// Someone in the match. `root` stands at their feet and carries everything that is drawn.
export class Person {
  constructor(team) {
    this.root = new T.Group()
    this.team = team
    this.bones = Object.fromEntries(
      JOINTS.map((name) => {
        const bone = new T.Bone()
        bone.name = name
        return [name, bone]
      }),
    )
    for (const [name, bone] of Object.entries(this.bones)) (this.bones[PARENT[name]] || this.root).add(bone)
    this.skeleton = new T.Skeleton(
      JOINTS.map((n) => this.bones[n]),
      JOINTS.map(() => new T.Matrix4()),
    )
    const mesh = () => {
      const m = new T.SkinnedMesh()
      m.bind(this.skeleton, new T.Matrix4())
      m.boundingSphere = new T.Sphere(new T.Vector3(0, 0.95, 0), 1.35)
      m.receiveShadow = true
      this.root.add(m)
      return m
    }
    this.core = mesh() // Head, hair, legs and everything below the waist.
    this.upper = mesh() // Torso, arms and hands for the current stance.
    this.far = mesh() // The whole person in one, for distance and for shadows.
    this.far.layers.enable(2)
    this.guns = [0, 1, 2].map((id) =>
      [true, false].map((near) => {
        const g = weapon(team, id, near)
        g.traverse((o) => {
          if (!near) o.layers.enable(2)
        })
        this.bones.chest.add(g)
        return g
      }),
    )
    this.meshes = []
    this.root.traverse((o) => o.isMesh && !o.isSkinnedMesh && this.meshes.push([o, o.material]))
    this.style = this.tone = this.stance = null
    this.settle()
  }
  // Forget the last movement, for a fresh start somewhere else.
  settle() {
    this.stride = 0
    this.look = 0
    this.face = 0
    this.heading = 0
    this.pace = 0
    this.low = 0
    this.pitch = 0
    this.last = null
  }
  dress(style, tone) {
    if (style === this.style && tone === this.tone) return
    const pack = (this.pack = packs[style])
    if (style !== this.style) {
      JOINTS.forEach((name, i) => {
        const at = pack.joints[name],
          bone = this.bones[name]
        bone.position.copy(at)
        if (PARENT[name]) bone.position.sub(pack.joints[PARENT[name]])
        this.skeleton.boneInverses[i].makeTranslation(-at.x, -at.y, -at.z)
      })
      const { thighL, shinL, footL, thighR, shinR, footR } = pack.joints
      // Lengths and resting directions of both legs.
      this.legs = [
        [thighL, shinL, footL, 'L', -1],
        [thighR, shinR, footR, 'R', 1],
      ].map(([a, b, c, side, sign]) => ({
        side,
        sign,
        hip: a.clone().sub(pack.joints.hips),
        thigh: a.distanceTo(b),
        shin: b.distanceTo(c),
        d1: b.clone().sub(a).normalize(),
        d2: c.clone().sub(b).normalize(),
        ankle: c,
      }))
      this.core.geometry = pack.geometry.core
      this.stance = null
    }
    this.style = style
    this.tone = tone
    this.surface = material(style, tone)
  }
  // Swap the arms for what the hands are holding.
  hold(stance) {
    if (stance === this.stance) return
    this.stance = stance
    const { geometry, guns } = this.pack,
      frame = (this.frame = guns[stance])
    this.upper.geometry = geometry[stance]
    this.far.geometry = geometry[stance + 'Far']
    if (stance !== 'wheel')
      for (const g of this.guns.flat()) {
        g.position.copy(frame.at)
        g.quaternion.copy(frame.turn)
        g.scale.setScalar(frame.scale)
      }
  }
  // Pick the meshes to draw. `own` is the player's lap as seen from a passenger seat.
  show({ weapon, armed = true, near = true, own = false, hot = null }) {
    this.core.visible = this.upper.visible = near
    this.far.visible = !own
    // Up close the simple mesh only casts the shadow.
    this.far.layers[near ? 'disable' : 'enable'](0)
    this.own = own
    this.guns.forEach(([close, simple], id) => {
      const on = armed && !own && id === weapon
      close.visible = on && near
      simple.visible = on
      if (on) for (const o of simple.children) o.layers[near ? 'disable' : 'enable'](0)
    })
    for (const m of [this.core, this.upper, this.far]) m.material = hot || this.surface
    for (const [o, m] of this.meshes) o.material = hot || m
  }
  // Where a shot leaves the barrel, in the world.
  muzzle(u) {
    if (!this.root.visible || !this.frame) return new T.Vector3(u.x, u.y + 1.3, u.z)
    return this.guns[u.weapon][1].localToWorld(new T.Vector3(0, -0.079, -[0.7, 0.88, 0.17][u.weapon]))
  }
  // Bend one leg so its ankle lands on `target`, given in the hips' own space.
  reach(leg, target, tilt, yaw = 0) {
    const { thigh, shin, hip, d1, d2, side, sign } = leg,
      to = v1.copy(target).sub(hip),
      far = clamp(to.length(), 0.22, (thigh + shin) * 0.9995)
    to.normalize()
    const cos = clamp((thigh * thigh + far * far - shin * shin) / (2 * thigh * far), -1, 1),
      out = v2.set(sign * 0.12, 0.05, -1)
    out.addScaledVector(to, -out.dot(to)).normalize()
    const knee = v3
      .copy(to)
      .multiplyScalar(cos)
      .addScaledVector(out, Math.sqrt(1 - cos * cos))
    const upper = q1.setFromUnitVectors(d1, knee),
      down = to.multiplyScalar(far).addScaledVector(knee, -thigh).normalize(),
      lower = q2.setFromUnitVectors(d2, down)
    this.bones['thigh' + side].quaternion.copy(upper)
    this.bones['shin' + side].quaternion.copy(upper).invert().multiply(lower)
    // The sole keeps its own angle to the ground.
    q3.setFromEuler(e1.set(tilt, yaw - sign * 0.1, 0, 'YXZ'))
    this.bones['foot' + side].quaternion.copy(lower).invert().multiply(q3)
  }
  // On foot: a planted stride that follows the real direction of travel while the chest keeps its aim.
  walk(u, dt, time) {
    const { joints } = this.pack,
      { hips, chest, head } = this.bones,
      ease = (rate) => 1 - Math.exp(-dt * rate)
    const p = this.root.position,
      dx = this.last ? p.x - this.last.x : 0,
      dz = this.last ? p.z - this.last.z : 0
    this.last ??= new T.Vector3()
    this.last.copy(p)
    this.pace = lerp(this.pace, u.speed, ease(11))
    this.low = lerp(this.low, Number(!!u.crouch), ease(12))
    this.pitch = lerp(this.pitch, clamp(u.pitch || 0, -0.8, 0.8), ease(16))
    const speed = this.pace,
      low = this.low
    let back = 1
    if (Math.hypot(dx, dz) > 0.004) {
      // Travel relative to where they face, with the hips turned at most a quarter either way.
      let to = turn(0, Math.atan2(-dx, -dz) - this.root.rotation.y, 1)
      if (Math.abs(to) > 1.75) to = turn(0, to + Math.PI, 1)
      this.heading = turn(this.heading, clamp(to, -1.15, 1.15), ease(9))
      if (
        dx * Math.sin(this.root.rotation.y) + dz * Math.cos(this.root.rotation.y) >
        0.3 * Math.hypot(dx, dz)
      )
        back = -1
    } else this.heading = lerp(this.heading, 0, ease(6))
    const going = smooth(0.15, 1.3, speed),
      run = smooth(2.6, 6, speed)
    const period = clamp(1.05 - 0.1 * speed, 0.56, 1) * (1 - 0.35 * low),
      plant = clamp(0.62 - 0.055 * speed, 0.3, 0.6),
      travel = Math.min(1.02, speed * plant * period)
    this.stride = (this.stride + (back * dt) / period + 100) % 1
    const beat = this.stride * Math.PI * 2,
      sway = Math.sin(beat) * going,
      yaw = this.heading * going * 0.72
    const breath = Math.sin(time * 1.7 + this.root.id) * (1 - going)
    const sink = 0.012 + 0.035 * going + 0.02 * run + low * 0.5 - 0.024 * going * Math.cos(beat * 2 + 0.7)
    hips.position.copy(joints.hips)
    hips.position.y -= sink
    hips.position.x += sway * 0.012
    hips.rotation.set(-0.05 * run - 0.12 * low, yaw + sway * 0.09, sway * 0.025, 'YXZ')
    const lean = -0.05 * going - 0.13 * run - 0.27 * low
    // The chest undoes the hips' turn, then settles into the weapon's stance.
    chest.position.copy(joints.chest).sub(joints.hips)
    chest.rotation.set(
      lean + this.pitch * 0.72 + breath * 0.008,
      this.frame.twist - yaw - sway * 0.05,
      0,
      'YXZ',
    )
    head.position.copy(joints.head).sub(joints.chest)
    // Long hair clears the shoulders up to this far back.
    const nod = Math.min(0.4, -lean * 0.7 + 0.1 * low + this.pitch * 0.24)
    head.rotation.set(nod, -this.frame.twist * 0.94, 0, 'YXZ')
    const undo = q3.copy(hips.quaternion).invert().clone()
    for (const leg of this.legs) {
      const x = (this.stride + (leg.sign > 0 ? 0.5 : 0)) % 1
      let z, y, tilt
      if (x < plant) {
        const t = x / plant,
          heel = smooth(0.4, 1, t)
        z = lerp(-0.38, 0.62, t) * travel
        y = heel * 0.13 * Math.min(1, travel * 1.2)
        tilt = -heel * 0.95 * Math.min(1, travel * 1.2)
      } else {
        const t = (x - plant) / (1 - plant)
        z = lerp(0.62, -0.38, smooth(0, 1, t)) * travel
        y =
          0.13 * travel * (1 - t) ** 2 +
          Math.sin(Math.PI * t ** 0.8) * lerp(0.07, 0.27, run) * (1 - 0.4 * low)
        tilt = lerp(-0.95 * Math.min(1, travel * 1.2), 0.22, smooth(0, 0.85, t)) * (1 - smooth(0.85, 1, t))
      }
      // Standing still, one foot rests ahead. Crouched, the other knee drops toward the ground.
      const rest = leg.sign * lerp(0.075, 0.27, low),
        kneel = low * Number(leg.sign > 0)
      const foot = new T.Vector3(
        leg.ankle.x * lerp(1, 0.72, run),
        leg.ankle.y + lerp(kneel * 0.075, y, going),
        leg.ankle.z + lerp(rest, z, going),
      )
      foot.applyAxisAngle(T.Object3D.DEFAULT_UP, yaw).sub(hips.position).applyQuaternion(undo)
      this.reach(leg, foot, lerp(-kneel * 0.75, tilt, going) - hips.rotation.x)
    }
  }
  // Seat a rider on the bench. The hips follow the cart while the upper body turns to aim.
  ride(u, cart, k) {
    const { joints } = this.pack,
      { hips, chest, head } = this.bones,
      seat = joyride.seats[u.seat],
      driving = u.seat === 0,
      { root } = this
    const wheel = this.pack.guns.wheel,
      x = seat.x,
      y = HIP - joints.hips.y,
      z = -seat.z - 0.06
    // A driver sits where the hands close on the wheel.
    if (driving)
      root.position.set(
        HELM[0] - joints.chest.x - wheel.at.x,
        HELM[1] - joints.chest.y - wheel.at.y,
        HELM[2] - joints.chest.z - wheel.at.z,
      )
    else root.position.set(x, y, z)
    cart.body.localToWorld(root.position)
    cart.body.getWorldQuaternion(root.quaternion)
    this.look = driving ? cart.steer * -0.07 : turn(this.look, cart.yaw - u.yaw, k)
    this.pitch = lerp(this.pitch, driving ? 0 : clamp(u.pitch || 0, -0.6, 0.6), k)
    // Past an easy twist at the waist, the hips turn on the seat too.
    const twist = clamp(this.look, -1.25, 1.25),
      yaw = this.look - twist + twist * 0.18
    hips.position.copy(joints.hips)
    hips.rotation.set(0.06, yaw, 0, 'YXZ')
    chest.position.copy(joints.chest).sub(joints.hips)
    chest.rotation.set(
      (driving ? -0.03 : -0.05) + this.pitch * 0.7 - 0.06,
      this.frame.twist + this.look - yaw,
      0,
      'YXZ',
    )
    head.position.copy(joints.head).sub(joints.chest)
    head.rotation.set(this.pitch * 0.25 + 0.03, -this.frame.twist * 0.94, 0, 'YXZ')
    // Fold the rider's own chest and arms away under the camera, leaving a lap and a shirt front.
    chest.scale.setScalar(this.own ? 1e-4 : 1)
    if (this.own) chest.position.set(0, 0.2, 0.05).applyEuler(hips.rotation)
    const drop = FLOOR - (driving ? HELM[1] - joints.chest.y - wheel.at.y : y)
    for (const leg of this.legs) {
      const foot = new T.Vector3(
        leg.ankle.x * 1.1,
        leg.ankle.y + drop + (u.seat === 3 ? 0.02 : 0),
        leg.ankle.z - 0.46 - 0.03 * leg.sign,
      )
      foot.sub(hips.position).applyQuaternion(q3.copy(hips.quaternion).invert())
      foot.applyAxisAngle(T.Object3D.DEFAULT_UP, yaw * 0.8)
      this.reach(leg, foot, -0.06)
    }
    this.last = null
    this.pace = 0
  }
}
// The player's own sleeves and hands, ready to hang on a first-person weapon.
export function arms(style, tone, id) {
  const { geometry } = packs[style],
    m = new T.Mesh(geometry[holds[id] + 'Arms'], material(style, tone, false))
  m.frustumCulled = false
  return m
}
export const stance = (u) => (u.seat === 0 ? 'wheel' : holds[u.weapon])
// Everything a renderer should draw once behind the loading screen, so nothing hitches later.
export function rehearsal(scene) {
  const people = cast.map((_, style) => {
    const p = new Person(style >> 1)
    p.dress(style, 0)
    p.root.position.set(style - 1.5, 0, -4)
    const extra = ['rifle', 'pistol', 'wheel'].flatMap((s) =>
      [s, s + 'Far'].map((name) => {
        const m = new T.SkinnedMesh(packs[style].geometry[name], p.surface)
        m.bind(p.skeleton, new T.Matrix4())
        return m
      }),
    )
    p.root.add(...extra)
    p.hold('rifle')
    p.show({ weapon: 0 })
    p.far.layers.enable(0)
    p.root.traverse((o) => {
      o.frustumCulled = false
      o.visible = true
    })
    scene.add(p.root)
    return p
  })
  const clear = () => {
    for (const p of people) {
      scene.remove(p.root)
      p.skeleton.dispose()
    }
  }
  return { people, clear }
}
assetTasks.push(Promise.all(cast.map((_, style) => load(style))))
