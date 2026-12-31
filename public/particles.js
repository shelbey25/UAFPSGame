import * as T from './three.module.js'
import { airChunk, here, insideChunk } from './interior-finishes.js'
import { breakup, sun } from './materials.js'
import { rng } from './world.js'

// Reusable GPU pools. Each event uploads starting conditions once. All motion,
// drag, rotation, animation and expansion happen in the vertex/fragment shaders.
const vertexShader = `
  attribute vec4 origin;
  attribute vec4 velocity;
  attribute vec4 tint;
  attribute vec4 params;
  uniform float clock;
  varying vec4 color;
  varying vec2 v;
  varying float seed,phase,kind;
  ${airChunk}
  ${insideChunk}
  void main(){
    float t=clock-origin.w;
    float age=t/max(.001,velocity.w);
    if(t<0.||age>=1.){ gl_Position=vec4(2.,2.,2.,1.);return; }
    phase=age;seed=params.w;kind=params.x;
    bool streak=kind<.5;
    bool vapor=kind>1.5;
    vec3 world=origin.xyz;
    vec3 vel=velocity.xyz;
    if(kind>2.5){
      float a=seed*61.+t*.33;
      float k=smoothstep(-.08,.85,t);
      world+=vel*k+vec3(sin(a),.35*cos(a*2.),cos(a*1.1))*k;
    }else{
      float drag=streak?1.6:2.8;
      world+=vel*(1.-exp(-drag*t))/drag;
      // Sparks come to rest on the ground, except down in a basement.
      if(streak)world.y=max(origin.y<0.?-9.:.042,world.y-5.*t*t);
      if(vapor)world+=vec3(sin(t*2.+seed*7.)*.27,t*.84,.1*t)*t;
    }
    vec4 view=viewMatrix*vec4(world,1.);
    float size=params.y;
    if(kind>2.5)size*=smoothstep(-.15,.93,t)*(1.+.08*sin(t*2.+seed*17.));
    else if(vapor)size*=.38+1.65*age;
    else if(!streak)size*=.44+sin(3.14159*age);
    float spin=seed*6.28+t*(seed-.5);
    vec2 axis=vec2(cos(spin),sin(spin));
    if(streak){
      axis=normalize((mat3(viewMatrix)*vel).xy+vec2(.001));
      size=max(size,.0013*-view.z);
    }
    vec2 offset=axis*position.x*(streak?params.z:size)+vec2(-axis.y,axis.x)*position.y*size;
    view.xy+=offset;
    color=tint;
    color.a*=kind>2.5?smoothstep(0.,1.,velocity.w-t):1.-age;
    if(vapor){
      // Indoors smoke only has the light of the room it hangs in. The puffs of a cloud all get the same,
      // from the middle, or the darker ones would show up whoever stands in front of them.
      bool cloud=kind>2.5;
      vec3 p=inFrame(cloud?origin.xyz+vec3(0.,1.2,0.):world);
      color.rgb*=mix(vec3(1.),min(vec3(1.),airLight(p)*.15)*(cloud?.36/color.g:1.),within(p));
    }
    gl_Position=projectionMatrix*view;
    v=uv-.5;
  }
`
const fragmentShader = `
  varying vec4 color;
  varying vec2 v;
  varying float seed,phase,kind;
  uniform sampler2D noiseTex;
  uniform float clock,thermal,reduce;
  void main(){
    float r=length(v)*2.;
    if(r>1.)discard;
    float alpha=color.a;
    vec3 light=color.rgb;
    if(kind<.5){
      alpha*=max(0.,1.-r*r)*smoothstep(.0,.25,.5+v.x);
    }else{
      vec2 uv=v*.46+vec2(seed,.13*clock);
      float n=texture2D(noiseTex,uv).r*.65+texture2D(noiseTex,uv*3.13-phase*.26).r*.35;
      float body=smoothstep(.0,.63,1.-r+(n-.55)*.88);
      if(kind<1.5){
        light*=mix(vec3(1.,1.,.86),vec3(.94,.25,.036),clamp(r*.88+phase,0.,1.));
        alpha*=body*max(.0,1.-r)*mix(1.,.19,reduce);
      }else{
        alpha*=body*mix(.64,1.1,n);
        light*=.59+.58*n+.34*v.y;
      }
    }
    gl_FragColor=vec4(light,clamp(alpha,0.,1.)*mix(1.,.012,thermal));
  }
`
// Burning fuel. One puff is born white-hot, cools through orange to embers and ends as smoke lit by the
// low sun. Premultiplied alpha lets it change from pure light to solid soot without swapping pools.
const blazeVertex = `
  attribute vec4 origin;
  attribute vec4 velocity;
  attribute vec4 tint;
  attribute vec4 params;
  uniform float clock;
  uniform vec3 sun;
  varying vec2 v;
  varying vec3 lamp,sky;
  varying float heat,soot,density,seed,age,height,tongue;
  void main(){
    float t=clock-origin.w;
    age=t/max(.001,velocity.w);
    if(t<0.||age>=1.){ gl_Position=vec4(2.,2.,2.,1.);return; }
    seed=fract(params.w);
    tongue=step(1.,params.w);
    vec3 world=origin.xyz+velocity.xyz*(1.-exp(-params.z*t))/params.z;
    // Hot gas gathers speed as it climbs, then leans with the breeze.
    world+=vec3(.55,tint.w,-.24)*t*t/(t+.55);
    world+=vec3(sin(t*1.3+seed*40.),.4*sin(t*1.7+seed*23.),cos(t*1.1+seed*31.))*.34*t/(t+.7);
    float size=params.x*(.42+.58*(1.-exp(-t*9.)))+params.y*t/(1.+t*.22);
    float spin=mix(seed*6.28+(seed-.5)*2.6*t/(1.+t),(seed-.5)*.7,tongue);
    float c=cos(spin),s=sin(spin);
    vec4 view=viewMatrix*vec4(world,1.);
    vec2 shape=position.xy*mix(vec2(1.),vec2(.78,1.7),tongue)*size;
    vec2 corner=vec2(c*shape.x-s*shape.y,s*shape.x+c*shape.y);
    view.xy+=corner;
    // Bring the light into the turning frame of the billboard.
    vec3 l=mat3(viewMatrix)*sun,u=mat3(viewMatrix)*vec3(0.,1.,0.);
    lamp=vec3(c*l.x+s*l.y,c*l.y-s*l.x,l.z);
    sky=vec3(c*u.x+s*u.y,c*u.y-s*u.x,u.z);
    height=world.y+(vec4(corner,0.,0.)*viewMatrix).y;
    heat=tint.x*exp(-t*tint.y);
    soot=tint.z;
    density=smoothstep(0.,.05+.1*tongue,age)*(1.-smoothstep(.5,1.,age));
    gl_Position=projectionMatrix*view;
    v=uv-.5;
  }
`
const blazeFragment = `
  varying vec2 v;
  varying vec3 lamp,sky;
  varying float heat,soot,density,seed,age,height,tongue;
  uniform sampler2D noiseTex;
  uniform float clock,thermal,reduce;
  float billow(vec2 p){
    return texture2D(noiseTex,p,1.6).r*.66+texture2D(noiseTex,p*2.7+.31,1.6).r*.34;
  }
  // White-hot to orange, then quickly dark. Letting dull red linger turns the smoke pink in the haze.
  vec3 fire(float glow){
    return vec3(9.4,3.6,1.05)*pow(vec3(glow),vec3(1.75,2.3,3.7))*smoothstep(.02,.34,glow);
  }
  // Licking flame: wide and white at the root, torn into points as the noise races up through it.
  void lick(){
    float up=v.y+.5;
    float n=billow(vec2(v.x*.55,v.y*.4-clock*.62)+seed*vec2(3.1,7.7));
    float wide=mix(.44,.1,up*up);
    float x=(v.x+(n-.5)*.7*up)/wide;
    float body=(1.-x*x)*smoothstep(0.,.2,up)*smoothstep(1.,.55,up)+(n-.52)*1.5*smoothstep(.0,.3,up);
    float alpha=smoothstep(.12,.5,body)*density*smoothstep(-.02,.2,height);
    if(alpha<.01)discard;
    vec3 c=fire(heat*clamp(.36+body*.56-up*.3,0.,1.1))*alpha*mix(.46,.16,reduce);
    gl_FragColor=vec4(c,alpha*.42)*mix(1.,.02,thermal);
  }
  void main(){
    if(tongue>.5){ lick();return; }
    float r=length(v)*2.;
    if(r>1.)discard;
    vec2 p=v*.34+vec2(seed*7.13,seed*3.7);
    vec2 curl=vec2(billow(p+vec2(0.,age*.09)),billow(p+vec2(.47,-age*.07)))-.5;
    float n=billow(p*1.35+curl*.42);
    float body=1.-r*r+(n-.5)*2.5;
    float alpha=smoothstep(.05+age*.5,.42+age*.62,body)*density;
    if(alpha<.004)discard;
    // Treat each puff as a lumpy ball, so one side catches the sun and the rest falls into shade.
    vec3 normal=normalize(vec3(v*2.+curl*3.4,sqrt(max(.03,1.-r*r))));
    float lit=max(0.,dot(normal,lamp)*.74+.26);
    vec3 smoke=soot*(vec3(.34,.38,.48)*(.6+.4*dot(normal,sky))+vec3(3.1,1.78,.92)*lit*lit*(.4+1.1*n));
    // The outside of a fireball chokes first. Hot gas keeps showing through the gaps.
    float glow=heat*clamp(.16+body*.58+(n-.5)*2.6,0.,1.3);
    alpha*=smoothstep(-.05,.5,height);
    vec3 c=smoke*alpha*(1.-clamp(glow,0.,.9))+fire(glow)*alpha*mix(1.,.3,reduce);
    gl_FragColor=vec4(c,alpha*(1.-.4*clamp(glow-.6,0.,1.)))*mix(1.,.02,thermal);
  }
`
const STILL = new T.Vector3()
class Pool {
  constructor(scene, count, additive, uniforms, blaze) {
    this.cap = count
    this.next = 0
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
    g.instanceCount = count
    for (const k of ['origin', 'velocity', 'tint', 'params']) {
      const a = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
      a.setUsage(T.DynamicDrawUsage)
      g.setAttribute(k, a)
    }
    this.geometry = g
    const m = new T.ShaderMaterial({
      vertexShader: blaze ? blazeVertex : vertexShader,
      fragmentShader: blaze ? blazeFragment : fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: !!blaze,
      blending: additive ? T.AdditiveBlending : T.CustomBlending,
      blendSrc: blaze ? T.OneFactor : T.SrcAlphaFactor,
      // An alpha of two tells the camera that smoke has its light already, whatever is behind it.
      blendSrcAlpha: T.ConstantAlphaFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
      blendAlpha: 2,
    })
    const mesh = (this.mesh = new T.Mesh(g, m))
    this.bounds = new T.Box3()
    this.blaze = blaze
    mesh.frustumCulled = false
    mesh.renderOrder = additive ? 4 : 3
    scene.add(mesh)
  }
  put(p, t, v, life, color, opacity, kind, size, stretch, seed) {
    const a = this.geometry.attributes,
      i = this.next++ % this.cap
    // Keep the shader simulation intact, including particles that may drift
    // into view. Bound the whole burst by its travel and maximum sprite size.
    const speed = Math.hypot(v.x, v.y, v.z)
    const reach = this.blaze
      ? speed * Math.min(life, 1 / stretch) +
        (Math.abs(opacity) + 1) * life +
        kind +
        Math.abs(size) * life +
        1
      : kind === 3
        ? speed + size + 2
        : speed * life + 5 * life * life + 2 * size + stretch + 1
    this.bounds.expandByPoint(p)
    this.radius = Math.max(this.radius, reach)
    this.until = Math.max(this.until, t + life)
    this.geometry.instanceCount = Math.min(this.cap, this.next)
    a.origin.setXYZW(i, p.x, p.y, p.z, t)
    a.velocity.setXYZW(i, v.x, v.y, v.z, life)
    a.tint.setXYZW(i, ...color, opacity)
    a.params.setXYZW(i, kind, size, stretch, seed)
    a.origin.needsUpdate = a.velocity.needsUpdate = a.tint.needsUpdate = a.params.needsUpdate = true
  }
  show(t, frustum) {
    if (t >= this.until) {
      this.clear()
      return
    }
    this.mesh.visible = frustum.intersectsBox(this.volume.copy(this.bounds).expandByScalar(this.radius))
  }
  volume = new T.Box3()
  clear() {
    this.mesh.visible = false
    this.bounds.makeEmpty()
    this.radius = this.next = this.until = 0
    this.geometry.instanceCount = 0
  }
}
export class Particles {
  constructor(scene) {
    const uniforms = (this.uniforms = {
      ...here,
      clock: { value: 0 },
      noiseTex: { value: breakup },
      thermal: { value: 0 },
      reduce: { value: 0 },
      sun: { value: sun },
    })
    this.fire = new Pool(scene, 1536, true, uniforms)
    this.dust = new Pool(scene, 480, false, uniforms)
    this.gas = new Pool(scene, 16 * 22, false, uniforms)
    this.fuel = new Pool(scene, 1100, false, uniforms, true)
    this.blast = new T.PointLight(0xff9b40, 0, 11, 1.8)
    scene.add(this.blast)
    this.reset()
  }
  reset() {
    this.fire.clear()
    this.dust.clear()
    this.gas.clear()
    this.fuel.clear()
    this.cloudIds = ''
    this.blast.intensity = 0
    this.decay = 11
  }
  // Heat 1 is flame. `cool` sets how fast it turns to smoke and `soot` how pale that smoke is.
  puff(p, t, v, life, { heat = 0, cool = 2, soot = 0.07, rise = 1.6, size = 1, grow = 0.5, drag = 2.6 }) {
    this.fuel.put(p, t, v, life, [heat, cool, soot], rise, size, grow, drag, Math.random() * 0.999)
  }
  flame(p, t, v, life, size, heat = 1) {
    this.fuel.put(p, t, v, life, [heat, 0.9, 0], 1.7, size, -0.1, 2.6, 1 + Math.random() * 0.999)
  }
  // Burst of light, gone in a few frames.
  flash(p, t, size, life) {
    this.puff(p, t, STILL, life, { heat: 1.9, cool: 1, soot: 0, rise: 0, size, grow: 0 })
  }
  flare(p, power, distance, decay) {
    this.blast.position.copy(p)
    this.blast.position.y += 0.8
    this.blast.intensity = power
    this.blast.distance = distance
    this.decay = decay
  }
  // A burning wreck lights its surroundings unless something brighter is going off.
  glow(p, power) {
    if (this.blast.intensity < power) this.flare(p, power, 15, 11)
  }
  spark(p, t, v, life, width, length, color = [8, 2.75, 0.34]) {
    this.fire.put(p, t, v, life, color, 1, 0, width, length, Math.random())
  }
  // Explosive round: a fist of flame, a few hot fragments and a wisp of smoke.
  pop(p, along, t) {
    const { random } = Math,
      fling = (power) => new T.Vector3().randomDirection().multiplyScalar(power * (0.35 + random()))
    if (this.blast.intensity < 26) {
      this.flare(p, 26, 6, 15)
      // Hold the light off the surface, so it washes over the wall instead of burning a spot into it.
      this.blast.position.copy(p).addScaledVector(along, -0.7)
    }
    for (let i = 0; i < 9; i++) {
      const life = 0.1 + random() * 0.2,
        size = 0.3 + random() * 0.45
      this.fire.put(p, t, fling(4.4), life, [10, 5.2, 1.6], 1, 1, size, 0, random())
    }
    for (let i = 0; i < 13; i++)
      this.spark(p, t, fling(11), 0.15 + random() * 0.28, 0.013, 0.08 + random() * 0.17)
    for (let i = 0; i < 4; i++) {
      const life = 0.5 + random() * 0.4,
        size = 0.5 + random() * 0.4
      this.dust.put(p, t, fling(2.4), life, [0.17, 0.15, 0.13], 0.62, 2, size, 0, random())
    }
  }
  // A shot under a roof lights up the room around it.
  muzzle(p) {
    if (this.blast.intensity < 13) this.flare(p, 13, 13, 24)
  }
  // Light that was shot out: a blue-white crackle, then sparks raining from the wires.
  zap(p, t) {
    const { random } = Math
    if (this.blast.intensity < 9) this.flare(p, 9, 7, 16)
    for (let i = 0; i < 18; i++) {
      const v = new T.Vector3((random() - 0.5) * 4.4, random() * 1.6 - 1.1, (random() - 0.5) * 4.4),
        blue = i % 3 === 0
      this.spark(
        p,
        t,
        v,
        0.22 + random() * 0.55,
        0.009,
        0.04 + random() * 0.1,
        blue ? [4, 6, 10] : [8, 5, 1.8],
      )
    }
    for (let i = 0; i < 3; i++) {
      const v = new T.Vector3(random() - 0.5, -random() * 0.4, random() - 0.5)
      this.dust.put(
        p,
        t,
        v,
        0.6 + random() * 0.5,
        [0.62, 0.62, 0.6],
        0.3,
        2,
        0.4 + random() * 0.3,
        0,
        random(),
      )
    }
  }
  // Knockback round: a ring of air punched out around the impact, carried along by the shove.
  gust(p, along, t) {
    const { random } = Math,
      side = new T.Vector3(-along.z, 0, along.x).normalize()
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        life = 0.24 + random() * 0.1,
        size = 0.26 + random() * 0.2
      const v = new T.Vector3(0, Math.sin(a), 0)
        .addScaledVector(side, Math.cos(a))
        .multiplyScalar(5.4 + random())
        .addScaledVector(along, 1.5)
      this.dust.put(p, t, v, life, [0.8, 0.86, 1], 0.55, 2, size, 0, random())
    }
  }
  // `carry` is the speed of the vehicle it happens on, so a flash stays with the muzzle.
  emit(p, kind, t, carry = STILL) {
    const burst = kind === 'blast',
      impact = kind === 'hit',
      flash = kind === 'muzzle'
    const random = Math.random,
      velocity = () => {
        const a = random() * 6.28,
          r = random()
        return new T.Vector3(Math.cos(a) * r, random() * 1.45 - 0.22, Math.sin(a) * r)
      }
    if (burst) this.flare(p, 112, 11, 11)
    for (let i = 0; i < (burst ? 76 : impact ? 10 : 3); i++) {
      const v = velocity()
        .multiplyScalar((burst ? 18 : impact ? 8 : 3) * (0.28 + random()))
        .add(carry)
      this.fire.put(
        p,
        t,
        v,
        (0.2 + random()) * (burst ? 0.91 : impact ? 0.37 : 0.12),
        [8, 2.75, 0.34],
        1,
        0,
        burst ? 0.037 : 0.012,
        burst ? 0.13 + random() * 0.39 : 0.038 + random() * 0.104,
        random(),
      )
    }
    for (let i = 0; i < (burst ? 19 : flash ? 2 : 1); i++) {
      this.fire.put(
        p,
        t,
        velocity()
          .multiplyScalar(burst ? 7 : 0.8)
          .add(carry),
        burst ? 0.24 + random() * 0.32 : 0.096,
        [10, 6, 2.1],
        1,
        1,
        burst ? 1.9 + random() * 1.5 : flash ? 0.29 : 0.2,
        0,
        random(),
      )
    }
    for (let i = 0; i < (burst ? 21 : impact ? 5 : 2); i++) {
      this.dust.put(
        p,
        t,
        velocity()
          .multiplyScalar(burst ? 9 : 1.6)
          .addScaledVector(carry, 0.3),
        burst ? 1.4 + random() * 0.76 : 0.43 + random() * 0.35,
        burst ? [0.23, 0.195, 0.162] : [0.52, 0.45, 0.39],
        burst ? 0.65 : flash ? 0.19 : 0.5,
        2,
        burst ? 1.3 + random() * 1.2 : flash ? 0.29 : 0.46,
        0,
        random(),
      )
    }
  }
  update(s, t, thermal, reduce, dt, sight) {
    this.uniforms.clock.value = t
    this.uniforms.thermal.value = +thermal
    this.uniforms.reduce.value = reduce ? 1 : 0
    this.blast.intensity *= reduce ? 0.05 : Math.exp(-dt * this.decay)
    const clouds = s.items.filter((m) => m.active && [0, 11].includes(m.kind))
    const ids = clouds.map((m) => m.id).join(',')
    if (ids !== this.cloudIds) this.clouds(clouds, ids, t)
    for (const pool of [this.fire, this.dust, this.gas, this.fuel]) pool.show(t, sight.frustum)
  }
  clouds(clouds, ids, t) {
    this.gas.clear()
    this.cloudIds = ids
    for (const m of clouds) {
      const gas = m.kind === 11,
        rand = rng(m.id + 781),
        life = gas ? 8 : 11
      for (let i = 0; i < 22; i++) {
        const a = rand() * 6.28,
          r = rand() * 4.58,
          x = r * Math.cos(a),
          z = r * Math.sin(a)
        const v = new T.Vector3(x, 0.4 + rand() * 2.66, z)
        const brightness = 0.21 + rand() * 0.28
        this.gas.put(
          m,
          t - (life - m.time),
          v,
          life,
          gas ? [0.32, 0.42, 0.108] : [brightness * 1.12, brightness, brightness * 0.96],
          gas ? 0.46 : 1.35,
          3,
          5.6 + rand() * 3,
          0,
          rand(),
        )
      }
    }
  }
}
