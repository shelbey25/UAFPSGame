// Puts the library on screen: rooms, stairwells, outside walls and glass, lit by the volume in gorgas-light.js.
// Everything breakable is one texel in a small state texture, so a shot only changes a few bytes.
import * as T from './three.module.js'
import { breakables, lamps, levels, panes, storey, well } from './gorgas.js'
import { relight, sample } from './gorgas-light.js'
import {
  airChunk,
  blank,
  bookMaterial,
  drawLamps,
  printSheet,
  roomMaterial,
  shared,
  slabMaterial,
  tapestry,
  upload,
} from './gorgas-finishes.js'
import { Pen, interior } from './gorgas-rooms.js'
import { caster, shell } from './gorgas-shell.js'
import { bars, glazing, gone, lookup } from './gorgas-glass.js'

// Red: how brightly a lamp burns. Green: still in one piece. Blue: flickers.
const data = new Uint8Array(breakables * 4),
  state = { value: new T.DataTexture(data, breakables, 1, T.RGBAFormat) }
// The part of a lamp that shines. It goes dark when the lamp is dead and disappears when it is shot out.
function lensMaterial(map) {
  return new T.ShaderMaterial({
    uniforms: { ...shared, state, map: { value: map } },
    vertexColors: true,
    vertexShader: `
      ${lookup}
      uniform float flicker;
      varying vec3 room, tint;
      varying vec2 spot;
      varying float on;
      void main(){
        vec4 s=stateOf();
        on=s.r*mix(1.,flicker,s.b);
        room=position;tint=color;spot=uv;
        gl_Position=s.g<.5?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${airChunk}
      uniform sampler2D map;
      varying vec3 room, tint;
      varying vec2 spot;
      varying float on;
      void main(){
        vec3 c=tint*texture2D(map,spot).rgb;
        gl_FragColor=vec4(c*(${map === blank ? '2.7' : '1.5'}*on+.13*(1.-on)*airLight(room)),2.);
      }`,
  })
}

export class Gorgas {
  // `b` is the batch the outside walls join, `group` stands at the building's centre.
  constructor(b, group) {
    const { x, z } = group.position,
      yaw = group.rotation.y
    this.group = group
    this.frame = { x, z, cos: Math.cos(yaw), sin: Math.sin(yaw) }
    shared.site.value.set(x, z, this.frame.cos, this.frame.sin)
    this.broken = new Uint8Array(breakables)
    this.inside = 0
    for (let i = 0; i < breakables; i++) data[i * 4 + 1] = 255
    for (const l of lamps) {
      data[l.id * 4] = 255 * Math.min(1, l.power)
      data[l.id * 4 + 2] = l.flicker ? 255 : 0
    }
    state.value.needsUpdate = true
    const materials = {
      plain: roomMaterial(blank),
      print: roomMaterial(printSheet),
      cloth: roomMaterial(tapestry),
      book: bookMaterial(),
      bars: roomMaterial(blank, {}, { key: 'bars', head: lookup, shift: gone, uniforms: { state } }),
      lens: lensMaterial(blank),
      sign: lensMaterial(printSheet),
    }
    const assemble = (pen, level) => {
      const set = new T.Group()
      for (const [name, form] of pen.forms) {
        const mesh = new T.Mesh(
          form.geometry(),
          name.startsWith('slab:') ? slabMaterial(name.slice(5), level) : materials[name],
        )
        mesh.name = name
        mesh.receiveShadow = true
        mesh.matrixAutoUpdate = false
        set.add(mesh)
      }
      group.add(set)
      return set
    }
    const { floors, props, shaft } = interior(),
      outer = new Pen()
    shell(b, floors)
    bars(outer, floors)
    this.floors = floors.map(assemble)
    this.props = props.map(assemble)
    this.shaft = assemble(shaft, 1)
    caster(group)
    this.glass = glazing(group, state, outer)
    upload(relight(this.broken))
    for (const k of levels.keys()) drawLamps(k, this.broken)
  }
  // World position to [east, south] of the building's centre
  local(x, z) {
    const { cos, sin } = this.frame,
      dx = x - this.frame.x,
      dz = z - this.frame.z
    return [dx * cos - dz * sin, dx * sin + dz * cos]
  }
  // Whether a point in the world is in one of the rooms
  holds({ x, y, z }) {
    return storey(...this.local(x, z), y) >= 0
  }
  // Match the pieces that are broken in this game. `broken` holds one flag per piece.
  set(broken) {
    let lampsOut = false,
      changed = false
    const floors = new Set()
    for (let i = 0; i < breakables; i++) {
      const gone = broken[i] ? 1 : 0
      if (gone === this.broken[i]) continue
      this.broken[i] = gone
      data[i * 4 + 1] = gone ? 0 : 255
      changed = true
      if (i < panes.length) continue
      lampsOut = true
      floors.add(lamps[i - panes.length].level)
    }
    if (!changed) return
    state.value.needsUpdate = true
    if (!lampsOut) return
    upload(relight(this.broken))
    for (const k of floors) drawLamps(k, this.broken)
  }
  // Throw the pieces of one window or light, hit at a point and from a direction in the world. Returns the spot
  // where a working light leaves its wires sparking.
  shatter({ id, x, y, z, dx, dy, dz }, now) {
    const { cos, sin } = this.frame,
      [u, v] = this.local(x, z),
      lamp = lamps[id - panes.length]
    this.glass.shatter(id, [u, y, v], [dx * cos - dz * sin, dy, dx * sin + dz * cos], now)
    if (!lamp?.power) return
    const [u0, u1, v0, v1, low] = lamp.box,
      a = Math.min(u1, Math.max(u0, u)),
      b = Math.min(v1, Math.max(v0, v))
    return { x: this.frame.x + a * cos + b * sin, y: low, z: this.frame.z - a * sin + b * cos }
  }
  // Show the floors that can be seen from here and keep the bad tubes buzzing. `flash` is the light of the latest
  // shot or explosion.
  update(eye, time, steady = false, flash) {
    const [u, v] = this.local(eye.x, eye.z),
      away = Math.hypot(Math.max(0, Math.abs(u) - 39), Math.max(0, v - 22, -27 - v)),
      level = storey(u, v, eye.y - 1.2, 0.1),
      stairs = level >= 0 && well(u, v)
    const dt = Math.max(0, time - (this.last ?? -1))
    this.last = time
    this.level = level
    // Nothing outside can be seen from the basement, up to the height where the stairs reach the first windows.
    this.buried = level === 0 && eye.y < -0.8
    this.inside += (+(level >= 0) - this.inside) * (1 - Math.exp(-dt * 6))
    shared.indoors.value = this.inside
    if (flash) {
      const { x, y, z } = flash.position,
        [a, b] = this.local(x, z)
      shared.burst.value.set(a, y, b, flash.intensity)
    }
    for (const [k, { y }] of levels.entries()) {
      const show = level < 0 ? k > 0 : k === level || (stairs && Math.abs(y - (eye.y - 1.6)) < 4)
      this.floors[k].visible = show
      this.props[k].visible = show && away < 72
    }
    this.shaft.visible = away < 72
    // Whatever is nearer goes first, so what it hides costs little: the rooms indoors, everything else outdoors.
    for (const set of [...this.floors, ...this.props, this.shaft]) set.renderOrder = level < 0 ? 1 : -1
    this.glass.update(time)
    // Failing tubes: steady for a while, then a burst of stutters
    const spell = Math.sin(time * 0.83) + Math.sin(time * 1.37 + 2)
    shared.flicker.value =
      steady || spell < 0.35 ? 1 : 0.12 + 0.88 * Math.abs(Math.sin(time * 41) * Math.sin(time * 23.7 + 1))
  }
  // Light reaching a point, compared with the open air: [red, green, blue], each 1 outdoors.
  exposure(x, y, z) {
    const [u, v] = this.local(x, z),
      k = storey(u, v, y)
    if (k < 0) return [1, 1, 1]
    return sample(k, u, y, v).map((e) => Math.min(1, e * 0.15))
  }
}
