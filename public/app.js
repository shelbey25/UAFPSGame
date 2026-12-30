import { hudBar, cartPanel, deployScreen } from './hud.js'
import { locker, castScreen, squadScreen } from './locker.js'
import { callsigns, cast, SQUAD, loadout, looks, roster, canDeploy, gadget, HOLD, joyride } from './rules.js'
import { icon } from './icons.js'
import { mapDraw, orderText } from './map.js'
import { sound, volume, motor } from './audio.js'
import { sag, rise, MUZZLE } from './ballistics.js'
import {
  kits,
  teams,
  houses,
  X,
  Z,
  minX,
  minZ,
  RADIUS,
  LIMIT,
  DURATION,
  distance,
  clamp,
  rayWall,
  fragile,
} from './world.js'
const $ = (id) => document.getElementById(id)
const hide = (id, v = true) => ($(id).hidden = v)
const html = (id, v) => {
  if ($(id).innerHTML !== v) $(id).innerHTML = v
}
const roomParam = new URLSearchParams(location.search)
  .get('room')
  ?.toUpperCase()
  .replace(/[^A-Z0-9]/g, '')
  .slice(0, 5)
const settings = {
  fov: 78,
  bodycam: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  bloom: 1,
  quality: 2,
  resolution: 1,
  sensitivity: 1,
  volume: 0.55,
  muted: false,
  optics: true,
  blur: 0.42,
  fog: 1,
  reduce: false,
  ...JSON.parse(localStorage.cfSettings || '{}'),
}
const saved = JSON.parse(localStorage.cfKit || '{}')
const kit = {
  ...loadout(saved),
  side: Number(saved.side === 1),
  looks: looks(saved.looks),
  squad: roster(saved.squad),
}
let slot = 0,
  member = 0,
  draft = null,
  selectedOrder = 'move'

const save = () => {
  localStorage.cfSettings = JSON.stringify(settings)
  localStorage.cfKit = JSON.stringify(kit)
}
const keys = new Set()
let state,
  ws,
  team = 0,
  solo = false,
  renderer,
  loading,
  page = 'play',
  dialog = '',
  group = SQUAD,
  room = '',
  invite = '',
  toastTimer
let fallback = false,
  active = false,
  firing = false,
  toss = -1, // Slot of the throwable being lined up.
  gap = 9, // Pixels between the middle of the crosshair and its lines.
  yaw = 0,
  pitch = 0,
  wasLocked = false,
  drag = false,
  lastFrame = 0,
  lastState = 0,
  step = 0,
  feed = [],
  notice = '',
  noticeUntil = 0,
  alarm = 0,
  replay = 0
const inMatch = () => active && state?.winner === null && !dialog && $('tactical').hidden
const playing = () => inMatch() && !state.units[team].dead
// After a cart takes you out, watch the explosion for a moment before choosing a terminal.
const watching = () => inMatch() && !!state.units[team].dead && performance.now() < replay
// The gadget in hand, ready to throw along the arc on screen, or -1.
function inHand() {
  if (toss < 0 || !playing() || state.time < 0 || state.units[team].car >= 0) return -1
  const { gear, cool, jam } = state.me
  return jam || cool[toss] ? -1 : gear[toss]
}
const aiming = () =>
  playing() && state.units[team].seat !== 0 && inHand() < 0 && (keys.has('KeyV') || keys.has('Mouse2'))
const send = (m) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m))
}
const setSound = () => {
  html('sound', icon(settings.muted ? 'muted' : 'sound'))
  volume(settings.muted ? 0 : settings.volume)
}
const teamColor = (t) => (t === 0 ? 'red' : t === 1 ? 'blue' : '')
const clock = (time) => Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0')
const nameOf = (id) =>
  id < 2 ? houses[id] + ' Lead' : houses[state.units[id].team] + ' ' + callsigns[(id - 2) % SQUAD]
function toast(msg) {
  $('toast').textContent = msg
  hide('toast', false)
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => hide('toast'), 3000)
}
function note(msg, seconds = 2) {
  notice = msg
  noticeUntil = performance.now() + seconds * 1000
}
document.querySelectorAll('[data-icon]').forEach((e) => (e.innerHTML = icon(e.dataset.icon)))
if (settings.muted) html('sound', icon('muted'))
for (let i = 0; i < 34; i++) {
  const e = document.createElement('i')
  e.style.cssText =
    'left:' +
    Math.random() * 100 +
    '%;width:' +
    (1 + Math.random() * 3) +
    'px;height:2px;animation-delay:-' +
    Math.random() * 17 +
    's;animation-duration:' +
    (8 + Math.random() * 10) +
    's'
  $('embers').append(e)
}
function refreshLocker() {
  if (dialog === 'refit') {
    html('refit', locker(draft, slot))
    return
  }
  html(
    'loadout',
    page === 'cast'
      ? castScreen(kit)
      : page === 'team'
        ? squadScreen(kit, member)
        : '<div class="locker-head"><h2>Loadout</h2><p>Commander · Saved automatically</p></div>' +
          locker(kit, slot),
  )
  preview()
}
const mine = () => kit.side * 2 + kit.looks[kit.side].style
let stage
// Stand the chosen character on the page. The pages still work if the preview can't load.
async function preview() {
  const slot = $('loadout').querySelector('.stand')
  if (!slot) return (await stage)?.stop()
  stage ??= import('./stage.js').then(({ Stage }) => new Stage()).catch((err) => console.error(err))
  const view = await stage
  if (!view || !slot.isConnected) return
  const mate = page === 'team' && kit.squad[member],
    { style, tone } = mate || kit.looks[kit.side],
    id = kit.side * 2 + style
  view.show(slot, { style: id, tone, weapon: (mate || kit).weapon, label: cast[id].name })
  for (const img of $('loadout').querySelectorAll('[data-face]'))
    view.face(...img.dataset.face.split('/').map(Number)).then((src) => (img.src = src))
}
function homePage(p) {
  page = p
  hide('play', p !== 'play')
  hide('loadout', p === 'play')
  $('home').classList.toggle('sub', p !== 'play')
  document.querySelectorAll('[data-page]').forEach((e) => e.classList.toggle('active', e.dataset.page === p))
  html('who', cast[mine()].name)
  if (p !== 'play') refreshLocker()
  else stage?.then((view) => view?.stop())
}
homePage('play')
function refit() {
  if (!state.terminal || state.zones.find((z) => z.id === state.terminal)?.owner !== team) return
  draft = { weapon: state.me.first, mod: state.me.mod, gear: [...state.me.gear] }
  slot = 0
  panel('refit', 'Terminal ' + state.terminal, '<div id="refit"></div>' + btn('apply', 'Apply loadout', true))
  unlock()
  refreshLocker()
}
const btn = (a, text, primary = false) =>
  '<button class="btn ' + (primary ? 'primary' : '') + '" data-action="' + a + '">' + text + '</button>'
function panel(id, title, contents) {
  dialog = id
  html('dialog', '<h2 id="dialogTitle">' + title + '</h2>' + contents)
  hide('modal', false)
}
const ctrlRows = [
  ['W A S D', 'Move / drive'],
  ['Mouse', 'Look · Drag if unlocked'],
  ['Left click', 'Fire'],
  ['V / RMB', 'Hold to aim'],
  ['Shift', 'Sprint'],
  ['Space', 'Jump / brake'],
  ['Shift + Space', 'Crash through a library window'],
  ['Ctrl / C', 'Crouch'],
  ['1 2 3', 'Rifle / sniper / pistol'],
  ['R', 'Reload'],
  ['Q / F', 'Hold to line up a throw · Release to throw'],
  ['Z', 'Deploy equipped trap'],
  ['A – E', 'Choose a friendly terminal after death'],
  ['Hold E · 8s', 'Capture at a terminal'],
  ['B / L', 'Friendly terminal · Ammo / loadout'],
  ['E', 'Drive or ride in a Joyride / hop out'],
  ['X', 'Switch Joyride seat · Passengers can shoot'],
  ['M', 'Map and squad orders'],
  ['G', 'Regroup teammates / call them aboard'],
  ['Tab', 'Scoreboard'],
  ['Esc / P', 'Menu'],
]
function controls() {
  panel(
    'controls',
    'Controls',
    ctrlRows.map(([k, t]) => '<div class="row"><kbd>' + k + '</kbd><span>' + t + '</span></div>').join('') +
      btn('close', 'Back'),
  )
}
function preferences() {
  panel(
    'settings',
    'Settings',
    [
      ['volume', 'Sound volume', 0, 1, 0.05],
      ['sensitivity', 'Mouse sensitivity', 0.2, 2.5, 0.1],
      ['fov', 'Field of view', 60, 95, 1],
      ['quality', 'Lighting detail', 1, 3, 1],
      ['resolution', 'Render scale', 0.5, 1.65, 0.05],
      ['bloom', 'Bloom', 0, 2, 0.05],
      ['blur', 'Motion blur', 0, 1, 0.02],
      ['fog', 'Volumetric haze', 0.45, 1.45, 0.05],
    ]
      .map(
        ([id, n, min, max, step]) =>
          '<label for="' +
          id +
          '">' +
          n +
          '<output id="' +
          id +
          'Value">' +
          settings[id] +
          '</output></label><input type="range" id="' +
          id +
          '" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          settings[id] +
          '">',
      )
      .join('') +
      [
        ['bodycam', 'Body camera motion'],
        ['optics', 'Lens effects & distortion'],
        ['reduce', 'Reduce flash brightness'],
      ]
        .map(
          ([id, n]) =>
            '<label>' +
            n +
            '<input type="checkbox" id="' +
            id +
            '" ' +
            (settings[id] ? 'checked' : '') +
            '></label>',
        )
        .join('') +
      btn('close', 'Done', true),
  )
}
$('dialog').oninput = (e) => {
  const t = e.target
  if (!Object.hasOwn(settings, t.id)) return
  settings[t.id] = t.type === 'checkbox' ? t.checked : Number(t.value)
  if ($(t.id + 'Value')) $(t.id + 'Value').textContent = t.value
  if (t.id === 'volume') {
    settings.muted = false
    setSound()
  }
  save()
}
function join(code = '') {
  panel(
    'join',
    'Join match',
    '<p>Enter the five-character room code from the host.</p><form id="joinForm"><input type="text" id="roomInput" maxlength="5" autocomplete="off" placeholder="CODE" aria-label="Room code" required pattern="[a-zA-Z0-9]{5}"><button class="btn primary">Join match</button></form>',
  )
  $('roomInput').value = code
  $('roomInput').focus()
  $('joinForm').onsubmit = (e) => {
    e.preventDefault()
    connectMatch('join', $('roomInput').value.toUpperCase())
  }
}
async function connectMatch(type, code) {
  if (!renderer) {
    panel(
      'loading',
      'Loading campus',
      '<p>Preparing the sky, surfaces and models…</p>' + btn('close', 'Cancel'),
    )
    const title = $('dialogTitle')
    await warm()
    if (!renderer || dialog !== 'loading' || title !== $('dialogTitle')) return
    if (type === 'join') join(code)
    else close()
  }
  if (ws?.readyState !== 1) {
    toast('Reconnecting to the game server…')
    return
  }
  send({ type, kit, code })
}
function lobby(m) {
  room = m.code
  const base = ['localhost', '127.0.0.1'].includes(location.hostname) && m.lan ? m.lan : location.origin
  invite = base + '/?room=' + room
  panel(
    'lobby',
    'Host match',
    '<p>Waiting for a second player to lead the ' +
      teams[1 - kit.side] +
      '. Share this link on the same network or enter the code on this server.</p><div class="roomcode">' +
      room +
      '</div><p class="link">' +
      invite +
      '</p>' +
      btn('copy', 'Copy invite link', true) +
      btn('practice', 'Practice vs AI instead') +
      '<p>The match starts when your opponent joins.</p>',
  )
}
function clearInput() {
  motor(null)
  keys.clear()
  firing = drag = false
  toss = -1
  hide('scoresheet')
  if (active) sendInput()
}
function unlock() {
  wasLocked = false
  if (document.pointerLockElement) document.exitPointerLock()
  clearInput()
}
function lock() {
  if (!playing() || document.pointerLockElement) return
  try {
    $('view')
      .requestPointerLock()
      ?.catch(() => {
        fallback = true
      })
  } catch {
    fallback = true
  }
}
function pause() {
  if (!active || state?.winner !== null) return
  hide('tactical')
  panel(
    'pause',
    solo ? 'Paused' : 'Match menu',
    '<p>' +
      teams[team] +
      ' Lead · ' +
      (solo ? 'Practice vs AI' : 'Room ' + room + ' · Match continues') +
      '</p>' +
      btn('resume', 'Resume', true) +
      btn('settings', 'Settings') +
      btn('controls', 'Controls') +
      btn('leave', 'Leave match'),
  )
  unlock()
  if (solo) send({ type: 'pause', value: true })
}
function resume() {
  dialog = ''
  hide('modal')
  hide('tactical')
  lock()
  if (solo) send({ type: 'pause', value: false })
}
function close() {
  if (!$('tactical').hidden) {
    hide('tactical')
    if (active) lock()
    return
  }
  if (dialog === 'result' || dialog === 'lobby') {
    leave()
    return
  }
  if (active && dialog === 'refit') {
    resume()
    return
  }
  if (active && dialog !== 'pause') {
    pause()
    return
  }
  if (active) {
    resume()
    return
  }
  dialog = ''
  hide('modal')
}
function leave() {
  send({ type: 'leave' })
  active = false
  dialog = ''
  room = ''
  state = null
  motor(null)
  unlock()
  hide('tactical')
  hide('modal')
  hide('hud')
  hide('deployment')
  hide('home', false)
  homePage('play')
  if (location.search) history.replaceState({}, '', location.pathname)
}
function openMap() {
  if (active && !state) return
  if (!active && page !== 'play') homePage('play')
  hide('tactical', false)
  unlock()
  drawOrders()
  mapDraw($('map'), state, team, yaw, false, group)
}
function order(mode, extra = {}) {
  send({ type: 'order', group, mode, ...extra })
  sound('ui')
}
function drawOrders() {
  html(
    'mapInfo',
    active
      ? teams[team] + ' · ' + clock(Math.max(0, DURATION - state.time))
      : 'Territory control   /   Tuscaloosa, AL',
  )
  if (!active) {
    html(
      'orders',
      '<h3>Control terminals</h3><p>Hold E at a terminal for 8 seconds to secure a checkpoint. Each checkpoint earns one point per second. Reach 600 points, lead at seven minutes, or eliminate a team with no checkpoints.</p><p>Collect ammo with B or update your equipment with L at a friendly terminal. Gold steps mark stairs. Walk up to reach the second floor. During a match, click the map to direct teammates.</p><p>Gorgas Library is open on every floor. Shoot out its lights and windows.</p>' +
        btn('close', 'Back to play', true),
    )
    return
  }
  const allies = state.units.filter((u) => u.team === team && u.id >= 2)
  const labels = {
    move: 'Move',
    attack: 'Attack',
    defend: 'Defend',
    hunt: 'Hunt',
    follow: 'Follow',
    auto: 'Auto',
  }
  html(
    'orders',
    `<h3>Team orders</h3>
    ${[...callsigns, 'All four']
      .map((n, i) => {
        const u = allies[i]
        const info = u ? (u.dead ? 'Down' : u.resupplying ? 'Seeking ammo' : orderText(state.orders[i])) : ''
        return `<button class="btn${group === i ? ' selected' : ''}" data-group="${i}"><span>${u ? i + 1 + ' / ' : ''}${n}${u ? '<small>' + kits[u.weapon].name + ' · ' + u.rounds + ' rounds</small>' : ''}</span><small>${info}</small></button>`
      })
      .join('')}
    <div class="modes">${Object.entries(labels)
      .map(
        ([mode, name]) =>
          `<button class="btn${selectedOrder === mode ? ' selected' : ''}" data-order="${mode}">${name}</button>`,
      )
      .join('')}</div>
    <p>${['attack', 'defend'].includes(selectedOrder) ? 'Click a terminal to ' + selectedOrder + '.' : 'Click a teammate or select a name. Click the map to move. Shift-click queues stops.'}</p>`,
  )
}
$('map').onclick = (e) => {
  if (!active || !state) return
  const rect = $('map').getBoundingClientRect()
  const v = {
    x: minX + ((e.clientX - rect.left) / rect.width) * 2 * X,
    z: minZ + ((e.clientY - rect.top) / rect.height) * 2 * Z,
  }
  const nearest = (a) => a.sort((a, b) => distance(a, v) - distance(b, v))[0]
  const ally = nearest(state.units.filter((u) => u.team === team && u.id >= 2 && !u.dead))
  if (['attack', 'defend'].includes(selectedOrder)) {
    const z = nearest([...state.zones])
    if (distance(z, v) > Math.max(RADIUS, (20 * X) / rect.width)) {
      toast('Select a terminal on the map')
      return
    }
    order(selectedOrder, { zone: z.id })
    selectedOrder = 'move'
  } else if (ally && distance(ally, v) < Math.max(4, 10500 / rect.width) && !e.shiftKey) {
    group = ally.slot
    selectedOrder = 'move'
  } else {
    order('move', { ...v, queue: e.shiftKey })
    selectedOrder = 'move'
  }
  drawOrders()
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button')
  if (!b) return
  setSound()
  sound('ui')
  const d = b.dataset
  if (d.page) {
    if (d.page === 'map') openMap()
    else homePage(d.page)
  }
  if (d.member !== undefined) {
    member = +d.member
    refreshLocker()
  }
  if (d.slot !== undefined) {
    slot = +d.slot
    refreshLocker()
  }
  if (d.cast !== undefined || d.style !== undefined || d.tone !== undefined) {
    if (d.cast !== undefined) {
      kit.side = +d.cast >> 1
      kit.looks[kit.side].style = +d.cast & 1
    }
    const who = page === 'team' ? kit.squad[member] : kit.looks[kit.side]
    if (d.style !== undefined) who.style = +d.style
    if (d.tone !== undefined) who.tone = +d.tone
    save()
    refreshLocker()
  }
  if (d.weapon !== undefined || d.mod !== undefined || d.device !== undefined) {
    const edit = dialog === 'refit' ? draft : page === 'team' ? kit.squad[member] : kit
    if (d.device !== undefined) {
      const id = +d.device,
        other = edit.gear.indexOf(id)
      if (other >= 0) edit.gear[other] = edit.gear[slot]
      edit.gear[slot] = id
    }
    for (const k of ['weapon', 'mod']) if (d[k] !== undefined) edit[k] = +d[k]
    if (dialog !== 'refit') save()
    refreshLocker()
  }
  if (d.action === 'apply' && dialog === 'refit') {
    send({ type: 'equip', kit: draft })
    resume()
  }
  if (d.group !== undefined) {
    group = +d.group
    selectedOrder = 'move'
    drawOrders()
  }
  if (d.order) {
    selectedOrder = d.order
    if (!['move', 'attack', 'defend'].includes(selectedOrder)) {
      order(selectedOrder)
      selectedOrder = 'move'
    }
    drawOrders()
  }
  if (b.id === 'sound') {
    settings.muted = !settings.muted
    setSound()
    save()
  }
  switch (d.action) {
    case 'settings':
      preferences()
      break
    case 'controls':
      controls()
      break
    case 'close':
      close()
      break
    case 'join':
      join()
      break
    case 'create':
    case 'solo':
      connectMatch(d.action)
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText(invite)
        toast('Invite link copied')
      } catch {
        const range = document.createRange()
        range.selectNodeContents(document.querySelector('.link'))
        getSelection().removeAllRanges()
        getSelection().addRange(range)
        toast('Link selected. Copy to share.')
      }
      break
    case 'practice':
      send({ type: 'practice' })
      break
    case 'leave':
      leave()
      break
    case 'resume':
      resume()
      break
    case 'rematch':
      send({ type: 'rematch' })
      b.disabled = true
      b.textContent = 'Waiting for opponent'
      break
  }
})
$('modal').onclick = (e) => {
  if (e.target === $('modal') && dialog !== 'lobby') close()
}
function input() {
  const on = playing()
  const held = (k) => on && keys.has(k)
  return {
    type: 'input',
    yaw,
    pitch,
    f: +held('KeyW') - held('KeyS'),
    s: +held('KeyD') - held('KeyA'),
    aim: aiming(),
    use: !!held('KeyE'),
    fire: firing && on && inHand() < 0,
    run: held('ShiftLeft') || held('ShiftRight'),
    jump: held('Space'),
    crouch: held('KeyC') || held('ControlLeft'),
  }
}
function showAim(ads) {
  hide('scope', !ads || state.units[team].weapon !== 1 || !!state.me.reload)
  $('aim').classList.toggle('ads', ads)
  $('aim').classList.toggle('toss', inHand() >= 0)
}
// Marks under the middle of the scope show where rounds land at longer range.
const scope = kits[1],
  marks = [100, 150, 200].map((d) => {
    const below = (MUZZLE + sag(scope, d)) / d - rise(scope)
    return `<i style="top:${50 + (50 * below) / Math.tan((scope.zoom * Math.PI) / 360)}%"><b>${d}</b></i>`
  })
html('scope', marks.join(''))
function sendInput() {
  if (!active) return
  const i = input()
  // Reflect press and release locally, even between server snapshots.
  showAim(i.aim)
  send(i)
}
setInterval(sendInput, 1000 / 30)
function letGo() {
  const id = inHand()
  if (id >= 0) send({ type: 'item', id, yaw, pitch })
  toss = -1
}
function chooseSpawn(id) {
  const zone = state?.zones.find((z) => z.id === id)
  if (!active || !state?.units[team].dead || dialog || !$('tactical').hidden || zone?.owner !== team) return
  if (!canDeploy(zone, team)) {
    toast('Terminal ' + id + ' is under capture')
    return
  }
  setSound()
  sound('ui')
  send({ type: 'deploy', zone: id, death: state.units[team].deaths })
}
$('deployment').onclick = (e) => {
  const b = e.target.closest('[data-deploy]')
  if (b) chooseSpawn(b.dataset.deploy)
}
window.onkeydown = (e) => {
  const k = e.code
  if (k === 'Escape') {
    if (!dialog && $('tactical').hidden && active) pause()
    else close()
    return
  }
  if (dialog || e.repeat || (active && !state)) return
  if (k === 'KeyM') {
    if ($('tactical').hidden) openMap()
    else close()
    return
  }
  if (active && state?.units[team].dead && $('tactical').hidden) {
    if (/^Key[A-E]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) chooseSpawn(k[3])
    if (k === 'KeyP') pause()
    return
  }
  if (!playing()) return
  if (k === 'KeyP') {
    pause()
    return
  }
  if (k === 'Tab') {
    e.preventDefault()
    hide('scoresheet', false)
  }
  keys.add(k)
  if (k === 'KeyQ' || k === 'KeyF') toss = Number(k === 'KeyF')
  // Reaching for a weapon or its sights puts the throwable away.
  if (/^(Digit[123]|KeyV)$/.test(k)) toss = -1
  if (k === 'KeyZ') send({ type: 'item', id: state.me.gear[2] })
  if (k === 'KeyL') {
    refit()
    return
  }
  if (k === 'KeyB') send({ type: 'supply' })
  if (/^Digit[123]$/.test(k)) send({ type: 'weapon', id: +k[5] - 1 })
  if (k === 'KeyR') send({ type: 'reload' })
  if (k === 'KeyE' && !state.terminal) send({ type: 'car' })
  const riding = state.units[team].car >= 0
  if (k === 'KeyX' && riding) send({ type: 'seat' })
  if (k === 'KeyG') {
    send({ type: 'order', group: SQUAD, mode: 'follow' })
    note(riding ? 'Squad called to your Joyride' : 'Team regrouping')
  }
  sendInput()
}
window.onkeyup = (e) => {
  keys.delete(e.code)
  if (toss >= 0 && e.code === ['KeyQ', 'KeyF'][toss]) letGo()
  if (e.code === 'Tab') hide('scoresheet')
  sendInput()
}
document.oncontextmenu = (e) => {
  if (active) e.preventDefault()
}
$('view').onmousedown = (e) => {
  if (!playing()) return
  setSound()
  if (!document.pointerLockElement) {
    drag = true
    lock()
    if (e.button === 0 && !fallback) return
  }
  const throwing = inHand() >= 0
  if (e.button === 0 && throwing) letGo()
  else if (e.button === 0) firing = true
  if (e.button === 2) {
    toss = -1
    // The click that puts a throwable away doesn't also raise the sights.
    if (!throwing) keys.add('Mouse2')
  }
  sendInput()
}
document.onmouseup = (e) => {
  if (e.button === 0) firing = drag = false
  if (e.button === 2) keys.delete('Mouse2')
  sendInput()
}
document.onmousemove = (e) => {
  if (!playing() || (!document.pointerLockElement && !drag)) return
  const sens = settings.sensitivity * 0.0021 * (aiming() ? (state.units[team].weapon === 1 ? 0.25 : 0.63) : 1)
  yaw = (yaw + e.movementX * sens) % (Math.PI * 2)
  pitch = clamp(pitch - e.movementY * sens, -1.45, 1.45)
}
document.onpointerlockchange = () => {
  if (document.pointerLockElement) {
    wasLocked = true
    fallback = false
  } else if (wasLocked && playing()) {
    wasLocked = false
    pause()
  }
}
window.onblur = () => {
  clearInput()
  if (playing() && solo) pause()
}
function warm() {
  if (!loading)
    loading = import('./render.js')
      .then(async ({ Renderer }) => {
        const engine = new Renderer($('view'))
        await engine.ready
        renderer = engine
      })
      .catch((err) => {
        console.error(err)
        loading = null
        leave()
        panel(
          'error',
          'Rendering unavailable',
          '<p>Enable WebGL 2 and hardware acceleration in your browser to play.</p>' + btn('close', 'Back'),
        )
      })
  return loading
}
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host)
  ws.onopen = () => {
    $('connection').textContent = 'Online'
    document.querySelector('.status').classList.add('online')
  }
  ws.onclose = () => {
    $('connection').textContent = 'Offline'
    document.querySelector('.status').classList.remove('online')
    if (active || dialog === 'lobby') {
      leave()
      toast('Server connection lost')
    }
    setTimeout(connect, 1400)
  }
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    switch (m.type) {
      case 'lobby':
        lobby(m)
        break
      case 'start':
        active = true
        team = m.team
        solo = m.solo
        room = m.code
        state = null
        group = SQUAD
        selectedOrder = 'move'
        feed = []
        notice = ''
        replay = 0
        clearInput()
        stage?.then((view) => view?.stop())
        renderer?.reset()
        hide('modal')
        hide('tactical')
        hide('home')
        hide('deployment')
        hide('hud', false)
        dialog = ''
        html('banner', 'Deploying')
        html('feed', '')
        hide('toast')
        break
      case 'state':
        if (active) update(m)
        break
      case 'left':
        toast('Opponent left · AI has taken command')
        break
      case 'joined':
        toast('Opponent connected')
        break
      case 'voted':
        if (m.team !== team) toast('Opponent requested a rematch')
        break
      case 'error':
        toast(m.message)
        break
    }
  }
}
connect()
if (roomParam) join(roomParam)
function scores(s) {
  return (
    '<div class="results">' +
    [0, 1]
      .map((t) => {
        const units = s.units.filter((u) => u.team === t)
        return (
          '<div class="' +
          teamColor(t) +
          '">' +
          teams[t] +
          ' · ' +
          s.score[t] +
          '</div><div class="statline muted"><span>Unit</span><span>Tags / Deaths / Caps</span></div>' +
          units
            .map(
              (u, i) =>
                '<div class="statline"><span>' +
                ['Lead', ...callsigns][i] +
                '</span><span>' +
                u.kills +
                ' / ' +
                u.deaths +
                ' / ' +
                u.caps +
                '</span></div>',
            )
            .join('')
        )
      })
      .join('') +
    '</div>'
  )
}
// Library windows and lights breaking around you. A blast takes out many at once, so only the closest few are heard.
function crashes(list, me) {
  for (const f of list.sort((a, b) => distance(a, me) - distance(b, me)).slice(0, 4)) {
    const d = distance(f, me),
      side = ((f.x - me.x) * Math.cos(yaw) + (f.z - me.z) * Math.sin(yaw)) / (d || 1)
    sound(fragile[f.id].type, 0.95 / (1 + d * 0.09), clamp(side, -1, 1))
  }
}
function update(m) {
  const prev = state?.units[team],
    me = m.units[team],
    cart = m.cars[me.car],
    driving = me.seat === 0
  // The driver looks where the cart is pointing. Everyone else aims freely.
  if (!prev || (prev.dead && !me.dead) || driving || prev.seat === 0) {
    yaw = me.yaw
    pitch = me.pitch
  }
  state = m
  // Whoever joins takes the side the host left open.
  if (!prev && team !== kit.side)
    note(`The host leads the ${teams[kit.side]} · You lead the ${teams[team]}`, 5)
  if (cart && prev && (prev.car !== me.car || prev.seat !== me.seat)) {
    const chauffeur = m.units[cart.seats[0]]
    note(
      driving
        ? 'You have the wheel'
        : joyride.seats[me.seat].name + (chauffeur ? ' · ' + nameOf(chauffeur.id) + ' is driving' : ''),
    )
    sound('seat')
  }
  if (prev?.dead && !me.dead) {
    note('Redeployed · Full magazines', 2)
    renderer?.reset(false)
    if (document.hasFocus()) lock()
  }
  if (dialog === 'refit' && (!m.terminal || m.zones.find((z) => z.id === m.terminal)?.owner !== team)) {
    hide('modal')
    dialog = ''
    toast('Terminal link lost')
  }
  lastState = performance.now()
  if (!prev && document.hasFocus() && navigator.userActivation?.isActive) lock()
  if (m.winner !== null) {
    hide('deployment')
    hide('tactical')
    unlock()
    motor(null)
    panel(
      'result',
      m.winner < 0 ? 'Draw' : team === m.winner ? 'Victory' : 'Defeat',
      scores(m) + btn('rematch', 'Rematch', true) + btn('leave', 'Main menu'),
    )
    return
  }
  if (me.dead) {
    if (!prev?.dead) {
      unlock()
      hide('tactical')
      const blast = m.fx.find((f) => f.type === 'boom' && distance(f, me) < 10)
      if (blast && renderer && m.fx.some((f) => f.id === team && f.how === 'Joyride blast')) {
        replay = lastState + 2600
        renderer.spectate(blast)
      }
    }
    if (!watching()) deployScreen(m, team)
  } else hide('deployment')
  // Glass you ran through yourself has been heard already.
  crashes(
    m.fx.filter((f) => f.type === 'shatter' && !renderer?.early.has(f.id)),
    me,
  )
  for (const f of m.fx) {
    if ((playing() || watching()) && !document.hidden) renderer?.event(f, m, team)
    if (f.type === 'full' && f.id === team) note('Ammo already full')
    if (f.id === team && ['supplied', 'equipped', 'pickup'].includes(f.type)) {
      note(
        f.type === 'pickup'
          ? 'Ammo +' + f.count
          : f.type === 'supplied'
            ? 'Ammo collected'
            : 'Loadout updated',
      )
      sound('capture')
    }
    if (['wave', 'emp', 'trap', 'field'].includes(f.type))
      sound('damage', 0.52 / (1 + distance(me, f) * 0.11))
    if (f.type === 'shot') {
      const u = m.units[f.id],
        d = distance(u, me),
        pan = clamp(((u.x - me.x) * Math.cos(yaw) + (u.z - me.z) * Math.sin(yaw)) / (d || 1), -1, 1)
      sound(u.weapon === 1 ? 'sniper' : 'shot', f.id === team ? 1 : 0.46 / (1 + d * 0.11), pan)
      if (f.burst || f.shove) {
        const far = distance(f, me),
          side = ((f.x - me.x) * Math.cos(yaw) + (f.z - me.z) * Math.sin(yaw)) / (far || 1)
        sound(f.burst ? 'burst' : 'shove', 1 / (1 + far * 0.09), clamp(side, -1, 1))
      }
      if (f.car !== undefined && f.id === team)
        $('hit').animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: 190 })
      if (f.car !== undefined && (f.id === team || f.car === me.car))
        sound('metal', f.id === team ? 1 : 1.6, pan)
    }
    if (f.type === 'boom') {
      const d = distance(f, me),
        pan = clamp(((f.x - me.x) * Math.cos(yaw) + (f.z - me.z) * Math.sin(yaw)) / (d || 1), -1, 1)
      sound('boom', Math.max(0.09, 1.1 / (1 + d * 0.035)), pan * 0.7)
      feed.unshift({
        html:
          '<span class="' +
          teamColor(m.units[f.by].team) +
          '">' +
          nameOf(f.by) +
          '</span>  blew up  <span>Joyride ' +
          joyride.numbers[f.car] +
          '</span>',
        until: lastState + 4800,
      })
    }
    if (f.type === 'flash') sound('flash', 1 / (1 + distance(me, f) * 0.1))
    if (f.type === 'reload' && f.id === team) sound('reload')
    if (f.type === 'damage') {
      if (f.by === team) {
        $('hit').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 270 })
        sound('hit')
        if (f.kill) note((f.head ? 'Headshot  ·  ' : 'Tagged  ·  ') + nameOf(f.id))
      }
      if (f.id === team) {
        $('damage').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 610 })
        sound('damage')
      }
      if (f.kill) {
        feed.unshift({
          html:
            '<span class="' +
            teamColor(m.units[f.by].team) +
            '">' +
            nameOf(f.by) +
            '</span>  ' +
            f.how +
            '  <span class="' +
            teamColor(m.units[f.id].team) +
            '">' +
            nameOf(f.id) +
            '</span>',
          until: lastState + 4800,
        })
      }
    }
    if (f.type === 'capture' && !m.zones.some((z) => z.owner === team))
      note('No checkpoints · Respawns suspended', 4)
    else if (f.type === 'capture') {
      note(teams[f.team] + ' secured ' + f.zone)
      sound('capture')
    }
  }
  feed = feed.filter((f) => f.until > lastState).slice(0, 4)
  html('feed', feed.map((f) => '<div>' + f.html + '</div>').join(''))
  if (!$('tactical').hidden) {
    mapDraw($('map'), m, team, yaw, false, group)
    drawOrders()
  }
  if (!$('scoresheet').hidden) html('scoresheet', scores(m))
  const info = m.me,
    car = me.car >= 0,
    ads = aiming(),
    burning = cart?.hp <= joyride.burn
  const side = (c) => m.units[c.seats.find((id) => id >= 0)]?.team ?? -1
  const near = m.cars
    .filter(
      (c) =>
        Math.abs(me.y) <= 1.2 &&
        !c.wreck &&
        distance(me, c) < 5 &&
        c.seats.includes(-1) &&
        [-1, team].includes(side(c)),
    )
    .sort((a, b) => distance(a, me) - distance(b, me))[0]
  const lift = !near
    ? ''
    : near.hp <= joyride.burn
      ? 'Joyride on fire · Stand clear'
      : near.seats[0] < 0
        ? '[E] Drive Joyride'
        : '[E] Ride along'
  const cap = m.zones.find((z) => distance(z, me) < RADIUS)
  html(
    'score',
    '<b class="red">' +
      m.score[0] +
      '</b><div>' +
      m.zones
        .map(
          (z) =>
            '<i class="' +
            teamColor(z.owner) +
            (z.contested ? ' contested' : '') +
            '"><span>' +
            z.id +
            '</span></i>',
        )
        .join('') +
      '</div><b class="blue">' +
      m.score[1] +
      '</b><small>' +
      clock(Math.max(0, DURATION - Math.max(0, m.time))) +
      ' &nbsp; / &nbsp; ' +
      LIMIT +
      ' PTS</small>',
  )
  hudBar(me, info, toss)
  cartPanel(m, team)
  let status = ''
  if (cap && !car) {
    const at = m.terminal === cap.id
    status = !at
      ? 'Terminal ' + cap.id + ' · ' + Math.ceil(distance(me, cap)) + ' m'
      : cap.owner === team
        ? '[B] Ammo ' + (info.supply > 0 ? Math.ceil(info.supply) + 's' : '') + ' · [L] Loadout'
        : cap.contested
          ? 'Terminal ' + cap.id + ' contested'
          : cap.user >= 0
            ? (cap.user === team ? 'Capturing' : nameOf(cap.user) + ' capturing') +
              ' ' +
              cap.id +
              ' · ' +
              (cap.progress / 30).toFixed(1) +
              ' / ' +
              HOLD +
              's<div class="progress"><i style="width:' +
              (100 * cap.progress) / (30 * HOLD) +
              '%"></i></div>'
            : 'Hold [E] · Capture ' + cap.id + ' · ' + HOLD + 's'
  }
  html(
    'prompt',
    me.dead
      ? ''
      : [
          status,
          burning
            ? '<b class="danger">On fire · [E] Bail out · ' +
              Math.ceil((cart.hp / joyride.burn) * joyride.fuse) +
              's</b>'
            : car
              ? cart.seats[0] < 0
                ? 'No driver · [X] Switch seat'
                : ''
              : ads || m.terminal
                ? ''
                : lift,
          driving
            ? ''
            : info.reload
              ? 'Reloading'
              : !info.ammo[me.weapon]
                ? info.reserve[me.weapon]
                  ? '[R] Reload'
                  : 'Empty · Find ammo or a friendly terminal'
                : '',
          info.rooted ? 'Snared' : info.slow ? 'Slowed' : info.jam ? 'Equipment disabled' : '',
          toss < 0 || car || info.jam
            ? ''
            : info.cool[toss]
              ? gadget[info.gear[toss]].name + ' ready in ' + Math.ceil(info.cool[toss]) + 's'
              : renderer?.arc.blocked
                ? 'Too close to throw'
                : 'Release [' + 'QF'[toss] + '] to throw · Right-click to cancel',
          !document.pointerLockElement && !driving && !ads
            ? fallback
              ? 'Drag to aim · Click to fire'
              : 'Click to capture mouse'
            : '',
        ]
          .filter(Boolean)
          .join('<br>'),
  )
  html('banner', m.time < 0 ? teams[team] + '  /  ' + Math.ceil(-m.time) : '')
  $('flash').style.opacity = Math.min(info.flash, 1) * (settings.reduce ? 0.3 : 1)
  showAim(ads)
  hide('aim', driving || !!me.dead)
  motor(car && playing() ? me.speed : null)
  if (me.speed > 1 && !me.dead && !car && lastState > step) {
    sound('step')
    step = lastState + Math.max(250, 520 - me.speed * 30)
  }
  if (burning && playing() && lastState > alarm) {
    sound('alarm')
    alarm = lastState + 480
  }
}
function labels(ads) {
  const me = state.units[team]
  const points = []
  const seen = []
  for (const z of [...state.zones].sort((a, b) => distance(a, me) - distance(b, me))) {
    const d = Math.round(distance(z, me))
    if (d > 625 || (ads && d > 95)) continue
    const p = renderer.project(z.x, 5.9, z.z)
    if (!p || seen.some((q) => Math.abs(p[0] - q[0]) < 52 && Math.abs(p[1] - q[1]) < 52)) continue
    seen.push(p)
    points.push(
      '<div class="marker ' +
        teamColor(z.owner) +
        '" style="left:' +
        p[0] +
        'px;top:' +
        p[1] +
        'px"><b>' +
        z.id +
        '</b><small>' +
        d +
        ' m</small></div>',
    )
  }
  for (const box of state.drops) {
    if (distance(box, me) > 12 || Math.abs(box.y - me.y) > 2 || ads || me.dead) continue
    const p = renderer.project(box.x, box.y + 1, box.z)
    if (p)
      points.push('<div class="supplyMarker" style="left:' + p[0] + 'px;top:' + p[1] + 'px">+ Ammo</div>')
  }
  for (const u of state.units) {
    if (u.id === team || u.dead) continue
    if (u.team !== team) {
      if (!u.reveal) continue
      const height = u.car >= 0 ? 2.5 : u.crouch ? 1.65 : 2.16
      const p = renderer.project(u.x, u.y + height, u.z)
      if (p) points.push('<div class="scanMarker" style="left:' + p[0] + 'px;top:' + p[1] + 'px"></div>')
      continue
    }
    if (distance(u, me) > 55 || (u.car >= 0 && u.car === me.car)) continue
    const p = renderer.project(u.x, u.y + (u.car >= 0 ? 2.45 : 2.16), u.z)
    if (p) points.push('<div class="friendly" style="left:' + p[0] + 'px;top:' + p[1] + 'px">⌄</div>')
  }
  // Damaged carts in plain view show how much more they can take.
  for (const c of state.cars) {
    if (c.wreck || c.hp >= joyride.hp || c.id === me.car || distance(c, me) > 75) continue
    if (rayWall(me.x, 1.7, me.z, c.x - me.x, 0, c.z - me.z, 1) < 1) continue
    const p = renderer.project(c.x, 2.62, c.z)
    if (p)
      points.push(
        '<div class="hull' +
          (c.hp <= joyride.burn ? ' burning' : '') +
          '" style="left:' +
          p[0] +
          'px;top:' +
          p[1] +
          'px;--fill:' +
          (c.hp / joyride.hp).toFixed(2) +
          '"></div>',
      )
  }
  html('inworld', points.join(''))
}
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.075, (now - lastFrame) * 0.001)
  lastFrame = now
  const live = playing()
  if (!renderer || !(live || watching())) return
  const i = input(),
    me = state.units[team]
  i.toss = inHand()
  // A snapshot can arrive just after the frame's own timestamp.
  if (renderer.draw(state, team, i, settings, dt, Math.max(0, now - lastState) * 0.001)) sound('glass')
  // The crosshair opens to the edge of the cone the next round leaves in, with a small jump for every shot.
  const wide = renderer.spread(me, state.me, i.aim) + renderer.kick * 3
  gap += (wide - gap) * (1 - Math.exp(-dt * (wide > gap ? 40 : 15)))
  $('aim').style.setProperty('--gap', gap.toFixed(1) + 'px')
  $('aim').style.setProperty('--open', clamp((gap - 5) / 8, 0, 1).toFixed(2))
  // A passenger's view swings with the cart, but holds steady on target while aiming or firing.
  if (me.seat > 0 && !i.aim && !firing) yaw = (yaw + renderer.swing) % (Math.PI * 2)
  mapDraw($('radar'), state, team, yaw, true)
  html('notice', now < noticeUntil ? notice : '')
  if (live) labels(i.aim)
  else html('inworld', '')
}
requestAnimationFrame(frame)
