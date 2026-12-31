import * as T from './three.module.js'
import * as cart from './cart.js'
import * as bike from './veo.js'
import { texture } from './materials.js'
import { joyride, veo } from './rules.js'
import { cartPoint, clamp, distance, free, pads, rideOf, rng } from './world.js'

const { lerp, smoothstep } = T.MathUtils
const PI = Math.PI,
  vec = (...a) => new T.Vector3(...a),
  random = Math.random,
  spread = (n) => (random() - 0.5) * 2 * n
const ease = (rate, dt) => 1 - Math.exp(-dt * rate)
const swing = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k
// A blown cart turns over once in the air, slams down, hops and settles.
const GRAVITY = 12.6,
  AIR = 1.34,
  HOP = 0.38,
  BURNS = 15 // Seconds of open flame on a wreck.
// How each kind looks as it moves, burns and comes apart. `size` scales the blast, `roll` and `sink` say how the frame
// comes to rest, and the spots are where its flames and smoke rise from.
const kinds = new Map([
  [
    joyride,
    {
      build: cart.joyrideCart,
      mass: cart.MASS,
      tire: cart.TIRE,
      shade: [3.1, 6],
      size: 1,
      roll: 0,
      sink: 0.19,
      paint: [0xf1eee6, 0xe4e0d6, 0xd9d2c4, 0x2a2d30, 0x191b1d, 0x14110f],
      smoke: [0.35, 1, -1.6],
      burning: [
        [0.25, 0.98, -1.7],
        [-0.25, 0.94, -1.8],
        [0, 1.02, -1.45],
        [0.45, 0.72, 1.9],
      ],
      wreck: [
        [0, 0.65, -1.6],
        [0.2, 0.55, -0.5],
        [-0.2, 0.7, 0.6],
        [0.1, 0.7, 1.6],
      ],
    },
  ],
  [
    veo,
    {
      build: bike.veoBike,
      mass: bike.MASS,
      tire: bike.TIRE,
      shade: [0.95, 2.5],
      size: 0.55,
      roll: 1.78, // A bike ends up on its side.
      sink: 0.405,
      paint: [0x43d3c6, 0x35bfb3, 0x1c1e20, 0x2a2d30, 0x191b1d, 0x14110f],
      smoke: [0.08, 0.34, 0.5],
      burning: [
        [0, 0.36, 0.55],
        [0.03, 0.32, 0.3],
        [-0.03, 0.3, 0.05],
      ],
      wreck: [
        [0, 0.3, 0.4],
        [0, 0.35, 0],
        [0, 0.5, -0.25],
      ],
    },
  ],
])
const leap = (t, air) => (t > 0 && t < air ? 0.5 * GRAVITY * t * (air - t) : 0)
const DOWN = vec(0, -1, 0),
  STILL = new T.Quaternion(),
  turn = new T.Quaternion(),
  a = vec(),
  basis = new T.Matrix4()

const scorch = texture(256, 256, (g) => {
  const rand = rng(77)
  const haze = g.createRadialGradient(128, 128, 8, 128, 128, 104)
  haze.addColorStop(0, '#080605f2')
  haze.addColorStop(0.36, '#0b0908cc')
  haze.addColorStop(0.7, '#0f0c0a55')
  haze.addColorStop(1, '#0f0c0a00')
  g.fillStyle = haze
  g.fillRect(0, 0, 256, 256)
  // Uneven rays of soot thrown out by the blast.
  g.translate(128, 128)
  for (let i = 0; i < 150; i++) {
    const reach = 46 + rand() ** 2 * 78,
      wide = 1.5 + rand() * 6
    g.rotate(rand() * PI)
    const ray = g.createLinearGradient(0, 0, reach, 0)
    ray.addColorStop(0, '#0a0807a0')
    ray.addColorStop(0.5, '#0a080752')
    ray.addColorStop(1, '#0a080700')
    g.fillStyle = ray
    g.beginPath()
    g.moveTo(0, -1)
    g.lineTo(reach, -wide / 2)
    g.lineTo(reach, wide / 2)
    g.lineTo(0, 1)
    g.fill()
  }
})
// Torn body panels. One instanced mesh covers every wreck.
class Shards {
  constructor(scene, count = 180) {
    const rand = rng(41),
      outline = new T.Shape()
    for (let i = 0; i < 6; i++) {
      const at = (i * PI) / 3,
        r = 0.3 + rand() * 0.3
      outline[i ? 'lineTo' : 'moveTo'](Math.cos(at) * r, Math.sin(at) * r)
    }
    const plate = new T.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false })
    this.mesh = new T.InstancedMesh(
      plate,
      new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.22, side: T.DoubleSide }),
      count,
    )
    this.mesh.frustumCulled = false
    this.mesh.layers.enable(2)
    this.list = Array.from({ length: count }, () => ({
      life: 0,
      p: vec(),
      v: vec(),
      axis: vec(),
      q: new T.Quaternion(),
    }))
    this.next = 0
    this.color = new T.Color()
    this.list.forEach((_, i) => this.mesh.setColorAt(i, this.color))
    scene.add(this.mesh)
    this.reset()
  }
  reset() {
    basis.makeScale(0, 0, 0)
    this.list.forEach((s, i) => {
      s.life = 0
      this.mesh.setMatrixAt(i, basis)
    })
    this.mesh.visible = false
  }
  put(p, v, color, size) {
    const i = this.next++ % this.list.length,
      s = this.list[i]
    Object.assign(s, { life: 3.5 + random() * 5, spin: 7 + random() * 16, size, landed: false })
    s.long = 0.5 + random() * 1.3
    s.p.copy(p)
    s.v.copy(v)
    s.axis.randomDirection()
    s.q.random()
    this.mesh.setColorAt(i, this.color.set(color))
    this.mesh.instanceColor.needsUpdate = true
    this.mesh.visible = true
  }
  update(dt) {
    if (!this.mesh.visible) return
    let live = false
    this.list.forEach((s, i) => {
      if (s.life <= 0) return
      s.life -= dt
      live = true
      if (!s.landed) {
        s.v.y -= GRAVITY * dt
        s.v.multiplyScalar(Math.exp(-dt * 0.5))
        s.p.addScaledVector(s.v, dt)
        s.q.premultiply(turn.setFromAxisAngle(s.axis, s.spin * dt))
        if (s.p.y < 0.05) {
          s.p.y = 0.05
          s.v.y = Math.abs(s.v.y) * 0.34
          s.v.x *= 0.55
          s.v.z *= 0.55
          s.spin *= 0.5
          if (s.v.y < 0.7) {
            s.landed = true
            s.q.setFromEuler(new T.Euler(-PI / 2 + spread(0.12), spread(0.12), spread(PI)))
          }
        }
      }
      const k = s.size * smoothstep(s.life, 0, 0.5)
      this.mesh.setMatrixAt(i, basis.compose(s.p, s.q, a.set(k * s.long, k, k)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.visible = live
  }
}

export class Fleet {
  constructor(scene, particles, shadow) {
    this.scene = scene
    this.particles = particles
    this.clock = { value: 0 }
    this.shards = new Shards(scene)
    this.quake = 0
    this.carts = pads.map((_, id) => {
      const ride = rideOf(id),
        kind = kinds.get(ride),
        v = kind.build(ride === veo ? id - joyride.numbers.length : id, this.clock)
      Object.assign(v, { ride, kind })
      v.shadow = shadow.clone()
      v.shadow.scale.set(...kind.shade, 1)
      v.root.add(v.shadow)
      v.scorch = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({
          map: scorch,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
      )
      v.scorch.scale.setScalar(9.5 * (0.2 + 0.8 * kind.size))
      v.scorch.rotation.x = -PI / 2
      v.scorch.position.y = 0.046
      scene.add(v.root, v.scorch)
      Object.assign(v, { id, x: 1e4, z: 1e4, yaw: 0, speed: 0, rate: 0, steer: 0 })
      Object.assign(v, { dip: 0, dipSpeed: 0, tilt: 0, tiltSpeed: 0, prop: 1, owed: {} })
      this.mend(v)
      v.scorch.material.opacity = 0
      return v
    })
  }
  reset() {
    this.shards.reset()
    this.quake = 0
    for (const v of this.carts) {
      this.mend(v)
      v.x = 1e4
      v.state.fade.value = v.scorch.material.opacity = 0
    }
  }
  // Draw every part once behind the loading screen. Preparing them mid-explosion would stall a frame.
  rehearse(draw) {
    const parts = [this.shards.mesh]
    for (const v of this.carts) v.root.traverse((o) => parts.push(o))
    const before = parts.map(({ visible, frustumCulled }) => ({ visible, frustumCulled }))
    for (const o of parts) Object.assign(o, { visible: true, frustumCulled: false })
    draw()
    parts.forEach((o, i) => Object.assign(o, before[i]))
  }
  // Put every part back where it belongs.
  mend(v) {
    v.blown = null
    for (const o of v.loose) {
      o.home.parent.add(o)
      o.position.copy(o.home.position)
      o.quaternion.copy(o.home.quaternion)
      o.scale.setScalar(1)
    }
    v.panels.forEach((o) => (o.visible = false))
    v.frame.visible = false
    v.helm.visible = true
    for (const m of v.shy) m.layers.disable(2)
    v.roll.position.y = v.kind.mass
    v.roll.rotation.set(0, 0, 0)
    v.state.burn.value = v.state.crush.value = v.state.heat.value = 0
  }
  // Take the cart apart. Every piece leaves along the line from the blast to where it was mounted.
  scatter(v, t) {
    v.blown = t
    v.flip = random() > 0.5 ? 1 : -1
    v.slump = [spread(0.07), spread(0.09)]
    v.slammed = false
    v.whole.visible = v.far.visible = v.helm.visible = false
    v.frame.visible = true
    for (const m of v.shy) m.layers.enable(2)
    v.scorch.position.set(v.x, v.scorch.position.y, v.z)
    v.scorch.rotation.z = random() * 6
    v.root.updateMatrixWorld(true)
    for (const o of v.loose) {
      const { x, y, z } = o.spot,
        low = v.wheels.includes(o) ? 0 : 0.35
      o.visible = true
      this.scene.attach(o)
      o.vel = vec(x * 2.1, y + 0.75 + low, z)
        .normalize()
        .multiplyScalar(7.4 + random() * 2.6)
        .add(vec(spread(1.3), spread(0.8), spread(1.3)))
        .applyQuaternion(v.root.quaternion)
      o.vel.x += Math.sin(v.yaw) * v.speed * 0.4
      o.vel.z -= Math.cos(v.yaw) * v.speed * 0.4
      o.axis = vec().randomDirection()
      o.whirl = (2.4 + random() * 2.6) / Math.max(0.45, o.half.length())
      o.landed = false
      o.trail = 0
    }
    v.base.rotation.set(0, 0, 0)
    v.base.position.y = -v.kind.mass
  }
  boom(f, t) {
    const v = this.carts[f.car]
    if (v.blown !== null) return
    if (v.x > 1e3) Object.assign(v, { x: f.x, z: f.z })
    v.root.position.set(v.x, 0, v.z)
    this.scatter(v, t)
    const { particles } = this,
      { size, paint } = v.kind,
      wide = Math.sqrt(size), // A smaller blast throws less, but nearly as hard.
      many = (n) => Math.round(n * size),
      at = vec(v.x, 0.85 * wide, v.z),
      p = vec(),
      burst = (power, lift) => {
        const angle = random() * 6.283,
          r = Math.sqrt(random())
        return vec(Math.cos(angle) * r * power, lift, Math.sin(angle) * r * power).multiplyScalar(wide)
      }
    particles.flare(at, 1150 * size, 38 * wide, 3.4)
    particles.flash(at, t, 11 * wide, 0.16)
    particles.flash(p.copy(at).setY(1.8 * wide), t, 6 * wide, 0.3)
    // Smoke goes in first so the brighter gas inside the fireball draws over it.
    for (let i = 0; i < many(30); i++)
      particles.puff(
        p.copy(at).add(burst(1.5, 0.3 + random())),
        t + random() * 0.3,
        burst(7, 3 + random() * 6),
        3.4 + random() * 3,
        {
          heat: 0.62,
          cool: 1.7,
          soot: 0.03 + random() * 0.03,
          rise: 1.6 + random() * 1.3,
          size: (2 + random() * 1.4) * wide,
          grow: 0.85,
          drag: 2.3,
        },
      )
    for (let i = 0; i < many(54); i++)
      particles.puff(p.copy(at).add(burst(0.7, 0.2)), t, burst(17, 1 + random() * 12), 1.3 + random() * 1.7, {
        heat: 1.15 + random() * 0.45,
        cool: 1.3 + random() * 1.1,
        soot: 0.03 + random() * 0.02,
        rise: 2.4 + random() * 2,
        size: (1.3 + random() * 1.5) * wide,
        grow: 0.75,
        drag: 3.6,
      })
    for (let i = 0; i < many(16); i++)
      particles.puff(at, t, burst(5, 1 + random() * 4), 0.35 + random() * 0.4, {
        heat: 2,
        cool: 2.4,
        size: (2 + random() * 1.5) * wide,
        grow: 1.2,
        drag: 4,
      })
    // Flat skirt of dust racing out along the ground.
    for (let i = 0; i < many(54); i++) {
      const angle = (i / many(54)) * 6.283 + random() * 0.2,
        speed = (15 + random() * 10) * wide
      particles.puff(
        p.set(v.x, 0.3, v.z),
        t,
        vec(Math.cos(angle) * speed, 0.35 + random(), Math.sin(angle) * speed),
        1.3 + random() * 1.4,
        {
          soot: 0.15 + random() * 0.07,
          rise: 0.28,
          size: (0.8 + random()) * wide,
          grow: 0.95,
          drag: 3.1,
        },
      )
    }
    for (let i = 0; i < many(170); i++)
      particles.spark(
        at,
        t,
        burst(21, 3 + random() * 19),
        0.7 + random() * 1.5,
        0.022 + random() * 0.028,
        0.12 + random() * 0.5,
      )
    for (let i = 0; i < many(96); i++) {
      const color = paint[Math.floor(random() ** 1.3 * 6)]
      this.shards.put(
        p.copy(at).add(burst(1, spread(0.4))),
        burst(11, 3 + random() * 11),
        color,
        (0.1 + random() ** 2 * 0.42) * wide,
      )
    }
  }
  // Height of a tumbling piece's lowest corner below its center.
  depth(o) {
    const m = basis.makeRotationFromQuaternion(o.quaternion).elements
    return Math.abs(m[1]) * o.half.x + Math.abs(m[5]) * o.half.y + Math.abs(m[9]) * o.half.z
  }
  tumble(o, t, dt, quiet) {
    const { vel, position: p } = o
    vel.y -= GRAVITY * dt
    for (const k of ['x', 'z']) {
      const next = { x: p.x, z: p.z }
      next[k] += vel[k] * dt
      if (free(next.x, next.z, 0.3, Math.max(0, p.y - 0.2))) p[k] = next[k]
      else vel[k] *= -0.4
    }
    p.y += vel.y * dt
    o.quaternion.premultiply(turn.setFromAxisAngle(o.axis, o.whirl * dt))
    if (o.landed) {
      // Topple toward the side it comes to rest on.
      turn.setFromUnitVectors(a.copy(o.down).applyQuaternion(o.quaternion), DOWN)
      o.quaternion.premultiply(turn.slerp(STILL, Math.exp(-dt * 5.5)))
    }
    const low = this.depth(o)
    if (p.y > low) return
    const hit = -vel.y
    p.y = low
    vel.y = hit > 2 ? hit * 0.3 : 0
    vel.x *= hit > 2 ? 0.66 : Math.exp(-dt * 4)
    vel.z *= hit > 2 ? 0.66 : Math.exp(-dt * 4)
    o.whirl *= hit > 2 ? 0.45 : Math.exp(-dt * 9)
    o.landed = true
    if (quiet || hit < 4) return
    for (let i = 0; i < 9; i++)
      this.particles.spark(
        p,
        t,
        vec(spread(6), 1 + random() * 4, spread(6)),
        0.25 + random() * 0.4,
        0.014,
        0.12,
      )
    this.particles.puff(a.set(p.x, 0.2, p.z), t, vec(spread(1), 0.5, spread(1)), 1.1, {
      soot: 0.17,
      rise: 0.3,
      size: 0.9,
    })
  }
  // Fire a steady stream of `rate` events per second, however long the frame.
  stream(v, key, rate, dt, make) {
    v.owed[key] = Math.min(6, (v.owed[key] || 0) + rate * dt)
    while (v.owed[key] >= 1) {
      v.owed[key]--
      make()
    }
  }
  flames(v, t, dt, power, spots) {
    const { particles } = this,
      { size } = v.kind,
      pick = () =>
        v.body.localToWorld(
          vec(...spots[Math.floor(random() * spots.length)]).add(
            vec(spread(0.3 * size), 0, spread(0.25 * size)),
          ),
        )
    this.stream(v, 'smoke', 13 * power, dt, () =>
      particles.puff(
        pick().add(vec(0, 0.7 * power, 0)),
        t,
        vec(spread(0.5), 1.4, spread(0.5)),
        2.6 + random() * 2,
        {
          heat: 0.55,
          cool: 2.6,
          soot: 0.022 + random() * 0.02,
          rise: 2.6,
          size: 0.45 + random() * 0.6,
          grow: 1.05,
        },
      ),
    )
    this.stream(v, 'fire', 46 * power, dt, () =>
      particles.flame(
        pick(),
        t,
        vec(spread(0.3), 0.5 + random() * 0.7, spread(0.3)),
        0.4 + random() * 0.5,
        (0.6 + random() * 0.75) * (0.5 + power * 0.6) * Math.sqrt(size),
        1.1 + random() * 0.4,
      ),
    )
    this.stream(v, 'ember', 7 * power, dt, () =>
      particles.puff(pick(), t, vec(spread(1.4), 2.2, spread(1.4)), 1 + random(), {
        heat: 2.4,
        cool: 1.2,
        soot: 0,
        rise: 2.6,
        size: 0.055,
        grow: 0,
      }),
    )
  }
  wreck(v, car, t, dt, near) {
    const { state, roll, kind } = v,
      { particles } = this,
      power = 0.3 + 0.7 * kind.size
    const age = t - v.blown,
      after = age - AIR,
      flight = clamp(age / AIR, 0, 1)
    state.burn.value = smoothstep(age, 0, 0.3)
    state.crush.value = smoothstep(age, 0, 0.12) * 0.7 + smoothstep(after, 0, 0.07) * 0.3
    state.heat.value = Math.exp(-age / 5)
    state.fade.value = clamp(1 - car.wreck / v.ride.fade, 0, 1)
    const wobble = after > 0 ? Math.exp(-after * 5) * Math.sin(after * 19) * 0.13 : 0
    roll.position.y = kind.mass + leap(age, AIR) + leap(after, HOP) - kind.sink * smoothstep(flight, 0.5, 1)
    roll.rotation.set(
      Math.sin(flight * PI) * 0.42 + flight * v.slump[0] + wobble * 0.5,
      0,
      flight * (v.flip * (PI * 2 + kind.roll) + v.slump[1]) + wobble,
      'XYZ',
    )
    for (const o of v.loose) {
      if (o.landed && !o.vel.y && o.vel.lengthSq() < 0.004 && age > 4) continue
      this.tumble(o, t, dt)
      if (!near || age > 1.25) continue
      o.trail += dt * 42
      while (o.trail >= 1) {
        o.trail--
        a.copy(o.position).addScaledVector(o.vel, -random() * dt)
        particles.puff(a, t, vec(spread(0.6), spread(0.6), spread(0.6)), 0.5 + random() * 0.8, {
          heat: 1.3 - age * 0.6,
          cool: 5,
          soot: 0.045,
          size: 0.22 + random() * 0.36,
          grow: 0.85,
        })
      }
    }
    if (after > 0 && !v.slammed) {
      v.slammed = true
      if (near && after < 0.4)
        for (let i = 0; i < 46; i++) {
          const angle = random() * 6.283,
            out = vec(Math.cos(angle), 0.1 + random() * 0.16, Math.sin(angle)).multiplyScalar(
              5 + random() * 8,
            )
          if (i < 24)
            particles.puff(a.set(v.x, 0.25, v.z), t, out, 0.9 + random() * 0.8, {
              soot: 0.18,
              rise: 0.3,
              size: 0.9,
              grow: 0.8,
              drag: 3.4,
            })
          else
            particles.spark(
              a.set(v.x, 0.3, v.z),
              t,
              out.setY(1 + random() * 6),
              0.4 + random() * 0.6,
              0.017,
              0.2,
            )
        }
    }
    const left = state.fade.value ? 0 : 1 - smoothstep(age, BURNS * 0.45, BURNS)
    if (near && left > 0 && age > 0.25)
      this.flames(v, t, dt, (age < AIR ? 1.35 : 1) * left * power, kind.wreck)
    v.scorch.material.opacity = Math.max(v.scorch.material.opacity, smoothstep(age, 0, 0.4))
  }
  // A cart that was already destroyed when it came into view shows the end of the animation.
  settle(v, t, car) {
    this.scatter(v, t - (v.ride.wreck - car.wreck) - 0.01)
    for (let i = 0; i < 150; i++) for (const o of v.loose) this.tumble(o, t, 1 / 40, true)
    v.slammed = true
    v.scorch.material.opacity = 1
  }
  update(cars, eye, t, dt, age, reach = 24, own = -1) {
    this.clock.value = t
    this.quake = 0
    let hearth = null
    for (const car of cars) {
      const v = this.carts[car.id]
      if (car.wreck && v.blown === null) {
        Object.assign(v, { x: car.x, z: car.z, yaw: car.yaw, speed: 0 })
        v.root.position.set(v.x, 0, v.z)
        v.root.rotation.y = -v.yaw
        this.settle(v, t, car)
      } else if (!car.wreck && v.blown !== null && t - v.blown > 1) {
        this.mend(v)
        v.x = 1e4
        v.state.fade.value = 1
      }
      // Carry each snapshot forward so motion stays even between them.
      const lead = car.wreck ? 0 : clamp(age, 0, 0.12),
        rate = car.turn * v.ride.drive.turn * clamp(car.speed / 6, -1, 1),
        yaw = car.yaw + rate * lead,
        at = cartPoint({ ...car, yaw: car.yaw + (rate * lead) / 2 }, 0, car.speed * lead)
      const jump = distance(at, v) > 7,
        k = jump ? 1 : ease(20, dt),
        was = v.speed
      v.x = lerp(v.x, at.x, k)
      v.z = lerp(v.z, at.z, k)
      v.yaw = swing(v.yaw, yaw, k)
      v.speed = lerp(v.speed, car.speed, ease(12, dt))
      v.rate = lerp(v.rate, rate, ease(9, dt))
      v.steer = lerp(v.steer, car.wreck ? 0 : car.turn, ease(10, dt))
      v.root.position.set(v.x, 0, v.z)
      v.root.rotation.y = -v.yaw
      const range = Math.hypot(v.x - eye.x, v.z - eye.z)
      if (v.blown !== null) {
        const since = t - v.blown,
          kick = Math.exp(-since * 2.7) + (since > AIR ? 0.4 * Math.exp((AIR - since) * 6) : 0)
        this.quake = Math.max(this.quake, kick * v.kind.size * clamp(1.25 - range / 46, 0, 1))
        this.wreck(v, car, t, dt, range < 130)
      } else {
        const close = range < reach
        v.whole.visible = v.helm.visible = close
        v.wheels.forEach((o) => (o.visible = close))
        if (v.ride === veo) {
          this.balance(v, car, t, dt, was, jump)
          v.stand.visible = close
          // Up close the simple copy only casts the shadow.
          if (v.close !== close) v.far.traverse((m) => m.layers[close ? 'disable' : 'enable'](0))
          v.close = close
        } else {
          this.drive(v, car, t, dt, was, jump)
          v.far.visible = !close
          v.glass.opacity = car.id === own ? 0.05 : 0.17 // Nobody wants to aim through a glare.
        }
        v.state.fade.value = Math.max(0, v.state.fade.value - dt * 1.1)
        v.scorch.material.opacity = Math.max(0, v.scorch.material.opacity - dt * 0.14)
        if (range < 110) this.injury(v, car, t, dt)
      }
      // Shadows cannot dissolve with the paint, so they come and go halfway through.
      const solid = v.state.fade.value < 0.5
      v.shadow.visible = solid && v.blown === null
      if (v.solid !== solid) for (const m of v.casters) m.layers[solid ? 'enable' : 'disable'](2)
      v.solid = solid
      v.root.updateMatrixWorld(true)
      const blaze = v.blown !== null ? 1 - smoothstep(t - v.blown, 6, BURNS) : +(car.hp <= v.ride.burn) * 0.6
      if (blaze > 0 && range < 45 && (!hearth || range < hearth.range)) hearth = { v, range, blaze }
    }
    this.shards.update(dt)
    // The nearest fire borrows the blast light once the flash itself has died down.
    if (hearth)
      this.particles.glow(
        a.set(hearth.v.x, 0.3 + hearth.v.kind.size, hearth.v.z),
        hearth.blaze * hearth.v.kind.size * (30 + 9 * Math.sin(t * 17) + 7 * Math.sin(t * 29 + 1)),
      )
  }
  // All carts still interpolate, burn and shed debris before the camera is placed.
  show(sight) {
    for (const v of this.carts) {
      v.root.visible = sight.model(v.root.position, 3.5, 3.5, 0.3)
      v.scorch.visible = v.scorch.material.opacity > 0 && sight.model(v.scorch.position, 7, 0.2)
    }
  }
  drive(v, car, t, dt, was, jump) {
    const step = Math.min(dt, 0.033),
      pace = Math.abs(v.speed)
    const squat = jump ? 0 : clamp(((v.speed - was) / Math.max(dt, 0.001)) * 0.0042, -0.045, 0.045),
      lean = clamp(v.speed * v.rate * 0.0013, -0.06, 0.06)
    v.dipSpeed += ((squat - v.dip) * 120 - v.dipSpeed * 11) * step
    v.dip += v.dipSpeed * step
    v.tiltSpeed += ((lean - v.tilt) * 120 - v.tiltSpeed * 11) * step
    v.tilt += v.tiltSpeed * step
    v.body.rotation.set(v.dip, 0, v.tilt)
    v.body.position.y =
      Math.sin(t * 23 + v.id) * 0.004 * Math.min(1, pace / 7) +
      Math.sin(t * 61) * 0.0016 * Math.min(1, pace / 3)
    v.wheels.forEach((o, i) => {
      o.rotation.y = i < 2 ? -v.steer * 0.44 : 0
      o.children[0].rotation.x -= (dt * v.speed) / v.kind.tire
    })
    v.helm.children[0].rotation.z = -v.steer * 1.9
  }
  // A bike leans into its turns, lifts its nose as it pulls away and rests on its stand while nobody is aboard.
  balance(v, car, t, dt, was, jump) {
    const step = Math.min(dt, 0.033),
      pace = Math.abs(v.speed),
      ridden = car.seats[0] >= 0,
      nose = jump ? 0 : clamp(((v.speed - was) / Math.max(dt, 0.001)) * 0.004, -0.04, 0.1),
      // Waiting at a standstill, the rider has their left foot on the ground.
      lean =
        clamp(-Math.atan((v.speed * v.rate) / 17), -0.54, 0.54) +
        (ridden ? 0.07 * (1 - smoothstep(pace, 0.6, 2.6)) : 0)
    v.dipSpeed += ((nose - v.dip) * 90 - v.dipSpeed * 13) * step
    v.dip += v.dipSpeed * step
    v.tiltSpeed += ((lean - v.tilt) * 90 - v.tiltSpeed * 14) * step
    v.tilt += v.tiltSpeed * step
    v.base.rotation.set(v.dip, 0, v.tilt)
    v.base.position.y = -bike.AXLES[0] * Math.sin(Math.abs(v.dip)) - v.kind.mass
    v.body.position.y =
      Math.sin(t * 27 + v.id) * 0.003 * Math.min(1, pace / 7) +
      Math.sin(t * 61) * 0.0012 * Math.min(1, pace / 3)
    v.prop = lerp(v.prop, +(!ridden && pace < 2), ease(9, dt))
    v.stand.rotation.x = -1.36 * (1 - v.prop)
    // The faster it goes, the less the bars need to turn.
    v.helm.quaternion.setFromAxisAngle(bike.STEER, -v.steer * lerp(0.6, 0.12, smoothstep(pace, 1, 14)))
    for (const o of v.wheels) o.children[0].rotation.x -= (dt * v.speed) / v.kind.tire
  }
  // Soot, smoke and finally fire show how much more a cart can take.
  injury(v, car, t, dt) {
    const { hp, burn } = v.ride,
      { size, burning, smoke } = v.kind,
      hurt = 1 - car.hp / hp,
      alight = car.hp <= burn
    v.state.burn.value = lerp(v.state.burn.value, smoothstep(hurt, 0.2, 1) * 0.72, ease(4, dt))
    v.state.heat.value = alight ? 0.7 : 0
    if (alight) this.flames(v, t, dt, (0.5 + 0.45 * (1 - car.hp / burn)) * (0.3 + 0.7 * size), burning)
    else if (hurt > 0.35)
      this.stream(v, 'smoke', (7 + (hurt - 0.35) * 30) * size, dt, () =>
        this.particles.puff(
          v.body.localToWorld(vec(spread(smoke[0]), smoke[1], smoke[2])),
          t,
          vec(spread(0.3), 0.9, spread(0.3)),
          1.5 + random() * 1.4,
          {
            soot: lerp(0.17, 0.03, smoothstep(hurt, 0.35, 0.72)),
            rise: 1.7,
            size: (0.4 + random() * 0.3) * Math.sqrt(size),
            grow: 0.8,
          },
        ),
      )
  }
}
