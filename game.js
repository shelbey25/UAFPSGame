import {
  SQUAD,
  HOLD,
  SUPPLY,
  REACH,
  REDEPLOY,
  gadget,
  starterAmmo,
  roster,
  loadout,
  look,
  looks,
  canDeploy,
  area,
  impact,
  EXPLOSIVE,
  veo,
} from './public/rules.js'
import {
  sweep,
  shieldHit,
  steady,
  recoil,
  recover,
  cone,
  sag,
  rise,
  strength,
  MUZZLE,
} from './public/ballistics.js'
import { deploy, updateItems, knockback, strike, burst } from './equipment.js'
import {
  zones,
  spawns,
  pads,
  rideOf,
  onVeo,
  atWheel,
  kits,
  clamp,
  free,
  stepFoot,
  groundAt,
  indoors,
  distance,
  move,
  LIMIT,
  DURATION,
  minX,
  minZ,
  maxX,
  maxZ,
  carHit,
  cartFits,
  cartPoint,
  cartSpace,
  cartsTouch,
  separateCars,
  passes,
  fragile,
  pack,
  glazing,
  pierce,
  ground,
} from './public/world.js'
import { waypoint, walkable, route, curb, storeyAt, clear } from './navigation.js'
const dt = 1 / 30,
  LEG = 15 // Metres of a round's falling path traced as one straight line.
const blank = () => ({ f: 0, s: 0, run: false, aim: false, fire: false, yaw: 0, pitch: 0 })
const idle = { f: 0, s: 0 },
  brake = { f: 0, s: 0, jump: true }
const sameLevel = (a, b) => Math.abs((a.y ?? 0) - (b.y ?? 0)) <= 1.2
const orderPoint = ({ x, y, z }) => (y ? { x, y, z } : { x, z })
const viewY = (p) => p.y + (p.car >= 0 ? rideOf(p.car).eye : p.crouch ? 1.06 : 1.67)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const facing = (m) => ({ yaw: m.yaw % (2 * Math.PI), pitch: clamp(m.pitch, -1.45, 1.45) })
// The first `range` metres of a round's path, leg by leg. `at` gives the point any distance along it.
function* legs(at, range) {
  for (let far = 0; far < range; far += LEG) {
    const step = Math.min(LEG, range - far),
      a = at(far),
      b = at(far + step)
    yield { far, step, ray: [a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z] }
  }
}
export function spawnPoint(center, r = 0) {
  for (let i = 0; i < 80; i++) {
    const t = Math.random() * 6.28,
      d = r * Math.random()
    const x = center.x + Math.cos(t) * d,
      z = center.z + Math.sin(t) * d
    if (free(x, z, 0.62)) return { x, z }
  }
  return walkable(center)
}
export function reset(p, checkpoint, position) {
  const start = checkpoint || spawns[p.team],
    yaw = p.team ? -1.53 : 1.64
  // Only commanders get a progressively larger issue. Teammates still collect ammo.
  const bonus = checkpoint && !p.bot ? p.deaths : 0
  const empty = (i) => p.bot && (checkpoint || i !== p.first)
  const spot = position ?? (checkpoint ? spawnPoint(start, 2.45) : p.bot ? spawnPoint(start, 7) : start)
  Object.assign(p, {
    x: spot.x,
    z: spot.z,
    y: spot.y ?? 0,
    vy: 0,
    vx: 0,
    vz: 0,
    ground: true,
    yaw,
    pitch: 0,
    hp: p.bot ? 85 : 100,
    shield: 3,
    speed: 0,
    dead: 0,
    deploy: null,
    cd: 0,
    heal: 0,
    slow: 0,
    flash: 0,
    car: -1,
    seat: -1,
    ammo: kits.map((k, i) => (empty(i) ? 0 : k.mag)),
    reserve: starterAmmo.map((n, i) => (empty(i) ? 0 : n + bonus * kits[i].mag)),
    rooted: 0,
    jam: 0,
    reveal: 0,
    pushX: 0,
    pushZ: 0,
    capturing: false,
    resupplying: false,
    reload: 0,
    weapon: p.first,
    crouch: false,
    input: { ...blank(), yaw },
    ...steady(),
    target: null,
    nav: 0,
    detour: 0,
    mark: null,
    past: null,
    think: 0,
    trigger: false,
  })
}
function soldier(id, team, bot, slot) {
  const p = {
    id,
    team,
    bot,
    slot,
    gear: bot ? [] : [0, 1, 10],
    cool: bot ? [] : [0, 0, 0],
    timers: bot ? [] : gadget.map(() => 0),
    supply: 0,
    kills: 0,
    deaths: 0,
    caps: 0,
    mod: 0,
    first: 0,
    ...look(),
  }
  reset(p)
  return p
}
const order = () => ({ mode: 'auto', points: [] })
function freshCar(id) {
  const [x, z, yaw] = pads[id],
    { hp, seats } = rideOf(id)
  return {
    id,
    x,
    z,
    yaw,
    speed: 0,
    turn: 0,
    hp,
    wreck: 0,
    seats: seats.map(() => -1),
    last: -1, // Most recent driver and attacker. They get the credit for what the cart does next.
    foe: -1,
    mark: null,
    nav: 0,
    detour: 0,
    stuck: 0,
  }
}
export class Game {
  constructor({ soloSide } = {}) {
    // Keep the two lead IDs stable. Only allocate teammates for sides that field a squad.
    this.units = [soldier(0, 0, false, -1), soldier(1, 1, false, -1)]
    this.squads = [0, 1].map((t) =>
      Array.from({ length: t === soloSide ? 0 : SQUAD }, (_, slot) => {
        const p = soldier(this.units.length, t, true, slot)
        this.units.push(p)
        return p
      }),
    )
    this.zones = zones.map((z, i) => ({
      ...z,
      owner: i === 0 ? 0 : i === 4 ? 1 : -1,
      progress: 0,
      user: -1,
      contested: false,
      siege: false,
    }))
    this.cars = pads.map((_, id) => freshCar(id))
    this.orders = this.squads.map((squad) => squad.map(order))
    this.drops = []
    this.walls = []
    this.items = []
    this.fx = []
    this.broken = new Uint8Array(fragile.length) // Windows and lights shot out in this match
    this.mask = ''
    this.score = [0, 0]
    this.elapsed = -3
    this.ticks = 0
    this.winner = null
    this.uid = 0
    this.load(0)
    this.load(1)
  }
  load(t, kit) {
    const squad = this.squads[t]
    const members = squad.length ? roster(kit?.squad) : []
    // Anyone may bring their own look to a match in progress, but weapons are locked once it starts.
    Object.assign(this.units[t], looks(kit?.looks)[t])
    squad.forEach((p, slot) => {
      const { style, tone } = members[slot]
      Object.assign(p, { style, tone })
    })
    if (this.ticks) return
    this.equip(this.units[t], kit)
    squad.forEach((p, slot) => {
      const { weapon, mod } = members[slot]
      p.mod = mod
      p.first = p.weapon = weapon
      p.ammo = kits.map((k, i) => (i === weapon ? k.mag : 0))
      p.reserve = starterAmmo.map((n, i) => (i === weapon ? n : 0))
    })
  }
  equip(p, kit) {
    const next = loadout(kit)
    p.first = p.weapon = next.weapon
    p.mod = next.mod
    p.gear = next.gear
    p.reload = 0
  }
  trace(...ray) {
    return sweep(this.walls, ...ray)
  }
  // Nothing solid between two points, unbroken windows included.
  open(...ray) {
    return this.trace(...ray, 1) === 1 && !pierce(...ray, 1, this.broken).length
  }
  // What someone can walk into besides the map itself: barriers and any glass within a stride.
  obstacles(p) {
    const glass = glazing(p.x, p.z, this.broken)
    return glass.length ? [...this.walls, ...glass] : this.walls
  }
  smash(id, { x, y, z }, [dx, dy, dz]) {
    if (this.broken[id]) return
    this.broken[id] = 1
    this.mask = pack(this.broken)
    this.fx.push({ type: 'shatter', id, x, y, z, dx, dy, dz })
  }
  // A blast takes out the glass and lights around it, except behind walls.
  rattle({ x, y, z }, reach) {
    for (const o of fragile) {
      if (this.broken[o.id]) continue
      const d = [o.x - x, clamp(y, Math.min(o.base + 0.2, o.h), Math.max(o.h - 0.2, o.base)) - y, o.z - z],
        len = Math.hypot(...d),
        near = Math.max(0, 1 - 0.3 / len)
      if (len > reach || this.trace(x, y, z, ...d.map((n) => n * near), 1) < 1) continue
      this.smash(
        o.id,
        { x, y, z },
        d.map((n) => (n / (len || 1)) * (12 - len)),
      )
    }
  }
  crash(p) {
    if (!p.crash) return
    for (const id of p.crash)
      this.smash(id, { x: p.x, y: p.y + 1.1, z: p.z }, [p.vx + p.pushX, p.vy, p.vz + p.pushZ])
    p.crash = null
  }
  terminal(p) {
    if (p.dead || p.car >= 0) return
    return this.zones.find(
      (z) =>
        sameLevel(p, z) &&
        distance(p, z) <= REACH &&
        this.trace(p.x, (z.y ?? 0) + 1.75, p.z, z.x - p.x, 0, z.z - p.z, 1) === 1,
    )
  }
  supply(p) {
    if (p.supply > 0 || this.terminal(p)?.owner !== p.team) return false
    let changed = false
    for (const [i, n] of starterAmmo.entries()) {
      if (p.bot && i !== p.first) continue
      if (p.reserve[i] >= n && p.ammo[i] >= kits[i].mag) continue
      p.ammo[i] = Math.max(p.ammo[i], kits[i].mag)
      p.reserve[i] = Math.max(n, p.reserve[i])
      changed = true
    }
    if (!changed) return false
    p.supply = SUPPLY
    this.fx.push({ type: 'supplied', id: p.id })
    return true
  }
  nearDrop(p, box, radius) {
    const dy = (box.y ?? 0.15) - 0.15 - p.y
    return (
      Math.abs(dy) < 1.8 &&
      distance(p, box) <= radius &&
      this.open(p.x, p.y + 1, p.z, box.x - p.x, dy, box.z - p.z)
    )
  }
  loot(p) {
    if (p.car >= 0) return
    for (const box of this.drops) {
      if (!this.nearDrop(p, box, 1.65)) continue
      if (this.ticks <= box.tick + 6) continue
      let count = 0
      for (let i = 0; i < 3; i++) {
        if ((p.bot || p.ai) && i !== p.weapon) continue
        if ((p.bot || p.ai) && p.reserve[i] > starterAmmo[i] * 0.45) continue
        count += box.rounds[i]
        p.reserve[i] += box.rounds[i]
        box.rounds[i] = 0
      }
      if (count) this.fx.push({ type: 'pickup', id: p.id, count })
    }
  }
  input(t, m) {
    const p = this.units[t]
    if (![m.yaw, m.pitch, m.f, m.s].every(Number.isFinite)) return
    p.input = {
      ...facing(m),
      f: clamp(m.f, -1, 1),
      s: clamp(m.s, -1, 1),
      run: !!m.run,
      crouch: !!m.crouch,
      fire: !!m.fire,
      aim: !!m.aim,
      jump: !!m.jump,
      use: !!m.use,
      at: Array.isArray(m.at) && m.at.length === 3 && m.at.every(Number.isFinite) ? m.at : null,
    }
    if (m.fire) p.trigger = true
  }
  command(t, m) {
    const p = this.units[t]
    if (this.winner !== null) return
    if (!p || p.bot || t > 1) return
    if (m.type === 'deploy') {
      if (p.dead && m.death === p.deaths && this.zones.some((z) => z.id === m.zone && canDeploy(z, t)))
        p.deploy = m.zone
      return
    }
    if (m.type === 'order') {
      this.orders[t].forEach((o, i) => {
        if (m.group !== i && m.group !== SQUAD) return
        const u = this.squads[t][i]
        if (['follow', 'auto', 'hunt', 'attack', 'defend'].includes(m.mode)) {
          o.mode = m.mode
          o.points = []
          if (m.mode === 'defend' || m.mode === 'attack') {
            const z = this.zones.find((z) => m.zone === z.id)
            const def = m.mode === 'defend'
            const goal =
              z ||
              this.closest(
                u,
                this.zones.filter((z) => (z.owner === t) === def),
              )
            if (goal) o.points = [orderPoint(goal)]
          }
        } else if (Number.isFinite(m.x) && Number.isFinite(m.z)) {
          const aim = { x: clamp(m.x, minX + 1, maxX - 1), z: clamp(m.z, minZ + 1, maxZ - 1) }
          // The tactical map shows the upper plan of the commander's current building.
          const room = !p.dead && indoors(p.x, p.z)
          const upstairs = room?.plan?.stairs && p.y >= room.plan.stairs.top && indoors(aim.x, aim.z) === room
          // In a building that is open on every floor it shows whichever one they are on.
          if (!p.dead && storeyAt(p) >= 0) aim.y = p.y
          else if (this.zones.length === 1) aim.y = this.zones[0].y
          const goal =
            this.zones.find((z) => sameLevel(aim, z) && distance(aim, z) < REACH) ||
            walkable(aim, upstairs ? p : aim)
          if (!m.queue || o.mode !== 'move') o.points = []
          o.mode = 'move'
          if (o.points.length < 5) o.points.push(orderPoint(goal))
        }
        u.nav = 0
      })
      return
    }
    if (p.dead || this.elapsed < 0) return
    if (m.type === 'supply') {
      if (!this.supply(p) && !p.supply && this.terminal(p)?.owner === p.team)
        this.fx.push({ type: 'full', id: p.id })
      return
    }
    if (m.type === 'equip') {
      if (this.terminal(p)?.owner === p.team) {
        this.equip(p, m.kit)
        p.cd = Math.max(p.cd, 0.3)
        this.fx.push({ type: 'equipped', id: p.id })
      }
      return
    }
    if (m.type === 'car') {
      if (p.car >= 0) this.exit(p)
      else if (!p.rooted) {
        const c = this.closest(
          p,
          this.cars.filter((c) => this.boardable(p, c, 5)),
        )
        if (c) this.board(p, c)
      }
      return
    }
    if (m.type === 'seat') {
      this.changeSeat(p)
      return
    }
    if (atWheel(p)) return
    if (m.type === 'weapon' && [0, 1, 2].includes(m.id) && m.id !== p.weapon) {
      p.weapon = m.id
      p.reload = p.spray = 0
      p.cd = Math.max(0.25, p.cd)
    }
    if (m.type === 'reload') this.reload(p)
    if (m.type === 'item') {
      // Throw along the arc they let go on, not where they were looking a tick ago.
      if (Number.isFinite(m.yaw) && Number.isFinite(m.pitch)) Object.assign(p, facing(m))
      deploy(this, p, m.id)
    }
  }
  // Whoever is aboard decides which team a vehicle belongs to. An empty one is fair game.
  side(c) {
    return this.units[c.seats.find((id) => id >= 0)]?.team ?? -1
  }
  boardable(p, c, reach) {
    return (
      p.y <= 1.2 &&
      !c.wreck &&
      c.hp > rideOf(c.id).burn &&
      c.seats.includes(-1) &&
      [-1, p.team].includes(this.side(c)) &&
      distance(c, p) < reach &&
      this.open(p.x, 1 + p.y, p.z, c.x - p.x, -p.y, c.z - p.z)
    )
  }
  board(p, c) {
    const seat = c.seats.indexOf(-1)
    c.seats[seat] = p.id
    Object.assign(p, {
      car: c.id,
      seat,
      y: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ground: true,
      reload: 0,
      shield: 0,
      bail: 0,
    })
    Object.assign(p, { crouch: false, capturing: false, resupplying: false, pushX: 0, pushZ: 0 })
    p.input.yaw = p.yaw
    this.sit(p, c)
  }
  sit(p, c) {
    const seat = rideOf(c.id).seats[p.seat]
    Object.assign(p, cartPoint(c, seat.x, seat.z))
    p.speed = Math.abs(c.speed)
    if (p.seat) return
    c.last = p.id
    if (!atWheel(p)) return
    p.yaw = p.input.yaw = c.yaw
    p.pitch = p.input.pitch = 0
  }
  // Step to the next seat, trading places with a teammate if it is taken.
  changeSeat(p) {
    const c = this.cars[p.car]
    if (!(c?.seats.length > 1)) return
    const from = p.seat
    for (let i = 1; i < c.seats.length; i++) {
      const to = (from + i) % c.seats.length,
        other = this.units[c.seats[to]]
      if (other && !other.bot) continue
      c.seats[from] = other ? other.id : -1
      c.seats[to] = p.id
      if (other) {
        other.seat = from
        this.sit(other, c)
      }
      p.seat = to
      this.sit(p, c)
      break
    }
    p.reload = 0
    p.cd = Math.max(p.cd, 0.3)
  }
  exit(p) {
    const c = this.cars[p.car],
      ride = rideOf(c.id),
      seat = ride.seats[p.seat],
      side = Math.sign(seat.x) || -1
    // Step off beside the seat, then try the far side and further around the vehicle.
    const spots = []
    for (const out of [ride.w + 0.6, ride.w + 1.38])
      for (const k of [side, -side])
        for (const along of [seat.z, 0, 1.6, -1.6]) spots.push(cartPoint(c, k * out, along))
    for (let i = 0; i < 16; i++)
      spots.push({
        x: c.x + Math.cos(c.yaw + (i * Math.PI) / 8) * 3,
        z: c.z + Math.sin(c.yaw + (i * Math.PI) / 8) * 3,
      })
    const spot = spots.find(
      ({ x, z }) =>
        free(x, z, 0.46, 0, this.walls) &&
        !this.cars.some((o) => {
          const at = cartSpace(o, { x, z }),
            { w, l } = rideOf(o.id)
          return Math.abs(at.x) < w + 0.46 && Math.abs(at.z) < l + 0.46
        }) &&
        this.open(c.x, 1, c.z, x - c.x, 0, z - c.z),
    )
    if (spot) Object.assign(p, spot)
    c.seats[p.seat] = -1
    Object.assign(p, { car: -1, seat: -1, y: 0, vx: 0, vy: 0, vz: 0, speed: 0, ground: true, nav: 0 })
  }
  reload(p) {
    const k = kits[p.weapon]
    if (!p.reload && p.ammo[p.weapon] < k.mag && p.reserve[p.weapon] > 0) {
      p.reload = k.reload * (p.ammo[p.weapon] ? 0.8 : 1)
      p.reloadTotal = p.reload
      this.fx.push({ type: 'reload', id: p.id })
    }
  }
  damage(p, amount, by, how, head = false) {
    if (p.dead || p.shield > 0 || p.team === by.team) return
    p.hp = Math.max(0, p.hp - amount)
    p.heal = 6
    if (!p.hp) {
      if (p.car >= 0) this.exit(p)
      p.dead = p.bot ? 6 : REDEPLOY
      p.deploy = null
      const rounds = p.ammo.map((n, i) => n + p.reserve[i])
      if (rounds.some(Boolean)) {
        // Combine overlapping boxes, keeping every round and never merging across walls.
        const drop = this.drops.find((b) => this.nearDrop(p, b, 1.48))
        if (drop) drop.rounds = drop.rounds.map((n, i) => n + rounds[i])
        else
          this.drops.push({ id: ++this.uid, x: p.x, z: p.z, y: groundAt(p) + 0.15, rounds, tick: this.ticks })
      }
      p.ammo.fill(0)
      p.reserve.fill(0)
      p.reload = 0
      p.trigger = false
      p.capturing = false
      p.deaths++
      by.kills++
    }
    this.fx.push({ type: 'damage', id: p.id, by: by.id, kill: !!p.dead, how, head, x: p.x, y: p.y, z: p.z })
  }
  shoot(p) {
    const k = kits[p.weapon],
      b = p.bot || p.ai
    if (p.cd > 0 || p.reload || atWheel(p)) return
    if (p.ammo[p.weapon] <= 0) {
      this.reload(p)
      return
    }
    p.shield = 0
    p.ammo[p.weapon]--
    p.cd = b ? ([0.29, 1.44, 0.34][p.weapon] + Math.random() * 0.12) * (p.cycle ?? 1) : k.delay
    let across, up
    if (b) {
      const prey = this.cars[p.target?.car],
        error =
          ([0.052, 0.021, 0.043][p.weapon] + Math.random() * 0.016) *
          (p.mod === 2 ? 0.78 : p.mod === 0 && p.speed > 1 ? 0.72 : 1) *
          (p.scatter ?? 1) *
          (prey ? 1 + Math.abs(prey.speed) * rideOf(prey.id).elude : 1)
      across = (Math.random() - 0.5) * error
      up = (Math.random() - 0.5) * error
    } else {
      // Anywhere inside the crosshair, and more often near the middle of it.
      const off = Math.random() * cone(p, p.input.aim),
        turn = Math.random() * 2 * Math.PI
      across = Math.cos(turn) * off
      up = Math.sin(turn) * off
    }
    const yaw = p.yaw + p.veer + across,
      pitch = p.pitch + p.kick + rise(k) + up
    const dx = Math.sin(yaw) * Math.cos(pitch),
      dz = -Math.cos(yaw) * Math.cos(pitch),
      dy = Math.sin(pitch)
    const y = viewY(p) - MUZZLE,
      at = (d) => ({ x: p.x + dx * d, y: y + dy * d - sag(k, d), z: p.z + dz * d })
    let { hit, car } = this.fly(p, k, at),
      target = null,
      head = false
    for (const u of this.units) {
      if (u.dead || u.team === p.team) continue
      const x = u.x - p.x,
        z = u.z - p.z,
        len = (x * dx + z * dz) / (dx * dx + dz * dz)
      if (len < 0 || len > hit) continue
      const height = at(len).y - viewY(u),
        width = Math.hypot(x - len * dx, z - len * dz),
        low = u.car >= 0 ? -rideOf(u.car).legs : u.y - viewY(u)
      if (height < 0.28 && height > low && width < (height > -0.19 ? 0.265 : 0.43)) {
        target = u
        hit = len
        head = height > -0.19
      }
    }
    // Glass and lights break along the way without slowing the round.
    for (const { far, step, ray } of legs(at, hit))
      for (const { id, t } of pierce(...ray, 1, this.broken))
        this.smash(id, at(far + step * t), [dx * 9, dy * 9, dz * 9])
    // The frame soaks up whatever a rider is spared, so a cart under fire always wears down.
    const power = (b ? [14, 44, 20][p.weapon] * (p.power ?? 1) : k.damage) * strength(k, hit),
      blast = p.mod === EXPLOSIVE && hit < k.range ? power * impact.blast : 0,
      guard = target?.car >= 0 ? rideOf(target.car).guard : 1,
      struck = target ? this.cars[target.car] : car
    const dented = !!struck && this.dent(struck, (power + blast) * (target ? 1 - guard : 1), p)
    const shot = {
      type: 'shot',
      id: p.id,
      ...at(hit),
      wall: !target && hit < k.range,
      car: dented ? struck.id : undefined,
      mod: p.mod,
      burst: !!blast,
    }
    this.fx.push(shot)
    if (target) {
      this.damage(target, Math.ceil((power * (head ? 1.85 : 1) + blast) * guard), p, k.name, head)
      shot.shove = strike(p, target, dx, dz, power)
    }
    if (blast) {
      // Set it off just short of the surface, so the wall it hit shields whoever is behind it.
      burst(this, p, at(Math.max(0, hit - 0.1)), blast, target)
    }
    if (!b) recoil(p, p.input.aim)
  }
  // Follow a round down its falling path to the first wall, shield bubble or enemy cart in the way.
  fly(p, k, at) {
    for (const { far, step, ray } of legs(at, k.range)) {
      const { t, car } = this.panels(p, ...ray, shieldHit(this.items, ...ray, this.trace(...ray, 1)))
      if (t < 1) return { hit: far + step * t, car }
    }
    return { hit: k.range, car: null }
  }
  // Vehicles carrying the shooter's own team never stop their shots.
  panels(p, ...ray) {
    return carHit(
      this.cars.filter((c) => this.side(c) !== p.team),
      ...ray,
    )
  }
  dent(c, amount, by) {
    if (c.wreck || this.side(c) === by.team) return false
    c.hp = Math.max(0, c.hp - amount)
    c.foe = by.id
    if (!c.hp) this.explode(c)
    return true
  }
  explode(c) {
    const by = this.units[c.foe],
      { name, wreck, blast } = rideOf(c.id),
      how = name + ' blast'
    c.hp = 0
    c.wreck = wreck
    c.speed *= 0.4
    this.fx.push({ type: 'boom', car: c.id, by: by.id, x: c.x, y: 0.6, z: c.z })
    this.rattle({ x: c.x, y: 1.1, z: c.z }, blast.glass)
    for (const id of c.seats)
      if (id >= 0) {
        this.units[id].shield = 0
        this.damage(this.units[id], 999, by, how)
      }
    const reach = (p) => {
      const height = p.y ?? 0
      const d = Math.hypot(p.x - c.x, height, p.z - c.z)
      return d < blast.reach && this.trace(c.x, 1.1, c.z, p.x - c.x, height, p.z - c.z, 1) === 1
        ? 1 - d / (blast.reach + 1)
        : 0
    }
    for (const u of this.units) {
      const k = u.dead || u.car >= 0 ? 0 : reach(u)
      if (!k) continue
      const d = distance(c, u) || 1
      u.pushX = ((u.x - c.x) * blast.push * k) / d
      u.pushZ = ((u.z - c.z) * blast.push * k) / d
      u.vy = Math.max(u.vy, blast.lift * k)
      u.ground = false
      this.damage(u, Math.ceil(blast.harm * k), by, how)
    }
    for (const o of this.cars) if (o !== c && reach(o)) this.dent(o, blast.dent * reach(o), by)
  }
  smoke(a, b) {
    for (const s of this.items) {
      if (!s.active || s.kind !== 0) continue
      const x = b.x - a.x,
        z = b.z - a.z,
        u = clamp(((s.x - a.x) * x + (s.z - a.z) * z) / (x * x + z * z || 1), 0, 1)
      if (
        Math.abs((a.y || 0) + ((b.y || 0) - (a.y || 0)) * u - s.y) < 3 &&
        Math.hypot(s.x - a.x - x * u, s.z - a.z - z * u) < area[0]
      )
        return true
    }
    return false
  }
  closest(p, choices) {
    return choices.reduce((a, b) => (!a || distance(b, p) < distance(a, p) ? b : a), null)
  }
  autoGoal(p) {
    const home = this.zones[p.team ? 4 : 0]
    if (p.slot === 0 && (home.owner !== p.team || home.contested || home.user >= 0)) return home
    const priority = p.team ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4]
    const pref = this.zones[priority[p.slot === 1 || p.slot === 3 ? 2 : 1]]
    if (pref.owner !== p.team || pref.contested) return pref
    return (
      this.closest(
        p,
        this.zones.filter((z) => z.owner !== p.team || z.contested),
      ) || pref
    )
  }
  foes(p) {
    return this.units.filter((u) => u.team !== p.team && !u.dead)
  }
  // Pick the closest rival in range with a clear line of fire.
  spot(p) {
    p.think -= dt
    if (p.think <= 0) {
      p.think = 0.14 + Math.random() * 0.13
      let best = [54, 100, 32][p.weapon]
      p.target = null
      for (const q of this.foes(p)) {
        const len = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
        if (len > best || q.shield > 0 || (p.mod !== 1 && this.smoke(p, q))) continue
        const ray = [p.x, viewY(p) - 0.07, p.z, q.x - p.x, viewY(q) - viewY(p) - 0.2, q.z - p.z, 1]
        if (this.trace(...ray) < 1 || this.panels(p, ...ray).car || shieldHit(this.items, ...ray) < 1)
          continue
        best = len
        p.target = q
      }
    }
    const stock = p.ammo[p.weapon] + p.reserve[p.weapon]
    return p.target && !p.target.dead && p.flash < 0.4 && stock ? p.target : null
  }
  // Aim at a rival's chest, and over it by however far the round will sink on the way.
  face(p, enemy) {
    const k = kits[p.weapon],
      far = distance(p, enemy)
    p.yaw = Math.atan2(enemy.x - p.x, p.z - enemy.z)
    p.pitch = Math.atan2(viewY(enemy) - viewY(p) - 0.2 + sag(k, far), far) - rise(k)
  }
  // Teammates ride along with their commander, cover the cart, and get out when the trip is over.
  passenger(p) {
    const c = this.cars[p.car],
      lead = this.units[p.team],
      driver = this.units[c.seats[0]],
      o = this.orders[p.team][p.slot] || { mode: 'auto', points: [] }
    if (!p.ammo[p.weapon]) this.reload(p)
    const enemy = p.seat ? this.spot(p) : null
    if (enemy) {
      this.face(p, enemy)
      this.shoot(p)
    } else if (p.seat) {
      // Nothing to shoot at: watch the open side of the cart.
      p.yaw =
        c.yaw + Math.sin(this.elapsed * 0.7 + p.id) * 0.4 + Math.sign(rideOf(c.id).seats[p.seat].x) * 0.7
      p.pitch = 0
    }
    if (o.points.length > 1 && distance(c, o.points[0]) < 9) o.points.shift()
    if (c.hp <= rideOf(c.id).burn) p.bail += dt
    const escorting = p.bot && lead.car === c.id
    // Any order but Follow means "drop me off", unless the driver has the same destination and is still on the way.
    const plan = driver?.bot && this.orders[p.team][driver.slot].points[0]
    const shared = plan && o.points[0] && distance(plan, o.points[0]) < 4 && !this.arrived(c, plan)
    const done = p.seat > 0 && o.mode !== 'follow' && !shared
    if (p.bail > 0.5 + p.slot * 0.3 || (Math.abs(c.speed) < 4 && (!escorting || done))) this.exit(p)
  }
  arrived(c, goal, reach = 7.5) {
    return distance(c, goal) < reach || distance(c, curb(goal)) < 3
  }
  // Swing wide of a parked cart or wreck in the lane ahead.
  detour(c) {
    for (const o of this.cars) {
      const at = cartSpace(c, o)
      if (o === c || at.z < 0 || at.z > 11 || Math.abs(at.x) > 3.1) continue
      if (distance(c, o) > distance(c, c.mark) + 3) continue
      const side = at.x > 0 ? -1 : 1
      const pass = [side, -side]
        .map((k) => cartPoint(c, at.x + k * 3.8, at.z))
        .find((p) => free(p.x, p.z, 1.3, 0, this.walls))
      if (pass) return pass
    }
  }
  // With the commander in a passenger seat, the driver heads for its own order or the nearest open terminal.
  chauffeur(p, c) {
    if (!p.bot || this.units[p.team].car !== c.id || c.hp <= rideOf(c.id).burn) return brake
    const o = this.orders[p.team][p.slot],
      hunting = o.mode === 'hunt'
    const goal = hunting
      ? this.closest(c, this.foes(p))
      : o.points[0] ||
        this.closest(
          c,
          this.zones.filter((z) => z.owner !== p.team || z.contested),
        )
    if (!goal || this.arrived(c, goal, hunting ? 20 : 7.5)) return brake
    const stop = curb(goal)
    c.nav -= dt
    if (c.nav <= 0 || !c.mark) {
      c.mark = route(c, stop)
      c.nav = 0.25
    }
    const mark = this.detour(c) || c.mark
    const error = wrap(Math.atan2(mark.x - c.x, c.z - mark.z) - c.yaw),
      sharp = Math.abs(error)
    // Blocked for a moment: back out with the wheel turned the other way.
    c.stuck = c.stuck < 0 ? Math.min(0, c.stuck + dt) : Math.abs(c.speed) < 1 ? c.stuck + dt : 0
    if (c.stuck > 0.9) c.stuck = -1.2
    if (c.stuck < 0) return { f: -0.7, s: -Math.sign(error) }
    const pace = Math.min(sharp > 1 ? 5 : sharp > 0.4 ? 8 : 14, 3 + distance(c, stop) * 0.7)
    return {
      f: c.speed < pace ? 1 : c.speed > pace + 2 ? -0.7 : 0,
      s: clamp(error * 2.4, -1, 1),
    }
  }
  // Bots walk around the ends of a parked Veo. Returns the next corner on the shortest way past, or the mark itself.
  around(p, mark) {
    const near = this.cars.filter((c) => p.y < 1 && distance(c, p) < 6 && passes(c, p))
    // Only a Veo in the way starts a detour. Once on one, they carry on until nothing at all is in their way.
    const blocks = (c) => (p.detour || rideOf(c.id) === veo) && !passes(c, p, mark)
    if (!near.some(blocks) && (!p.detour || clear(p, mark))) return mark
    const open = (a, b, all = near) => all.every((c) => passes(c, a, b)) && clear(a, b)
    if (p.past && open(p, p.past)) return p.past
    const corners = near
      .flatMap((c) => {
        const x = rideOf(c.id).w + 0.62,
          z = rideOf(c.id).l + 0.62
        return [cartPoint(c, x, z), cartPoint(c, x, -z), cartPoint(c, -x, z), cartPoint(c, -x, -z)]
      })
      .filter((q) => near.every((c) => passes(c, q)) && free(q.x, q.z, 0.46, 0, this.walls))
    // Without a way on from a mark that is covered, getting as close to it as they can has to do.
    const onward = p.past ? corners.filter((q) => open(q, p.past)) : [],
      goal = onward.length ? p.past : mark,
      beside = p.past ? near.filter((c) => passes(c, mark)) : near,
      ends = onward.length ? onward : corners.filter((q) => open(q, mark, beside))
    // How far each corner is from the goal, by way of the others if it has to be.
    for (const q of corners) q.left = ends.includes(q) ? distance(q, goal) : Infinity
    for (let k = 0; k < 4; k++)
      for (const a of corners)
        for (const b of corners) {
          const left = distance(a, b) + b.left
          if (left < a.left && open(a, b)) a.left = left
        }
    let next = mark,
      least = Infinity
    for (const q of corners) {
      // Count what is left slightly dearer, so someone standing on a corner makes for the one after it.
      const long = distance(p, q) + 1.01 * q.left
      if (long >= least || !open(p, q)) continue
      least = long
      next = q
    }
    return next
  }
  robot(p) {
    const o = this.orders[p.team][p.slot] || { mode: 'auto', points: [] }
    const range = (q) => Math.hypot(q.x - p.x, (q.y ?? 0) - p.y, q.z - p.z)
    const weapon = p.weapon
    const stock = p.ammo[weapon] + p.reserve[weapon]
    if (stock && !p.ammo[weapon]) this.reload(p)
    const friendly = this.zones.filter((z) => z.owner === p.team)
    const supplyPoint = this.closest(p, friendly)
    const box = this.closest(
      p,
      this.drops.filter((b) => b.rounds[weapon] > 0),
    )
    let refill = null
    if (stock <= Math.ceil(kits[weapon].mag * 0.45)) {
      if (!stock || !p.target) {
        if (supplyPoint && (!p.supply || !stock)) refill = supplyPoint
        if (box && (!refill || p.supply || range(box) < range(refill))) refill = box
      }
    }
    p.resupplying = !!refill
    if (refill === supplyPoint && refill && range(refill) < REACH) this.supply(p)
    // A console's center is solid. Reaching its interaction area completes a queued stop.
    const stop = o.points[0]
    const atTerminal = o.points.length > 1 && this.terminal(p)
    if (o.points.length > 1 && (range(stop) < 1.6 || (atTerminal && distance(atTerminal, stop) < 0.3))) {
      o.points.shift()
      p.nav = 0
    }
    let goal = o.points[0]
    if (o.mode === 'follow') goal = this.units[p.team]
    // Following a commander who has a seat to spare means climbing in.
    const lift = o.mode === 'follow' && this.cars[goal.car]
    const boarding = lift && lift.seats.includes(-1) && lift.hp > rideOf(lift.id).burn
    if (boarding && Math.abs(lift.speed) < 3 && !p.rooted && this.boardable(p, lift, 3.2)) {
      this.board(p, lift)
      return
    }
    if (o.mode === 'hunt') goal = this.closest(p, this.foes(p))
    if (!goal) goal = this.autoGoal(p)
    if (refill) goal = refill
    if (!stock && !supplyPoint && !box) goal = this.closest(p, this.zones)
    const zone = this.zones.find((z) => sameLevel(goal, z) && distance(goal, z) < 0.3)
    const seize = zone && zone.owner !== p.team && o.mode !== 'defend' && !refill && o.points.length <= 1
    p.nav -= dt
    const enemy = this.spot(p)
    p.capturing = !!seize && this.terminal(p) === zone && !enemy && !p.flash
    if (p.nav <= 0 || (p.mark?.turn && distance(p, p.mark) < 0.35)) {
      let end = zone ? walkable(zone) : goal
      if (!refill && !seize && (o.mode === 'follow' || o.mode === 'defend' || (zone && o.mode !== 'move'))) {
        const a = p.slot * 2.4,
          r = boarding ? 1.7 : o.mode === 'follow' ? 3.5 : weapon === 1 ? 7 : 3.9
        end = walkable({ x: goal.x + Math.sin(a) * r, z: goal.z + Math.cos(a) * r }, goal)
      }
      p.mark = range(end) < 0.83 ? null : waypoint(p, end)
      p.nav = 0.18 + Math.random() * 0.1
      // Someone may have left a Veo right on it. Then all that matters is what comes after it.
      const covers = (c) => rideOf(c.id) === veo && distance(c, p) < 6 && !passes(c, p.mark)
      p.past = p.mark && this.cars.some(covers) ? waypoint(p.mark, end) : null
    }
    const push =
      p.press ||
      refill ||
      !enemy ||
      o.mode === 'move' ||
      range(enemy) < 2 ||
      range(enemy) > [16, 48, 6][weapon]
    let dx = 0,
      dz = 0
    if (p.mark && push && !p.capturing && !(zone && o.mode === 'move' && range(goal) < 1.53)) {
      const mark = this.around(p, p.mark),
        len = Math.max(0.18, distance(p, mark))
      // Keep the same waypoint until they are past, or they would keep changing their mind about which way to go.
      p.detour = mark === p.mark ? 0 : p.detour + dt
      if (p.detour > 0 && p.detour < 3) p.nav = Math.max(p.nav, 2 * dt)
      dx = (mark.x - p.x) / len
      dz = (mark.z - p.z) / len
    }
    if (enemy) {
      this.face(p, enemy)
      if (!push && o.mode !== 'defend') {
        const s = Math.sin(this.elapsed * 1.8 + p.id) * (weapon === 1 ? 0.12 : 0.42)
        dx += Math.cos(p.yaw) * s
        dz += Math.sin(p.yaw) * s
      }
      this.shoot(p)
    } else if (dx || dz) p.yaw = Math.atan2(dx, -dz)
    for (const u of this.units) {
      if (u === p || u.dead) continue
      if (range(u) < 1.24) {
        dx += (p.x - u.x) * 0.72
        dz += (p.z - u.z) * 0.72
      }
    }
    const len = Math.hypot(dx, dz)
    p.speed =
      (p.rooted || p.capturing ? 0 : p.flash > 0.4 ? 0.5 : p.slow ? 1.7 : [5.6, 4.82, 6.4][weapon]) *
      Math.min(len, 1) *
      (p.pace ?? 1)
    const pace = (p.speed * dt) / (len || 1),
      near = this.obstacles(p)
    const x = p.x,
      z = p.z
    move(p, dx * pace, dz * pace, 0.46, near)
    if (p.speed && distance(p, { x, z }) < 0.01 && near.length) move(p, -dz * pace, dx * pace, 0.46, near)
    if (p.y !== ground(p.x, p.z) || p.vy) stepFoot(p, { ...blank(), yaw: p.yaw }, dt, near)
  }
  roll(c) {
    const { name, burn, fuse, fade, w, l, drive, ram } = rideOf(c.id)
    if (c.wreck) {
      // Hold the replacement back while another vehicle is parked on its pad.
      const pad = freshCar(c.id),
        blocked = this.cars.some((o) => o !== c && cartsTouch(o, pad))
      c.wreck = blocked && c.wreck < fade ? fade : Math.max(0, c.wreck - dt)
      if (!c.wreck) Object.assign(c, pad)
    } else if (c.hp <= burn) {
      c.hp -= (dt * burn) / fuse
      if (c.hp <= 0) this.explode(c)
    }
    // If the wheel is free, a teammate already aboard slides over to it.
    const relief = this.units[c.seats[0]] ? null : this.units.find((u) => u.bot && u.car === c.id)
    if (relief) {
      c.seats[relief.seat] = -1
      c.seats[0] = relief.id
      relief.seat = 0
    }
    const p = this.units[c.seats[0]]
    const i = !p ? idle : p.bot || p.ai ? this.chauffeur(p, c) : p.input
    c.turn = i.s + (c.turn - i.s) * drive.lag
    const slow = c.wreck ? 2.4 : i.jump ? drive.brake : i.f ? drive.drag : drive.coast
    c.speed = clamp((c.speed + i.f * dt * drive.pull) * Math.exp(-dt * slow), -drive.back, drive.top)
    if (!i.f && Math.abs(c.speed) < 0.05) c.speed = 0
    if (c.speed) this.steer(c)
    for (const id of c.seats) if (id >= 0) this.sit(this.units[id], c)
    const by = this.units[c.last]
    if (c.wreck || !by || Math.abs(c.speed) <= 9) return
    for (const u of this.units) {
      if (u.team === by.team || u.dead || u.car >= 0 || u.y >= 2.2) continue
      const at = cartSpace(c, u)
      if (Math.abs(at.x) > w + 0.4 || Math.abs(at.z) > l + 0.6) continue
      this.damage(u, Math.round(Math.abs(c.speed) * ram), by, name)
      c.speed *= 0.25
    }
  }
  // Swing the nose around the rear axle. If the turn is blocked, carry on straight before bouncing off.
  steer(c) {
    const ride = rideOf(c.id),
      { axle } = ride.drive,
      turn = c.yaw + dt * c.turn * ride.drive.turn * clamp(c.speed / 6, -1, 1),
      rear = cartPoint(c, 0, axle)
    for (const yaw of [turn, c.yaw]) {
      const next = { ...cartPoint({ ...rear, yaw }, 0, dt * c.speed - axle), yaw, id: c.id }
      if (!cartFits(next.x, next.z, yaw, this.walls, ride)) continue
      const jam = (o) => cartsTouch(next, o) && (!cartsTouch(c, o) || distance(next, o) < distance(c, o))
      if (this.cars.some((o) => o !== c && jam(o))) continue
      Object.assign(c, next)
      return
    }
    c.speed *= -0.24
  }
  // A Veo's camera hangs behind its rider, so their crosshair marks a point in the world and not a direction. Turn
  // toward it from wherever the bike has carried them since.
  sight(p) {
    const { yaw, pitch, at } = p.input
    p.yaw = yaw
    p.pitch = pitch
    if (!at || !onVeo(p)) return
    const x = at[0] - p.x,
      z = at[2] - p.z
    Object.assign(
      p,
      facing({ yaw: Math.atan2(x, -z), pitch: Math.atan2(at[1] - viewY(p), Math.hypot(x, z)) }),
    )
  }
  capture() {
    for (const z of this.zones) {
      const here = this.units.filter((u) => this.terminal(u) === z)
      z.contested = here.some((p) => p.team === 0) && here.some((p) => p.team === 1)
      const users = here.filter((p) => p.team !== z.owner && p.capturing)
      const user = z.contested
        ? null
        : users.find((p) => p.id === z.user) || users.find((p) => !p.bot) || users[0]
      if (!user || z.user !== user.id) z.progress = 0
      z.user = user?.id ?? -1
      if (user && ++z.progress >= HOLD * 30) {
        z.owner = user.team
        user.caps++
        z.user = -1
        z.progress = 0
        this.fx.push({ type: 'capture', team: user.team, zone: z.id })
      }
      // Holding the key keeps the owners from returning here, even while a defender contests the ring.
      z.siege = here.some((p) => p.team !== z.owner && p.capturing)
      if (z.owner >= 0 && this.ticks % 30 === 0) this.score[z.owner]++
    }
    const out = [0, 1].map(
      (t) => !this.zones.some((z) => z.owner === t) && !this.units.some((p) => p.team === t && !p.dead),
    )
    if (out[0] || out[1]) this.winner = out[0] === out[1] ? -1 : Number(out[0])
    else if (Math.max(...this.score) >= LIMIT || this.elapsed >= DURATION)
      this.winner = this.score[0] === this.score[1] ? -1 : Number(this.score[1] > this.score[0])
  }
  tick(humans = [true, true]) {
    if (this.winner !== null) return
    this.elapsed += dt
    if (this.elapsed < 0) return
    this.ticks++
    for (const p of this.units) {
      p.ai = !p.bot && !humans[p.team]
      p.capturing = false
      for (const k of ['supply', 'cd', 'heal', 'shield', 'slow', 'flash', 'jam', 'rooted', 'reveal'])
        p[k] = p[k] <= dt + 1e-6 ? 0 : p[k] - dt
      for (const a of [p.cool, p.timers])
        for (let j = 0; j < a.length; j++) a[j] = a[j] <= dt + 1e-6 ? 0 : a[j] - dt
      if (p.dead > 0) {
        p.dead = Math.max(0.001, p.dead - dt)
        continue
      }
      if (!p.role && !p.heal && this.ticks % 3 === 0) p.hp = Math.min(p.hp + 2, p.bot ? 85 : 100)
      if (p.reload) {
        p.reload = Math.max(0, p.reload - dt)
        if (!p.reload) {
          const i = p.weapon,
            n = Math.min(kits[i].mag + Number(p.ammo[i] > 0) - p.ammo[i], p.reserve[i])
          p.ammo[i] += n
          p.reserve[i] -= n
        }
      }
      recover(p, dt)
      knockback(p, this.obstacles(p))
      this.crash(p)
      if (p.car >= 0) {
        if (p.bot || p.ai) this.passenger(p)
        else if (!atWheel(p)) {
          this.sight(p)
          if ((p.input.fire || p.trigger) && p.flash < 3) this.shoot(p)
        }
        p.trigger = false
      } else if (p.bot || p.ai) this.robot(p)
      else {
        const i = p.input
        p.yaw = i.yaw
        p.pitch = i.pitch
        const x = p.x,
          z = p.z
        stepFoot(p, i, dt, this.obstacles(p))
        p.speed = Math.hypot(p.x - x, p.z - z) / dt
        if ((i.fire || p.trigger) && p.flash < 3) this.shoot(p)
        p.capturing = i.use && !i.fire && !p.trigger && !p.reload && p.flash < 0.4 && p.ground
        p.trigger = false
      }
      this.crash(p)
    }
    for (const c of this.cars) this.roll(c)
    for (const p of this.units)
      if (!p.dead) {
        separateCars(p, this.cars, this.walls)
        this.loot(p)
      }
    this.drops = this.drops.filter((b) => b.rounds.some(Boolean))
    updateItems(this)
    this.capture()
    // Resolve ownership first, including captures on the last tick of a countdown.
    if (this.winner === null) this.respawn()
  }
  respawn() {
    for (const p of this.units) {
      if (!p.dead) continue
      const open = this.zones.filter((z) => canDeploy(z, p.team))
      const picked = open.find((z) => z.id === p.deploy)
      if (!picked) p.deploy = null
      if (p.dead > 0.001) continue
      const checkpoint = p.bot || p.ai ? this.closest(p, open) : picked
      if (checkpoint) reset(p, checkpoint)
    }
  }
  state(t) {
    const me = this.units[t]
    return {
      type: 'state',
      time: this.elapsed,
      score: this.score,
      zones: this.zones,
      cars: this.cars.map(({ id, x, z, yaw, speed, turn, hp, wreck, seats }) => ({
        id,
        x,
        z,
        yaw,
        speed,
        turn,
        hp,
        wreck,
        seats,
      })),
      items: this.items,
      drops: this.drops.map(({ id, x, y, z }) => ({ id, x, y, z })),
      terminal: this.terminal(me)?.id,
      broken: this.mask,
      winner: this.winner,
      orders: this.orders[t],
      fx: this.fx,
      me: {
        deploy: me.deploy,
        ammo: me.ammo,
        reserve: me.reserve,
        gear: me.gear,
        first: me.first,
        cool: me.gear.map((id, i) => Math.max(me.cool[i], me.timers[id])),
        supply: me.supply,
        jam: me.jam,
        rooted: me.rooted,

        mod: me.mod,
        reload: me.reload,
        total: me.reloadTotal,
        flash: me.flash,
        slow: me.slow,
        kick: me.kick,
        veer: me.veer,
        climb: me.climb,
        drift: me.drift,
        spray: me.spray,
        rest: me.rest,
        vy: me.vy,
        vx: me.vx,
        vz: me.vz,
        ground: me.ground,
      },
      units: this.units.map((p) => ({
        id: p.id,
        slot: p.slot,
        reveal: p.team !== t && !p.dead ? p.reveal : 0,
        resupplying: p.team === t && p.resupplying,
        rounds: p.team === t ? p.ammo[p.weapon] + p.reserve[p.weapon] : undefined,
        x: p.x,
        y: p.y,
        z: p.z,
        hp: p.hp,
        dead: p.dead,
        yaw: p.yaw,
        pitch: p.pitch,
        team: p.team,
        style: p.style,
        tone: p.tone,
        speed: p.speed,
        crouch: p.crouch,
        car: p.car,
        seat: p.seat,
        // Shows the rider of a Veo bringing their weapon up, for everyone else to see.
        raised: (onVeo(p) && (p.input.aim || p.input.fire || p.reload > 0)) || undefined,
        shield: p.shield,
        weapon: p.weapon,
        kills: p.kills,
        deaths: p.deaths,
        caps: p.caps,
      })),
    }
  }
}
