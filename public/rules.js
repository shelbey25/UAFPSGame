export const callsigns = ['Atlas', 'Echo', 'Nova', 'Scout']
export const SQUAD = callsigns.length
export const HOLD = 8,
  SUPPLY = 30,
  REDEPLOY = 4,
  REACH = 3.2
export const starterAmmo = [150, 25, 84]
// Joyride carts. Seats are metres right (x) and ahead (z) of the chassis center. Seat 0 has the wheel.
export const joyride = {
  hp: 500,
  burn: 125, // At a quarter health the cart catches fire and burns down on its own.
  fuse: 5,
  wreck: 20, // Seconds before a fresh cart replaces a wreck at its pad.
  fade: 1.5, // The wreck crumbles away over the last of them.
  eye: 1.63,
  numbers: [35, 12, 7, 21, 48, 64],
  seats: [
    { name: 'Driver', x: -0.36, z: 0.4 },
    { name: 'Shotgun', x: 0.36, z: 0.4 },
    { name: 'Middle row', x: -0.34, z: -0.62 },
    { name: 'Back row', x: 0.34, z: -1.64 },
  ],
}
export const roles = [
  'Rifle · Presses objectives at medium range',
  'Sniper · Watches long lanes and holds back',
  'Pistol · Closes distance and moves faster',
]
export const attachments = [
  'Tighter aim from the hip',
  'Tracks through smoke',
  'Less recoil and spread',
  'Hits knock rivals back',
  'Hits mark rivals for 5s',
  'Mini blasts · Extra damage',
]
// The last three act where a round lands. Shove and blast scale with the weapon's damage.
export const KNOCKBACK = 3,
  MARKER = 4,
  EXPLOSIVE = 5
export const impact = { shove: 0.1, mark: 5, blast: 0.12, reach: 2.2 }
export const gadget = [
  ['Smoke', 18, 'Conceals movement for 11s', '#c4cbd1'],
  ['Flash', 16, 'Blinds players facing the burst', '#fff4bc'],
  ['Shockwave', 19, 'Launches nearby players, including you', '#b790ff'],
  ['Proximity mine', 26, 'Arms on landing and bursts near rivals', '#ff794d'],
  ['Shield bubble', 28, 'Blocks shots both ways for 10s', '#6cd9ff'],
  ['Pulse scan', 22, '8s scan through walls · Marks last 3s after exit', '#ee99ff'],
  ['Med mist', 24, 'Restores nearby allies for 9s', '#69ffc1'],
  ['Stasis', 21, 'Slows rivals inside for 8s', '#8ab4ff'],
  ['EMP', 23, 'Disables enemy devices and gear for 7s', '#ffda73'],
  ['Frag', 20, 'Area damage with distance falloff', '#fc5e5e'],
  ['Spikes', 40, 'Damages and slows the first rival', '#ffc780'],
  ['Poison gas', 46, 'Releases a gas cloud for 8s', '#b4ed65'],
  ['Barrier', 48, 'Deploys solid cover for 28s', '#77caff'],
  ['Snare', 38, 'Roots one rival briefly', '#c69bff'],
  ['Alarm', 36, 'Triggers a 12s scan · Marks last 3s after exit', '#ff89ba'],
].map(([name, cd, desc, color], id) => ({ name, cd, desc, color, id, trap: id >= 10 }))
// Two characters for each side. A style is 0 or 1, counted within the side.
export const cast = [
  { name: 'Frat Guy 1', file: 'frat1', desc: 'Crimson polo · Khaki shorts · Backwards cap' },
  { name: 'Frat Guy 2', file: 'frat2', desc: 'Navy blazer · Red tie · Curls' },
  { name: 'Sorority Girl 1', file: 'sorority1', desc: 'Navy top · Pleated skirt · Long waves' },
  { name: 'Sorority Girl 2', file: 'sorority2', desc: 'Red ruffled romper · White boots' },
]
export const tones = [
  ['Fair', '#dcb39b'],
  ['Light', '#d0a083'],
  ['Warm', '#c28d69'],
  ['Olive', '#ab7d56'],
  ['Tan', '#966542'],
  ['Brown', '#774a2f'],
  ['Deep', '#583322'],
  ['Rich', '#3d241a'],
]
export const defaultLooks = [
  { style: 0, tone: 1 },
  { style: 0, tone: 1 },
]
export function look(k, def = defaultLooks[0]) {
  return {
    style: [0, 1].includes(k?.style) ? k.style : def.style,
    tone: Number.isInteger(k?.tone) && k.tone in tones ? k.tone : def.tone,
  }
}
export const looks = (k) => defaultLooks.map((d, side) => look(k?.[side], d))
export const defaultSquad = [
  { weapon: 0, mod: 0, style: 1, tone: 5 },
  { weapon: 1, mod: 2, style: 0, tone: 3 },
  { weapon: 2, mod: 0, style: 1, tone: 0 },
  { weapon: 0, mod: 1, style: 0, tone: 6 },
]
export function armament(k, def = { weapon: 0, mod: 0 }) {
  return {
    weapon: [0, 1, 2].includes(k?.weapon) ? k.weapon : def.weapon,
    mod: Number.isInteger(k?.mod) && k.mod in attachments ? k.mod : def.mod,
  }
}
export function loadout(k) {
  const g = k?.gear
  const valid =
    Array.isArray(g) &&
    g.length === 3 &&
    g.every((id, i) => Number.isInteger(id) && gadget[id]?.trap === (i === 2)) &&
    g[0] !== g[1]
  return { ...armament(k), gear: valid ? [...g] : [0, 1, 10] }
}
export function roster(k) {
  return defaultSquad.map((d, i) => ({ ...armament(k?.[i], d), ...look(k?.[i], d) }))
}
// A team can return at any terminal it owns, unless an opponent there is holding the capture key.
export const canDeploy = (zone, team) => zone.owner === team && !zone.siege
export const fields = { 4: 5.6, 5: 18, 6: 6, 7: 6, 11: 6.5, 14: 14 }
// How far each throwable carries around the place it lands or goes off. For a mine, that is what trips it.
export const area = { ...fields, 0: 6.6, 1: 19, 2: 10, 3: 3.4, 8: 13, 9: 8 }
export function barrierBox(s) {
  const w = s.axis ? 0.22 : 2.15,
    d = s.axis ? 2.15 : 0.22
  const floor = (s.y ?? 0.1) - 0.1,
    base = Math.abs(floor) < 0.01 ? 0 : floor
  return { l: s.x - w, r: s.x + w, t: s.z - d, b: s.z + d, base, h: base + 2.5 }
}
