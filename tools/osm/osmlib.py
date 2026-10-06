import xml.etree.ElementTree as ET, math
def load(path):
    r=ET.parse(path).getroot()
    tags=lambda e:{t.get('k'):t.get('v') for t in e.findall('tag')}
    nodes={n.get('id'):(float(n.get('lat')),float(n.get('lon')),tags(n)) for n in r.findall('node')}
    ways={w.get('id'):([nd.get('ref') for nd in w.findall('nd')],tags(w)) for w in r.findall('way')}
    rels={x.get('id'):([(m.get('type'),m.get('ref'),m.get('role')) for m in x.findall('member')],tags(x)) for x in r.findall('relation')}
    return nodes,ways,rels
def proj(lat0,lon0):
    return lambda lat,lon: ((lon-lon0)*111320.0*math.cos(math.radians(lat0)), -(lat-lat0)*110574.0)
def obb(c):
    best=None
    for a in range(0,180):
        r=math.radians(a); u=(math.cos(r),math.sin(r)); v=(-u[1],u[0])
        pu=[x*u[0]+z*u[1] for x,z in c]; pv=[x*v[0]+z*v[1] for x,z in c]
        ar=(max(pu)-min(pu))*(max(pv)-min(pv))
        if not best or ar<best[0]: best=(ar,a,max(pu)-min(pu),max(pv)-min(pv))
    return best[1:]
