import { armament, loadout } from './rules.js'

export const packs = ['Keeper', 'Surge']
const defaults = [
  [4, 6, 12],
  [2, 9, 13],
]
export function campaignKit(options, base) {
  return {
    ...armament(options, armament(base)),
    active: Number(options?.active === 1),
    sets: defaults.map((gear, i) => loadout({ gear: options?.sets?.[i] ?? gear }).gear),
  }
}

// Each letter is one projection. A pair at the front of a motor wave takes the Joyride.
export const rivals = {
  R: { name: 'Runner', color: '#ff7946', weapon: 2, mod: 0, hp: 48, pace: 1.14 },
  L: { name: 'Lineman', color: '#53dfff', weapon: 0, mod: 0, hp: 67, pace: 0.98 },
  S: { name: 'Spotter', color: '#db89ff', weapon: 1, mod: 4, hp: 62, pace: 0.93 },
  H: { name: 'Heavy', color: '#ffd060', weapon: 0, mod: 3, hp: 136, pace: 0.76 },
  A: { name: 'Ace', color: '#ff3861', weapon: 0, mod: 5, hp: 104, pace: 1.08 },
}
export const waves = [
  ['Kickoff', 'RRR', 'Runners in the hall. Keep them outside the ring.'],
  ['Roll call', 'LRRL', 'Blue linemen carry rifles. Watch for the orange runners.'],
  ['Split field', 'RLRRL', 'Contacts on both sides. Watch the red dots on your radar.'],
  ['Joyride', 'LLRRLL', 'Here comes a Joyride. The passenger is armed.', true],
  ['High marks', 'SLRLRRL', 'Purple spotters can hang back. Look beyond the first group.'],
  ['Heavy metal', 'HRLLRRL', 'Heavy projections are gold. Their hits can push you off the ring.'],
  ['Cross traffic', 'RLSRLRHL', 'Check the radar. The next group is coming in wide.'],
  ['Double shift', 'HLRSRLLRH', 'Another Joyride. The crew is heading upstairs.', true],
  ['Overtime', 'ARLLRSRHL', 'Red aces carry blast rounds. Watch for splash damage.'],
  ['Homecoming', 'HLRSLARLRH', 'Most of the archive is safe. Hold until the next backup.'],
  ['Fast break', 'RRALRSHRRAL', 'Runners first. A second group is right behind them.'],
  ['Motor pool', 'HALSRRHLRALS', 'An ace is riding shotgun. Watch for the crew upstairs.', true],
  ['Honor roll', 'LSHARLASHRRLL', 'Spotters and heavies together. Watch for runners slipping through.'],
  ['Last call', 'AHSLRRALSHLRHA', 'Two waves left, Lead. Make every magazine count.'],
  ['Final whistle', 'HAALSRHLARSLHAA', 'Last transmission before the backup finishes. Bring it home.', true],
].map(([name, units, message, motor = false]) => ({ name, units, message, motor }))

export const volumes = ['The Quad', 'Game Day', 'The Chimes', 'The Capstone', 'The Crimson Tide']
export const dispatch = {
  intro: 'Lead, hold the Main Hall. We’ll move the archive upstairs every five waves.',
  volumes: 'The gold stars mark lost volumes. Each one restores up to 10% of the archive.',
  kits: 'Swap your kit with T. The equipment you put away keeps recharging.',
  map: 'Wave clear. Press M to see the floor map and your remaining returns.',
  ammo: 'Use B at D for ammo. While it recharges, look for gold ammo cases.',
  recovery: 'Backup saved. Extra return earned.',
  hit: 'The archive is losing power. Clear the ring at D.',
  low: 'Archive critical. Keep those projections off the link.',
  last: 'The last projections are marked. Finish this wave.',
  win: 'All files secured. Gorgas is back on air. Roll Tide!',
  breach: 'We lost the link to Gorgas. The backup has stopped.',
  out: 'No returns left, Lead. We’ll reset the simulation.',
}
