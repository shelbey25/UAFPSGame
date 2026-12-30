import { callsigns } from './rules.js'
import {
  X,
  Z,
  blocks,
  landmarks,
  indoors,
  zones,
  carPads,
  spawns,
  streets,
  walks,
  distance,
  RADIUS,
} from './world.js'
const colors = ['#ff425a', '#49bbff']
const ink = (t) => colors[t] || '#e7e9eb'
function floorPlan(g, room, upstairs = false) {
  const { x, z, w, d, plan } = room
  const stairs = plan.stairs
  const y = upstairs ? stairs.top : 0
  g.fillStyle = upstairs ? '#344952' : '#334351'
  g.fillRect(x - w / 2, z - d / 2, w, d)
  for (const a of plan.parts) {
    if (a.base > y || a.h <= y || a.type === 'tread') continue
    const width = Math.max(0.54, a.w),
      depth = Math.max(0.54, a.d)
    g.fillStyle = a.h > y + 3 ? '#95a4aa' : '#5c707d'
    g.fillRect(a.x - width / 2, a.z - depth / 2, width, depth)
  }
  if (stairs) {
    g.fillStyle = '#1f303d'
    g.fillRect(stairs.x - stairs.w / 2, stairs.z - stairs.d / 2, stairs.w, stairs.d)
    g.fillStyle = '#ffda82'
    for (let i = -2; i <= 2; i++)
      g.fillRect(stairs.x - stairs.w / 2, stairs.z + i * 1.23 - 0.32, stairs.w, 0.64)
  }
}
function backdrop() {
  const c = document.createElement('canvas')
  c.width = X * 10
  c.height = Z * 10
  const g = c.getContext('2d')
  g.scale(5, 5)
  g.translate(X, Z)
  const rect = (x, z, w, d, col) => {
    g.fillStyle = col
    g.fillRect(x - w / 2, z - d / 2, w, d)
  }
  rect(0, 0, X * 2, Z * 2, '#1e3234')
  for (const [x, z, w, d] of walks) rect(x, z, w, d, '#2b4042')
  for (const [x, z, w, d] of streets) rect(x, z, w, d, '#0d1720')
  for (const room of blocks) {
    const { x, z, w, d, kind } = room
    if (kind === 'tree') {
      g.beginPath()
      g.arc(x, z, 1.8, 0, 7)
      g.fillStyle = '#3c5545'
      g.fill()
      continue
    }
    if (kind === 'hedge' || kind === 'cover') {
      rect(x, z, w, d, '#596967')
      continue
    }
    rect(x + 0.6, z + 1, w, d, '#0c141d')
    floorPlan(g, room)
    if (kind === 'coliseum') {
      rect(x, z, 28, 15, '#815446')
      rect(x, z, 0.25, 15, '#eacdaf')
      for (const side of [-1, 1]) rect(x + 11 * side, z, 6, 5, '#b47763')
    }
    if (kind === 'stadium') {
      rect(x, z, w - 16, d - 11, '#2d433b')
      for (let j = -12; j < 13; j += 4) rect(x, z + j, 31, 0.25, '#b7c5be66')
    }
  }
  for (let l = -160; l < 160; l += 20) {
    rect(l, 0, 0.14, Z * 2, '#b9cee325')
    rect(0, l, X * 2, 0.14, '#b9cee325')
  }
  return c
}
const bg = backdrop()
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
  const scale = mini ? (stairs ? 7 : 3.5) : 5
  g.scale(scale, scale)
  if (mini && me) g.translate(-me.x, -me.z)
  g.drawImage(bg, -X, -Z, 2 * X, 2 * Z)
  if (upstairs) floorPlan(g, room, true)
  function circle(p, r, color, fill = true) {
    g.beginPath()
    g.arc(p.x, p.z, r, 0, Math.PI * 2)
    if (fill) {
      g.fillStyle = color
      g.fill()
    } else {
      g.strokeStyle = color
      g.lineWidth = 0.44
      g.stroke()
    }
  }
  function text(x, z, v, col = '#edf5ff', size = 3.4) {
    g.font = 'bold ' + size + 'px Inter, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 0.98
    g.strokeStyle = '#0e1821'
    g.strokeText(v, x, z)
    g.fillStyle = col
    g.fillText(v, x, z)
  }
  if (!mini) {
    for (const [x, z, title] of [
      [-111, -14, 'ROUNDERS'],
      [-60, -94, 'STUDENT CENTER'],
      [landmarks.museum.x, landmarks.museum.z - 10, 'GORGAS HOUSE MUSEUM'],
      [landmarks.smith.x, landmarks.smith.z - 12, 'SMITH HALL'],
      [landmarks.coleman.x - 1, landmarks.coleman.z, 'COLEMAN COLISEUM'],
      [10, 46, 'SORORITY ROW'],
      [-6, -67, 'THE QUAD'],
      [-52, 16, 'U N I V E R S I T Y    B L V D'],
    ])
      text(x, z, title, '#ccd3d9', 4.15)
    text(X - 10, -Z + 9, '↑ N', '#fff', 4)
  }
  spawns.forEach((p, t) => text(p.x, p.z - 6, 'HQ', ink(t), 4))
  for (const p of s?.cars || carPads.map(([x, z]) => ({ x, z, driver: -1 }))) {
    if (p.driver !== -1) continue
    g.fillStyle = '#f6c674'
    g.fillRect(p.x - 2, p.z - 1.15, 4, 2.3)
  }
  for (const p of s?.zones || zones) {
    const c = ink(p.owner)
    circle(p, RADIUS, c + '24')
    circle(p, RADIUS, p.contested ? '#ffbc5e' : c, false)
    g.save()
    g.translate(p.x, p.z)
    g.rotate(Math.PI / 4)
    g.fillStyle = c
    g.fillRect(-3.65, -3.65, 7.3, 7.3)
    g.restore()
    g.font = 'bold 5px Inter'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#0c121b'
    g.fillText(p.id, p.x, p.z)
    if (!mini) {
      const labelZ = p.id === 'D' ? landmarks.library.z - 13 : p.z + (deployment ? 18 : 12.6)
      text(p.x, labelZ, p.name.toUpperCase(), c, 4.3)
    }
  }
  if (deployment) {
    for (const u of s.units) if (!u.dead && u.team === team) circle(u, 1.55, '#f9ffef')
    return
  }
  if (s) {
    for (const [i, o] of s.orders.entries()) {
      const col = ['#61f2b5', '#b5a0ff', '#75caff', '#ffbd73'][i]
      const group = s.units.filter((u) => u.team === team && u.slot === i && !u.dead)
      if (selected !== 4 && selected !== i) continue
      for (const [j, p] of o.points.entries()) {
        const from = j ? o.points[j - 1] : group[0] || me
        g.setLineDash([2, 1.3])
        g.beginPath()
        g.moveTo(from.x, from.z)
        g.lineTo(p.x, p.z)
        g.lineWidth = 0.65
        g.strokeStyle = col
        g.stroke()
        g.setLineDash([])
        circle(p, 2, col, false)
        text(p.x + (i ? 6 : -6), p.z - 5, String(i + 1) + '·' + (j + 1), col, 4)
      }
    }
    for (const box of s.drops) if (!mini || Math.abs(box.y - me.y) < 2) text(box.x, box.z, '+', '#ffdf7a', 5)
    for (const u of s.units) {
      if (u.dead || u.id === team) continue
      if (u.team !== team) {
        if (u.reveal) {
          circle(u, 2.5, '#100a0c')
          circle(u, 1.8, '#ff3344')
        }
        continue
      }
      const c = ['#61f2b5', '#b5a0ff', '#75caff', '#ffbd73'][u.slot]
      circle(u, mini ? 1.62 : 2.3, c)
      if (!mini) {
        text(u.x, u.z, String(u.slot + 1), '#fff', 3.85)
        if (selected === u.slot) {
          circle(u, 3.7, '#fff', false)
          text(u.x, u.z - 6, callsigns[u.slot], c)
        }
      }
    }
    for (const p of s.items)
      if (p.owner === team && (p.kind >= 10 || p.kind === 3)) text(p.x, p.z, '×', '#e4f269', 4)
    g.save()
    g.translate(me.x, me.z)
    g.rotate(yaw)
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
    if (mini && stairs) {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.fillStyle = '#09171eed'
      g.fillRect(0, 0, 148, 44)
      text(74, 23, upstairs ? 'FLOOR 2' : 'FLOOR 1', '#ffda82', 27)
    }
  }
}
export function orderText(o) {
  const label = {
    follow: 'Following',
    auto: 'Automatic',
    move: 'Hold',
    attack: 'Attack',
    defend: 'Defend',
    hunt: 'Hunting',
  }[o.mode]
  if (!o.points.length) return label
  const z = zones.find((a) => distance(a, o.points[0]) < 3.2)
  return label + ' ' + (z ? z.id : 'position') + (o.points.length > 1 ? ' +' + (o.points.length - 1) : '')
}
