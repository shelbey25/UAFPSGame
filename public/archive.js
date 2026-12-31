import * as T from './three.module.js'
import { REACH } from './rules.js'
import { texture } from './materials.js'
import { rivals } from './mission.js'

// The projection follows the dressed, posed skeleton, including its seat animation.
// Read the pattern in bind space so that the bands bend with the limbs.
const clock = { value: 0 }
const projections = new Map()
export function projection(role, time) {
  clock.value = time
  if (!projections.has(role)) {
    const tint = new T.Color(rivals[role].color)
    const body = new T.MeshStandardMaterial({ color: 0x151c32, roughness: 0.42, metalness: 0.36 })
    body.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { signalTime: clock, signalColor: { value: tint } })
      s.vertexShader =
        'varying float band;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n band=position.y;')
      s.fragmentShader =
        'varying float band; uniform vec3 signalColor; uniform float signalTime;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        float line=.5+.5*sin(band*153.-signalTime*4.);
        float sweep=pow(.5+.5*sin(band*4.-signalTime*3.),12.);
        outgoingLight+=signalColor*(.18+rim*2.35+.13*line+.42*sweep);
        #include <opaque_fragment>`,
        )
    }
    projections.set(role, body)
  }
  return projections.get(role)
}

// A projected floor seal keeps both the sightline and the interaction circle clear.
function relayPad() {
  const map = texture(1024, 1024, (g) => {
    g.translate(512, 512)
    const wash = g.createRadialGradient(0, 0, 0, 0, 0, 512)
    wash.addColorStop(0, '#ffffff44')
    wash.addColorStop(0.5, '#ffffff08')
    wash.addColorStop(0.84, '#ffffff11')
    wash.addColorStop(1, '#ffffff88')
    g.fillStyle = wash
    g.beginPath()
    g.arc(0, 0, 512, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = g.fillStyle = '#fff'
    for (const [radius, width] of [
      [504, 16],
      [472, 3],
      [143, 5],
      [126, 2],
    ]) {
      g.lineWidth = width
      g.beginPath()
      g.arc(0, 0, radius, 0, Math.PI * 2)
      g.stroke()
    }
    for (let i = 0; i < 72; i++) {
      g.rotate(Math.PI / 36)
      g.fillRect(-2, 428, 4, i % 6 ? 11 : 32)
      if (i % 18 === 0) {
        g.beginPath()
        g.moveTo(-32, 458)
        g.lineTo(0, 403)
        g.lineTo(32, 458)
        g.fill()
      }
    }
    g.font = 'bold 172px Arial'
    g.textAlign = 'center'
    g.fillText('D', 0, 59)
  })
  map.anisotropy = 8
  const pad = new T.Mesh(
    new T.PlaneGeometry(2 * REACH, 2 * REACH),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  pad.rotation.order = 'YXZ'
  pad.rotation.x = -Math.PI / 2
  return pad
}

// Cloth-bound folios with metal spine ribs, gilt pages and a ribbon marker.
export function archive(scene) {
  const group = new T.Group()
  scene.add(group)
  const gold = new T.MeshStandardMaterial({
    color: 0xffd35c,
    metalness: 0.65,
    roughness: 0.28,
    emissive: 0xff9911,
    emissiveIntensity: 0.82,
  })
  const leather = new T.MeshStandardMaterial({ color: 0x8c1328, roughness: 0.8 })
  const leaf = new T.MeshStandardMaterial({ color: 0xffe7af, roughness: 0.86 })
  const book = new T.Group()
  const box = (x, y, z, w, h, d, m) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m)
    mesh.position.set(x, y, z)
    book.add(mesh)
    return mesh
  }
  box(0, 0, 0, 0.49, 0.7, 0.145, leaf)
  box(-0.24, 0, 0, 0.08, 0.76, 0.185, leather)
  box(0.13, -0.36, 0, 0.054, 0.17, 0.018, leather)
  for (const side of [-1, 1]) {
    box(0, 0, side * 0.084, 0.55, 0.76, 0.028, leather)
    for (const k of [-1, 1]) {
      box(k * 0.22, 0, side * 0.1, 0.014, 0.68, 0.014, gold)
      box(0, k * 0.335, side * 0.1, 0.45, 0.013, 0.014, gold)
      box(-0.246, k * (side > 0 ? 0.29 : 0.22), 0, 0.085, 0.024, 0.205, gold)
    }
    box(0, 0, side * 0.11, 0.235, 0.235, 0.012, gold).rotation.z = Math.PI / 4
    box(0, 0, side * 0.12, 0.15, 0.15, 0.012, leather).rotation.z = Math.PI / 4
  }
  const ring = new T.Mesh(
    new T.RingGeometry(0.53, 0.56, 48),
    new T.MeshBasicMaterial({ color: 0xffca41, side: T.DoubleSide }),
  )
  ring.rotation.x = -Math.PI / 2
  const cache = new Map()
  const pad = relayPad()
  group.add(pad)
  return (mission, time, zone, color, sight) => {
    group.visible = !!mission
    if (!mission) return
    pad.visible = sight.model(zone, REACH, 0.1)
    pad.position.set(zone.x, zone.y + 0.035, zone.z)
    pad.rotation.y = -zone.facing
    pad.material.color.set(zone.contested ? 0xffb72f : color)
    pad.material.opacity = 0.89 + 0.11 * Math.sin(time * (zone.contested ? 11 : 3))
    for (const entry of cache.values()) entry.visible = false
    for (const b of mission.books) {
      if (!sight.model(b, 0.65, 1.5)) continue
      if (!cache.has(b.id)) {
        const pair = new T.Group()
        pair.add(book.clone(), ring.clone())
        group.add(pair)
        cache.set(b.id, pair)
      }
      const pair = cache.get(b.id),
        model = pair.children[0]
      pair.visible = true
      pair.position.set(b.x, b.y + 0.055, b.z)
      model.rotation.set(-0.2, time * 1.2 + b.id, 0.09)
      model.position.y = 0.9 + Math.sin(time * 2 + b.id) * 0.09
    }
  }
}
