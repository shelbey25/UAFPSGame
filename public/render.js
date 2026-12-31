import { BodyCam } from './bodycam.js'
import { archive, projection } from './archive.js'
import { chimeClock } from './audio.js'
import { Devices } from './devices.js'
import { Arc } from './arc.js'
import { steady, recover, cone } from './ballistics.js'
import { Chase, eyeOf, toward } from './chase.js'
import { SQUAD, barrierBox, KNOCKBACK, MARKER, EXPLOSIVE } from './rules.js'
import * as T from './three.module.js'
import { buildCampus, Batch } from './campus.js'
import { texture, assetTasks, veil } from './materials.js'
import { Optics } from './camera.js'
import { Particles } from './particles.js'
import { Fleet } from './fleet.js'
import { firearm, palette } from './models.js'
import { Person, arms, rehearsal, stance } from './characters.js'
import {
  kits,
  landmarks,
  halls,
  groundAt,
  distance,
  rayWall,
  clamp,
  stepFoot,
  carHit,
  rideOf,
  onVeo,
  atWheel,
  separateCars,
  glazing,
  unpack,
} from './world.js'

const vec = (...a) => new T.Vector3(...a)
const mix = T.MathUtils.lerp
const angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
const tracers = { [KNOCKBACK]: 0xa9bcff, [MARKER]: 0xff3b52, [EXPLOSIVE]: 0xff9436 }
const daylight = new T.Color(0xffc17a),
  lamplight = new T.Color(0xfff0dc)
export class Renderer {
  constructor(canvas) {
    this.body = new BodyCam()
    this.bells = chimeClock()
    this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.r.autoClear = false
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.05
    const scene = (this.scene = new T.Scene())
    this.camera = new T.PerspectiveCamera(72, 1, 0.085, 1350)
    this.arena = buildCampus(scene, this.r)
    this.archive = archive(scene)
    this.optics = new Optics(this.r, this.arena)
    this.particles = new Particles(scene)
    this.vm = new T.Scene()
    this.sky = new T.HemisphereLight(0xd1e0ff, 0xcca986, 1.25)
    this.vm.add(this.sky)
    this.key = new T.DirectionalLight(daylight, 4.6)
    this.vm.add(this.key)
    this.fill = new T.DirectionalLight(0xd5e6ff, 1.4)
    this.fill.position.set(-0.75, 0.8, 0.5)
    this.vm.add(this.fill)
    this.vcam = new T.PerspectiveCamera(62, 1, 0.01, 10)
    this.guns = []
    for (let i = 0; i < 6; i++) {
      const g = firearm(i % 3, Math.floor(i / 3))
      g.root.visible = false
      this.vm.add(g.root)
      this.guns.push(g)
    }
    this.flash = new T.PointLight(0xffa035, 0, 1.55)
    this.flash.position.set(0.12, 0.02, -0.82)
    this.vm.add(this.flash)
    this.laser = new T.Line(
      new T.BufferGeometry().setFromPoints([vec(), vec()]),
      new T.LineBasicMaterial({ color: 0xff2741, opacity: 0.57, ...veil }),
    )
    this.laser.frustumCulled = false
    scene.add(this.laser)
    const shadow = texture(64, 64, (g) => {
      const a = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      a.addColorStop(0, '#000b')
      a.addColorStop(1, '#0000')
      g.fillStyle = a
      g.fillRect(0, 0, 64, 64)
    })
    const disc = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadow, ...veil }))
    disc.rotation.x = -Math.PI / 2
    disc.position.y = 0.073
    this.hot = new T.MeshBasicMaterial({ color: new T.Color(4, 0.01, 4) })
    this.people = Array.from({ length: 2 + SQUAD * 2 }, (_, i) => {
      const person = new Person(i < 2 ? i : Number(i > 1 + SQUAD))
      person.root.visible = false
      person.base = disc.clone()
      person.base.scale.set(1.25, 1.2, 1)
      person.root.add(person.base)
      scene.add(person.root)
      return person
    })
    this.fleet = new Fleet(scene, this.particles, disc)
    this.devices = new Devices(scene)
    this.arc = new Arc(scene)
    this.ready = Promise.all(assetTasks).then(() => {
      this.vm.environment = scene.environment
      this.vm.environmentIntensity = 0.94
      this.r.shadowMap.needsUpdate = true
      // Show every character behind the loading screen, one of them marked, so a match has nothing left to
      // upload or compile.
      const cast = rehearsal(scene),
        marks = [{ root: cast.people[2].root, floor: 0, strength: 1 }]
      this.sleeves({ team: 0, style: 0, tone: 0 })
      for (const g of this.guns) g.root.visible = true
      this.arc.rehearse()
      const draw = () =>
        this.optics.render(scene, this.camera, this.vm, this.vcam, {}, 0, 0, false, false, marks)
      this.fleet.rehearse(draw)
      // Once more in front of the buildings open on every floor, for their rooms, their glass and the pass that
      // dims them.
      for (const { x, z } of halls) {
        this.camera.position.set(x, 9, z + 80)
        this.camera.updateMatrixWorld()
        draw()
      }
      for (const g of this.guns) g.root.visible = false
      this.arc.reset()
      cast.clear()
    })
    this.broken = unpack() // Windows and lights that are gone in this match
    this.mask = ''
    this.early = new Map() // Glass you ran through that the server has yet to confirm, and how long to wait
    this.room = [1, 1, 1]
    this.shells = []
    this.rays = []
    this.swing = 0
    this.t = 0
    this.chase = new Chase()
    this.ads = this.kick = this.stow = this.peer = 0
    this.jolt = steady()
    const casing = new Batch()
    casing.profile(
      0,
      0,
      0,
      [
        [0, -0.018],
        [0.0062, -0.018],
        [0.0062, -0.016],
        [0.0052, -0.015],
        [0.0061, -0.014],
        [0.0058, 0.009],
        [0.0041, 0.013],
        [0.0041, 0.018],
        [0.0034, 0.018],
        [0.0034, 0.006],
        [0, 0.006],
      ],
      1,
      1,
      1,
      0xe3af4e,
      'plain',
      0,
      0,
      0,
      22,
    )
    casing.cyl(0, -0.0181, 0, 0.006, 0.0008, 0x93763f)
    const brass = casing.build(
      null,
      { plain: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.84, roughness: 0.25 }) },
      false,
    )
    for (let i = 0; i < 40; i++) {
      const ray = new T.Line(
        new T.BufferGeometry().setFromPoints([vec(), vec()]),
        new T.LineBasicMaterial(veil),
      )
      const shell = brass.clone()
      for (const m of [ray, shell]) {
        scene.add(m)
        m.visible = false
        m.life = 0
      }
      this.shells.push(shell)
      this.rays.push(ray)
    }
  }
  // Put the player's own sleeves and hands on their weapons.
  sleeves({ team, style, tone }) {
    const key = [team, style, tone].join()
    if (key === this.sleeve) return
    this.sleeve = key
    this.guns.forEach((g, i) => {
      g.arms?.removeFromParent()
      if (i < team * 3 || i > team * 3 + 2) return
      g.arms = arms(team * 2 + style, tone, i % 3)
      g.root.add(g.arms)
    })
  }
  reset(fresh = true) {
    this.pos = this.witness = null
    this.body.reset()
    this.chase.reset()
    this.ads = this.kick = this.stow = this.peer = 0
    this.jolt = steady()
    this.flash.intensity = 0
    this.optics.reset()
    // Wrecks keep burning through a redeployment.
    if (fresh) {
      this.particles.reset()
      this.fleet.reset()
      this.arena.halls.clear()
      this.early.clear()
      this.mask = null
    }
    this.devices.reset()
    this.arc.reset()
    for (const p of [...this.rays, ...this.shells]) {
      p.life = 0
      p.visible = false
    }
    for (const u of this.people) u.root.visible = false
  }
  // Rigs are cached by team and slot. Campaign has no slots on the player's side.
  personFor(u) {
    return this.people[u.slot < 0 ? u.team : 2 + u.team * SQUAD + u.slot]
  }
  event(f, state, team) {
    if (f.type === 'shot') {
      const me = f.id === team,
        unit = state.units[f.id],
        person = this.personFor(unit),
        inside = me && !(onVeo(unit) && this.outside)
      // Whatever leaves the weapon keeps the speed of the vehicle it was fired from.
      const lift = this.fleet.carts[unit.car],
        carry = lift ? vec(Math.sin(lift.yaw), 0, -Math.cos(lift.yaw)).multiplyScalar(lift.speed) : vec()
      if (onVeo(unit)) person.fire()
      const start = inside
        ? vec((unit.weapon === 2 ? 0.196 : 0.15) * (1 - this.ads), unit.weapon === 2 ? -0.17 : -0.153, -0.87)
            .applyQuaternion(this.camera.quaternion)
            .add(this.camera.position)
        : person.muzzle(unit)
      const end = vec(f.x, f.y, f.z)
      const ray = this.rays.find((p) => p.life <= 0)
      if (ray) {
        ray.geometry.setFromPoints([start.clone().lerp(end, 0.035), end])
        ray.material.color.set(tracers[f.mod] || 0xffdc89)
        ray.visible = true
        ray.carry = carry
        ray.life = 0.083
      }
      this.particles.emit(start, 'muzzle', this.t, carry)
      if (this.arena.halls.holds(start)) this.particles.muzzle(start)
      const along = end.clone().sub(start).normalize(),
        near = end.clone().addScaledVector(along, -0.12)
      if (f.burst) this.particles.pop(near, along, this.t)
      else if (f.wall) this.particles.emit(end, 'hit', this.t)
      if (f.shove) this.particles.gust(near, along, this.t)
      if (me) {
        this.kick = 1
        this.flash.intensity = 2.3
        const shell = this.shells.find((p) => p.life <= 0)
        if (!shell) return
        // Out of the weapon in view, or the one your rider is holding.
        const turn = inside
          ? this.camera.quaternion
          : person.guns[unit.weapon][1].getWorldQuaternion(new T.Quaternion())
        shell.position.copy(
          inside
            ? vec(0.23, -0.13, -0.41).applyQuaternion(turn).add(this.camera.position)
            : person.guns[unit.weapon][1].localToWorld(vec(0.04, -0.06, -0.06)),
        )
        shell.vel = vec(1.16, 0.75 + Math.random() * 0.71, -0.79)
          .applyQuaternion(turn)
          .add(carry)
        shell.visible = true
        shell.life = 1.55
        shell.floor = groundAt(unit) + 0.07
      }
    } else if (f.type === 'shatter') {
      if (!this.early.has(f.id)) this.shatter(f)
    } else if (f.type === 'boom') {
      this.fleet.boom(f, this.t)
      this.optics.blast(vec(f.x, 1.2, f.z), this.t)
    } else if (f.type === 'flash' || f.type === 'trap')
      this.particles.emit(vec(f.x, f.y, f.z), 'blast', this.t)
    else if (['emp', 'wave', 'field'].includes(f.type)) this.devices.pulse(f)
    else if (f.type === 'damage') this.particles.emit(vec(f.x, f.y + 1.17, f.z), 'hit', this.t)
  }
  shatter(f) {
    const wires = this.arena.halls.shatter(f, this.t)
    if (wires) this.particles.zap(wires, this.t)
  }
  // Show the buildings as they are in this match. Glass you have just gone through stays out until the server has had
  // time to agree.
  breakage(mask = '') {
    let stale = mask !== this.mask
    for (const [id, until] of this.early) if (this.t > until) stale = this.early.delete(id)
    if (!stale) return
    this.mask = mask
    this.broken = unpack(mask)
    for (const id of this.early.keys()) {
      if (this.broken[id]) this.early.delete(id)
      this.broken[id] = 1
    }
    this.arena.halls.set(this.broken)
  }
  // Pixels from the middle of the screen to the edge of the cone the next round leaves in.
  spread(me, info, aim) {
    const wide = cone({ ...info, ...me, spray: this.jolt.spray }, aim),
      lens = 1 - this.optics.uniforms.barrel.value / 2
    return (
      (Math.tan(wide) * this.chase.share * innerHeight) /
      (2 * Math.tan((this.camera.fov * Math.PI) / 360) * lens)
    )
  }
  spectate(f) {
    this.witness = { x: f.x, z: f.z, yaw: 0.6 - this.fleet.carts[f.car].yaw }
  }
  project(x, y, z) {
    const p = vec(x, y, z).project(this.camera)
    // Invert the lens pass to pin HUD markers to their world-space points.
    const warp = this.optics.uniforms.barrel.value
    if (warp && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1) {
      const px = p.x,
        py = p.y
      for (let i = 0; i < 4; i++) {
        const scale = 1 + warp * ((p.x * p.x + p.y * p.y) * 0.25 - 0.5)
        p.x = px / scale
        p.y = py / scale
      }
    }
    if (p.z > 1 || p.z < 0 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return null
    return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
  }
  effects(s, dt, thermal, reduce, walls, age, sight) {
    this.particles.update(s, this.t, thermal, reduce, dt, sight)
    for (const p of this.rays)
      if (p.visible) {
        p.life -= dt
        p.visible = p.life > 0
        p.material.opacity = clamp(p.life * 9, 0, 0.6)
        const line = p.geometry.attributes.position
        line.setXYZ(0, line.getX(0) + p.carry.x * dt, line.getY(0), line.getZ(0) + p.carry.z * dt)
        line.needsUpdate = true
        p.geometry.computeBoundingSphere()
      }
    for (const p of this.shells)
      if (p.visible) {
        p.life -= dt
        p.visible = p.life > 0
        p.vel.y -= 9.8 * dt
        p.position.addScaledVector(p.vel, dt)
        if (p.position.y < p.floor) {
          p.position.y = p.floor
          p.vel.y = Math.abs(p.vel.y) * 0.39
          p.vel.x *= 0.74
        }
        p.rotation.z += dt * 16
        p.rotation.y += dt * 12
      }
    this.devices.update(s, this.t, walls, this.broken, age, sight)
  }
  // Watch the blast that took you out from outside, circling slowly on the side with the most room.
  watch(c) {
    const w = this.witness,
      ray = (a) => rayWall(w.x, 1.8, w.z, Math.sin(a), 0.24, Math.cos(a), 11, 0.4)
    if (w.turn === undefined) {
      const sides = Array.from(
        { length: 12 },
        (_, i) => w.yaw + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6,
      )
      w.turn = sides.find((a) => ray(a) > 10.5) ?? sides.reduce((a, b) => (ray(b) > ray(a) ? b : a))
      w.start = this.t
    }
    const a = w.turn + (this.t - w.start) * 0.13,
      dist = Math.max(3, ray(a) - 0.6)
    c.position.set(w.x + Math.sin(a) * dist, 1.8 + dist * 0.24, w.z + Math.cos(a) * dist)
    return { yaw: -a, pitch: -Math.atan2(c.position.y - 2.1, dist) }
  }
  draw(s, team, input, settings, dt, age) {
    const time = (this.t += dt),
      me = s.units[team],
      info = s.me,
      riding = me.car >= 0,
      driving = atWheel(me),
      biking = onVeo(me)
    const walls = s.items.filter((i) => i.kind === 12).map(barrierBox)
    const c = this.camera
    let crash = false
    this.breakage(s.broken)
    const scale =
      Math.min(devicePixelRatio, 1.5, Math.sqrt(4300000 / (innerWidth * innerHeight))) * settings.resolution
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale)
    if (this.optics.resize(w, h)) {
      this.vcam.aspect = c.aspect = w / h
      this.vcam.updateProjectionMatrix()
    }

    const zoom = input.aim && !me.dead && !driving && !info.reload,
      scoped = zoom && me.weapon === 1
    this.ads = mix(this.ads, +zoom, 1 - Math.exp(-dt * 19))
    const thermal = zoom && info.mod === 1,
      reload = info.reload ? Math.sin((Math.PI * info.reload) / info.total) : 0
    // On a Veo you watch over your own shoulder, and lean in to look through a scope.
    this.peer = biking ? mix(this.peer, +(scoped || thermal), 1 - Math.exp(-dt * 24)) : 0
    this.outside = biking && this.peer < 0.5
    this.fleet.update(s.cars, c.position, time, dt, s.time > 0 ? age : 0, scoped ? 110 : 26, me.car)
    const lift = this.fleet.carts[me.car]
    this.swing = lift && this.lift === lift ? angle(0, lift.yaw - this.bearing, 1) : 0
    this.lift = lift
    this.bearing = lift?.yaw
    // The motion blur spares what you are riding.
    const { ride } = this.optics.uniforms
    ride.value.multiplyScalar(0)
    if (lift) {
      const { w, l } = rideOf(lift.id)
      ride.value
        .makeRotationY(-lift.yaw)
        .scale(vec(w + 0.6, 1.15, l + 0.6))
        .setPosition(lift.x, 1.19, lift.z)
        .invert()
    }
    // The server settles the recoil. Carry it on between snapshots, so the view moves with every frame.
    const jolt = { ...steady(), ...info, weapon: me.weapon },
      follow = 1 - Math.exp(-dt * 45)
    recover(jolt, Math.min(age, 0.1))
    for (const k of ['kick', 'veer', 'spray']) this.jolt[k] = mix(this.jolt[k], jolt[k], follow)
    if (!biking) this.chase.reset()
    let yaw = input.yaw + this.jolt.veer * this.chase.share,
      pitch = input.pitch + this.jolt.kick * this.chase.share,
      from = null
    const walk = riding
        ? Math.min(0.22, me.speed / 90)
        : info.ground === false
          ? 0
          : Math.min(1, me.speed / 6) * (1 - this.ads),
      rig = this.body.update(dt, {
        speed: me.speed,
        yaw,
        pitch,
        strafe: input.s,
        ground: info.ground,
        sprint: !riding && input.run && input.f > 0,
        aim: this.ads,
        enabled: settings.bodycam && !me.dead && !riding,
      }),
      bob = rig.bob
    if (this.witness && me.dead) {
      ;({ yaw, pitch } = this.watch(c))
      this.pos = null
    } else if (driving) {
      const car = this.fleet.carts[me.car]
      yaw = car.yaw
      pitch = -0.22
      const dx = -Math.sin(yaw),
        dz = Math.cos(yaw)
      const dist = Math.max(0.5, rayWall(car.x, 1.9, car.z, dx, 0.31, dz, 7.9, 0.3) - 0.35)
      c.position.set(car.x + dx * dist, 1.9 + dist * 0.31, car.z + dz * dist)
      this.pos = null
    } else if (biking) {
      const eye = eyeOf(lift),
        speed = Math.abs(lift.speed)
      c.position.copy(this.chase.hang(eye, input, { aim: this.ads, speed }, walls, dt)).lerp(eye, this.peer)
      this.chase.mark(c.position, eye, input, { ...s, walls, team }, dt)
      this.pos = null
    } else if (riding) {
      const { seats, eye } = rideOf(me.car),
        { x, z } = seats[me.seat]
      lift.body.localToWorld(c.position.set(x, eye, -z))
      this.pos = null
    } else {
      const pos = { ...me, ...info }
      if (!me.dead && s.time > 0)
        for (let left = Math.min(age, 0.09); left > 0; left -= 1 / 30)
          stepFoot(pos, input, Math.min(1 / 30, left), [...walls, ...glazing(pos.x, pos.z, this.broken)])
      for (const id of new Set(pos.crash)) {
        crash = this.broken[id] = 1
        this.early.set(id, time + 0.6)
        this.shatter({ id, x: pos.x, y: pos.y + 1.1, z: pos.z, dx: pos.vx, dy: pos.vy, dz: pos.vz })
      }
      if (crash) this.arena.halls.set(this.broken)
      separateCars(
        pos,
        s.cars.filter((car) => !car.wreck),
        walls,
      )
      if (!me.dead) from = { ...pos, yaw: input.yaw, pitch: input.pitch }
      const eye = vec(pos.x, pos.y + (me.dead ? 0.54 : me.crouch ? 1.06 : 1.67), pos.z)
      if (!this.pos || this.pos.distanceTo(eye) > 3) this.pos = eye
      else this.pos.lerp(eye, 1 - Math.exp(-dt * 31))
      c.position.copy(this.pos)
      c.position.add(vec(rig.dx, rig.dy, rig.dz))
      if (!me.dead) {
        pitch = rig.pitch
        yaw = rig.yaw
      }
    }
    this.bells(dt, c.position, yaw, landmarks.chimes)
    c.rotation.set(pitch, -yaw, me.dead && !this.witness ? -0.19 : rig.roll, 'YXZ')
    const shake = this.fleet.quake ** 1.5 * (settings.reduce ? 0.2 : 1)
    if (shake > 0.001) {
      c.rotation.x += (Math.sin(time * 71) + 0.6 * Math.sin(time * 127 + 2)) * 0.016 * shake
      c.rotation.y += (Math.sin(time * 63 + 1) + 0.6 * Math.sin(time * 109)) * 0.013 * shake
      c.rotation.z += Math.sin(time * 54 + 4) * 0.024 * shake
    }
    const wide = biking
      ? settings.fov - 8 + Math.min(10, Math.abs(lift.speed) * 0.42)
      : settings.fov + rig.widen
    c.fov = mix(driving ? 78 : wide, kits[me.weapon].zoom, this.ads)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.arena.dome.position.copy(c.position)
    this.arena.roomLights(c.position, this.optics.uniforms)
    this.arena.halls.update(c.position, time, settings.reduce, this.particles.blast)
    this.arena.sunlight(c.position, time)
    const sight = this.arena.prepare(time, c, this.r)
    this.archive(s.mission, time, s.zones[0], palette[team], sight)
    this.fleet.show(sight)
    for (const u of s.units) {
      const person = this.personFor(u),
        { root, base } = person,
        cart = u.car >= 0 ? this.fleet.carts[u.car] : null,
        self = u.id === team,
        hidden =
          u.dead > 0 || (self ? !cart : !sight.model(cart || u, cart ? 2.5 : 1.35, 2.5, 0.22, u.reveal)),
        fresh = !root.visible || distance(root.position, u) > 5,
        k = fresh ? 1 : 1 - Math.exp(-dt * 17)
      root.visible = !hidden
      if (hidden) continue
      if (fresh) person.settle()
      person.dress(u.team * 2 + u.style, u.tone)
      person.hold(stance(u))
      person.show({
        weapon: u.weapon,
        armed: !atWheel(u),
        near: distance(me, u) < (scoped ? 78 : 17) && !(self && biking && !this.outside),
        // From a passenger seat you see your own lap, not the inside of your head.
        own: self && !driving && !this.outside,
        hot: thermal ? this.hot : u.role && projection(u.role, time),
      })
      base.visible = !cart
      if (onVeo(u)) {
        // Your own weapon follows the crosshair without waiting for the server.
        const aimPoint = self && this.chase.at && toward(eyeOf(cart), this.chase.at)
        person.straddle({ ...u, ...aimPoint }, cart, dt, {
          aim: self ? input.aim || input.fire || reload > 0 : u.raised,
          reload: self ? reload : 0,
        })
        continue
      }
      if (cart) {
        person.ride(u, cart, k)
        continue
      }
      root.position.lerp(vec(u.x, u.y, u.z), k)
      root.rotation.set(0, angle(root.rotation.y, -u.yaw, k), 0)
      person.walk(u, dt, time)
      base.position.y = 0.095 + groundAt(u) - u.y
    }
    this.sleeves(me)
    for (let i = 0; i < this.arena.flags.length; i++) {
      const { m, flag, marker, station, point } = this.arena.flags[i]
      station.visible = sight.model(point, 4, 5.3)
      if (!station.visible) continue
      marker.visible = !s.mission
      const zone = s.zones.find((z) => z.id === flag.name)
      m.color.set(s.mission ? 0x34404a : palette[zone?.owner] || palette[2])
      if (!marker.visible) continue
      const attr = flag.geometry.attributes.position
      for (let j = 0; j < attr.count; j++)
        attr.setZ(j, Math.sin(time * 4 - attr.getX(j) * 3) * 0.23 * (attr.getX(j) + 1.15))
      attr.needsUpdate = true
      flag.geometry.computeVertexNormals()
      flag.material.color.copy(m.color)
    }
    const sun = this.arena.sun,
      v = sun.clone().multiplyScalar(300).add(c.position).project(c)
    const flare =
      settings.optics &&
      v.z < 1 &&
      Math.abs(v.x) < 1.25 &&
      Math.abs(v.y) < 1.3 &&
      rayWall(c.position.x, c.position.y, c.position.z, sun.x, sun.y, sun.z, 200) === 200
    this.optics.uniforms.flare.value.set(0.5 + 0.5 * v.x, 0.5 + 0.5 * v.y, flare ? 0.59 : 0)
    this.shade(c, dt)
    this.vm.environmentRotation.y = this.scene.environmentRotation.y + yaw
    const beam = info.mod === 0 && !me.dead && !info.reload
    this.laser.visible =
      beam &&
      (biking ? this.outside && this.people[team].raise > 0.9 : !driving && !zoom && !(input.toss >= 0))
    if (this.laser.visible && biking) {
      this.laser.geometry.setFromPoints([this.people[team].muzzle(me), vec().copy(this.chase.stop)])
    } else if (this.laser.visible) {
      const start = vec(0.12 + 0.04 * bob, -0.11, -0.64)
          .applyQuaternion(c.quaternion)
          .add(c.position),
        d = c.getWorldDirection(vec()),
        others = s.cars.filter((o) => o.id !== me.car && !o.wreck)
      const args = [c.position.x, c.position.y, c.position.z, d.x, d.y, d.z, 55]
      const end = c.position
        .clone()
        .addScaledVector(d, Math.min(rayWall(...args), rayWall(...args, 0, walls), carHit(others, ...args).t))
      this.laser.geometry.setFromPoints([start, end])
    }
    this.effects(s, dt, thermal, settings.reduce, walls, age, sight)
    const flying = s.items.filter((i) => i.path && !i.active && i.owner === team)
    this.arc.update(time, c.position, input.toss ?? -1, from, flying, walls, this.broken)
    this.kick *= Math.exp(-dt * 17)
    this.flash.intensity *= Math.exp(-dt * 36)
    if (this.gun) this.gun.root.visible = false
    const g = (this.gun = this.guns[me.weapon + team * 3]),
      a = this.ads
    // Hold the pistol further out, so both hands stay in view.
    const [hx, hy, hz] = me.weapon === 2 ? [0.15, -0.105, -0.5] : [0.205, -0.142, -0.385]
    // Drop the weapon out of the way while the other hand lines up a throw.
    this.stow = mix(this.stow, +(input.toss >= 0), 1 - Math.exp(-dt * 13))
    const lower = Math.max(!input.fire && !zoom ? rig.run * 0.23 : 0, this.stow * 0.3)
    g.root.visible = true
    g.magazine.position.y = -0.224 - reload * 0.28
    g.root.position.set(
      mix(hx + 0.022 * bob + rig.bank * 0.038, 0, a),
      mix(hy + 0.018 * Math.cos(this.body.stride * 2) * walk, -0.016, a) - reload * 0.05 - lower * 0.38,
      mix(hz, -0.385, a) + this.kick * 0.075,
    )
    g.root.rotation.set(
      this.kick * 0.094 + reload * 0.38 - lower,
      (1 - a) * 0.083 + reload * 0.39,
      0.052 * bob + reload * 0.88 - lower * 1.42 + rig.bank * 0.07,
    )
    // Only rivals your team has marked carry a reveal timer. Their hidden parts fade as it runs out.
    const marks = s.units
      .filter((u) => u.reveal && this.personFor(u).root.visible)
      .map((u) => ({
        root: this.personFor(u).root,
        floor: u.y,
        strength: clamp((u.reveal - age) * 4, 0, 1),
      }))
    this.optics.render(
      this.scene,
      c,
      me.dead || driving || biking || scoped || thermal ? null : this.vm,
      this.vcam,
      settings,
      dt,
      time,
      thermal,
      zoom,
      marks,
      thermal ? [] : s.items.filter((i) => i.active && i.kind === 0),
    )
    return !!crash
  }
  // The weapon takes on the light around you. Indoors that is dimmer and falls from the ceiling.
  shade(c, dt) {
    const { halls, sun } = this.arena,
      { x, y, z } = c.position,
      k = 1 - Math.exp(-dt * 7)
    this.room = halls.exposure(x, y - 0.2, z).map((v, i) => mix(this.room[i], Math.max(0.1, v), k))
    const [r, g, b] = this.room,
      dim = (r + g + b) / 3
    this.key.color.copy(daylight).lerp(lamplight, halls.inside)
    this.key.position
      .copy(sun)
      .lerp(vec(0.2, 1, 0.1), 0.9 * halls.inside)
      .applyQuaternion(c.quaternion.clone().invert())
    this.key.intensity = 4.6 * dim
    this.sky.intensity = 1.25 * dim
    this.fill.intensity = 1.4 * dim
    this.vm.environmentIntensity = 0.94 * dim
  }
}
