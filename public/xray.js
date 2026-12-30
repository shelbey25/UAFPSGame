import * as T from './three.module.js'

// Marked opponents show in red wherever something stands between them and the camera. This pass draws them
// again over the finished depth buffer into a mask: red where they are covered, green along the rim of each
// limb and blue for the whole body. The last pass in camera.js turns that into a fill and an outline.
const CLOUDS = 4
const vertexShader = `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 view,face;
  void main(){
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    view=mvPosition.xyz;
    face=normalMatrix*objectNormal;
  }
`
const fragmentShader = `
  #include <packing>
  varying vec3 view,face;
  uniform sampler2D zBuffer;
  uniform vec2 pixel,range;
  uniform float ankle,strength;
  uniform vec4 clouds[${CLOUDS}];
  // Smoke leaves no trace in the depth buffer. Measure how much of it the line of sight crosses.
  float smoke(vec3 ray){
    float a=dot(ray,ray),depth=0.;
    for(int i=0;i<${CLOUDS};i++){
      vec3 to=clouds[i].xyz-cameraPosition;
      float b=dot(to,ray),disc=b*b-a*(dot(to,to)-25.);
      if(disc<=0.)continue;
      vec2 t=clamp((b+vec2(-1.,1.)*sqrt(disc))/a,0.,1.);
      depth+=(t.y-t.x)*sqrt(a)*clouds[i].w;
    }
    return smoothstep(1.2,2.8,depth);
  }
  void main(){
    vec3 ray=(vec4(view,0.)*viewMatrix).xyz;
    float z=-view.z,foot=cameraPosition.y+ray.y;
    // Boots sink into turf and paving. Judge them from where the line of sight drops to the ankle.
    if(foot<ankle&&cameraPosition.y>ankle)z*=(ankle-cameraPosition.y)/ray.y;
    float cover=-perspectiveDepthToViewZ(texture2D(zBuffer,gl_FragCoord.xy*pixel).r,range.x,range.y);
    float hidden=max(step(cover+.05+z*.0005,z),smoke(ray));
    float rim=1.-abs(dot(normalize(face),normalize(view)));
    gl_FragColor=vec4(hidden*strength,rim*rim,1.,1.);
  }
`
export class Xray {
  constructor(r, { zBuffer, pixel }) {
    this.r = r
    this.target = new T.WebGLRenderTarget(1, 1)
    this.uniforms = {
      zBuffer,
      pixel,
      range: { value: new T.Vector2() },
      ankle: { value: 0 },
      strength: { value: 1 },
      clouds: { value: Array.from({ length: CLOUDS }, () => new T.Vector4()) },
    }
    // A stage borrows one person at a time without moving them out of the real scene.
    this.stage = new T.Scene()
    this.stage.matrixWorldAutoUpdate = false
    this.stage.overrideMaterial = new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
      blending: T.NoBlending,
    })
  }
  draw(marks, smoke, c) {
    const { r, stage, uniforms: u } = this,
      layers = c.layers.mask
    u.range.value.set(c.near, c.far)
    u.clouds.value.forEach((v, i) => {
      const s = smoke[i]
      // Match the way a cloud billows out and thins away.
      if (s) v.set(s.x, s.y + 1.6, s.z, Math.min(1, s.time, 11 - s.time))
      else v.set(0, 0, 0, 0)
    })
    r.setRenderTarget(this.target)
    r.clear()
    c.layers.set(2) // People only, without the shadow discs under them.
    for (const { root, floor, strength } of marks) {
      u.ankle.value = floor + 0.16
      u.strength.value = strength
      stage.children = [root]
      r.render(stage, c)
    }
    stage.children = []
    c.layers.mask = layers
  }
}
