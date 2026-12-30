import { kits, mods } from './world.js'
import { gadget, roles, attachments, callsigns } from './rules.js'
import { weaponIcon } from './icons.js'

const selected = (on) => (on ? ' selected' : '')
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
      <div class="slots">${gear.map((id, i) => `<button data-slot="${i}" class="option${selected(i === slot)}"><kbd>${'QFZ'[i]}</kbd>${gadget[id].name}<small>${i === 2 ? 'Trap' : 'Throwable ' + (i + 1)} · ${gadget[id].cd}s</small></button>`).join('')}</div>
      <div class="eyebrow">${slot === 2 ? 'Choose one trap' : 'Choose two distinct throwables'} · Cooldowns</div>
      <div class="deviceslist">${gadget
        .filter((d) => d.trap === (slot === 2))
        .map((d) => choice(d.name + '<em>' + d.cd + 's</em>', d.id, gear[slot], 'device', d.desc))
        .join('')}</div>
    </div>`
    }
    </div>`
}
export function squadScreen(squad, member) {
  const k = squad[member]
  return `<div class="locker-head"><h2>Teammates</h2><p>Saved automatically · Locked at deployment</p></div>
 <div class="roster">${squad.map((u, i) => choice(i + 1 + ' / ' + callsigns[i], i, member, 'member', kits[u.weapon].name + ' · ' + mods[u.mod])).join('')}</div>
 <div class="role">${callsigns[member]} &nbsp; / &nbsp; ${roles[k.weapon]}</div>
 ${locker(k, 0, true)}`
}
