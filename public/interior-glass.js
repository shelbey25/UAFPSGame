// Windows, glass doors and glazed partitions that can be shot out. A pane that breaks takes its glazing bars along,
// leaves a jagged edge in the frame and throws its pieces to the floor.
import * as T from './three.module.js'
import { KIND, airChunk, insideChunk } from './interior-finishes.js'
import { facing, flat, rim } from './interior-shell.js'
import { sun, veil } from './materials.js'
import { rng } from './random.js'

// Red: how brightly a lamp burns. Green: still in one piece. Blue: flickers.
export const lookup = `
  attribute float piece;
  uniform highp sampler2D state;
  vec4 stateOf(){ return texelFetch(state,ivec2(int(piece+.5),0),0); }
`
export const gone = 'if(stateOf().g<.5)transformed=vec3(0.,-9999.,0.);'

// ---- Glazing bars: one half faces out and takes the daylight, the other belongs to the room ---------------
// `tones` has the colour outside and a function for the colour inside, by floor. `edge` darkens the narrow sides of the
// outer half, which would shimmer brightly in a room if they were white.
export function bars({ levels, panes }, tones, outer, floors) {
  for (const p of panes) {
    if (p.kind !== 'sash') continue
    const { w, y0, y1, out, level, style } = p,
      h = y1 - y0,
      nx = Math.max(2, Math.round(w / 0.41)),
      ny = Math.max(1, Math.round(h / 0.44)),
      at = facing(p),
      back = facing({ ...p, out: -out })
    const both = [[outer, at, tones.outside, KIND.plain, tones.edge ?? 1]]
    if (level < levels.length) both.push([floors[level], back, tones.inside(level), KIND.plain, 1])
    for (const [pen, q, hex, kind, edge] of both) {
      const rgb = new T.Color(hex).toArray(),
        look = [0.55, kind, 1, 1],
        draw = (c) => pen.quad('bars', c, [0, 0, 1, 0, 1, 1, 0, 1], rgb, look),
        dark = rgb.map((v) => v * edge),
        side = (c) => pen.quad('bars', c, [0, 0, 1, 0, 1, 1, 0, 1], dark, look)
      pen.move(0, 0, 0)
      pen.piece = p.id
      if (style === 'door') {
        leaves(q, w, y0, y1, draw, side)
        pen.piece = null
        continue
      }
      for (let i = 1; i < nx; i++) {
        const x = w * (i / nx - 0.5),
          { left, right } = rim(q, x + 0.018, x - 0.018, y0, y1, 0, 0.034)
        draw(flat(q, x - 0.018, x + 0.018, y0, y1, 0.034))
        side(left)
        side(right)
      }
      for (let j = 1; j < ny; j++) {
        // The sashes meet halfway up.
        const mid = j === Math.round(ny / 2),
          t = mid ? 0.034 : 0.018,
          y = y0 + (h * j) / ny,
          { sill, head } = rim(q, -w / 2, w / 2, y + t, y - t, 0, mid ? 0.045 : 0.034)
        draw(flat(q, -w / 2, w / 2, y - t, y + t, mid ? 0.045 : 0.034))
        side(sill)
        side(head)
      }
      pen.piece = null
    }
  }
}

// A pair of glass doors, two panes across and five up in each, with a panel along the bottom and a handle
function leaves(q, w, y0, y1, draw, edge) {
  const slab = (x0, x1, a, b, d) => {
    draw(flat(q, x0, x1, a, b, d))
    const { left, right, sill, head } = rim(q, x1, x0, b, a, 0, d)
    for (const c of [left, right, sill, head]) edge(c)
  }
  const foot = y0 + 0.24,
    top = y1 - 0.09
  slab(-w / 2, w / 2, y0, foot, 0.042)
  slab(-w / 2, w / 2, top, y1, 0.042)
  slab(-0.07, 0.07, foot, top, 0.042)
  slab(-0.004, 0.004, y0, y1, 0.046)
  for (const s of [-1, 1]) {
    slab(...[s * (w / 2 - 0.08), (s * w) / 2].sort((a, b) => a - b), foot, top, 0.042)
    slab(...[s * 0.035, s * 0.055].sort((a, b) => a - b), y0 + 0.92, y0 + 1.14, 0.06)
    const mid = (s * (w / 2 - 0.01)) / 2
    slab(mid - 0.014, mid + 0.014, foot, top, 0.034)
  }
  for (let j = 1; j < 5; j++) {
    const y = foot + ((top - foot) * j) / 5
    slab(-w / 2 + 0.08, w / 2 - 0.08, y - 0.014, y + 0.014, 0.034)
  }
}

// ---- Glass -----------------------------------------------------------------------------------------------
// Each corner carries metres from the lower left, the height as a share, and what it belongs to: 0 window,
// 1 door, 2 partition, 3 a window between two rooms, plus 4 for the splinters left in the frame.
function sheet({ panes }) {
  const random = rng(404),
    at = [],
    normal = [],
    spot = [],
    piece = [],
    index = []
  for (const p of panes) {
    const { w, y0, y1, id, kind } = p,
      q = facing(p),
      face = q(0, 0, 1).map((v, i) => v - q(0, 0, 0)[i]),
      sort = { sash: 0, door: 1, screen: 2, oval: 3 }[kind],
      h = y1 - y0
    const point = (x, y, extra = 0) => {
      at.push(...q(x - w / 2, y0 + y, 0))
      normal.push(...face)
      spot.push(x, y, y / h, sort + extra)
      piece.push(id)
      return at.length / 3 - 1
    }
    if (kind === 'oval') {
      const many = 28,
        rim = (i, r = 1, extra = 0) => {
          const t = (i / many) * Math.PI * 2
          return point(w * (0.5 + 0.5 * r * Math.cos(t)), h * (0.5 + 0.5 * r * Math.sin(t)), extra)
        }
      const mid = point(w / 2, h / 2)
      for (let i = 0; i < many; i++) index.push(mid, rim(i), rim(i + 1))
      for (let i = 0; i < many; i++)
        if (random() < 0.8)
          index.push(rim(i, 1, 4), rim(i + 1, 1, 4), rim(i + random(), 0.6 + 0.3 * random(), 4))
      continue
    }
    const [a, b, c, d] = [point(0, 0), point(w, 0), point(w, h), point(0, h)]
    index.push(a, b, c, a, c, d)
    // Splinters stand around the edge, longest at the bottom and in the corners.
    for (const [x, y, dx, dy, len] of [
      [0, 0, 1, 0, w],
      [w, 0, 0, 1, h],
      [w, h, -1, 0, w],
      [0, h, 0, -1, h],
    ]) {
      const inward = [-dy, dx]
      for (let s = 0; s < len - 0.05;) {
        const wide = Math.min(len - s, 0.09 + random() * 0.24),
          near = Math.min(s, len - s - wide) < 0.12,
          deep = (0.025 + random() ** 2.2 * (dx > 0 ? 0.3 : 0.19)) * (near ? 1.5 : 1),
          tip = s + wide * (0.15 + random() * 0.7)
        if (random() < 0.86) {
          const corner = (t, k) =>
            point(
              Math.min(w, Math.max(0, x + dx * t + inward[0] * k)),
              Math.min(h, Math.max(0, y + dy * t + inward[1] * k)),
              4,
            )
          index.push(corner(s, 0), corner(s + wide, 0), corner(tip, deep))
        }
        s += wide * (0.75 + random() * 0.3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setAttribute('spot', new T.Float32BufferAttribute(spot, 4))
  g.setAttribute('piece', new T.Float32BufferAttribute(piece, 1))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}
// Reflections add to what is behind the pane, and the frame's alpha stays as it is for the camera.
const blend = { ...veil, blendSrc: T.OneFactor }
function clear(state, shared) {
  const m = new T.MeshStandardMaterial({
    color: 0,
    roughness: 0.06,
    metalness: 0,
    side: T.DoubleSide,
    envMapIntensity: 1.5,
    fog: false,
    ...blend,
  })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { state, sunWorld: { value: sun } })
    s.vertexShader =
      `attribute vec4 spot; varying vec4 vSpot; varying vec3 room;\n${lookup}` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSpot=spot;room=transformed;
        // Whole panes and splinters take turns.
        if((stateOf().g<.5)!=(spot.w>3.5))transformed=vec3(0.,-9999.,0.);`,
      )
    s.fragmentShader =
      'varying vec4 vSpot; varying vec3 room; uniform vec3 sunWorld; uniform sampler2D breakup;\n' +
      airChunk +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float kind=mod(vSpot.w,4.), splinter=step(3.5,vSpot.w);
        vec3 gaze=normalize(vViewPosition);
        float graze=pow(max(0.,1.-abs(dot(gaze,normal))),5.);
        float smear=texture2D(breakup,vSpot.xy*.37+room.xz*.13).r;
        float cover=.035+.6*graze+.05*smoothstep(.45,.75,smear);
        if(gl_FrontFacing&&kind<1.5){
          // Out here it mirrors the sky. From a distance the room behind can't be made out.
          vec3 mirror=inverseTransformDirection(reflect(-gaze,normal),viewMatrix);
          float glint=max(0.,dot(sunWorld,mirror));
          outgoingLight+=vec3(1.,.64,.27)*(pow(glint,640.)*12.+pow(glint,24.)*.3);
          outgoingLight+=vec3(.09,.15,.22)*smoothstep(-.1,.4,mirror.y)*(.25+graze);
          float far=smoothstep(40.,68.,length(vViewPosition));
          outgoingLight+=far*vec3(.05,.075,.1)*mix(.5,1.6,vSpot.z);
          cover=mix(cover,1.,far);
        }else{
          vec3 near=airLight(room+vec3(0.,-.2,0.));
          outgoingLight=near*(.006+.12*graze+.012*smoothstep(.4,.8,smear));
          if(kind>1.5&&kind<2.5){
            // A frosted band keeps people from walking into the partitions.
            float band=smoothstep(.02,.0,abs(vSpot.y-1.02)-.07);
            cover=max(cover,.55*band);
            outgoingLight+=near*.11*band;
          }
        }
        // Broken edges catch the light.
        outgoingLight+=splinter*vec3(.16,.2,.21)*(.3+smear);
        cover=max(cover,.3*splinter);
        gl_FragColor=vec4(outgoingLight,cover);`,
      )
  }
  m.customProgramCacheKey = () => 'indoor-glass'
  return m
}

// ---- Falling pieces --------------------------------------------------------------------------------------
const POOL = 1100,
  LIFE = 11,
  drag = 1.5
function shower({ landing, levels, storey }, shared) {
  const g = new T.InstancedBufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.5, -0.42, 0, 0.46, -0.5, 0, 0.3, 0.38, 0, -0.24, 0.5, 0], 3),
  )
  g.setIndex([0, 1, 2, 0, 2, 3])
  const fields = Object.fromEntries(
    ['start', 'speed', 'spin', 'size'].map((name) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(POOL * 4), 4)
      a.setUsage(T.DynamicDrawUsage)
      g.setAttribute(name, a)
      return [name, a]
    }),
  )
  fields.start.array.fill(-1e4)
  g.instanceCount = POOL
  const time = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { ...shared, time },
    side: T.DoubleSide,
    ...blend,
    vertexShader: `
      attribute vec4 start, speed, spin, size;
      uniform float time;
      varying vec3 room, face;
      varying vec2 tint;
      vec3 turned(vec3 v,vec3 k,float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
      void main(){
        float t=time-start.w, fall=min(t,speed.w), rest=max(0.,t-speed.w);
        // Air slows the pieces down. On the floor they skid a little and lie flat.
        vec3 p=start.xyz+speed.xyz*vec3(1.,0.,1.)*(1.-exp(-${drag}*fall))/${drag};
        p.y+=speed.y*fall-4.9*fall*fall;
        p.xz+=speed.xz*.05*(1.-exp(-7.*rest));
        float keep=1.-smoothstep(${LIFE - 1.6},${LIFE}.,t);
        vec3 q=position*vec3(size.xy,1.)*keep;
        face=vec3(0.,0.,1.);
        if(rest>0.){ q=turned(vec3(q.x,0.,q.y),vec3(0.,1.,0.),spin.w); q.y+=.006; face=vec3(0.,1.,0.); }
        else{ float a=spin.w*(1.+t); q=turned(q,spin.xyz,a); face=turned(face,spin.xyz,a); }
        room=p+q;tint=size.zw;
        gl_Position=t<0.||t>${LIFE}.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(room,1.);
      }`,
    fragmentShader: `
      ${airChunk}
      ${insideChunk}
      varying vec3 room, face;
      varying vec2 tint;
      void main(){
        vec3 eye=normalize(inFrame(cameraPosition)-room), n=normalize(face);
        vec3 light=mix(vec3(1.5,1.6,1.8),airLight(room+vec3(0.,.1,0.))*.55,within(room));
        float edge=pow(max(0.,1.-abs(dot(n,eye))),3.), flash=pow(abs(dot(n,normalize(eye+vec3(-.6,.7,.3)))),40.);
        vec3 c=light*(.035+.25*edge+1.6*flash);
        // Lamps leave crumbs of white glass.
        c=mix(c,light*vec3(.3,.3,.29),tint.x);
        gl_FragColor=vec4(c,mix(.12+.4*edge,.95,tint.x));
      }`,
  })
  // On show until the first update, so its shader is ready before anything breaks.
  const mesh = new T.Mesh(g, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  let next = 0,
    until = -1
  const land = (u, v, y, level) => {
    const k = storey(u, v, y - 0.2)
    return k >= 0 ? levels[Math.min(k, Math.max(0, level))].y : landing(u, v, y)
  }
  // Throw `many` pieces from around a spot. `cast` returns where each starts, how fast it flies and its size.
  function burst(many, now, level, white, cast) {
    for (let i = 0; i < many; i++) {
      const [x, y, z, a, b, c, w, h] = cast(i),
        j = next++ % POOL
      const reach = 0.62
      const floor = land(x + a * reach, z + c * reach, y, level),
        drop = (b + Math.sqrt(Math.max(0, b * b + 19.6 * Math.max(0, y - floor)))) / 9.8
      const axis = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
      fields.start.setXYZW(j, x, y, z, now)
      fields.speed.setXYZW(j, a, b, c, drop)
      fields.spin.setXYZW(j, axis.x, axis.y, axis.z, (Math.random() - 0.5) * 22)
      fields.size.setXYZW(j, w, h, white, Math.random())
    }
    for (const a of Object.values(fields)) a.needsUpdate = true
    until = now + LIFE
  }
  return {
    mesh,
    burst,
    update(now) {
      time.value = now
      mesh.visible = now < until
    },
    clear() {
      fields.start.array.fill(-1e4)
      fields.start.needsUpdate = true
      until = -1
    },
  }
}

export function glazing(plan, group, state, outer, shared) {
  const { lamps, panes } = plan
  const glass = new T.Mesh(sheet(plan), clear(state, shared))
  glass.renderOrder = 2
  const wood = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
  wood.onBeforeCompile = (s) => {
    s.uniforms.state = state
    s.vertexShader =
      lookup + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + gone)
  }
  const frames = [...outer.forms.values()].map((form) => {
    const m = new T.Mesh(form.geometry(), wood)
    m.receiveShadow = true
    return m
  })
  const pieces = shower(plan, shared)
  group.add(glass, ...frames, pieces.mesh)
  const rand = (a) => (Math.random() - 0.5) * a
  return {
    // Break one piece. The hit is a point and a direction in the building's frame.
    shatter(id, [x, y, z], [dx, dy, dz], now) {
      const p = panes[id]
      if (!p) {
        const l = lamps[id - panes.length],
          [u0, u1, v0, v1, y0, y1] = l.box
        return pieces.burst(l.kind === 'exit' ? 7 : 15, now, l.level, l.kind === 'exit' ? 0 : 1, () => [
          u0 + Math.random() * (u1 - u0),
          y0 + Math.random() * (y1 - y0) - 0.03,
          v0 + Math.random() * (v1 - v0),
          rand(2.2) + dx * 0.05,
          rand(1.2) - 0.2,
          rand(2.2) + dz * 0.05,
          0.02 + Math.random() * 0.05,
          0.02 + Math.random() * 0.05,
        ])
      }
      const { w, y0, y1 } = p,
        q = facing(p),
        out = q(0, 0, 1).map((v, i) => v - q(0, 0, 0)[i]),
        h = y1 - y0,
        nx = Math.max(3, Math.round(w / 0.24)),
        ny = Math.max(5, Math.round(h / 0.3)),
        push = Math.max(-7, Math.min(7, dx * out[0] + dz * out[2])),
        [cu, , cv] = q(0, 0, 0),
        hit = [(x - cu) * Math.abs(out[2]) + (z - cv) * Math.abs(out[0]), y]
      pieces.burst(nx * ny, now, p.level, 0, (i) => {
        const a = ((i % nx) + Math.random()) / nx - 0.5,
          b = (Math.floor(i / nx) + Math.random()) / ny,
          [u, up, v] = q(a * w, y0 + b * h, 0)
        const side = (u - cu) * Math.abs(out[2]) + (v - cv) * Math.abs(out[0]),
          near = Math.exp(-(((side - hit[0]) ** 2 + (up - hit[1]) ** 2) / 0.9)),
          fly = push * (0.1 + 0.75 * near) * (0.5 + Math.random()) + rand(1.1)
        return [
          u,
          up,
          v,
          out[0] * fly + Math.abs(out[2]) * rand(1.6),
          rand(1.4) + dy * 0.08 * near - 0.3,
          out[2] * fly + Math.abs(out[0]) * rand(1.6),
          0.05 + Math.random() ** 2 * 0.2,
          0.05 + Math.random() ** 2 * 0.24,
        ]
      })
    },
    update: pieces.update,
    clear: pieces.clear,
  }
}
