# Adera Partner GmbH - Haustechnik "Ablauf": ein Badezimmer, 7 Bauphasen, identische Kamera.
#   blender -b -t 3 -P bad.py -- --phase 3 --out /pfad/03.png [--preview] [--cache DIR]
# --out *.webp schreibt direkt WebP (Qualitaet 80). Texturen/HDRI: Poly Haven (CC0).
import bpy, bmesh, math, os, sys, json, hashlib, argparse, urllib.request, tempfile, random
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
import numpy as np


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(prog='bad.py')
    ap.add_argument('--phase', type=int, required=True, choices=range(1, 8))
    ap.add_argument('--out', required=True)
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--cache', default=os.path.expanduser('~/.cache/adera-bad'))
    ap.add_argument('--samples', type=int, default=0)
    ap.add_argument('--pct', type=int, default=0)
    return ap.parse_args(argv)


A = parse_args()
P = A.phase


def ph(a, b=7):
    return a <= P <= b


# ----------------------------------------------------------------------------- Downloads
UA = {'User-Agent': 'asset-downloader/1.0'}
TEXTURES = {
    'concrete_wall_008': '2k',   # Betondecke mit Schaltafelstoessen
    'concrete_floor_02': '2k',   # Rohdecke
    'plaster_grey_04': '2k',     # Unterlagsboden / Grundputz
    'white_plaster_02': '2k',    # Wolkenstruktur der Steinoptik-Platten
    'oak_veneer_01': '2k',       # Eichenfurnier Waschtisch
    'rough_concrete': '1k',      # Korn fuer Backstein
}
HDRI = ('blaubeuren_outskirts', '2k')
MAPS = {'diff': 'Diffuse', 'rough': 'Rough', 'nor': 'nor_gl'}


def _get(url):
    if not (url.startswith('https://api.polyhaven.com/') or url.startswith('https://dl.polyhaven.org/')):
        raise RuntimeError('unerwarteter Host: ' + url)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        return r.read()


def _save(fn, ent):
    data = _get(ent['url'])
    if hashlib.md5(data).hexdigest() != ent['md5']:
        raise RuntimeError('MD5 falsch: ' + fn)
    with open(fn + '.part', 'wb') as f:
        f.write(data)
    os.replace(fn + '.part', fn)


def fetch_assets(cache):
    os.makedirs(cache, exist_ok=True)
    paths = {}
    for tid, res in TEXTURES.items():
        info = None
        for key, mname in MAPS.items():
            fn = os.path.join(cache, f'{tid}_{key}_{res}.jpg')
            if not os.path.exists(fn):
                if info is None:
                    info = json.loads(_get('https://api.polyhaven.com/files/' + tid))
                print('lade', fn)
                _save(fn, info[mname][res]['jpg'])
            paths[(tid, key)] = fn
    hid, hres = HDRI
    fn = os.path.join(cache, f'{hid}_{hres}.hdr')
    if not os.path.exists(fn):
        info = json.loads(_get('https://api.polyhaven.com/files/' + hid))
        print('lade', fn)
        _save(fn, info['hdri'][hres]['hdr'])
    paths['hdri'] = fn
    return paths


TEX = fetch_assets(A.cache)

# ----------------------------------------------------------------------------- Masse
W, D, H = 2.40, 3.00, 2.70          # Raum innen (x, y), Rohbau Decke-Decke
FFB = 0.13                          # fertiger Boden ueber Rohdecke
VW = 2.80                           # Vorderkante Vorwand-Rahmen
VB = 2.775                          # Vorderkante Beplankung
X_SH, X_WC, X_FL, X_LAV = 0.47, 1.33, 1.665, 2.03
Y_FL = 2.91
WIN = (1.10, 1.90, 1.15, 2.30)      # Fenster: y0, y1, z0, z1 (rechte Wand)
DOOR = (1.07, 1.97, 2.10)
CAM = (1.52, -0.06, 1.52)

sc = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
COL = sc.collection

# ----------------------------------------------------------------------------- Node helpers


def put(nt, sock, v):
    if isinstance(v, bpy.types.NodeSocket):
        nt.links.new(v, sock)
    elif v is not None:
        sock.default_value = v


def node(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items():
        if k in n.inputs:
            put(nt, n.inputs[k], v)
        else:
            setattr(n, k, v)
    return n


def MATH(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new('ShaderNodeMath')
    n.operation = op
    n.use_clamp = clamp
    put(nt, n.inputs[0], a)
    if b is not None:
        put(nt, n.inputs[1], b)
    return n.outputs[0]


def MR(nt, v, a, b, c=0.0, d=1.0, clamp=True):
    n = nt.nodes.new('ShaderNodeMapRange')
    n.clamp = clamp
    put(nt, n.inputs['Value'], v)
    n.inputs['From Min'].default_value = a
    n.inputs['From Max'].default_value = b
    n.inputs['To Min'].default_value = c
    n.inputs['To Max'].default_value = d
    return n.outputs['Result']


def _sock(socks, name, typ):
    for s in socks:
        if s.name == name and s.type == typ:
            return s
    raise KeyError(name)


def MIX(nt, f, a, b, mode='MIX'):
    n = nt.nodes.new('ShaderNodeMix')
    n.data_type = 'RGBA'
    n.blend_type = mode
    put(nt, n.inputs['Factor'], f)
    put(nt, _sock(n.inputs, 'A', 'RGBA'), a)
    put(nt, _sock(n.inputs, 'B', 'RGBA'), b)
    return _sock(n.outputs, 'Result', 'RGBA')


def MIXF(nt, f, a, b):
    n = nt.nodes.new('ShaderNodeMix')
    n.data_type = 'FLOAT'
    put(nt, n.inputs['Factor'], f)
    put(nt, _sock(n.inputs, 'A', 'VALUE'), a)
    put(nt, _sock(n.inputs, 'B', 'VALUE'), b)
    return _sock(n.outputs, 'Result', 'VALUE')


def VADD(nt, a, b):
    n = nt.nodes.new('ShaderNodeVectorMath')
    n.operation = 'ADD'
    put(nt, n.inputs[0], a)
    put(nt, n.inputs[1], b)
    return n.outputs[0]


def SEP(nt, v):
    n = nt.nodes.new('ShaderNodeSeparateXYZ')
    put(nt, n.inputs[0], v)
    return n.outputs


def COMB(nt, x, y, z):
    n = nt.nodes.new('ShaderNodeCombineXYZ')
    put(nt, n.inputs[0], x)
    put(nt, n.inputs[1], y)
    put(nt, n.inputs[2], z)
    return n.outputs[0]


def TC(nt, out='Object'):
    return nt.nodes.new('ShaderNodeTexCoord').outputs[out]


def MAP(nt, v, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
    n = nt.nodes.new('ShaderNodeMapping')
    put(nt, n.inputs['Vector'], v)
    n.inputs['Scale'].default_value = scale
    n.inputs['Location'].default_value = loc
    n.inputs['Rotation'].default_value = rot
    return n.outputs[0]


def NOISE(nt, v, scale, detail=4.0, rough=0.55, out='Fac'):
    n = nt.nodes.new('ShaderNodeTexNoise')
    put(nt, n.inputs['Vector'], v)
    n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rough
    return n.outputs[out]


def VORO(nt, v, scale, out='Distance', feature='F1', rand=1.0):
    n = nt.nodes.new('ShaderNodeTexVoronoi')
    n.feature = feature
    put(nt, n.inputs['Vector'], v)
    n.inputs['Scale'].default_value = scale
    n.inputs['Randomness'].default_value = rand
    return n.outputs[out]


_imgcache = {}


def IMG(nt, path, v, cs='sRGB', proj='FLAT', blend=0.2):
    if path not in _imgcache:
        im = bpy.data.images.load(path, check_existing=True)
        im.colorspace_settings.name = cs
        _imgcache[path] = im
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = _imgcache[path]
    n.projection = proj
    n.projection_blend = blend
    put(nt, n.inputs['Vector'], v)
    return n


def HSV(nt, col, h=0.5, s=1.0, v=1.0):
    n = nt.nodes.new('ShaderNodeHueSaturation')
    put(nt, n.inputs['Color'], col)
    n.inputs['Hue'].default_value = h
    n.inputs['Saturation'].default_value = s
    n.inputs['Value'].default_value = v
    return n.outputs['Color']


def BUMP(nt, h, strength=0.5, dist=0.002, normal=None):
    n = nt.nodes.new('ShaderNodeBump')
    put(nt, n.inputs['Height'], h)
    n.inputs['Strength'].default_value = strength
    n.inputs['Distance'].default_value = dist
    if normal is not None:
        put(nt, n.inputs['Normal'], normal)
    return n.outputs['Normal']


def NMAP(nt, col, strength=1.0):
    n = nt.nodes.new('ShaderNodeNormalMap')
    put(nt, n.inputs['Color'], col)
    n.inputs['Strength'].default_value = strength
    return n.outputs['Normal']


def new_mat(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*base, 1.0) if len(base) == 3 else base
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in kw.items():
        put(nt, b.inputs[k], v)
    return m, nt, b


def dustify(m, amount=0.6, scale=4.0, dust=(0.60, 0.58, 0.54), side=0.12):
    """Baustaub: v.a. auf nach oben gerichteten Flaechen, fleckig."""
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    bc = b.inputs['Base Color']
    base = bc.links[0].from_socket if bc.is_linked else tuple(bc.default_value)
    rr = b.inputs['Roughness']
    rbase = rr.links[0].from_socket if rr.is_linked else rr.default_value
    nz = SEP(nt, nt.nodes.new('ShaderNodeNewGeometry').outputs['Normal'])[2]
    up = MR(nt, nz, 0.15, 0.95, side, 1.0)
    nn = MR(nt, NOISE(nt, TC(nt), scale, 6.0, 0.6), 0.38, 0.72, 0.15, 1.0)
    f = MATH(nt, 'MULTIPLY', MATH(nt, 'MULTIPLY', up, nn), amount, clamp=True)
    put(nt, bc, MIX(nt, f, base, (*dust, 1.0)))
    put(nt, rr, MIXF(nt, f, rbase, 0.95))
    return m


def plastic(name, col, rough=0.42, dust=0.0):
    m, nt, b = new_mat(name, col, rough)
    rv = MR(nt, NOISE(nt, TC(nt), 18.0, 3.0), 0.3, 0.7, rough * 0.8, rough * 1.25)
    put(nt, b.inputs['Roughness'], rv)
    if dust:
        dustify(m, dust)
    return m


# ----------------------------------------------------------------------------- Materialien
MAT = {}


def m_brick():
    m, nt, b = new_mat('Backstein', rough=0.9)
    o = SEP(nt, TC(nt))
    u = MATH(nt, 'ADD', o[0], o[1])
    vec = COMB(nt, u, o[2], 0.0)
    br = node(nt, 'ShaderNodeTexBrick', Vector=vec, Scale=1.0)
    br.inputs['Mortar Size'].default_value = 0.011
    br.inputs['Mortar Smooth'].default_value = 0.35
    br.inputs['Brick Width'].default_value = 0.30
    br.inputs['Row Height'].default_value = 0.20
    br.inputs['Bias'].default_value = 0.0
    br.inputs['Color1'].default_value = (0.44, 0.175, 0.09, 1)
    br.inputs['Color2'].default_value = (0.58, 0.27, 0.145, 1)
    br.inputs['Mortar'].default_value = (0.36, 0.35, 0.33, 1)
    br.offset = 0.5
    br.offset_frequency = 2
    mort = br.outputs['Fac']
    # Moertelbatzen: Rauschen in Fugennaehe
    smear = MR(nt, NOISE(nt, MAP(nt, TC(nt), (1, 1, 2.5)), 7.0, 8.0, 0.72), 0.60, 0.68)
    near = MR(nt, NOISE(nt, TC(nt), 22.0, 4.0, 0.6), 0.45, 0.62)
    mort2 = MATH(nt, 'MAXIMUM', mort, MATH(nt, 'MULTIPLY', MATH(nt, 'MAXIMUM', smear, MATH(nt, 'MULTIPLY', mort, near)), 0.9))
    grain = IMG(nt, TEX[('rough_concrete', 'diff')], MAP(nt, TC(nt), (1 / 0.6,) * 3), proj='BOX', blend=0.3)
    gval = SEP(nt, grain.outputs['Color'])[0]
    patch = MR(nt, NOISE(nt, TC(nt), 1.6, 4.0), 0.3, 0.7, 0.80, 1.10)
    burn = MR(nt, NOISE(nt, TC(nt), 6.0, 3.0), 0.55, 0.75, 1.0, 0.78)
    brickc = MIX(nt, 1.0, br.outputs['Color'], COMB(nt, patch, patch, patch), 'MULTIPLY')
    brickc = MIX(nt, 1.0, brickc, COMB(nt, burn, burn, burn), 'MULTIPLY')
    brickc = MIX(nt, 0.7, brickc, grain.outputs['Color'], 'OVERLAY')
    # Staubschleier unten an der Wand
    low = MR(nt, o[2], 0.0, 0.6, 0.35, 0.0)
    brickc = MIX(nt, MATH(nt, 'MULTIPLY', low, MR(nt, NOISE(nt, TC(nt), 3.0, 4.0), 0.3, 0.7)), brickc, (0.55, 0.50, 0.46, 1))
    mortc = MIX(nt, 0.6, (0.40, 0.39, 0.37, 1), grain.outputs['Color'], 'OVERLAY')
    col = MIX(nt, mort2, brickc, mortc)
    put(nt, b.inputs['Base Color'], col)
    put(nt, b.inputs['Roughness'], MR(nt, gval, 0.2, 0.8, 0.82, 0.97))
    # Rillen der Backsteinflaeche + vertiefte Fugen + Korn
    groove = MATH(nt, 'SINE', MATH(nt, 'MULTIPLY', o[2], 2 * math.pi / 0.0125))
    h = MATH(nt, 'ADD', MATH(nt, 'MULTIPLY', MATH(nt, 'SUBTRACT', 1.0, mort2), 1.0),
             MATH(nt, 'ADD', MATH(nt, 'MULTIPLY', groove, 0.10), MATH(nt, 'MULTIPLY', gval, 0.35)))
    put(nt, b.inputs['Normal'], BUMP(nt, h, 0.7, 0.005))
    return m


def m_block():
    """Modulbackstein (Sicht 29 x 19 cm): eigene Brennfarbe/Rauheit pro Stein, Rillen, Abplatzer, Moertelreste, Staub."""
    m, nt, b = new_mat('Backstein', rough=0.88)
    tc = TC(nt)                                   # lokal: x Laenge, z Hoehe, Sichtflaeche bei y=0
    o = SEP(nt, tc)
    rnd = nt.nodes.new('ShaderNodeObjectInfo').outputs['Random']
    r2 = MATH(nt, 'FRACT', MATH(nt, 'MULTIPLY', rnd, 7.31))
    r3 = MATH(nt, 'FRACT', MATH(nt, 'MULTIPLY', rnd, 13.71))
    lv = VADD(nt, tc, COMB(nt, MATH(nt, 'MULTIPLY', rnd, 23.0), MATH(nt, 'MULTIPLY', r2, 17.0), MATH(nt, 'MULTIPLY', r3, 11.0)))
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    gp = SEP(nt, geo.outputs['Position'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    stops = ((0.0, (0.30, 0.10, 0.05)), (0.2, (0.40, 0.14, 0.065)), (0.48, (0.47, 0.175, 0.08)),
             (0.75, (0.53, 0.215, 0.10)), (0.92, (0.57, 0.26, 0.13)), (1.0, (0.52, 0.27, 0.16)))
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
    for pos, c in stops[1:-1]:
        cr.elements.new(pos).color = (*c, 1)
    nt.links.new(rnd, ramp.inputs['Fac'])
    col = ramp.outputs['Color']
    cloud = MR(nt, NOISE(nt, lv, 7.0, 5.0, 0.6), 0.3, 0.7, 0.84, 1.12)
    burn = MR(nt, NOISE(nt, lv, 3.5, 3.0, 0.5), 0.6, 0.76, 1.0, 0.70)
    col = MIX(nt, 1.0, col, COMB(nt, cloud, cloud, cloud), 'MULTIPLY')
    col = MIX(nt, 1.0, col, COMB(nt, burn, burn, burn), 'MULTIPLY')
    grain = IMG(nt, TEX[('rough_concrete', 'diff')], MAP(nt, lv, (1 / 0.45,) * 3), proj='BOX', blend=0.3)
    gval = SEP(nt, grain.outputs['Color'])[0]
    col = MIX(nt, 0.5, col, grain.outputs['Color'], 'OVERLAY')
    # Rillen (waagrecht, ca. 13.5 mm), stellenweise abgerieben
    ph = MATH(nt, 'FRACT', MATH(nt, 'DIVIDE', gp[2], 0.0135))
    tri = MATH(nt, 'ABSOLUTE', MATH(nt, 'SUBTRACT', ph, 0.5))
    rib = MR(nt, tri, 0.24, 0.38, 1.0, 0.0)
    worn = MR(nt, NOISE(nt, lv, 12.0, 4.0, 0.6), 0.56, 0.74, 1.0, 0.3)
    ribh = MATH(nt, 'MULTIPLY', rib, worn)
    gro = MR(nt, ribh, 0.0, 1.0, 0.80, 1.0)
    col = MIX(nt, 1.0, col, COMB(nt, gro, gro, gro), 'MULTIPLY')
    # Abplatzer an den Kanten (frischer, heller Scherben)
    ex = MATH(nt, 'SUBTRACT', 0.145, MATH(nt, 'ABSOLUTE', o[0]))
    ez = MATH(nt, 'SUBTRACT', 0.095, MATH(nt, 'ABSOLUTE', o[2]))
    ed = MATH(nt, 'MINIMUM', ex, ez)
    reach = MATH(nt, 'MULTIPLY', MR(nt, NOISE(nt, lv, 30.0, 3.0, 0.6), 0.52, 0.78, 0.0, 1.0), 0.016)
    chip = MR(nt, MATH(nt, 'SUBTRACT', ed, reach), -0.001, 0.001, 1.0, 0.0)
    chip = MATH(nt, 'MULTIPLY', chip, MR(nt, reach, 0.0005, 0.002, 0.0, 1.0))
    col = MIX(nt, MATH(nt, 'MULTIPLY', chip, 0.85), col, (0.66, 0.34, 0.20, 1))
    # Moertelreste: an Lagerfugen herausgedrueckt und verstrichen, vereinzelte Flecken
    bedz = MATH(nt, 'SUBTRACT', 0.095, MATH(nt, 'ABSOLUTE', o[2]))
    sreach = MATH(nt, 'MULTIPLY', MR(nt, NOISE(nt, lv, 16.0, 5.0, 0.65), 0.45, 0.78, 0.0, 1.0), 0.035)
    smear = MR(nt, MATH(nt, 'SUBTRACT', bedz, sreach), -0.002, 0.002, 1.0, 0.0)
    smear = MATH(nt, 'MULTIPLY', smear, MR(nt, sreach, 0.001, 0.004, 0.0, 1.0))
    smear = MATH(nt, 'MULTIPLY', smear, MR(nt, r2, 0.15, 0.6, 0.25, 1.0))
    blot = MR(nt, NOISE(nt, lv, 4.0, 6.0, 0.7), 0.67, 0.71, 0.0, 0.8)
    smear = MATH(nt, 'MAXIMUM', smear, MATH(nt, 'MULTIPLY', blot, MR(nt, r3, 0.5, 0.9, 0.0, 1.0)))
    film = MR(nt, NOISE(nt, lv, 60.0, 3.0, 0.6), 0.35, 0.65, 0.55, 0.95)
    col = MIX(nt, MATH(nt, 'MULTIPLY', smear, MATH(nt, 'MULTIPLY', film, 0.85)), col, (0.36, 0.35, 0.325, 1))
    # Baustaub: fleckiger Schleier, unten staerker
    dn = MR(nt, NOISE(nt, geo.outputs['Position'], 2.2, 4.0, 0.6), 0.35, 0.72, 0.03, 0.15)
    low = MR(nt, gp[2], 0.0, 0.55, 0.30, 0.0)
    dust = MATH(nt, 'MINIMUM', MATH(nt, 'ADD', dn, low), 0.6)
    col = MIX(nt, dust, col, (0.60, 0.555, 0.50, 1))
    put(nt, b.inputs['Base Color'], col)
    rough = MR(nt, r3, 0.0, 1.0, 0.76, 0.92)
    rough = MIXF(nt, MATH(nt, 'MAXIMUM', chip, smear), rough, 0.97)
    rough = MIXF(nt, dust, rough, 0.95)
    put(nt, b.inputs['Roughness'], rough)
    hgt = MATH(nt, 'ADD', MATH(nt, 'MULTIPLY', ribh, 0.9), MATH(nt, 'MULTIPLY', gval, 0.35))
    hgt = MATH(nt, 'SUBTRACT', hgt, MATH(nt, 'MULTIPLY', chip, 1.2))
    hgt = MATH(nt, 'ADD', hgt, MATH(nt, 'MULTIPLY', smear, MATH(nt, 'ADD', 0.4, MATH(nt, 'MULTIPLY', film, 0.6))))
    put(nt, b.inputs['Normal'], BUMP(nt, hgt, 0.85, 0.0016))
    return m


def m_wallmortar():
    """Mauermoertel in den zurueckliegenden Fugen: grau, sandig, klumpig."""
    m, nt, b = new_mat('Mauermoertel', (0.30, 0.295, 0.28), 0.95)
    tc = TC(nt)
    grain = IMG(nt, TEX[('rough_concrete', 'diff')], MAP(nt, tc, (1 / 0.3,) * 3), proj='BOX', blend=0.3)
    col = MIX(nt, 0.75, (0.29, 0.285, 0.265, 1), grain.outputs['Color'], 'OVERLAY')
    patch = MR(nt, NOISE(nt, tc, 5.0, 4.0), 0.3, 0.7, 0.78, 1.12)
    col = MIX(nt, 1.0, col, COMB(nt, patch, patch, patch), 'MULTIPLY')
    put(nt, b.inputs['Base Color'], col)
    h = MATH(nt, 'ADD', NOISE(nt, tc, 90.0, 5.0, 0.7), MATH(nt, 'MULTIPLY', NOISE(nt, tc, 14.0, 3.0), 1.6))
    put(nt, b.inputs['Normal'], BUMP(nt, h, 0.9, 0.003))
    return m


def m_mark(name, col, soft=0.5, gaps=0.0, amax=0.85, fade=False):
    """Matte Markierung ohne Emission (Kreide/Spray): weicher, unregelmaessiger Rand, Pulverkorn."""
    m, nt, b = new_mat(name, col, 0.93)
    put(nt, b.inputs['Specular IOR Level'], 0.2)
    uv = SEP(nt, TC(nt, 'UV'))                       # x quer 0..1, y Laenge in m
    across = MATH(nt, 'MULTIPLY', MATH(nt, 'ABSOLUTE', MATH(nt, 'SUBTRACT', uv[0], 0.5)), 2.0)
    along = COMB(nt, uv[1], 0.0, 0.0)
    wob = MR(nt, NOISE(nt, along, 8.0, 3.0, 0.6), 0.3, 0.7, 0.40, 0.85)
    core = MR(nt, MATH(nt, 'DIVIDE', across, wob), 1.0 - soft, 1.0, 1.0, 0.0)
    pw = MR(nt, NOISE(nt, TC(nt), 700.0, 2.0, 0.5), 0.35, 0.65, 0.45, 1.0)
    a = MATH(nt, 'MULTIPLY', core, pw)
    if gaps > 0:
        a = MATH(nt, 'MULTIPLY', a, MR(nt, NOISE(nt, along, 5.0, 2.0, 0.5), 0.32, 0.32 + gaps, 0.5, 1.0))
    if fade:
        uvm = nt.nodes.new('ShaderNodeUVMap')
        uvm.uv_map = 'Ends'
        f = SEP(nt, uvm.outputs['UV'])[0]
        a = MATH(nt, 'MULTIPLY', a, MR(nt, MATH(nt, 'MINIMUM', f, MATH(nt, 'SUBTRACT', 1.0, f)), 0.0, 0.10, 0.15, 1.0))
    put(nt, b.inputs['Alpha'], MATH(nt, 'MULTIPLY', a, amax, clamp=True))
    return m


def m_concrete_ceiling():
    m, nt, b = new_mat('Betondecke', rough=0.8)
    v = MAP(nt, TC(nt), (1 / 2.71,) * 3, rot=(0, 0, 0.0))
    d = IMG(nt, TEX[('concrete_wall_008', 'diff')], v, proj='BOX')
    r = IMG(nt, TEX[('concrete_wall_008', 'rough')], v, 'Non-Color', proj='BOX')
    n = IMG(nt, TEX[('concrete_wall_008', 'nor')], v, 'Non-Color', proj='BOX')
    put(nt, b.inputs['Base Color'], HSV(nt, d.outputs['Color'], 0.5, 0.25, 1.05))
    put(nt, b.inputs['Roughness'], r.outputs['Color'])
    put(nt, b.inputs['Normal'], NMAP(nt, n.outputs['Color'], 0.8))
    return m


def m_concrete_wallband():
    m = m_concrete_ceiling().copy()
    m.name = 'Betonband'
    return m


FP_CACHE = {}


def footprint_image():
    """Schuhabdruecke im Baustaub, Bild deckt x 0..2.4, y -0.2..3.0 ab."""
    if 'fp' in FP_CACHE:
        return FP_CACHE['fp']
    Wp, Hp = 960, 1280
    X0, X1, Y0, Y1 = 0.0, 2.4, -0.2, 3.0
    yy, xx = np.mgrid[0:Hp, 0:Wp].astype(np.float32)
    X = X0 + (xx + 0.5) / Wp * (X1 - X0)
    Y = Y0 + (yy + 0.5) / Hp * (Y1 - Y0)
    acc = np.zeros((Hp, Wp), np.float32)
    rng = np.random.default_rng(11)

    def foot(cx, cy, ang, k):
        r = 0.2
        sl = (np.abs(X - cx) < r) & (np.abs(Y - cy) < r)
        if not sl.any():
            return
        ca, sa = math.cos(ang), math.sin(ang)
        dx, dy = X[sl] - cx, Y[sl] - cy
        u = dx * ca + dy * sa
        v = -dx * sa + dy * ca
        fore = ((u - 0.055) / 0.095) ** 2 + (v / 0.05) ** 2 < 1
        heel = ((u + 0.10) / 0.048) ** 2 + (v / 0.04) ** 2 < 1
        tread = (np.sin(u * 2 * math.pi / 0.014 + np.sin(v * 60) * 0.6) > -0.1)
        val = (fore | heel) * (0.55 + 0.45 * tread) * k
        acc[sl] = np.maximum(acc[sl], val)

    def walk(p0, p1, stride=0.62, k=0.9):
        p0, p1 = np.array(p0), np.array(p1)
        L = np.linalg.norm(p1 - p0)
        dvec = (p1 - p0) / L
        nrm = np.array([-dvec[1], dvec[0]])
        ang = math.atan2(dvec[1], dvec[0])
        n = int(L / (stride / 2))
        for i in range(n + 1):
            side = 1 if i % 2 else -1
            p = p0 + dvec * i * stride / 2 + nrm * side * 0.085
            foot(p[0], p[1], ang + rng.normal(0, 0.12) + side * 0.08, k * rng.uniform(0.6, 1.0))

    walk((1.5, -0.1), (0.75, 2.45))
    walk((1.62, 0.0), (1.30, 2.60), k=0.75)
    walk((1.45, 0.05), (2.05, 2.50), k=0.65)
    walk((2.0, 2.45), (1.2, 0.2), k=0.5)
    for i in range(14):
        foot(rng.uniform(0.3, 2.2), rng.uniform(1.9, 2.65), rng.uniform(0, 6.28), rng.uniform(0.3, 0.8))
    # leicht weichzeichnen
    for _ in range(2):
        acc = (acc + np.roll(acc, 1, 0) + np.roll(acc, -1, 0) + np.roll(acc, 1, 1) + np.roll(acc, -1, 1)) / 5
    img = bpy.data.images.new('Fussabdruecke', Wp, Hp, alpha=False, float_buffer=True)
    rgba = np.zeros((Hp, Wp, 4), np.float32)
    rgba[..., 0] = rgba[..., 1] = rgba[..., 2] = acc
    rgba[..., 3] = 1
    img.colorspace_settings.name = 'Non-Color'  # vor den Pixeln setzen, sonst wird der Puffer verworfen
    img.pixels.foreach_set(rgba.ravel())
    FP_CACHE['fp'] = (img, (X0, X1, Y0, Y1))
    return FP_CACHE['fp']


def fp_mask(nt, tc):
    img, (X0, X1, Y0, Y1) = footprint_image()
    fv = MAP(nt, tc, (1 / (X1 - X0), 1 / (Y1 - Y0), 1), loc=(-X0 / (X1 - X0), -Y0 / (Y1 - Y0), 0))
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = img
    n.extension = 'CLIP'
    put(nt, n.inputs['Vector'], fv)
    return SEP(nt, n.outputs['Color'])[0]


def m_slab():
    m, nt, b = new_mat('Rohdecke', rough=0.9)
    tc = TC(nt)
    v = MAP(nt, tc, (1 / 2.0,) * 3)
    d = IMG(nt, TEX[('concrete_floor_02', 'diff')], v)
    r = IMG(nt, TEX[('concrete_floor_02', 'rough')], v, 'Non-Color')
    n = IMG(nt, TEX[('concrete_floor_02', 'nor')], v, 'Non-Color')
    base = HSV(nt, d.outputs['Color'], 0.5, 0.25, 1.55)
    fp = fp_mask(nt, tc) if P <= 5 else 0.0
    # Staub: grossflaechig fleckig + mehr an den Waenden
    o = SEP(nt, tc)
    edge = MATH(nt, 'MINIMUM', MATH(nt, 'MINIMUM', o[0], MATH(nt, 'SUBTRACT', W, o[0])), MATH(nt, 'SUBTRACT', D, o[1]))
    edgef = MR(nt, edge, 0.0, 0.35, 0.35, 0.0)
    dn = MR(nt, NOISE(nt, tc, 2.2, 6.0, 0.62), 0.35, 0.68, 0.25, 0.85)
    dust = MATH(nt, 'MINIMUM', MATH(nt, 'ADD', dn, edgef), 1.0)
    dust = MATH(nt, 'MULTIPLY', dust, MATH(nt, 'SUBTRACT', 1.0, MATH(nt, 'MULTIPLY', fp, 0.75)))
    col = MIX(nt, dust, base, (0.62, 0.60, 0.565, 1))
    col = MIX(nt, MATH(nt, 'MULTIPLY', fp, 0.25), col, (0.30, 0.29, 0.28, 1), 'MULTIPLY')
    put(nt, b.inputs['Base Color'], col)
    put(nt, b.inputs['Roughness'], MIXF(nt, dust, MR(nt, SEP(nt, r.outputs['Color'])[0], 0, 1, 0.7, 0.92), 0.97))
    put(nt, b.inputs['Normal'], NMAP(nt, n.outputs['Color'], 1.2))
    return m


def m_galv(name='Stahl verzinkt', col=(0.60, 0.62, 0.64), dust=0.35):
    m, nt, b = new_mat(name, col, 0.35, 1.0)
    tc = TC(nt)
    cell = VORO(nt, MAP(nt, tc, (1, 1, 1)), 140.0, 'Color')
    cv = SEP(nt, cell)[0]
    cn = MR(nt, NOISE(nt, tc, 9.0, 4.0), 0.3, 0.7, 0.0, 1.0)
    put(nt, b.inputs['Roughness'], MIXF(nt, 0.5, MR(nt, cv, 0, 1, 0.30, 0.40), MR(nt, cn, 0, 1, 0.28, 0.45)))
    c2 = MR(nt, cv, 0, 1, 0.965, 1.02)
    put(nt, b.inputs['Base Color'], MIX(nt, 1.0, (*col, 1), COMB(nt, c2, c2, c2), 'MULTIPLY'))
    put(nt, b.inputs['Normal'], BUMP(nt, NOISE(nt, tc, 300.0, 2.0), 0.08, 0.001))
    if dust:
        dustify(m, dust, side=0.05)
    return m


def m_pe(name='PE schwarz', dust=0.45):
    m, nt, b = new_mat(name, (0.022, 0.022, 0.024), 0.38)
    tc = TC(nt)
    put(nt, b.inputs['Roughness'], MR(nt, NOISE(nt, tc, 6.0, 4.0), 0.3, 0.7, 0.3, 0.5))
    put(nt, b.inputs['Normal'], BUMP(nt, NOISE(nt, tc, 40.0, 3.0), 0.05, 0.001))
    dustify(m, dust, scale=6.0, side=0.15)
    return m


def m_corrugated(name, col):
    m, nt, b = new_mat(name, col, 0.42)
    uv = SEP(nt, TC(nt, 'UV'))
    rib = MATH(nt, 'SINE', MATH(nt, 'MULTIPLY', uv[1], 2 * math.pi / 0.0062))
    put(nt, b.inputs['Normal'], BUMP(nt, rib, 0.6, 0.0012))
    dustify(m, 0.35, scale=5.0, side=0.1)
    return m


def m_spiral():
    m, nt, b = new_mat('Wickelfalzrohr', (0.66, 0.68, 0.70), 0.3, 1.0)
    uv = SEP(nt, TC(nt, 'UV'))
    ph_ = MATH(nt, 'FRACT', MATH(nt, 'ADD', MATH(nt, 'DIVIDE', uv[1], 0.137), uv[0]))
    seam = MR(nt, MATH(nt, 'ABSOLUTE', MATH(nt, 'SUBTRACT', ph_, 0.5)), 0.44, 0.5, 0.0, 1.0)
    put(nt, b.inputs['Normal'], BUMP(nt, seam, 0.8, 0.003))
    cell = SEP(nt, VORO(nt, TC(nt), 40.0, 'Color'))[0]
    put(nt, b.inputs['Roughness'], MR(nt, cell, 0, 1, 0.2, 0.42))
    dustify(m, 0.3, side=0.05)
    return m


def m_eps():
    m, nt, b = new_mat('EPS', (0.90, 0.90, 0.88), 0.85)
    put(nt, b.inputs['Normal'], BUMP(nt, VORO(nt, TC(nt), 260.0, 'Distance'), 0.35, 0.0015))
    dustify(m, 0.25, side=0.0)
    return m


def m_foil():
    """Tackerplatte: Folie mit Raster 5/10 cm."""
    m, nt, b = new_mat('Systemfolie', (0.80, 0.81, 0.82), 0.32)
    o = SEP(nt, TC(nt))

    def line(c, step, w):
        f = MATH(nt, 'FRACT', MATH(nt, 'DIVIDE', c, step))
        dd = MATH(nt, 'MINIMUM', f, MATH(nt, 'SUBTRACT', 1.0, f))
        return MR(nt, MATH(nt, 'MULTIPLY', dd, step), w * 0.6, w, 1.0, 0.0)
    g1 = MATH(nt, 'MAXIMUM', line(o[0], 0.05, 0.0012), line(o[1], 0.05, 0.0012))
    g2 = MATH(nt, 'MAXIMUM', line(o[0], 0.10, 0.0025), line(o[1], 0.10, 0.0025))
    col = MIX(nt, MATH(nt, 'MULTIPLY', g1, 0.7), (0.80, 0.81, 0.82, 1), (0.25, 0.40, 0.70, 1))
    col = MIX(nt, g2, col, (0.12, 0.25, 0.62, 1))
    if P in (4, 5):
        col = MIX(nt, MATH(nt, 'MULTIPLY', fp_mask(nt, TC(nt)), 0.32), col, (0.42, 0.40, 0.37, 1))
    put(nt, b.inputs['Base Color'], col)
    put(nt, b.inputs['Normal'], BUMP(nt, NOISE(nt, TC(nt), 7.0, 3.0), 0.12, 0.002))
    dustify(m, 0.3, side=0.0)
    return m


def m_screed():
    m, nt, b = new_mat('Unterlagsboden', rough=0.85)
    tc = TC(nt)
    v = MAP(nt, tc, (1 / 1.6,) * 3)
    d = IMG(nt, TEX[('plaster_grey_04', 'diff')], v)
    n = IMG(nt, TEX[('plaster_grey_04', 'nor')], v, 'Non-Color')
    base = HSV(nt, d.outputs['Color'], 0.5, 0.35, 0.92)
    damp = MR(nt, NOISE(nt, tc, 1.3, 5.0, 0.6), 0.5, 0.68)
    col = MIX(nt, MATH(nt, 'MULTIPLY', damp, 0.5), base, (0.25, 0.25, 0.25, 1), 'MULTIPLY')
    put(nt, b.inputs['Base Color'], col)
    put(nt, b.inputs['Roughness'], MIXF(nt, damp, 0.88, 0.62))
    trowel = NOISE(nt, MAP(nt, tc, (1.0, 6.0, 1.0), rot=(0, 0, 0.5)), 3.0, 4.0, 0.5)
    put(nt, b.inputs['Normal'], BUMP(nt, trowel, 0.12, 0.002, NMAP(nt, n.outputs['Color'], 0.5)))
    return m


def m_render_plaster():
    m, nt, b = new_mat('Grundputz', rough=0.9)
    tc = TC(nt)
    v = MAP(nt, tc, (1 / 1.4,) * 3)
    d = IMG(nt, TEX[('plaster_grey_04', 'diff')], v, proj='BOX')
    n = IMG(nt, TEX[('plaster_grey_04', 'nor')], v, 'Non-Color', proj='BOX')
    put(nt, b.inputs['Base Color'], HSV(nt, d.outputs['Color'], 0.5, 0.3, 1.25))
    put(nt, b.inputs['Normal'], BUMP(nt, NOISE(nt, tc, 120.0, 3.0), 0.15, 0.001, NMAP(nt, n.outputs['Color'], 0.8)))
    return m


def board_image():
    """Gipsfaser-Beplankung: gespachtelte Stoesse und Schraubkoepfe (x 0..2.4, z 0..2.7)."""
    Wp, Hp = 960, 1080
    s = Wp / 2.4
    yy, xx = np.mgrid[0:Hp, 0:Wp].astype(np.float32)
    X = (xx + 0.5) / s
    Z = (yy + 0.5) / s
    acc = np.zeros((Hp, Wp), np.float32)

    def joint(d, t):
        # Spachtelzug: ca. 9-11 cm breit, Rand unregelmaessig, Mitte (Bewehrungsstreifen) kraeftiger
        w = 0.048 + 0.006 * np.sin(t * 7.3 + 1.0) + 0.004 * np.sin(t * 23.0) + 0.002 * np.sin(t * 61.0)
        edge = np.clip((w - np.abs(d)) / 0.006, 0, 1)
        return edge * (0.70 + 0.30 * np.clip(1 - np.abs(d) / 0.025, 0, 1))
    for xj in (1.20,):
        acc = np.maximum(acc, joint(X - xj, Z))
    for zj, xa, xb in ((1.25, 0.0, 1.2), (1.45, 1.2, 2.4)):
        acc = np.maximum(acc, joint(Z - zj, X) * ((X > xa - 0.04) & (X < xb + 0.04)))
    rng = np.random.default_rng(5)
    rails_x = (0.04, 0.93, 2.36, 1.105, 1.555, 1.805, 2.255)
    pts = [(xr, z) for xr in rails_x for z in np.arange(0.12, 2.65, 0.25)]
    pts += [(x, zr) for zr in (1.27, 2.62) for x in np.arange(0.15, 2.35, 0.25)]
    for (x, z) in pts:
        r = 0.016 + rng.uniform(-0.003, 0.004)
        x += rng.uniform(-0.004, 0.004)
        z += rng.uniform(-0.01, 0.01)
        acc = np.maximum(acc, 0.9 * np.clip((r - np.hypot(X - x, (Z - z) * 1.25)) / 0.004, 0, 1))
    img = bpy.data.images.new('Beplankung', Wp, Hp, alpha=False, float_buffer=True)
    rgba = np.zeros((Hp, Wp, 4), np.float32)
    rgba[..., 0] = rgba[..., 1] = rgba[..., 2] = acc
    rgba[..., 3] = 1
    img.colorspace_settings.name = 'Non-Color'  # vor den Pixeln setzen, sonst wird der Puffer verworfen
    img.pixels.foreach_set(rgba.ravel())
    return img


def m_board():
    m, nt, b = new_mat('Gipsfaser', (0.62, 0.60, 0.565), 0.85)
    tc = TC(nt)
    o = SEP(nt, tc)
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = board_image()
    img.extension = 'CLIP'
    put(nt, img.inputs['Vector'], COMB(nt, MATH(nt, 'DIVIDE', o[0], 2.4), MATH(nt, 'DIVIDE', o[2], 2.7), 0))
    sp = SEP(nt, img.outputs['Color'])[0]
    fib = MR(nt, NOISE(nt, tc, 90.0, 6.0, 0.7), 0.3, 0.7, 0.90, 1.06)
    blot = MR(nt, NOISE(nt, tc, 2.5, 5.0, 0.6), 0.35, 0.7, 0.88, 1.06)
    base = MIX(nt, 1.0, (0.62, 0.60, 0.565, 1), COMB(nt, MATH(nt, 'MULTIPLY', fib, blot), MATH(nt, 'MULTIPLY', fib, blot), MATH(nt, 'MULTIPLY', fib, blot)), 'MULTIPLY')
    put(nt, b.inputs['Base Color'], MIX(nt, MATH(nt, 'MULTIPLY', sp, 0.85), base, (0.80, 0.795, 0.77, 1)))
    put(nt, b.inputs['Normal'], BUMP(nt, MATH(nt, 'ADD', sp, MATH(nt, 'MULTIPLY', fib, 0.3)), 0.12, 0.001))
    dustify(m, 0.2, side=0.0)
    return m


def m_seal():
    """Dichtschlaemme: zwei Lagen, gerollt/gestrichen, duenne Stellen heller, leichter Glanz."""
    m, nt, b = new_mat('Dichtschlaemme', (0.40, 0.53, 0.66), 0.55)
    tc = TC(nt)
    streak = NOISE(nt, MAP(nt, tc, (9.0, 9.0, 1.4)), 5.0, 6.0, 0.65)
    stip = NOISE(nt, tc, 160.0, 4.0, 0.7)
    lay = MR(nt, NOISE(nt, tc, 2.0, 5.0, 0.62), 0.36, 0.64, 0.0, 1.0)
    base = MIX(nt, lay, (0.50, 0.60, 0.69, 1), (0.31, 0.44, 0.58, 1))
    c = MR(nt, NOISE(nt, tc, 6.0, 6.0, 0.65), 0.3, 0.7, 0.86, 1.10)
    st = MR(nt, streak, 0.3, 0.7, 0.93, 1.05)
    col = MIX(nt, 1.0, base, COMB(nt, MATH(nt, 'MULTIPLY', c, st), MATH(nt, 'MULTIPLY', c, st), MATH(nt, 'MULTIPLY', c, st)), 'MULTIPLY')
    put(nt, b.inputs['Base Color'], col)
    put(nt, b.inputs['Roughness'], MIXF(nt, lay, 0.74, 0.46))
    put(nt, b.inputs['Normal'], BUMP(nt, MATH(nt, 'ADD', streak, MATH(nt, 'MULTIPLY', stip, 0.35)), 0.55, 0.002))
    return m


def m_fleece():
    m, nt, b = new_mat('Dichtband', (0.80, 0.81, 0.82), 0.95)
    put(nt, b.inputs['Normal'], BUMP(nt, NOISE(nt, TC(nt), 220.0, 6.0, 0.8), 0.3, 0.0008))
    return m


def tile_mat(name, orient):
    """Grossformat 60x120 Steinoptik, matt. orient: 'floor' (x,y) oder 'wall' (x+y,z)."""
    m, nt, b = new_mat(name, rough=0.4)
    tc = TC(nt)
    o = SEP(nt, tc)
    if orient == 'floor':
        vec = COMB(nt, o[0], MATH(nt, 'SUBTRACT', VB - 0.012, o[1]), 0)
        bw, rh = 1.2, 0.6
    else:
        vec = COMB(nt, MATH(nt, 'ADD', o[0], o[1]), MATH(nt, 'SUBTRACT', o[2], FFB), 0)
        bw, rh = 0.6, 1.2
    br = node(nt, 'ShaderNodeTexBrick', Vector=vec, Scale=1.0)
    br.inputs['Mortar Size'].default_value = 0.0034
    br.inputs['Mortar Smooth'].default_value = 0.15
    br.inputs['Brick Width'].default_value = bw
    br.inputs['Row Height'].default_value = rh
    br.inputs['Bias'].default_value = 0.0
    br.inputs['Color1'].default_value = (0.95, 0.95, 0.95, 1)
    br.inputs['Color2'].default_value = (1.0, 1.0, 1.0, 1)
    br.inputs['Mortar'].default_value = (0, 0, 0, 1)
    br.offset = 0.0
    grout = br.outputs['Fac']
    cl = IMG(nt, TEX[('white_plaster_02', 'diff')], MAP(nt, vec, (1 / 1.3,) * 3))
    cloud = HSV(nt, cl.outputs['Color'], 0.5, 0.15, 1.0)
    base = (0.74, 0.715, 0.675, 1)
    stone = MIX(nt, 0.75, base, cloud, 'OVERLAY')
    vein = MR(nt, NOISE(nt, MAP(nt, vec, (1, 3, 1)), 3.5, 8.0, 0.7), 0.58, 0.64, 0.0, 0.12)
    stone = MIX(nt, vein, stone, (0.6, 0.58, 0.55, 1))
    stone = MIX(nt, 1.0, stone, br.outputs['Color'], 'MULTIPLY')
    col = MIX(nt, grout, stone, (0.50, 0.49, 0.465, 1))
    put(nt, b.inputs['Base Color'], col)
    put(nt, b.inputs['Roughness'], MIXF(nt, grout, MR(nt, NOISE(nt, tc, 8.0, 4.0), 0.3, 0.7, 0.32, 0.46), 0.9))
    put(nt, b.inputs['Normal'], BUMP(nt, MATH(nt, 'ADD', MATH(nt, 'SUBTRACT', 1.0, grout), MATH(nt, 'MULTIPLY', NOISE(nt, tc, 40.0, 4.0), 0.04)), 0.4, 0.0015))
    return m


def m_adhesive():
    m, nt, b = new_mat('Fliesenkleber', (0.56, 0.56, 0.54), 0.88)
    o = SEP(nt, TC(nt))
    rib = MATH(nt, 'SINE', MATH(nt, 'MULTIPLY', MATH(nt, 'ADD', o[0], MATH(nt, 'MULTIPLY', NOISE(nt, TC(nt), 3.0, 2.0), 0.02)), 2 * math.pi / 0.012))
    put(nt, b.inputs['Normal'], BUMP(nt, rib, 0.8, 0.004))
    return m


def m_paint():
    m, nt, b = new_mat('Abrieb weiss', (0.86, 0.86, 0.845), 0.88)
    put(nt, b.inputs['Normal'], BUMP(nt, VORO(nt, TC(nt), 700.0, 'Distance'), 0.18, 0.0008))
    return m


def m_ceramic():
    m, nt, b = new_mat('Keramik', (0.90, 0.90, 0.89), 0.07)
    b.inputs['Coat Weight'].default_value = 0.4
    b.inputs['Coat Roughness'].default_value = 0.03
    return m


def m_oak():
    m, nt, b = new_mat('Eiche', rough=0.55)
    v = MAP(nt, TC(nt), (1 / 1.83,) * 3, rot=(0, math.pi / 2, 0))
    d = IMG(nt, TEX[('oak_veneer_01', 'diff')], v, proj='BOX', blend=0.1)
    r = IMG(nt, TEX[('oak_veneer_01', 'rough')], v, 'Non-Color', proj='BOX', blend=0.1)
    n = IMG(nt, TEX[('oak_veneer_01', 'nor')], v, 'Non-Color', proj='BOX', blend=0.1)
    put(nt, b.inputs['Base Color'], HSV(nt, d.outputs['Color'], 0.5, 0.85, 1.15))
    put(nt, b.inputs['Roughness'], MR(nt, SEP(nt, r.outputs['Color'])[0], 0, 1, 0.45, 0.7))
    put(nt, b.inputs['Normal'], NMAP(nt, n.outputs['Color'], 0.5))
    return m


def m_winglass():
    """Fensterglas Phase 7: Durchsicht mit schwacher Spiegelung (sonst Geisterbild des LED-Spiegels)."""
    m = bpy.data.materials.new('Fensterglas')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    gl = nt.nodes.new('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.0
    mx = nt.nodes.new('ShaderNodeMixShader')
    mx.inputs['Fac'].default_value = 0.025
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m


def m_black():
    m, nt, b = new_mat('Schwarz matt', (0.018, 0.018, 0.019), 0.42)
    put(nt, b.inputs['Roughness'], MR(nt, NOISE(nt, TC(nt), 30.0, 3.0), 0.3, 0.7, 0.36, 0.48))
    return m


def build_materials():
    MAT['brick'] = m_brick()
    MAT['ceil'] = m_concrete_ceiling()
    MAT['slab'] = m_slab()
    MAT['block'] = m_block()
    MAT['wallmortar'] = m_wallmortar()
    MAT['mark_r'] = m_mark('Markierspray rot', (0.36, 0.055, 0.045), 0.55, 0.0, 0.85, True)
    MAT['chalk_r'] = m_mark('Schlagschnur rot', (0.40, 0.10, 0.07), 0.5, 0.2, 0.92)
    MAT['chalk_b'] = m_mark('Schlagschnur blau', (0.04, 0.19, 0.44), 0.5, 0.2, 0.92)
    MAT['mark_b'] = m_mark('Markierung blau', (0.04, 0.17, 0.40), 0.55, 0.0, 0.85, True)
    MAT['galv'] = m_galv()
    MAT['galv_clean'] = m_galv('Stahl blank', (0.62, 0.63, 0.65), dust=0.0)
    MAT['pe'] = m_pe()
    MAT['rir_b'] = m_corrugated('Schutzrohr blau', (0.02, 0.15, 0.55))
    MAT['rir_r'] = m_corrugated('Schutzrohr rot', (0.62, 0.035, 0.03))
    MAT['spiral'] = m_spiral()
    MAT['eps'] = m_eps()
    MAT['foil'] = m_foil()
    MAT['screed'] = m_screed()
    MAT['plaster'] = m_render_plaster()
    MAT['board'] = m_board()
    MAT['seal'] = m_seal()
    MAT['fleece'] = m_fleece()
    MAT['tile_f'] = tile_mat('Platten Boden', 'floor')
    MAT['tile_w'] = tile_mat('Platten Wand', 'wall')
    MAT['adhesive'] = m_adhesive()
    MAT['paint'] = m_paint()
    MAT['ceramic'] = m_ceramic()
    MAT['oak'] = m_oak()
    MAT['black'] = m_black()
    MAT['white_pl'] = plastic('Kunststoff weiss', (0.82, 0.82, 0.80), 0.45, 0.3)
    MAT['white_pl2'] = plastic('Kunststoff weiss sauber', (0.86, 0.86, 0.85), 0.35)
    MAT['red_pl'] = plastic('Kunststoff rot', (0.62, 0.03, 0.025), 0.4)
    MAT['blue_pl'] = plastic('Kunststoff blau', (0.02, 0.13, 0.52), 0.4)
    MAT['cover'] = plastic('Bauschutz grau-blau', (0.30, 0.38, 0.47), 0.5, 0.25)
    MAT['dark_pl'] = plastic('Kunststoff dunkel', (0.05, 0.05, 0.055), 0.5, 0.3)
    MAT['orange_pl'] = plastic('Kunststoff orange', (0.85, 0.22, 0.02), 0.45, 0.3)
    MAT['pex'] = plastic('PE-X rot', (0.70, 0.07, 0.03), 0.28, 0.15)
    MAT['msv'] = plastic('MSV-Rohr weiss', (0.84, 0.84, 0.82), 0.32, 0.25)
    MAT['foam'] = plastic('PE-Schaum', (0.86, 0.87, 0.87), 0.75, 0.2)
    MAT['rubber'] = plastic('Gummi schwarz', (0.03, 0.03, 0.03), 0.65, 0.6)
    MAT['mortar'] = new_mat('Moertel', (0.40, 0.395, 0.38), 0.95)[0]
    _nt = MAT['mortar'].node_tree
    put(_nt, _nt.nodes['Principled BSDF'].inputs['Normal'], BUMP(_nt, NOISE(_nt, TC(_nt), 60.0, 5.0, 0.7), 0.8, 0.003))
    MAT['brass'] = new_mat('Messing', (0.78, 0.58, 0.32), 0.32, 1.0)[0]
    MAT['glass'] = new_mat('Glas', (0.97, 0.99, 0.985), 0.0, 0.0, **{'Transmission Weight': 1.0, 'IOR': 1.52})[0]
    MAT['winglass'] = m_winglass()   # duenne Scheibe: Tageslicht kommt herein, schwache Spiegelung
    MAT['mirror'] = new_mat('Spiegel', (0.93, 0.93, 0.92), 0.015, 1.0)[0]
    MAT['steel'] = new_mat('Chromstahl gebuerstet', (0.70, 0.70, 0.70), 0.27, 1.0, **{'Anisotropic': 0.6})[0]
    MAT['towel'] = new_mat('Frottee', (0.42, 0.40, 0.37), 1.0, 0.0, **{'Sheen Weight': 0.6})[0]
    put(MAT['towel'].node_tree, MAT['towel'].node_tree.nodes['Principled BSDF'].inputs['Normal'],
        BUMP(MAT['towel'].node_tree, NOISE(MAT['towel'].node_tree, TC(MAT['towel'].node_tree), 400.0, 2.0), 0.6, 0.002))
    MAT['led'] = new_mat('LED', (1, 1, 1), 0.5, **{'Emission Color': (1.0, 0.80, 0.58, 1), 'Emission Strength': 14.0})[0]
    MAT['downlight'] = new_mat('Downlight', (1, 1, 1), 0.5, **{'Emission Color': (1.0, 0.83, 0.64, 1), 'Emission Strength': 40.0})[0]
    MAT['frame'] = plastic('Fensterrahmen', (0.86, 0.86, 0.85), 0.35)
    MAT['carton'] = dustify(new_mat('Karton', (0.50, 0.39, 0.26), 0.9)[0], 0.3)
    MAT['ceil_paint'] = new_mat('Decke weiss', (0.88, 0.88, 0.87), 0.9)[0]
    MAT['scaffold'] = m_galv('Geruest', (0.55, 0.56, 0.57), 0.0)
    MAT['plank'] = new_mat('Geruestbrett', (0.42, 0.33, 0.22), 0.85)[0]


# ----------------------------------------------------------------------------- Geometrie


def link_obj(name, me, mat, smooth=False):
    ob = bpy.data.objects.new(name, me)
    COL.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return ob


def box(name, x0, x1, y0, y1, z0, z1, mat, bev=0.003, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link_obj(name, me, mat)
    if bev > 0:
        m = ob.modifiers.new('Fase', 'BEVEL')
        m.width = min(bev, 0.45 * min(x1 - x0, y1 - y0, z1 - z0))
        m.segments = seg
        m.limit_method = 'ANGLE'
    return ob


def obox(name, c, size, rz, mat, bev=0.003, rx=0.0, ry=0.0):
    """Gedrehte Box: Zentrum c, Groesse size, Drehung um z (rad)."""
    ob = box(name, -size[0] / 2, size[0] / 2, -size[1] / 2, size[1] / 2, -size[2] / 2, size[2] / 2, mat, bev)
    ob.location = c
    ob.rotation_euler = (rx, ry, rz)
    return ob


def rounded(pts, radius, seg90=7):
    pts = [Vector(p) for p in pts]
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = pts[i - 1], pts[i], pts[i + 1]
        d1 = (p1 - p0).normalized()
        d2 = (p2 - p1).normalized()
        ang = d1.angle(d2, 0.0)
        if ang < 1e-3:
            out.append(p1)
            continue
        rr = radius[i - 1] if isinstance(radius, (list, tuple)) else radius
        t = min(rr * math.tan(ang / 2), (p1 - p0).length * 0.49, (p2 - p1).length * 0.49)
        a = p1 - d1 * t
        b = p1 + d2 * t
        k = max(2, int(seg90 * ang / (math.pi / 2)) + 1)
        for j in range(k + 1):
            s = j / k
            out.append((1 - s) ** 2 * a + 2 * (1 - s) * s * p1 + s * s * b)
    out.append(pts[-1])
    # Duplikate entfernen
    res = [out[0]]
    for p in out[1:]:
        if (p - res[-1]).length > 1e-5:
            res.append(p)
    return res


def sweep(name, pts, r, mat, sides=20, caps=True, closed=False, smooth=True):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    T = []
    for i in range(n):
        if closed:
            t = (pts[(i + 1) % n] - pts[i]).normalized() + (pts[i] - pts[i - 1]).normalized()
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = (pts[i + 1] - pts[i]).normalized() + (pts[i] - pts[i - 1]).normalized()
        T.append(t.normalized())
    ref = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
    Nv = T[0].cross(ref).normalized()
    frames = []
    for i in range(n):
        if i > 0:
            q = T[i - 1].rotation_difference(T[i])
            Nv = q @ Nv
            Nv = (Nv - T[i] * Nv.dot(T[i])).normalized()
        frames.append((Nv.copy(), T[i].cross(Nv)))
    # Gehrungs-Skalierung an Knicken
    scale = [1.0] * n
    for i in range(1, n - 1):
        d1 = (pts[i] - pts[i - 1]).normalized()
        c = max(0.5, d1.dot(T[i]))
        scale[i] = 1.0 / c
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    rings = []
    for i in range(n):
        Nf, Bf = frames[i]
        ring = []
        for j in range(sides):
            a = 2 * math.pi * j / sides
            off = r * (math.cos(a) * Nf + math.sin(a) * Bf)
            # Gehrung nur in Biegeebene
            if scale[i] != 1.0:
                d1 = (pts[i] - pts[i - 1]).normalized()
                comp = off.dot(d1 - T[i] * d1.dot(T[i]))
                bend = (d1 - T[i] * d1.dot(T[i]))
                if bend.length > 1e-6:
                    bend.normalize()
                    off = off + bend * off.dot(bend) * (scale[i] - 1.0)
            ring.append(bm.verts.new(pts[i] + off))
        rings.append(ring)
    L = [0.0]
    for i in range(1, n):
        L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    if closed:
        L.append(L[-1] + (pts[0] - pts[-1]).length)
    segs = n if closed else n - 1
    for i in range(segs):
        i2 = (i + 1) % n
        v0, v1 = L[i], L[i + 1]
        for j in range(sides):
            j2 = (j + 1) % sides
            f = bm.faces.new((rings[i][j], rings[i][j2], rings[i2][j2], rings[i2][j]))
            u0, u1 = j / sides, (j + 1) / sides
            for lp, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                lp[uvl].uv = uv
            f.smooth = smooth
    if caps and not closed:
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            f = bm.faces.new(list(reversed(ring)) if rev else ring)
            f.smooth = False
            for lp in f.loops:
                lp[uvl].uv = (0.5, 0.0)
            for e in f.edges:
                e.smooth = False
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link_obj(name, me, mat)


def cyl(name, p0, p1, r, mat, sides=24, caps=True):
    return sweep(name, [p0, p1], r, mat, sides, caps)


def ring(name, c, axis, R, r, mat, sides=10, segs=32):
    axis = Vector(axis).normalized()
    ref = Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((1, 0, 0))
    u = axis.cross(ref).normalized()
    v = axis.cross(u)
    pts = [Vector(c) + R * (math.cos(2 * math.pi * k / segs) * u + math.sin(2 * math.pi * k / segs) * v) for k in range(segs)]
    return sweep(name, pts, r, mat, sides, caps=False, closed=True)


def disc(name, c, axis, r, thick, mat, sides=40):
    axis = Vector(axis).normalized()
    return cyl(name, Vector(c) - axis * thick / 2, Vector(c) + axis * thick / 2, r, mat, sides)


def pe_pipe(name, pts, Dm, bend=1.1, beads=True, mat=None):
    """Geberit-PE-Leitung: Boegen mit Schweisswulsten an den Formstueckenden."""
    mat = mat or MAT['pe']
    r = Dm / 2
    path = rounded(pts, Dm * bend, 8)
    ob = sweep(name, path, r, mat, 24)
    if beads:
        P_ = [Vector(p) for p in pts]
        for i in range(1, len(P_) - 1):
            d1 = (P_[i] - P_[i - 1]).normalized()
            d2 = (P_[i + 1] - P_[i]).normalized()
            ang = d1.angle(d2, 0.0)
            t = Dm * bend * math.tan(ang / 2) + Dm * 0.35
            if t < (P_[i] - P_[i - 1]).length * 0.9:
                ring(name + '_w', P_[i] - d1 * t, d1, r + 0.0015, 0.0025, mat, 8, 28)
            if t < (P_[i + 1] - P_[i]).length * 0.9:
                ring(name + '_w', P_[i] + d2 * t, d2, r + 0.0015, 0.0025, mat, 8, 28)
    return ob


def cap(name, p, d, r, length, mat):
    d = Vector(d).normalized()
    p = Vector(p)
    cyl(name, p, p + d * length, r, mat, 24)


def clamp_wall(name, c, r, wall_y=D, rod=True):
    """Rohrschelle mit Gewindestange zur Wand (in +y)."""
    c = Vector(c)
    ring(name, c, (0, 0, 1), r + 0.006, 0.0045, MAT['galv'], 8, 32)
    obox(name + '_l', c + Vector((0, r + 0.012, 0)), (0.03, 0.012, 0.018), 0, MAT['galv'], 0.002)
    if rod:
        cyl(name + '_s', c + Vector((0, r + 0.015, 0)), Vector((c.x, wall_y, c.z)), 0.005, MAT['galv'], 10)
        disc(name + '_p', (c.x, wall_y - 0.003, c.z), (0, 1, 0), 0.025, 0.006, MAT['galv'], 20)


def clamp_floor(name, c, r):
    c = Vector(c)
    ring(name, c, (1, 0, 0), r + 0.006, 0.004, MAT['galv'], 8, 32)
    obox(name + '_l', c - Vector((0, 0, r + 0.01)), (0.016, 0.03, 0.012), 0, MAT['galv'], 0.002)
    cyl(name + '_s', c - Vector((0, 0, r + 0.012)), Vector((c.x, c.y, 0.004)), 0.005, MAT['galv'], 10)
    box(name + '_p', c.x - 0.03, c.x + 0.03, c.y - 0.02, c.y + 0.02, 0.0, 0.004, MAT['galv'], 0.001)


def decal_line(name, p0, p1, w, mat, normal=(0, 0, 1)):
    p0, p1, nrm = Vector(p0), Vector(p1), Vector(normal)
    d = (p1 - p0)
    L = d.length
    s = d.normalized().cross(nrm).normalized() * w / 2
    verts = [p0 - s, p0 + s, p1 + s, p1 - s]
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for lp, val in zip(me.polygons[0].loop_indices, ((0, 0), (1, 0), (1, L), (0, L))):
        uv.data[lp].uv = val
    return link_obj(name, me, mat)


def stroke(name, p0, p1, w, mat, normal=(0, 0, 1), wob=0.0, seed=0, nseg=16):
    """Markierungsstrich als Band: UV x quer, y Laenge (m); UV 'Ends' x = 0..1 entlang (fuer weiche Enden)."""
    rng = random.Random(seed)
    p0, p1, nrm = Vector(p0), Vector(p1), Vector(normal)
    d = p1 - p0
    L = d.length
    side = d.normalized().cross(nrm).normalized()
    b1, b2, b3 = (rng.uniform(-1, 1) * wob for _ in range(3))
    verts, uvs, ends = [], [], []
    for i in range(nseg + 1):
        f = i / nseg
        off = b1 * math.sin(math.pi * f) + b2 * 0.5 * math.sin(2 * math.pi * f + b3 * 40)
        c = p0 + d * f + side * off
        verts += [tuple(c - side * w / 2), tuple(c + side * w / 2)]
        uvs += [(0.0, L * f), (1.0, L * f)]
        ends += [(f, 0.0), (f, 0.0)]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(nseg)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uv = me.uv_layers.new(name='UVMap')
    ue = me.uv_layers.new(name='Ends')
    for f in me.polygons:
        for li, vi in zip(f.loop_indices, f.vertices):
            uv.data[li].uv = uvs[vi]
            ue.data[li].uv = ends[vi]
    return link_obj(name, me, mat)


def decal_circle(name, c, R, w, mat, normal=(0, 0, 1), segs=40):
    c, nrm = Vector(c), Vector(normal).normalized()
    ref = Vector((1, 0, 0)) if abs(nrm.x) < 0.9 else Vector((0, 1, 0))
    u = nrm.cross(ref).normalized()
    v = nrm.cross(u)
    verts, faces = [], []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        dirv = math.cos(a) * u + math.sin(a) * v
        verts += [tuple(c + dirv * (R - w / 2)), tuple(c + dirv * (R + w / 2))]
    for k in range(segs):
        k2 = (k + 1) % segs
        faces.append((2 * k, 2 * k + 1, 2 * k2 + 1, 2 * k2))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uv = me.uv_layers.new(name='UVMap')
    ue = me.uv_layers.new(name='Ends')
    for f in me.polygons:
        for li, vi in zip(f.loop_indices, f.vertices):
            uv.data[li].uv = (vi % 2, (vi // 2) * 2 * math.pi * R / segs)
            ue.data[li].uv = (0.5, 0.0)
    return link_obj(name, me, mat)


def loft(name, rings_, mat, cap0=True, cap1=True, subsurf=2, smooth=True, cap_smooth=None):
    bm = bmesh.new()
    R = [[bm.verts.new(p) for p in rg] for rg in rings_]
    n = len(R[0])
    for i in range(len(R) - 1):
        for j in range(n):
            j2 = (j + 1) % n
            f = bm.faces.new((R[i][j], R[i][j2], R[i + 1][j2], R[i + 1][j]))
            f.smooth = smooth
    cs = smooth if cap_smooth is None else cap_smooth
    if cap0:
        f = bm.faces.new(list(reversed(R[0])))
        f.smooth = cs
    if cap1:
        f = bm.faces.new(R[-1])
        f.smooth = cs
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link_obj(name, me, mat)
    if subsurf:
        m = ob.modifiers.new('Glatt', 'SUBSURF')
        m.levels = subsurf
        m.render_levels = subsurf
    return ob


def superellipse(cx, cy, z, a, b, n=2.5, segs=48, front_only_n=None):
    pts = []
    for k in range(segs):
        t = 2 * math.pi * k / segs
        c, s = math.cos(t), math.sin(t)
        nn = n
        if front_only_n is not None and s > 0:
            nn = front_only_n
        x = a * math.copysign(abs(c) ** (2 / nn), c)
        y = b * math.copysign(abs(s) ** (2 / nn), s)
        pts.append(Vector((cx + x, cy + y, z)))
    return pts


# ----------------------------------------------------------------------------- Raum
BL, BHT, BT = 0.29, 0.19, 0.035     # Modulbackstein: Sichtflaeche 29 x 19 cm
RECESS = 0.011                      # Fugen liegen hinter der Steinflaeche


def place(me, name, loc, rot, scale, mat=None):
    ob = bpy.data.objects.new(name, me)
    COL.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    ob.scale = scale
    if mat is not None:
        ob.material_slots[0].link = 'OBJECT'
        ob.material_slots[0].material = mat
    return ob


def block_meshes():
    """Drei Steinvarianten mit unterschiedlich gebrochenen Kanten. Lokal: x Laenge, z Hoehe, Sicht bei y=0 (Normale -y)."""
    rng = random.Random(7)
    out = []
    for k, bw in enumerate((0.0016, 0.0028, 0.0042)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * BL, (v.co.y + 0.5) * BT, v.co.z * BHT))
        bmesh.ops.bevel(bm, geom=list(bm.verts) + list(bm.edges), offset=bw, segments=2, affect='EDGES', profile=0.5)
        for v in bm.verts:
            if v.co.y < 0.0001:
                v.co.x += rng.uniform(-0.0005, 0.0005)
                v.co.z += rng.uniform(-0.0005, 0.0005)
            elif v.co.y < bw + 0.0005:
                v.co.y += rng.uniform(-0.0003, 0.0007)
        me = bpy.data.meshes.new('Backstein %d' % k)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(MAT['block'])
        out.append(me)
    return out


def lump_meshes(n=4, seed=9, mat=None, smooth=True):
    """Unregelmaessige Klumpen (Moertelwulst, Bauschutt), Radius ~1."""
    rng = random.Random(seed)
    out = []
    for k in range(n):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        for v in bm.verts:
            v.co *= 1.0 + rng.uniform(-0.22, 0.22)
        me = bpy.data.meshes.new('Klumpen %d' % k)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = smooth
        me.materials.append(mat)
        out.append(me)
    return out


def build_blockwalls():
    """Sichtbare Mauerflaechen aus einzelnen Modulbacksteinen mit Laeuferverband, Eckverband und Moertelwuelsten."""
    rng = random.Random(1234)
    blocks = block_meshes()
    beads = lump_meshes(3, 9, MAT['wallmortar'])
    y0, y1, z0, z1 = WIN
    walls = (  # Name, Ursprung, Laufrichtung, Drehung, sichtbarer Bereich s
        ('links', Vector((0, 0, 0)), Vector((0, 1, 0)), math.radians(90), 1.45, D),
        ('hinten', Vector((0, D, 0)), Vector((1, 0, 0)), 0.0, 0.0, W),
        ('rechts', Vector((W, D, 0)), Vector((0, -1, 0)), math.radians(-90), 0.0, 2.45),
    )
    hs0, hs1 = D - y1, D - y0           # Fensteroeffnung (rechte Wand) in s
    up = Vector((0, 0, 1))
    for wname, O, t, rz, sa, sb in walls:
        nrm = Vector((math.sin(rz), -math.cos(rz), 0))
        for k in range(14):
            za = 0.012 + k * 0.20
            zb = min(za + BHT, H - 0.004)
            if zb - za < 0.03:
                continue
            odd = k % 2
            lo, hi = sa, sb
            if wname == 'hinten' and not odd:
                lo, hi = 0.010, W - 0.010
            elif wname == 'links' and odd:
                hi = D - 0.010
            elif wname == 'rechts' and odd:
                lo = 0.010
            off = 0.15 * odd
            spans = []
            if wname == 'links':
                bpos = hi + off
                while bpos > lo:
                    spans.append((max(bpos - BL, lo), min(bpos, hi)))
                    bpos -= 0.30
            else:
                a = lo - off
                while a < hi:
                    spans.append((max(a, lo), min(a + BL, hi)))
                    a += 0.30
            for (s0, s1) in spans:
                pieces = [(s0, s1, za, zb)]
                if wname == 'rechts' and not (s1 <= hs0 or s0 >= hs1 or zb <= z0):
                    pieces = []
                    ov = 0.001 if za < z1 - 0.01 else -0.004   # neben der Leibung 1 mm vorstehend, neben dem Sturz Fuge
                    if s0 < hs0:
                        pieces.append((s0, hs0 + ov, za, zb))
                    if s1 > hs1:
                        pieces.append((hs1 - ov, s1, za, zb))
                    if za < z0:
                        pieces.append((max(s0, hs0 + 0.009 if s0 < hs0 else hs0 - 0.001),
                                       min(s1, hs1 - 0.009 if s1 > hs1 else hs1 + 0.001), za, z0 + 0.001))
                for (p0, p1, q0, q1) in pieces:
                    L, hh = p1 - p0, q1 - q0
                    if L < 0.035 or hh < 0.03:
                        continue
                    c = O + t * ((p0 + p1) / 2 + rng.uniform(-0.0018, 0.0018)) + up * ((q0 + q1) / 2 + rng.uniform(-0.0012, 0.0012))
                    c += nrm * rng.uniform(-0.0018, 0.0006)
                    rot = (rng.uniform(-0.0025, 0.0025), rng.uniform(-0.002, 0.002), rz + rng.uniform(-0.0032, 0.0032))
                    sc_ = ((L - rng.uniform(0.0, 0.003)) / BL, 1.0, (hh - rng.uniform(0.0, 0.002)) / BHT)
                    place(blocks[rng.randrange(3)], 'Backstein', c, rot, sc_)
                    # herausgedrueckter Moertel in der Lagerfuge darunter / Stossfuge daneben
                    if q0 > 0.05 and rng.random() < 0.38:
                        bl = rng.uniform(0.04, max(0.045, min(0.17, L * 0.8)))
                        bs = rng.uniform(p0 + bl / 2, max(p0 + bl / 2, p1 - bl / 2))
                        bd, bh = 0.006, rng.uniform(0.004, 0.0075)
                        cc = O + t * bs + up * (q0 - 0.005 + rng.uniform(-0.001, 0.001)) + nrm * (rng.uniform(-0.007, 0.0012) - bd)
                        place(beads[rng.randrange(3)], 'Moertelwulst', cc, (0, 0, rz + rng.uniform(-0.05, 0.05)), (bl / 2, bd, bh))
                    if rng.random() < 0.14 and p1 < hi - 0.02:
                        bl = rng.uniform(0.03, 0.10)
                        cc = O + t * (p1 + 0.005) + up * rng.uniform(q0 + bl / 2, max(q0 + bl / 2, q1 - bl / 2)) + nrm * (rng.uniform(-0.0045, 0.001) - 0.006)
                        place(beads[rng.randrange(3)], 'Moertelwulst', cc, (0, 0, rz), (rng.uniform(0.004, 0.006), 0.006, bl / 2))


def mortar_face(ob, nrm):
    """Raumseitige Flaeche eines Wandkoerpers bekommt Moertel (sichtbar nur in den Fugen)."""
    me = ob.data
    me.materials.append(MAT['wallmortar'])
    n = Vector(nrm)
    for p in me.polygons:
        if p.normal.dot(n) > 0.9:
            p.material_index = 1


def build_rubble():
    """Kleiner Bauschutt am Wandfuss (Phasen 1-3 auf der Rohdecke, 4-5 wenige Kruemel auf der Folie)."""
    if P > 5:
        return
    rng = random.Random(77)
    shapes = lump_meshes(5, 31, MAT['mortar'], smooth=False)
    zf = 0.0 if P <= 3 else 0.06
    n = 46 if P <= 3 else 12
    for i in range(n):
        wall = rng.choice(('l', 'h', 'h', 'h', 'r'))
        dd = rng.uniform(0.008, 0.06) if rng.random() < 0.8 else rng.uniform(0.06, 0.16)
        if P >= 4:
            dd += 0.10
        if wall == 'l':
            x, y = dd, rng.uniform(2.0, D - 0.03)
        elif wall == 'h':
            x, y = rng.uniform(0.03, W - 0.03), D - dd
        else:
            x, y = W - dd, rng.uniform(1.95, D - 0.03)
        sz = rng.uniform(0.004, 0.02) * (1.0 if P <= 3 else 0.7)
        r = rng.random()
        mat = MAT['block'] if r < 0.45 else (MAT['eps'] if P >= 4 and r > 0.75 else MAT['mortar'])
        place(rng.choice(shapes), 'Bauschutt', (x, y, zf + sz * 0.25),
              (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0, 6.28)),
              (sz * rng.uniform(0.8, 1.5), sz * rng.uniform(0.6, 1.1), sz * rng.uniform(0.35, 0.7)), mat)


def wall_mat():
    if P <= 5:
        return MAT['brick']
    if P == 6:
        return MAT['plaster']
    return MAT['paint']


def build_room():
    wm = wall_mat()
    # Boden- und Deckenplatte (Kernbohrung via Boolean)
    slab = box('Rohdecke', -0.6, 3.2, -1.6, 3.4, -0.25, 0.0, MAT['slab'], 0.0)
    hole = cyl('Kernbohrung_cut', (X_FL, Y_FL, -0.4), (X_FL, Y_FL, 0.1), 0.078, None, 40)
    hole.hide_render = True
    hole.hide_viewport = True
    mb = slab.modifiers.new('Kernbohrung', 'BOOLEAN')
    mb.object = hole
    mb.operation = 'DIFFERENCE'
    mb.solver = 'EXACT'
    # dunkler Schacht unter der Kernbohrung
    box('Untergeschoss', X_FL - 0.3, X_FL + 0.3, Y_FL - 0.3, Y_FL + 0.3, -0.9, -0.26, MAT['ceil'], 0)
    box('Decke', -0.6, 3.2, -1.6, 3.4, H, H + 0.25, MAT['ceil'] if P < 7 else MAT['ceil_paint'], 0.0)
    # Waende (Rohbau: Steine einzeln davor, Wandkoerper mit Moertel um RECESS zurueck)
    rc = RECESS if P <= 5 else 0.0
    wl = box('Wand links', -0.15, -rc, -0.125, D + 0.15, 0, H, wm, 0.002)
    wh = box('Wand hinten', -0.15, W + 0.175, D + rc, D + 0.15, 0, H, wm, 0.002)
    y0, y1, z0, z1 = WIN
    xr0, xr1 = W + rc, W + 0.175
    wra = box('Wand rechts a', xr0, xr1, -0.125, y0, 0, H, wm, 0.004)
    wrb = box('Wand rechts b', xr0, xr1, y1, D + 0.15, 0, H, wm, 0.004)
    bru = box('Bruestung', xr0, xr1, y0, y1, 0, z0, wm, 0.004)
    box('Sturz', W, xr1, y0, y1, z1, H, MAT['ceil'] if P < 6 else wm, 0.004)
    if P <= 5:
        for ob, nv in ((wl, (1, 0, 0)), (wh, (0, -1, 0)), (wra, (-1, 0, 0)), (wrb, (-1, 0, 0)), (bru, (-1, 0, 0))):
            mortar_face(ob, nv)
        build_blockwalls()
    d0, d1, dh = DOOR
    box('Wand vorne a', -0.15, d0, -0.125, 0.0, 0, H, wm, 0.004)
    box('Wand vorne b', d1, W + 0.175, -0.125, 0.0, 0, H, wm, 0.004)
    box('Tuersturz', d0, d1, -0.125, 0.0, dh, H, wm, 0.004)
    # Korridor (fuer Spiegelung / Licht)
    cw = MAT['paint'] if P == 7 else MAT['plaster'] if P == 6 else MAT['brick']
    box('Korridor Wand', -0.6, 3.2, -1.55, -1.4, 0, H, cw, 0)
    box('Korridor Wand l', -0.6, -0.45, -1.4, 0, 0, H, cw, 0)
    # Aussen: Nachbarschaft nur ueber HDRI; Geruest vor dem Fenster im Rohbau
    if P <= 5:
        gx = W + 0.175 + 0.35
        for yy in (0.35, 2.85):
            cyl('Geruest Stiel', (gx + 0.7, yy, -2.0), (gx + 0.7, yy, 4.5), 0.024, MAT['scaffold'], 12)
            cyl('Geruest Stiel', (gx, yy, -2.0), (gx, yy, 4.5), 0.024, MAT['scaffold'], 12)
        for zz in (0.95, 1.45, 3.65):
            cyl('Geruest Riegel', (gx + 0.7, 0.2, zz), (gx + 0.7, 3.0, zz), 0.024, MAT['scaffold'], 12)
        for k in range(3):
            box('Geruestbrett', gx + 0.05 + k * 0.21, gx + 0.24 + k * 0.21, 0.2, 3.0, -0.05, -0.01, MAT['plank'], 0.003)
            box('Geruestbrett', gx + 0.05 + k * 0.21, gx + 0.24 + k * 0.21, 0.2, 3.0, 2.60, 2.64, MAT['plank'], 0.003)
        box('Bordbrett', gx + 0.62, gx + 0.65, 0.2, 3.0, -0.01, 0.15, MAT['plank'], 0.003)


def build_window():
    y0, y1, z0, z1 = WIN
    xo = W + 0.12   # Fensterebene in der Leibung (aussen buendig mit Daemmung spaeter)
    f = 0.068
    t = 0.075
    fm = MAT['frame']
    box('Rahmen u', xo, xo + t, y0, y1, z0, z0 + f, fm, 0.004)
    box('Rahmen o', xo, xo + t, y0, y1, z1 - f, z1, fm, 0.004)
    box('Rahmen l', xo + 0.002, xo + t - 0.002, y0, y0 + f, z0 + f, z1 - f, fm, 0.004)
    box('Rahmen r', xo + 0.002, xo + t - 0.002, y1 - f, y1, z0 + f, z1 - f, fm, 0.004)
    s = 0.05
    box('Fluegel u', xo - 0.01, xo + 0.05, y0 + f, y1 - f, z0 + f, z0 + f + s, fm, 0.004)
    box('Fluegel o', xo - 0.01, xo + 0.05, y0 + f, y1 - f, z1 - f - s, z1 - f, fm, 0.004)
    box('Fluegel l', xo - 0.008, xo + 0.048, y0 + f, y0 + f + s, z0 + f + s, z1 - f - s, fm, 0.004)
    box('Fluegel r', xo - 0.008, xo + 0.048, y1 - f - s, y1 - f, z0 + f + s, z1 - f - s, fm, 0.004)
    box('Glas i', xo + 0.012, xo + 0.016, y0 + f + s - 0.01, y1 - f - s + 0.01, z0 + f + s - 0.01, z1 - f - s + 0.01, MAT['winglass'], 0)
    box('Glas a', xo + 0.036, xo + 0.040, y0 + f + s - 0.01, y1 - f - s + 0.01, z0 + f + s - 0.01, z1 - f - s + 0.01, MAT['winglass'], 0)
    box('Griff', xo - 0.035, xo - 0.01, y1 - f - 0.035, y1 - f - 0.015, (z0 + z1) / 2 - 0.08, (z0 + z1) / 2 + 0.02, MAT['frame'], 0.004)


# ----------------------------------------------------------------------------- Phase 1: Rohbau-Details
def build_site():
    # Meterriss (FFB + 1.00 m): blaue Schlagschnur, 2 mm vor der Steinflaeche
    zr = FFB + 1.0
    wy = D - 0.002
    if P <= 5:
        cb = MAT['chalk_b']
        stroke('Meterriss h', (0.0, wy, zr), (W, wy, zr), 0.011, cb, (0, -1, 0), seed=1)
        stroke('Meterriss l', (0.002, 1.45, zr), (0.002, D, zr), 0.011, cb, (1, 0, 0), seed=2)
        stroke('Meterriss r', (W - 0.002, WIN[1], zr), (W - 0.002, D, zr), 0.011, cb, (-1, 0, 0), seed=3)
        stroke('Meterriss r2', (W - 0.002, 0.6, zr), (W - 0.002, WIN[0], zr), 0.011, cb, (-1, 0, 0), seed=4)
        for i, xx in enumerate((0.3, 1.0, 1.9)):
            stroke('Meterriss Strich', (xx + 0.003, wy, zr + 0.012), (xx - 0.002, wy, zr - 0.075), 0.009, MAT['mark_b'], (0, -1, 0), 0.0015, 10 + i)

    def hmark(name, x, z, half, seed):
        a = random.Random(seed).uniform(-0.05, 0.05)
        dx, dz = half * math.cos(a), half * math.sin(a)
        stroke(name, (x - dx, wy, z - dz), (x + dx, wy, z + dz), 0.010, MAT['mark_r'], (0, -1, 0), 0.002, seed)
    if P <= 2:
        # Achsen der Apparate an der Rueckwand: von Hand gespruehte Linien und Kreuze
        for i, x in enumerate((X_WC, X_LAV)):
            stroke('Achse', (x + 0.003, wy, 0.25), (x - 0.002, wy, 1.45), 0.010, MAT['mark_r'], (0, -1, 0), 0.003, 20 + i)
        hmark('WC Hoehe', X_WC, FFB + 0.23, 0.12, 31)
        hmark('Lav Hoehe', X_LAV, FFB + 0.55, 0.12, 32)
        stroke('Dusche Achse', (X_SH - 0.002, wy, 0.85), (X_SH + 0.003, wy, 2.40), 0.010, MAT['mark_r'], (0, -1, 0), 0.003, 33)
        hmark('Dusche Mischer', X_SH, FFB + 1.05, 0.10, 34)
        hmark('Dusche Brause', X_SH, FFB + 2.2, 0.10, 35)
        stroke('Vorwand Kante', (0.05, wy, 2.55), (W - 0.05, wy, 2.55), 0.011, MAT['chalk_r'], (0, -1, 0), seed=36)
    if P <= 3:
        fz = 0.0012
        cr = MAT['chalk_r']
        # Boden: Schlagschnur fuer Vorwandflucht, Duschbereich, Rinne; Achsen von Hand
        stroke('Flucht Vorwand', (0.02, VB, fz), (W - 0.02, VB, fz), 0.011, cr, seed=40)
        stroke('Dusche Rand', (0.97, VB - 0.03, fz), (0.97, 1.62, fz), 0.011, cr, seed=41)
        stroke('Dusche vorn', (1.0, 1.62, fz), (0.03, 1.62, fz), 0.011, cr, seed=42)
        stroke('Rinne', (0.08, 2.70, fz), (0.87, 2.70, fz), 0.011, cr, seed=43)
        for i, x in enumerate((X_WC, X_LAV)):
            stroke('Achse Boden', (x, VB - 0.02, fz), (x + 0.004, VB - 0.34, fz), 0.011, MAT['mark_r'], (0, 0, 1), 0.002, 50 + i)
            a = random.Random(60 + i).uniform(-0.08, 0.08)
            stroke('Achse Boden q', (x - 0.07, VB - 0.25 - 0.07 * a, fz), (x + 0.07, VB - 0.25 + 0.07 * a, fz), 0.011, MAT['mark_r'], (0, 0, 1), 0.002, 60 + i)
        decal_circle('Kernbohrung Markierung', (X_FL, Y_FL, fz), 0.13, 0.012, MAT['mark_r'])
    if P <= 2:
        # Maurerkessel mit Restmoertel
        cx, cy = 0.42, 2.05
        rb, rt, hgt = 0.19, 0.235, 0.26
        rings_ = []
        for rr, zz in ((rb - 0.01, 0.0), (rb, 0.012), (rt, hgt - 0.01), (rt + 0.012, hgt), (rt - 0.004, hgt + 0.004), (rt - 0.012, hgt - 0.01), (rb - 0.012, 0.02)):
            rings_.append([Vector((cx + rr * math.cos(2 * math.pi * j / 40), cy + rr * math.sin(2 * math.pi * j / 40), zz)) for j in range(40)])
        loft('Maurerkessel', rings_, MAT['rubber'], True, True, 1)
        disc('Restmoertel', (cx, cy, 0.09), (0, 0, 1), rb + 0.012, 0.02, MAT['mortar'], 40)
        # Moertelbatzen und Backsteinstuecke
        import random as _r
        _r.seed(4)
        for i in range(16):
            x = _r.uniform(0.05, W - 0.05)
            y = D - _r.uniform(0.02, 0.18) if i < 10 else _r.uniform(1.9, D - 0.1)
            if i % 4 == 0:
                x = _r.choice((_r.uniform(0.02, 0.12), _r.uniform(W - 0.12, W - 0.02)))
                y = _r.uniform(1.8, D - 0.05)
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
            s = _r.uniform(0.015, 0.04)
            for v in bm.verts:
                v.co = Vector((x + v.co.x * s * _r.uniform(0.9, 1.8), y + v.co.y * s * _r.uniform(0.9, 1.8), max(0.0, v.co.z * s * 0.3 + s * 0.05)))
            me = bpy.data.meshes.new('Moertelbatzen')
            bm.to_mesh(me)
            bm.free()
            link_obj('Moertelbatzen', me, MAT['mortar'], True)
        for (x, y, rz, s) in ((0.12, 2.55, 0.4, 0.13), (2.22, 2.15, 1.1, 0.09), (0.75, 2.62, 2.2, 0.07)):
            obox('Backsteinstueck', (x, y, s * 0.35), (s, s * 0.62, s * 0.7), rz, MAT['block'], 0.006)
    if P <= 5:
        # Baukabel vom Korridor (ab Phase 4 auf Folie und Heizrohren)
        zc = 0.008 if P <= 3 else 0.06 + 0.0225
        pts = [(1.9, -0.6, zc), (1.95, 0.6, zc), (2.15, 1.4, zc), (2.18, 2.1, zc), (2.05, 2.62, zc), (2.30, 2.75, zc), (2.36, 2.95, 0.3)]
        sweep('Baukabel', rounded(pts, 0.25, 8), 0.0055, MAT['orange_pl'], 10)
    build_rubble()


# ----------------------------------------------------------------------------- Phase 2: Abwasser
def build_drainage():
    cover = P >= 6
    # Fallleitung DN 100 (PE 110) durch beide Kernbohrungen
    if not cover:
        pe_pipe('Fallleitung', [(X_FL, Y_FL, -0.30), (X_FL, Y_FL, H + 0.3)], 0.110, beads=False)
        for z in (0.30, 0.52, 1.30):
            ring('Schweisswulst', (X_FL, Y_FL, z), (0, 0, 1), 0.0565, 0.0028, MAT['pe'], 8, 32)
        # Elektroschweissmuffe
        cyl('E-Muffe', (X_FL, Y_FL, 1.18), (X_FL, Y_FL, 1.30), 0.064, MAT['dark_pl'], 32)
        for s in (-1, 1):
            cyl('E-Muffe Pol', (X_FL, Y_FL - 0.064, 1.24 + s * 0.04), (X_FL, Y_FL - 0.078, 1.24 + s * 0.04), 0.006, MAT['dark_pl'], 12)
        clamp_wall('Schelle Fall 1', (X_FL, Y_FL, 1.02), 0.055)
        clamp_wall('Schelle Fall 2', (X_FL, Y_FL, 2.35), 0.055)
        # Kernbohrung vergossen + Brandschutzmanschette
        disc('Verguss', (X_FL, Y_FL, 0.004), (0, 0, 1), 0.09, 0.008, MAT['mortar'], 40)
        cyl('Brandschutzband', (X_FL, Y_FL, 0.008), (X_FL, Y_FL, 0.05), 0.0605, MAT['red_pl'], 40)
        # Abzweige
        cyl('Abzweig Fitting', (X_FL, Y_FL, 0.08), (X_FL, Y_FL, 0.30), 0.0565, MAT['pe'], 32)
        cyl('Abzweig Fitting2', (X_FL, Y_FL, 0.36), (X_FL, Y_FL, 0.52), 0.0565, MAT['pe'], 32)
    # WC-Anschluss DN 90 (mit Gefaelle zur Fallleitung)
    if not cover:
        pe_pipe('WC Anschlussleitung', [(X_FL - 0.04, Y_FL, 0.175), (X_WC, Y_FL, 0.181), (X_WC, Y_FL, 0.30)], 0.090, 1.0)
        if P == 2:
            cap('WC Stopfen', (X_WC, Y_FL, 0.30), (0, 0, 1), 0.047, 0.03, MAT['red_pl'])
    # Lavabo DN 50 (PE 50)
    if not cover:
        pe_pipe('Lavabo Leitung', [(X_FL + 0.04, Y_FL + 0.02, 0.44), (X_LAV, Y_FL + 0.02, 0.447), (X_LAV, Y_FL + 0.02, 0.52)], 0.050, 1.2)
        if P == 2:
            cap('Lavabo Stopfen', (X_LAV, Y_FL + 0.02, 0.52), (0, 0, 1), 0.027, 0.03, MAT['red_pl'])
        clamp_wall('Schelle Lav', (X_LAV - 0.13, Y_FL + 0.02, 0.445), 0.025, rod=True)
    # Dusche: Rinnenkoerper + Leitung DN 56 mit sichtbarem Gefaelle (2 %)
    yr = 2.70
    if P <= 5:
        z_out = 0.064
        pe_pipe('Duschleitung', [(X_SH, yr - 0.02, z_out), (X_SH, 2.935, z_out), (X_FL - 0.05, 2.935, z_out - 0.024)], 0.056, 1.3)
        for x in (0.86, 1.25):
            t = (x - X_SH) / (X_FL - 0.05 - X_SH)
            clamp_floor('Bodenschelle', (x, 2.935, z_out - 0.024 * t), 0.028)
        # Siphonkoerper
        cyl('Siphon', (X_SH, yr, 0.015), (X_SH, yr, 0.085), 0.058, MAT['dark_pl'], 32)
    if P <= 6:
        z_top = FFB - 0.012 if P >= 6 else FFB - 0.005
        box('Rinnenkoerper', 0.075, 0.875, yr - 0.035, yr + 0.035, 0.07, z_top, MAT['steel'], 0.002)
        box('Rinnenflansch', 0.055, 0.895, yr - 0.06, yr + 0.06, z_top - 0.004, z_top, MAT['steel'], 0.001)
        box('Bauschutzdeckel', 0.07, 0.88, yr - 0.04, yr + 0.04, z_top, z_top + 0.006, MAT['orange_pl'], 0.002)
        if P <= 5:
            for x in (0.11, 0.84):
                for dy in (-0.05, 0.05):
                    cyl('Rinnenfuss', (x, yr + dy, 0.0), (x, yr + dy, z_top - 0.004), 0.005, MAT['galv'], 10)
                    box('Fussplatte', x - 0.015, x + 0.015, yr + dy - 0.015, yr + dy + 0.015, 0, 0.004, MAT['galv'], 0.001)
    if P == 2:
        # Rohr-Reststuecke
        pe_pipe('Reststueck', [(2.05, 2.05, 0.045), (2.32, 1.92, 0.045)], 0.090, beads=False)
        pe_pipe('Reststueck2', [(1.95, 2.30, 0.026), (2.20, 2.42, 0.026)], 0.050, beads=False)


# ----------------------------------------------------------------------------- Phase 3: Wasser + Montageelemente
def rail(name, x0, x1, z0, z1, y0=VW, y1=VW + 0.04):
    box(name, x0, x1, y0, y1, z0, z1, MAT['galv'], 0.003)


def wandscheibe(name, x, z, capmat, y_front=2.755):
    box(name + ' Koerper', x - 0.025, x + 0.025, VW - 0.005, VW + 0.03, z - 0.04, z + 0.025, MAT['brass'], 0.004)
    cyl(name + ' Stutzen', (x, VW, z), (x, y_front + 0.012, z), 0.0135, MAT['brass'], 20)
    cyl(name + ' Kappe', (x, y_front + 0.015, z), (x, y_front - 0.006, z), 0.017, capmat, 24)


def rir(name, pts, col, radius=0.2):
    mat = MAT['rir_b'] if col == 'b' else MAT['rir_r']
    return sweep(name, rounded(pts, radius, 10), 0.0125, mat, 16)


def build_water():
    if P >= 6:
        build_wall_stubs()
        return
    # Montagerahmen raumhoch
    for x in (0.02, 0.91, 2.345):
        rail('Profil vertikal', x, x + 0.045, 0.0005, H - 0.0005, )
        box('Wandwinkel', x + 0.004, x + 0.041, VW + 0.04, D - 0.001, H - 0.12, H - 0.08, MAT['galv'], 0.002)
        box('Fussplatte', x - 0.02, x + 0.065, VW - 0.01, VW + 0.07, 0.0005, 0.005, MAT['galv'], 0.001)
    for z in (FFB + 1.14, H - 0.09):
        rail('Profil horizontal', 0.003, W - 0.003, z, z + 0.045, VW + 0.004, VW + 0.044)
    rail('Traverse Mischer', 0.065, 0.91, FFB + 0.94, FFB + 0.985, VW + 0.004, VW + 0.044)
    rail('Traverse Brause', 0.065, 0.91, FFB + 2.12, FFB + 2.165, VW + 0.004, VW + 0.044)
    # WC-Element 112 cm
    for x in (1.085, 1.535):
        rail('WC Stiel', x, x + 0.04, 0.10, FFB + 1.12, VW, VW + 0.035)
        box('WC Fuss', x + 0.008, x + 0.032, VW + 0.005, VW + 0.03, 0.0, 0.11, MAT['galv'], 0.002)
        box('WC Fussplatte', x - 0.015, x + 0.055, VW - 0.02, VW + 0.05, 0.0005, 0.005, MAT['galv'], 0.001)
    rail('WC Traverse o', 1.085, 1.575, FFB + 1.08, FFB + 1.12, VW + 0.003, VW + 0.033)
    box('WC Montageplatte', 1.10, 1.56, VW + 0.002, VW + 0.012, FFB + 0.12, FFB + 0.38, MAT['galv'], 0.002)
    # UP-Spuelkasten mit Bauschutz
    box('Spuelkasten', 1.14, 1.52, VW + 0.01, VW + 0.13, FFB + 0.50, FFB + 1.06, MAT['white_pl'], 0.012)
    box('Spuelkasten Deckel', 1.205, 1.455, VW - 0.035, VW + 0.01, FFB + 0.875, FFB + 1.045, MAT['cover'], 0.006)
    cyl('Spuelrohr', (X_WC, VW + 0.06, FFB + 0.50), (X_WC, VW + 0.06, FFB + 0.36), 0.022, MAT['white_pl'], 20)
    sweep('Spuelrohrbogen', rounded([(X_WC, VW + 0.06, FFB + 0.36), (X_WC, VW + 0.06, FFB + 0.32), (X_WC, 2.745, FFB + 0.32)], 0.04), 0.0225, MAT['white_pl'], 20)
    cap('Spuelrohr Stopfen', (X_WC, 2.75, FFB + 0.32), (0, -1, 0), 0.0245, 0.025, MAT['white_pl2'])
    # WC-Ablaufbogen DN 90 nach vorne
    pe_pipe('WC Bogen', [(X_WC, Y_FL, 0.29), (X_WC, Y_FL, FFB + 0.23), (X_WC, 2.75, FFB + 0.23)], 0.090, 0.9)
    cap('WC Ablauf Stopfen', (X_WC, 2.752, FFB + 0.23), (0, -1, 0), 0.047, 0.03, MAT['white_pl2'])
    for s in (-1, 1):
        cyl('WC Gewindestange', (X_WC + s * 0.09, VW + 0.01, FFB + 0.32), (X_WC + s * 0.09, 2.66, FFB + 0.32), 0.006, MAT['galv_clean'], 12)
        cyl('WC Schutzhuelse', (X_WC + s * 0.09, 2.78, FFB + 0.32), (X_WC + s * 0.09, 2.70, FFB + 0.32), 0.0085, MAT['cover'], 14)
    # Lavabo-Element 112 cm
    for x in (1.785, 2.235):
        rail('Lav Stiel', x, x + 0.04, 0.10, FFB + 1.12, VW, VW + 0.035)
        box('Lav Fuss', x + 0.008, x + 0.032, VW + 0.005, VW + 0.03, 0.0, 0.11, MAT['galv'], 0.002)
        box('Lav Fussplatte', x - 0.015, x + 0.055, VW - 0.02, VW + 0.05, 0.0005, 0.005, MAT['galv'], 0.001)
    rail('Lav Traverse o', 1.785, 2.275, FFB + 1.08, FFB + 1.12, VW + 0.003, VW + 0.033)
    rail('Lav Traverse Wasser', 1.785, 2.275, FFB + 0.555, FFB + 0.585, VW + 0.03, VW + 0.06)
    rail('Lav Traverse Befestigung', 1.785, 2.275, FFB + 0.84, FFB + 0.88, VW + 0.003, VW + 0.033)
    for s in (-1, 1):
        cyl('Lav Gewindestange', (X_LAV + s * 0.09, VW, FFB + 0.86), (X_LAV + s * 0.09, 2.66, FFB + 0.86), 0.005, MAT['galv_clean'], 12)
        cyl('Lav Schutzhuelse', (X_LAV + s * 0.09, 2.78, FFB + 0.86), (X_LAV + s * 0.09, 2.70, FFB + 0.86), 0.0075, MAT['cover'], 14)
    wandscheibe('Lav WS warm', X_LAV - 0.075, FFB + 0.55, MAT['red_pl'])
    wandscheibe('Lav WS kalt', X_LAV + 0.075, FFB + 0.55, MAT['blue_pl'])
    pe_pipe('Lav Bogen', [(X_LAV, Y_FL + 0.02, 0.51), (X_LAV, Y_FL + 0.02, FFB + 0.44), (X_LAV, 2.75, FFB + 0.44)], 0.050, 1.0)
    cap('Lav Ablauf Stopfen', (X_LAV, 2.752, FFB + 0.44), (0, -1, 0), 0.027, 0.025, MAT['white_pl2'])
    # Dusche: UP-Grundkoerper Mischer + Anschluesse
    zm = FFB + 1.05
    disc('UP-Grundkoerper', (X_SH, VW + 0.02, zm), (0, 1, 0), 0.078, 0.09, MAT['dark_pl'], 40)
    box('UP Putzschutz', X_SH - 0.085, X_SH + 0.085, 2.742, VW - 0.02, zm - 0.085, zm + 0.085, MAT['white_pl2'], 0.01)
    for dx, dz in ((-1, 0), (1, 0), (0, 1), (0, -1)):
        cyl('UP Anschluss', (X_SH + dx * 0.07, VW + 0.03, zm + dz * 0.07), (X_SH + dx * 0.095, VW + 0.03, zm + dz * 0.095), 0.014, MAT['brass'], 16)
    sweep('Steigrohr Brause', rounded([(X_SH, VW + 0.03, zm + 0.095), (X_SH, VW + 0.03, FFB + 2.12)], 0.1), 0.008, MAT['msv'], 14)
    wandscheibe('Brause WS', X_SH, FFB + 2.16, MAT['white_pl2'])
    sweep('Rohr Handbrause', rounded([(X_SH, VW + 0.03, zm - 0.095), (X_SH, VW + 0.03, FFB + 0.86), (0.80, VW + 0.03, FFB + 0.86), (0.80, VW + 0.03, FFB + 0.88)], 0.05), 0.008, MAT['msv'], 14)
    wandscheibe('Handbrause WS', 0.80, FFB + 0.92, MAT['white_pl2'])
    # Rohr-in-Rohr ueber den Boden (warm links, kalt rechts)
    z0 = 0.0125
    if P == 3:
        rir('RiR Lav warm', [(1.58, -0.3, z0), (1.58, 1.55, z0), (1.95, 2.30, z0), (1.955, 2.86, z0), (1.955, 2.86, FFB + 0.44), (X_LAV - 0.075, 2.86, FFB + 0.50)], 'r', 0.22)
        rir('RiR Lav kalt', [(1.625, -0.3, z0), (1.625, 1.50, z0), (2.105, 2.28, z0), (2.105, 2.86, z0), (2.105, 2.86, FFB + 0.44), (X_LAV + 0.075, 2.86, FFB + 0.50)], 'b', 0.22)
        rir('RiR WC kalt', [(1.535, -0.3, z0), (1.535, 1.65, z0), (1.49, 2.40, z0), (1.49, 2.87, z0), (1.49, 2.87, FFB + 1.0), (1.47, 2.87, FFB + 1.03)], 'b', 0.22)
        rir('RiR Dusche warm', [(1.44, -0.3, z0), (1.40, 1.45, z0), (1.02, 2.30, z0), (1.0, 2.865, z0), (X_SH - 0.11, 2.865, z0), (X_SH - 0.11, 2.865, zm - 0.10), (X_SH - 0.095, 2.83, zm)], 'r', 0.2)
        rir('RiR Dusche kalt', [(1.485, -0.3, z0), (1.45, 1.45, z0), (1.06, 2.32, z0), (1.045, 2.905, z0), (X_SH + 0.11, 2.905, z0), (X_SH + 0.11, 2.905, zm - 0.10), (X_SH + 0.095, 2.83, zm)], 'b', 0.2)
        # Lochband-Befestigungen
        for (xa, xb, y) in ((1.53, 1.68, 1.95), (1.85, 2.15, 2.45), (1.36, 1.50, 1.80)):
            box('Lochband', xa, xb, y - 0.009, y + 0.009, 0.026, 0.0275, MAT['galv'], 0.0005)
            for x in (xa, xb):
                box('Lochband Fuss', x - 0.005, x + 0.005, y - 0.009, y + 0.009, 0.0, 0.0275, MAT['galv'], 0.0005)
        build_pump()
    else:
        # ab Phase 4: Steigleitungen in der Vorwand bleiben sichtbar
        rir('RiR Lav warm', [(1.955, 2.86, 0.05), (1.955, 2.86, FFB + 0.44), (X_LAV - 0.075, 2.86, FFB + 0.50)], 'r', 0.22)
        rir('RiR Lav kalt', [(2.105, 2.86, 0.05), (2.105, 2.86, FFB + 0.44), (X_LAV + 0.075, 2.86, FFB + 0.50)], 'b', 0.22)
        rir('RiR WC kalt', [(1.49, 2.87, 0.05), (1.49, 2.87, FFB + 1.0), (1.47, 2.87, FFB + 1.03)], 'b', 0.22)
        rir('RiR Dusche warm', [(X_SH - 0.11, 2.865, 0.05), (X_SH - 0.11, 2.865, zm - 0.10), (X_SH - 0.095, 2.83, zm)], 'r', 0.2)
        rir('RiR Dusche kalt', [(X_SH + 0.11, 2.905, 0.05), (X_SH + 0.11, 2.905, zm - 0.10), (X_SH + 0.095, 2.83, zm)], 'b', 0.2)
    # Rohrclips an den Profilen
    for (x, z) in ((1.49, 0.6), (1.955, 0.30), (2.105, 0.30), (X_SH - 0.11, 0.65), (X_SH + 0.11, 0.65)):
        box('Clip', x - 0.018, x + 0.018, VW + 0.04, VW + 0.075, z - 0.01, z + 0.01, MAT['dark_pl'], 0.003)


def build_wall_stubs():
    """Ab Beplankung: nur noch Anschluesse vor der Platte sichtbar (Phase 6)."""
    if P != 6:
        return
    zm = FFB + 1.05
    box('Spuelkasten Deckel', 1.205, 1.455, VW - 0.042, VB, FFB + 0.875, FFB + 1.045, MAT['cover'], 0.006)
    cap('Spuelrohr Stopfen', (X_WC, VB + 0.005, FFB + 0.32), (0, -1, 0), 0.0245, 0.035, MAT['white_pl2'])
    cap('WC Ablauf', (X_WC, VB + 0.005, FFB + 0.23), (0, -1, 0), 0.047, 0.03, MAT['white_pl2'])
    for s in (-1, 1):
        cyl('WC Schutzhuelse', (X_WC + s * 0.09, VB, FFB + 0.32), (X_WC + s * 0.09, 2.69, FFB + 0.32), 0.0085, MAT['cover'], 14)
        cyl('Lav Schutzhuelse', (X_LAV + s * 0.09, VB, FFB + 0.86), (X_LAV + s * 0.09, 2.69, FFB + 0.86), 0.0075, MAT['cover'], 14)
    for x, m in ((X_LAV - 0.075, MAT['red_pl']), (X_LAV + 0.075, MAT['blue_pl'])):
        cyl('WS Stutzen', (x, VB, FFB + 0.55), (x, 2.758, FFB + 0.55), 0.0135, MAT['brass'], 20)
        cyl('WS Kappe', (x, 2.760, FFB + 0.55), (x, 2.738, FFB + 0.55), 0.017, m, 24)
    cap('Lav Ablauf', (X_LAV, VB + 0.005, FFB + 0.44), (0, -1, 0), 0.027, 0.03, MAT['white_pl2'])
    box('UP Putzschutz', X_SH - 0.085, X_SH + 0.085, 2.738, VB, zm - 0.085, zm + 0.085, MAT['white_pl2'], 0.01)
    for (x, z) in ((X_SH, FFB + 2.16), (0.80, FFB + 0.92)):
        cyl('WS Stutzen', (x, VB, z), (x, 2.75, z), 0.0135, MAT['brass'], 20)
        cyl('WS Kappe', (x, 2.752, z), (x, 2.733, z), 0.017, MAT['white_pl2'], 24)


def build_pump():
    """Druckpruefpumpe mit Manometer, Schlauch an Lavabo kalt."""
    cx, cy, rz = 1.86, 2.22, -0.35
    obox('Pruefpumpe Behaelter', (cx, cy, 0.075), (0.40, 0.16, 0.15), rz, MAT['red_pl'], 0.012)
    obox('Pruefpumpe Deckel', (cx, cy, 0.152), (0.36, 0.13, 0.008), rz, MAT['dark_pl'], 0.003)
    c, s = math.cos(rz), math.sin(rz)

    def L(dx, dy, z):
        return Vector((cx + dx * c - dy * s, cy + dx * s + dy * c, z))
    cyl('Pumpenzylinder', L(-0.08, 0.0, 0.155), L(-0.08, 0.0, 0.23), 0.016, MAT['steel'], 16)
    sweep('Pumpenhebel', [L(-0.08, 0, 0.235), L(0.05, 0, 0.30), L(0.24, 0, 0.32)], 0.009, MAT['dark_pl'], 12)
    cyl('Hebelgriff', L(0.18, 0, 0.317), L(0.27, 0, 0.322), 0.014, MAT['rubber'], 16)
    # Manometer
    mc = L(0.12, -0.085, 0.10)
    cyl('Manometer Gehaeuse', mc - Vector((-s, c, 0)) * 0.0, mc + Vector((s, -c, 0)) * 0.028, 0.042, MAT['steel'], 40)
    face = mc + Vector((s, -c, 0)) * 0.0285
    disc('Manometer Zifferblatt', face, (s, -c, 0), 0.037, 0.001, MAT['white_pl2'], 40)
    for k in range(9):
        a = math.radians(-135 + k * 33.75)
        tvec = Vector((c * math.sin(a), s * math.sin(a), math.cos(a)))
        p0 = face + tvec * 0.028 + Vector((s, -c, 0)) * 0.0008
        p1 = face + tvec * 0.034 + Vector((s, -c, 0)) * 0.0008
        decal_line('Skala', p0, p1, 0.0018, MAT['black'], (s, -c, 0))
    a = math.radians(30)
    tvec = Vector((c * math.sin(a), s * math.sin(a), math.cos(a)))
    decal_line('Zeiger', face + Vector((s, -c, 0)) * 0.0015, face + tvec * 0.03 + Vector((s, -c, 0)) * 0.0015, 0.0025, MAT['red_pl'], (s, -c, 0))
    disc('Manometer Glas', face + Vector((s, -c, 0)) * 0.004, (s, -c, 0), 0.04, 0.002, MAT['glass'], 40)
    # Schlauch zur Wandscheibe Lavabo kalt
    end = Vector((X_LAV + 0.075, 2.735, FFB + 0.55))
    st = L(0.19, 0.0, 0.10)
    pts = [st, st + Vector((0.05, 0.02, -0.06)), Vector((2.05, 2.45, 0.012)), Vector((2.10, 2.62, 0.02)), Vector((end.x, 2.70, 0.30)), end + Vector((0, -0.03, -0.02)), end]
    sweep('Pruefschlauch', rounded(pts, 0.12, 8), 0.0065, MAT['rubber'], 12)
    cyl('Pruefanschluss', end + Vector((0, -0.002, 0)), end + Vector((0, -0.035, 0)), 0.011, MAT['brass'], 16)


# ----------------------------------------------------------------------------- Phase 4: Fussbodenheizung
def build_heating():
    if P >= 7:
        return
    zt = 0.06 if P <= 5 else 0.12
    hs = 0.15 if P <= 5 else 0.135
    # Randdaemmstreifen (mit Folienlasche)
    box('Randstreifen l', 0.0, 0.008, 0.0, VB, 0.0, hs, MAT['foam'], 0.002)
    box('Randstreifen r', W - 0.008, W, 0.0, VB, 0.0, hs, MAT['foam'], 0.002)
    box('Randstreifen v', 0.0, W, VB - 0.008, VB, 0.0, hs, MAT['foam'], 0.002)
    if P >= 6:
        return
    box('Lasche l', 0.008, 0.10, 0.0, VB - 0.008, zt, zt + 0.0008, MAT['foam'], 0.0)
    box('Lasche r', W - 0.10, W - 0.008, 0.0, VB - 0.008, zt, zt + 0.0008, MAT['foam'], 0.0)
    box('Lasche v', 0.92, W - 0.008, VB - 0.10, VB - 0.008, zt, zt + 0.0008, MAT['foam'], 0.0)
    # Daemmung + Systemfolie, Aussparung fuer die Duschrinne
    box('Trittschall', 0.008, W - 0.008, -0.12, VB - 0.008, 0.0, 0.03, MAT['eps'], 0.0)
    box('Systemplatte', 0.008, W - 0.008, -0.12, 2.62, 0.03, zt, MAT['foil'], 0.0)
    box('Systemplatte b', 0.92, W - 0.008, 2.62, VB - 0.008, 0.03, zt, MAT['foil'], 0.0)
    box('Systemplatte c', 0.008, 0.045, 2.62, VB - 0.008, 0.03, zt, MAT['foil'], 0.0)
    # Fussbodenheizung Maeander, 10 cm, Vorlauf entlang linker Wand
    z = zt + 0.0085
    pts = [(1.30, -0.3, z), (0.08, 0.05, z), (0.08, 2.56, z)]
    y = 2.56
    left = True
    while y > 0.30:
        if left:
            pts += [(0.10, y, z), (2.27, y, z)]
        else:
            pts += [(2.27, y, z), (0.18, y, z)]
        left = not left
        y -= 0.10
    pts.append((pts[-1][0], -0.3, z))
    path = rounded(pts, 0.048, 10)
    sweep('FBH Rohr', path, 0.0085, MAT['pex'], 14)
    # Tackernadeln
    rows = list(np.arange(2.56, 0.30, -0.10))
    for yr in rows:
        for x in np.arange(0.35, 2.2, 0.42):
            xx = x + (0.12 if int(round(yr * 10)) % 2 else 0.0)
            box('Tacker', xx - 0.003, xx + 0.003, yr - 0.014, yr + 0.014, z + 0.007, z + 0.011, MAT['white_pl2'], 0.0)
            for s in (-1, 1):
                box('Tacker Bein', xx - 0.003, xx + 0.003, yr + s * 0.0125 - 0.0015, yr + s * 0.0125 + 0.0015, zt - 0.005, z + 0.011, MAT['white_pl2'], 0.0)
    # Handtuchradiator: Anschlussstutzen an der rechten Wand
    for yy, m in ((1.32, MAT['red_pl']), (1.68, MAT['blue_pl'])):
        sweep('HT Anschluss', rounded([(W - 0.06, yy, 0.0), (W - 0.06, yy, FFB + 0.20)], 0.05), 0.008, MAT['msv'], 14)
        cyl('HT Schutzrohr', (W - 0.06, yy, 0.0), (W - 0.06, yy, zt + 0.03), 0.0125, MAT['rir_r'] if yy < 1.5 else MAT['rir_b'], 14)
        cyl('HT Kappe', (W - 0.06, yy, FFB + 0.195), (W - 0.06, yy, FFB + 0.225), 0.0115, m, 18)


# ----------------------------------------------------------------------------- Phase 5: Lueftung
X_DUCT = 1.22
Z_DUCT = FFB + 1.95


def build_vent():
    if P >= 6:
        if P == 6:
            cyl('Lueftung Stutzen', (X_DUCT, VB + 0.01, Z_DUCT), (X_DUCT, VB - 0.018, Z_DUCT), 0.0645, MAT['galv_clean'], 40)
            disc('Lueftung Deckel', (X_DUCT, VB - 0.022, Z_DUCT), (0, 1, 0), 0.068, 0.01, MAT['cover'], 40)
        return
    r = 0.0625
    x0 = 0.64
    path = rounded([(x0, 2.925, H + 0.3), (x0, 2.925, Z_DUCT), (X_DUCT, 2.925, Z_DUCT), (X_DUCT, 2.70, Z_DUCT)], 0.15, 12)
    sweep('Abluftrohr', path, r, MAT['spiral'], 28)
    ring('Muffe', (x0, 2.925, FFB + 2.32), (0, 0, 1), r + 0.003, 0.004, MAT['spiral'], 8, 36)
    ring('Muffe', (0.98, 2.925, Z_DUCT), (1, 0, 0), r + 0.003, 0.004, MAT['spiral'], 8, 36)
    cyl('Ventilstutzen', (X_DUCT, 2.79, Z_DUCT), (X_DUCT, 2.735, Z_DUCT), r + 0.004, MAT['galv_clean'], 36)
    disc('Schutzdeckel', (X_DUCT, 2.729, Z_DUCT), (0, 1, 0), r + 0.009, 0.012, MAT['red_pl'], 40)
    for xc in (0.86, 1.08):
        ring('Lueftungsschelle', (xc, 2.925, Z_DUCT), (1, 0, 0), r + 0.006, 0.0045, MAT['galv'], 8, 36)
        cyl('Lueftungsschelle Stange', (xc, 2.925, Z_DUCT + r + 0.006), (xc, 2.925, Z_DUCT + 0.16), 0.005, MAT['galv'], 10)
        box('Lueftungsschelle Winkel', xc - 0.02, xc + 0.02, 2.925, D - 0.001, Z_DUCT + 0.155, Z_DUCT + 0.165, MAT['galv'], 0.001)
    clamp_wall('Lueftungsschelle v', (x0, 2.925, FFB + 2.45), r)


# ----------------------------------------------------------------------------- Phase 6: Ausbau
def build_finish_shell():
    if P < 6:
        return
    if P == 6:
        box('Unterlagsboden', 0.0, W, -0.6, VB, 0.0, 0.12, MAT['screed'], 0.0)
    box('Beplankung', 0.0, W, VB, VW, 0.0, H, MAT['board'] if P == 6 else MAT['paint'], 0.0)


def build_ausbau():
    if P != 6:
        return
    # Abdichtung Duschbereich (Waende bis 2.20 m, Boden) + Dichtband
    sz = FFB + 2.05
    box('Abdichtung Wand', 0.0, 0.97, VB - 0.0015, VB, 0.12, sz, MAT['seal'], 0.0)
    box('Abdichtung Wand l', 0.0, 0.0015, 1.55, VB, 0.12, sz, MAT['seal'], 0.0)
    box('Abdichtung Boden', 0.0, 1.25, 1.45, VB, 0.12, 0.1215, MAT['seal'], 0.0)
    fl = MAT['fleece']
    box('Dichtband Ecke', 0.0015, 0.07, VB - 0.0025, VB - 0.0015, 0.12, sz, fl, 0.0)
    box('Dichtband Ecke2', 0.0015, 0.0025, VB - 0.07, VB - 0.0015, 0.12, sz, fl, 0.0)
    box('Dichtband Boden h', 0.0, 1.25, VB - 0.07, VB - 0.0015, 0.1215, 0.1225, fl, 0.0)
    box('Dichtband Wand h', 0.0, 1.25, VB - 0.0025, VB - 0.0015, 0.12, 0.19, fl, 0.0)
    box('Dichtband Boden l', 0.0015, 0.07, 1.45, VB, 0.1215, 0.1225, fl, 0.0)
    for (x0, x1, y0, y1) in ((0.03, 0.92, 2.60, 2.635), (0.03, 0.92, 2.765, 2.80), (0.03, 0.065, 2.60, 2.80), (0.885, 0.92, 2.60, 2.80)):
        box('Dichtband Rinne', x0, x1, min(y0, VB - 0.0016), min(y1, VB - 0.0016), 0.1215, 0.1228, fl, 0.0)
    # Wandplatten Dusche (unterste Reihe, mit Aussparungen)
    ty = VB - 0.012
    zm = FFB + 1.05
    t = MAT['tile_w']
    pl = box('Platten Dusche', 0.0, 0.97, ty, VB - 0.0015, FFB, FFB + 1.198, t, 0.0015)
    cutters = (box('Aussparung UP_cut', X_SH - 0.09, X_SH + 0.09, ty - 0.01, VB + 0.01, zm - 0.09, zm + 0.09, None, 0.0),
               cyl('Bohrung WS_cut', (0.80, ty - 0.01, FFB + 0.92), (0.80, VB + 0.01, FFB + 0.92), 0.03, None, 32))
    for k, ct in enumerate(cutters):
        ct.hide_render = True
        ct.hide_viewport = True
        mb = pl.modifiers.new('Aussparung %d' % k, 'BOOLEAN')
        mb.object = ct
        mb.operation = 'DIFFERENCE'
        mb.solver = 'EXACT'
    box('Platte links', 0.0015, 0.012, 1.55, VB - 0.012, FFB, FFB + 1.198, t, 0.0015)
    # Nivellierclips an der Oberkante
    for x in (0.30, 0.598, 0.90):
        box('Nivellierclip', x - 0.012, x + 0.012, ty - 0.012, ty + 0.002, FFB + 1.198, FFB + 1.215, MAT['red_pl'], 0.002)
    # Bodenplatten: erste Reihe vor der Vorwand, Kleberbett daneben
    tf = MAT['tile_f']
    yb = VB - 0.012
    box('Bodenplatten', 0.97, W - 0.004, yb - 0.598, yb, 0.12, FFB, tf, 0.0015)
    box('Kleberbett', 0.97, 2.168, yb - 1.20, yb - 0.602, 0.12, 0.126, MAT['adhesive'], 0.0)
    for (x, y) in ((1.4, yb - 0.6), (1.9, yb - 0.6), (1.2, yb - 0.3)):
        box('Nivellierclip', x - 0.012, x + 0.012, y - 0.004, y + 0.004, FFB, FFB + 0.02, MAT['red_pl'], 0.002)
    # Kuebel mit Fliesenkleber + Zahnkelle, Wasserwaage
    cx, cy = 2.16, 2.05
    rings_ = []
    for rr, zz in ((0.135, 0.12), (0.142, 0.125), (0.165, 0.40), (0.172, 0.405), (0.172, 0.415), (0.160, 0.41), (0.13, 0.13)):
        rings_.append([Vector((cx + rr * math.cos(2 * math.pi * j / 40), cy + rr * math.sin(2 * math.pi * j / 40), zz)) for j in range(40)])
    loft('Kuebel', rings_, MAT['white_pl'], True, True, 1)
    disc('Kleber im Kuebel', (cx, cy, 0.33), (0, 0, 1), 0.158, 0.01, MAT['adhesive'], 40)
    obox('Zahnkelle Blatt', (cx + 0.05, cy - 0.02, 0.36), (0.26, 0.11, 0.002), 0.4, MAT['steel'], 0.0005, ry=0.9)
    cyl('Zahnkelle Griff', (cx + 0.02, cy - 0.03, 0.40), (cx - 0.02, cy - 0.05, 0.52), 0.014, MAT['dark_pl'], 16)
    # Plattenkartons
    for k, (x, y, rz) in enumerate(((2.05, 1.62, 0.05), (2.06, 1.63, -0.02))):
        obox('Plattenkarton', (x, y, 0.12 + 0.025 + k * 0.05), (0.62, 0.30, 0.05), rz, MAT['carton'], 0.004)


# ----------------------------------------------------------------------------- Phase 7: Fertigmontage
def wc_body(x, yw):
    zt = FFB + 0.40
    rings_ = []
    spec = [  # (z, halbe Breite, Ausladung, Exponent)
        (FFB + 0.155, 0.10, 0.25, 3.0),
        (FFB + 0.20, 0.135, 0.40, 2.8),
        (FFB + 0.27, 0.165, 0.50, 2.6),
        (FFB + 0.34, 0.178, 0.535, 2.5),
        (zt - 0.008, 0.180, 0.540, 2.5),
        (zt, 0.176, 0.535, 2.5),
    ]
    for z, a, L, n in spec:
        rg = superellipse(x, yw - L / 2, z, a, L / 2, n, 48)
        # hinten gerade an der Wand
        rg = [Vector((p.x, min(p.y, yw), p.z)) for p in rg]
        rings_.append(rg)
    loft('WC Keramik', rings_, MAT['ceramic'], True, True, 2)
    # Sitz + Deckel
    rg0 = superellipse(x, yw - 0.06 - 0.235, zt + 0.004, 0.172, 0.235, 2.4, 48)
    rg1 = [p + Vector((0, 0, 0.016)) for p in rg0]
    sitz = loft('WC Sitz', [rg0, rg1], MAT['ceramic'], True, True, 0, cap_smooth=False)
    rg2 = [p + Vector((0, -0.004, 0.022)) for p in superellipse(x, yw - 0.06 - 0.235, 0, 0.175, 0.237, 2.4, 48)]
    rg2 = [Vector((p.x, p.y, zt + 0.022)) for p in rg2]
    rg3 = [p + Vector((0, 0, 0.022)) for p in rg2]
    deckel = loft('WC Deckel', [rg2, rg3], MAT['white_pl2'], True, True, 0, cap_smooth=False)
    for ob, w in ((sitz, 0.006), (deckel, 0.008)):
        bv = ob.modifiers.new('Kante', 'BEVEL')
        bv.width = w
        bv.segments = 4
        bv.limit_method = 'ANGLE'
    box('WC Scharnier', x - 0.12, x + 0.12, yw - 0.06, yw - 0.035, zt + 0.0, zt + 0.03, MAT['white_pl2'], 0.008)


def basin(cx, cy, zb):
    A, B, Hh, t = 0.29, 0.185, 0.13, 0.012
    rings_ = []
    for (k, z) in ((0.88, 0.0), (0.96, 0.03), (1.0, Hh - 0.01), (1.0, Hh)):
        rings_.append(superellipse(cx, cy, zb + z, A * k, B * k, 2.4, 56))
    rings_.append(superellipse(cx, cy, zb + Hh, A - t, B - t, 2.4, 56))
    rings_.append(superellipse(cx, cy, zb + Hh - 0.02, A - t, B - t, 2.4, 56))
    rings_.append(superellipse(cx, cy, zb + 0.03, (A - t) * 0.86, (B - t) * 0.82, 2.4, 56))
    rings_.append(superellipse(cx, cy, zb + 0.018, (A - t) * 0.5, (B - t) * 0.45, 2.4, 56))
    loft('Aufsatzbecken', rings_, MAT['ceramic'], True, True, 2)
    disc('Ablaufventil', (cx, cy, zb + 0.02), (0, 0, 1), 0.032, 0.006, MAT['black'], 32)


def build_final():
    if P != 7:
        return
    # Boden: Platten 60x120, Gefaelle-frei (bodeneben), Rinne
    box('Bodenplatten', 0.0, W, -0.6, VB, 0.0, FFB, MAT['tile_f'], 0.0)
    box('Rinnenabdeckung', 0.08, 0.87, 2.683, 2.717, FFB - 0.0005, FFB + 0.0012, MAT['steel'], 0.001)
    box('Rinnenspalt', 0.075, 0.875, 2.680, 2.720, FFB - 0.004, FFB - 0.0004, MAT['black'], 0.0)
    # Wandplatten: Dusche raumhoch, sonst bis 1.33 m; darueber Abrieb weiss
    t = MAT['tile_w']
    ty = VB - 0.012
    box('Wandplatten Dusche', 0.0, 0.965, ty, VB, FFB, H, t, 0.0)
    box('Wandplatten Vorwand', 0.965, W, ty, VB, FFB, FFB + 1.20, t, 0.0)
    box('Ablagekante', 0.965, W, ty - 0.004, VB, FFB + 1.20, FFB + 1.203, MAT['steel'], 0.0)
    box('Wandplatten links', 0.0, 0.012, 1.40, ty, FFB, H, t, 0.0)
    box('Wandplatten links2', 0.0, 0.012, -0.0, 1.40, FFB, FFB + 1.20, t, 0.0)
    box('Wandplatten rechts', W - 0.012, W, VB - 0.012, 1.90, FFB, FFB + 1.20, t, 0.0)
    box('Wandplatten rechts2', W - 0.012, W, 0.0, WIN[0], FFB, FFB + 1.20, t, 0.0)
    box('Wandplatten rechts3', W - 0.012, W, WIN[0], WIN[1], FFB, WIN[2], t, 0.0)
    # Fensterbank
    box('Fensterbank', W - 0.014, W + 0.118, WIN[0] + 0.001, WIN[1] - 0.001, WIN[2] + 0.0005, WIN[2] + 0.02, MAT['tile_w'], 0.002)
    # Tuerzarge (fuer Spiegelbild)
    d0, d1, dh = DOOR
    for x0 in (d0 - 0.06, d1):
        box('Zarge', x0, x0 + 0.06, -0.14, 0.012, FFB, dh, MAT['frame'], 0.004)
    box('Zarge o', d0 - 0.06, d1 + 0.06, -0.14, 0.012, dh, dh + 0.06, MAT['frame'], 0.004)
    # WC wandhaengend + Betaetigungsplatte
    wc_body(X_WC, ty)
    box('Betaetigungsplatte', X_WC - 0.123, X_WC + 0.123, ty - 0.006, ty, FFB + 0.88, FFB + 1.044, MAT['black'], 0.003)
    box('Taste gross', X_WC - 0.115, X_WC + 0.02, ty - 0.009, ty - 0.004, FFB + 0.89, FFB + 1.034, MAT['black'], 0.002)
    box('Taste klein', X_WC + 0.026, X_WC + 0.115, ty - 0.009, ty - 0.004, FFB + 0.89, FFB + 1.034, MAT['black'], 0.002)
    # Waschtisch Eiche mit Aufsatzbecken + Armatur
    vx0, vx1 = X_LAV - 0.35, X_LAV + 0.35
    vy0 = ty - 0.48
    zt = FFB + 0.78
    box('Korpus', vx0, vx1, vy0 + 0.02, ty, zt - 0.46, zt - 0.012, MAT['oak'], 0.002)
    box('Schublade 1', vx0 + 0.002, vx1 - 0.002, vy0, vy0 + 0.02, zt - 0.225, zt - 0.032, MAT['oak'], 0.002)
    box('Schublade 2', vx0 + 0.002, vx1 - 0.002, vy0, vy0 + 0.02, zt - 0.458, zt - 0.231, MAT['oak'], 0.002)
    box('Griffmulde 1', vx0 + 0.01, vx1 - 0.01, vy0 + 0.004, vy0 + 0.021, zt - 0.032, zt - 0.014, MAT['black'], 0.0)
    box('Abdeckung', vx0, vx1, vy0 - 0.005, ty, zt - 0.012, zt, MAT['oak'], 0.002)
    basin(X_LAV - 0.02, vy0 + 0.235, zt)
    fx, fy = X_LAV + 0.20, ty - 0.07
    cyl('Armatur Koerper', (fx, fy, zt), (fx, fy, zt + 0.30), 0.016, MAT['black'], 24)
    disc('Armatur Rosette', (fx, fy, zt + 0.002), (0, 0, 1), 0.024, 0.004, MAT['black'], 24)
    spout = rounded([(fx, fy, zt + 0.29), (fx, fy, zt + 0.325), (fx - 0.04, fy - 0.17, zt + 0.325), (fx - 0.04, fy - 0.17, zt + 0.28)], 0.035, 10)
    sweep('Armatur Auslauf', spout, 0.011, MAT['black'], 18)
    cyl('Armatur Hebel', (fx + 0.016, fy, zt + 0.25), (fx + 0.075, fy + 0.01, zt + 0.262), 0.006, MAT['black'], 12)
    # Spiegel rund mit LED-Hinterleuchtung
    mz = FFB + 1.72
    disc('Spiegel', (X_LAV, ty - 0.03, mz), (0, 1, 0), 0.35, 0.006, MAT['mirror'], 96)
    disc('Spiegel Traeger', (X_LAV, ty - 0.014, mz), (0, 1, 0), 0.30, 0.026, MAT['dark_pl'], 64)
    ring('LED Ring', (X_LAV, ty - 0.022, mz), (0, 1, 0), 0.325, 0.006, MAT['led'], 8, 96)
    # Dusche: Glaswand, Stabilisator, Brausen, Thermostat
    gx = 0.965
    box('Glaswand', gx - 0.004, gx + 0.004, 1.76, ty, FFB + 0.003, FFB + 2.0, MAT['glass'], 0.0015)
    box('Wandprofil', gx - 0.012, gx + 0.012, ty - 0.022, ty, FFB, FFB + 2.0, MAT['black'], 0.002)
    cyl('Stabilisator', (gx, 1.86, FFB + 1.98), (0.012, 1.86, FFB + 1.98), 0.009, MAT['black'], 16)
    disc('Stab Rosette', (0.016, 1.86, FFB + 1.98), (1, 0, 0), 0.022, 0.008, MAT['black'], 24)
    box('Stab Klemme', gx - 0.015, gx + 0.015, 1.84, 1.88, FFB + 1.955, FFB + 2.0, MAT['black'], 0.004)
    zm = FFB + 1.05
    disc('Thermostat Rosette', (X_SH, ty - 0.004, zm), (0, 1, 0), 0.085, 0.008, MAT['black'], 48)
    cyl('Thermostat Griff', (X_SH, ty - 0.008, zm), (X_SH, ty - 0.055, zm), 0.026, MAT['black'], 32)
    cyl('Umsteller', (X_SH, ty - 0.008, zm - 0.04), (X_SH, ty - 0.03, zm - 0.04), 0.012, MAT['black'], 20)
    zb = FFB + 2.16
    disc('Brausearm Rosette', (X_SH, ty - 0.004, zb), (0, 1, 0), 0.028, 0.008, MAT['black'], 24)
    sweep('Brausearm', [(X_SH, ty - 0.004, zb), (X_SH, ty - 0.37, zb)], 0.011, MAT['black'], 18)
    disc('Kopfbrause', (X_SH, ty - 0.38, zb - 0.012), (0, 0, 1), 0.15, 0.012, MAT['black'], 72)
    disc('Kopfbrause Duesen', (X_SH, ty - 0.38, zb - 0.0185), (0, 0, 1), 0.135, 0.001, MAT['dark_pl'], 72)
    disc('Schlauchanschluss', (0.80, ty - 0.004, FFB + 0.92), (0, 1, 0), 0.026, 0.008, MAT['black'], 24)
    cyl('Schlauchanschluss Stutzen', (0.80, ty - 0.004, FFB + 0.92), (0.80, ty - 0.045, FFB + 0.90), 0.011, MAT['black'], 16)
    hz = FFB + 1.42
    disc('Brausehalter Rosette', (0.80, ty - 0.004, hz), (0, 1, 0), 0.026, 0.008, MAT['black'], 24)
    obox('Brausehalter', (0.80, ty - 0.03, hz), (0.03, 0.05, 0.03), 0, MAT['black'], 0.006)
    hp0 = Vector((0.80, ty - 0.055, hz - 0.11))
    hp1 = Vector((0.80, ty - 0.07, hz + 0.08))
    cyl('Handbrause Griff', hp0, hp1, 0.014, MAT['black'], 20)
    disc('Handbrause Kopf', hp1 + Vector((0, -0.01, 0.045)), (0, -0.3, 1.0), 0.055, 0.022, MAT['black'], 40)
    hose = rounded([(0.80, ty - 0.045, FFB + 0.90), (0.80, ty - 0.08, FFB + 0.82), (0.77, ty - 0.12, FFB + 0.62), (0.80, ty - 0.10, FFB + 0.70), (0.80, ty - 0.06, hz - 0.12), hp0], 0.08, 8)
    sweep('Brauseschlauch', hose, 0.0075, MAT['steel'], 14)
    # Handtuchradiator (schwarz) unter dem Fenster + Tuch
    rx = W - 0.07
    for yy in (1.27, 1.73):
        cyl('HT Holm', (rx, yy, FFB + 0.17), (rx, yy, FFB + 0.86), 0.015, MAT['black'], 20)
        cyl('HT Ventil', (rx, yy, FFB + 0.17), (rx, yy, FFB + 0.06), 0.009, MAT['black'], 14)
    for zz in np.arange(FFB + 0.22, FFB + 0.86, 0.055):
        cyl('HT Sprosse', (rx, 1.27, zz), (rx, 1.73, zz), 0.0095, MAT['black'], 14)
    for yy in (1.30, 1.70):
        cyl('HT Halter', (rx, yy, FFB + 0.75), (W, yy, FFB + 0.75), 0.006, MAT['black'], 10)
    tb = box('Tuch vorne', rx - 0.042, rx - 0.016, 1.34, 1.66, FFB + 0.40, FFB + 0.81, MAT['towel'], 0.012)
    tb.modifiers['Fase'].segments = 4
    tb = box('Tuch hinten', rx + 0.016, rx + 0.04, 1.34, 1.66, FFB + 0.52, FFB + 0.81, MAT['towel'], 0.012)
    tb.modifiers['Fase'].segments = 4
    sweep('Tuch Bug', [(rx, 1.34, FFB + 0.81), (rx, 1.66, FFB + 0.81)], 0.029, MAT['towel'], 20)
    # Abluftventil
    disc('Abluftventil', (X_DUCT, VB - 0.018, Z_DUCT), (0, 1, 0), 0.075, 0.012, MAT['white_pl2'], 48)
    disc('Abluftventil Teller', (X_DUCT, VB - 0.03, Z_DUCT), (0, 1, 0), 0.06, 0.008, MAT['white_pl2'], 48)
    # Accessoires: Papierhalter links vom WC
    px_, pz_ = 1.075, FFB + 0.72
    disc('Papierhalter Rosette', (px_, ty - 0.004, pz_), (0, 1, 0), 0.018, 0.008, MAT['black'], 24)
    sweep('Papierhalter', rounded([(px_, ty - 0.004, pz_), (px_, ty - 0.07, pz_), (px_ + 0.07, ty - 0.07, pz_)], 0.015), 0.005, MAT['black'], 12)
    cyl('Papierrolle', (px_ + 0.002, ty - 0.07, pz_ - 0.0), (px_ + 0.10, ty - 0.07, pz_), 0.05, MAT['white_pl2'], 40)
    cyl('Seifenspender', (X_LAV - 0.28, ty - 0.08, zt), (X_LAV - 0.28, ty - 0.08, zt + 0.16), 0.032, MAT['ceramic'], 32)
    cyl('Pumpkopf', (X_LAV - 0.28, ty - 0.08, zt + 0.16), (X_LAV - 0.28, ty - 0.08, zt + 0.19), 0.009, MAT['black'], 16)
    # Deckeneinbauleuchten
    for (x, y) in ((0.50, 1.62), (1.70, 1.85), (1.10, 0.75)):
        disc('Downlight Ring', (x, y, H - 0.002), (0, 0, 1), 0.045, 0.004, MAT['white_pl2'], 40)
        disc('Downlight', (x, y, H - 0.006), (0, 0, 1), 0.032, 0.004, MAT['downlight'], 40)


# ----------------------------------------------------------------------------- Licht, Welt, Kamera
def build_lights():
    w = bpy.data.worlds.new('Welt')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get('Background')
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(TEX['hdri'])
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, 0, math.radians(110))
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Generated'], mp.inputs['Vector'])
    nt.links.new(mp.outputs[0], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.0
    # Portal im Fenster
    y0, y1, z0, z1 = WIN
    ld = bpy.data.lights.new('Fensterportal', 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size = z1 - z0
    ld.size_y = y1 - y0
    ld.cycles.is_portal = True
    lo = bpy.data.objects.new('Fensterportal', ld)
    COL.objects.link(lo)
    lo.location = (W + 0.18, (y0 + y1) / 2, (z0 + z1) / 2)
    lo.rotation_euler = (0, math.radians(90), 0)
    # Sonne (diffus, durch Wolken)
    sd = bpy.data.lights.new('Sonne', 'SUN')
    sd.energy = 1.2 if P < 7 else 1.0
    sd.angle = math.radians(12)
    sd.color = (1.0, 0.96, 0.90)
    so = bpy.data.objects.new('Sonne', sd)
    COL.objects.link(so)
    so.rotation_euler = (math.radians(58), 0, math.radians(-112))
    if P <= 6:
        # LED-Baustrahler (ausserhalb des Bildes, links vorne, Richtung Decke/Rueckwand)
        bd = bpy.data.lights.new('Baustrahler', 'AREA')
        bd.shape = 'RECTANGLE'
        bd.size, bd.size_y = 0.22, 0.16
        bd.energy = 26.0 if P <= 5 else 12.0
        bd.color = (1.0, 0.93, 0.84)
        bd.spread = math.radians(110 if P <= 5 else 120)
        bo = bpy.data.objects.new('Baustrahler', bd)
        COL.objects.link(bo)
        if P <= 5:
            bo.location, aim = (0.18, 0.30, 1.25), Vector((1.6, 3.0, 2.6))
        else:   # Phase 6: seitlich, streift die Vorwand -> Lichtabfall und Oberflaechenstruktur sichtbar
            bo.location, aim = (0.15, 1.35, 1.75), Vector((1.9, 3.0, 1.3))
        dvec = aim - Vector(bo.location)
        bo.rotation_euler = (-dvec).to_track_quat('Z', 'Y').to_euler()
    else:
        for (x, y) in ((0.50, 1.62), (1.70, 1.85), (1.10, 0.75)):
            sd2 = bpy.data.lights.new('Spot', 'SPOT')
            sd2.energy = 11.0
            sd2.spot_size = math.radians(95)
            sd2.spot_blend = 0.9
            sd2.shadow_soft_size = 0.03
            sd2.color = (1.0, 0.80, 0.60)
            so2 = bpy.data.objects.new('Spot', sd2)
            COL.objects.link(so2)
            so2.location = (x, y, H - 0.012)
        # Fuelllicht vom Korridor (warm)
        kd = bpy.data.lights.new('Korridor', 'AREA')
        kd.size = 0.6
        kd.energy = 25
        kd.color = (1.0, 0.82, 0.62)
        ko = bpy.data.objects.new('Korridor', kd)
        COL.objects.link(ko)
        ko.location = (1.5, -0.9, H - 0.05)


def build_camera():
    cd = bpy.data.cameras.new('Kamera')
    cd.lens = 22.0
    cd.sensor_fit = 'HORIZONTAL'
    cd.sensor_width = 36.0
    cd.shift_x = 0.0
    cd.shift_y = -0.115
    cd.clip_start = 0.05
    co = bpy.data.objects.new('Kamera', cd)
    COL.objects.link(co)
    co.location = CAM
    co.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = co


def setup_render():
    r = sc.render
    r.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    r.resolution_x, r.resolution_y = 1920, 1278
    r.resolution_percentage = A.pct or (50 if A.preview else 100)
    sc.cycles.samples = A.samples or (40 if A.preview else 48)
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04 if A.preview else 0.03
    sc.cycles.use_denoising = True
    for k, v in (('denoiser', 'OPENIMAGEDENOISE'), ('denoising_input_passes', 'RGB_ALBEDO_NORMAL'), ('denoising_prefilter', 'ACCURATE')):
        try:
            setattr(sc.cycles, k, v)
        except Exception as e:
            print('render opt', k, e)
    sc.cycles.max_bounces = 8
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 8
    sc.cycles.transparent_max_bounces = 8
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 6.0
    sc.cycles.blur_glossy = 0.8
    vs = sc.view_settings
    vs.view_transform = 'AgX'
    try:
        vs.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    vs.exposure = {1: 1.65, 2: 1.65, 3: 1.55, 4: 1.4, 5: 1.4, 6: 1.5, 7: 1.55}[P]
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_depth = '8'
    r.film_transparent = False
    print('view', vs.view_transform, vs.look, 'exp', vs.exposure)


def window_quad():
    """Sichtbare Aussenflaeche im Fenster als Viereck in Bildkoordinaten (0..1)."""
    y0, y1, z0, z1 = WIN
    if P <= 2:
        x, ya, yb, za, zb = W + 0.175, y0, y1, z0, z1
    else:
        f, s_ = 0.068, 0.05
        x, ya, yb, za, zb = W + 0.13, y0 + f + s_, y1 - f - s_, z0 + f + s_, z1 - f - s_
    return [tuple(world_to_camera_view(sc, sc.camera, Vector((x, yy, zz)))[:2]) for (yy, zz) in ((ya, za), (yb, za), (yb, zb), (ya, zb))]


def _blur(a, r, passes=3):
    """Mehrfacher Boxfilter (separierbar) ~ Gauss."""
    for _ in range(passes):
        for ax in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(a.ndim)], mode='edge'), axis=ax)
            hi = np.take(c, np.arange(2 * r + 1, c.shape[ax]), axis=ax)
            lo = np.take(c, np.arange(0, c.shape[ax] - 2 * r - 1), axis=ax)
            a = (hi - lo) / (2 * r + 1)
    return a


def _bilinear(img, sx, sy):
    h, w = img.shape
    sx = np.clip(sx, 0, w - 1.001)
    sy = np.clip(sy, 0, h - 1.001)
    x0 = np.floor(sx).astype(np.int32)
    y0 = np.floor(sy).astype(np.int32)
    fx, fy = sx - x0, sy - y0
    top = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    bot = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return top * (1 - fy) + bot * fy


def postprocess(png, out):
    """Fotolook: Fenster leicht ausgebrannt mit Ueberstrahlung, warmer Weissabgleich, leichte Tonnenverzeichnung,
    sehr schwache chromatische Aberration, leichte Vignette, feines Sensorrauschen. Ausgabe PNG oder WebP (q80)."""
    im = bpy.data.images.load(png)
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    k = w / 1920.0
    rgb = np.clip(px[..., :3], 0, 1)
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    # Fenster: wie bei einer Belichtung auf den Innenraum etwas ueberbelichtet (Zeilen von unten)
    q = np.array(window_quad(), np.float32) * np.array([w, h], np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xx += 0.5
    yy += 0.5
    sgn = []
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]
        sgn.append((b[0] - a[0]) * (yy - a[1]) - (b[1] - a[1]) * (xx - a[0]))
    inside = (np.minimum.reduce(sgn) >= 0) | (np.maximum.reduce(sgn) <= 0)
    mask = _blur(inside.astype(np.float32), max(1, int(round(1.5 * k))), 2)
    lum = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    gain = 1.0 + 1.1 * mask * np.clip((lum - 0.02) / 0.10, 0, 1)
    lin = lin * gain[..., None]
    hot = np.clip(lin - 0.85, 0, None) * mask[..., None]
    glow = np.stack([_blur(hot[..., c], max(2, int(round(9 * k)))) for c in range(3)], -1)
    lin = np.clip(lin, 0, 1) + 0.22 * glow
    # leicht warmer Weissabgleich
    lin *= np.array([1.035, 1.0, 0.945], np.float32)
    rgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.clip(lin, 0, None) ** (1 / 2.4) - 0.055)
    rgb = np.clip(rgb, 0, 1)
    # Objektiv: Tonnenverzeichnung (Ecken fix) + laterale chromatische Aberration
    cx, cy = (w - 1) / 2.0, (h - 1) / 2.0
    nx, ny = (xx - 0.5 - cx) / cx, (yy - 0.5 - cy) / cx
    r2 = nx * nx + ny * ny
    kd = 0.018
    base = (1 + kd * r2) / (1 + kd * (1 + (cy / cx) ** 2))
    outc = np.empty_like(rgb)
    for c, ca in ((0, 1.0007), (1, 1.0), (2, 0.9993)):
        outc[..., c] = _bilinear(rgb[..., c], cx + nx * cx * base * ca, cy + ny * cx * base * ca)
    rgb = outc
    # Vignette (leicht)
    rr = np.sqrt(r2 / (1 + (cy / cx) ** 2))
    rgb *= (1.0 - 0.12 * np.clip((rr - 0.3) / 0.7, 0, 1) ** 1.7)[..., None]
    # feines Sensorrauschen: Luminanz + wenig Farbe, leicht verklumpt
    rng = np.random.default_rng(P)
    g = 0.8 * rng.normal(0, 1, (h, w)).astype(np.float32) + 0.9 * _blur(rng.normal(0, 1, (h, w)).astype(np.float32), 1, 1)
    gc = rng.normal(0, 1, (h, w, 3)).astype(np.float32)
    amp = 0.0105 * (0.35 + 0.65 * np.sqrt(rgb))
    rgb = np.clip(rgb + amp * (g[..., None] + 0.35 * gc), 0, 1)
    px[..., :3] = rgb
    px[..., 3] = 1.0
    im.pixels.foreach_set(px.ravel())
    if out.lower().endswith('.webp'):
        im.file_format = 'WEBP'
        im.save(filepath=out, quality=80)
    else:
        im.file_format = 'PNG'
        im.save(filepath=out)


def main():
    build_materials()
    build_room()
    if P >= 3:
        build_window()
    build_site()
    if P >= 2:
        build_drainage()
    if P >= 3:
        build_water()
    if P >= 4:
        build_heating()
    if P >= 5:
        build_vent()
    build_finish_shell()
    build_ausbau()
    build_final()
    build_lights()
    build_camera()
    setup_render()
    out = os.path.abspath(A.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    tmp = os.path.join(tempfile.gettempdir(), f'adera_bad_{os.getpid()}.png')
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    postprocess(tmp, out)
    os.remove(tmp)
    print('fertig', out)


main()
