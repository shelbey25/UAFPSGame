import { graphic } from './hud.js'
import { cast, gadget } from './rules.js'
import { weaponIcon, icon } from './icons.js'
import { kits, mods } from './world.js'
import { waves, packs, dispatch, volumes } from './mission.js'

const $ = (id) => document.getElementById(id)
const choice = (key, id, sel, label) =>
  `<button data-${key}="${id}" aria-pressed="${sel === id}">${label}</button>`
const best = () => Number(localStorage.gorgasBest) || 0
const count = (value) => String(value).padStart(2, '0')
const found = (m) => `${m.recovered}/${volumes.length} volumes`
const title = (m) => `Wave ${count(m.wave + (m.stage === 'ready' ? 1 : 0))}`
export function briefing(o, lead) {
  return `<section class="brief">
    <div class="story">
      <div class="overline"><b></b>Mission 01 &nbsp; / &nbsp; Survival</div>
      <h2>Defend<br><em>Gorgas</em></h2>
      <p>Defend the archive inside Gorgas. Keep projections out of the ring at D. The archive moves up a floor every five waves.</p>
      <div class="facts"><span>${icon('flag')}15 waves</span><span>${icon('person')}Solo</span><span>${icon('pin')}5 volumes</span></div>
      <div class="record">Best run &nbsp; <b>${count(best())} / 15</b> &nbsp; waves cleared</div>
    </div>
    <div class="issue">
      <div class="issueHead"><h3>Mission loadout</h3><button data-page="cast">${icon('person')}${cast[lead].name}</button></div>
      <div class="cap">Starting weapon</div>
      <div class="guns">${kits.map((k, i) => choice('primary', i, o.weapon, weaponIcon(i) + k.name)).join('')}</div>
      <div class="cap">Attachment</div>
      <div class="attachments">${mods.map((v, i) => choice('optic', i, o.mod, v)).join('')}</div>
      <div class="cap">Starting kit <span><kbd data-pad="→">T</kbd> Swap in play</span></div>
      <div class="packs">${o.sets
        .map(
          (set, i) => `<div>${choice(
            'pack',
            i,
            o.active,
            `<b>${packs[i]}</b><span>${set.map((id) => `<i title="${gadget[id].name}" style="color:${gadget[id].color}">${graphic(id)}</i>`).join('')}</span><small>${set.map((id) => gadget[id].name).join(' · ')}</small>`,
          )}
        <button class="editPack" data-editpack="${i}" aria-label="Edit ${packs[i]}">${icon('gear')} Edit</button></div>`,
        )
        .join('')}</div>
      <button data-action="campaign" class="btn primary">${icon('target')} Start mission <i class="arrow">${icon('arrows')}</i></button>
    </div></section>`
}
export function missionStats(s, team) {
  const m = s.mission,
    cleared = m.cleared
  if (cleared > best()) localStorage.gorgasBest = cleared
  const lead = s.units[team]
  return `<div class="summary"><b>Defend Gorgas</b>
  <div>${cleared} / 15 waves cleared &nbsp; · &nbsp; ${found(m)}</div>
  <div>Archive ${m.integrity}% &nbsp; · &nbsp; ${m.returns} returns left</div>
  ${s.winner !== null ? `<p>Capstone Radio / ${dispatch[m.radio.key]}</p>` : ''}
  <div class="statline"><span>Projections tagged</span><span>${lead.kills}</span></div>
  <div class="statline"><span>Deaths</span><span>${lead.deaths}</span></div></div>`
}
export function missionMap(s) {
  const m = s.mission,
    d = s.zones[0],
    prep = m.stage === 'ready'
  const phase = prep ? `Next wave in ${m.seconds}s` : `${m.remaining} left`
  return `<div class="missionMap">
    <small>Defend Gorgas · Solo</small>
    <h3>${d.name}</h3>
    <p>Floor ${d.floor} · Terminal D</p>
    <div class="statline"><span>${title(m)} / 15</span><b>${phase}</b></div>
    <div class="statline"><span>Archive</span><b>${m.integrity}%</b></div>
    <div class="statline"><span>Returns</span><b>${m.returns}</b></div>
    <div class="statline"><span>Volumes</span><b>${m.recovered} / ${volumes.length}</b></div>
    <p>${d.contested ? 'The archive is under attack. Clear the ring at D.' : 'Keep projections out of the ring at D. Collect a gold volume to repair up to 10% of the archive.'}</p>
  </div>`
}
export function missionHUD(s, old, sound, pad) {
  const m = s.mission,
    prep = m.stage === 'ready',
    z = s.zones[0]
  const wave = waves[m.wave - (prep ? 0 : 1)]
  const signals = $('dispatch')
  const fresh = old?.radio.tick !== m.radio.tick || old?.radio.key !== m.radio.key
  if (fresh || signals.dataset.padMode !== String(pad)) {
    signals.dataset.padMode = String(pad)
    $('line').textContent =
      m.radio.key === 'recovery'
        ? `${dispatch.recovery} Defend the ${z.name} ring on floor ${z.floor}.`
        : dispatch[m.radio.key] || wave.message
    if (pad)
      $('line').textContent = $('line')
        .textContent.replace('with T', 'with D-pad right')
        .replace('Press M', 'Tap View')
        .replace('Use B', 'Hold X')
    if (fresh) sound('radio')
  }
  signals.hidden = s.time - m.radio.tick / 30 > 6
  const phase = prep ? `${m.seconds}s <kbd>${pad ? '↑' : 'N'}</kbd> Start` : `${m.remaining} left`
  const stats = `<div class="waveName"><b>${title(m)} <small>/ 15</small></b><strong>${wave.name}</strong><b>${phase}</b></div>
  <div class="linkHealth"><span>D &nbsp; / &nbsp; F${z.floor} · ${z.name}</span><i style="--hp:${m.integrity}%"></i><b>${m.integrity}%</b></div>
  <div class="relics">${found(m)} &nbsp; / &nbsp; ${m.returns} returns &nbsp; / &nbsp; <kbd>${pad ? '→' : 'T'}</kbd> ${packs[m.active]}</div>`
  const meter = $('survival')
  if (meter.innerHTML !== stats) meter.innerHTML = stats
  meter.classList.toggle('breach', z.contested)
  if (prep && m.cleared !== old?.cleared && m.cleared > best()) localStorage.gorgasBest = m.cleared
  if (!prep && m.wave !== old?.wave) sound('alarm')
}
export function missionReturn(s, team) {
  const me = s.units[team],
    m = s.mission,
    queued = !!s.me.deploy
  const z = s.zones[0]
  const prompt = `${queued ? 'Returning' : 'Return'} · F${z.floor} ${z.name}`
  const time = me.dead > 0.001 ? me.dead.toFixed(1) + 's' : 'Ready'
  $('returnInfo').textContent = `${title(m)} · Archive ${m.integrity}% · ${m.returns} returns left`
  $('returnLabel').textContent = prompt + ' · ' + time
}
