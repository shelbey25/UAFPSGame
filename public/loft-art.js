// Finish gameplay interiors using the same boxes as the simulation. All painted
// details are contained in or flush with those boxes, preserving the stair path.
import { at, local } from './district.js'

const plaster = 0xefe6d8,
  bone = 0xf9f1da,
  walnut = 0x744531,
  oak = 0xc09063
const steel = 0x33393c,
  brass = 0xd3ab69
const accents = [0x8b2039, 0x2c5355, 0x405373, 0xa4492e]
const bands = [0x5e2336, 0x203e3c, 0x242d49, 0x652f24]
const bookColors = [0xa04b36, 0xdca35a, 0x33545c, 0x566a89, 0x6b3433, 0x978153]

export function loftInterior(batch, plan, entry, sign) {
  const { room, stairs, parts, side, theme, roof, ceiling } = plan
  const { top, yaw } = stairs
  const accent = accents[theme],
    band = bands[theme]
  const halves = [0, top]
  const left = -room.w / 2 + 0.17,
    right = -left,
    back = -room.d / 2 + 0.17

  // Boxes authored around a room, fixture or wall. Local +Z faces the door.
  function box(frame, u, y, v, w, h, d, color, mat = 'plain', tilt = 0) {
    const [x, z] = at(frame, u, v)
    batch.box(x, y, z, w, h, d, color, mat, yaw, tilt)
  }
  function fill(p, color, mat) {
    batch.box(p.x, (p.base + p.h) / 2, p.z, p.w, p.h - p.base, p.d, color, mat, yaw)
  }
  function plate(frame, u, y, v, w, text, header) {
    box(frame, u, y, v, w + 0.07, w * 0.2 + 0.07, 0.055, brass, 'iron')
    sign(text, frame, u, y, v + 0.031, w, w * 0.2, header)
  }

  for (const p of parts) {
    const y = p.base
    switch (p.type) {
      case 'wall':
      case 'upper':
        fill(p, plaster)
        break
      case 'floor':
        fill(p, 0xe2dbcd, 'tile')
        break
      case 'slab':
        fill(p, 0xc5ab96, 'timber')
        box(p, 0, y + 0.018, 0, p.w, 0.045, p.d, bone)
        break
      case 'tread':
        fill(p, oak, 'timber')
        box(p, 0, p.h - 0.018, p.d / 2, p.w, 0.038, 0.055, brass, 'iron')
        break
      case 'stairwall':
      case 'rail':
        fill(p, accent)
        box(p, 0, p.h - 0.052, 0, p.w + 0.029, 0.104, p.d + 0.036, walnut)
        box(p, 0, p.h - 0.19, 0, p.w + 0.016, 0.029, p.d + 0.016, brass)
        break
      case 'bench':
        box(p, 0, y + 0.18, 0, 0.55, 0.36, p.d - 0.06, walnut, 'timber')
        box(p, -side * 0.243, y + 0.61, 0, 0.134, 0.6, p.d, band)
        for (const s of [-1, 1]) box(p, side * 0.072, y + 0.434, s * 0.526, 0.468, 0.152, 1.03, accent)
        break
      case 'desk':
        box(p, 0, y + 0.5, 0, p.w - 0.1, 1, p.d - 0.09, walnut, 'timber')
        box(p, 0, y + 0.994, 0, p.w, 0.092, p.d, bone, 'tile')
        for (const s of [-1, 1]) {
          box(p, s * 0.496, y + 0.526, 0, 0.03, 0.69, 2.77, band)
          box(p, s * 0.51, y + 0.785, 0, 0.02, 0.034, 2.77, brass)
        }
        break
      case 'shelf':
        box(p, -side * 0.09, y + 1.06, 0, 0.44, 2.12, p.d, walnut, 'timber')
        for (let i = 0; i < 5; i++) {
          const line = y + 0.125 + i * 0.49
          box(p, 0, line, 0, p.w, 0.055, p.d, oak)
          if (i === 4) continue
          for (let j = -3; j <= 3; j++) {
            const n = (i * 7 + j + theme + 3) % bookColors.length
            const h = 0.265 + ((n + i) % 4) * 0.047
            box(p, side * 0.202, line + h / 2 + 0.028, j * 0.258, 0.163, h, 0.244, bookColors[n])
          }
        }
        for (const s of [-1, 1]) box(p, 0, y + 1.06, s * 0.99, p.w, 2.12, 0.07, walnut)
        break
    }
  }

  // Recessed trim at the opening. Retain the entire width above the threshold.
  for (const s of [-1, 1]) box(entry, s * (entry.width / 2 + 0.065), 1.55, 0, 0.14, 3.1, 0.68, bone)
  // Hang the marker on the leading edge of the canopy so that it remains
  // readable as visitors reach the door. Porticos have a bare lintel instead.
  plate(entry, 0, 3.37, entry.portico ? 0.053 : 0.904, 1.98, 'UPSTAIRS', 'L E V E L S    0 1   /   0 2')
  box(entry, 0, 0.008, -1.13, entry.width * 0.92, 0.016, 1.54, band)
  box(entry, 0, 0.018, -1.13, entry.width * 0.8, 0.007, 1.29, accent)

  // Contrasting end panels and a continuous dado provide scale to each level.
  const [axis, v] = local(room, entry.x, entry.z)
  const panelWidth = Math.min(4.4, room.w - 0.95)
  for (const y of halves) {
    box(room, 0, y + 1.52, back + 0.013, panelWidth, 2.64, 0.032, band)
    box(room, 0, y + 1.575, back + 0.034, panelWidth - 0.28, 2.18, 0.028, accent)
    box(room, 0, y + 2.31, back + 0.055, panelWidth - 0.28, 0.031, 0.028, brass)
    const label = y ? 'UPPER GALLERY' : side > 0 ? 'STAIRS  →' : '←  STAIRS'
    plate(room, 0, y + 1.68, back + 0.07, 2.55, label, y ? 'L E V E L   0 2' : 'L E V E L   0 1')
    for (const s of [-1, 1]) {
      const u = s > 0 ? right : left
      box(room, u, y + 0.47, 0, 0.04, 0.94, room.d - 0.36, band)
      box(room, u, y + 0.965, 0, 0.075, 0.064, room.d - 0.36, oak)
      box(room, u, y + 0.112, 0, 0.066, 0.22, room.d - 0.36, walnut)
    }
    const cap = y ? roof : ceiling
    for (const f of [-0.33, 0, 0.33]) {
      const u = f ? 0 : axis
      box(room, u, cap - 0.048, f * room.d, 0.81, 0.094, 1.92, steel)
      box(room, u, cap - 0.096, f * room.d, 0.68, 0.039, 1.77, bone, 'lamp')
    }
  }
  // Brass returns and handrails follow the pitch of the actual stair flight.
  const angle = Math.atan2(top, stairs.d)
  for (const s of [-1, 1]) {
    const u = s * (stairs.w / 2 - 0.063)
    box(stairs, u, top / 2 + 0.93, 0, 0.077, 0.079, Math.hypot(stairs.d, top), brass, 'iron', angle)
    for (const f of [-0.472, 0, 0.472])
      box(stairs, u, top * (0.5 - f) + 0.48, f * stairs.d, 0.046, 0.91, 0.048, steel)
  }
  // Decorative gallery glazing on the inside face of the existing facade.
  const bays = Math.max(2, Math.floor((room.w - 0.6) / 3))
  for (let i = 0; i < bays; i++) {
    const u = room.w * ((i + 0.5) / bays - 0.5)
    box(room, u, top + 1.56, v - 0.319, 1.43, 2.17, 0.07, bone)
    box(room, u, top + 1.56, v - 0.367, 1.31, 2.02, 0.04, 0xaac3cb, 'glass')
    box(room, u, top + 0.46, v - 0.395, 1.56, 0.088, 0.24, oak)
  }
  box(room, axis, 3.18, v - 0.335, entry.width + 0.12, 0.08, 0.11, oak)
}
