"""OpenStreetMap extract -> compact site geometry for one Kumbh zone.

Usage: python3 tools/osm2site.py map.osm site.json LAT LON ROT X0 X1 Z0 Z1 [DX DZ]

DX/DZ shift the result so the map origin lands on the builder's own origin.

LAT/LON is the zone origin.  ROT (degrees) turns true bearings into the
zone frame: the kit builds everything axis-aligned with temples facing
+-z, so a zone whose temples face east is authored with local -z = east
(ROT = 90).  The app turns the sun by the same angle, so the light still
comes from the real sky.  Output coordinates are metres, 0.1 m precision,
clipped to the X0..X1 / Z0..Z1 rectangle.

Map data (c) OpenStreetMap contributors, ODbL 1.0.
"""
import sys, json, math
import xml.etree.ElementTree as ET

src, out, lat0, lon0, rot, x0, x1, z0, z1 = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:10])
DX, DZ = (float(sys.argv[10]), float(sys.argv[11])) if len(sys.argv) > 11 else (0.0, 0.0)
root = ET.parse(src).getroot()
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.findall('node')}
ntags = {n.get('id'): tags(n) for n in root.findall('node')}
ways = {w.get('id'): ([nd.get('ref') for nd in w.findall('nd')], tags(w)) for w in root.findall('way')}
rels = [([(m.get('type'), m.get('ref'), m.get('role')) for m in r.findall('member')], tags(r)) for r in root.findall('relation')]

c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
def P(i):
    lat, lon = nodes[i]
    e = (lon - lon0) * 111320.0 * math.cos(math.radians(lat0))   # east
    so = -(lat - lat0) * 110574.0                                # south
    return (round(e * c + so * s + DX, 1), round(-e * s + so * c + DZ, 1))  # three.js rotation about +y, then the shift

def clip(poly):
    """Sutherland-Hodgman against the zone rectangle."""
    for axis, lim, keep in ((0, x0, 1), (0, x1, -1), (1, z0, 1), (1, z1, -1)):
        if not poly: break
        res, n = [], len(poly)
        inside = lambda p: (p[axis] - lim) * keep >= 0
        for i in range(n):
            a, b = poly[i - 1], poly[i]
            if inside(b):
                if not inside(a): res.append(cut(a, b, axis, lim))
                res.append(b)
            elif inside(a): res.append(cut(a, b, axis, lim))
        poly = res
    return poly
def cut(a, b, axis, lim):
    t = (lim - a[axis]) / (b[axis] - a[axis])
    p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    return (round(p[0], 1), round(p[1], 1))
def inbox(p, m=0): return x0 - m <= p[0] <= x1 + m and z0 - m <= p[1] <= z1 + m
def ring(ids):
    pts = [P(i) for i in ids if i in nodes]
    if len(pts) > 1 and pts[0] == pts[-1]: pts = pts[:-1]
    return pts

water, buildings, roads, named, bridges = [], [], [], [], []
used = set()
for members, t in rels:                      # multipolygon water (the pool below the bridge)
    if t.get('natural') == 'water':
        for ty, ref, role in members:
            if ty == 'way' and role == 'outer' and ref in ways:
                p = clip(ring(ways[ref][0]))
                if len(p) > 2: water.append({'name': t.get('name', ''), 'p': p}); used.add(ref)
for wid, (ids, t) in ways.items():
    if wid in used: continue
    closed = len(ids) > 3 and ids[0] == ids[-1]
    if t.get('natural') == 'water' and closed:
        p = clip(ring(ids))
        if len(p) > 2: water.append({'name': t.get('name', ''), 'p': p})
    elif t.get('man_made') == 'bridge' and closed:
        p = clip(ring(ids))
        if len(p) > 2: bridges.append({'name': t.get('name', ''), 'p': p})
    elif 'building' in t and closed or t.get('amenity') == 'place_of_worship' and closed:
        p = ring(ids)
        if len(p) > 2 and all(inbox(q) for q in p):
            b = {'p': p}
            if t.get('building:levels'): b['lv'] = t['building:levels']
            if t.get('amenity') == 'place_of_worship' or t.get('building') in ('temple', 'religious'):
                b['temple'] = 1
            if t.get('name'): b['name'] = t['name']
            buildings.append(b)
    elif 'highway' in t and not closed and t['highway'] not in ('footway', 'steps', 'path', 'service', 'track'):
        p = [P(i) for i in ids if i in nodes]
        if any(inbox(q) for q in p):
            roads.append({'k': t['highway'], 'name': t.get('name', ''), 'p': p, 'bridge': 1 if t.get('bridge') else 0})
for i, t in ntags.items():
    if t.get('name') and (t.get('amenity') == 'place_of_worship' or t.get('tourism') or t.get('historic') or t.get('place') == 'locality'):
        p = P(i)
        if inbox(p): named.append({'name': t['name'], 'x': p[0], 'z': p[1]})

json.dump({'origin': [lat0, lon0], 'rot': rot, 'bounds': [x0, x1, z0, z1],
           'attribution': 'Map data (c) OpenStreetMap contributors, ODbL',
           'water': water, 'bridges': bridges, 'buildings': buildings, 'roads': roads, 'named': named},
          open(out, 'w'), separators=(',', ':'))
print(out, {k: len(v) for k, v in [('water', water), ('bridges', bridges), ('buildings', buildings), ('roads', roads), ('named', named)]})
