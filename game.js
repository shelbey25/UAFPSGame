import { SQUAD, HOLD, SUPPLY, REACH, REDEPLOY, gadget, starterAmmo, roster, loadout } from './public/rules.js'
import { deploy, updateItems, shieldHit, knockback } from './equipment.js'
import {
  zones,
  spawns,
  carPads,
  kits,
  clamp,
  free,
  stepFoot,
  groundAt,
  indoors,
  distance,
  rayWall,
  move,
  LIMIT,
  DURATION,
  X,
  Z,
  carCover,
  separateCars,
} from './public/world.js'
import { waypoint, walkable } from './navigation.js'
const dt = 1 / 30
const blank = () => ({ f: 0, s: 0, run: false, aim: false, fire: false, yaw: 0, pitch: 0 })
const viewY = (p) => p.y + (p.car >= 0 ? 1.55 : p.crouch ? 1.06 : 1.67)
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
function reset(p, checkpoint) {
  const start = checkpoint || spawns[p.team],
    yaw = p.team ? -1.53 : 1.64
  // Only commanders get a progressively larger issue. Teammates still collect ammo.
  const bonus = checkpoint && !p.bot ? p.deaths : 0
  const empty = (i) => p.bot && (checkpoint || i !== p.first)
  Object.assign(p, checkpoint ? spawnPoint(start, 2.45) : p.bot ? spawnPoint(start, 7) : start, {
    y: 0,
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
    kick: 0,
    velocity: 0,
    target: null,
    nav: 0,
    mark: null,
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
  }
  reset(p)
  return p
}
const order = () => ({ mode: 'auto', points: [] })
export class Game {
  constructor() {
    this.units = [soldier(0, 0, false, -1), soldier(1, 1, false, -1)]
    for (let t = 0; t < 2; t++)
      for (let i = 0; i < SQUAD; i++) this.units.push(soldier(this.units.length, t, true, i))
    this.zones = zones.map((z, i) => ({
      ...z,
      owner: i === 0 ? 0 : i === 4 ? 1 : -1,
      progress: 0,
      user: -1,
      contested: false,
    }))
    this.cars = carPads.map(([x, z, yaw], id) => ({ x, z, yaw, id, driver: -1, speed: 0 }))
    this.orders = [0, 1].map(() => Array.from({ length: SQUAD }, order))
    this.drops = []
    this.walls = []
    this.items = []
    this.fx = []
    this.score = [0, 0]
    this.elapsed = -3
    this.ticks = 0
    this.winner = null
    this.uid = 0
    this.load(0)
    this.load(1)
  }
  load(t, kit) {
    if (this.ticks) return
    this.equip(this.units[t], kit)
    roster(kit?.squad).forEach(({ weapon, mod }, slot) => {
      const p = this.units[2 + t * SQUAD + slot]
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
  trace(x, y, z, dx, dy, dz, max, pad = 0) {
    const hit = rayWall(x, y, z, dx, dy, dz, max, pad)
    return this.walls.length ? rayWall(x, y, z, dx, dy, dz, hit, pad, this.walls) : hit
  }
  terminal(p) {
    if (p.dead || p.car >= 0 || p.y > 1.2) return
    return this.zones.find(
      (z) => distance(p, z) <= REACH && this.trace(p.x, 1.75, p.z, z.x - p.x, 0, z.z - p.z, 1) === 1,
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
      this.trace(p.x, p.y + 1, p.z, box.x - p.x, dy, box.z - p.z, 1) === 1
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
      yaw: m.yaw % (2 * Math.PI),
      pitch: clamp(m.pitch, -1.45, 1.45),
      f: clamp(m.f, -1, 1),
      s: clamp(m.s, -1, 1),
      run: !!m.run,
      crouch: !!m.crouch,
      fire: !!m.fire,
      aim: !!m.aim,
      jump: !!m.jump,
      use: !!m.use,
    }
    if (m.fire) p.trigger = true
  }
  command(t, m) {
    const p = this.units[t]
    if (this.winner !== null) return
    if (!p || p.bot || t > 1) return
    if (m.type === 'deploy') {
      if (p.dead && m.death === p.deaths && this.zones.some((z) => z.id === m.zone && z.owner === t))
        p.deploy = m.zone
      return
    }
    if (m.type === 'order') {
      this.orders[t].forEach((o, i) => {
        if (m.group !== i && m.group !== SQUAD) return
        const u = this.units[2 + t * SQUAD + i]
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
            if (goal) o.points = [{ x: goal.x, z: goal.z }]
          }
        } else if (Number.isFinite(m.x) && Number.isFinite(m.z)) {
          const aim = { x: clamp(m.x, -X + 1, X - 1), z: clamp(m.z, -Z + 1, Z - 1) }
          // The tactical map shows the upper plan of the commander's current building.
          const room = !p.dead && indoors(p.x, p.z)
          const upstairs = room?.plan?.stairs && p.y >= room.plan.stairs.top && indoors(aim.x, aim.z) === room
          const goal = zones.find((z) => distance(aim, z) < REACH) || walkable(aim, upstairs ? p : aim)
          if (!m.queue || o.mode !== 'move') o.points = []
          o.mode = 'move'
          if (o.points.length < 5) o.points.push(goal.y ? goal : { x: goal.x, z: goal.z })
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
      else {
        const c = this.cars.find((c) => c.driver < 0 && distance(c, p) < 5)
        if (
          c &&
          p.y <= 1.2 &&
          !p.rooted &&
          this.trace(p.x, 1 + p.y, p.z, c.x - p.x, -p.y, c.z - p.z, 1) === 1
        ) {
          c.driver = p.id
          p.car = c.id
          p.yaw = c.yaw
          p.input.yaw = c.yaw
          p.reload = 0
          p.y = 0
          p.vy = 0
          p.shield = 0
        }
      }
      return
    }
    if (p.car >= 0) return
    if (m.type === 'weapon' && [0, 1, 2].includes(m.id) && m.id !== p.weapon) {
      p.weapon = m.id
      p.reload = 0
      p.cd = Math.max(0.25, p.cd)
    }
    if (m.type === 'reload') this.reload(p)
    if (m.type === 'item') deploy(this, p, m.id)
  }
  exit(p) {
    const c = this.cars[p.car]
    for (let i = 0; i < 16; i++) {
      const a = c.yaw + (i * Math.PI) / 8,
        x = c.x + Math.cos(a) * 3,
        z = c.z + Math.sin(a) * 3
      if (
        free(x, z, 0.46, 0, this.walls) &&
        !this.cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 2.6) &&
        this.trace(c.x, 1, c.z, x - c.x, 0, z - c.z, 1) === 1
      ) {
        p.x = x
        p.z = z
        break
      }
    }
    c.driver = -1
    c.speed = 0
    p.car = -1
    p.vx = p.vz = 0
    p.y = 0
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
    if (p.cd > 0 || p.reload || p.car >= 0) return
    if (p.ammo[p.weapon] <= 0) {
      this.reload(p)
      return
    }
    p.shield = 0
    p.ammo[p.weapon]--
    p.cd = b ? [0.29, 1.44, 0.34][p.weapon] + Math.random() * 0.12 : k.delay
    const error = b
      ? ([0.052, 0.021, 0.043][p.weapon] + Math.random() * 0.016) *
        (p.mod === 2 ? 0.78 : p.mod === 0 && p.speed > 1 ? 0.72 : 1)
      : k.spread * (p.input.aim ? 0.08 : p.mod === 0 ? 0.46 : 1) * (p.crouch ? 0.65 : 1) * (1 + p.speed / 10)
    const yaw = p.yaw + (Math.random() - 0.5) * error,
      pitch = p.pitch + p.kick + (Math.random() - 0.5) * error
    const dx = Math.sin(yaw) * Math.cos(pitch),
      dz = -Math.cos(yaw) * Math.cos(pitch),
      dy = Math.sin(pitch)
    const y = viewY(p) - 0.07
    let hit = this.trace(p.x, y, p.z, dx, dy, dz, k.range),
      target = null,
      head = false
    hit = shieldHit(this.items, p.x, y, p.z, dx, dy, dz, hit)
    hit = carCover(this.cars, p.x, y, p.z, dx, dy, dz, hit)
    for (const u of this.units) {
      if (u.dead || u.team === p.team) continue
      const x = u.x - p.x,
        z = u.z - p.z,
        len = (x * dx + z * dz) / (dx * dx + dz * dz)
      if (len < 0 || len > hit) continue
      const height = y + dy * len - viewY(u),
        width = Math.hypot(x - len * dx, z - len * dz)
      if (
        u.car >= 0
          ? width < 1.22 && height > -1.38 && height < 0.6
          : height < 0.28 && height > u.y - viewY(u) && width < (height > -0.19 ? 0.265 : 0.43)
      ) {
        target = u
        hit = len
        head = height > -0.19 && u.car < 0
      }
    }
    this.fx.push({
      type: 'shot',
      id: p.id,
      x: p.x + dx * hit,
      y: y + dy * hit,
      z: p.z + dz * hit,
      wall: !target && hit < k.range,
    })
    if (target)
      this.damage(
        target,
        Math.ceil((b ? [14, 44, 20][p.weapon] : k.damage) * (head ? 1.85 : 1) * (target.car >= 0 ? 0.56 : 1)),
        p,
        k.name,
        head,
      )
    if (!b)
      p.velocity += k.kick * (p.mod === 2 ? 0.56 : 1) * (p.crouch ? 0.8 : 1) * (p.input.aim ? 0.8 : 1) * 32
  }
  smoke(a, b) {
    for (const s of this.items) {
      if (!s.active || s.kind !== 0) continue
      const x = b.x - a.x,
        z = b.z - a.z,
        u = clamp(((s.x - a.x) * x + (s.z - a.z) * z) / (x * x + z * z || 1), 0, 1)
      if (
        Math.abs((a.y || 0) + ((b.y || 0) - (a.y || 0)) * u - s.y) < 3 &&
        Math.hypot(s.x - a.x - x * u, s.z - a.z - z * u) < 6.6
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
    const foes = this.units.filter((u) => u.team !== p.team && !u.dead)
    // A console's center is solid. Reaching its interaction area completes a queued stop.
    const stop = o.points[0]
    const atTerminal = o.points.length > 1 && this.terminal(p)
    if (o.points.length > 1 && (range(stop) < 1.6 || (atTerminal && distance(atTerminal, stop) < 0.3))) {
      o.points.shift()
      p.nav = 0
    }
    let goal = o.points[0]
    if (o.mode === 'follow') goal = this.units[p.team]
    if (o.mode === 'hunt') goal = this.closest(p, foes)
    if (!goal) goal = this.autoGoal(p)
    if (refill) goal = refill
    if (!stock && !supplyPoint && !box) goal = this.closest(p, this.zones)
    const zone = this.zones.find((z) => distance(goal, z) < 0.3)
    const seize = zone && zone.owner !== p.team && o.mode !== 'defend' && !refill && o.points.length <= 1
    p.think -= dt
    p.nav -= dt
    if (p.think <= 0) {
      p.think = 0.14 + Math.random() * 0.13
      let best = [54, 100, 32][weapon]
      p.target = null
      for (const q of foes) {
        const len = range(q)
        if (len > best || q.shield > 0 || (p.mod !== 1 && this.smoke(p, q))) continue
        const ray = [p.x, viewY(p) - 0.07, p.z, q.x - p.x, viewY(q) - viewY(p) - 0.2, q.z - p.z, 1]
        if (this.trace(...ray) < 1 || carCover(this.cars, ...ray) < 1 || shieldHit(this.items, ...ray) < 1)
          continue
        best = len
        p.target = q
      }
    }
    const enemy = p.target && !p.target.dead && p.flash < 0.4 && stock ? p.target : null
    p.capturing = !!seize && this.terminal(p) === zone && !enemy && !p.flash
    if (p.nav <= 0) {
      let end = zone ? walkable(zone) : goal
      if (!refill && !seize && (o.mode === 'follow' || o.mode === 'defend' || (zone && o.mode !== 'move'))) {
        const a = p.slot * 2.4,
          r = o.mode === 'follow' ? 3.5 : weapon === 1 ? 7 : 3.9
        end = walkable({ x: goal.x + Math.sin(a) * r, z: goal.z + Math.cos(a) * r }, goal)
      }
      p.mark = range(end) < 0.83 ? null : waypoint(p, end)
      p.nav = 0.18 + Math.random() * 0.1
    }
    const push =
      refill || !enemy || o.mode === 'move' || range(enemy) < 2 || range(enemy) > [16, 48, 6][weapon]
    let dx = 0,
      dz = 0
    if (p.mark && push && !p.capturing && !(zone && o.mode === 'move' && range(goal) < 1.53)) {
      const len = Math.max(0.18, distance(p, p.mark))
      dx = (p.mark.x - p.x) / len
      dz = (p.mark.z - p.z) / len
    }
    if (enemy) {
      p.yaw = Math.atan2(enemy.x - p.x, p.z - enemy.z)
      p.pitch = Math.atan2(viewY(enemy) - viewY(p) - 0.2, distance(p, enemy))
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
      Math.min(len, 1)
    const pace = (p.speed * dt) / (len || 1)
    const x = p.x,
      z = p.z
    move(p, dx * pace, dz * pace, 0.46, this.walls)
    if (p.speed && distance(p, { x, z }) < 0.01 && this.walls.length)
      move(p, -dz * pace, dx * pace, 0.46, this.walls)
    if (p.y > 0 || p.vy) stepFoot(p, { ...blank(), yaw: p.yaw }, dt, this.walls)
  }
  drive(p) {
    const c = this.cars[p.car],
      i = p.input
    c.speed = clamp((c.speed + i.f * dt * 20) * Math.exp(-dt * (i.jump ? 7 : i.f ? 0.44 : 1.45)), -12, 29)
    c.yaw += dt * i.s * 1.92 * clamp(c.speed / 6, -1, 1)
    const x = c.x + Math.sin(c.yaw) * dt * c.speed,
      z = c.z - Math.cos(c.yaw) * dt * c.speed
    if (
      free(x, z, 1.9, 0, this.walls) &&
      !this.cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 3.9)
    ) {
      c.x = x
      c.z = z
    } else c.speed *= -0.24
    p.x = c.x
    p.z = c.z
    p.yaw = c.yaw
    p.speed = Math.abs(c.speed)
    for (const u of this.units)
      if (u.team !== p.team && !u.dead && u.y < 2.2 && distance(c, u) < 2.2 && p.speed > 9) {
        this.damage(u, Math.round(p.speed * 3), p, 'Rover')
        c.speed *= 0.25
      }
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
      if (!p.heal && this.ticks % 3 === 0) p.hp = Math.min(p.hp + 2, p.bot ? 85 : 100)
      if (p.reload) {
        p.reload = Math.max(0, p.reload - dt)
        if (!p.reload) {
          const i = p.weapon,
            n = Math.min(kits[i].mag + Number(p.ammo[i] > 0) - p.ammo[i], p.reserve[i])
          p.ammo[i] += n
          p.reserve[i] -= n
        }
      }
      p.velocity += (-250 * p.kick - 23 * p.velocity) * dt
      p.kick += p.velocity * dt
      knockback(p, this.walls)
      if (p.bot || p.ai) this.robot(p)
      else if (p.car >= 0) this.drive(p)
      else {
        const i = p.input
        p.yaw = i.yaw
        p.pitch = i.pitch
        const x = p.x,
          z = p.z
        stepFoot(p, i, dt, this.walls)
        p.speed = Math.hypot(p.x - x, p.z - z) / dt
        if ((i.fire || p.trigger) && p.flash < 3) this.shoot(p)
        p.capturing = i.use && !i.fire && !p.trigger && !p.reload && p.flash < 0.4 && p.ground
        p.trigger = false
      }
    }
    for (const p of this.units)
      if (!p.dead) {
        separateCars(p, this.cars, this.walls)
        this.loot(p)
      }
    this.drops = this.drops.filter((b) => b.rounds.some(Boolean))
    updateItems(this)
    this.capture()
    // Resolve ownership first, including captures on the last tick of a countdown.
    if (this.winner === null)
      for (const p of this.units) {
        if (!p.dead) continue
        const owned = this.zones.filter((z) => z.owner === p.team)
        const picked = owned.find((z) => z.id === p.deploy)
        if (!picked) p.deploy = null
        if (p.dead > 0.001) continue
        const checkpoint = p.bot || p.ai ? this.closest(p, owned) : picked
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
      cars: this.cars,
      items: this.items,
      drops: this.drops.map(({ id, x, y, z }) => ({ id, x, y, z })),
      terminal: this.terminal(me)?.id,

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
        speed: p.speed,
        crouch: p.crouch,
        car: p.car,
        shield: p.shield,
        weapon: p.weapon,
        kills: p.kills,
        deaths: p.deaths,
        caps: p.caps,
      })),
    }
  }
}
