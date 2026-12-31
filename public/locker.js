import { utilityKeys } from './gamepad.js'
import { kits, mods, teams } from './world.js'
import { gadget, roles, attachments, callsigns, cast, tones } from './rules.js'
import { weaponIcon } from './icons.js'

const selected = (on) => (on ? ' selected' : '')
// Lines break between the parts of a list, never inside one.
const phrases = (s) => s.replaceAll(' ', '\u00a0').replaceAll('·\u00a0', '· ')
function choice(label, value, current, attr, desc, art = '') {
  return `<button class="option${selected(current === value)}" data-${attr}="${value}" aria-pressed="${current === value}">${art}${label}<small>${desc}</small></button>`
}
export function locker(kit, slot, team = false) {
  const gear = kit.gear
  return `<div class="locker">
    <div class="weapons"><div class="eyebrow">Primary weapon</div>
      <div class="loadgrid">${kits.map((k, i) => choice(k.name, i, kit.weapon, 'weapon', k.type + ' · ' + k.mag + ' rounds', weaponIcon(i))).join('')}</div>
      <div class="eyebrow">Attachment</div>
      <div class="loadgrid">${mods.map((name, i) => choice(name, i, kit.mod, 'mod', attachments[i])).join('')}</div>
    </div>
    ${
      team
        ? ''
        : `<div class="devices">
      <div class="eyebrow">Select a slot, then choose equipment</div>
      <div class="slots">${gear.map((id, i) => `<button data-slot="${i}" class="option${selected(i === slot)}"><kbd data-pad="${utilityKeys[i]}">${'QFZ'[i]}</kbd>${gadget[id].name}<small>${i === 2 ? 'Trap' : 'Throwable ' + (i + 1)} · ${gadget[id].cd}s</small></button>`).join('')}</div>
      <div class="eyebrow">${slot === 2 ? 'Choose one trap' : 'Choose two distinct throwables'} · Cooldowns</div>
      <div class="deviceslist">${gadget
        .filter((d) => d.trap === (slot === 2))
        .map((d) => choice(d.name + '<em>' + d.cd + 's</em>', d.id, gear[slot], 'device', d.desc))
        .join('')}</div>
    </div>`
    }
    </div>`
}
// Filled in once the preview has loaded.
const face = (style, tone) => `<img class="face" data-face="${style}/${tone}" alt="" />`
function swatches(tone) {
  return `<div class="eyebrow">Skin tone · ${tones[tone][0]}</div>
    <div class="tones">${tones
      .map(
        ([name, color], i) =>
          `<button class="tone${selected(i === tone)}" data-tone="${i}" style="--tone:${color}" title="${name}" aria-label="${name} skin" aria-pressed="${i === tone}"></button>`,
      )
      .join('')}</div>`
}
// Pick a character and, with it, a side.
export function castScreen({ side, looks }) {
  const { style, tone } = looks[side]
  return `<div class="locker-head"><h2>Characters</h2><p>Your character picks your team · Saved automatically</p></div>
  <div class="cast">
    <div>${teams
      .map(
        (name, t) => `<div class="eyebrow ${t ? 'blue' : 'red'}">${name}</div>
      <div class="pair side${t}">${[0, 1]
        .map((i) => {
          const id = t * 2 + i,
            { name, desc } = cast[id]
          return choice(name, id, side * 2 + style, 'cast', phrases(desc), face(id, looks[t].tone))
        })
        .join('')}</div>`,
      )
      .join('')}
      ${swatches(tone)}
    </div>
    <div class="stand"></div>
  </div>`
}
export function squadScreen({ squad, side }, member) {
  const k = squad[member]
  return `<div class="locker-head"><h2>Teammates</h2><p>${teams[side]} · Saved automatically · Locked at deployment</p></div>
 <div class="roster side${side}">${squad.map((u, i) => choice(i + 1 + ' / ' + callsigns[i], i, member, 'member', kits[u.weapon].name + ' · ' + mods[u.mod], face(side * 2 + u.style, u.tone))).join('')}</div>
 <div class="role side${side}">${callsigns[member]} &nbsp; / &nbsp; ${roles[k.weapon]}</div>
 <div class="outfit side${side}">
   <div><div class="eyebrow">Character</div>
     <div class="pair">${[0, 1].map((i) => choice(cast[side * 2 + i].name, i, k.style, 'style', phrases(cast[side * 2 + i].desc))).join('')}</div>
     ${swatches(k.tone)}
   </div>
   <div class="stand"></div>
   ${locker(k, 0, true)}
 </div>`
}
