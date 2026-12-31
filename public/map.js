import { callsigns, REACH, veo } from './rules.js'
import {
  X,
  Z,
  minX,
  minZ,
  maxX,
  quad,
  buildings,
  indoors,
  zones,
  pads,
  rideOf,
  spawns,
  distance,
  RADIUS,
  halls,
  hallOf,
  library,
} from './world.js'
import { local } from './district.js'
const colors = ['#ff425a', '#49bbff']
const ink = (t) => colors[t] || '#e7e9eb'
function rotated(g, o, draw) {
  g.save()
  g.translate(o.x, o.z)
  g.rotate(-o.yaw)
  draw()
  g.restore()
}
function floorPlan(g, b, upstairs = false) {
  const { stairs, room, parts } = b.plan
  const y = upstairs ? stairs.top : 0
  g.fillStyle = upstairs ? '#416370' : '#314556'
  rotated(g, room, () => g.fillRect(-room.w / 2, -room.d / 2, room.w, room.d))
  for (const p of parts) {
    if (p.base > y || p.h <= y || p.type === 'tread') continue
    g.fillStyle = p.h > y + 2.8 ? '#abb9c2' : '#607e8f'
    rotated(g, p, () =>
      g.fillRect(
        -Math.max(0.45, p.w) / 2,
        -Math.max(0.45, p.d) / 2,
        Math.max(0.45, p.w),
        Math.max(0.45, p.d),
      ),
    )
  }
  rotated(g, stairs, () => {
    g.fillStyle = '#141e2e'
    g.fillRect(-stairs.w / 2, -stairs.d / 2, stairs.w, stairs.d)
    g.fillStyle = '#ffce6b'
    for (let i = -2; i <= 2; i++) g.fillRect(-stairs.w / 2, i - 0.22, stairs.w, 0.46)
  })
}
// Buildings that are open on every floor, one floor at a time in their own frames. Each is drawn the first time it is
// needed.
const sheets = new Map()
const walls = new Set([
  'brick',
  'stone',
  'mass',
  'plaster',
  'core',
  'well',
  'spine',
  'column',
  'dug',
  'curve',
])
const floors = ['#314556', '#3a5866', '#416370']
function hallPlan(g, hall, k) {
  const { block, footprints, levels, panes, parts, wells, voids = [], rungs = [] } = hall.plan,
    [left, right, back, front] = block
  const id = hall.id + '/' + k
  if (!sheets.has(id)) {
    const c = document.createElement('canvas'),
      ink = c.getContext('2d'),
      { y } = levels[k]
    sheets.set(id, c)
    c.width = 14 * (right - left)
    c.height = 14 * (front - back)
    ink.scale(14, 14)
    ink.translate(-left, -back)
    // Thin things get enough width to show up from above.
    const fill = (color, u0, u1, v0, v1, least = 0) => {
      const w = Math.max(least, u1 - u0),
        d = Math.max(least, v1 - v0)
      ink.fillStyle = color
      ink.fillRect((u0 + u1 - w) / 2, (v0 + v1 - d) / 2, w, d)
    }
    // The wings have no basement. Cover up the plan of the floor above.
    if (!k) for (const rect of footprints[1]) fill('#203138', ...rect)
    for (const rect of footprints[k]) fill(k ? floors[k - 1] : '#26343f', ...rect)
    for (const { u0, u1, v0, v1 } of wells) {
      fill('#141e2e', u0, u1, v0, v1)
      for (let u = u0 + 0.7; u < u1 - 0.4; u += 1) fill('#ffce6b', u, u + 0.46, v0, v1)
    }
    const shape = (color, pts) => {
      ink.fillStyle = color
      ink.beginPath()
      for (const p of pts) ink.lineTo(...p)
      ink.fill()
    }
    // A winding stair is in the open: you see it from the floor it starts on and through the opening above.
    if (voids[k]) shape('#141e2e', voids[k])
    if (k) for (const rung of rungs) shape('#ffce6b', rung)
    const at = (height) => parts.filter((p) => p.y0 < y + height && p.y1 > y + height)
    for (const p of at(0.4)) if (p.look === 'prop') fill('#4c6777', p.u0, p.u1, p.v0, p.v1)
    for (const p of at(1)) if (p.look === 'shelf') fill('#7a93a1', p.u0, p.u1, p.v0, p.v1, 0.4)
    for (const p of at(1.4))
      if (walls.has(p.look)) {
        if (!p.turn) fill('#abb9c2', p.u0, p.u1, p.v0, p.v1, 0.45)
        else {
          ink.save()
          ink.translate(p.u, p.v)
          ink.rotate(-p.turn)
          fill('#abb9c2', -p.w / 2, p.w / 2, -p.d / 2, p.d / 2, 0.45)
          ink.restore()
        }
      }
    for (const { along, n, at: s, w, level } of panes)
      if (level === k)
        fill('#7fd0f5', ...(along === 'u' ? [s - w / 2, s + w / 2, n, n] : [n, n, s - w / 2, s + w / 2]), 0.5)
  }
  rotated(g, hall, () => g.drawImage(sheets.get(id), left, back, right - left, front - back))
}
function backdrop() {
  const c = document.createElement('canvas')
  c.width = X * 4
  c.height = Z * 4
  const g = c.getContext('2d')
  g.scale(2, 2)
  g.translate(-minX, -minZ)
  g.fillStyle = '#1c3536'
  g.fillRect(minX, minZ, 2 * X, 2 * Z)
  const path = (pts, close = false) => {
    g.moveTo(...pts[0])
    for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i])
    if (close) g.closePath()
  }
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const ways of [quad.paths, quad.roads]) {
    for (const way of ways) {
      g.beginPath()
      path(way.pts)
      g.lineWidth = way.width
      g.strokeStyle = ways === quad.paths ? '#384e4f' : '#0a151d'
      g.stroke()
      if (ways === quad.roads && way.width > 7) {
        g.lineWidth = 0.68
        g.strokeStyle = '#a393685e'
        g.stroke()
      }
    }
  }
  for (const b of buildings) {
    g.beginPath()
    path(b.pts, true)
    for (const hole of b.holes || []) path(hole, true)
    g.fillStyle = b.special ? '#4b5560' : '#324253'
    g.fill('evenodd')
    g.strokeStyle = b.special ? '#8b99a5' : '#627887'
    g.lineWidth = 0.85
    g.stroke()
    if (b.plan?.stairs) floorPlan(g, b)
    const hall = hallOf(b.id)
    if (hall) hallPlan(g, hall, 1)
    if (b.entry)
      rotated(g, b.entry, () => {
        g.fillStyle = b.plan?.stairs || hall ? '#efbc65' : '#c4cfd9'
        g.fillRect(-1.5, -0.65, 3, 1.3)
      })
  }
  for (let x = -700; x <= 500; x += 100) {
    g.fillStyle = '#becadd16'
    g.fillRect(x, minZ, 0.5, 2 * Z)
    g.fillRect(minX, x, 2 * X, 0.5)
  }
  return c
}
const bg = backdrop()
// Use the same projection for the canvas and for orders placed with a click.
export function mapBounds(s) {
  if (!s?.mission) return { minX, minZ, X, Z }
  return { minX: library.x - 48, minZ: library.z - 43, X: 48, Z: 41.2 }
}
// The building you are in and the floor you are on, if it is one that is open on all of them. A mission always shows the
// library: the floor of its relay while you are outside.
function whereabouts(s, team) {
  const me = s?.units[team],
    shown = s?.mission ? [library] : halls
  let floor = -1
  const hall =
    me && !me.dead && shown.find((h) => (floor = h.plan.footing(...local(h, me.x, me.z), me.y)) >= 0)
  return hall || !s?.mission ? { hall, floor } : { hall: library, floor: s.zones[0].floor }
}
export const mapFloor = (s, team) => whereabouts(s, team).floor
export function mapDraw(canvas, s, team, yaw, mini = false, selected = 4, deployment = false) {
  const g = canvas.getContext('2d'),
    me = s?.units[team],
    w = canvas.width,
    h = canvas.height
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#0c151f'
  g.fillRect(0, 0, w, h)
  g.translate(w / 2, h / 2)
  const room = me && !me.dead && indoors(me.x, me.z)
  const stairs = room?.plan?.stairs
  const upstairs = stairs && me.y >= stairs.top - 0.001
  const { hall, floor: level } = whereabouts(s, team)
  const onFloor = (p) => !s?.mission || Math.abs((p.y ?? 0) - hall.plan.levels[level].y) < 2
  const view = mapBounds(s)
  const scale = mini ? (stairs ? 7 : level < 0 ? 2.15 : 5.6) : w / (2 * view.X)
  g.scale(scale, mini ? scale : h / (2 * view.Z))
  if (mini && me) g.translate(-me.x, -me.z)
  else g.translate(-view.minX - view.X, -view.minZ - view.Z)
  g.drawImage(bg, minX, minZ, 2 * X, 2 * Z)
  if (stairs && mini) floorPlan(g, room, upstairs)
  if (hall && (mini || s.mission)) hallPlan(g, hall, level)
  const unit = s?.mission ? (mini ? 0.7 : 0.45) : mini ? 1 : 3.28
  function circle(p, r, color, fill = true) {
    g.beginPath()
    g.arc(p.x, p.z, r, 0, Math.PI * 2)
    if (fill) {
      g.fillStyle = color
      g.fill()
    } else {
      g.strokeStyle = color
      g.lineWidth = 0.44 * unit
      g.stroke()
    }
  }
  function text(x, z, v, col = '#edf5ff', size = 3.4) {
    g.font = 'bold ' + size * unit + 'px Inter, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 0.98 * unit
    g.strokeStyle = '#0e1821'
    g.strokeText(v, x, z)
    g.fillStyle = col
    g.fillText(v, x, z)
  }
  if (!mini && !s?.mission) {
    for (const b of buildings)
      if (b.plan?.stairs || hallOf(b.id)) {
        rotated(g, b.entry, () => {
          g.fillStyle = '#ffd579'
          for (const v of [0, 3.1, 6.2]) g.fillRect(-4, v, 8, 1.9)
        })
      }
    for (const [x, z, title] of [
      [-382, 250, 'BRYANT-DENNY STADIUM'],
      [240, -245, 'SMITH HALL'],
      [-127, -328, 'GORGAS HOUSE'],
      [-5, -79, 'THE QUAD'],
      [-19, 149, 'PRESIDENT’S MANSION'],
      [-238, 136, 'ALPHA OMICRON PI'],
      [-515, -55, 'UNIVERSITY BLVD'],
    ])
      text(x, z, title, '#cddae2', 4.1)
    text(maxX - 29, minZ + 32, '↑ N', '#fff', 5)
  }
  spawns.forEach((p, t) => text(p.x, p.z + (mini ? -6 : 27), 'HQ', ink(t), 4))
  // Free Joyrides are gold, free Veos teal and your own team's rides white. Rivals' stay off the map.
  for (const p of s?.cars || pads.map(([x, z, yaw], id) => ({ id, x, z, yaw, seats: [] }))) {
    const rider = s?.units[p.seats.find((id) => id >= 0)]
    if (p.wreck || (rider && rider.team !== team)) continue
    g.save()
    g.translate(p.x, p.z)
    g.rotate(p.yaw)
    g.scale(unit, unit)
    if (rideOf(p.id) === veo) {
      g.fillStyle = rider ? '#f4f7fb' : '#4fe0d0'
      g.beginPath()
      g.roundRect(-0.55, -2, 1.1, 4, 0.55)
      g.roundRect(-1.35, -1.25, 2.7, 0.7, 0.35)
      g.fill()
    } else {
      g.fillStyle = rider ? '#f4f7fb' : '#f6c674'
      g.beginPath()
      g.roundRect(-1.3, -2.5, 2.6, 5, 0.9)
      g.fill()
      g.fillStyle = '#0d1720'
      g.fillRect(-0.95, -1.35, 1.9, 0.55)
    }
    g.restore()
  }
  for (const p of s?.zones || zones) {
    const c = ink(p.owner)
    const radius = s?.mission ? REACH : RADIUS
    circle(p, radius, c + '24')
    circle(p, radius, p.contested ? '#ffbc5e' : c, false)
    g.save()
    g.translate(p.x, p.z)
    g.rotate(Math.PI / 4)
    g.scale(unit, unit)
    g.fillStyle = c
    g.fillRect(-3.65, -3.65, 7.3, 7.3)
    g.restore()
    g.font = 'bold ' + 5 * unit + 'px Inter'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#0c121b'
    g.fillText(p.id, p.x, p.z)
    if (!mini || !onFloor(p)) {
      const labelZ = p.z + (s?.mission ? 6 : p.id === 'A' || p.id === 'E' ? -29 : 30)
      text(p.x, labelZ, (s?.mission ? 'F' + p.floor + ' · ' : '') + p.name.toUpperCase(), c, 4.3)
    }
  }
  if (deployment) {
    for (const u of s.units) if (!u.dead && u.team === team) circle(u, 1.55 * unit, '#f9ffef')
    return
  }
  if (s) {
    for (const book of s.mission?.books || [])
      if (book.floor === level) text(book.x, book.z, '★', '#ffda69', 6.4)
    for (const [i, o] of s.orders.entries()) {
      const col = ['#61f2b5', '#b5a0ff', '#75caff', '#ffbd73'][i]
      const group = s.units.filter((u) => u.team === team && u.slot === i && !u.dead)
      if (selected !== 4 && selected !== i) continue
      for (const [j, p] of o.points.entries()) {
        const from = j ? o.points[j - 1] : group[0] || me
        g.setLineDash([2 * unit, 1.3 * unit])
        g.beginPath()
        g.moveTo(from.x, from.z)
        g.lineTo(p.x, p.z)
        g.lineWidth = 0.65 * unit
        g.strokeStyle = col
        g.stroke()
        g.setLineDash([])
        circle(p, 2 * unit, col, false)
        text(p.x + (i ? 6 : -6) * unit, p.z - 5 * unit, String(i + 1) + '·' + (j + 1), col, 4)
      }
    }
    for (const box of s.drops)
      if (onFloor(box) && (!mini || Math.abs(box.y - me.y) < 2)) text(box.x, box.z, '+', '#ffdf7a', 5)
    for (const u of s.units) {
      if (u.dead || u.id === team) continue
      if (!onFloor(u)) {
        text(
          u.x,
          u.z,
          u.y > hall.plan.levels[level].y ? '↑' : '↓',
          u.team === team ? '#8affdb' : '#ff4455',
          5,
        )
        continue
      }
      if (u.team !== team) {
        if (u.reveal || u.role) {
          circle(u, 2.5 * unit, '#100a0c')
          circle(u, 1.8 * unit, '#ff3344')
        }
        continue
      }
      const c = ['#61f2b5', '#b5a0ff', '#75caff', '#ffbd73'][u.slot]
      circle(u, mini ? 1.62 : 2.3 * unit, c)
      if (!mini) {
        text(u.x, u.z, String(u.slot + 1), '#fff', 3.85)
        if (selected === u.slot) {
          circle(u, 3.7 * unit, '#fff', false)
          text(u.x, u.z - 6 * unit, callsigns[u.slot], c)
        }
      }
    }
    for (const p of s.items)
      if (onFloor(p) && p.owner === team && (p.kind >= 10 || p.kind === 3)) text(p.x, p.z, '×', '#e4f269', 4)
    g.save()
    g.translate(me.x, me.z)
    g.rotate(yaw)
    g.scale(unit, unit)
    g.beginPath()
    g.moveTo(0, -4)
    g.lineTo(3.2, 3.6)
    g.lineTo(0, 2)
    g.lineTo(-3.2, 3.6)
    g.closePath()
    g.fillStyle = 'white'
    g.strokeStyle = '#101725'
    g.lineWidth = 0.76
    g.fill()
    g.stroke()
    g.restore()
    const floor = stairs ? 'FLOOR ' + (upstairs ? 2 : 1) : hall?.plan.levels[level].name
    if (mini && floor) {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.font = 'bold 27px Inter, sans-serif'
      const wide = g.measureText(floor).width + 38
      g.fillStyle = '#09171eed'
      g.fillRect(0, 0, wide, 44)
      text(wide / 2, 23, floor, '#ffda82', 27 / unit)
    }
  }
}
export function orderText(o, points = zones) {
  const label = {
    follow: 'Following',
    auto: 'Automatic',
    move: 'Hold',
    attack: 'Attack',
    defend: 'Defend',
    hunt: 'Hunting',
  }[o.mode]
  if (!o.points.length) return label
  const z = points.find(
    (a) => distance(a, o.points[0]) < REACH && Math.abs((a.y ?? 0) - (o.points[0].y ?? 0)) < 1.2,
  )
  return label + ' ' + (z ? z.id : 'position') + (o.points.length > 1 ? ' +' + (o.points.length - 1) : '')
}
