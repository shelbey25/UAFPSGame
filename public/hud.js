import { utilityKeys } from './gamepad.js'
import { icon, weaponIcon } from './icons.js'
import { callsigns, cast, gadget, canDeploy, HOLD, REDEPLOY } from './rules.js'
import { kits, mods, teams, zones, minX, minZ, X, Z, rideOf, onVeo, atWheel, plate } from './world.js'
import { mapDraw } from './map.js'

const get = (id) => document.getElementById(id)
const text = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
const colors = ['#ff435c', '#48bbff']

// Small vector silhouettes, with negative space for the details at HUD scale.
const canister = 'M14 9h12l4 5v17l-4 5H14l-4-5V14z M15 9V4h12l6 4v7 M10 16h20 M10 29h20'
const mine = 'M4 25l5-7h22l5 7v5l-5 3H9l-5-3z M4 25h32 M12 18v-4h16v4 M10 29h2m5 0h6m5 0h2'
const paths = [
  canister + ' M15 25c3-6 6 4 10-3 M15 21c3-6 6 4 10-3',
  canister + ' M22 17l-6 6h5l-3 5 7-7h-6z',
  'M22 3L10 23h9l-2 14 13-21h-9z M7 14c-7 7-4 14 5 16 M33 26c7-7 4-14-5-16',
  mine + ' M13 9q7-6 14 0 M17 12q3-3 6 0',
  'M3 27v-4a17 17 0 1 1 34 0v4c-6 6-28 6-34 0z M3 27q17-7 34 0M11 24q1-13 9-18 8 5 9 18 M7 13q13 6 26 0',
  'M20 20L33 7 M34 14a15 15 0 1 1-8-8 M28 19a8 8 0 1 1-7-7 M19 20h2 M20 1v6m0 26v6M1 20h6m26 0h6',
  canister + ' M20 19v8m-4-4h8',
  'M20 3v34 M5 11l30 18 M5 29l30-18 M15 7l5 5 5-5M15 33l5-5 5 5M6 17l7-1-2-7M34 23l-7 1 2 7 M6 23l7 1-2 7M34 17l-7-1 2-7',
  'M8 6h24v28H8z M14 6V2m6 4V2m6 4V2M14 34v4m6-4v4m6-4v4M3 14h5m-5 6h5m-5 6h5m24-12h5m-5 6h5m-5 6h5 M13 21h4l3-9 3 16 2-7h3',
  'M16 10V5h11l6 5v10 M14 10h12l5 7v12l-6 7H15l-6-7V17z M10 18h20M10 24h20M10 30h20M17 11l-1 19m7-19 1 19',
  'M3 29h34v5H3z M5 29l4-19 4 19 M15 29l5-24 5 24 M27 29l4-19 4 19',
  mine + ' M18 12q-5-3 0-8m6 8q6-3 0-8',
  'M2 12l11-5 14 0 11 5v21l-11-4H13L2 33z M13 7v22 M27 7v22 M6 17l4-2m6 0h8m6 0 4 2',
  'M6 9l5 6 2-8 5 8m4 0 5-8 2 8 5-6 M4 10c0 22 32 22 32 0 M20 20v13 M6 33h28 M12 27l-2 6m18-6 2 6',
  'M7 29h26l-4-6v-8a9 9 0 0 0-18 0v8z M16 33q4 6 8 0 M6 7Q1 12 4 19 M34 7q5 5 2 12 M20 12v6m0 4v1',
]
export function graphic(id) {
  return `<svg class="itemArt" aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
}
const meter = (element, fraction) => element.style.setProperty('--fill', Math.min(1, Math.max(0, fraction)))
let signature = ''
function buildBar(me, info, pad) {
  const slots = kits.map(
    (k, i) => `<div class="slot weapon" data-gun="${i}">
      <kbd>${pad ? 'Y' : i + 1}</kbd><b></b>${weaponIcon(i)}<small>${k.name}</small><i></i></div>`,
  )
  const gear = info.gear.map(
    (id, i) => `<div class="slot utility" style="--ink:${gadget[id].color}" data-item="${id}">
      <kbd>${pad ? utilityKeys[i] : 'QFZ'[i]}</kbd><b></b>${graphic(id)}<small>${gadget[id].name}</small><i></i></div>`,
  )
  get('equipment').innerHTML = slots.join('') + gear.join('')
  get('vitals').innerHTML =
    `<small><i></i>${cast[me.team * 2 + me.style].name}</small><div><b>+</b><strong></strong><em> / 100</em></div><aside></aside>`
  get('ammo').innerHTML = `<small></small><div><strong></strong><em></em></div><aside></aside>`
}
export function hudBar(me, info, toss, pad) {
  const key = [me.team, me.style, pad, ...info.gear].join('/')
  if (key !== signature) {
    buildBar(me, info, pad)
    signature = key
  }
  const driving = atWheel(me)
  const bar = get('belt'),
    kit = get('equipment'),
    hp = get('vitals'),
    ammo = get('ammo')
  bar.style.setProperty('--team', colors[me.team])
  kit.hidden = driving
  text(hp.querySelector('strong'), me.hp)
  hp.classList.toggle('low', me.hp <= 30)
  meter(hp, me.hp / 100)
  const w = me.weapon,
    loaded = info.ammo[w]
  text(ammo.querySelector('strong'), driving ? Math.round(me.speed * 3.6) : loaded)
  text(ammo.querySelector('em'), driving ? ' KM/H' : ' / ' + info.reserve[w])
  text(
    ammo.querySelector('small'),
    driving
      ? pad
        ? 'Joyride · A to brake'
        : 'Joyride · Space to brake'
      : info.reload
        ? 'Reloading'
        : kits[w].name + '  /  ' + mods[info.mod] + (pad ? '  ·  Hold LT to aim' : '  ·  Hold V to aim'),
  )
  ammo.classList.toggle('low', !driving && !info.reload && loaded <= kits[w].mag * 0.2)
  meter(ammo, driving ? me.speed / 29 : info.reload ? 1 - info.reload / info.total : loaded / kits[w].mag)
  if (driving) return
  for (const [i, slot] of [...kit.children].entries()) {
    const gun = i < 3
    slot.classList.toggle('current', gun && w === i)
    if (gun) {
      const n = info.ammo[i]
      text(slot.querySelector('b'), n)
      slot.classList.toggle('empty', !n && !info.reserve[i])
      meter(slot, i === w && info.reload ? 1 - info.reload / info.total : n / kits[i].mag)
    } else {
      const left = Math.max(info.cool[i - 3], info.jam)
      slot.classList.toggle('cooling', left > 0)
      slot.classList.toggle('stowed', me.car >= 0) // Gadgets need both feet on the ground.
      slot.classList.toggle('held', i - 3 === toss && !left)
      text(slot.querySelector('b'), left > 0 ? Math.ceil(left) + 's' : '')
      meter(slot, 1 - left / gadget[info.gear[i - 3]].cd)
    }
  }
}

// The vehicle you are riding: a Joyride seen from above, nose up, with one marker per seat, or a Veo from the side.
const cart = get('cart')
const spots = [
  [20, 43],
  [40, 43],
  [21, 69],
  [39, 95],
]
cart.innerHTML = `<svg class="four" viewBox="0 0 60 122" aria-hidden="true">
    <path class="tires" d="M6 17h7v17H6z M47 17h7v17h-7z M6 86h7v17H6z M47 86h7v17h-7z"/>
    <path class="shell" d="M17 9q13-7 26 0l5 13v84q0 8-8 8H20q-8 0-8-8V22z"/>
    <path class="lines" d="M14 30q16-7 32 0 M15 56h30 M15 82h30 M15 108h30"/>
    ${spots.map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="7.6"/><text y="3.4"></text></g>`).join('')}
  </svg>
  <svg class="two" viewBox="0 0 104 72" aria-hidden="true">
    <path class="lines" d="M31 23q-15 2-21 18 M80 34l-13-1 M67 8l-9 3"/>
    <path class="wheels" d="M22 41a13 13 0 1 0 .1 0z M83 41a13 13 0 1 0 .1 0z"/>
    <path class="shell" d="M28 52l5-24h8l2 20h9q8 0 11-9l7-21 5-10h4l3 5-5 14-8 24q-4 11-15 11H24q-5 0-5-4t5-5z"/>
    <path class="shell" d="M22 18q1-5 8-4l17 2q4 1 3 4t-5 3l-19 1q-5-1-4-6z M77 15h22l-3 15H80z"/>
    <path class="lines" d="M79 34l4 19"/>
  </svg>
  <div><small></small><strong></strong><aside></aside><p></p></div>`
const marks = [...cart.querySelectorAll('g')],
  hint = (key, label) => `<span><kbd>${key}</kbd> ${label}</span>`
let hints = ''
export function cartPanel(s, team, pad) {
  const me = s.units[team],
    c = s.cars[me.car]
  cart.hidden = !c
  if (!c) return
  const { hp, burn } = rideOf(c.id),
    bike = onVeo(me),
    left = Math.ceil((100 * c.hp) / hp) + '%'
  cart.style.setProperty('--team', colors[team])
  cart.classList.toggle('low', c.hp <= burn)
  cart.classList.toggle('bike', bike)
  meter(cart, c.hp / hp)
  // The driver of a Joyride reads their speed where the ammo was. A Veo rider still needs both.
  text(cart.querySelector('small'), plate(c.id) + (bike ? ' · ' + left : ''))
  text(cart.querySelector('strong'), bike ? Math.round(me.speed * 3.6) + ' km/h' : left)
  marks.forEach((g, i) => {
    const u = s.units[c.seats[i]]
    g.setAttribute('class', !u ? '' : u.id === team ? 'you' : 'mate')
    text(g.lastChild, !u ? '' : u.id === team ? '★' : callsigns[u.slot][0])
  })
  const free = c.seats.includes(-1) && s.units.some((u) => u.team === team && u.car < 0 && !u.dead)
  const next = bike
    ? hint(pad ? 'A' : 'Space', 'Brake') + hint(pad ? 'Hold X' : 'E', 'Hop off')
    : hint(pad ? '→' : 'X', 'Switch seat') +
      hint(pad ? 'Hold X' : 'E', 'Hop out') +
      (free ? hint(pad ? '↓' : 'G', 'Call squad') : '')
  if (next !== hints) cart.querySelector('p').innerHTML = hints = next
}

const panel = get('deployment')
const locations = zones.map((z, i) => {
  const option = document.createElement('button'),
    pin = document.createElement('button')
  option.dataset.deploy = pin.dataset.deploy = z.id
  option.innerHTML = `<kbd>${z.id}</kbd><span>${z.name}<small></small></span>${icon('arrows')}`
  pin.innerHTML = '<span>' + z.id + '</span>'
  pin.setAttribute('aria-label', 'Deploy at ' + z.name)
  pin.style.left = ((z.x - minX) / (X * 2)) * 100 + '%'
  pin.style.top = ((z.z - minZ) / (Z * 2)) * 100 + '%'
  get('destinations').append(option)
  get('locations').append(pin)
  return { option, pin }
})
let lastChoice = null,
  lost = null
export function deployScreen(s, team, pad) {
  const me = s.units[team],
    chosen = s.me.deploy
  if (panel.hidden) {
    lost = lastChoice = null
    panel.hidden = false
  }
  if (lastChoice && !chosen) lost = lastChoice
  if (chosen) lost = null
  lastChoice = chosen
  const ready = me.dead <= 0.001,
    owned = s.zones.filter((z) => z.owner === team),
    open = owned.some((z) => canDeploy(z, team))
  // Say why a destination was dropped, for as long as it stays closed.
  const dropped = s.zones.find((z) => z.id === lost),
    news =
      dropped && !canDeploy(dropped, team)
        ? 'Terminal ' + lost + (dropped.owner === team ? ' is under capture. ' : ' was lost. ')
        : ''
  panel.style.setProperty('--team', colors[team])
  meter(panel, 1 - me.dead / REDEPLOY)
  text(get('deployTeam'), teams[team] + '  /  ' + owned.length + ' of 5 terminals')
  text(get('deployClock'), ready ? 'Ready' : me.dead.toFixed(1) + 's')
  text(
    get('deployTitle'),
    chosen
      ? 'Deploying at ' + s.zones.find((z) => z.id === chosen).name
      : open
        ? 'Choose a terminal'
        : owned.length
          ? 'Terminals locked'
          : 'Awaiting capture',
  )
  text(
    get('deployHint'),
    !owned.length
      ? 'Your team must capture a terminal before you can return.'
      : !open
        ? 'Rivals are capturing every terminal you hold. You can return once a capture stops.'
        : chosen
          ? 'Select another terminal to change your destination.'
          : news +
            (pad ? 'D-pad to choose · A to deploy' : 'Click a friendly terminal or press its letter key.'),
  )
  text(
    get('deployBonus'),
    'Full magazines   /   +' + me.deaths + ' spare ' + (me.deaths === 1 ? 'mag' : 'mags') + ' per weapon',
  )
  mapDraw(get('deployMap'), s, team, 0, false, 4, true)
  locations.forEach(({ option, pin }, i) => {
    const z = s.zones[i],
      mine = z.owner === team,
      available = canDeploy(z, team),
      on = z.id === chosen,
      taken = z.progress / (30 * HOLD)
    for (const button of [option, pin]) {
      button.disabled = !available
      button.setAttribute('aria-pressed', String(on))
    }
    pin.hidden = !mine
    text(
      option.querySelector('small'),
      available
        ? on
          ? 'Selected'
          : z.contested
            ? 'Contested'
            : 'Available'
        : mine
          ? 'Under capture · ' + (z.contested ? 'Contested' : Math.round(100 * taken) + '%')
          : z.owner < 0
            ? 'Neutral'
            : 'Enemy controlled',
    )
    meter(option, taken)
    option.classList.toggle('locked', mine && !available)
    option.classList.toggle('danger', available && z.contested)
  })
}
