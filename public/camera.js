import * as T from './three.module.js'
import { airChunk, here, insideChunk } from './interior-finishes.js'
import { breakup } from './materials.js'
import { Xray } from './xray.js'

// How near and far the camera that looks at people from the sun can see
const NEAR = 0.2,
  FAR = 149
const vertexShader = `
  varying vec2 screen;
  void main(){ screen=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const common = `
  #include <packing>
  varying vec2 screen;
  uniform mat4 inverseVP, shadowVP;
  uniform sampler2D frame, zBuffer, occlusion;
  uniform vec3 eye, sun;
  uniform vec2 pixel;
  vec3 reconstruct(vec2 uv,float depth){
    vec4 p=inverseVP*vec4(uv*2.-1.,depth*2.-1.,1.);
    return p.xyz/p.w;
  }
  float visibility(vec3 coord){
    if(any(lessThan(coord,vec3(0.)))||any(greaterThan(coord,vec3(1.))))return .88;
    float z=unpackRGBAToDepth(texture2D(occlusion,coord.xy));
    return step(coord.z-.00013,z);
  }
`
// People, weapons and gadgets are lit for the open air. Inside a building that is open on every floor they only get
// the light of the room they are in. Its own surfaces write an alpha of two, because they have taken that light already.
const indoor =
  common +
  airChunk +
  insideChunk +
  `
  void main(){
    vec4 c=texture2D(frame,screen);
    float depth=texture2D(zBuffer,screen).r, bare=1.-clamp(c.a-1.,0.,1.);
    if(bare>.01&&depth<.999998){
      vec3 p=inFrame(reconstruct(screen,depth));
      float room=within(p)*bare;
      // Flashes, tracers and screens shine by themselves.
      room*=1.-smoothstep(1.4,3.,max(c.r,max(c.g,c.b)));
      if(room>0.)c.rgb*=mix(vec3(1.),min(vec3(1.),airLight(p)*.15),room);
    }
    gl_FragColor=c;
  }
`
// Quarter-area scattering buffer. March in light space through the cached
// building / foliage shadow map, with denser aerosol near the ground.
const volume =
  common +
  `
  uniform sampler2D noiseTex;
  uniform float time, fog, lightSteps;
  uniform vec4 entry;
  uniform vec3 jamb;
  float shaft(vec3 p) {
    vec2 rel=p.xz-entry.xy;
    float z=dot(rel,entry.zw), h=p.y-jamb.x;
    float cosine=dot(sun.xz,entry.zw);
    if(cosine<.06 || z>0. || -z>jamb.z || h<0. || h>3.45)return 0.;
    vec2 right=vec2(entry.w,-entry.z);
    float x=dot(rel,right);
    if(abs(x)>jamb.y)return 0.;
    vec3 hit=p-z*sun/cosine;
    float edge=abs(dot(hit.xz-entry.xy,right));
    float v=hit.y-jamb.x;
    float aperture=(1.-smoothstep(jamb.y-.12,jamb.y,edge))*(1.-smoothstep(3.06,3.19,v));
    return aperture*mix(.31,1.,smoothstep(2.39,2.64,v))*(.36+.64*cosine);
  }
  #define v screen
  void main(){
    float depth=texture2D(zBuffer,v).r;
    vec3 delta=reconstruct(v,depth)-eye;
    float dist=length(delta);
    vec3 ray=delta/max(.001,dist);
    float reach=min(dist,260.);
    if(depth>.999998)reach=92.;
    vec3 stepSize=ray*(reach/lightSteps);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 p=eye+stepSize*jitter;
    vec3 lightPos=(shadowVP*vec4(p,1.)).xyz;
    vec3 lightStep=(shadowVP*vec4(stepSize,0.)).xyz;
    float lit=0.,air=0.;
    for(int j=0;j<40;j++){ if(float(j)>=lightSteps)break;
      float n=texture2D(noiseTex,p.xz*.019+time*vec2(.0021,.0007)).r;
      float density=(.28+.72*exp(-max(0.,p.y)*.118))*(.25+1.47*n);
      density*=.97+.21*sin(dot(p,vec3(.13,.23,.01))+.42*time)*cos(p.z*.14-time*.28);
      lit+=density*visibility(lightPos);
      air+=density;
      lightPos+=lightStep;p+=stepSize;
    }
    float mu=dot(ray,sun);
    float rayleigh=.75*(1.+mu*mu);
    float mie=.55/pow(1.49-1.40*mu,1.5);
    float optical=air*reach/lightSteps*.00214*fog;
    float trans=exp(-optical);
    vec3 tint=vec3(.20,.26,.36)*rayleigh;
    tint+=vec3(1.,.55,.185)*(lit/max(.01,air))*(.48+.31*mie+2.98*pow(max(mu,0.),70.));
    vec3 scattered=tint*(1.-trans);
    if(jamb.y>0.){
      float path=min(dist,15.);
      float dy=path/16.;
      float sum=0.;
      for(int j=0;j<16;j++){
        vec3 a=eye+ray*(float(j)+jitter)*dy;
        sum+=shaft(a)*(.36+texture2D(noiseTex,a.xy*.42+time*.011).r);
      }
      scattered+=vec3(1.,.55,.21)*sum*dy*.115*(.58+.08*mie)*fog;
    }
    // Low-pass the very bright sources before combining with the atmosphere.
    vec3 bloom=vec3(0.);
    for(int i=0;i<8;i++){
      float a=float(i)*2.39996;
      vec3 col=texture2D(frame,v+pixel*vec2(cos(a),sin(a))*(1.+float(i)*1.75)).rgb;
      bloom+=clamp(col-1.22,0.,7.);
    }
    gl_FragColor=vec4(scattered+bloom*.009,trans);
  }
`

const finish =
  common +
  airChunk +
  insideChunk +
  `
  uniform sampler2D haze, weapon, actorDepth, radiance, meter, marked;
  uniform float barrel, bloom, clarity, outline;
  vec2 v;
  // A camera sensor picks up a halo at several scales around bright sources.
  vec3 halation(vec2 uv,float scale) {
    vec2 delta=pixel*exp2(scale)*1.1;
    vec3 col=textureLod(radiance,uv,scale).rgb*4.;
    col+=textureLod(radiance,uv+delta,scale).rgb;
    col+=textureLod(radiance,uv-delta,scale).rgb;
    col+=textureLod(radiance,uv+vec2(delta.x,-delta.y),scale).rgb;
    col+=textureLod(radiance,uv-vec2(delta.x,-delta.y),scale).rgb;
    return col*.125;
  }
  uniform bool showWeapon;
  uniform vec3 flare, front;
  uniform vec4 shock;
  uniform float fringe, heat, blur, grain;
  uniform mat4 previousVP, actorVP, ride;
  vec3 grade(vec3 c){
    // Work in linear light before applying ACES. Cool the toe and retain gold in the shoulder.
    float lum=dot(c,vec3(.2126,.7152,.0722));
    vec3 tint=mix(vec3(.95,1.,1.07),vec3(1.054,.992,.927),smoothstep(.01,.98,lum));
    vec3 graded=mix(vec3(lum),c,1.046)*tint;
    return max(vec3(.0),graded+vec3(.002,.003,.005)*(1.-smoothstep(.0,.14,lum)));
  }
  // The step from one whole pixel to the next on the same surface, which is the side where the depth changes less.
  // The lens reads some pixels twice and skips others, so neighbors on the screen would not do.
  vec3 across(vec2 at,float z,vec2 way){
    float a=texture2D(zBuffer,at+way).r,b=texture2D(zBuffer,at-way).r;
    vec3 here=reconstruct(at,z);
    return abs(a-z)<abs(b-z)?reconstruct(at+way,a)-here:here-reconstruct(at-way,b);
  }
  float shadows(vec3 world){
    // Look up from just off the surface, so pale panels at a grazing angle do not shadow themselves.
    vec2 at=(floor(v/pixel)+.5)*pixel;
    float d=texture2D(zBuffer,at).r;
    vec3 face=normalize(cross(across(at,d,vec2(pixel.x,0.)),across(at,d,vec2(0.,pixel.y))));
    face*=sign(dot(face,eye-world));
    vec3 lifted=world+face*.11;
    vec3 p=(actorVP*vec4(lifted,1.)).xyz*.5+.5;
    if(any(lessThan(p,vec3(.002)))||any(greaterThan(p,vec3(.998))))return 1.;
    // Weight four comparisons by distance for an even edge instead of steps.
    vec2 cell=p.xy*2048.-.5,f=fract(cell);
    float shadow=0.,first=1.;
    for(int i=0;i<4;i++){
      vec2 corner=vec2(i%2,i/2);
      vec2 w=mix(1.-f,f,corner);
      float z=texture2D(actorDepth,(floor(cell)+corner+.5)/2048.).r;
      shadow+=w.x*w.y*step(z+.0013,p.z);
      first=min(first,z);
    }
    if(shadow<=0.)return 1.;
    float direct=visibility((shadowVP*vec4(world,1.)).xyz);
    // Even in the shade people darken the ground a little, or they would seem to float.
    float shade=.184;
    // Nobody in such a building may show on the outside of its walls, not even the end of a gun held against one.
    if(within(inFrame(lifted+sun*(p.z-first)*${(FAR - NEAR).toFixed(1)}),.4)>0.){
      shade=0.;
      direct*=step(0.,dot(face,sun));
    }
    // People mark the side that faces away from the sun, which is dark already. Rooms only have shadows where
    // the sun falls in through a window.
    float mark=texture2D(frame,v).a;
    return 1.-shadow*min(1.,mark)*mix(shade+.5*direct,.8*direct,step(1.5,mark));
  }
  // Paired horizon taps cancel the local slope on flat ground.
  float contact(vec3 pos){
    float reach=distance(pos,eye);
    if(reach>60.)return 1.;
    float curvature=0.;
    float radius=clamp(.22/(reach*pixel.y),2.,19.);
    for(int i=0;i<5;i++){
      vec2 off=pixel*vec2(cos(float(i)*1.883),sin(float(i)*1.883))*(radius*(.28+.17*float(i)));
      float da=texture2D(zBuffer,v-off).r,db=texture2D(zBuffer,v+off).r;
      vec3 a=reconstruct(v-off,da)-pos;
      vec3 b=reconstruct(v+off,db)-pos;
      float angle=max(0.,1.+dot(normalize(a),normalize(b))-.096);
      float infacing=step(.0,dot(a+b,eye-pos));
      float falloff=1.-smoothstep(.35,1.65,max(length(a),length(b)));
      curvature+=angle*infacing*falloff;
    }
    return clamp(1.-curvature*.135,.56,1.);
  }
  float edgeLuma(vec3 c){
    return sqrt(max(.0,dot(c,vec3(.299,.587,.114))));
  }
  // Detect contrast in perceptual light and smooth parallel to the edge.
  vec3 antialias(vec3 c){
    vec2 h=.55*pixel;
    float a=edgeLuma(texture2D(frame,v-h).rgb);
    float b=edgeLuma(texture2D(frame,v+vec2(h.x,-h.y)).rgb);
    float d=edgeLuma(texture2D(frame,v+vec2(-h.x,h.y)).rgb);
    float e=edgeLuma(texture2D(frame,v+h).rgb);
    float m=edgeLuma(c);
    float low=min(m,min(min(a,b),min(d,e)));
    float high=max(m,max(max(a,b),max(d,e)));
    if(high-low<max(.035,.136*high))return c;
    vec2 tangent=vec2((a+b)-(d+e),(b+e)-(a+d));
    tangent/=min(abs(tangent.x),abs(tangent.y))+.03125*(a+b+d+e)+.01;
    vec2 axis=clamp(tangent,vec2(-6.),vec2(6.))*pixel;
    vec3 inner=.5*(texture2D(frame,v-axis/6.).rgb+texture2D(frame,v+axis/6.).rgb);
    vec3 wide=.5*inner+.25*(texture2D(frame,v-axis*.5).rgb+texture2D(frame,v+axis*.5).rgb);
    float l=edgeLuma(wide);
    return mix(c,l<low||l>high?inner:wide,.84);
  }
  vec3 sampleScene(vec3 pos,float depth){
    vec3 c=texture2D(frame,v).rgb;
    if(blur>0.){
      vec4 prev=previousVP*vec4(pos,1.);
      vec2 flow=(v-(prev.xy/max(prev.w,.001)*.5+.5))*blur;
      flow*=min(1.,.019/max(length(flow),.00001));
      // What you ride moves along with the camera, so it stays sharp.
      vec4 aboard=ride*vec4(pos,1.);
      if(all(lessThan(abs(aboard.xyz),aboard.www)))flow=vec2(0.);
      if(length(flow)>pixel.x*.55){
        float total=1.;
        for(int i=1;i<=6;i++){
          vec2 xy=v-flow*((float(i)-3.5)/6.);
          float z=texture2D(zBuffer,xy).r;
          float w=1.-smoothstep(.00015,.00025+(1.-depth)*.12,abs(z-depth));
          c+=texture2D(frame,xy).rgb*w;total+=w;
        }
        return c/total;
      }
    }
    return heat>.5?c:antialias(c);
  }
  // The pressure front of an explosion bends the light around the rim of a growing sphere.
  vec2 ripple(){
    if(front.z<=0.)return vec2(0.);
    vec3 ray=normalize(reconstruct(screen,1.)-eye),to=shock.xyz-eye;
    float along=max(0.,dot(to,ray));
    float gap=(length(to-ray*along)-shock.w)/(.35+.09*shock.w);
    float behind=smoothstep(along-3.,along,distance(reconstruct(screen,texture2D(zBuffer,screen).r),eye));
    vec2 away=(screen-front.xy)/pixel;
    return away/max(1.,length(away))*pixel*front.z*exp(-gap*gap)*behind;
  }
  // Fill the hidden parts of marked opponents, brightest along each limb, and run an even line around them.
  vec4 silhouette(){
    vec4 body=texture2D(marked,v);
    float around=0.;
    for(int i=0;i<12;i++){
      float a=float(i)*.5236;
      around+=texture2D(marked,v+pixel*outline*vec2(cos(a),sin(a))).r;
    }
    float line=smoothstep(0.,.2,around/12.)*(1.-body.b);
    vec3 ink=mix(vec3(.82,.02,.07),vec3(1.,.27,.32),clamp(line+body.g,0.,1.));
    return vec4(ink,min(1.,body.r*mix(.78,1.,body.g)+line));
  }
  void main(){
    vec2 p=screen-ripple()-.5;
    float r=dot(p,p);
    v=.5+p*(1.+barrel*(r-.50));
    vec2 iris=p*vec2(pixel.y/pixel.x,1.);
    float depth=texture2D(zBuffer,v).r;
    vec3 pos=reconstruct(v,depth);
    vec3 c=sampleScene(pos,depth);
    float held=0.;
    if(heat>.5){
      float l=dot(c,vec3(.25,.55,.2));
      c=c.r>.72&&c.b>.72&&c.g<.16?vec3(2.,.48,.045):vec3(.021,.074,.13)+vec3(.17,.31,.44)*l;
    }else{

      vec2 d=p*r*fringe;
      if(fringe>0.){
        c.r=mix(c.r,texture2D(frame,v+d).r,.36);
        c.b=mix(c.b,texture2D(frame,v-d).b,.36);
      }
      if(depth<.999998){
        // Rooms bring soft shade of their own, so this only has to pick out the small things.
        float bare=step(texture2D(frame,v).a,1.5);
        c*=shadows(pos)*mix(1.,contact(pos),.4+.6*bare);
      }
      vec4 mist=texture2D(haze,v);
      // Suppress depth bleeding from bright sky onto foreground fine detail.
      vec2 q=pixel*2.;
      float edge=abs(texture2D(zBuffer,v+q).r-texture2D(zBuffer,v-q).r);
      if(edge>.0015 && depth<.998)mist=mix(mist,vec4(0.,0.,0.,1.),.65);
      vec3 local=(texture2D(frame,v+vec2(pixel.x,0)).rgb+
        texture2D(frame,v-vec2(pixel.x,0)).rgb+
        texture2D(frame,v+vec2(0,pixel.y)).rgb+
        texture2D(frame,v-vec2(0,pixel.y)).rgb)*.25;
      c+=clamp(texture2D(frame,v).rgb-local,-.12*c,.12*c)*clarity;
      c=c*mist.a+mist.rgb;
      if(showWeapon){
        vec4 gun=texture2D(weapon,v);
        c=c*(1.-gun.a)+gun.rgb;
        held=gun.a;
      }
      vec2 f=flare.xy-.5;
      float glow=.004/(.024+length(p-f))+
        .09*(1.-smoothstep(.0,.045,length(p+.38*f)))+
        .05*(1.-smoothstep(.0,.11,length(p+.84*f)));
      c+=vec3(1.,.57,.23)*glow*flare.z*step(.999966,texture2D(zBuffer,clamp(flare.xy,vec2(.002),vec2(.998))).r);
      float sunDepth = texture2D(zBuffer,clamp(flare.xy,vec2(.002),vec2(.998))).r;
      vec2 sunOffset=(v-flare.xy)*vec2(pixel.y/pixel.x,1.);
      float rad=length(sunOffset);
      float beam=pow(abs(cos(5.*atan(sunOffset.y,sunOffset.x))),28.);
      float glint=(.004/(rad+.0015)+beam*.023/(rad+.006))*exp(-rad*9.);
      c+=vec3(1.,.70,.34)*glint*step(.99997,sunDepth)*flare.z;
      if(bloom>.0)
        c+=bloom*(.115*halation(v,.8)+.124*halation(v,2.65)+.146*halation(v,4.8));
      c=grade(c*texture2D(meter,vec2(.5)).r*2.);
    }
    c*=1.-.48*r-.51*r*r;
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    if(outline>0.){
      vec4 red=silhouette();
      gl_FragColor.rgb=mix(gl_FragColor.rgb,red.rgb,red.a*(1.-held));
    }
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy+grain,vec2(.06711056,.00583715))));
    gl_FragColor.rgb+=(noise-.5)*.015;
  }
`
// Prefilter bright pixels before building the mip chain. Luminance is stored
// in log space so the sun occupies only its actual share of the light meter.
const brightPass = `
  varying vec2 screen;
  uniform sampler2D frame;
  uniform vec2 pixel;
  void main(){
    vec3 a=texture2D(frame,screen+.5*pixel).rgb+texture2D(frame,screen-.5*pixel).rgb;
    vec3 b=texture2D(frame,screen+.5*pixel*vec2(1.,-1.)).rgb+texture2D(frame,screen+.5*pixel*vec2(-1.,1.)).rgb;
    vec3 c=min((a+b)*.25,vec3(20.));
    float l=dot(c,vec3(.2126,.7152,.0722));
    gl_FragColor=vec4(max(c-.72,0.)*smoothstep(.69,2.3,l),clamp((log2(.001+l)+9.)/14.,0.,1.));
  }`
const adaptation = `
  varying vec2 screen;
  uniform sampler2D radiance,prior;
  uniform float elapsed,resetEye;
  void main(){
    float l=exp2(14.*textureLod(radiance,vec2(.5),12.).a-9.);
    float target=.5*clamp(pow(.238/max(.018,l),.43),.68,1.92);
    float last=texture2D(prior,vec2(.5)).r;
    float value=mix(last,target,max(resetEye,1.-exp(-elapsed*(last>target?3.3:1.35))));
    gl_FragColor=vec4(value,value,value,1.);
  }`
function buffer(type, depth = false) {
  const t = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: depth })
  if (depth) t.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  return t
}
export class Optics {
  constructor(r, arena) {
    this.r = r
    this.arena = arena
    const type = r.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
    this.scene = buffer(type, true)
    this.view = buffer(type, true)
    this.haze = buffer(type)
    this.rooms = type === T.HalfFloatType && buffer(type)
    this.glow = buffer(type)
    this.glow.texture.generateMipmaps = true
    this.glow.texture.minFilter = T.LinearMipmapLinearFilter
    this.read = buffer(type)
    this.write = buffer(type)
    const gl = r.getContext()
    const samples = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      type === T.HalfFloatType ? gl.RGBA16F : gl.RGBA8,
      gl.SAMPLES,
    )
    if (samples?.includes(4)) {
      this.view.samples = 4
      this.view.resolveDepthBuffer = false
    }
    this.dynamic = buffer(T.UnsignedByteType, true)
    this.dynamic.setSize(2048, 2048)
    this.sunCamera = new T.OrthographicCamera(-42, 42, 23, -23, NEAR, FAR)
    this.sunCamera.layers.set(2)
    this.depth = new T.MeshDepthMaterial()
    this.vp = new T.Matrix4()
    this.uniforms = {}
    const props = {
      frame: this.scene.texture,
      zBuffer: this.scene.depthTexture,
      weapon: this.view.texture,
      showWeapon: false,
      haze: this.haze.texture,
      actorDepth: this.dynamic.depthTexture,
      actorVP: new T.Matrix4(),
      previousVP: new T.Matrix4(),
      ride: new T.Matrix4().multiplyScalar(0), // Turns a box around your vehicle into a unit cube. All zero on foot.
      inverseVP: new T.Matrix4(),
      shadowVP: arena.light.shadow.matrix,
      eye: new T.Vector3(),
      sun: arena.sun,
      pixel: new T.Vector2(),
      noiseTex: breakup,
      occlusion: null,
      time: 0,
      fog: 1,
      flare: new T.Vector3(),
      shock: new T.Vector4(),
      front: new T.Vector3(),
      fringe: 0,
      heat: 0,
      blur: 0,
      entry: new T.Vector4(),
      jamb: new T.Vector3(),
      grain: 0,
      barrel: 0,
      clarity: 0,
      bloom: 1,
      lightSteps: 24,
      radiance: this.glow.texture,
      meter: this.read.texture,
      prior: this.read.texture,
      elapsed: 0,
      resetEye: 1,
      marked: null,
      outline: 0,
    }
    for (const [name, value] of Object.entries(props)) this.uniforms[name] = { value }
    this.xray = new Xray(r, this.uniforms)
    this.uniforms.marked.value = this.xray.target.texture
    const pass = (fragmentShader, more) =>
      new T.ShaderMaterial({
        uniforms: { ...this.uniforms, ...more },
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      })
    this.extract = pass(brightPass)
    this.adapt = pass(adaptation)
    this.indoor = pass(indoor, here)
    this.atmosphere = pass(volume)
    this.grade = pass(finish, here)
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.grade)
    this.quad.frustumCulled = false
    this.post = new T.Scene()
    this.post.add(this.quad)
    this.burst = -9
    this.reset()
  }
  reset() {
    this.cut = true
    this.lastEye = new T.Vector3(10000, 0, 0)
  }
  blast(p, time) {
    this.uniforms.shock.value.set(p.x, p.y, p.z, 0)
    this.burst = time
  }
  resize(w, h) {
    if (w === this.scene.width && h === this.scene.height) return false
    this.r.setSize(w, h, false)
    this.scene.setSize(w, h)
    this.view.setSize(w, h)
    if (this.rooms) this.rooms.setSize(w, h)
    this.xray.target.setSize(w, h)
    this.glow.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    this.haze.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    this.uniforms.pixel.value.set(1 / w, 1 / h)
    this.reset()
    return true
  }
  render(scene, c, vm, vcam, settings, dt, time, thermal, ads, marks = [], smoke = []) {
    const r = this.r,
      u = this.uniforms,
      sun = this.arena.sun,
      sc = this.sunCamera
    r.setClearColor(0, 0)
    r.setRenderTarget(this.scene)
    r.clear()
    r.render(scene, c)
    u.occlusion.value = this.arena.light.shadow.map.texture
    u.outline.value = marks.length && Math.max(1.5, this.scene.height / 460)
    if (marks.length) this.xray.draw(marks, smoke, c)
    // Only moving actor meshes are on layer two. The static 4K shadow map stays cached.
    const center = c.getWorldDirection(new T.Vector3()).multiplyScalar(24).add(c.position)
    center.y = 1.2
    sc.position.copy(center).addScaledVector(sun, 75)
    sc.lookAt(center)
    sc.updateMatrixWorld()
    u.actorVP.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse)
    r.setRenderTarget(this.dynamic)
    r.clear()
    scene.overrideMaterial = this.depth
    if (!thermal) r.render(scene, sc)
    scene.overrideMaterial = null
    // The previous MSAA resolve persists until a new weapon frame is drawn.
    u.showWeapon.value = Boolean(vm)
    if (vm) {
      r.setRenderTarget(this.view)
      r.clear()
      r.render(vm, vcam)
    }
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    u.inverseVP.value.copy(this.vp).invert()
    u.eye.value.copy(c.position)
    u.heat.value = Number(thermal)
    u.time.value = time
    u.fringe.value = settings.optics ? 0.0028 : 0
    u.lightSteps.value = [12, 12, 26, 40][settings.quality ?? 2]
    u.barrel.value = settings.optics && !ads ? 0.165 : 0
    u.bloom.value = settings.bloom ?? 1
    u.clarity.value = settings.quality === 1 ? 0.18 : 0.53
    u.grain.value = (time * 17) % 64
    // The air in these buildings is clear.
    u.fog.value = (settings.fog ?? 1) * (1 - 0.85 * here.indoors.value)
    const spread = (time - this.burst) / 0.7,
      wave = u.shock.value
    u.front.value.z = 0
    if (spread < 1 && !settings.reduce) {
      wave.w = 26 * (1 - (1 - spread) ** 2)
      const at = new T.Vector3(wave.x, wave.y, wave.z).project(c)
      if (at.z < 1)
        u.front.value.set(0.5 + at.x / 2, 0.5 + at.y / 2, 0.034 * this.scene.height * (1 - spread) ** 1.5)
    }
    const cut = this.cut || this.lastEye.distanceToSquared(c.position) > 5 || dt > 0.07
    u.blur.value = cut || ads ? 0 : (settings.blur ?? 0.42) * Math.min(1, 0.01667 / Math.max(0.001, dt))
    u.resetEye.value = this.cut ? 1 : 0
    u.elapsed.value = dt
    u.frame.value = this.scene.texture
    const { x, y } = here.site.value
    if (this.rooms && !thermal && Math.hypot(c.position.x - x, c.position.z - y) < 110) {
      this.quad.material = this.indoor
      r.setRenderTarget(this.rooms)
      r.render(this.post, vcam)
      u.frame.value = this.rooms.texture
    }
    this.quad.material = this.extract
    r.setRenderTarget(this.glow)
    r.render(this.post, vcam)
    u.prior.value = this.read.texture
    this.quad.material = this.adapt
    r.setRenderTarget(this.write)
    r.render(this.post, vcam)
    ;[this.read, this.write] = [this.write, this.read]
    u.meter.value = this.read.texture
    this.quad.material = this.atmosphere
    r.setRenderTarget(this.haze)
    if (!thermal) r.render(this.post, vcam)
    this.quad.material = this.grade
    r.setRenderTarget(null)
    r.render(this.post, vcam)
    u.previousVP.value.copy(this.vp)
    this.lastEye.copy(c.position)
    this.cut = false
  }
}
