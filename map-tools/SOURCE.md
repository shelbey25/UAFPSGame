# Tuscaloosa campus geometry

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The `quad.json` map database is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The app should keep its map credit visible and link to the copyright page and downloadable map data.

[Download the source XML from the OpenStreetMap map API](https://api.openstreetmap.org/api/0.6/map?bbox=-87.5540,33.2045,-87.5410,33.2140). To regenerate from current data, install Shapely 2 and pyproj 3 in a Python environment and run `python extract.py`. It reuses a local `campus.osm` when present. Newer edits to OpenStreetMap can change the result.

The origin is the centroid of the mapped footprint of [Denny Chimes](https://www.openstreetmap.org/way/440069743) at 33.20990350° N, 87.54631715° W. Each pair gives metres east and south in a local WGS84 azimuthal equidistant projection. Roads and paths are cropped to the display bounds. Footprints at the boundary extend beyond the bounds to preserve their shape. Outer rings and courtyard holes close implicitly. Positive feature IDs refer to ways and negative IDs to multipolygon relations. Landmark points use node IDs.

Widths are approximate, using mapped widths where available and estimates based on lane counts, street class and paving elsewhere. Most buildings have no mapped height. Individual trees, lamps, benches, doors and paths are only partially mapped. Elevations, terrain, wall details and vegetation coverage are outside the scope of this database. The geometry is intended for a visual walk. Access rules and on-site signs govern real campus visits.
