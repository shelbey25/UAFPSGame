import * as T from './three.module.js'
import { Optics } from './camera.js'
import { campusMaterials, lightCampus, assetTasks } from './materials.js'
import { landscape, entryLighting } from './landscape.js'
import { createCrowd } from './crowd.js'
import { BodyCam } from './bodycam.js'
import { chimeClock } from './audio.js'
import { floorOf, stroll } from './stroll.js'
const tick = () => new Promise((done) => setTimeout(done, 10))
const mix = (x, y, k) => x + (y - x) * k
export async function makeTour(canvas, progress = () => {}) {
  const data = await (await fetch('/quad.json')).json()
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(70, 1, 0.1, 1100)
  renderer.autoClear = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  const mat = campusMaterials(),
    light = lightCampus(scene, renderer, true)
  const optics = new Optics(renderer, light)
  progress(0.12, 'Laying out the Quad')
  await tick()
  const stages = landscape(scene, mat, data)
  let result = stages.next()
  while (!result.done) {
    progress(...result.value)
    await tick()
    result = stages.next()
  }
  const { plan, paved, illuminate, breeze, gorgas } = result.value
  progress(0.62, 'Preparing campus life')
  await tick()
  const crowd = createCrowd(scene, data.paths, {
    count: 124,
    shadows: false,
    walkable: (x, z) => plan.floor(x, z) !== null,
    groundY: (x, z) => Math.max(0.047, plan.floor(x, z) || 0),
  })
  const gait = new BodyCam(),
    bell = chimeClock()
  let loaded = 0
  await Promise.all(
    assetTasks.map((p) =>
      p.then(() => progress(0.65 + 0.22 * (++loaded / assetTasks.length), 'Loading materials')),
    ),
  )
  progress(0.9, 'Focusing the camera')
  const p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, height: 1.65 }
  function place(x, z, yaw, pitch = 0) {
    if (plan.floor(x, z) === null) {
      let found = false
      for (let r = 0.5; r < 36 && !found; r += 0.5)
        for (let a = 0; a < Math.PI * 2; a += 0.39) {
          const dx = r * Math.cos(a),
            dz = r * Math.sin(a)
          if (plan.floor(x + dx, z + dz) === 0) {
            x += dx
            z += dz
            found = true
            break
          }
        }
      if (!found) return
    }
    Object.assign(p, { x, z, y: plan.floor(x, z), yaw, pitch, vx: 0, vz: 0, visiting: false })
    p.height = p.y + 1.65
    gait.reset()
    optics.reset()
  }
  let time = 0,
    side = 1
  function draw(input, settings, dt, ambient) {
    const { f = 0, s = 0, run, crouch } = input
    const speed = (run ? 5.34 : crouch ? 1.14 : 1.68) / Math.max(1, Math.hypot(f, s))
    const cs = Math.cos(p.yaw),
      sn = Math.sin(p.yaw)
    const accel = 1 - Math.exp(-dt * (s || f ? 8.5 : 12))
    p.vx = mix(p.vx, (sn * f + cs * s) * speed, accel)
    p.vz = mix(p.vz, (-cs * f + sn * s) * speed, accel)
    const ox = p.x,
      oz = p.z
    stroll(plan, p, dt)
    const rate = Math.hypot(p.x - ox, p.z - oz) / Math.max(0.001, dt)
    const rig = gait.update(dt, {
      speed: rate,
      yaw: p.yaw,
      pitch: p.pitch,
      strafe: s,
      sprint: run,
      enabled: settings.bodycam,
    })
    time += dt
    p.height = mix(p.height, p.y + (crouch ? 1.15 : 1.65), 1 - Math.exp(-dt * 12))
    camera.position.set(p.x + rig.dx, p.height + rig.dy, p.z + rig.dz)
    camera.rotation.set(rig.pitch, -rig.yaw, rig.roll, 'YXZ')
    const scale =
      Math.min(devicePixelRatio, 1.8, Math.sqrt(5150000 / (innerWidth * innerHeight))) * settings.resolution
    const w = Math.max(1, Math.round(innerWidth * scale)),
      h = Math.max(1, Math.round(innerHeight * scale))
    if (optics.resize(w, h)) camera.aspect = w / h
    camera.fov = settings.fov + rig.widen
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    light.dome.position.copy(camera.position)
    light.sunlight(camera.position, time)
    illuminate(camera.position)
    gorgas.update(camera.position, time)
    entryLighting(plan, camera.position, optics.uniforms)
    breeze(time, camera.position, renderer.shadowMap.needsUpdate)
    crowd.group.visible = settings.crowd
    if (settings.crowd) crowd.update(dt, camera)
    const v = light.sun.clone().multiplyScalar(270).add(camera.position).project(camera)
    const flare = settings.optics && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1
    optics.uniforms.flare.value.set(0.5 + 0.5 * v.x, 0.5 + 0.5 * v.y, flare ? 0.65 : 0)
    optics.render(scene, camera, null, camera, settings, dt, time, false, false)
    bell(dt, p, p.yaw)
    if (rig.step) side *= -1
    const inside = !!plan.entrance(p.x, p.z) || !!floorOf(p)
    ambient?.(dt, inside, rig.step, paved(p.x, p.z) || inside, rate, side)
  }
  return { draw, place, p, plan, data, scene, camera, renderer, crowd }
}
