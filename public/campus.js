import * as T from './three.module.js'
import { REACH } from './rules.js'
import { Batch } from './batch.js'
import { campusMaterials, texture, lightCampus } from './materials.js'
import { landscape, entryLighting } from './landscape.js'
import { quad, districtPlan, zones } from './arena.js'
export { Batch }

export function buildCampus(scene, renderer) {
  const mat = campusMaterials(),
    lighting = lightCampus(scene, renderer, true)
  const stages = landscape(scene, mat, quad, districtPlan)
  let stage = stages.next()
  while (!stage.done) stage = stages.next()
  const { illuminate, prepare, plan, halls } = stage.value
  const roomLights = (pos, uniforms) => {
    illuminate(pos)
    entryLighting(plan, pos, uniforms)
  }
  const cream = 0xf1e6cc,
    iron = 0x313542
  const signCache = new Map()
  function sign(b, parent, text, x, y, z, w, h, rot = 0, bg = '#7c1228') {
    const key = text + bg
    if (!signCache.has(key)) {
      const t = texture(1024, 128, (g, W, H) => {
        g.fillStyle = bg
        g.fillRect(0, 0, W, H)
        g.strokeStyle = '#ecdec299'
        g.lineWidth = 4
        g.strokeRect(9, 8, W - 18, H - 16)
        g.fillStyle = '#fff5da'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = 'bold 78px Georgia,serif'
        g.fillText(text.toUpperCase(), W / 2, H * 0.55, W - 70)
      })
      t.anisotropy = 8
      signCache.set(
        key,
        new T.MeshStandardMaterial({
          map: t,
          roughness: 0.74,
          emissive: 0xffe1ad,
          emissiveMap: t,
          emissiveIntensity: 0.41,
        }),
      )
    }
    b.box(x, y, z - Math.cos(rot) * 0.089, w + 0.13, h + 0.127, 0.149, 0x423832, 'iron')
    const m = new T.Mesh(new T.PlaneGeometry(w, h), signCache.get(key))
    m.position.set(x, y, z)
    m.rotation.y = rot
    parent.add(m)
  }
  const flags = zones.map(({ x, z, id }) => {
    const marker = new T.Group(),
      station = new T.Group(),
      b = new Batch()
    station.add(marker)
    scene.add(station)
    const m = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
    const ring = new T.Mesh(new T.RingGeometry(REACH - 0.12, REACH, 80), m)
    const unit = new Batch(true)
    unit.cyl(x, 0.115, z, 1.77, 0.136, 0x353942, 'iron')
    unit.cyl(x, 0.21, z, 1.38, 0.114, 0xa59c84, 'iron')
    unit.cyl(x, 0.49, z, 0.69, 0.55, 0x232832, 'iron')
    unit.cyl(x, 0.786, z, 0.83, 0.122, 0xeeeabd, 'iron')
    unit.box(x, 1.17, z, 1.12, 0.85, 0.63, 0x242632, 'iron')
    unit.box(x, 1.17, z, 0.976, 0.664, 0.677, 0x667479, 'glass')
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 2; i++)
        unit.box(x + i * 0.157, 0.83, z + side * 0.39, 0.125, 0.038, 0.1, i === 0 ? 0xdf2946 : cream, 'iron')
      for (let j = 0; j < 4; j++)
        unit.box(x + side * 0.564, 1.02 + j * 0.09, z, 0.024, 0.034, 0.323, 0xbdb5a0, 'iron')
      sign(
        b,
        marker,
        id + '  /  LINK',
        x,
        1.38,
        z + side * 0.405,
        0.89,
        0.24,
        side === 1 ? 0 : Math.PI,
        '#101923',
      )
    }
    unit.build(station, mat, false)
    for (const side of [-1, 1]) {
      const screen = new T.Mesh(new T.BoxGeometry(0.82, 0.108, 0.042), m)
      screen.position.set(x, 1.063, z + side * 0.36)
      station.add(screen)
    }
    const band = new T.Mesh(new T.CylinderGeometry(0.43, 0.43, 0.057, 48), m)
    band.position.set(x, 0.68, z)
    station.add(band)

    ring.rotation.x = -Math.PI / 2
    ring.position.set(x, 0.086, z)
    marker.add(ring)
    const pole = new T.Mesh(new T.CylinderGeometry(0.052, 0.082, 5), mat.plain.clone())
    pole.material.vertexColors = false
    pole.material.color.set(iron)
    pole.position.set(x, 2.5, z)
    marker.add(pole)
    const cloth = texture(512, 320, (g, w, h) => {
      g.fillStyle = '#fff'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#47484b'
      g.lineWidth = 6
      g.beginPath()
      g.moveTo(256, 29)
      g.lineTo(393, 160)
      g.lineTo(256, 291)
      g.lineTo(119, 160)
      g.closePath()
      g.stroke()
      g.fillStyle = '#373934'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = 'bold 159px Arial'
      g.fillText(id, 256, 173)
      g.fillRect(9, 0, 7, h)
      g.fillRect(w - 17, 0, 6, h)
    })
    const flag = new T.Mesh(
      new T.PlaneGeometry(2.3, 1.4, 24, 4),
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        map: cloth,
        roughness: 0.92,
        emissiveMap: cloth,
        emissive: 0x777165,
        emissiveIntensity: 0.78,
      }),
    )

    // Print the objective letter facing outward on each side of the cloth.
    flag.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          T.ShaderChunk.map_fragment.replace('vMapUv', '(gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y))'),
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= sampledDiffuseColor.rgb;')
    }
    flag.name = id
    flag.rotation.y = -0.89
    flag.position.set(x + 1.15 * Math.cos(0.89), 4.25, z + 1.15 * Math.sin(0.89))
    marker.add(flag)
    b.build(station, mat, false)
    return { m, flag, marker, station, point: { x, z } }
  })
  return { ...lighting, flags, roomLights, prepare, halls }
}
