// The tour, map and headless movement checks share the same landmark frames.
// Distances are metres east (+X) and south (+Z) from Denny Chimes.
import { at } from './district.js'

const sites = [
  // Doors are defined in this building's frame. Entries returned by special()
  // are door centers in world space. Local +Z points out, -Z into the lobby.
  [440069743, -8, 'chimes'],
  [
    130596789,
    -8,
    'library',
    { door: 21.62, width: 2.34, depth: 8, rise: 3.65, stairs: 17.8, landing: 5.2, stairWidth: 23.82 },
  ],
  [
    260951101,
    172,
    'mansion',
    {
      door: 11.4,
      width: 2.6,
      depth: 7.2,
      rise: 3.44,
      stairs: 4.25,
      // Coordinates relative to threshold. Mirror the X value for the other stair.
      twin: { start: [6.3, 5.8], end: [1.1, 3.5], width: 1.66 },
    },
  ],
  [260949490, 82.5, 'house', { door: 8.42, width: 1.94, depth: 6, stairs: 3.25 }],
  [
    235762941,
    -97.4,
    'smith',
    { door: 11.32, offset: -2, width: 2, depth: 8, rise: 0.85, stairs: 4.2, landing: 2.65, stairWidth: 7 },
  ],
  [618126652, 77.205, 'aoii', { door: 11.45, offset: 2.43, width: 2.24, depth: 8, stairs: 5.4 }],
  [
    -1639197,
    176.5,
    'stadium',
    { door: 132.9, width: 5.2, depth: 14, rise: 1.1, stairs: 5.7, landing: 3.4, stairWidth: 18 },
  ],
]

// The center of the footprint, measured parallel to its facades.
function center(points, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const u = points.map(([x, z]) => c * x - s * z)
  const v = points.map(([x, z]) => s * x + c * z)
  const x = (Math.min(...u) + Math.max(...u)) / 2
  const z = (Math.min(...v) + Math.max(...v)) / 2
  return [c * x + s * z, c * z - s * x]
}

export function landmarkPlan(buildings) {
  const ids = [],
    entries = [],
    placements = []
  for (const [id, degrees, kind, entry] of sites) {
    const building = buildings.find((b) => b.id === id)
    if (!building) continue
    const yaw = (degrees * Math.PI) / 180
    const [cx, cz] = center(building.pts, yaw)
    // The approach to Smith Hall meets its recessed facade 2 m off center.
    const [x, z] = at({ x: cx, z: cz, yaw }, entry?.offset || 0, 0)
    const frame = { id, kind, name: building.name, x, z, yaw, entry }
    placements.push(frame)
    ids.push(id)
    if (entry) {
      const { door, ...spec } = entry
      const [dx, dz] = at(frame, 0, door)
      entries.push({ id, x: dx, z: dz, yaw, ...spec })
    }
  }
  return { ids, entries, placements }
}

export function landmarkObstacles(plan) {
  const posts = []
  function add(id, u, v, r) {
    const entry = plan.entries.find((e) => e.id === id)
    if (!entry) return
    const [x, z] = at(entry, u, v)
    posts.push({ x, z, r })
  }
  add(260951101, 0, 5.33, 0.75) // Mansion urn
  for (let j = -3.5; j <= 3.5; j++) add(130596789, j * 3.13, 4.17, 0.62)
  return posts
}

export function stopsFor(tour) {
  const entry = (id, distance, pitch) => {
    const e = tour.plan.entries.find((e) => e.id === id)
    return [e.name, ...at(e, 0, distance), -e.yaw, pitch]
  }
  return [
    ['Denny Chimes', 4, 32, -0.34, 0.365],
    ['The Quad', 8, -83, 0.14, 0.078],
    entry(130596789, 37, 0.22),
    entry(235762941, 33, 0.165),
    entry(260949490, 22, 0.119),
    entry(260951101, 37, 0.115),
    entry(618126652, 26, 0.16),
    ['Walk of Champions', -382, 30, -3.04, 0.128],
    entry(-1639197, 44, 0.273),
  ]
}
