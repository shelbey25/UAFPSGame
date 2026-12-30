import * as T from './three.module.js'
import { HDRLoader } from './HDRLoader.js'
import { rng } from './world.js'

const base = '/assets/surfaces/'
const loader = new T.TextureLoader()
const maps = new Map()
export const assetTasks = []
export function texture(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

function channel(name, suffix) {
  const url = base + name + '_' + suffix + '_1k.jpg'
  let t
  assetTasks.push(
    new Promise((resolve, reject) => {
      t = loader.load(url, resolve, undefined, reject)
    }),
  )
  t.wrapS = t.wrapT = T.RepeatWrapping
  if (suffix === 'diff') t.colorSpace = T.SRGBColorSpace
  t.anisotropy = suffix === 'diff' ? 8 : 2
  return t
}
export function scanned(name, strength = 1, props = {}) {
  if (!maps.has(name)) {
    const map = channel(name, 'diff'),
      normalMap = channel(name, 'nor_gl'),
      arm = channel(name, 'arm')
    maps.set(name, { map, normalMap, roughnessMap: arm, aoMap: arm, metalnessMap: arm })
  }
  const m = new T.MeshStandardMaterial({
    ...maps.get(name),
    normalScale: new T.Vector2(strength, strength),
    vertexColors: true,
    aoMapIntensity: 0.83,
    roughness: 1,
    metalness: 1,
    ...props,
  })
  return m
}

// A second, much larger weathering layer breaks repetition between tiled scans.
export function noiseMap() {
  const random = rng(3701)
  const tile = texture(512, 512, (g, w, h) => {
    g.fillStyle = '#808080'
    g.fillRect(0, 0, w, h)
    for (let k = 5; k < 512; k *= 2) {
      const c = document.createElement('canvas')
      c.width = c.height = k + 1
      const ctx = c.getContext('2d'),
        pixels = ctx.createImageData(k + 1, k + 1)
      for (let y = 0; y <= k; y++)
        for (let x = 0; x <= k; x++) {
          const i = (y * (k + 1) + x) * 4,
            prev = ((y % k) * (k + 1) + (x % k)) * 4
          const v = i === prev ? random() * 255 : pixels.data[prev]
          pixels.data.set([v, v, v, 255], i)
        }
      ctx.putImageData(pixels, 0, 0)
      g.globalAlpha = Math.min(0.84, 2.15 / Math.sqrt(k))
      g.drawImage(c, 0.5, 0.5, k, k, 0, 0, w, h)
    }
  })
  tile.colorSpace = T.NoColorSpace
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  return tile
}
export const breakup = noiseMap()
function weather(m, k) {
  const brick = k === 'brick',
    road = k === 'asphalt',
    ground = road || k === 'grass' || k === 'concrete'
  m.onBeforeCompile = (s) => {
    s.uniforms.breakup = { value: breakup }
    s.vertexShader =
      'varying vec3 site;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n site = position;')
    s.fragmentShader =
      'varying vec3 site; uniform sampler2D breakup;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        vec2 plane = ${ground ? 'site.xz' : 'vec2(site.x+site.z,site.y)'};
        float n=texture2D(breakup,plane*.046).r;
        float grit=texture2D(breakup,plane*.63).r;
        float patina=smoothstep(.31,.71,n*.81+grit*.19);
        diffuseColor.rgb*=mix(vec3(.67,.62,.55),vec3(1.18,1.15,1.1),patina);
        ${brick ? 'diffuseColor.rgb*=.62+.38*smoothstep(.0,3.+n,site.y);' : ''}
        ${road ? 'diffuseColor.rgb*=mix(vec3(.84,.85,.88),vec3(1.1),smoothstep(.37,.57,grit));' : ''}
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*(.82+.33*patina),.28,1.);
        ${road ? 'roughnessFactor=mix(.32,roughnessFactor,smoothstep(.28,.48,n+.08*grit));' : ''}
      `,
        )
  }
  m.customProgramCacheKey = () => 'campus-' + k
  return m
}
export function campusMaterials() {
  const windowMap = texture(256, 384, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 10, h)
    grad.addColorStop(0, '#607284')
    grad.addColorStop(0.5, '#2a3841')
    grad.addColorStop(1, '#131618')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < h; i += 11) {
      g.fillStyle = '#110f0b26'
      g.fillRect(0, i, w, 1.6)
    }
    g.strokeStyle = '#9a9184'
    g.lineWidth = 12
    g.strokeRect(0, 0, w, h)
    g.fillStyle = '#998c74'
    for (let i = 1; i < 4; i++) g.fillRect(0, (h * i) / 4, w, 4)
    for (let i = 1; i < 3; i++) g.fillRect((w * i) / 3, 0, 4, h)
  })
  const mat = {
    plain: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, roughnessMap: breakup }),
    glass: new T.MeshPhysicalMaterial({
      vertexColors: true,
      map: windowMap,
      roughness: 0.19,
      metalness: 0.33,
      clearcoat: 0.45,
      envMapIntensity: 1.15,
    }),
    iron: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.69 }),
    lamp: new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffad4c, emissiveIntensity: 4 }),
    paint: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, map: breakup }),
    roof: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.26, roughness: 0.68, map: breakup }),
    bark: scanned('tree_bark_03', 1.0),
    brick: weather(scanned('red_brick_03', 0.84), 'brick'),
    concrete: weather(scanned('concrete_pavement_03', 0.65), 'concrete'),
    asphalt: weather(scanned('asphalt_02', 0.55, { roughness: 0.93 }), 'asphalt'),
    grass: weather(scanned('leafy_grass', 0.76), 'grass'),
  }
  return mat
}

// Map the photographed 6.15-degree sun onto our 13-degree sun. The lower
// hemisphere contributes warm, dim bounce to the prefiltered reflections.
export const sun = new T.Vector3(0.96, 0.235, -0.208).normalize()
export function lightCampus(scene, renderer) {
  const hdr = new HDRLoader().loadAsync(base + 'sunset.hdr')
  const skyUniforms = { sky: { value: null }, sun: { value: sun }, cloud: { value: breakup } }
  const dome = new T.Mesh(
    new T.SphereGeometry(510, 40, 24),
    new T.ShaderMaterial({
      uniforms: skyUniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir; void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
      fragmentShader: `varying vec3 dir; uniform sampler2D sky,cloud; uniform vec3 sun;
    void main(){
      vec3 d=normalize(dir);
      float az=atan(d.z,d.x)-atan(sun.z,sun.x);
      float h=asin(clamp(d.y,-1.,1.));
      float angle=h-.124*max(0.,1.-abs(h-.235)*.68);
      vec2 uv=vec2(fract(.59985+az*.15915494),.5+max(-.012,angle)*.31830989);
      vec3 radiance=texture2D(sky,uv).rgb;
      float mu=max(0.,dot(d,sun));
      vec3 rayleigh=vec3(.075,.16,.33)*(.75+.75*mu*mu);
      float mie=.48/pow(max(.035,1.56-1.49*mu),1.5);
      vec3 haze=vec3(1.,.57,.24)*mie;
      float horizon=exp(-max(0.,d.y)*5.);
      vec3 c=min(radiance,vec3(22.))*vec3(.37,.285,.26);
      vec2 uvCloud=d.xz*.095/max(.055,d.y+.025);
      float water=texture2D(cloud,uvCloud).r*.76+texture2D(cloud,uvCloud*3.1).r*.24;
      float veil=smoothstep(.45,.67,water)*smoothstep(.05,.34,d.y);
      c=mix(c,mix(vec3(1.82,1.15,.68),vec3(.42,.43,.51),smoothstep(.47,.64,water)),veil*.78);
      c+=.35*rayleigh+.065*haze+vec3(.28,.125,.035)*horizon;
      c+=vec3(18.,11.,5.)*smoothstep(.99993,.999989,mu);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 100
  scene.add(dome)
  assetTasks.push(
    hdr.then((t) => {
      t.wrapS = T.RepeatWrapping
      skyUniforms.sky.value = t
      // Use a separate filtered lighting probe. The solar disk is lit explicitly.
      const { data, width, height } = t.image,
        w = 512,
        h = 256
      const probe = new Uint16Array(w * h * 4)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const j = (y * w + x) * 4,
            i = (Math.floor((y * height) / h) * width + Math.floor((x * width) / w)) * 4
          for (let k = 0; k < 3; k++) {
            const val = T.DataUtils.fromHalfFloat(data[i + k])
            probe[j + k] = T.DataUtils.toHalfFloat(
              y > 128 ? [0.15, 0.112, 0.082][k] : Math.min(6, val) * 0.82,
            )
          }
          probe[j + 3] = T.DataUtils.toHalfFloat(1)
        }
      const env = new T.DataTexture(probe, w, h, T.RGBAFormat, T.HalfFloatType)
      env.mapping = T.EquirectangularReflectionMapping
      env.flipY = true
      env.needsUpdate = true
      scene.environment = env
      scene.environmentRotation.y = 0.84
      scene.environmentIntensity = 0.54
    }),
  )
  scene.add(new T.HemisphereLight(0xc2d4ff, 0xc69979, 0.73))
  const light = new T.DirectionalLight(0xffba77, 5.25)
  light.position.copy(sun).multiplyScalar(320)
  light.castShadow = true
  light.shadow.mapSize.set(4096, 2048)
  Object.assign(light.shadow.camera, { left: -150, right: 150, top: 75, bottom: -55, near: 85, far: 550 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias = -0.000075
  light.shadow.normalBias = 0.037
  scene.add(light)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  return { sun, dome, light }
}
