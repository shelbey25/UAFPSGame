"""Build a local, north-up outdoor campus map from OpenStreetMap XML."""
import json
import re
from pathlib import Path
from xml.etree import ElementTree
from urllib.request import urlretrieve

from pyproj import Transformer
from shapely import LineString, Point, Polygon, box, make_valid
from shapely.geometry.polygon import orient
from shapely.ops import polygonize, unary_union

API = "https://api.openstreetmap.org/api/0.6/map?bbox=-87.5540,33.2045,-87.5410,33.2140"
ORIGIN = [-87.54631715, 33.20990350]  # tower footprint centroid, way 440069743
BOUNDS = [-680, -420, 440, 535]
region = box(*BOUNDS)
project = Transformer.from_crs(4326, f"+proj=aeqd +lon_0={ORIGIN[0]} +lat_0={ORIGIN[1]} +ellps=WGS84 +units=m", always_xy=True)

def tags(f):
    return {t.get('k'): t.get('v') for t in f.findall('tag')}

def xy(n):
    x, north = project.transform(float(n.get('lon')), float(n.get('lat')))
    return (x, -north)

def points(coords):
    out = []
    for x, z in coords:
        p = [round(x, 2), round(z, 2)]
        if not out or p != out[-1]:
            out.append(p)
    return out

def pieces(shape, kind):
    if shape.is_empty:
        return
    if shape.geom_type == kind:
        yield shape
    elif hasattr(shape, 'geoms'):
        for member in shape.geoms:
            yield from pieces(member, kind)

def metres(v):
    if not v:
        return None
    if inch := re.fullmatch(r"""(\d+)'(\d*)"?""", v):
        return round((float(inch[1]) * 12 + float(inch[2] or 0)) * 0.0254, 2)
    if value := re.fullmatch(r'(\d+(?:\.\d+)?)(?: m)?', v):
        return float(value[1])

def width(t):
    if measured := metres(t.get('width')):
        return measured
    k = t['highway']
    if k in ('cycleway', 'steps', 'footway', 'path'):
        if t.get('footway') == 'sidewalk':
            return 1.9
        if t.get('footway') == 'crossing':
            return 2.8
        if k == 'cycleway':
            return 3
        return 2.6 if t.get('surface') == 'paving_stones' else 2.2
    if t.get('lanes','').isdigit():
        return round(3.25 * int(t['lanes']) + 0.4, 2)
    if k == 'service':
        return 3.8 if t.get('service') in ('alley','driveway') else 5.4
    if t.get('oneway') == 'yes':
        return 4.6
    return 9.8 if k == 'secondary' else 6.8

source = Path('campus.osm')
if not source.exists():
    urlretrieve(API, source)
root = ElementTree.parse(source)
nodes = {n.get('id'):xy(n) for n in root.findall('node')}
ways = {w.get('id'):w for w in root.findall('way')}
refs = {i:[n.get('ref') for n in w.findall('nd')] for i,w in ways.items()}
lines = {i:LineString([nodes[r] for r in v]) for i,v in refs.items() if len(v) >= 2}
data = dict(origin=ORIGIN, bounds=BOUNDS, buildings=[], roads=[], paths=[], areas=[],
            trees=[], entrances=[], lamps=[], benches=[], landmarks=[],
            attribution='© OpenStreetMap contributors • https://www.openstreetmap.org/copyright • ODbL 1.0')
door_nodes = {}

def polygon(fid, t, shape, members):
    building = t.get('building')
    if building:
        if building == 'no':
            return
        group, kind = 'buildings', building
    else:
        group = 'areas'
        kind = next((t[k] for k,values in [
            ('leisure', ('park','pitch','garden')),
            ('amenity', ('parking','fountain')),
            ('landuse', ('grass','cemetery')),
            ('natural', ('water',)),
            ('highway', ('pedestrian',))
        ] if t.get(k) in values), None)
        if not kind:
            return
    if not shape.is_valid:
        shape = make_valid(shape)
    for part in pieces(shape, 'Polygon'):
        if part.area < 0.1 or not part.intersects(region):
            continue
        # Keep entire buildings at the boundary and preserve their courtyards.
        poly = orient(part, sign=1)
        record = dict(id=fid, name=t.get('name',''), kind=kind, pts=points(poly.exterior.coords)[:-1])
        if poly.interiors:
            record['holes'] = [points(r.coords)[:-1] for r in poly.interiors]
        if building:
            for i in members:
                for n in refs[i]:
                    door_nodes[n] = fid
            if t.get('building:levels','').isdigit():
                record['levels'] = int(t['building:levels'])
            if value := metres(t.get('height')):
                record['height'] = value
        if 'surface' in t:
            record['surface'] = t['surface']
        data[group].append(record)

used = set()
for rel in root.findall('relation'):
    t = tags(rel)
    if t.get('type') != 'multipolygon':
        continue
    rings = {role:[m.get('ref') for m in rel.findall('member') if m.get('role') == role and m.get('ref') in lines] for role in ['outer','inner']}
    if not rings['outer']:
        continue
    outer = list(polygonize([lines[r] for r in rings['outer']]))
    inner = list(polygonize([lines[r] for r in rings['inner']]))
    # Contiguous wings of a single relation share one perimeter.
    for part in pieces(unary_union(outer), 'Polygon'):
        for hole in inner:
            if part.contains(hole):
                part = part.difference(hole)
        polygon(-int(rel.get('id')), {**tags(ways[rings['outer'][0]]), **t}, part, rings['outer'])
    if outer:
        used.update(rings['outer'])
        used.update(rings['inner'])

for i, line in lines.items():
    t = tags(ways[i])
    if line.is_closed and i not in used:
        polygon(int(i), t, Polygon(line.coords), [i])
    if not t.get('highway') or t.get('area') == 'yes':
        continue
    kind = t['highway']
    group = 'paths' if kind in ('footway','path','steps','cycleway','pedestrian') else 'roads'
    for segment in pieces(line.intersection(region), 'LineString'):
        coords = points(segment.coords)
        if len(coords) < 2:
            continue
        item = dict(id=int(i), kind=kind, width=width(t), pts=coords)
        if group == 'roads' or 'name' in t:
            item['name'] = t.get('name','')
        for key in ('surface','footway','service','oneway','covered','bridge','layer','access'):
            if key in t:
                item[key] = t[key]
        if t.get('lanes','').isdigit():
            item['lanes'] = int(t['lanes'])
        data[group].append(item)

for n in root.findall('node'):
    t = tags(n)
    if not t:
        continue
    i = n.get('id')
    if not region.covers(Point(nodes[i])):
        continue
    pt = points([nodes[i]])[0]
    if t.get('natural') == 'tree':
        data['trees'].append(pt)
    if t.get('highway') == 'street_lamp':
        data['lamps'].append(pt)
    if t.get('amenity') == 'bench':
        data['benches'].append(pt)
    if t.get('entrance') and i in door_nodes:
        data['entrances'].append(dict(building=door_nodes[i], kind=t['entrance'], pt=pt))
    if t.get('tourism') == 'artwork' or t.get('man_made') == 'flagpole' or t.get('historic') in ('memorial','monument'):
        kind = t.get('artwork_type') or t.get('man_made') or t.get('memorial') or t.get('historic')
        data['landmarks'].append(dict(id=int(i), name=t.get('name',''), kind=kind, pt=pt))
for group in ('areas','buildings'):
    for item in data[group]:
        assert Polygon(item['pts'],item.get('holes')).is_valid, item['id']
print({k:len(v) for k,v in data.items() if isinstance(v,list)})
Path('quad.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',',':'))+'\n')
