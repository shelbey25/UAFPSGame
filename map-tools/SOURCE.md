# Tuscaloosa campus geometry

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The `quad.json` map database is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The app should keep its map credit visible and link to the copyright page and downloadable map data.

[Download the source XML from the OpenStreetMap map API](https://api.openstreetmap.org/api/0.6/map?bbox=-87.5540,33.2045,-87.5410,33.2140). To regenerate from current data, install Shapely 2 and pyproj 3 in a Python environment and run `python extract.py`. It reuses a local `campus.osm` when present. Newer edits to OpenStreetMap can change the result.

The origin is the centroid of the mapped footprint of [Denny Chimes](https://www.openstreetmap.org/way/440069743) at 33.20990350° N, 87.54631715° W. Each pair gives metres east and south in a local WGS84 azimuthal equidistant projection. Roads and paths are cropped to the display bounds. Footprints at the boundary extend beyond the bounds to preserve their shape. Outer rings and courtyard holes close implicitly. Positive feature IDs refer to ways and negative IDs to multipolygon relations. Landmark points use node IDs.

Widths are approximate, using mapped widths where available and estimates based on lane counts, street class and paving elsewhere. Most buildings have no mapped height. Individual trees, lamps, benches, doors and paths are only partially mapped. Elevations, terrain, wall details and vegetation coverage are outside the scope of this database. The geometry is intended for a visual walk. Access rules and on-site signs govern real campus visits.

## Matching static props in multiplayer

The match simulation runs in Node or a Web Worker without a WebGL context. The checked-in `props.json` supplies the extra 907 landscape obstacles as metre coordinates and radii. Each runtime computes building, entrance, plaque and column collisions from the map. Trees, planters, street furniture and monuments follow the same seeded placement as the tour.

After edits to landscaping, regenerate these records from a fresh walking scene. With the local game server running, use the following in the browser console on the title page. It prints the array for `public/props.json`. Reload after generation to release the temporary WebGL context.

```js
const { makeTour } = await import('/tour.js')
const { district } = await import('/district.js')
const { landmarkPlan } = await import('/walking-plan.js')
const raw = await (await fetch('/quad.json')).json()
const { ids, entries } = landmarkPlan(raw.buildings)
const start = district(raw, ids, entries).blockers.length
const { plan } = await makeTour(document.createElement('canvas'))
console.log(JSON.stringify(plan.blockers.slice(start).map(({ x, z, r }) => [
  +x.toFixed(3), +z.toFixed(3), r
])))
```
