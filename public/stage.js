// The turntable on the menu pages: one character at a time in evening light.
import * as T from './three.module.js'
import { Person, load, outdoors, holds } from './characters.js'

const { lerp, clamp, damp } = T.MathUtils
const glow = [0xff2c48, 0x3fb2ff],
  FACE = 144
// Soft light from all around: a low warm sun, a cool sky and a dim lawn.
function dusk() {
  const scene = new T.Scene()
  scene.add(
    new T.Mesh(
      new T.SphereGeometry(10, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader:
          'varying vec3 at; void main(){ at=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 at;
          void main(){
            vec3 d=normalize(at);
            float warm=pow(max(0.,dot(d,normalize(vec3(-.7,.32,-.64)))),4.);
            vec3 sky=mix(vec3(.5,.42,.4),vec3(.24,.34,.56),smoothstep(0.,.7,d.y))+vec3(3.4,2.,1.05)*warm;
            gl_FragColor=vec4(mix(vec3(.1,.085,.07),sky,smoothstep(-.09,.07,d.y)),1.);
          }`,
      }),
    ),
  )
  return scene
}
export class Stage {
  constructor() {
    const canvas = (this.canvas = document.createElement('canvas')),
      r = (this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })),
      scene = (this.scene = new T.Scene())
    canvas.setAttribute('role', 'img')
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.02
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFSoftShadowMap
    const pmrem = new T.PMREMGenerator(r)
    scene.environment = pmrem.fromScene(dusk(), 0.02).texture
    scene.environmentIntensity = 0.9
    pmrem.dispose()
    const key = new T.DirectionalLight(0xffd3a1, 3.1)
    key.position.set(-2.4, 3.1, -3.4)
    key.target.position.set(0, 0.95, 0)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 9 })
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.012
    key.shadow.radius = 3
    this.rim = new T.DirectionalLight(glow[0], 3.4)
    this.rim.position.set(2.6, 1.7, 2.7)
    scene.add(key, key.target, this.rim)
    const floor = new T.Mesh(new T.PlaneGeometry(4, 4), new T.ShadowMaterial({ opacity: 0.34 }))
    floor.receiveShadow = true
    this.ring = new T.Mesh(
      new T.PlaneGeometry(2.6, 2.6),
      new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color() } },
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 at; void main(){ at=(uv-.5)*2.6; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 at; uniform vec3 tint;
          void main(){
            float r=length(at), line=smoothstep(.014,.004,abs(r-.56)), light=.42*exp(-r*r*3.)*smoothstep(1.2,.45,r);
            float a=min(1.,line+light+.55*exp(-r*r*17.));
            gl_FragColor=vec4(tint*(line+light)/max(a,.001),a);
          }`,
      }),
    )
    floor.rotation.x = this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = -0.002
    scene.add(this.ring, floor)
    this.camera = new T.PerspectiveCamera(24, 1, 0.1, 20)
    this.people = []
    this.faces = new Map()
    this.turn = this.push = this.near = this.close = this.time = this.rest = 0
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.size = new ResizeObserver(() => this.resize())
    this.size.observe(canvas)
    this.controls()
  }
  // Drag to turn, scroll to look closer.
  controls() {
    const c = this.canvas
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      this.held = true
    }
    c.onpointermove = (e) => {
      if (!this.held) return
      this.push = -e.movementX * 0.011
      this.turn += this.push
      this.rest = 0
    }
    c.onpointerup = c.onpointercancel = () => (this.held = false)
    c.onwheel = (e) => {
      e.preventDefault()
      this.close = clamp(this.close - e.deltaY * 0.0016, 0, 1)
    }
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.r.setSize(w, h, false)
    this.camera.aspect = w / h
    if (this.person) this.draw()
  }
  dress(style, tone, weapon) {
    const side = style >> 1
    let person = this.people[side]
    if (!person) {
      person = this.people[side] = new Person(side)
      person.root.traverse((o) => (o.castShadow = o.isMesh))
      this.scene.add(person.root)
    }
    for (const p of this.people) if (p) p.root.visible = p === person
    person.dress(style, tone)
    person.hold(holds[weapon])
    person.show({ weapon })
    this.rim.color.set(glow[side])
    this.ring.material.uniforms.tint.value.set(glow[side])
    return person
  }
  // Put a character on the stand inside `slot`.
  async show(slot, { style, tone, weapon, label }) {
    const wanted = (this.wanted = {})
    slot.append(this.canvas)
    this.canvas.setAttribute('aria-label', label)
    if (this.person) this.resize()
    await load(style)
    if (wanted !== this.wanted || !slot.isConnected) return
    // Someone new swings around to face you.
    if (style !== this.style && !this.still) this.push = this.person ? 0.09 : 0
    this.style = style
    this.person = this.dress(style, tone, weapon)
    this.canvas.classList.add('on')
    this.resize()
    this.look = [style, tone, weapon]
    if (!this.running) {
      this.running = true
      this.last = performance.now()
      requestAnimationFrame((t) => this.frame(t))
    }
  }
  stop() {
    this.wanted = null
    this.running = false
    this.r.setSize(1, 1, false)
  }
  frame(now) {
    if (!this.running) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.time += dt
    this.rest += dt
    if (!this.held) {
      this.turn += this.push
      this.push = damp(this.push, 0, 5, dt)
      // Left alone, the stand drifts back to the front.
      if (this.rest > 2.5) this.turn = damp(Math.atan2(Math.sin(this.turn), Math.cos(this.turn)), 0, 1.6, dt)
    }
    this.near = damp(this.near, this.close, 7, dt)
    this.person.walk({ speed: 0 }, dt, this.time)
    this.draw()
    requestAnimationFrame((t) => this.frame(t))
  }
  draw() {
    const { camera, person } = this,
      sway = this.still ? 0 : Math.sin(this.time * 0.45) * 0.2,
      n = this.near,
      // Fit both the height of a person and the reach of their weapon.
      far = Math.max(2.2, 1.55 / camera.aspect) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    person.root.rotation.y = this.turn + sway - 0.3
    camera.position.set(0, lerp(1.22, person.pack.eye, n), -lerp(far, 1.35, n))
    camera.lookAt(0, lerp(0.87, person.pack.eye - 0.03, n), 0)
    camera.updateProjectionMatrix()
    this.canvas.style.setProperty('--near', n.toFixed(2))
    this.render()
  }
  render() {
    outdoors.value = 0
    this.r.render(this.scene, this.camera)
    outdoors.value = 1
  }
  // A small picture of someone's face, for the buttons.
  async face(style, tone) {
    const key = style + '/' + tone
    await load(style)
    if (!this.faces.has(key)) {
      const { r, camera, canvas } = this,
        size = new T.Vector2(),
        ratio = r.getPixelRatio(),
        { fov, aspect } = camera,
        out = document.createElement('canvas'),
        person = this.dress(style, tone, 0)
      r.getSize(size)
      r.setPixelRatio(1)
      r.setSize(FACE, FACE, false)
      person.walk({ speed: 0 }, 1, 0)
      person.root.rotation.y = -0.38
      camera.fov = 19
      camera.aspect = 1
      camera.position.set(0, person.pack.eye + 0.02, -1.24)
      camera.lookAt(0, person.pack.eye + 0.005, -0.03)
      camera.updateProjectionMatrix()
      this.render()
      out.width = out.height = FACE
      out.getContext('2d').drawImage(canvas, 0, 0)
      this.faces.set(key, out.toDataURL())
      r.setPixelRatio(ratio)
      r.setSize(size.x, size.y, false)
      Object.assign(camera, { fov, aspect })
      if (this.look && this.running) {
        this.dress(...this.look)
        this.draw()
      }
    }
    return this.faces.get(key)
  }
}
