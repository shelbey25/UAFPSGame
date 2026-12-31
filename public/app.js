import {
  Controller,
  PlayerPad,
  combineInputs,
  lookDelta,
  neutral,
  padDefaults,
  utilityKeys,
} from './gamepad.js'
import { PadMenu, padRows, tester, showPad, padIcon, statusLabel } from './pad-ui.js'
import { hudBar, cartPanel, deployScreen } from './hud.js'
import { locker, castScreen, squadScreen } from './locker.js'
import { callsigns, cast, SQUAD, loadout, looks, roster, canDeploy, gadget, HOLD } from './rules.js'
import { icon } from './icons.js'
import { briefing, missionStats, missionHUD, missionReturn, missionMap } from './campaign-ui.js'
import { campaignKit, packs, rivals, volumes } from './mission.js'
import { mapDraw, orderText, mapBounds, mapFloor } from './map.js'
import { sound, volume, motor } from './audio.js'
import { sag, rise, MUZZLE } from './ballistics.js'
import { toward } from './chase.js'
import {
  kits,
  teams,
  houses,
  RADIUS,
  LIMIT,
  DURATION,
  distance,
  clamp,
  rayWall,
  fragile,
  rideOf,
  onVeo,
  atWheel,
  plate,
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
  ...padDefaults,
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
const campaign = campaignKit(JSON.parse(localStorage.gorgasKit || 'null'), kit)
const saveCampaign = () => (localStorage.gorgasKit = JSON.stringify(campaign))
let editPack = 0
let slot = 0,
  member = 0,
  draft = null,
  selectedOrder = 'move'

const save = () => {
  localStorage.cfSettings = JSON.stringify(settings)
  localStorage.cfKit = JSON.stringify(kit)
}
const keys = new Set()
const controller = new Controller(),
  playerPad = new PlayerPad(),
  padMenu = new PadMenu()
let usingPad = false,
  padToss = false,
  nearCar = false,
  cursor = null
function hints() {
  for (const el of document.querySelectorAll('kbd[data-pad]')) {
    el.dataset.keyName ??= el.textContent
    el.textContent = usingPad ? el.dataset.pad : el.dataset.keyName
  }
}
function device(pad) {
  if (usingPad === pad) return
  usingPad = pad
  document.body.classList.toggle('usingPad', pad)
  hints()
  if (!pad) {
    padMenu.clear()
    cursor = null
    hide('padCursor')
  }
}
function controllerStatus() {
  const el = $('padStatus'),
    ready = controller.status === 'ready'
  el.classList.toggle('ready', ready)
  el.title = statusLabel[controller.status]
  el.innerHTML = padIcon + '<span>' + (ready ? 'Controller connected' : 'Xbox controller') + '</span>'
}
controllerStatus()
document.addEventListener('pointerdown', () => device(false), true)
document.addEventListener('keydown', () => device(false), true)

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
  rest = 0, // Seconds since the rider of a Veo last looked around, aimed or fired.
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
// After a vehicle takes you out, watch the explosion for a moment before choosing a terminal.
const watching = () => inMatch() && !!state.units[team].dead && performance.now() < replay
// The gadget in hand, ready to throw along the arc on screen, or -1.
function inHand() {
  if (toss < 0 || !playing() || state.time < 0 || state.units[team].car >= 0) return -1
  const { gear, cool, jam } = state.me
  return jam || cool[toss] ? -1 : gear[toss]
}
const aiming = () =>
  playing() &&
  !atWheel(state.units[team]) &&
  inHand() < 0 &&
  (keys.has('KeyV') || keys.has('Mouse2') || playerPad.input.aim)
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
  state.units[id].role
    ? rivals[state.units[id].role].name
    : id < 2
      ? houses[id] + ' Lead'
      : houses[state.units[id].team] + ' ' + callsigns[(id - 2) % SQUAD]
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
  if (dialog === 'refit' || dialog === 'editPack') {
    html('refit', locker(draft, slot))
    hints()
    return
  }
  if (page === 'campaign') {
    html('loadout', briefing(campaign, mine()))
    hints()
    stage?.then((view) => view?.stop())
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
  hints()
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
  $('home').classList.toggle('mission', p === 'campaign')
  page = p
  hide('play', p !== 'play')
  hide('loadout', p === 'play')
  $('home').classList.toggle('sub', p !== 'play')
  document.querySelectorAll('[data-page]').forEach((e) => e.classList.toggle('active', e.dataset.page === p))
  html('who', cast[mine()].name)
  if (p !== 'play') refreshLocker()
  else stage?.then((view) => view?.stop())
}
homePage(!roomParam && location.hash === '#campaign' ? 'campaign' : 'play')
window.addEventListener('hashchange', () => {
  if (!active && !dialog && location.hash === '#campaign') homePage('campaign')
})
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
const ctrlRows = (mission) => [
  ['W A S D', 'Move / drive'],
  ['Mouse', 'Look · Drag if unlocked'],
  ['Left click', 'Fire · Also from a Veo or a passenger seat'],
  ['V / RMB', 'Hold to aim'],
  ['Shift', 'Sprint'],
  ['Space', 'Jump / brake'],
  ['Shift + Space', 'Crash through a Gorgas or AOII window'],
  ['Ctrl / C', 'Crouch'],
  ['1 2 3', 'Rifle / sniper / pistol'],
  ['R', 'Reload'],
  ['Q / F', 'Hold to line up a throw · Release to throw'],
  ['Z', 'Deploy equipped trap'],
  ...(mission
    ? [['D', 'Return at the archive']]
    : [
        ['A – E', 'Choose a friendly terminal after death'],
        ['Hold E · 8s', 'Capture at a terminal'],
      ]),
  ['B / L', 'Friendly terminal · Ammo / loadout'],
  ['E', 'Get on a Joyride or Veo / hop off'],
  ['X', 'Switch Joyride seat'],
  ...(mission
    ? [['M', 'Floor map and mission progress']]
    : [
        ['M', 'Map and squad orders'],
        ['G', 'Regroup teammates / call them aboard'],
      ]),
  ['T / N', 'Campaign · Swap kit / start next wave'],
  ['Tab', 'Scoreboard'],
  ['Esc / P', 'Menu'],
]
function controls(pad = usingPad) {
  const mission = active ? !!state?.mission : page === 'campaign'
  const rows = (pad ? padRows(mission) : ctrlRows(mission))
    .map(([k, t]) => `<div class="row"><kbd>${k}</kbd><span>${t}</span></div>`)
    .join('')
  panel(
    'controls',
    'Controls',
    `<div class="controlTabs"><button data-action="keyboard" aria-pressed="${!pad}">Keyboard &amp; mouse</button><button data-action="controller" aria-pressed="${pad}">${padIcon} Xbox controller</button></div>` +
      (pad
        ? `<div class="controlsGuide">${tester()}<div class="controlList">${rows}</div></div>`
        : `<div class="keyboardGuide controlList">${rows}</div>`) +
      btn('close', 'Back'),
  )
  if (pad) showPad($('dialog'), controller, {})
  $('dialog').parentElement.scrollTop = 0
}
function preferences() {
  panel(
    'settings',
    'Settings',
    [
      ['volume', 'Sound volume', 0, 1, 0.05],
      ['sensitivity', 'Mouse sensitivity', 0.2, 2.5, 0.1],
      ['stickSpeed', 'Controller look speed', 0.25, 2.5, 0.05],
      ['aimSpeed', 'Controller aim multiplier', 0.15, 1, 0.05],
      ['deadZone', 'Stick dead zone', 0.04, 0.35, 0.01],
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
        ['invertY', 'Invert controller look Y'],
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
  $('roomInput').insertAdjacentHTML(
    'afterend',
    `<div id="padCode">${[...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 'Delete'].map((c) => `<button type="button" data-code="${c}">${c}</button>`).join('')}</div>`,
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
  send({ type, kit: type === 'campaign' ? { ...kit, campaign } : kit, code })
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
  playerPad.reset()
  padToss = false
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
  if (usingPad || !playing() || document.pointerLockElement) return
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
      (state.mission ? 'Defend Gorgas' : solo ? 'Practice vs AI' : 'Room ' + room + ' · Match continues') +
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
  const wasCampaign = !!state?.mission
  state = null
  hide('return')
  hide('dispatch')
  hide('survival')
  motor(null)
  unlock()
  hide('tactical')
  hide('modal')
  hide('hud')
  hide('deployment')
  hide('home', false)
  homePage(wasCampaign ? 'campaign' : 'play')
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
  $('tactical').classList.toggle('mission', !!state?.mission)
  html(
    'mapInfo',
    active
      ? state.mission
        ? `Gorgas · ${mapFloor(state, team) === 0 ? 'Basement' : 'Floor ' + mapFloor(state, team)} · Archive ${state.mission.integrity}%`
        : teams[team] + ' · ' + clock(Math.max(0, DURATION - state.time))
      : 'Territory control   /   Tuscaloosa, AL',
  )
  if (!active) {
    html(
      'orders',
      '<h3>Control terminals</h3><p>Hold E at a terminal for 8 seconds to secure a checkpoint. Each checkpoint earns one point per second. Reach 600 points, lead at seven minutes, or eliminate a team with no checkpoints.</p><p>Collect ammo with B or update your equipment with L at a friendly terminal. Gold steps mark stairs. Walk up to reach the second floor. During a match, click the map to direct teammates.</p><p>Gorgas Library and the Alpha Omicron Pi house are open on every floor. Shoot out their lights and windows.</p>' +
        btn('close', 'Back to play', true),
    )
    return
  }
  if (state.mission) {
    html('orders', missionMap(state) + btn('close', 'Back to mission', true))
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
        const info = u
          ? u.dead
            ? 'Down'
            : u.resupplying
              ? 'Seeking ammo'
              : orderText(state.orders[i], state.zones)
          : ''
        return `<button class="btn${group === i ? ' selected' : ''}" data-group="${i}"><span>${u ? i + 1 + ' / ' : ''}${n}${u ? '<small>' + kits[u.weapon].name + ' · ' + u.rounds + ' rounds</small>' : ''}</span><small>${info}</small></button>`
      })
      .join('')}
    <div class="modes">${Object.entries(labels)
      .map(
        ([mode, name]) =>
          `<button class="btn${selectedOrder === mode ? ' selected' : ''}" data-order="${mode}">${name}</button>`,
      )
      .join('')}</div>
    <p>${usingPad ? 'D-pad selects orders. Right stick moves the cursor. A selects, Y queues a stop.' : ['attack', 'defend'].includes(selectedOrder) ? 'Click a terminal to ' + selectedOrder + '.' : 'Click a teammate or select a name. Click the map to move. Shift-click queues stops.'}</p>`,
  )
}
$('map').onclick = (e) => {
  if (!active || !state || state.mission) return
  const rect = $('map').getBoundingClientRect()
  const { minX, minZ, X, Z } = mapBounds(state)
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
  if (d.code) {
    const field = $('roomInput')
    field.value = d.code === 'Delete' ? field.value.slice(0, -1) : (field.value + d.code).slice(0, 5)
  }
  if (d.page) {
    if (d.page === 'map') openMap()
    else homePage(d.page)
  }
  if (d.primary !== undefined || d.optic !== undefined || d.pack !== undefined) {
    if (d.primary !== undefined) campaign.weapon = +d.primary
    if (d.optic !== undefined) campaign.mod = +d.optic
    if (d.pack !== undefined) campaign.active = +d.pack
    saveCampaign()
    refreshLocker()
  }
  if (d.editpack !== undefined) {
    editPack = +d.editpack
    draft = { weapon: campaign.weapon, mod: campaign.mod, gear: [...campaign.sets[editPack]] }
    slot = 0
    panel('editPack', packs[editPack] + ' kit', '<div id="refit"></div>' + btn('savePack', 'Save kit', true))
    refreshLocker()
  }
  if (d.action === 'savePack' && dialog === 'editPack') {
    campaign.sets[editPack] = draft.gear
    campaign.weapon = draft.weapon
    campaign.mod = draft.mod
    saveCampaign()
    close()
    refreshLocker()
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
    const edit =
      dialog === 'refit' || dialog === 'editPack' ? draft : page === 'team' ? kit.squad[member] : kit
    if (d.device !== undefined) {
      const id = +d.device,
        other = edit.gear.indexOf(id)
      if (other >= 0) edit.gear[other] = edit.gear[slot]
      edit.gear[slot] = id
    }
    for (const k of ['weapon', 'mod']) if (d[k] !== undefined) edit[k] = +d[k]
    if (edit !== draft) save()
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
    case 'keyboard':
      controls(false)
      break
    case 'controller':
      controls(true)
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
    case 'campaign':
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
      b.textContent = solo ? 'Restarting…' : 'Waiting for opponent'
      break
  }
})
$('modal').onclick = (e) => {
  if (e.target === $('modal') && dialog !== 'lobby') close()
}
function input() {
  const on = playing()
  // Riding a Veo, the point under the crosshair.
  const mark = renderer?.chase.at,
    at = mark ? [mark.x, mark.y, mark.z] : undefined
  if (!on) return { type: 'input', yaw, pitch, at, ...neutral }
  const held = (k) => keys.has(k)
  const merged = combineInputs(
    {
      f: +held('KeyW') - held('KeyS'),
      s: +held('KeyD') - held('KeyA'),
      aim: keys.has('KeyV') || keys.has('Mouse2'),
      use: !!held('KeyE'),
      fire: firing,
      run: held('ShiftLeft') || held('ShiftRight'),
      jump: held('Space'),
      crouch: held('KeyC') || held('ControlLeft'),
    },
    playerPad.input,
  )
  return {
    type: 'input',
    yaw,
    pitch,
    ...merged,
    aim: !atWheel(state.units[team]) && merged.aim && inHand() < 0,
    fire: merged.fire && inHand() < 0,
    at,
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
  // Wait for this spawn's facing before sending the camera's previous bearing.
  if (!active || !state || state.units[team].dead) return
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
$('return').querySelector('button').onclick = () => chooseSpawn('D')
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
  action(k, false)
  sendInput()
}
function action(k, pad) {
  if ((k === 'KeyQ' || k === 'KeyF') && state.units[team].car < 0) {
    toss = Number(k === 'KeyF')
    padToss = pad
  }
  // Reaching for a weapon or its sights puts the throwable away.
  if (/^(Digit[123]|KeyV)$/.test(k)) toss = -1
  if (k === 'KeyZ') send({ type: 'item', id: state.me.gear[2] })
  if (k === 'KeyL') {
    refit()
    return
  }
  if (state.mission && k === 'KeyT') {
    toss = -1
    send({ type: 'switch' })
  }
  if (state.mission && k === 'KeyN') send({ type: 'next' })
  if (k === 'KeyB') send({ type: 'supply' })
  if (/^Digit[123]$/.test(k)) send({ type: 'weapon', id: +k[5] - 1 })
  if (k === 'KeyR') send({ type: 'reload' })
  if (k === 'KeyE' && !state.terminal) send({ type: 'car' })
  const riding = state.units[team].car >= 0
  if (k === 'KeyX' && riding) send({ type: 'seat' })
  if (k === 'KeyG' && !state.mission) {
    send({ type: 'order', group: SQUAD, mode: 'follow' })
    note(riding && !onVeo(state.units[team]) ? 'Squad called to your Joyride' : 'Team regrouping')
  }
}
window.onkeyup = (e) => {
  keys.delete(e.code)
  if (!padToss && toss >= 0 && e.code === ['KeyQ', 'KeyF'][toss]) letGo()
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
  if (e.movementX || e.movementY) device(false)
  const sens = settings.sensitivity * 0.0021 * (aiming() ? (state.units[team].weapon === 1 ? 0.25 : 0.63) : 1)
  if (e.movementX || e.movementY) rest = 0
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
  controller.clear()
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
        hide('return')
        hide('dispatch')
        hide('survival')
        hide('score')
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
  if (s.mission) return missionStats(s, team)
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
// Windows and lights breaking around you. A blast takes out many at once, so only the closest few are heard.
function crashes(list, me) {
  for (const f of list.sort((a, b) => distance(a, me) - distance(b, me)).slice(0, 4)) {
    const d = distance(f, me),
      side = ((f.x - me.x) * Math.cos(yaw) + (f.z - me.z) * Math.sin(yaw)) / (d || 1)
    sound(fragile[f.id].type, 0.95 / (1 + d * 0.09), clamp(side, -1, 1))
  }
}
function update(m) {
  const oldMission = state?.mission
  const moved = oldMission && m.mission && state.zones[0].floor !== m.zones[0].floor
  const prev = state?.units[team],
    me = m.units[team],
    cart = m.cars[me.car],
    driving = atWheel(me)
  // The driver looks where the cart is pointing. Everyone else aims freely.
  if (!prev || moved || (prev.dead && !me.dead) || driving || atWheel(prev)) {
    yaw = moved ? m.zones[0].facing : me.yaw
    pitch = moved ? 0 : me.pitch
  }
  if (moved) {
    renderer?.reset(false)
    selectedOrder = 'move'
    note(`Archive moved · Floor ${m.zones[0].floor} · ${m.zones[0].name}`, 4)
  }
  state = m
  // Whoever joins takes the side the host left open.
  if (!prev && team !== kit.side)
    note(`The host leads the ${teams[kit.side]} · You lead the ${teams[team]}`, 5)
  if (cart && prev && (prev.car !== me.car || prev.seat !== me.seat)) {
    toss = -1
    const chauffeur = m.units[cart.seats[0]]
    note(
      onVeo(me)
        ? plate(me.car) + ' unlocked'
        : driving
          ? 'You have the wheel'
          : rideOf(me.car).seats[me.seat].name +
            (chauffeur ? ' · ' + nameOf(chauffeur.id) + ' is driving' : ''),
    )
    sound(onVeo(me) ? 'unlock' : 'seat')
    rest = Infinity // Settle in behind a Veo straight away.
  }
  // Hopping off a Veo, keep looking at whatever the crosshair was on.
  if (prev && onVeo(prev) && me.car < 0 && !me.dead && renderer?.chase.at)
    ({ yaw, pitch } = toward({ x: me.x, y: me.y + 1.67, z: me.z }, renderer.chase.at))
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
    hide('return')
    hide('tactical')
    unlock()
    motor(null)
    panel(
      'result',
      m.mission
        ? m.winner === team
          ? 'Gorgas secured'
          : 'Mission failed'
        : m.winner < 0
          ? 'Draw'
          : team === m.winner
            ? 'Victory'
            : 'Defeat',
      scores(m) +
        btn('rematch', m.mission ? 'Retry mission' : 'Rematch', true) +
        btn('leave', m.mission ? 'Campaign' : 'Main menu'),
    )
    return
  }
  hide('score', !!m.mission)
  hide('survival', !m.mission)
  if (m.mission) {
    missionHUD(m, oldMission, sound, usingPad)
    if (oldMission && m.mission.active !== oldMission.active) {
      note(packs[m.mission.active] + ' kit equipped')
      sound('ui')
    }
  }
  if (me.dead) {
    if (!prev?.dead) {
      unlock()
      hide('tactical')
      const blast = m.fx.find((f) => f.type === 'boom' && distance(f, me) < 10)
      if (blast && renderer && m.fx.some((f) => f.id === team && / blast$/.test(f.how))) {
        replay = lastState + 2600
        renderer.spectate(blast)
      }
    }
    if (!watching()) {
      if (m.mission) {
        hide('return', false)
        missionReturn(m, team)
      } else deployScreen(m, team, usingPad)
    }
  } else {
    hide('deployment')
    hide('return')
  }
  // Glass you ran through yourself has been heard already.
  crashes(
    m.fx.filter((f) => f.type === 'shatter' && !renderer?.early.has(f.id)),
    me,
  )
  for (const f of m.fx) {
    if ((playing() || watching()) && !document.hidden) renderer?.event(f, m, team)
    if (f.type === 'volume') {
      sound('capture')
      note('Volume found · ' + volumes[f.book] + ' · ' + m.mission.recovered + '/5', 3)
    }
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
          '</span>  blew up  <span>' +
          plate(f.car) +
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
    burning = car && cart.hp <= rideOf(me.car).burn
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
  nearCar = !!near
  const interact = usingPad ? 'Hold [X]' : '[E]'
  const ride = near && rideOf(near.id),
    lift = !near
      ? ''
      : near.hp <= ride.burn
        ? ride.name + ' on fire · Stand clear'
        : near.seats[0] >= 0
          ? interact + ' Ride along'
          : interact + (ride.seats.length > 1 ? ' Drive ' : ' Ride ') + ride.name
  const cap = m.zones.find((z) => distance(z, me) < RADIUS && (!m.mission || Math.abs(z.y - me.y) < 1.5))
  if (!m.mission)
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
  hudBar(me, info, toss, usingPad)
  cartPanel(m, team, usingPad)
  let status = ''
  if (cap && !car) {
    const at = m.terminal === cap.id
    status = !at
      ? 'Terminal ' + cap.id + ' · ' + Math.ceil(distance(me, cap)) + ' m'
      : cap.owner === team
        ? (usingPad ? 'Hold [X] Ammo ' : '[B] Ammo ') +
          (info.supply > 0 ? Math.ceil(info.supply) + 's' : '') +
          (usingPad ? ' · [←] Loadout' : ' · [L] Loadout')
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
            : (usingPad ? 'Hold [X] · Capture ' : 'Hold [E] · Capture ') + cap.id + ' · ' + HOLD + 's'
  }
  if (m.mission && cap?.contested) status = 'Archive under attack · Clear the ring'
  html(
    'prompt',
    me.dead
      ? ''
      : [
          status,
          burning
            ? '<b class="danger">On fire · ' +
              interact +
              ' Bail out · ' +
              Math.ceil((cart.hp / rideOf(me.car).burn) * rideOf(me.car).fuse) +
              's</b>'
            : car
              ? cart.seats[0] < 0
                ? usingPad
                  ? 'No driver · [→] Switch seat'
                  : 'No driver · [X] Switch seat'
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
                  ? usingPad
                    ? '[X] Reload'
                    : '[R] Reload'
                  : 'Empty · Find ammo or a friendly terminal'
                : '',
          info.rooted ? 'Snared' : info.slow ? 'Slowed' : info.jam ? 'Equipment disabled' : '',
          toss < 0 || car || info.jam
            ? ''
            : info.cool[toss]
              ? gadget[info.gear[toss]].name + ' ready in ' + Math.ceil(info.cool[toss]) + 's'
              : renderer?.arc.blocked
                ? 'Too close to throw'
                : 'Release [' +
                  (padToss ? utilityKeys[toss] : 'QF'[toss]) +
                  '] to throw · ' +
                  (padToss ? 'LT' : 'Right-click') +
                  ' to cancel',
          !usingPad && !document.pointerLockElement && !driving && !ads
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
  motor(car && playing() ? me.speed : null, onVeo(me))
  if (me.speed > 1 && !me.dead && !car && lastState > step) {
    sound('step')
    step = lastState + Math.max(250, 520 - me.speed * 30)
  }
  if (burning && playing() && lastState > alarm) {
    sound('alarm')
    alarm = lastState + 480
  }
}
// On a Veo the view turns with the bike as long as you look roughly ahead. Leave it alone and it settles back in
// behind the bike.
function glance(me, dt) {
  const off = Math.atan2(Math.sin(renderer.bearing - yaw), Math.cos(renderer.bearing - yaw))
  yaw += renderer.swing * clamp((1.5 - Math.abs(off)) / 0.6, 0, 1)
  rest += dt
  if (rest === Infinity || (rest > 1.6 && me.speed > 2)) {
    const k = 1 - Math.exp(-dt * Math.min(4, (rest - 1.6) * 5))
    yaw += off * k
    pitch += (-0.07 - pitch) * k
  }
  yaw %= Math.PI * 2
}
function labels(ads) {
  const me = state.units[team]
  const points = []
  const seen = []
  for (const z of [...state.zones].sort((a, b) => distance(a, me) - distance(b, me))) {
    const d = Math.round(state.mission ? Math.hypot(distance(z, me), z.y - me.y) : distance(z, me))
    if (d > 625 || (ads && d > 95)) continue
    if (state.mission && (d < 2 || (ads && d < 12))) continue
    const p = renderer.project(z.x, state.mission ? z.y + 2.33 : 5.9, z.z)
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
        (state.mission ? 'F' + z.floor + ' · ' : '') +
        d +
        ' m</small></div>',
    )
  }
  if (state.mission && !ads)
    for (const book of state.mission.books) {
      const d = Math.round(distance(book, me))
      if (d > 38 || Math.abs(book.y - me.y) > 2) continue
      const p = renderer.project(book.x, book.y + 1.9, book.z)
      if (p)
        points.push(
          `<div class="volumeMarker" style="left:${p[0]}px;top:${p[1]}px">★<small>${d} m</small></div>`,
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
      if (
        u.role &&
        !ads &&
        distance(u, me) < 65 &&
        rayWall(me.x, me.y + 1.65, me.z, u.x - me.x, u.y - me.y, u.z - me.z, 1) === 1
      ) {
        const p = renderer.project(u.x, u.y + (u.car >= 0 ? 2.6 : 2.18), u.z)
        const role = rivals[u.role]
        if (p)
          points.push(
            `<div class="roleTag" style="left:${p[0]}px;top:${p[1]}px;color:${role.color}">${role.name}</div>`,
          )
      }
      if (!u.reveal) continue
      const height = u.car >= 0 && !onVeo(u) ? 2.5 : u.crouch ? 1.65 : 2.16
      const p = renderer.project(u.x, u.y + height, u.z)
      if (p) points.push('<div class="scanMarker" style="left:' + p[0] + 'px;top:' + p[1] + 'px"></div>')
      continue
    }
    if (distance(u, me) > 55 || (u.car >= 0 && u.car === me.car)) continue
    const p = renderer.project(u.x, u.y + (u.car >= 0 && !onVeo(u) ? 2.45 : 2.16), u.z)
    if (p) points.push('<div class="friendly" style="left:' + p[0] + 'px;top:' + p[1] + 'px">⌄</div>')
  }
  // Damaged vehicles in plain view show how much more they can take.
  for (const c of state.cars) {
    const { hp, burn, tall } = rideOf(c.id)
    if (c.wreck || c.hp >= hp || c.id === me.car || distance(c, me) > 75) continue
    if (rayWall(me.x, 1.7, me.z, c.x - me.x, 0, c.z - me.z, 1) < 1) continue
    // Above the head of anyone riding a Veo.
    const p = renderer.project(c.x, Math.max(tall, c.seats[0] >= 0 ? 1.95 : 0) + 0.47, c.z)
    if (p)
      points.push(
        '<div class="hull' +
          (c.hp <= burn ? ' burning' : '') +
          '" style="left:' +
          p[0] +
          'px;top:' +
          p[1] +
          'px;--fill:' +
          (c.hp / hp).toFixed(2) +
          '"></div>',
      )
  }
  html('inworld', points.join(''))
}
function padScreen() {
  if (dialog) return dialog
  if (!$('tactical').hidden) return 'map'
  if (!active) return 'home/' + page
  if (playing()) return 'game/' + state.units[team].seat
  return 'deploy'
}

function padMap(frame, dt) {
  if (frame.press.b || frame.press.view) return close()
  if (!active || state.mission) return padMenu.move($('orders'), frame)
  if (frame.step) cursor = null
  if (frame.rx || frame.ry) {
    padMenu.clear()
    const rect = $('map').getBoundingClientRect()
    cursor ??= { x: 0.5, y: 0.5 }
    cursor.x = clamp(cursor.x + dt * frame.rx * 0.82, 0, 1)
    cursor.y = clamp(cursor.y + (dt * frame.ry * 0.82 * rect.width) / rect.height, 0, 1)
  }
  if (!cursor) {
    hide('padCursor')
    return padMenu.move($('orders'), frame, '[data-group="' + group + '"]')
  }
  const rect = $('map').getBoundingClientRect()
  const clientX = rect.left + rect.width * cursor.x,
    clientY = rect.top + rect.height * cursor.y
  hide('padCursor', false)
  Object.assign($('padCursor').style, { left: clientX + 'px', top: clientY + 'px' })
  if (frame.press.a || frame.press.y) $('map').onclick({ clientX, clientY, shiftKey: frame.press.y })
}

function padPanel(frame) {
  const { press } = frame
  if (press.b || (press.menu && dialog === 'pause')) {
    if (dialog) close()
    else if (page !== 'play') homePage('play')
    return
  }
  if (dialog === 'controls') {
    if (press.lb || press.rb) controls(press.rb)
    const body = $('dialog').parentElement
    if (frame.ry) body.scrollTop += frame.ry * 16
    if (frame.step === 'down' || frame.step === 'up') body.scrollTop += frame.step === 'down' ? 90 : -90
    if (press.a && !$('dialog').querySelector('.padTester')) controls(true)
    return
  }
  if (dialog === 'join' && press.x) $('roomInput').value = $('roomInput').value.slice(0, -1)
  if (dialog) {
    const first =
      dialog === 'join' && !$('roomInput').value
        ? '[data-code="A"]'
        : dialog === 'settings'
          ? 'input'
          : dialog === 'refit' || dialog === 'editPack'
            ? '[data-weapon].selected'
            : 'button.primary'
    return padMenu.move($('dialog'), frame, first)
  }
  const tabs = [...document.querySelectorAll('nav [data-page]')]
  if (press.lb || press.rb) {
    const i = tabs.findIndex((b) => b.dataset.page === page)
    tabs[(i + tabs.length + (press.rb ? 1 : -1)) % tabs.length].click()
    padMenu.clear()
    return
  }
  if (press.menu) return preferences()
  if (press.view) return controls(true)
  padMenu.move(
    $('home'),
    frame,
    page === 'play' || page === 'campaign' ? 'button.primary' : '#loadout button.selected',
  )
}

function readController(now, dt) {
  if (document.hidden || !document.hasFocus()) return
  const screen = padScreen()
  const frame = controller.poll(now, screen, settings)
  if (frame.changed) {
    controllerStatus()
    const lost = usingPad && controller.status !== 'ready'
    if (padToss) toss = -1
    playerPad.reset()
    padToss = false
    if (!keys.has('Tab')) hide('scoresheet')
    if (lost) {
      device(false)
      sendInput()
      if (solo && playing()) pause()
      toast('Controller disconnected · Keyboard and mouse available')
    } else if (controller.status === 'ready') {
      device(true)
      if (dialog !== 'controls')
        toast(active ? 'Controller connected' : 'Controller connected · View for controls')
    }
  }
  if (dialog === 'controls' && $('dialog').querySelector('.padTester'))
    showPad($('dialog'), controller, frame)
  if (!frame.held) return
  if (frame.active) device(true)
  if (frame.fresh) {
    padMenu.clear()
    cursor = null
    hide('padCursor')
    playerPad.reset()
  }
  if (screen === 'map') {
    if (frame.press.menu && active) return pause()
    if (usingPad) padMap(frame, dt)
    return
  }
  if (dialog || !active) {
    if (usingPad) padPanel(frame)
    return
  }
  if (!state) return
  if (frame.press.menu) return pause()
  if (!playing()) {
    if (frame.press.view) return openMap()
    if (usingPad && !watching())
      padMenu.move(state.mission ? $('return') : $('destinations'), frame, '[aria-pressed=true]')
    return
  }
  const me = state.units[team],
    driver = atWheel(me)
  const was = playerPad.input
  const { actions, score } = playerPad.update(frame, now, {
    driver,
    riding: me.car >= 0,
    terminal: state.terminal,
    nearCar,
    friendly: !!state.terminal && state.zones.some((z) => z.id === state.terminal && z.owner === team),
    weapon: me.weapon,
    campaign: !!state.mission,
  })
  if (!keys.has('Tab')) hide('scoresheet', !score)
  if (!driver && (frame.rx || frame.ry)) {
    rest = 0
    const [dx, dy] = lookDelta(frame, dt, settings, aiming(), me.weapon === 1)
    yaw = (yaw + dx) % (Math.PI * 2)
    pitch = clamp(pitch - dy, -1.45, 1.45)
  }
  for (const k of actions) {
    if (k === 'map') return openMap()
    if (k === 'cancel') toss = -1
    else if (k.startsWith('release')) {
      if (padToss && k === 'release' + 'QF'[toss]) letGo()
    } else if (k === 'car') send({ type: 'car' })
    else action(k, true)
    if (!playing()) return
  }
  // The regular 30 Hz stream carries analog movement. Send fast taps immediately.
  const current = playerPad.input
  if (actions.length || ['jump', 'fire', 'use', 'aim'].some((k) => was[k] !== current[k])) sendInput()
}

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.075, (now - lastFrame) * 0.001)
  lastFrame = now
  readController(now, dt)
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
  $('aim').classList.toggle('blocked', renderer.chase.blocked)
  // A rider's view swings with the vehicle, but holds steady on target while aiming or firing.
  if (i.aim || i.fire) rest = 0
  else if (onVeo(me)) glance(me, dt)
  else if (me.seat > 0) yaw = (yaw + renderer.swing) % (Math.PI * 2)
  mapDraw($('radar'), state, team, yaw, true)
  html('notice', now < noticeUntil ? notice : '')
  if (live) labels(i.aim)
  else html('inworld', '')
}
requestAnimationFrame(frame)
