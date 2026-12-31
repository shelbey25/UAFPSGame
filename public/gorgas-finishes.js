// Surfaces inside the library: every texture is drawn here, after the photographs, and the materials take their
// light from the volume in gorgas-light.js instead of the open sky.
import * as T from './three.module.js'
import { breakup, scanned, texture } from './materials.js'
import { glow, from, volume } from './gorgas-light.js'
import { footprints, lamps, levels, openings, outdoors, parts, roof, tile } from './gorgas.js'
import { rng } from './random.js'

const { u: U, v: V, cell, nu, nv, slices } = volume
const count = levels.length
const n = (x) => (Number.isInteger(x) ? x + '.' : String(+x.toFixed(4))),
  vec = (list) => `vec${list.length}(${list.map(n).join()})`

// ---- The light volume ------------------------------------------------------------------------------------
function field(array) {
  const t = new T.Data3DTexture(new Uint16Array(array.length), nu, nv, slices * count)
  t.format = T.RGBAFormat
  t.type = T.HalfFloatType
  t.minFilter = t.magFilter = T.LinearFilter
  t.unpackAlignment = 1
  return t
}
export const shared = {
  glowMap: { value: field(glow) },
  fromMap: { value: field(from) },
  // Where the library stands: x, z, and the cosine and sine of its turn. Out of reach until it is built.
  site: { value: new T.Vector4(1e5, 1e5, 1, 0) },
  flicker: { value: 1 },
  indoors: { value: 0 }, // How far the camera has come inside, 0 to 1
  burst: { value: new T.Vector4() }, // Muzzle flash or explosion: where it is and how bright
  breakup: { value: breakup },
}
// Copy the changed parts of the light volume to the graphics card.
export function upload(parts) {
  for (const [t, array] of [
    [shared.glowMap.value, glow],
    [shared.fromMap.value, from],
  ]) {
    const out = t.image.data
    for (const { level, box } of parts)
      for (let s = level * slices; s < (level + 1) * slices; s++)
        for (let j = box[2]; j <= box[3]; j++) {
          const row = (s * nv + j) * nu
          for (let i = (row + box[0]) * 4; i < (row + box[1] + 1) * 4; i++)
            out[i] = T.DataUtils.toHalfFloat(array[i])
        }
    t.needsUpdate = parts.length > 0
  }
}
// Everything a shader needs to look the light up. Positions are in the building's frame: east, up, south.
const pick = (list) =>
  list.map((v, k) => (k < count - 1 ? `y<${n(levels[k + 1].y - 0.15)}?${n(v)}:` : n(v))).join('')
export const airChunk = `
  uniform highp sampler3D glowMap, fromMap;
  uniform vec4 site, burst;
  uniform float flicker;
  vec3 inFrame(vec3 w){ vec2 d=w.xz-site.xy; return vec3(d.x*site.z-d.y*site.w,w.y,d.x*site.w+d.y*site.z); }
  vec3 turnIn(vec3 d){ return vec3(d.x*site.z-d.z*site.w,d.y,d.x*site.w+d.z*site.z); }
  float floorOf(float y){ return ${pick(levels.map((l) => l.y))}; }
  float ceilingOf(float y){ return ${pick(levels.map((l) => l.ceiling))}; }
  float storeyOf(float y){ return ${pick(levels.map((_, k) => k))}; }
  vec3 berth(vec3 p){
    float low=floorOf(p.y), s=clamp((p.y-low)/(ceilingOf(p.y)-low)*${n(slices)},.5,${n(slices - 0.5)});
    return vec3((p.x-(${n(U)}))/${n(nu * cell)},(p.z-(${n(V)}))/${n(nv * cell)},(storeyOf(p.y)*${n(slices)}+s)/${n(slices * count)});
  }
  vec3 airLight(vec3 p){
    vec4 a=texture(glowMap,berth(p));
    vec3 d=p-burst.xyz;
    return a.rgb+a.a*flicker*vec3(.93,1.,.9)+burst.w/(.6+dot(d,d))*vec3(1.,.62,.3);
  }
`
// For whole-screen passes: how far inside the building a point is, 0 outdoors to 1. Fades near open doors.
const rects = footprints.flat(),
  first = footprints.map((_, k) => footprints.slice(0, k).flat().length),
  ways = openings
    .filter((o) => ['brick', 'stone'].includes(o.look))
    .map((o) => {
      const mid = (o.n0 + o.n1) / 2
      return o.along === 'u' ? [o.at, o.w / 2, mid, 0.1, o.level] : [mid, 0.1, o.at, o.w / 2, o.level]
    })
export const insideChunk = `
  float within(vec3 p,float pad){
    if(abs(p.x)>40.||p.z<-27.||p.z>22.||p.y<${n(levels[0].y - 0.2)}||p.y>${n(roof)})return 0.;
    const vec4 rects[${rects.length}]=vec4[](${rects.map(vec).join()});
    int k=int(storeyOf(p.y)), a=k==0?0:k==1?${first[1]}:k==2?${first[2]}:${first[3]}, b=k==0?${first[1]}:k==1?${first[2]}:k==2?${first[3]}:${rects.length};
    float room=0.;
    for(int i=a;i<b;i++){
      vec4 r=rects[i];
      room=max(room,step(r.x-pad,p.x)*step(p.x,r.y+pad)*step(r.z-pad,p.z)*step(p.z,r.w+pad));
    }
    if(room<.5)return 0.;
    const vec4 ways[${ways.length}]=vec4[](${ways.map((w) => vec(w.slice(0, 4))).join()});
    const float on[${ways.length}]=float[](${ways.map((w) => n(w[4])).join()});
    for(int i=0;i<${ways.length};i++){
      if(abs(on[i]-float(k))>.5)continue;
      vec2 d=max(abs(p.xz-ways[i].xz)-ways[i].yw,0.);
      room=min(room,smoothstep(.1,2.4,length(d)));
    }
    return room;
  }
  float within(vec3 p){ return within(p,.02); }
`

// ---- Ground maps: soft shade under walls and furniture, what stands in the way of reflections, and the lamps
// Red darkens the floor, green the ceiling. Blue is the height of whatever stands there and alpha marks the spot.
const TEXEL = 0.1,
  mw = Math.round((nu * cell) / TEXEL),
  mh = Math.round((nv * cell) / TEXEL)
function smear(src, r) {
  const out = new Float32Array(src.length),
    pass = (a, b, w, h, step, line) => {
      for (let j = 0; j < h; j++) {
        let sum = 0
        for (let i = -r; i <= r; i++) sum += a[j * line + Math.min(w - 1, Math.max(0, i)) * step]
        for (let i = 0; i < w; i++) {
          b[j * line + i * step] = sum / (2 * r + 1)
          sum += a[j * line + Math.min(w - 1, i + r + 1) * step] - a[j * line + Math.max(0, i - r) * step]
        }
      }
    }
  const mid = new Float32Array(src.length)
  pass(src, mid, mw, mh, 1, mw)
  pass(mid, out, mh, mw, mw, 1)
  return out
}
const weight = {
  prop: 0.62,
  seat: 0.4,
  shelf: 1,
  step: 0,
  tread: 0,
  landing: 0,
  slab: 0,
  rail: 0.2,
  kick: 0.5,
}
export const groundMaps = levels.map(({ y, ceiling }, k) => {
  const low = new Float32Array(mw * mh),
    tall = new Float32Array(mw * mh),
    high = new Float32Array(mw * mh)
  for (const p of parts) {
    if (p.y1 < y + 0.03 || p.y0 > ceiling - 0.1) continue
    const w = weight[p.look] ?? 1
    if (!w) continue
    const [i0, i1] = [p.u0, p.u1].map((u) => Math.round((u - U) / TEXEL)),
      [j0, j1] = [p.v0, p.v1].map((v) => Math.round((v - V) / TEXEL))
    for (let j = Math.max(0, j0); j < Math.min(mh, Math.max(j1, j0 + 1)); j++)
      for (let i = Math.max(0, i0); i < Math.min(mw, Math.max(i1, i0 + 1)); i++) {
        const c = j * mw + i
        if (p.y0 < y + 0.1) {
          low[c] = Math.max(low[c], w)
          if (p.look !== 'seat') high[c] = Math.max(high[c], Math.min(1, (p.y1 - y) / (ceiling - y)))
        }
        if (p.y1 > ceiling - 0.1) tall[c] = 1
      }
  }
  // A tight dark line where things meet the floor, inside a wide soft one.
  const wide = smear(smear(low, 5), 5),
    tight = smear(smear(low, 1), 1),
    above = smear(smear(tall, 4), 4),
    data = new Uint8Array(mw * mh * 4)
  for (let c = 0; c < mw * mh; c++) {
    data[c * 4] = 255 * (1 - Math.min(1, 0.42 * wide[c] + 0.38 * tight[c]))
    data[c * 4 + 1] = 255 * (1 - 0.5 * above[c])
    data[c * 4 + 2] = 255 * high[c]
    data[c * 4 + 3] = high[c] && 255
  }
  const shade = new T.DataTexture(data, mw, mh, T.RGBAFormat)
  shade.minFilter = T.LinearMipmapLinearFilter
  shade.magFilter = T.LinearFilter
  shade.generateMipmaps = true
  shade.needsUpdate = true
  const mirror = new T.DataTexture(new Uint8Array(mw * mh), mw, mh, T.RedFormat)
  mirror.minFilter = T.LinearMipmapLinearFilter
  mirror.magFilter = T.LinearFilter
  mirror.generateMipmaps = true
  mirror.anisotropy = 16
  mirror.unpackAlignment = 1
  return { shade, mirror }
})
// Draw the working lamps of one floor into the picture its polished floors reflect.
export function drawLamps(k, broken) {
  const { mirror } = groundMaps[k],
    { data } = mirror.image
  data.fill(0)
  for (const [i, l] of lamps.entries()) {
    if (
      i >= outdoors ||
      l.level !== k ||
      !l.power ||
      broken?.[l.id] ||
      l.kind === 'exit' ||
      l.kind === 'sconce'
    )
      continue
    const [u0, u1, v0, v1] = l.box
    const [i0, i1] = [u0, u1].map((u) => Math.round((u - U) / TEXEL)),
      [j0, j1] = [v0, v1].map((v) => Math.round((v - V) / TEXEL))
    for (let j = j0; j < Math.max(j1, j0 + 2); j++)
      for (let a = i0; a < Math.max(i1, i0 + 2); a++) data[j * mw + a] = 255 * Math.min(1, l.power)
  }
  mirror.needsUpdate = true
}

// ---- Textures --------------------------------------------------------------------------------------------
function tiled(size, paint, anisotropy = 8) {
  const t = texture(size, size, paint)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = anisotropy
  return t
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`
function speckle(g, w, h, random, many, size, tones, alpha = 0.5) {
  g.globalAlpha = alpha
  for (let i = 0; i < many; i++) {
    g.fillStyle = tones[Math.floor(random() * tones.length)]
    const s = size * (0.5 + random())
    g.fillRect(random() * w, random() * h, s, s * (0.6 + random() * 0.8))
  }
  g.globalAlpha = 1
}
// Grey commercial carpet with a scatter of darker rectangles, as on the computer floor.
const carpet = tiled(1024, (g, w, h) => {
  const random = rng(410)
  g.fillStyle = '#7b7872'
  g.fillRect(0, 0, w, h)
  speckle(g, w, h, random, 26000, 2.6, ['#4d4a46', '#8f8c86', '#a19d95', '#625f5a'], 0.4)
  for (let i = 0; i < 150; i++) {
    const long = random() < 0.72,
      a = 16 + random() * 92,
      b = 9 + random() * 24,
      [q, r] = long ? [a, b] : [b, a]
    const x = random() * w,
      y = random() * h
    g.globalAlpha = 0.28 + random() * 0.34
    for (const dx of [0, -w])
      for (const dy of [0, -h]) {
        g.fillStyle = random() < 0.8 ? '#3f3c38' : '#a7a39a'
        if (i % 3) g.fillRect(x + dx, y + dy, q, r)
        else {
          g.strokeStyle = '#3b3834'
          g.lineWidth = 3
          g.strokeRect(x + dx, y + dy, q, r)
        }
      }
  }
  speckle(g, w, h, random, 15000, 2, ['#2f2d2a', '#a8a49b'], 0.24)
})
// Dark carpet with broken pale lines, as in the classroom: blue-grey there, deep red in the special collections.
const streaked = (seed, ground, grit, pale, deep) =>
  tiled(1024, (g, w, h) => {
    const random = rng(seed)
    g.fillStyle = ground
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, random, 24000, 2.4, grit, 0.42)
    for (let i = 0; i < 330; i++) {
      const y = Math.floor(random() * 64) * 16,
        x = random() * w,
        long = 30 + random() * 150
      g.globalAlpha = 0.14 + random() * 0.24
      g.fillStyle = random() < 0.6 ? pale : deep
      for (const dx of [0, -w]) g.fillRect(x + dx, y + 5 * Math.sin(x), long, 3 + random() * 6)
    }
    speckle(g, w, h, random, 12000, 2, [deep, pale], 0.22)
  })
const navy = streaked(77, '#5a606b', ['#3b414c', '#6f7683', '#848a94'], '#a9aeb6', '#343943'),
  wine = streaked(78, '#6d4145', ['#4b2a2e', '#83555a', '#8f6a68'], '#b8968c', '#3f2227')
const terrazzo = tiled(1024, (g, w, h) => {
  const random = rng(1909)
  g.fillStyle = '#c5bca9'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 5200; i++) {
    const x = random() * w,
      y = random() * h,
      r = 1.5 + random() * random() * 11,
      a = random() * 6
    g.fillStyle = ['#8c8375', '#e4dcc9', '#6d6257', '#a98e70', '#f0eadb', '#9b9c98', '#7c3f38'][
      Math.floor(random() ** 1.4 * 7)
    ]
    g.globalAlpha = 0.75
    g.beginPath()
    for (let j = 0; j < 5; j++) {
      const b = a + (j * Math.PI * 2) / 5,
        q = r * (0.55 + random() * 0.6)
      g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q)
    }
    g.fill()
  }
  g.globalAlpha = 1
  g.strokeStyle = '#7d6a44'
  g.lineWidth = 5
  g.strokeRect(0, 0, w, h)
})
// The entrance hall: honed marble squares in cream and warm grey, sixty centimetres across
const marble = tiled(2048, (g, w, h) => {
  const random = rng(1925),
    n = 4,
    q = w / n
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const dark = (i + j) % 2,
        [hue, sat, light] = dark ? [32, 9, 39 + random() * 5] : [38 + random() * 5, 25, 78 + random() * 5]
      g.save()
      g.translate(i * q, j * q)
      g.beginPath()
      g.rect(0, 0, q, q)
      g.clip()
      g.fillStyle = hsl(hue, sat, light)
      g.fillRect(0, 0, q, q)
      for (let k = 0; k < 16; k++) {
        const x = random() * q,
          y = random() * q,
          r = 60 + random() * 200,
          cloud = g.createRadialGradient(x, y, 0, x, y, r)
        cloud.addColorStop(0, hsl(hue, sat, light + (random() - 0.5) * 17, 0.5))
        cloud.addColorStop(1, hsl(hue, sat, light, 0))
        g.fillStyle = cloud
        g.fillRect(0, 0, q, q)
      }
      // Veins all lean the same way within a slab, and slabs are laid in turn.
      g.translate(q / 2, q / 2)
      g.rotate((Math.floor(random() * 4) * Math.PI) / 2 + 0.6)
      g.translate(-q / 2, -q / 2)
      for (let k = 0; k < 11; k++) {
        let x = -q * 0.3,
          y = (random() * 1.8 - 0.4) * q,
          lean = (random() - 0.5) * 0.5
        g.strokeStyle = dark ? hsl(36, 14, 66) : hsl(26, 16, 48 + random() * 12)
        g.globalAlpha = 0.1 + random() ** 2 * 0.42
        g.lineWidth = 0.8 + random() ** 3 * 5
        g.beginPath()
        g.moveTo(x, y)
        while (x < q * 1.3) {
          lean += (random() - 0.5) * 0.42
          lean *= 0.9
          g.lineTo((x += 12), (y += lean * 14))
        }
        g.stroke()
      }
      g.restore()
      g.globalAlpha = 1
      g.strokeStyle = '#4c463d'
      g.lineWidth = 3
      g.strokeRect(i * q, j * q, q, q)
    }
})
// Power-trowelled concrete: olive-beige clouds, hairline cracks and old scuffs under the polish.
const polished = tiled(1024, (g, w, h) => {
  const random = rng(66)
  g.fillStyle = '#a89f8a'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 240; i++) {
    const x = random() * w,
      y = random() * h,
      r = 30 + random() * 170,
      c = random() < 0.5 ? '118,108,88' : '196,188,168'
    for (const dx of [0, w, -w])
      for (const dy of [0, h, -h]) {
        const shade = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        shade.addColorStop(0, `rgba(${c},.16)`)
        shade.addColorStop(1, `rgba(${c},0)`)
        g.fillStyle = shade
        g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r)
      }
  }
  speckle(g, w, h, random, 9000, 1.7, ['#6f6654', '#cdc4ae'], 0.3)
  g.strokeStyle = '#584f3f'
  for (let i = 0; i < 9; i++) {
    let x = random() * w,
      y = random() * h,
      a = random() * 6
    g.globalAlpha = 0.24
    g.lineWidth = 0.8 + random()
    g.beginPath()
    g.moveTo(x, y)
    for (let j = 0; j < 26; j++) {
      a += (random() - 0.5) * 0.9
      g.lineTo((x += Math.cos(a) * 13), (y += Math.sin(a) * 13))
    }
    g.stroke()
  }
  g.globalAlpha = 0.5
  g.lineWidth = 3
  g.strokeRect(0, 0, w, h)
})
// The commons armchairs: a loud woven abstract in red, gold, teal and violet on black.
export const tapestry = tiled(512, (g, w, h) => {
  const random = rng(5150)
  g.fillStyle = '#2b2725'
  g.fillRect(0, 0, w, h)
  const tones = [
    '#8f2f2a',
    '#c08a35',
    '#2f6a72',
    '#4d3f7d',
    '#567a3b',
    '#b9522f',
    '#31518a',
    '#b7a684',
    '#7c2c56',
  ]
  for (let i = 0; i < 150; i++) {
    const x = random() * w,
      y = random() * h,
      a = 22 + random() * 62,
      b = 16 + random() * 46,
      spin = random() * 3
    g.fillStyle = tones[i % tones.length]
    g.globalAlpha = 0.86
    for (const dx of [0, w, -w])
      for (const dy of [0, h, -h]) {
        g.save()
        g.translate(x + dx, y + dy)
        g.rotate(spin)
        g.beginPath()
        if (i % 3) g.ellipse(0, 0, a * 0.6, b * 0.5, 0, 0, i % 2 ? 7 : 3.6)
        else g.rect(-a / 2, -b / 2, a, b)
        g.fill()
        g.restore()
      }
  }
  g.globalAlpha = 0.9
  g.strokeStyle = '#191716'
  g.lineWidth = 3
  for (let i = 0; i < 60; i++) {
    const x = random() * w,
      y = random() * h
    g.beginPath()
    g.moveTo(x, y)
    g.bezierCurveTo(
      x + 40 * random(),
      y - 50 * random(),
      x + 80 * random(),
      y + 60 * random(),
      x + 70,
      y + 20,
    )
    g.stroke()
  }
  // Weave
  g.globalAlpha = 0.13
  for (let i = 0; i < 512; i += 4) {
    g.fillStyle = i % 8 ? '#000' : '#fff'
    g.fillRect(0, i, w, 2)
    g.fillRect(i, 0, 2, h)
  }
})
// Eight different metres of shelving. Library bindings run in sets: same cloth, same height, white call numbers.
export const ROWS = 8,
  RUN = 2.4, // Metres of shelf along the texture
  ROW = 0.3 // Metres of height in each strip
const spines = []
{
  const random = rng(1883)
  const cloth = [
    [218, 38, 19],
    [220, 30, 13],
    [152, 34, 16],
    [352, 48, 22],
    [4, 46, 26],
    [24, 40, 20],
    [30, 14, 34],
    [34, 34, 48],
    [40, 24, 60],
    [186, 24, 24],
    [210, 30, 31],
    [0, 0, 9],
    [0, 0, 26],
    [36, 12, 74],
    [270, 22, 24],
    [86, 24, 26],
    [42, 44, 36],
    [12, 44, 32],
  ]
  for (let row = 0; row < ROWS; row++) {
    let x = 0
    while (x < 2048) {
      const set = random() < 0.52 ? 1 : 2 + Math.floor(random() * 8),
        tone = cloth[Math.floor(random() ** 1.15 * cloth.length)],
        wide = 13 + random() * random() * 42,
        tall = 150 + random() * 76,
        style = Math.floor(random() * 5)
      for (let i = 0; i < set && x < 2048; i++) {
        let w = Math.min(2048 - x, wide * (0.92 + random() * 0.16))
        if (2048 - x - w < 12) w = 2048 - x
        spines.push({ row, x, w, h: tall + (random() - 0.5) * 3, tone, style, i, lift: random() })
        x += w
      }
    }
  }
}
export const books = texture(2048, 2048, (g) => {
  const random = rng(11)
  for (const { row, x, w, h, tone, style, i, lift } of spines) {
    const foot = (row + 1) * 256 - 3,
      top = foot - h,
      [hue, sat, light] = tone,
      l = light * (0.86 + lift * 0.3)
    const across = g.createLinearGradient(x, 0, x + w, 0)
    across.addColorStop(0, hsl(hue, sat, l * 0.42))
    across.addColorStop(0.22, hsl(hue, sat, l))
    across.addColorStop(0.6, hsl(hue, sat, l * 1.1))
    across.addColorStop(1, hsl(hue, sat, l * 0.46))
    g.fillStyle = across
    g.fillRect(x, top, w, h)
    const ink = light > 45 ? '#2b2119' : ['#c9a75c', '#d8d2c2', '#b98f4a'][style % 3]
    g.fillStyle = ink
    g.globalAlpha = 0.75
    if (style < 3)
      for (const f of [0.08, 0.11, 0.34]) g.fillRect(x + 1.5, top + h * f, w - 3, style ? 1.6 : 2.4)
    // Title: a few blocks of lettering along or across the spine
    if (w > 20)
      for (let j = 0; j < 3; j++)
        g.fillRect(x + w * 0.22, top + h * (0.16 + j * 0.05), w * (0.35 + random() * 0.24), 3)
    else g.fillRect(x + w * 0.38, top + h * 0.17, w * 0.24, h * (0.2 + random() * 0.22))
    if (style === 4) {
      g.globalAlpha = 0.32
      g.fillStyle = '#f2ead8'
      g.fillRect(x + 1, top + h * 0.42, w - 2, h * 0.12)
    }
    g.globalAlpha = 1
    // Call number label
    if (random() < 0.88) {
      const q = Math.min(30, w - 2.5),
        a = x + (w - q) / 2,
        b = foot - 44
      g.fillStyle = random() < 0.9 ? '#e6e2d6' : '#d9cda6'
      g.fillRect(a, b, q, 25)
      g.fillStyle = '#4a4640'
      for (let j = 0; j < 4; j++) g.fillRect(a + 2, b + 3.5 + j * 5.4, (q - 4) * (0.5 + 0.5 * random()), 1.9)
    }
    g.fillStyle = 'rgba(0,0,0,.36)'
    g.fillRect(x, top, w, 3)
    g.fillRect(x - 0.7, top, 1.6, h)
    if (i === 0) g.fillRect(x - 1.2, top, 2.4, h)
  }
})
const bumps = texture(1024, 1024, (g) => {
  g.fillStyle = 'rgb(128,128,255)'
  g.fillRect(0, 0, 1024, 1024)
  for (const { row, x, w, h } of spines) {
    const foot = ((row + 1) * 256 - 3) / 2,
      round = g.createLinearGradient(x / 2, 0, (x + w) / 2, 0)
    round.addColorStop(0, 'rgb(38,128,190)')
    round.addColorStop(0.3, 'rgb(106,128,250)')
    round.addColorStop(0.7, 'rgb(150,128,250)')
    round.addColorStop(1, 'rgb(218,128,190)')
    g.fillStyle = round
    g.fillRect(x / 2, foot - h / 2, w / 2, h / 2)
  }
})
bumps.colorSpace = T.NoColorSpace
for (const t of [books, bumps]) {
  t.wrapS = T.RepeatWrapping
  t.anisotropy = 12
}

// ---- Prints: screens, pictures, signs and labels share one sheet ------------------------------------------
const SHEET = 2048
export const prints = {}
const jobs = []
let penX = 0,
  penY = 0,
  line = 0
function print(name, w, h, paint) {
  if (penX + w > SHEET) {
    penX = 0
    penY += line
    line = 0
  }
  if (penY + h > SHEET) throw Error('No room on the print sheet for ' + name)
  const [x, y] = [penX, penY]
  prints[name] = [(x + 1) / SHEET, 1 - (y + h - 1) / SHEET, (x + w - 1) / SHEET, 1 - (y + 1) / SHEET]
  jobs.push([x, y, w, h, paint])
  penX += w
  line = Math.max(line, h)
}
const serif = 'Georgia,"Times New Roman",serif',
  sans = 'Inter,Helvetica,Arial,sans-serif'
function caption(
  g,
  text,
  x,
  y,
  size,
  color = '#fff',
  { font = sans, bold = true, width, align = 'center' } = {},
) {
  g.fillStyle = color
  g.font = `${bold ? '700 ' : ''}${size}px ${font}`
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(text, x, y, width)
}
// The brick sign from the classroom screen, with its bed of flowers.
print('sign', 1024, 576, (g, w, h) => {
  const random = rng(1831)
  const sky = g.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#a9bccb')
  sky.addColorStop(0.32, '#7f9a72')
  sky.addColorStop(1, '#4c6b38')
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 420; i++) {
    g.fillStyle = hsl(80 + random() * 50, 26 + random() * 24, 16 + random() * 34, 0.55)
    g.beginPath()
    g.ellipse(random() * w, random() * 190, 14 + random() * 38, 10 + random() * 22, 0, 0, 7)
    g.fill()
  }
  g.fillStyle = '#5c8a40'
  g.fillRect(0, 300, w, 276)
  const [l, t, r, b] = [26, 120, 998, 420]
  g.fillStyle = '#8a4a36'
  g.fillRect(l, t, r - l, b - t)
  for (let y = t; y < b; y += 13)
    for (let x = l - ((y / 13) & 1 ? 19 : 0); x < r; x += 38) {
      g.fillStyle = hsl(11 + random() * 8, 40 + random() * 14, 29 + random() * 15)
      g.fillRect(Math.max(l, x) + 1, y + 1, Math.min(36, r - x), 11)
    }
  g.fillStyle = '#cfc7b6'
  g.fillRect(l - 14, t - 16, r - l + 28, 20)
  g.fillStyle = '#e9e3d3'
  g.fillRect(92, 168, 840, 196)
  g.strokeStyle = '#a79c86'
  g.lineWidth = 7
  g.strokeRect(104, 180, 816, 172)
  caption(g, 'UNIVERSITY OF ALABAMA', w / 2, 236, 66, '#3b3630', { font: serif, width: 760 })
  g.fillRect(150, 280, 724, 3)
  caption(g, 'TEACHING · RESEARCH · SERVICE', w / 2, 317, 42, '#3b3630', { font: serif, width: 700 })
  for (let i = 0; i < 2600; i++) {
    const y = 402 + random() ** 0.8 * 172
    g.fillStyle = [
      hsl(300, 32, 74),
      hsl(50, 78, 62),
      hsl(350, 60, 60),
      '#f3eef2',
      hsl(95, 42, 34),
      hsl(105, 40, 24),
    ][Math.floor(random() * 6)]
    g.beginPath()
    g.ellipse(random() * w, y, 2 + y / 120, 2 + y / 150, random() * 3, 0, 7)
    g.fill()
  }
})
const screens = 8
for (let k = 0; k < screens; k++)
  print('screen' + k, 256, 160, (g, w, h) => {
    const random = rng(300 + k)
    const back = g.createLinearGradient(0, 0, w, h),
      hue = [214, 206, 352, 220, 200, 150, 216, 30][k]
    back.addColorStop(0, hsl(hue, 62, 40))
    back.addColorStop(1, hsl(hue + 14, 58, 17))
    g.fillStyle = back
    g.fillRect(0, 0, w, h)
    const sheet = (x, y, a, b, bar = '#dfe4ea') => {
      g.fillStyle = '#f5f7f9'
      g.fillRect(x, y, a, b)
      g.fillStyle = bar
      g.fillRect(x, y, a, 11)
    }
    if (k === 0) {
      caption(g, 'A', w / 2, 60, 74, '#f8eef0', { font: serif })
      caption(g, 'LIBRARY LOGIN', w / 2, 112, 13)
      g.fillStyle = '#ffffffcc'
      g.fillRect(78, 126, 100, 13)
    } else if (k === 2) {
      caption(g, 'ROLL TIDE', w / 2, 72, 34, '#fff', { font: serif })
      caption(g, 'University Libraries', w / 2, 104, 13, '#ffdfe4', { bold: false })
    } else {
      sheet(12 + k * 3, 10, 150 + k * 6, 116)
      for (let j = 0; j < 11; j++) {
        g.fillStyle = j % 4 ? '#8e97a3' : hsl(hue, 45, 42)
        g.fillRect(22 + k * 3, 28 + j * 8.6, 50 + random() * 82, 3.4)
      }
      if (k % 2) {
        sheet(118, 52, 122, 82, '#c8d3e0')
        for (let j = 0; j < 7; j++) {
          g.fillStyle = hsl(hue + j * 24, 55, 52)
          const b = 12 + random() * 44
          g.fillRect(128 + j * 15, 126 - b, 10, b)
        }
      }
    }
    g.fillStyle = '#0d1420dd'
    g.fillRect(0, h - 11, w, 11)
    g.fillStyle = '#e8edf5'
    for (let j = 0; j < 7; j++) g.fillRect(6 + j * 12, h - 8, 6, 5)
  })
// Framed pictures: Denny Chimes at dusk, the Quad, columns, and old portraits
for (let k = 0; k < 6; k++)
  print('picture' + k, 192, 256, (g, w, h) => {
    const random = rng(910 + k)
    g.fillStyle = '#eee8dc'
    g.fillRect(0, 0, w, h)
    g.save()
    g.beginPath()
    g.rect(24, 28, 144, 188)
    g.clip()
    const warm = [28, 210, 36, 96, 22, 222][k],
      back = g.createLinearGradient(0, 28, 0, 216)
    back.addColorStop(0, hsl(warm + 10, 34, 62))
    back.addColorStop(1, hsl(warm, 40, 30))
    g.fillStyle = back
    g.fillRect(24, 28, 144, 188)
    if (k === 0 || k === 3) {
      g.fillStyle = hsl(14, 40, 32)
      g.fillRect(88, 62, 18, 140)
      g.fillStyle = '#e8dcc4'
      g.fillRect(85, 52, 24, 14)
      g.fillRect(80, 186, 34, 24)
    } else if (k === 1 || k === 4) {
      g.fillStyle = '#efe6d2'
      g.fillRect(40, 90, 112, 14)
      for (let j = 0; j < 6; j++) g.fillRect(44 + j * 19, 104, 9, 82)
      g.fillRect(34, 186, 124, 12)
    } else {
      g.fillStyle = hsl(22, 30, 22)
      g.beginPath()
      g.ellipse(96, 214, 56, 70, 0, 0, 7)
      g.fill()
      g.fillStyle = hsl(24, 36, 62)
      g.beginPath()
      g.ellipse(96, 110, 26, 34, 0, 0, 7)
      g.fill()
      g.fillStyle = hsl(26, 28, 16)
      g.beginPath()
      g.ellipse(96, 86, 30, 22, 0, 0, 7)
      g.fill()
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = hsl(90 + random() * 30, 30, 16 + random() * 24, 0.5)
      if (k % 3 !== 2) g.fillRect(24 + random() * 144, 196 + random() * 20, 10, 7)
    }
    g.restore()
  })
function plate(
  name,
  text,
  { w = 384, h = 64, back = '#7a1429', ink = '#f8f0e0', font = sans, size = 34, sub } = {},
) {
  print(name, w, h, (g) => {
    g.fillStyle = back
    g.fillRect(0, 0, w, h)
    caption(g, text, w / 2, sub ? h * 0.38 : h / 2 + 2, size, ink, { font, width: w - 24 })
    if (sub) caption(g, sub, w / 2, h * 0.76, size * 0.46, ink, { bold: false, width: w - 30 })
  })
}
plate('exit', 'EXIT', { w: 128, h: 72, back: '#120304', ink: '#ff3b2c', size: 52 })
plate('javacity', 'JAVA CITY', { w: 512, h: 96, back: '#4a1a17', ink: '#f0c878', font: serif, size: 62 })
plate('information', 'INFORMATION', { back: '#6b1024' })
plate('circulation', 'CIRCULATION', { back: '#6b1024' })
plate('music', 'MUSIC LIBRARY', { back: '#2c3a44' })
plate('digital', 'DIGITAL HUMANITIES CENTER', { back: '#2c3a44', size: 25 })
plate('lab', 'COMPUTER LAB', { back: '#2c3a44' })
plate('classroomA', 'CLASSROOM 205', { back: '#2c3a44' })
plate('classroomB', 'CLASSROOM 204', { back: '#2c3a44' })
plate('reading', 'READING ROOM', { back: '#3b2a1c', ink: '#ecd9a8', font: serif })
plate('commons', 'LEARNING COMMONS', { back: '#2c3a44', size: 31 })
plate('special', 'SPECIAL COLLECTIONS', { back: '#3b2a1c', ink: '#ecd9a8', font: serif, size: 29 })
plate('study', 'QUIET STUDY', { back: '#2c3a44' })
plate('elevator', 'ELEVATORS', { back: '#3a3d40', size: 30 })
for (const [k, label] of ['B', '1', '2', '3'].entries())
  plate('floor' + k, label, { w: 128, h: 128, back: '#7a1429', size: 92, font: serif })
plate('name', 'AMELIA GAYLE GORGAS LIBRARY', {
  w: 640,
  back: '#33261a',
  ink: '#e2c484',
  font: serif,
  size: 35,
})
plate('stairs', 'STAIRS', { w: 192, h: 64, back: '#3a3d40', size: 30 })
plate('men', 'MEN', { w: 128, h: 72, back: '#24405c', size: 32 })
plate('women', 'WOMEN', { w: 128, h: 72, back: '#24405c', size: 28 })
plate('quiet', 'QUIET FLOOR', { w: 256, h: 64, back: '#e8e2d2', ink: '#5a1322', size: 28 })
// Range labels on the ends of the shelves
for (let k = 0; k < 8; k++)
  print('range' + k, 96, 128, (g, w, h) => {
    g.fillStyle = '#efebdf'
    g.fillRect(0, 0, w, h)
    const [a, b] = ['AS 36', 'BF 121', 'DA 566', 'E 175', 'HD 82', 'PN 1993', 'PS 3511', 'QA 76'][k].split(
      ' ',
    )
    caption(g, a + ' ' + b, w / 2, 34, 23, '#1d1b18', { width: w - 8 })
    caption(g, '—', w / 2, 62, 20, '#1d1b18')
    caption(g, a + ' ' + (+b + 40 + k * 17), w / 2, 90, 23, '#1d1b18', { width: w - 8 })
  })
print('menu', 512, 160, (g, w, h) => {
  g.fillStyle = '#1b1613'
  g.fillRect(0, 0, w, h)
  for (let c = 0; c < 3; c++) {
    caption(g, ['ESPRESSO', 'BREWED', 'BAKERY'][c], 88 + c * 168, 24, 19, '#eebf69', { font: serif })
    for (const [i, item] of [
      ['Latte', 'Mocha', 'Cappuccino', 'Americano', 'Chai'],
      ['House', 'Dark roast', 'Decaf', 'Iced coffee', 'Hot tea'],
      ['Muffin', 'Scone', 'Bagel', 'Cookie', 'Biscotti'],
    ][c].entries()) {
      caption(g, item, 18 + c * 168, 51 + i * 22, 15, '#ece2cf', { align: 'left', bold: false })
      caption(g, (2 + ((i * 7 + c * 3) % 5) * 0.4).toFixed(2), 160 + c * 168, 51 + i * 22, 15, '#ece2cf', {
        align: 'right',
        bold: false,
      })
    }
  }
})
print('directory', 256, 320, (g, w, h) => {
  g.fillStyle = '#23262a'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#7a1429'
  g.fillRect(0, 0, w, 58)
  caption(g, 'GORGAS LIBRARY', w / 2, 30, 23, '#f7ecd8', { font: serif, width: 230 })
  for (const [i, [k, a, b]] of [
    ['3', 'Stacks · Quiet study', 'Special collections'],
    ['2', 'Reading room · Quad entrance', 'Classrooms · Learning commons'],
    ['1', 'Computer lab · Java City', 'Music library · Street entrance'],
    ['B', 'Stacks', 'Compact shelving'],
  ].entries()) {
    const y = 88 + i * 60
    caption(g, k, 30, y, 36, '#e9c77b', { font: serif })
    caption(g, a, 60, y - 10, 15, '#f2efe8', { align: 'left', width: 188 })
    caption(g, b, 60, y + 11, 13, '#b8bcc2', { align: 'left', bold: false, width: 188 })
  }
})
print('board', 384, 256, (g, w, h) => {
  const random = rng(52)
  g.fillStyle = '#a37a4c'
  g.fillRect(0, 0, w, h)
  speckle(g, w, h, random, 5000, 2.4, ['#7d5a33', '#c39a69'], 0.4)
  for (let i = 0; i < 17; i++) {
    g.save()
    g.translate(34 + (i % 6) * 62, 44 + Math.floor(i / 6) * 82)
    g.rotate((random() - 0.5) * 0.16)
    g.fillStyle = ['#f6f3ea', '#e9d879', '#c7dff0', '#efb7b0', '#d5ebc8', '#fff'][i % 6]
    g.fillRect(-24, -32, 48, 62)
    g.fillStyle = '#3b3f46'
    g.fillRect(-18, -26, 36, 7)
    for (let j = 0; j < 6; j++) g.fillRect(-18, -13 + j * 6, 18 + random() * 18, 2)
    g.fillStyle = '#c02c3e'
    g.beginPath()
    g.arc(0, -29, 3, 0, 7)
    g.fill()
    g.restore()
  }
})
print('whiteboard', 512, 224, (g, w, h) => {
  g.fillStyle = '#f1f3f3'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = '#2b4d8f'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(40, 180)
  g.lineTo(40, 60)
  g.moveTo(40, 180)
  g.lineTo(200, 180)
  g.moveTo(44, 170)
  g.quadraticCurveTo(110, 160, 190, 70)
  g.stroke()
  caption(g, 'GROUP 4 — meet Thurs. 7 PM', 350, 46, 22, '#b02a35', {
    font: '"Comic Sans MS",cursive',
    bold: false,
  })
  caption(g, 'pp. 114–162', 330, 92, 22, '#2b4d8f', { font: '"Comic Sans MS",cursive', bold: false })
  caption(g, 'draft due Monday!', 350, 138, 22, '#25683c', { font: '"Comic Sans MS",cursive', bold: false })
})
print('lift', 96, 40, (g, w, h) => {
  g.fillStyle = '#0c0d0e'
  g.fillRect(0, 0, w, h)
  caption(g, '1 ▲', w / 2, 21, 27, '#ff9b3d')
})
print('poster0', 192, 288, (g, w, h) => {
  g.fillStyle = '#8c1530'
  g.fillRect(0, 0, w, h)
  caption(g, 'READ', w / 2, 62, 58, '#fff6e4', { font: serif })
  g.fillStyle = '#f0d9a4'
  g.fillRect(30, 120, 132, 96)
  g.fillStyle = '#8c1530'
  g.fillRect(94, 120, 4, 96)
  caption(g, 'ASK A LIBRARIAN', w / 2, 252, 18, '#fff6e4', { width: 170 })
})
print('poster1', 192, 288, (g, w, h) => {
  g.fillStyle = '#20415a'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 9; i++) {
    g.fillStyle = ['#e9b44c', '#e4ddcb', '#9b2f3f'][i % 3]
    g.fillRect(24 + i * 16, 96 + ((i * 37) % 50), 13, 120 - ((i * 37) % 50))
  }
  caption(g, 'FINALS WEEK', w / 2, 40, 27, '#f7f1e3', { width: 170 })
  caption(g, 'OPEN 24 HOURS', w / 2, 252, 20, '#f7f1e3', { width: 170 })
})
export const printSheet = texture(SHEET, SHEET, (g) => {
  g.fillStyle = '#fff'
  g.fillRect(0, 0, SHEET, SHEET)
  for (const [x, y, w, h, paint] of jobs) {
    g.save()
    g.translate(x, y)
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    paint(g, w, h)
    g.restore()
  }
})
printSheet.anisotropy = 12

// ---- Materials -------------------------------------------------------------------------------------------
// Kinds, passed along with every vertex. The third and fourth numbers of `look` are the height above the floor
// and the distance below the ceiling, or how strongly a print glows.
export const KIND = {
  plain: 0,
  wood: 1,
  metal: 2,
  wall: 3, // Rubber skirting
  rail: 4, // Skirting, chair rail and crown moulding in white
  ashlar: 5,
  twotone: 6, // Gloss paint to shoulder height, as in stairs and cellars
  panelled: 7, // Oak to waist height
  print: 8,
  cloth: 9,
  block: 10, // Painted concrete block
}
const vertexPars = `
  attribute vec4 look;
  varying vec3 room, facing;
  varying vec4 vLook;
`
// Take the stored light for this spot, bend it to the surface, and add a highlight from its main direction.
const lighting = `
  #include <lights_fragment_end>
  {
    vec3 side=normalize(facing), at=berth(room+side*.3);
    vec4 near=texture(glowMap,at), way=texture(fromMap,at);
    vec3 arriving=near.rgb+near.a*flicker*vec3(.93,1.,.9);
    float all=max(1e-4,dot(arriving,vec3(.2126,.7152,.0722)));
    float lean=min(.96,length(way.xyz)/all);
    vec3 toward=normalize(way.xyz+vec3(0.,1e-4,0.));
    vec3 bent=normalize(turnIn(inverseTransformDirection(normal,viewMatrix)));
    float q=max(0.,.5+.5*dot(bent,toward)), p=1.+2.*lean, rest=(1.-lean)/(1.+lean);
    float reach=.25*(rest+(1.-rest)*(p+1.)*pow(q,p));
    float shut=cavity;
    reflectedLight.indirectDiffuse=arriving*reach*shut*BRDF_Lambert(material.diffuseColor);
    vec3 gaze=normalize(turnIn(inverseTransformDirection(normalize(vViewPosition),viewMatrix)));
    vec3 half3=normalize(gaze+toward);
    float wide=mix(1.,max(.08,material.roughness*material.roughness),lean*lean);
    float nh=max(0.,dot(bent,half3)), lobe=nh*nh*(wide*wide-1.)+1.;
    float shine=wide*wide/(PI*lobe*lobe);
    float edge=pow(1.-clamp(dot(bent,gaze),0.,1.),5.);
    vec3 tint=material.specularColor+(1.-material.specularColor)*edge*(1.-material.roughness)*.7;
    reflectedLight.indirectSpecular=arriving*shut*tint*(.25*lean*shine*max(0.,dot(bent,toward))+.075*(1.-.6*material.roughness));
  }
`
function patch(
  m,
  key,
  {
    pars = '',
    color,
    rough = 'vLook.x',
    metal = '0.',
    cavity = '1.',
    add = '',
    uniforms = {},
    head = '',
    shift = '',
  },
) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, uniforms, m.userData.uniforms)
    s.vertexShader =
      vertexPars +
      head +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n room=transformed; facing=objectNormal; vLook=look; ${shift}`,
      )
    s.fragmentShader =
      'varying vec3 room, facing; varying vec4 vLook; uniform sampler2D breakup;\nfloat cavity=1.;\n' +
      airChunk +
      pars +
      s.fragmentShader
        .replace('#include <map_fragment>', 'diffuseColor.rgb*=vColor;\n' + color)
        .replace('#include <color_fragment>', '')
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${rough};`)
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=${metal};`)
        .replace('#include <lights_fragment_end>', `cavity=${cavity};\n` + lighting + add)
        .replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\n gl_FragColor.a=2.; // Tells the camera this pixel is lit already.',
        )
  }
  m.customProgramCacheKey = () => 'gorgas-' + key
  return m
}
const base = { vertexColors: true, roughness: 1, metalness: 0, fog: false }
// Walls, furniture and fittings. One program draws all of them.
const roomColor = `
  vec4 sampledDiffuseColor=texture2D(map,vMapUv);
  float kind=floor(vLook.y+.5);
  diffuseColor.rgb*=sampledDiffuseColor.rgb;
  float cloud=texture2D(breakup,(room.xz+room.yy*vec2(.7,-.6))*.21).r, grit=texture2D(breakup,vec2(room.x+room.z,room.y)*1.7).r;
  float up=vLook.z, down=vLook.w;
  if(kind>9.5){
    vec2 course=vec2(room.x+room.z,room.y)/vec2(.41,.205);
    course.x+=.5*mod(floor(course.y),2.);
    vec2 w=fwidth(course), f=abs(fract(course)-.5);
    vec2 joint=smoothstep(vec2(.474,.45)-w,vec2(.5),f)*clamp(1.-2.*w,0.,1.);
    diffuseColor.rgb*=(.9+.16*cloud)*(1.-.3*max(joint.x,joint.y));
  }else if(kind<.5||kind>8.5) diffuseColor.rgb*=.9+.2*grit;
  else if(kind<1.5){
    float grain=texture2D(breakup,vec2(vMapUv.x*.11,vMapUv.y*2.1)).r, fine=texture2D(breakup,vec2(vMapUv.x*.5,vMapUv.y*11.)).r;
    diffuseColor.rgb*=.62+.52*grain+.22*fine;
  }else if(kind<2.5) diffuseColor.rgb*=.86+.24*texture2D(breakup,vec2(vMapUv.x*.2,vMapUv.y*9.)).r;
  else if(kind<7.5){
    diffuseColor.rgb*=.9+.14*cloud+.05*grit;
    // Shade gathers in the corners along the floor and the ceiling.
    cavity=mix(.66,1.,smoothstep(0.,.55,up))*mix(.74,1.,smoothstep(0.,.6,down));
    float edge=fwidth(up);
    if(kind>4.5&&kind<5.5){
      // Limestone courses
      vec2 course=vec2(room.x+room.z,room.y-floorOf(room.y))/vec2(1.24,.62);
      course.x+=.5*mod(floor(course.y),2.);
      vec2 f=abs(fract(course)-.5), joint=smoothstep(vec2(.5)-vec2(.006,.012)-fwidth(course),vec2(.5),f);
      diffuseColor.rgb*=(.94+.1*texture2D(breakup,floor(course)*.37).r)*(1.-.34*max(joint.x,joint.y));
    }
    if(kind>5.5&&kind<6.5){
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.46,.5,.5),diffuseColor.rgb,smoothstep(-edge,edge,up-1.32));
      diffuseColor.rgb*=1.-.55*smoothstep(.02+edge,.012,abs(up-1.32));
      diffuseColor.rgb*=1.-.3*smoothstep(.5,.75,cloud)*smoothstep(1.2,0.,up);
    }
    if(kind>6.5){
      vec3 oak=vec3(.235,.118,.052)*(.62+.8*texture2D(breakup,vec2((room.x+room.z)*.9,room.y*.12)).r);
      vec2 panel=abs(fract(vec2((room.x+room.z)/.62,up/1.02))-.5);
      float groove=smoothstep(.05,.0,abs(max(panel.x-.02,panel.y)-.38));
      oak*=1.-.5*groove;
      diffuseColor.rgb=mix(oak,diffuseColor.rgb,smoothstep(-edge,edge,up-1.06));
      float cap=smoothstep(.045,.035,abs(up-1.08));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.13,.06)*(1.+.9*smoothstep(1.07,1.11,up)),cap);
    }
    bool white=kind>3.5&&kind<4.5;
    if(white){
      float rail=smoothstep(.052,.046,abs(up-.92)), crown=smoothstep(.2,.19,down);
      float lip=.72+.4*smoothstep(-.05,.03,up-.92);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.8,.76)*lip,rail);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.82,.78)*(.72+.3*step(.5,fract(down*17.))),crown);
    }
    if(kind<6.5&&up<.115+edge){
      vec3 board=white||kind>4.5&&kind<5.5?vec3(.7,.68,.63):vec3(.045,.043,.042);
      diffuseColor.rgb=mix(diffuseColor.rgb,board*(.75+2.6*up),smoothstep(.112+edge,.112-edge,up));
    }
  }
`
export function roomMaterial(map, props = {}, options = {}) {
  return patch(new T.MeshStandardMaterial({ ...base, map, ...props }), 'room' + (options.key || ''), {
    color: roomColor,
    metal: 'kind>1.5&&kind<2.5?.55:0.',
    cavity: 'cavity',
    // Prints light themselves by the amount given with their corners.
    add: 'if(kind>7.5&&kind<8.5)totalEmissiveRadiance+=diffuseColor.rgb*vLook.z;',
    ...options,
  })
}
export function bookMaterial() {
  return patch(
    new T.MeshStandardMaterial({
      ...base,
      map: books,
      normalMap: bumps,
      normalScale: new T.Vector2(0.9, 0.9),
      alphaTest: 0.5,
    }),
    'books',
    {
      color: `
        vec4 sampledDiffuseColor=texture2D(map,vMapUv);
        diffuseColor*=sampledDiffuseColor;
        // Each shelf throws shade on the books under it.
        cavity=mix(.34,1.,smoothstep(0.,.16,vLook.w))*mix(.7,1.,smoothstep(0.,.05,vLook.z));
      `,
      rough: '.62-.22*smoothstep(.0,.2,sampledDiffuseColor.r)',
      cavity: 'cavity',
    },
  )
}
// Floors and ceilings. Polished ones mirror the lamps overhead, softened with distance and cut off by furniture.
export const slabs = {
  polished: { map: polished, size: 3.1, tone: 0xffffff, gloss: 1.15, rough: 0.36 },
  terrazzo: { map: terrazzo, size: 1.52, tone: 0xf4ede0, gloss: 0.4, rough: 0.34 },
  navy: { map: navy, size: 1.9, tone: 0xffffff, gloss: 0, rough: 0.96 },
  wine: { map: wine, size: 1.9, tone: 0xffffff, gloss: 0, rough: 0.96 },
  carpet: { map: carpet, size: 2.3, tone: 0xffffff, gloss: 0, rough: 0.96 },
  marble: { map: marble, size: 2.4, tone: 0xffffff, gloss: 0.42, rough: 0.3 },
  wood: { scan: 'wood_floor', size: 2.6, tone: 0xc99a6c, gloss: 0.26, rough: 0.42 },
  grid: { tone: 0xc9c7c1, gloss: 0, rough: 0.95, over: 1 },
  painted: { tone: 0xcfcbbf, gloss: 0, rough: 0.8, over: 2 },
  plain: { tone: 0xded7c8, gloss: 0, rough: 0.9, over: 3 },
}
export const blank = texture(4, 4, (g) => {
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 4, 4)
})
const slabPars = `
  uniform sampler2D shadeMap, mirrorMap;
  uniform float gloss, lampY, over;
  vec2 mapAt(vec2 p){ return (p-vec2(${n(U)},${n(V)}))/vec2(${n(nu * cell)},${n(nv * cell)}); }
`
const slabColor = `
  vec4 sampledDiffuseColor=texture2D(map,vMapUv);
  diffuseColor.rgb*=sampledDiffuseColor.rgb;
  float cloud=texture2D(breakup,room.xz*.057).r, grit=texture2D(breakup,room.xz*.41).r;
  vec3 ground=texture2D(shadeMap,mapAt(room.xz)).rgb;
  if(over<.5) diffuseColor.rgb*=.84+.32*cloud;
  else if(over<1.5){
    // Lay-in tiles on a 63 cm grid, with a vent here and there
    vec2 tile=room.xz/${tile}, f=abs(fract(tile)-.5), w=fwidth(tile);
    float far=clamp(1.-max(w.x,w.y)*2.4,0.,1.);
    vec2 bar=smoothstep(vec2(.483)-w,vec2(.488)+w*.5,f);
    vec3 q=fract(floor(tile).xyx*.1031);
    q+=dot(q,q.yzx+33.33);
    float hash=fract((q.x+q.y)*q.z), pits=texture2D(breakup,room.xz*2.9).r;
    diffuseColor.rgb*=.93+.07*hash+.13*(pits-.5)*far;
    if(hash<.0075)diffuseColor.rgb*=mix(.6,.44+.26*step(.5,fract(room.x*14.)),far);
    diffuseColor.rgb*=1.-.27*min(1.,bar.x+bar.y)*far;
  }else if(over<2.5){
    diffuseColor.rgb*=.78+.34*cloud;
    // Board marks from the formwork, and old water stains
    diffuseColor.rgb*=1.-.1*smoothstep(.46,.5,abs(fract(room.x/1.05)-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.62,.45),smoothstep(.62,.74,texture2D(breakup,room.xz*.11+.3).r));
  }else diffuseColor.rgb*=.92+.12*cloud;
`
// A worn polish smears every lamp into a long streak toward the eye. Follow the mirrored line of sight over the
// floor once, adding up what stands in the way, and look at the lamps through five slightly different tilts of it.
const slabMirror = `
  if(gloss>0.){
    vec3 eye=inFrame(cameraPosition), ray=room-eye;
    float along=max(.05,length(ray.xz)), rise=lampY-room.y, tilt=atan(abs(ray.y),along);
    vec2 way=ray.xz/along, span=vec2(${n(nu * cell)},${n(nv * cell)});
    float tall=ceilingOf(room.y)-floorOf(room.y), shut[5];
    float reach=min(15.,rise/tan(max(.12,tilt-.12)));
    for(int k=0;k<5;k++)shut[k]=0.;
    for(int i=0;i<14;i++){
      float a=(float(i)+.5)/14., s=reach*a*(.4+.6*a), gap=reach*(.4+1.2*a)/14.;
      vec4 thing=textureLod(shadeMap,mapAt(room.xz+way*s),clamp(log2(gap*11.),0.,5.));
      float top=thing.b/max(.004,thing.a)*tall, edge=.14+.1*s;
      for(int k=0;k<5;k++)
        shut[k]+=thing.a*(1.-smoothstep(top-edge,top+edge,s*tan(max(.05,tilt+(float(k)-2.)*.12))));
    }
    float lampGlow=0., sky=0.;
    for(int k=0;k<5;k++){
      float t=float(k)-2., lean=max(.05,tilt+t*.12), run=min(30.,rise/tan(lean));
      float share=exp(-t*t*.36)*.38*exp(-6.*shut[k]);
      // Each look covers a long, narrow patch of the ceiling.
      float wide=.1+run*(.05+.26*sin(lean)), deep=min(wide*14.,max(wide,run*run/rise*.13));
      vec2 hit=mapAt(room.xz+way*run);
      lampGlow+=share*textureGrad(mirrorMap,hit,vec2(-way.y,way.x)*wide/span,way*deep/span).r;
      sky+=share;
    }
    float graze=pow(max(0.,1.-sin(tilt)),5.), sheen=gloss*(.06+.72*graze)*(.62+.42*cloud+.3*grit);
    vec2 there=clamp(room.xz+way*min(6.,rise/tan(max(.05,tilt))),vec2(-39.,-26.),vec2(39.,21.));
    vec3 air=airLight(vec3(there,room.y+1.6));
    reflectedLight.indirectSpecular+=sheen*(vec3(8.,8.1,7.2)*lampGlow+air*.06*(.4+.6*sky));
  }
`
const cache = new Map()
export function slabMaterial(name, level) {
  const { map, scan, size = 1, tone, gloss, rough, over = 0 } = slabs[name]
  if (scan && !cache.has(scan)) cache.set(scan, scanned(scan))
  const picture = scan ? cache.get(scan).map : map || blank
  const m = new T.MeshStandardMaterial({ ...base, map: picture, color: tone, roughness: rough })
  const heights = lamps.filter(
    (l, i) => i < outdoors && l.level === level && !['exit', 'sconce'].includes(l.kind),
  )
  m.userData = {
    size,
    uniforms: {
      shadeMap: { value: groundMaps[level].shade },
      mirrorMap: { value: groundMaps[level].mirror },
      gloss: { value: gloss },
      over: { value: over },
      lampY: { value: heights.reduce((sum, l) => sum + l.box[4], 0) / heights.length },
    },
  }
  return patch(m, 'slab', {
    pars: slabPars,
    color: slabColor,
    rough: 'roughness*(.82+.36*grit)',
    cavity: 'over<.5?ground.r:ground.g',
    add: slabMirror,
  })
}
