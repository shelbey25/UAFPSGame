import { BodyCam } from './bodycam.js'
import { chimeClock } from './audio.js'
import { Devices } from './devices.js'
import { SQUAD, barrierBox, joyride, KNOCKBACK, MARKER, EXPLOSIVE } from './rules.js'
import * as T from './three.module.js'
import { buildCampus, Batch } from './campus.js'
import { texture, assetTasks } from './materials.js'
import { Optics } from './camera.js'
import { Particles } from './particles.js'
import { Fleet } from './fleet.js'
import { firearm, operator, palette } from './models.js'
import { landmarks, groundAt, distance, rayWall, clamp, stepFoot, carHit, separateCars } from './world.js'

const vec = (...a) => new T.Vector3(...a)
const mix = T.MathUtils.lerp
const angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
const tracers = { [KNOCKBACK]: 0xa9bcff, [MARKER]: 0xff3b52, [EXPLOSIVE]: 0xff9436 }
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
    this.optics = new Optics(this.r, this.arena)
    this.particles = new Particles(scene)
    this.vm = new T.Scene()
    this.vm.add(new T.HemisphereLight(0xd1e0ff, 0xcca986, 1.25))
    this.key = new T.DirectionalLight(0xffc17a, 4.6)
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
      new T.LineBasicMaterial({ color: 0xff2741, transparent: true, opacity: 0.57, depthWrite: false }),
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
    const disc = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    )
    disc.rotation.x = -Math.PI / 2
    disc.position.y = 0.073
    const protos = [0, 1].map((t) => [operator(t, true), operator(t, false)])
    this.hot = new T.MeshBasicMaterial({ color: new T.Color(4, 0.01, 4) })
    this.people = Array.from({ length: 2 + SQUAD * 2 }, (_, i) => {
      const root = new T.Group(),
        levels = protos[i < 2 ? i : Number(i > 1 + SQUAD)].map((proto) => {
          const model = proto.clone(),
            [body, ...legs] = model.children
          const meshes = []
          model.traverse((o) => {
            if (!o.isMesh) return
            o.layers.enable(2)
            meshes.push([o, o.material])
          })
          root.add(model)
          return {
            model,
            body,
            legs,
            weapons: [0, 1, 2].map((i) => body.getObjectByName('weapon' + i)),
            knees: legs.map((l) => l.getObjectByName('shin')),
            meshes,
          }
        })
      root.visible = false
      const base = disc.clone()
      base.scale.set(1.25, 1.2, 1)
      root.add(base)
      scene.add(root)
      return { root, levels, base, look: 0 }
    })
    this.fleet = new Fleet(scene, this.particles, disc)
    this.devices = new Devices(scene)
    this.ready = Promise.all(assetTasks).then(() => {
      this.vm.environment = scene.environment
      this.vm.environmentIntensity = 0.94
      this.r.shadowMap.needsUpdate = true
      // Stand a marked rival in view too, so the first scan of a match has nothing left to compile.
      const { root } = this.people[1],
        marks = [{ root, floor: 0, strength: 1 }]
      root.position.z = -4
      root.visible = true
      this.fleet.rehearse(() =>
        this.optics.render(scene, this.camera, this.vm, this.vcam, {}, 0, 0, false, false, marks),
      )
      root.visible = false
    })
    this.shells = []
    this.rays = []
    this.swing = 0
    this.t = 0
    this.ads = 0
    this.kick = 0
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
        new T.LineBasicMaterial({ transparent: true, depthWrite: false }),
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
  reset(fresh = true) {
    this.pos = this.witness = null
    this.body.reset()
    this.ads = this.kick = 0
    this.flash.intensity = 0
    this.optics.reset()
    // Wrecks keep burning through a redeployment.
    if (fresh) {
      this.particles.reset()
      this.fleet.reset()
    }
    this.devices.reset()
    for (const p of [...this.rays, ...this.shells]) {
      p.life = 0
      p.visible = false
    }
    for (const u of this.people) u.root.visible = false
  }
  event(f, state, team) {
    if (f.type === 'shot') {
      const me = f.id === team,
        unit = state.units[f.id]
      const start = me
        ? vec((unit.weapon === 2 ? 0.196 : 0.15) * (1 - this.ads), unit.weapon === 2 ? -0.17 : -0.153, -0.87)
            .applyQuaternion(this.camera.quaternion)
            .add(this.camera.position)
        : vec(unit.x, unit.y + 1.3, unit.z)
      const end = vec(f.x, f.y, f.z)
      const ray = this.rays.find((p) => p.life <= 0)
      if (ray) {
        ray.geometry.setFromPoints([start.clone().lerp(end, 0.035), end])
        ray.material.color.set(tracers[f.mod] || 0xffdc89)
        ray.frustumCulled = false
        ray.visible = true
        ray.life = 0.083
      }
      this.particles.emit(start, 'muzzle', this.t)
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
        shell.position.copy(
          vec(0.23, -0.13, -0.41).applyQuaternion(this.camera.quaternion).add(this.camera.position),
        )
        shell.vel = vec(1.16, 0.75 + Math.random() * 0.71, -0.79).applyQuaternion(this.camera.quaternion)
        shell.visible = true
        shell.life = 1.55
      }
    } else if (f.type === 'boom') {
      this.fleet.boom(f, this.t)
      this.optics.blast(vec(f.x, 1.2, f.z), this.t)
    } else if (f.type === 'flash' || f.type === 'trap')
      this.particles.emit(vec(f.x, f.y, f.z), 'blast', this.t)
    else if (['emp', 'wave', 'field'].includes(f.type)) this.devices.pulse(f)
    else if (f.type === 'damage') this.particles.emit(vec(f.x, f.y + 1.17, f.z), 'hit', this.t)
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
  effects(s, dt, thermal, reduce) {
    this.particles.update(s, this.t, thermal, reduce, dt)
    for (const p of this.rays)
      if (p.visible) {
        p.life -= dt
        p.visible = p.life > 0
        p.material.opacity = clamp(p.life * 9, 0, 0.6)
      }
    for (const p of this.shells)
      if (p.visible) {
        p.life -= dt
        p.visible = p.life > 0
        p.vel.y -= 9.8 * dt
        p.position.addScaledVector(p.vel, dt)
        if (p.position.y < 0.07) {
          p.position.y = 0.07
          p.vel.y = Math.abs(p.vel.y) * 0.39
          p.vel.x *= 0.74
        }
        p.rotation.z += dt * 16
        p.rotation.y += dt * 12
      }
    this.devices.update(s, this.t)
  }
  // Seat a rider on the bench. The hips follow the cart while the upper body turns to aim.
  sit(person, u, cart, { body, legs, knees }, k) {
    const { root } = person,
      seat = joyride.seats[u.seat],
      hips = 0.905
    cart.body.localToWorld(root.position.set(seat.x, -0.035, -seat.z - 0.06))
    cart.body.getWorldQuaternion(root.quaternion)
    person.look = u.seat ? angle(person.look, cart.yaw - u.yaw, k) : cart.steer * -0.09
    body.rotation.set(u.seat ? clamp(u.pitch, -0.5, 0.6) * 0.8 : -0.05, person.look, 0, 'YXZ')
    body.position.set(0, hips, 0).sub(vec(0, hips, 0).applyEuler(body.rotation))
    for (let i = 0; i < 2; i++) {
      legs[i].position.y = hips
      legs[i].rotation.x = 1.44
      knees[i].rotation.x = -1.38
    }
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
      driving = me.seat === 0
    const walls = s.items.filter((i) => i.kind === 12).map(barrierBox)
    const c = this.camera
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
    const thermal = zoom && info.mod === 1
    this.fleet.update(s.cars, c.position, time, dt, s.time > 0 ? age : 0, scoped ? 110 : 26, me.car)
    const lift = this.fleet.carts[me.car]
    this.swing = lift && this.lift === lift ? angle(0, lift.yaw - this.bearing, 1) : 0
    this.lift = lift
    this.bearing = lift?.yaw
    for (const u of s.units) {
      const person = this.people[u.id],
        { root, levels, base } = person,
        cart = u.car >= 0 ? this.fleet.carts[u.car] : null,
        hidden = u.dead > 0 || (u.id === team && !cart)
      const k = !root.visible || distance(root.position, u) > 5 ? 1 : 1 - Math.exp(-dt * 17)
      root.visible = !hidden
      if (hidden) continue
      const lod = distance(me, u) < (scoped ? 78 : 17) ? 0 : 1
      const { model, body, legs, knees, weapons, meshes } = levels[lod]
      weapons.forEach((gun, k) => (gun.visible = k === u.weapon && u.seat !== 0))
      model.visible = true
      levels[1 - lod].model.visible = false
      base.visible = !cart
      // From a passenger seat you see your own legs, not the inside of your helmet.
      body.visible = u.id !== team || driving || !!me.dead
      for (const [o, m] of meshes) o.material = thermal ? this.hot : m
      if (cart) {
        this.sit(person, u, cart, levels[lod], k)
        continue
      }
      root.position.lerp(vec(u.x, u.y, u.z), k)
      root.rotation.set(0, angle(root.rotation.y, -u.yaw, k), 0)
      const amp = Math.min(1, u.speed / 5.5),
        phase = time * 11.4 + u.id
      const stride = Math.sin(phase) * amp,
        crouch = u.crouch ? 0.51 : 0
      body.rotation.set(-(amp * 0.073 + crouch * 0.21), stride * 0.09, 0, 'XYZ')
      body.position.set(0, -crouch + Math.abs(stride) * 0.044, -body.rotation.x * 0.84)
      for (let i = 0; i < 2; i++) {
        const knee = Math.max(0, Math.cos(phase) * (i ? 1 : -1)) * amp
        legs[i].position.y = 0.905 - crouch
        legs[i].rotation.x = stride * (i ? 0.55 : -0.55) + knee * 0.46 + crouch * 1.98
        knees[i].rotation.x = -knee * 1.12 - crouch * 3.86
      }
      base.position.y = 0.095 + groundAt(u) - u.y
    }
    for (let i = 0; i < s.zones.length; i++) {
      const { m, flag } = this.arena.flags[i]
      m.color.set(palette[s.zones[i].owner] || palette[2])
      const attr = flag.geometry.attributes.position
      for (let j = 0; j < attr.count; j++)
        attr.setZ(j, Math.sin(time * 4 - attr.getX(j) * 3) * 0.23 * (attr.getX(j) + 1.15))
      attr.needsUpdate = true
      flag.geometry.computeVertexNormals()
      flag.material.color.copy(m.color)
    }
    let yaw = input.yaw,
      pitch = input.pitch + info.kick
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
    } else if (riding) {
      const { x, z } = joyride.seats[me.seat]
      this.fleet.carts[me.car].body.localToWorld(c.position.set(x, joyride.eye, -z))
      this.pos = null
    } else {
      const pos = { ...me, ...info }
      if (!me.dead && s.time > 0)
        for (let left = Math.min(age, 0.09); left > 0; left -= 1 / 30)
          stepFoot(pos, input, Math.min(1 / 30, left), walls)
      separateCars(
        pos,
        s.cars.filter((car) => !car.wreck),
        walls,
      )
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
    c.fov = mix(
      driving ? 78 : settings.fov + rig.widen,
      me.weapon === 1 ? 19 : me.weapon === 0 ? 51 : 58,
      this.ads,
    )
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.arena.dome.position.copy(c.position)
    this.arena.roomLights(c.position, this.optics.uniforms)
    this.arena.sunlight(c.position, time)
    this.arena.breeze(time, c.position, this.r.shadowMap.needsUpdate)
    const sun = this.arena.sun,
      v = sun.clone().multiplyScalar(300).add(c.position).project(c)
    const flare =
      settings.optics &&
      v.z < 1 &&
      Math.abs(v.x) < 1.25 &&
      Math.abs(v.y) < 1.3 &&
      rayWall(c.position.x, c.position.y, c.position.z, sun.x, sun.y, sun.z, 200) === 200
    this.optics.uniforms.flare.value.set(0.5 + 0.5 * v.x, 0.5 + 0.5 * v.y, flare ? 0.59 : 0)
    this.key.position.copy(sun).applyQuaternion(c.quaternion.clone().invert())
    this.vm.environmentRotation.y = this.scene.environmentRotation.y + yaw
    this.laser.visible = info.mod === 0 && !driving && !me.dead && !zoom && !info.reload
    if (this.laser.visible) {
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
    this.effects(s, dt, thermal, settings.reduce)
    this.kick *= Math.exp(-dt * 17)
    this.flash.intensity *= Math.exp(-dt * 36)
    if (this.gun) this.gun.root.visible = false
    const g = (this.gun = this.guns[me.weapon + team * 3]),
      a = this.ads
    const reload = info.reload ? Math.sin((Math.PI * info.reload) / info.total) : 0
    const lower = !input.fire && !zoom ? rig.run * 0.23 : 0
    g.root.visible = true
    g.magazine.position.y = -0.224 - reload * 0.28
    g.root.position.set(
      mix(0.205 + 0.022 * bob + rig.bank * 0.038, 0, a),
      mix(-0.142 + 0.018 * Math.cos(this.body.stride * 2) * walk, -0.016, a) - reload * 0.05 - lower * 0.38,
      -0.385 + this.kick * 0.062,
    )
    g.root.rotation.set(
      this.kick * 0.077 + reload * 0.38 - lower,
      (1 - a) * 0.083 + reload * 0.39,
      0.052 * bob + reload * 0.88 - lower * 1.42 + rig.bank * 0.07,
    )
    // Only rivals your team has marked carry a reveal timer. Their hidden parts fade as it runs out.
    const marks = s.units
      .filter((u) => u.reveal && this.people[u.id].root.visible)
      .map((u) => ({
        root: this.people[u.id].root,
        floor: u.y,
        strength: clamp((u.reveal - age) * 4, 0, 1),
      }))
    this.optics.render(
      this.scene,
      c,
      me.dead || driving || scoped || thermal ? null : this.vm,
      this.vcam,
      settings,
      dt,
      time,
      thermal,
      zoom,
      marks,
      thermal ? [] : s.items.filter((i) => i.active && i.kind === 0),
    )
  }
}
