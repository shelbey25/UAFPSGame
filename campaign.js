import { Game, reset } from './game.js'
import { campaignKit, waves, rivals, volumes } from './public/mission.js'
import { kits, distance, cartFits, free, library, cartsTouch, rideOf } from './public/world.js'
import { joyride } from './public/rules.js'
import { levels } from './public/gorgas.js'
import { at } from './public/district.js'

const hz = 30
const toward = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
const around = (origin, dx, dz) => ({ x: origin.x + dx, z: origin.z + dz, y: 0 })
// All three sites use the same local frame and slab heights as the rendered library.
function libraryPoint(floor, u, v) {
  const [x, z] = at(library, u, v)
  return { x, z, y: levels[floor].y }
}
const sites = [
  {
    name: 'Main Hall',
    center: [0, 1],
    start: [0, 3.6],
    arrivals: [
      [-2, -21],
      [9, -15],
      [-11, -15],
      [14, 6],
      [-16, -5],
      [-1, 15],
      [17, 0],
      [-15, -21],
      [-14, 12],
    ],
    books: [
      [-10, -11],
      [10, 9],
    ],
  },
  {
    name: 'Reading Room',
    center: [-11.9, 9.6],
    start: [-14.2, 10.6],
    arrivals: [
      [3, 8],
      [-28, 8],
      [-4, -9],
      [9, 4],
      [-17, -7],
      [-31, 14],
      [15, 7],
      [-10, -17],
      [6, 16],
    ],
    books: [
      [-21, -6],
      [7, 16],
    ],
  },
  {
    name: 'Special Collections',
    center: [26.4, -2],
    start: [24.3, -2.9],
    arrivals: [
      [37, 12],
      [8, -8],
      [14, 9],
      [17, -18],
      [0, 9],
      [10, -14],
      [25, 16],
      [3, 3],
      [37, 6],
    ],
    books: [[2, -6]],
  },
].map(({ name, center, start, arrivals, books }, i) => {
  const floor = i + 1
  const point = ([u, v]) => libraryPoint(floor, u, v)
  return {
    relay: { name, floor, ...point(center), facing: toward(point(start), point(center)) },
    start: point(start),
    arrivals: arrivals.map(point),
    books: books.map((pos) => ({ ...point(pos), floor })),
  }
})
const dropoff = libraryPoint(1, 0, 44)
const vehicleLanes = [
  [0, 64],
  [-30, 55],
  [34, 56],
  [-59, 9],
  [53, 20],
]

// One human defender. The opposing lead and four enemy slots are recycled between waves.
export class Campaign extends Game {
  constructor(side = 0, kit) {
    super({ soloSide: side })
    this.team = side
    this.lead = this.units[side]
    this.relay = { ...this.zones.find((z) => z.id === 'D'), owner: side }
    this.zones = [this.relay]
    this.pool = this.units.filter((p) => p.team !== side)
    this.options = campaignKit(kit?.campaign, kit)
    const { weapon, mod, sets, active } = this.options
    this.load(side, { ...kit, weapon, mod, gear: sets[active] })
    this.cooldowns = [
      [0, 0, 0],
      [0, 0, 0],
    ]
    this.lead.cool = this.cooldowns[active]
    this.elapsed = 0
    this.wave = 0
    this.cleared = 0
    this.remaining = 0
    this.health = 100
    this.returns = 2
    this.books = sites.flatMap((site) => site.books).map((b, id) => ({ ...b, id }))
    this.stage = 'ready'
    this.next = 14 * hz
    this.say('intro')
    this.moveArchive(0)
    for (const p of this.pool) Object.assign(p, { dead: 1, bot: true, gear: [], cool: [], timers: [] })
  }
  // Changing floors preserves the player's ammo and both kits.
  moveArchive(index) {
    this.site = sites[index]
    Object.assign(this.relay, this.site.relay, { contested: false })
    if (this.lead.car >= 0) this.exit(this.lead)
    this.placeLead()
  }
  placeLead(returning = false) {
    const p = this.lead,
      yaw = this.relay.facing
    let point = this.site.start
    // Keep a return clear of other players and the ammo they just dropped.
    if (returning) {
      let clear
      for (let i = 0; i < 12; i++) {
        const angle = yaw + (i * Math.PI) / 6
        const candidate = {
          x: this.relay.x - Math.sin(angle) * 2.45,
          z: this.relay.z + Math.cos(angle) * 2.45,
          y: this.relay.y,
        }
        if (
          this.units.some(
            (u) => u !== p && !u.dead && Math.abs(u.y - candidate.y) < 2 && distance(u, candidate) < 1.25,
          )
        )
          continue
        clear = candidate
        if (!this.drops.some((b) => this.nearDrop(candidate, b, 1.7))) break
      }
      if (clear) point = clear
    }
    if (p.dead) reset(p, this.relay, point)
    Object.assign(p, point, {
      yaw: returning ? toward(point, this.relay) : yaw,
      pitch: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      pushX: 0,
      pushZ: 0,
      speed: 0,
      ground: true,
      nav: 0,
      mark: null,
      target: null,
      trigger: false,
    })
    p.input = { f: 0, s: 0, yaw: p.yaw, pitch: 0 }
  }
  say(key) {
    this.radio = { key, tick: this.ticks }
  }
  command(t, m) {
    if (t !== this.team || this.winner !== null || m.type === 'order') return
    const p = this.lead
    if (m.type === 'next') {
      if (this.stage === 'ready' && !p.dead) this.next = this.ticks + 1
      return
    }
    if (m.type === 'switch') {
      if (!p.dead && p.car < 0 && !p.jam && this.ticks >= (this.unlockAt || 0)) {
        const o = this.options
        o.active = 1 - o.active
        p.gear = [...o.sets[o.active]]
        p.cool = this.cooldowns[o.active]
        this.unlockAt = this.ticks + 10
      }
      return
    }
    super.command(t, m)
    if (m.type === 'equip') this.options.sets[this.options.active] = [...p.gear]
  }
  autoGoal() {
    return this.relay
  }
  // Walk the arrival list until we find a free point away from the lead.
  lane(index, vehicle = false) {
    const lanesHere = vehicle ? vehicleLanes : this.site.arrivals
    let fallback
    for (let i = 0; i < lanesHere.length; i++) {
      const lane = lanesHere[(index + i) % lanesHere.length]
      const p = vehicle ? around(dropoff, ...lane) : { ...lane }
      p.yaw = toward(p, vehicle ? dropoff : this.relay)
      if (
        vehicle
          ? !cartFits(p.x, p.z, p.yaw, this.walls) || this.cars.some((c) => cartsTouch(c, p))
          : !free(p.x, p.z, 0.65, p.y, this.walls)
      )
        continue
      if (this.units.some((u) => !u.dead && Math.abs(u.y - p.y) < 2 && distance(u, p) < (vehicle ? 5 : 2)))
        continue
      fallback = p
      if (this.lead.dead || distance(this.lead, p) > 14) return p
    }
    return fallback
  }
  spawn(p, role, position) {
    const kind = rivals[role],
      w = kind.weapon,
      rank = this.wave - 1
    p.first = w
    reset(p, undefined, position)
    Object.assign(p, {
      yaw: position.yaw,
      role,
      mod: kind.mod,
      style: role === 'H' || role === 'L' ? 1 : 0,
      tone: 2,
      hp: kind.hp + rank * 2,
      shield: 0,
      cd: 0.9,
      pace: kind.pace,
      cycle: 1.76 - rank * 0.033,
      scatter: 1.95 - rank * 0.048,
      power: 0.49 + rank * 0.021,
      press: role !== 'S',
      spawned: this.ticks,
    })
    // A projection carries only its own weapon. It drops the remaining rounds when tagged.
    p.ammo[w] = kits[w].mag
    p.reserve[w] = kits[w].mag * 2
    this.remaining--
    this.lastSpawn = this.ticks
  }
  convoy() {
    const car = this.cars.find(
      (c) =>
        rideOf(c.id) === joyride &&
        !c.wreck &&
        c.seats.every((id) => id < 0) &&
        distance(c, this.lead) > 35,
    )
    const lane = this.lane(Math.floor(this.wave / 4), true)
    if (!car || !lane) return
    Object.assign(car, lane, {
      speed: 7,
      turn: 0,
      hp: joyride.hp,
      foe: -1,
      last: -1,
      mark: null,
      nav: 0,
      stuck: 0,
    })
    for (const p of this.pool.slice(0, 2)) {
      this.spawn(p, this.lineup[this.lineup.length - this.remaining], lane)
      this.board(p, car)
    }
  }
  chauffeur(p, c) {
    if (p.team === this.team) return super.chauffeur(p, c)
    const a = toward(c, dropoff) - c.yaw
    return {
      f: c.speed < 12 ? 1 : 0,
      s: Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 2.4)),
    }
  }
  passenger(p) {
    if (p.team === this.team) return super.passenger(p)
    const c = this.cars[p.car]
    if (distance(c, dropoff) < 13 || this.ticks - p.spawned > hz * 8 || c.hp <= joyride.burn) {
      c.speed *= 0.3
      this.exit(p)
      return
    }
    if (p.seat > 0) {
      const target = this.spot(p)
      if (target) {
        this.face(p, target)
        this.shoot(p)
      }
    }
  }
  robot(p) {
    if (p.role && this.ticks - p.spawned > hz * 14) p.press = true
    super.robot(p)
  }
  advance() {
    const plan = waves[this.wave++]
    this.stage = 'live'
    this.lineup = plan.units
    this.remaining = this.lineup.length
    this.started = this.ticks
    this.marked = false
    this.say('attack')
    if (plan.motor) this.convoy()
    this.reinforce()
  }
  reinforce() {
    const opening = this.ticks === this.started
    // Open with a group. Feed in the reserves at intervals as roster slots free up.
    for (const p of this.pool) {
      if (!this.remaining || !p.dead) continue
      const n = this.lineup.length - this.remaining
      if (opening ? n >= (this.wave < 6 ? 3 : 4) : this.ticks - this.lastSpawn < 152 - this.wave * 4) break
      const spot = this.lane((this.wave - 1) * 3 + n)
      if (!spot) break
      this.spawn(p, this.lineup[n], spot)
    }
  }
  rest() {
    this.cleared = this.wave
    if (this.wave === waves.length) {
      this.stage = 'complete'
      this.winner = this.team
      this.say('win')
      return
    }
    const bonus = this.wave % 5 === 0
    this.stage = 'ready'
    this.next = this.ticks + (bonus ? 28 : 15) * hz
    this.health = Math.min(100, this.health + (bonus ? 25 : 6))
    if (bonus) {
      this.returns++
      this.moveArchive(this.wave / 5)
    }
    this.say(bonus ? 'recovery' : ['map', 'volumes', 'kits', 'ammo'][(this.wave % 5) - 1])
  }
  loot(p) {
    super.loot(p)
    if (p !== this.lead || p.car >= 0) return
    this.books = this.books.filter((b) => {
      if (
        distance(b, p) > 1.7 ||
        Math.abs(b.y - p.y) > 1.4 ||
        !this.open(p.x, p.y + 1, p.z, b.x - p.x, b.y - p.y, b.z - p.z)
      )
        return true
      this.health = Math.min(100, this.health + 10)
      this.fx.push({ type: 'volume', book: b.id })
      return false
    })
  }
  fail() {
    this.stage = 'failed'
    this.winner = 1 - this.team
    this.say(this.health ? 'out' : 'breach')
  }
  capture() {
    const inactive = this.cooldowns[1 - this.options.active]
    for (let i = 0; i < 3; i++) inactive[i] = Math.max(0, inactive[i] - 1 / hz)
    if (!this.health || (this.lead.dead && !this.returns)) return this.fail()
    if (this.stage === 'ready') {
      if (this.ticks >= this.next && !this.lead.dead) this.advance()
      return
    }
    if (this.remaining) this.reinforce()
    const active = this.pool.filter((p) => !p.dead)
    const danger = active.filter((p) => this.terminal(p) === this.relay).length
    if (danger && !this.relay.contested && this.ticks - (this.alertAt ?? -300) > 4 * hz) {
      this.say(this.health < 25 ? 'low' : 'hit')
      this.alertAt = this.ticks
    }
    this.relay.contested = !!danger
    if (danger) {
      const before = this.health
      this.health = Math.max(0, this.health - (4 + 2 * danger) / hz)
      if (before >= 25 && this.health < 25) this.say('low')
    }
    if (!this.health) return this.fail()
    if (!this.remaining && !active.length && !this.lead.dead) return this.rest()
    if (!this.remaining && active.length && this.ticks - this.lastSpawn > hz * 20) {
      if (!this.marked && !danger) this.say('last')
      this.marked = true
      for (const p of active) p.reveal = 1
    }
  }
  respawn() {
    const p = this.lead
    if (p.dead && p.dead <= 0.001 && this.returns && p.deploy === this.relay.id) {
      this.returns--
      this.placeLead(true)
    }
  }
  state(t) {
    const data = super.state(t)
    for (const p of this.pool) if (p.role) data.units[p.id].role = p.role
    data.mission = {
      stage: this.stage,
      wave: this.wave,
      cleared: this.cleared,
      integrity: Math.ceil(this.health),
      returns: this.returns,
      remaining: this.remaining + this.pool.filter((p) => !p.dead).length,
      seconds: this.stage === 'ready' ? Math.ceil((this.next - this.ticks) / hz) : 0,
      books: this.books,
      active: this.options.active,
      radio: this.radio,
      recovered: volumes.length - this.books.length,
    }
    return data
  }
}
