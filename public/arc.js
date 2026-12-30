import * as T from './three.module.js'
import { gadget, area } from './rules.js'
import { rayWall } from './world.js'
import { launch, flight, atHand } from './ballistics.js'
import { veil } from './materials.js'

// Lines up a throw: a line from the hand along the path the gadget will take, bounces included, and a marker
// where it lands or goes off, drawn to the size of its effect. The marker stays up while the gadget is in the air.
const POINTS = 260,
  HAND = 0.5 // Seconds of flight over which the line leaves the hand and joins the true path.
const vec = (...a) => new T.Vector3(...a)
const lineVertex = `
  attribute vec3 trail;
  varying vec3 v;
  void main(){ v=trail;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }
`
const lineFragment = `
  varying vec3 v;
  uniform vec3 ink;
  uniform float clock,power;
  void main(){
    float across=abs(v.y),core=1.-smoothstep(.34,.52,across);
    // Pulses of light run along the line the way the gadget will go. A dark edge keeps it clear of pale walls.
    float pulse=pow(.5+.5*cos((v.x-clock*13.)*.72),6.);
    vec3 c=mix(vec3(.012),mix(ink*.8,vec3(1.8),.06+.8*pulse*(1.-across)),core);
    gl_FragColor=vec4(c,mix(.42*(1.-across),.94,core)*v.z*power*SHOWN);
  }
`
const markVertex = `
  varying vec2 v;
  void main(){ v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
`
// A low glowing fence around the area, a faint floor inside it, and the exact spot, flat on the ground and as a
// bead that always faces the player. A gadget that goes off in the air hangs on a thread over that spot.
const parts = {
  fence: `float turn=.5+.5*cos(v.x*18.85-clock*2.1);
    a=(.95*(1.-smoothstep(.0,.13,v.y))+.42*pow(1.-v.y,2.6))*mix(.62,1.,turn);`,
  floor: `float r=length(v-.5)*2.,wave=fract(clock*.55);
    a=(.05+.1*(1.-r)+.3*(1.-wave)*exp(-pow((r-wave)*(4.+size*.5),2.)))*step(r,1.)*min(1.,.3+4.5/size);`,
  spot: `float r=length(v-.5)*2.;
    a=.95*(1.-smoothstep(.07,.11,abs(r-.84)))+.34*(1.-smoothstep(.7,.9,r));`,
  thread: `float x=abs(v.x-.5)*2.;a=(1.-x)*.75;`,
  bead: `float r=length(v-.5)*2.,ring=1.-smoothstep(.07,.13,abs(r-.62)),dot=1.-smoothstep(.2,.29,r);
    a=max(max(ring,dot),.5*(1.-smoothstep(.72,1.,r)));
    c=mix(vec3(.012),mix(ink,vec3(2.),dot*.8),max(ring,dot));`,
}
export class Arc {
  constructor(scene) {
    this.clock = { value: 0 }
    this.scene = scene
    const g = (this.geometry = new T.BufferGeometry()),
      index = []
    for (const name of ['position', 'trail'])
      g.setAttribute(
        name,
        new T.BufferAttribute(new Float32Array(POINTS * 6), 3).setUsage(T.DynamicDrawUsage),
      )
    for (let i = 0; i < POINTS - 1; i++) {
      const a = i * 2
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
    g.setIndex(index)
    this.line = this.pair(g, lineVertex, lineFragment)
    this.line.frustumCulled = false
    this.shapes = {
      fence: new T.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0),
      floor: new T.CircleGeometry(1, 72).rotateX(-Math.PI / 2),
      spot: new T.PlaneGeometry().rotateX(-Math.PI / 2),
      thread: new T.PlaneGeometry().translate(0, 0.5, 0),
      bead: new T.PlaneGeometry(),
    }
    // One marker for the throw in hand and one for each gadget already in the air.
    this.marks = Array.from({ length: 3 }, () => this.mark())
    this.blocked = false
  }
  // Whatever a wall or a tree covers still shows faintly.
  pair(geometry, vertexShader, fragmentShader, extra) {
    const root = new T.Group(),
      uniforms = {
        ink: { value: new T.Color() },
        clock: this.clock,
        power: { value: 0 },
        size: { value: 1 },
        ...extra,
      }
    for (const hidden of [false, true]) {
      const material = new T.ShaderMaterial({
        vertexShader,
        fragmentShader: `#define SHOWN ${hidden ? '.35' : '1.'}\n` + fragmentShader,
        uniforms,
        ...veil,
        side: T.DoubleSide,
        depthFunc: hidden ? T.GreaterDepth : T.LessEqualDepth,
        polygonOffset: true,
        polygonOffsetFactor: hidden ? 0 : -4,
        polygonOffsetUnits: hidden ? 0 : -4,
      })
      const mesh = new T.Mesh(geometry, material)
      mesh.renderOrder = 5
      mesh.frustumCulled = false
      root.add(mesh)
    }
    root.uniforms = uniforms
    root.visible = false
    this.scene.add(root)
    return root
  }
  mark() {
    const m = { power: 0 }
    for (const [name, body] of Object.entries(parts))
      m[name] = this.pair(
        this.shapes[name],
        markVertex,
        `varying vec2 v;uniform vec3 ink;uniform float clock,power,size;
        void main(){
          float a=0.;vec3 c=ink;
          ${body}
          gl_FragColor=vec4(c,clamp(a,0.,1.)*power*SHOWN);
        }`,
      )
    return m
  }
  // Draw every part once behind the loading screen, so the first throw has nothing left to compile.
  rehearse() {
    this.line.visible = true
    for (const m of this.marks) for (const name of Object.keys(parts)) m[name].visible = true
  }
  reset() {
    this.line.visible = false
    for (const m of this.marks) this.place(m, null, 0, 0)
  }
  // Put a marker at the end of a path, or take it away.
  place(m, end, kind, power, eye) {
    m.power = power
    for (const name of Object.keys(parts)) m[name].visible = power > 0.01
    if (power <= 0.01 || !end) return
    // A fuse that runs out in the air leaves a smaller circle on the ground below.
    const drop = rayWall(end.x, end.y, end.z, 0, -1, 0, 60),
      floor = end.y - drop,
      far = eye.distanceTo(end),
      radius = Math.sqrt(Math.max(0, area[kind] ** 2 - Math.max(0, drop - 0.8) ** 2))
    for (const name of Object.keys(parts)) {
      const o = m[name],
        u = o.uniforms
      u.ink.value.set(gadget[kind].color).multiplyScalar(1.35)
      u.power.value = power
      u.size.value = radius
      o.position.set(end.x, floor + 0.05, end.z)
    }
    m.fence.visible &&= radius > 0
    m.floor.visible &&= radius > 0
    m.fence.scale.set(radius || 1, 0.42, radius || 1)
    m.floor.scale.set(radius || 1, 1, radius || 1)
    // Both markers of the spot hold their size on screen, near or far.
    m.spot.scale.setScalar(Math.max(0.8, far * 0.085))
    m.bead.position.y = Math.max(end.y, floor + 0.16)
    m.bead.scale.setScalar(Math.max(0.2, far * 0.042))
    m.bead.lookAt(eye)
    m.thread.visible &&= drop > 0.5
    m.thread.scale.set(far * 0.0045, drop, 1)
    m.thread.rotation.y = Math.atan2(eye.x - end.x, eye.z - end.z)
  }
  draw(path, kind, yaw, eye) {
    const right = vec(Math.cos(yaw), 0, Math.sin(yaw)),
      at = path.map((p, i) => {
        const near = Math.max(0, 1 - i / 30 / HAND) ** 2
        return vec(p.x, p.y - 0.24 * near, p.z).addScaledVector(right, -0.3 * near)
      })
    // Round off the steps of the simulation, but keep every bounce sharp.
    const points = []
    for (let i = 0; i < at.length - 1 && points.length < POINTS - 3; i++) {
      const a = at[i],
        b = at[i + 1],
        prev = at[i - 1] || a,
        next = at[i + 2] || b
      points.push(a)
      const turn = (p, q, r) => q.clone().sub(p).normalize().dot(r.clone().sub(q).normalize())
      if ((i && turn(prev, a, b) < 0.96) || (at[i + 2] && turn(a, b, next) < 0.96)) continue
      points.push(new T.CatmullRomCurve3([prev, a, b, next]).getPoint(0.5))
    }
    points.push(at.at(-1))
    const { position, trail } = this.geometry.attributes,
      ahead = vec(),
      side = vec(),
      p = vec()
    let along = 0
    points.forEach((q, i) => {
      ahead.subVectors(points[i + 1] || q, points[i - 1] || q)
      side.crossVectors(ahead, p.subVectors(eye, q))
      if (side.lengthSq() < 1e-8) side.copy(right)
      side.setLength(Math.min(0.3, Math.max(0.006, eye.distanceTo(q) * 0.0068)))
      if (i) along += q.distanceTo(points[i - 1])
      const fade = Math.min(1, Math.max(0, along - 0.35) / 1.4)
      for (const s of [-1, 1]) {
        const j = i * 2 + (s > 0)
        position.setXYZ(j, q.x + side.x * s, q.y + side.y * s, q.z + side.z * s)
        trail.setXYZ(j, along, s, fade)
      }
    })
    position.needsUpdate = trail.needsUpdate = true
    this.geometry.setDrawRange(0, (points.length - 1) * 6)
    this.line.uniforms.ink.value.set(gadget[kind].color).multiplyScalar(1.35)
    this.line.uniforms.power.value = 1
    this.line.visible = true
  }
  // `hold` is the gadget being lined up, thrown from `from` along the player's view. `items` are in the air.
  // `broken` flags the library glass that is gone.
  update(t, eye, hold, from, items, walls, broken) {
    this.clock.value = t
    const throwing = hold >= 0 && from && launch(from, hold, walls)
    this.blocked = hold >= 0 && !!from && !throwing
    this.line.visible = false
    if (throwing) {
      const gone = [...broken]
      for (const pane of atHand(from, throwing, broken)) gone[pane] = 1
      const path = flight(throwing, walls, gone)
      this.draw(path, hold, from.yaw, eye)
      this.place(this.marks[0], path.at(-1), hold, 1, eye)
    } else this.place(this.marks[0], null, 0, 0)
    for (const m of this.marks.slice(1)) {
      const s = items.pop()
      if (s) this.place(m, s.path.at(-1), s.kind, 0.85, eye)
      else this.place(m, null, 0, 0)
    }
  }
}
