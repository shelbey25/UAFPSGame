// Puts a building that is open on every floor on screen: rooms, stairwells, outside walls and glass, lit by the
// volume in interior-light.js. Everything breakable is one texel in a small state texture, so a shot only changes a
// few bytes.
import * as T from './three.module.js'
import { lighting } from './interior-light.js'
import { adopt, airChunk, blank, finishing, printSheet, tapestry } from './interior-finishes.js'
import { Pen } from './interior-draw.js'
import { chambers } from './interior-rooms.js'
import { masonry } from './interior-shell.js'
import { bars, glazing, gone, lookup } from './interior-glass.js'

// The part of a lamp that shines. It goes dark when the lamp is dead and disappears when it is shot out.
function lensMaterial(map, state, shared) {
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

export class Interior {
  // `b` is the batch the outside walls join, `group` stands at the building's centre. `decor` draws whatever only
  // this building has.
  constructor(plan, decor, b, group) {
    const { breakables, lamps, levels } = plan,
      { x, z } = group.position,
      yaw = group.rotation.y
    this.plan = plan
    this.group = group
    this.frame = { x, z, cos: Math.cos(yaw), sin: Math.sin(yaw) }
    this.light = lighting(plan)
    this.finish = finishing(plan, this.light)
    const { shared, roomMaterial, bookMaterial, slabMaterial } = this.finish
    this.shared = shared
    shared.site.value.set(x, z, this.frame.cos, this.frame.sin)
    this.broken = new Uint8Array(breakables)
    this.inside = 0
    // Red: how brightly a lamp burns. Green: still in one piece. Blue: flickers.
    const data = (this.data = new Uint8Array(breakables * 4)),
      state = (this.state = { value: new T.DataTexture(data, breakables, 1, T.RGBAFormat) })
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
      lens: lensMaterial(blank, state, shared),
      sign: lensMaterial(printSheet, state, shared),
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
    // Every floor is a pen full of forms, with its furniture in a second one and the stairs apart.
    const floors = levels.map(() => new Pen()),
      props = levels.map(() => new Pen()),
      shaft = new Pen(),
      outer = new Pen()
    const rooms = chambers(plan, decor.paint),
      shell = masonry(plan, rooms, decor.facade)
    rooms.raise(floors, shaft)
    rooms.lay(floors, shaft)
    rooms.climb(shaft)
    rooms.frames(floors)
    rooms.partitions(floors)
    decor.furniture(props)
    decor.dress(floors, shaft)
    rooms.fit(floors, shaft)
    decor.shell(b, floors, shell, group)
    bars(plan, decor.facade.bars, outer, floors)
    this.floors = floors.map(assemble)
    this.props = props.map(assemble)
    this.shaft = assemble(shaft, 1)
    shell.caster(group)
    this.glass = glazing(plan, group, state, outer, shared)
    this.finish.upload(this.light.relight(this.broken))
    for (const k of levels.keys()) this.finish.drawLamps(k, this.broken)
  }
  // World position to [right, out] from the building's centre
  local(x, z) {
    const { cos, sin } = this.frame,
      dx = x - this.frame.x,
      dz = z - this.frame.z
    return [dx * cos - dz * sin, dx * sin + dz * cos]
  }
  // How far outside its walls a point is, in metres
  away(x, z) {
    const [u, v] = this.local(x, z),
      [u0, u1, v0, v1] = this.plan.block
    return Math.hypot(Math.max(0, u0 + 1 - u, u - u1 + 1), Math.max(0, v0 - v, v - v1))
  }
  // Whether a point in the world is in one of the rooms
  holds({ x, y, z }) {
    return this.plan.storey(...this.local(x, z), y) >= 0
  }
  // Match the pieces that are broken in this game. `broken` holds one flag per piece in every building.
  set(broken) {
    const { breakables, first, lamps, panes } = this.plan,
      { data } = this
    let lampsOut = false,
      changed = false
    const floors = new Set()
    for (let i = 0; i < breakables; i++) {
      const gone = broken[first + i] ? 1 : 0
      if (gone === this.broken[i]) continue
      this.broken[i] = gone
      data[i * 4 + 1] = gone ? 0 : 255
      changed = true
      if (i < panes.length) continue
      lampsOut = true
      floors.add(lamps[i - panes.length].level)
    }
    if (!changed) return
    this.state.value.needsUpdate = true
    if (!lampsOut) return
    this.finish.upload(this.light.relight(this.broken))
    for (const k of floors) this.finish.drawLamps(k, this.broken)
  }
  // Throw the pieces of one window or light, hit at a point and from a direction in the world. Returns the spot
  // where a working light leaves its wires sparking.
  shatter({ id, x, y, z, dx, dy, dz }, now) {
    const { first, lamps, panes } = this.plan,
      { cos, sin } = this.frame,
      [u, v] = this.local(x, z),
      lamp = lamps[id - first - panes.length]
    this.glass.shatter(id - first, [u, y, v], [dx * cos - dz * sin, dy, dx * sin + dz * cos], now)
    if (!lamp?.power) return
    const [u0, u1, v0, v1, low] = lamp.box,
      a = Math.min(u1, Math.max(u0, u)),
      b = Math.min(v1, Math.max(v0, v))
    return { x: this.frame.x + a * cos + b * sin, y: low, z: this.frame.z - a * sin + b * cos }
  }
  // Show the floors that can be seen from here and keep the bad tubes buzzing. `flash` is the light of the latest
  // shot or explosion.
  update(eye, time, steady = false, flash) {
    const { levels, storey, voids = [], well } = this.plan,
      { shared } = this,
      [u, v] = this.local(eye.x, eye.z),
      away = this.away(eye.x, eye.z),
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
    // An opening in the floor above shows both floors at once.
    const open = (k) => k === level + 1 && voids[k],
      joined = (k) => open(k) || (k === level - 1 && voids[level])
    for (const [k, { y }] of levels.entries()) {
      const show = level < 0 ? k > 0 : k === level || joined(k) || (stairs && Math.abs(y - (eye.y - 1.6)) < 4)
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
      k = this.plan.storey(u, v, y)
    if (k < 0) return [1, 1, 1]
    return this.light.sample(k, u, y, v).map((e) => Math.min(1, e * 0.15))
  }
}

// All of them together. They stand too far apart to matter at the same time, so whatever fills the whole screen
// takes its light from the nearest.
export class Interiors {
  constructor(list) {
    this.list = list
    this.near = list[0]
    adopt(this.near.shared)
  }
  get inside() {
    return this.near.inside
  }
  get buried() {
    return this.near.buried
  }
  holds(p) {
    return this.list.some((hall) => hall.holds(p))
  }
  set(broken) {
    for (const hall of this.list) hall.set(broken)
  }
  shatter(f, now) {
    return this.list.findLast((hall) => f.id >= hall.plan.first).shatter(f, now)
  }
  clear() {
    for (const hall of this.list) hall.glass.clear()
  }
  update(eye, ...rest) {
    for (const hall of this.list) hall.update(eye, ...rest)
    this.near = this.list.reduce((a, b) => (b.away(eye.x, eye.z) < a.away(eye.x, eye.z) ? b : a))
    adopt(this.near.shared)
  }
  exposure(x, y, z) {
    return this.near.exposure(x, y, z)
  }
}
