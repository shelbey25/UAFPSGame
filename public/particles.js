import * as T from './three.module.js'
import { breakup } from './materials.js'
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
      if(streak)world.y=max(.042,world.y-5.*t*t);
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
class Pool {
  constructor(scene, count, additive, uniforms) {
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
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
    })
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false
    mesh.renderOrder = additive ? 4 : 3
    scene.add(mesh)
  }
  put(p, t, v, life, color, opacity, kind, size, stretch, seed) {
    const a = this.geometry.attributes,
      i = this.next++ % this.cap
    a.origin.setXYZW(i, p.x, p.y, p.z, t)
    a.velocity.setXYZW(i, v.x, v.y, v.z, life)
    a.tint.setXYZW(i, ...color, opacity)
    a.params.setXYZW(i, kind, size, stretch, seed)
    a.origin.needsUpdate = a.velocity.needsUpdate = a.tint.needsUpdate = a.params.needsUpdate = true
  }
  clear() {
    this.geometry.attributes.velocity.array.fill(0)
    this.geometry.attributes.velocity.needsUpdate = true
    this.next = 0
  }
}
export class Particles {
  constructor(scene) {
    const uniforms = (this.uniforms = {
      clock: { value: 0 },
      noiseTex: { value: breakup },
      thermal: { value: 0 },
      reduce: { value: 0 },
    })
    this.fire = new Pool(scene, 1536, true, uniforms)
    this.dust = new Pool(scene, 480, false, uniforms)
    this.gas = new Pool(scene, 16 * 22, false, uniforms)
    this.blast = new T.PointLight(0xff9b40, 0, 11, 1.8)
    scene.add(this.blast)
    this.reset()
  }
  reset() {
    this.fire.clear()
    this.dust.clear()
    this.gas.clear()
    this.cloudIds = ''
    this.blast.intensity = 0
  }
  emit(p, kind, t) {
    const burst = kind === 'blast',
      impact = kind === 'hit',
      flash = kind === 'muzzle'
    const random = Math.random,
      velocity = () => {
        const a = random() * 6.28,
          r = random()
        return new T.Vector3(Math.cos(a) * r, random() * 1.45 - 0.22, Math.sin(a) * r)
      }
    if (burst) {
      this.blast.position.copy(p)
      this.blast.position.y += 0.45
      this.blast.intensity = 112
    }
    for (let i = 0; i < (burst ? 76 : impact ? 10 : 3); i++) {
      const v = velocity().multiplyScalar((burst ? 18 : impact ? 8 : 3) * (0.28 + random()))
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
        velocity().multiplyScalar(burst ? 7 : 0.8),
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
        velocity().multiplyScalar(burst ? 9 : 1.6),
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
  update(s, t, thermal, reduce, dt) {
    this.uniforms.clock.value = t
    this.uniforms.thermal.value = +thermal
    this.uniforms.reduce.value = reduce ? 1 : 0
    this.blast.intensity *= reduce ? 0.05 : Math.exp(-dt * 11)
    const clouds = s.items.filter((m) => m.active && [0, 11].includes(m.kind))
    const ids = clouds.map((m) => m.id).join(',')
    if (ids === this.cloudIds) return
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
