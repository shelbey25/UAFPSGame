import { Controller, lookDelta, padDefaults } from './gamepad.js'
import { PadMenu } from './pad-ui.js'
import { volume, outdoorSound } from './audio.js'
import { stopsFor } from './walking-plan.js'
import { at } from './district.js'
import { makeTour } from './tour.js'
import { floorOf } from './stroll.js'

const $ = (id) => document.getElementById(id)
const small = matchMedia('(pointer: coarse)').matches
const panel = $('panel'),
  canvas = $('view'),
  keys = new Set()
const prefs = {
  quality: small ? 1 : 2,
  resolution: small ? 0.68 : 1,
  bodycam: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  fov: 69,
  crowd: true,
  volume: 0.55,
  sensitivity: 1,
  optics: true,
  fog: 1,
  blur: 0.27,
  bloom: 1,
  muted: false,
}
try {
  Object.assign(prefs, JSON.parse(localStorage.quadCamera || '{}'))
} catch {}
function save() {
  try {
    localStorage.quadCamera = JSON.stringify(prefs)
  } catch {}
}
const controller = new Controller(),
  padMenu = new PadMenu()
const padSettings = { ...padDefaults }
try {
  Object.assign(padSettings, JSON.parse(localStorage.cfSettings || '{}'))
} catch {}
let gamepad = false,
  sprint = false
function keyboardMode() {
  gamepad = false
  padMenu.clear()
}
document.addEventListener('pointerdown', keyboardMode, true)
document.addEventListener('keydown', keyboardMode, true)
let tour,
  ambient,
  active = false,
  grab = null,
  stick = null,
  run = false,
  side = 0,
  forward = 0,
  last = 0,
  appeared = 0,
  hintTimer,
  photo = false
let stops = []
function hint(text) {
  $('hint').textContent = text
  clearTimeout(hintTimer)
  hintTimer = setTimeout(() => ($('hint').textContent = ''), 4400)
}
function sound() {
  volume(prefs.muted ? 0 : prefs.volume)
  $('audio').textContent = prefs.muted ? 'Sound off' : 'Sound on'
  if (!ambient) ambient = outdoorSound()
}
function quiet() {
  keys.clear()
  grab = stick = null
  side = forward = 0
  run = sprint = false
  $('pad').firstElementChild.style.transform = ''
}
function grabMouse() {
  if (!active || document.pointerLockElement || small || !canvas.requestPointerLock) return
  try {
    canvas.requestPointerLock()?.catch(() => hint('Drag the view or use the arrow keys to look around.'))
  } catch {}
}
function start() {
  if (!tour) return
  if (panel.open) panel.close()
  $('cover').hidden = true
  $('overlay').hidden = false
  active = true
  sound()
  quiet()
  last = performance.now()
  if (!gamepad) grabMouse()
  hint(
    gamepad
      ? 'Sticks to walk and look · Click LS to run · View for map · Menu for settings'
      : small
        ? 'Drag to look around. Use the thumb pad to walk.'
        : 'WASD to walk   ·   Shift to run   ·   M for map   ·   Tab for menu',
  )
}
function tab(map) {
  $('placesTab').setAttribute('aria-pressed', String(map))
  $('optionsTab').setAttribute('aria-pressed', String(!map))
  $('places').hidden = !map
  $('options').hidden = map
  if (map) drawMap()
}
function menu(map = true) {
  if (!tour || !$('cover').hidden) return
  active = false
  quiet()
  volume(0)
  if (document.pointerLockElement) document.exitPointerLock()
  if (!panel.open) panel.showModal()
  tab(map)
}
function go(i) {
  const [name, x, z, yaw, pitch] = stops[i]
  tour.place(x, z, yaw, pitch)
  if (panel.open) {
    start()
    hint(name)
  }
}
let chart
function drawMap() {
  const map = $('map'),
    g = map.getContext('2d')
  const data = tour.data
  const w = (map.width = 1280),
    h = (map.height = 1024)
  const k = Math.min((w - 48) / 1120, (h - 48) / 955)
  const project = (x, z) => [w * 0.5 + (x + 120) * k, h * 0.5 + (z - 57) * k]
  chart = (u, v) => [((u - 0.5) * w) / k - 120, ((v - 0.5) * h) / k + 57]
  function path(points) {
    g.beginPath()
    for (const [x, z] of points) g.lineTo(...project(x, z))
  }
  g.fillStyle = '#617156'
  g.fillRect(0, 0, w, h)
  for (const o of data.areas) {
    g.fillStyle = o.kind === 'park' ? '#80945c' : '#485149'
    path(o.pts)
    g.fill()
  }
  g.lineCap = g.lineJoin = 'round'
  for (const way of [...data.paths, ...data.roads]) {
    g.lineWidth = way.width * k
    g.strokeStyle = way.kind === 'service' ? '#afb2a5' : way.width < 5 ? '#d3c9a8' : '#33393d'
    path(way.pts)
    g.stroke()
  }
  for (const b of data.buildings) {
    g.fillStyle = b.special ? '#c56b49' : '#b7997d'
    path(b.pts)
    g.fill()
    for (const hole of b.holes || []) {
      path(hole)
      g.fillStyle = '#497846'
      g.fill()
    }
    if (b.entry) {
      g.fillStyle = '#fff7db'
      g.beginPath()
      g.arc(...project(b.entry.x, b.entry.z), 3.2, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 27px Inter, sans-serif'
  stops.forEach(([name, x, z], i) => {
    const [l, t] = project(x, z)
    g.beginPath()
    g.arc(l, t, 19, 0, 2 * Math.PI)
    g.fillStyle = '#9d092b'
    g.fill()
    g.strokeStyle = '#fff2df'
    g.lineWidth = 4
    g.stroke()
    g.fillStyle = 'white'
    g.fillText(i + 1, l, t + 1)
  })
  g.save()
  g.translate(...project(tour.p.x, tour.p.z))
  g.rotate(tour.p.yaw)
  g.beginPath()
  g.moveTo(0, -23)
  g.lineTo(-15, 14)
  g.lineTo(0, 8)
  g.lineTo(15, 14)
  g.closePath()
  g.fillStyle = '#9fe6ff'
  g.fill()
  g.strokeStyle = '#042540'
  g.lineWidth = 5
  g.stroke()
  g.restore()
  g.fillStyle = '#151d19d9'
  g.fillRect(18, h - 109, 178, 90)
  g.fillStyle = '#fff'
  g.fillText('100 m', 107, h - 74)
  g.fillRect(107 - k * 50, h - 45, 100 * k, 6)
  g.fillStyle = '#151d19d9'
  g.fillRect(w - 102, 18, 80, 102)
  g.fillStyle = '#fff'
  g.fillText('N', w - 62, 91)
  g.beginPath()
  g.moveTo(w - 62, 28)
  g.lineTo(w - 76, 59)
  g.lineTo(w - 48, 59)
  g.fill()
}
$('map').onclick = (e) => {
  const r = $('map').getBoundingClientRect()
  const [x, z] = chart((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  const distances = stops.map((s) => Math.hypot(x - s[1], z - s[2]))
  const i = Math.min(...distances) < 23 ? distances.indexOf(Math.min(...distances)) : -1
  if (i >= 0) return go(i)
  const b = tour.plan.building(x, z)
  if (b?.entry) {
    const { entry } = b,
      { twin, stairs = 0, yaw } = entry
    const angle = twin ? Math.atan2(twin.end[0] - twin.start[0], twin.start[1] - twin.end[1]) : 0
    tour.place(...at(entry, ...(twin?.start || [0, stairs + 1.2])), angle - yaw, twin ? 0.34 : 0.1)
  } else tour.place(x, z, tour.p.yaw, 0)
  start()
}
$('enter').onclick = start
$('resume').onclick = start
$('pause').onclick = () => menu(false)
$('atlas').onclick = () => menu()
$('placesTab').onclick = () => tab(true)
$('optionsTab').onclick = () => tab(false)
$('audio').onclick = () => {
  prefs.muted = !prefs.muted
  save()
  sound()
}
panel.oncancel = (e) => {
  e.preventDefault()
  start()
}
panel.onclick = (e) => {
  if (e.target === panel && !panel.matches(':hover')) start()
}
function fullscreen() {
  const task = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.()
  task?.catch(() => hint('Fullscreen is unavailable in this browser.'))
}
$('fullscreen').onclick = fullscreen
for (const field of document.querySelectorAll('#options input,#options select')) {
  const id = field.id,
    check = field.type === 'checkbox'
  field[check ? 'checked' : 'value'] = prefs[id]
  field.oninput = () => {
    prefs[id] = check ? field.checked : +field.value
    if (id === 'volume') prefs.muted = false
    if (id === 'quality') {
      prefs.resolution = [0, 0.65, 1, 1.35][prefs.quality]
      $('resolution').value = prefs.resolution
    }
    save()
  }
}
function turn(x, y) {
  if (!tour) return
  tour.p.yaw += x
  tour.p.pitch = Math.max(-1.43, Math.min(1.43, tour.p.pitch - y))
}
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && active) menu(false)
}
document.onmousemove = (e) => {
  if (!active || document.pointerLockElement !== canvas) return
  turn(e.movementX * 0.002 * prefs.sensitivity, e.movementY * 0.002 * prefs.sensitivity)
}
canvas.onpointerdown = (e) => {
  if (!active) return
  if (e.pointerType === 'mouse') grabMouse()
  grab = e
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!active || document.pointerLockElement || grab?.pointerId !== e.pointerId) return
  turn(
    (e.clientX - grab.clientX) * 0.004 * prefs.sensitivity,
    (e.clientY - grab.clientY) * 0.004 * prefs.sensitivity,
  )
  grab = e
}
canvas.onpointerup = canvas.onpointercancel = () => (grab = null)
function steer(e) {
  if (stick !== e.pointerId) return
  const r = $('pad').getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2
  const k = Math.max(36, Math.hypot(x, y))
  side = x / k
  forward = -y / k
  $('pad').firstElementChild.style.transform = 'translate(' + side * 36 + 'px,' + -forward * 36 + 'px)'
}
$('pad').onpointerdown = (e) => {
  stick = e.pointerId
  $('pad').setPointerCapture(stick)
  steer(e)
}
$('pad').onpointermove = steer
$('pad').onlostpointercapture = () => {
  stick = null
  side = forward = 0
  $('pad').firstElementChild.style.transform = ''
}
$('run').onpointerdown = (e) => {
  $('run').setPointerCapture(e.pointerId)
  run = true
}
$('run').onlostpointercapture = () => (run = false)
window.onblur = () => {
  controller.clear()
  if (active) menu(false)
}
window.onkeydown = (e) => {
  const k = e.code
  if (panel.open) {
    if (k === 'KeyM' && !e.repeat) {
      e.preventDefault()
      start()
    } else if (/^Digit[1-8]$/.test(k)) go(+k[5] - 1)
    return
  }
  if (!active) return
  if (k === 'Tab' || k === 'Escape' || k.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  keys.add(k)
  if (k === 'Escape' || k === 'Tab' || k === 'KeyM') menu(k === 'KeyM')
  if (k === 'KeyH') $('overlay').hidden = !$('overlay').hidden
  if (k === 'KeyP') photo = true
  if (k === 'KeyF') fullscreen()
  if (/^Digit[1-8]$/.test(k)) {
    go(+k[5] - 1)
    hint(stops[+k[5] - 1][0])
  }
}
window.onkeyup = (e) => keys.delete(e.code)
const down = (k) => +keys.has(k)
function frame(now) {
  requestAnimationFrame(frame)
  const sample = controller.poll(now, active ? 'tour' : panel.open ? 'panel' : 'cover', padSettings)
  if (sample.changed && !sample.held && gamepad) {
    keyboardMode()
    if (active) menu(false)
  }
  if (sample.held && document.hasFocus()) {
    if (sample.active || sample.changed) gamepad = true
    const { press } = sample
    if (!active) {
      if (!gamepad) return
      if (panel.open && (press.b || press.view || press.menu)) return start()
      if (panel.open && (press.lb || press.rb)) return tab(press.lb)
      padMenu.move(panel.open ? panel : $('cover'), sample, panel.open ? '#resume' : '#enter')
      return
    }
    if (press.view || press.menu) return menu(press.view)
    if (press.y) $('overlay').hidden = !$('overlay').hidden
    if (press.x) photo = true
    if (press.ls) sprint = !sprint
    if (sample.y >= -0.12 || sample.held.b) sprint = false
  }
  if (!active) return
  const dt = Math.max(0, Math.min(0.1, (now - last) * 0.001))
  if (sample.held) turn(...lookDelta(sample, dt, padSettings))
  last = now
  turn(
    (down('ArrowRight') - down('ArrowLeft')) * dt * 1.58,
    (down('ArrowDown') - down('ArrowUp')) * dt * 1.24,
  )
  const input = {
    s: (sample.x || 0) + side + down('KeyD') - down('KeyA'),
    f: forward - (sample.y || 0) + down('KeyW') - down('KeyS'),
    run: sprint || run || down('ShiftLeft') || down('ShiftRight'),
    crouch: sample.held?.b || down('KeyC') || down('KeyX'),
  }
  tour.draw(input, prefs, dt, ambient)
  if (now > appeared) {
    appeared = now + 100
    const { x, z, yaw } = tour.p,
      dir = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360
    const marker = tour.plan.entrance(x, z) || tour.plan.entrance(x, z, 3)
    const near = tour.data.buildings.filter(
      (b) => b.name && x > b.l - 8 && x < b.r + 8 && z > b.t - 8 && z < b.b + 8,
    )[0]
    const viewpoint = stops.find(([, a, b]) => Math.hypot(x - a, z - b) < 6)
    const floor = floorOf(tour.p)
    $('place').textContent =
      (floor && 'Gorgas Library · ' + floor[0] + floor.slice(1).toLowerCase()) ||
      marker?.name ||
      viewpoint?.[0] ||
      near?.name ||
      (Math.hypot(x, z) < 36
        ? 'Denny Chimes'
        : x > -171 && x < 190 && z > -253 && z < 18
          ? 'The Quad'
          : 'University of Alabama')
    $('compass').textContent =
      ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(dir / 45) % 8] +
      '  ·  ' +
      String(dir).padStart(3, '0') +
      '°'
  }
  if (photo) {
    const a = document.createElement('a')
    a.download = 'Tuscaloosa-' + Date.now() + '.png'
    a.href = canvas.toDataURL('image/png')
    a.click()
    photo = false
  }
}
async function prepare() {
  if (small) $('keys').textContent = 'Drag to look around. Use the thumb pad to walk.'
  tour = await makeTour(canvas, (v, msg) => {
    $('status').textContent = msg
    document.querySelector('progress').value = v
  })
  stops = stopsFor(tour)
  stops.forEach(([name], i) => {
    const b = document.createElement('button'),
      num = document.createElement('span')
    num.textContent = i + 1
    b.append(num, document.createTextNode(name))
    b.onclick = () => go(i)
    $('destinations').append(b)
  })
  go(
    Math.min(7, Math.max(0, (Math.trunc(Number(new URLSearchParams(location.search).get('stop'))) || 1) - 1)),
  )
  tour.draw({}, prefs, 0.016)
  requestAnimationFrame(() => {
    $('cover').classList.add('ready')
    document.querySelector('progress').hidden = $('status').hidden = true
    $('enter').hidden = false
    $('enter').focus({ preventScroll: true })
    requestAnimationFrame(frame)
  })
}
prepare().catch((err) => {
  console.error(err)
  $('status').textContent = 'Campus loading failed. Check your connection and enable WebGL 2.'
  document.querySelector('progress').hidden = true
  $('keys').textContent = ''
  $('enter').textContent = 'Retry'
  $('enter').hidden = false
  $('enter').onclick = () => location.reload()
})
