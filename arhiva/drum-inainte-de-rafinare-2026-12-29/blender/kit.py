"""Model kit of "Cavalerul de lumina": big faceted armour plates over dark joints -> public/models/joc/NAME.glb

    /opt/homebrew/bin/blender -b -P blender/crab.py          (your script; it starts with the three lines below)

AXES. Author everything in GAME axes and game units: x = right ON THE SCREEN, y = up, z = TOWARDS THE CAMERA.
Origin = on the ground, in the middle. An enemy looks along +z, the hero (seen from behind) along -z. rig.export()
converts to Blender's axes once; three.js gives you back exactly the numbers you wrote. Never think in Blender axes.
Names: `_R` = x > 0 = right on the screen, `_L` = x < 0, for everybody.

HOW IT WORKS
  Skin   a low-poly surface whose faces know their cell (row, col): dome, geode (hex cells), lathe, sweep, loft.
         .plates(colour, group=...) cuts it into raised chamfered armour plates with gaps; .solid(colour) makes it plain;
         .grow(-.05) is the smaller copy to put under the plates; armour(skin, ...) = plates + dark core, the usual look.
  Part   finished geometry. All other tools return a Part or a list of Parts; lists nest freely.
  Rig    named rigid nodes. Author all parts in place, in the rest pose; the node gets its origin at `pivot`, identity
         rotation and scale 1. In code you only set rotation, and position = rest + offset. No skinning.
COLOURS live in the vertices ('#RRGGBB', C.crab from src/joc/view/frame.ts, or shade(c, .8)); plate-to-plate variation, light
  worn edges and ambient occlusion are added for you. MATERIALS are few: 'paint' 'joint' 'metal' 'glow' 'gloss' (eyes, visors).
  One draw call per node and material: keep 10-25 nodes. Budget: hero 15k triangles, monster 40k, arena 40k.
LOOK. Big forms first: 6-12 facets around, plates .5-1.5 units wide, gap .05-.08, h .06-.12, bevel .03-.06. Dark joint
  between any two armour pieces. A few bronze rings and round bolts, 2-5 glow strips. Seen from 13 units away: no tiny detail.

FULL EXAMPLE
    import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from kit import *
    rig = Rig("bug")
    # body: 12 columns x 6 rows, plates of 2 columns, every second row shifted; rows 0-1 cream, the rest green
    skin = dome((0, 2, 0), (1.6, 1.1, 1.3), 12, 6)
    rig.node("body", (0, 2, 0), [
        armour(skin, lambda k: C.crabCream if k[0] < 2 else C.crab, group=lambda r, c, p: (r, (c + r % 2) // 2 % 6)),
        strip((0, 2, 1.42), Z, .6, .16, C.light),
        bolt((.9, 2.3, 1.05), (.6, .2, .8), .1)])
    # a leg on each side, authored on the right (x > 0), mirrored to the left: nodes leg_R, leg_L, then foot_R, foot_L
    rig.pair("leg", (1.4, 1.8, 0), [joint((1.4, 1.8, 0), Z, .28, .5), limb((1.5, 1.8, 0), (2.4, 1.1, .2), .5, .36, C.crab)], parent="body")
    rig.pair("foot", (2.4, 1.1, .2), horn([(2.4, 1.1, .2), (2.8, .7, .3), (2.7, 0, .4)], [.24, .2, .03], C.crabCream), parent="leg")
    # an eye that can look around (rotate the node) with a lid that closes when rotated about x (0 wide open, 1.2 shut)
    rig.node("eye", (0, 3.4, .4), eyeball((0, 3.4, .4), .3, C.light), parent="body")
    rig.node("lid", (0, 3.4, .4), eyelid((0, 3.4, .4), .3, C.crab), parent="eye")
    rig.socket("muzzle", (0, 2, 1.6), parent="body")            # an empty: read its world position in code
    rig.export()                                                # prints triangles, nodes, draw calls, size against ENEMY_BOX
  Look at it: node scripts/joc/shot.mjs "model=bug&view=three-quarter&stats=1" /tmp/bug.png   (then write src/joc/art/bug.ts)
"""
import bpy, math, os, random, re, time
from mathutils import Vector as V, Matrix, noise
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "models", "joc")
X, Y, Z, PI = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)), math.pi
T0 = time.time()
random.seed(7)

# ---------------------------------------------------------------- colours and materials
_src = open(os.path.join(ROOT, "src/joc/view/frame.ts")).read()


class C:
    """COLORS of view/frame.ts: C.crab, C.crabCream, C.heroOrange, C.joint, C.bronze, C.light, C.block ... plus a few neutrals."""
    white, ink, steel, gold = "#FFFFFF", "#15161C", "#8D93A3", "#E8A82E"


for _k, _v in re.findall(r"(\w+): '(#[0-9A-Fa-f]{6})'", _src):
    setattr(C, _k, _v)
ENEMY_BOX = [float(q) for q in re.search(r"ENEMY_BOX = \{ w: ([\d.]+), h: ([\d.]+), d: ([\d.]+)", _src).groups()]

MATS = {  # metallic, roughness, emissive, alpha. src/joc/art/load.ts replaces the first five by shared three.js materials.
    "paint": (0, .52, 0, 1), "joint": (.2, .65, 0, 1), "metal": (.55, .4, 0, 1), "glow": (0, .5, 1, 1), "gloss": (0, .1, 0, 1)}


def material(name, metal=0, rough=.5, emit=0, alpha=1):
    """Only needed for an extra material (water, glass, cloth): define it once, then use mat=name."""
    MATS[name] = (metal, rough, emit, alpha)
    return name


def rgb(c):
    """'#RRGGBB' (sRGB) or a linear triple -> linear triple"""
    if not isinstance(c, str):
        return tuple(c)
    q = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in q)


def shade(c, k):
    """darker (k < 1) or lighter (k > 1) version of a colour"""
    c = rgb(c)
    return tuple(q * k for q in c) if k <= 1 else tuple(q + (1 - q) * min(1, (k - 1) * .5) for q in c)


def mix(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(rgb(a), rgb(b)))


# ---------------------------------------------------------------- geometry
TOP, EDGE, SIDE = 0, 1, 2      # face kinds: normal, light worn chamfer, dark side in a gap


class Part:
    """v: points, f: faces, fc: linear colour per face, fk: kind per face. smooth=True rounds edges softer than 50 degrees."""

    def __init__(s, v, f, col, mat="paint", kind=None, smooth=False, orient=True):
        s.v, s.f, s.mat, s.smooth = [V(p) for p in v], [tuple(q) for q in f], mat, smooth
        s.fc = [rgb(q) for q in col] if isinstance(col, list) else [rgb(col)] * len(s.f)
        s.fk = kind or [TOP] * len(s.f)
        if orient and _volume(s.v, s.f) < 0:
            s.f = [q[::-1] for q in s.f]

    def map(s, fn, flip=False):
        p = Part.__new__(Part)
        p.v, p.mat, p.smooth, p.fc, p.fk = [V(fn(q)) for q in s.v], s.mat, s.smooth, s.fc, s.fk
        p.f = [q[::-1] for q in s.f] if flip else s.f
        return p


def _volume(v, f):
    o = sum(v, V((0, 0, 0))) / len(v)
    return sum((v[q[0]] - o).dot((v[q[i]] - o).cross(v[q[i + 1]] - o)) for q in f for i in range(1, len(q) - 1))


def _nrm(v, q):
    n = V((0, 0, 0))
    for i in range(1, len(q) - 1):
        n += (v[q[i]] - v[q[0]]).cross(v[q[i + 1]] - v[q[0]])
    return n


def flat(parts):
    """nested lists of parts -> one list"""
    return [parts] if isinstance(parts, Part) else [q for p in parts if p for q in flat(p)]


def deform(parts, fn, flip=False):
    """fn(point) -> point, on everything"""
    return [p.map(fn, flip) for p in flat(parts)]


def move(parts, d):
    d = V(d)
    return deform(parts, lambda q: q + d)


def turn(parts, axis, deg, pivot=(0, 0, 0)):
    m, o = Matrix.Rotation(math.radians(deg), 3, V(axis)), V(pivot)
    return deform(parts, lambda q: m @ (q - o) + o)


def scale(parts, k, pivot=(0, 0, 0)):
    k, o = V(k if hasattr(k, "__len__") else (k, k, k)), V(pivot)
    return deform(parts, lambda q: o + (q - o) * k)


def mirror(parts):
    """x -> -x"""
    return deform(parts, lambda q: V((-q.x, q.y, q.z)), True)


def both(parts):
    """the parts and their mirror image"""
    return flat(parts) + mirror(parts)


def frame(axis, up=None):
    """right, up, axis: a right-handed frame around a direction; for axis = Z it is X, Y, Z"""
    z = V(axis).normalized()
    u = V(up) if up else Y
    if abs(u.normalized().dot(z)) > .98:
        u = Z if abs(z.z) < .9 else Y
    x = u.cross(z).normalized()
    return x, z.cross(x), z


def curve(pts, n, smooth=2):
    """n points evenly spread along a corner-cut polyline (its ends stay)"""
    p = [V(q) for q in pts]
    for _ in range(smooth if len(p) > 2 else 0):
        o = [p[0]]
        for a, b in zip(p, p[1:]):
            o += [a.lerp(b, .25), a.lerp(b, .75)]
        p = o + [p[-1]]
    d = [0]
    for a, b in zip(p, p[1:]):
        d.append(d[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        t = d[-1] * i / (n - 1)
        while j < len(p) - 2 and d[j + 1] < t:
            j += 1
        out.append(p[j].lerp(p[j + 1], min(1, (t - d[j]) / max(1e-9, d[j + 1] - d[j]))))
    return out


def along(vals, t):
    """interpolate a list of numbers (or tuples) spread evenly over 0..1"""
    w = min(1, max(0, t)) * (len(vals) - 1)
    i = min(int(w), len(vals) - 2)
    a, b, w = vals[i], vals[i + 1], w - i
    if hasattr(a, "__len__") != hasattr(b, "__len__"):
        a, b = (q if hasattr(q, "__len__") else (q, q) for q in (a, b))
    return a + (b - a) * w if not hasattr(a, "__len__") else tuple(p + (q - p) * w for p, q in zip(a, b))


# 2D outlines, counterclockwise, x right, y up
def poly(n, r=1, phase=0):
    """regular polygon with a flat side at the bottom and top for n = 4, 6, 8"""
    return [(r * math.cos(a), r * math.sin(a)) for a in (2 * PI * (i + .5) / n - PI / 2 + math.radians(phase) for i in range(n))]


def rect(w, h, cut=.0):
    """rectangle with cut corners"""
    a, b = w / 2, h / 2
    if not cut:
        return [(-a, -b), (a, -b), (a, b), (-a, b)]
    return [(-a + cut, -b), (a - cut, -b), (a, -b + cut), (a, b - cut), (a - cut, b), (-a + cut, b), (-a, b - cut), (-a, -b + cut)]


OCT = rect(2, 2, .55)          # box-like section with cut corners, half size 1: the usual limb


# ---------------------------------------------------------------- skins
class Skin:
    """Surface with cells. row grows along the axis (bottom to top for dome), col goes around (col 0 is centred on +z for a dome)."""

    def __init__(s, v, f, cell):
        s.v, s.f, s.cell = [V(p) for p in v], [tuple(q) for q in f], cell
        if _volume(s.v, s.f) < 0:
            s.f = [q[::-1] for q in s.f]

    def deform(s, fn):
        return Skin([fn(V(p)) for p in s.v], s.f, s.cell)

    def turn(s, axis, deg, pivot=(0, 0, 0)):
        m, o = Matrix.Rotation(math.radians(deg), 3, V(axis)), V(pivot)
        return s.deform(lambda q: m @ (q - o) + o)

    def normals(s):
        n = [V((0, 0, 0)) for _ in s.v]
        for q in s.f:
            k = _nrm(s.v, q)
            for i in q:
                n[i] += k
        return [q.normalized() for q in n]

    def grow(s, d):
        return Skin([p + n * d for p, n in zip(s.v, s.normals())], s.f, s.cell)

    def centre(s, i):
        return sum((s.v[k] for k in s.f[i]), V((0, 0, 0))) / len(s.f[i])

    def solid(s, col, mat="paint", smooth=False, only=None):
        """Plain surface. col: a colour or fn(row, col, centre) -> colour; only: fn(row, col, centre) -> bool keeps some faces."""
        ids = [i for i in range(len(s.f)) if not only or only(*s.cell[i], s.centre(i))]
        cc = [rgb(col(*s.cell[i], s.centre(i))) for i in ids] if callable(col) else col
        return Part(s.v, [s.f[i] for i in ids], cc, mat, smooth=smooth, orient=False)

    def plates(s, col, group=None, gap=.06, h=.08, bevel=.045, sink=.06, mat="paint", vary=.10, facet=.05):
        """Raised armour. group(row, col, centre) -> key: faces with the same key make one plate, None = no plate there
        (default: one plate per cell). col: a colour or fn(key) -> colour. vary/facet: brightness change between plates/facets."""
        sets = {}
        for i in range(len(s.f)):
            k = group(*s.cell[i], s.centre(i)) if group else s.cell[i]
            if k is not None:
                sets.setdefault(k, []).append(i)
        return [s._plate(ids, rgb(col(k) if callable(col) else col), gap / 2, h, bevel, sink, mat, vary, facet) for k, ids in sets.items()]

    def _plate(s, ids, col, gap, h, bevel, sink, mat, vary, facet):
        fn = {i: _nrm(s.v, s.f[i]).normalized() for i in ids}
        nor, edges, inner = {}, {}, {}
        for i in ids:
            q = s.f[i]
            for a, b in zip(q, q[1:] + q[:1]):
                nor.setdefault(a, []).append(fn[i])
                edges[(a, b)] = i
        rim = [(a, b) for a, b in edges if (b, a) not in edges]
        size = {}
        for a, b in edges:                      # never inset more than the facet allows
            l = (s.v[a] - s.v[b]).length
            if l > 1e-6:
                size[a], size[b] = min(l, size.get(a, l)), min(l, size.get(b, l))
        for a, b in rim:
            e = s.v[b] - s.v[a]
            d = fn[edges[(a, b)]].cross(e)
            if d.length > 1e-9:
                for k in (a, b):
                    inner.setdefault(k, []).append(d.normalized())

        def off(k):                             # inward direction at a rim corner, long enough to keep the gap parallel
            m = sum(inner.get(k, []), V((0, 0, 0)))
            return m.normalized() / max(.45, m.normalized().dot(inner[k][0])) if m.length > 1e-6 else m

        def up(k):
            m = sum(nor[k], V((0, 0, 0))).normalized()
            return m / max(.6, min(m.dot(q) for q in nor[k]))
        rk = sorted({k for e in rim for k in e})
        v, top, sh, ft = [], {}, {}, {}
        for k in nor:
            top[k] = len(v)
            lim = .42 * size.get(k, 1)
            v.append(s.v[k] + up(k) * h + (off(k) * min(gap + bevel, lim) if k in inner else V((0, 0, 0))))
        for k in rk:
            lim, o, u = .3 * size.get(k, 1), off(k), up(k)
            sh[k], ft[k] = len(v), len(v) + 1
            v += [s.v[k] + o * min(gap, lim) + u * (h - bevel * .8), s.v[k] + o * min(gap, lim) - u * sink]
        w, f, fc, fk = 1 + random.uniform(-vary, vary), [], [], []
        warm = random.uniform(-.03, .03)
        base = (col[0] * w * (1 + warm), col[1] * w, col[2] * w * (1 - warm))
        for i in ids:
            t = 1 + random.uniform(-facet, facet)
            f.append(tuple(top[k] for k in s.f[i])), fc.append(tuple(q * t for q in base)), fk.append(TOP)
        for a, b in rim:
            f += [(sh[a], sh[b], top[b], top[a]), (ft[a], ft[b], sh[b], sh[a])]
            fc += [base, base]
            fk += [EDGE, SIDE]
        return Part(v, f, fc, mat, fk, orient=False)


def loft(rows, caps=True):
    """Skin over loops of points (all with the same count; a loop of one point is a tip). Cells: (row, side); caps: (-1, 0), (rows, 0)."""
    n = max(len(r) for r in rows)
    v, at, f, cell = [], [], [], []
    for r in rows:
        at.append([len(v) + (i if len(r) > 1 else 0) for i in range(n)])
        v += r
    for i, (a, b) in enumerate(zip(at, at[1:])):
        for j in range(n):
            k, q = (j + 1) % n, []
            for x in (a[j], a[k], b[k], b[j]):
                if x not in q:
                    q.append(x)
            if len(q) > 2:
                f.append(tuple(q)), cell.append((i, j))
    if caps and len(rows[0]) > 1:
        f.append(tuple(reversed(at[0]))), cell.append((-1, 0))
    if caps and len(rows[-1]) > 1:
        f.append(tuple(at[-1])), cell.append((len(rows) - 1, 0))
    return Skin(v, f, cell)


def lathe(o, axis, prof, n=12, caps=True, up=None):
    """Revolution; prof = [(radius, distance along axis), ...]. A radius of 0 makes a tip. Column 0 is centred on frame(axis, up)[0:2]."""
    x, y, z = frame(axis, up)
    if abs(z.y) > .98:                       # vertical axis: column 0 looks at the camera, columns go towards +x
        x, y = Z, X * (1 if z.y > 0 else -1)
    o = V(o)
    return loft([[o + z * h] if r < 1e-4 else [o + (x * math.cos(a) + y * math.sin(a)) * r + z * h
                                                for a in (2 * PI * (j - .5) / n for j in range(n))] for r, h in prof], caps)


def dome(c, r, cols=12, rows=6, lat0=-90, lat1=90, boxy=0):
    """Ellipsoid (or its slice between two latitudes in degrees), poles up and down. r: number or (rx, ry, rz).
    boxy 0..0.5 swells it towards a rounded box. For a carapace lying along z use .turn(X, 90, c) or deform it."""
    r = V(r if hasattr(r, "__len__") else (r, r, r))
    e = 1 - boxy
    prof = [(max(0, math.cos(a)) ** e, math.copysign(abs(math.sin(a)) ** e, a)) for a in (math.radians(lat0 + (lat1 - lat0) * i / rows) for i in range(rows + 1))]
    s = lathe((0, 0, 0), Y, prof, cols)
    if boxy:
        def sq(p):
            q = math.hypot(p.x, p.z)
            if q < 1e-6:
                return p
            a, b = p.x / q, p.z / q
            m = q / (abs(a) ** (2 / e) + abs(b) ** (2 / e)) ** (e / 2)
            return V((a * m, p.y, b * m))
        s = s.deform(sq)
    c = V(c)
    return s.deform(lambda p: c + p * r)


def geode(c, r, level=2):
    """Ellipsoid of hexagons (level 1: 12 cells, 2: 42, 3: 162), symmetric in x: cell = (index, 0). Group by the centre to merge or drop."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=level, radius=1)
    r, c = V(r if hasattr(r, "__len__") else (r, r, r)), V(c)
    g = lambda p: V((p.y, p.z, p.x))         # Blender's icosphere is symmetric in its y
    v, f, cell, mid = [], [], [], {}
    for q in bm.faces:
        mid[q.index] = len(v)
        v.append(g(q.calc_center_median().normalized()))
    for i, p in enumerate(bm.verts):
        a, b, d = frame(p.co)
        fs = sorted(p.link_faces, key=lambda q: math.atan2((q.calc_center_median() - p.co).dot(b), (q.calc_center_median() - p.co).dot(a)))
        v.append(g(p.co.normalized()))
        for q, w in zip(fs, fs[1:] + fs[:1]):
            f.append((len(v) - 1, mid[q.index], mid[w.index])), cell.append((i, 0))
    bm.free()
    return Skin([c + p * r for p in v], f, cell)


def sweep(path, radii, seg=8, section=None, up=Y, smooth=2, caps=True):
    """Profile along a curve. radii: numbers or (half width, half height) spread along the path; 0 at an end = a point.
    section: 2D outline of size 1 (default hexagon; OCT, poly(n), your own). up: where the section's y points at the start."""
    sec = section or poly(6)
    p = curve(path, seg + 1, smooth)
    rows, x = [], None
    for i, q in enumerate(p):
        t = (p[min(i + 1, seg)] - p[max(i - 1, 0)]).normalized()
        x = frame(t, up)[0] if x is None else (x - t * x.dot(t)).normalized()
        y, r = t.cross(x), along(radii, i / seg)
        a, b = r if hasattr(r, "__len__") else (r, r)
        rows.append([q] if max(a, b) < 1e-3 else [q + x * (k[0] * a) + y * (k[1] * b) for k in sec])
    return loft(rows, caps)


def armour(skin, col, group=None, core=.03, corecol=None, **kw):
    """The usual look: chamfered plates over a dark core. Keywords of Skin.plates: gap, h, bevel, sink, mat, vary, facet."""
    return [*skin.plates(col, group, **kw), skin.grow(-core).solid(corecol or C.joint, "joint")]


# ---------------------------------------------------------------- finished pieces
def box(c, size, col, bevel=.06, top=(1, 1), mat="paint", rot=None):
    """Chamfered block. top: size of the upper end relative to the lower one (x, z). rot: (axis, degrees) around its centre."""
    h = V(size) / 2
    b = min(bevel, *(q * .9 for q in h))
    v, idx, f, fk = [], {}, [], []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for ax in range(3):
                    idx[sx, sy, sz, ax] = len(v)
                    v.append(V([s * (h[i] - (0 if i == ax else b)) for i, s in enumerate((sx, sy, sz))]))
    S = [(1, 1), (-1, 1), (-1, -1), (1, -1)]

    def key(ax, sg, u, w, own):
        k = [0, 0, 0]
        k[ax], k[(ax + 1) % 3], k[(ax + 2) % 3] = sg, u, w
        return idx[(*k, own)]
    for ax in range(3):
        for sg in (-1, 1):
            f.append(tuple(key(ax, sg, u, w, ax) for u, w in S)), fk.append(TOP)
        a, b2 = (ax + 1) % 3, (ax + 2) % 3
        for u, w in S:                       # the edge along ax
            f.append((key(ax, 1, u, w, a), key(ax, 1, u, w, b2), key(ax, -1, u, w, b2), key(ax, -1, u, w, a))), fk.append(EDGE)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                f.append(tuple(idx[sx, sy, sz, ax] for ax in range(3))), fk.append(EDGE)
    f = [q if _nrm(v, q).dot(sum((v[k] for k in q), V((0, 0, 0)))) > 0 else q[::-1] for q in f]
    m, o = Matrix.Rotation(math.radians(rot[1]), 3, V(rot[0])) if rot else Matrix.Identity(3), V(c)

    def put(p):
        t = p.y / (2 * h.y) + .5
        return o + m @ V((p.x * (1 + (top[0] - 1) * t), p.y, p.z * (1 + (top[1] - 1) * t)))
    return Part([put(p) for p in v], f, col, mat, fk)


def plate(outline, o, n, thick, col, bevel=.04, up=None, mat="paint", back=False):
    """Slab from a 2D outline, standing on point o and facing direction n; thick is measured along n. back=True closes and chamfers the back too."""
    x, y, z = frame(n, up)
    o, m = V(o), len(outline)
    p = [V((*q, 0)).xy for q in outline]

    def inset(d):
        out = []
        for i in range(m):
            a, b = (p[i] - p[i - 1]).normalized(), (p[(i + 1) % m] - p[i]).normalized()
            q = V((-a.y - b.y, a.x + b.x)).normalized()
            out.append(p[i] + q * d / max(.4, q.dot(V((-a.y, a.x)))))
        return out
    rows = [(0, 0), (0, thick - bevel), (bevel, thick)]
    if back:
        rows = [(bevel, 0), (0, bevel)] + rows[1:]
    v = [o + x * q.x + y * q.y + z * h for d, h in rows for q in (inset(d) if d else p)]
    f, fk = [], []
    for r in range(len(rows) - 1):
        for i in range(m):
            k = (i + 1) % m
            f.append((r * m + i, r * m + k, r * m + m + k, r * m + m + i))
            fk.append(EDGE if rows[r][0] != rows[r + 1][0] else TOP)
    f.append(tuple((len(rows) - 1) * m + i for i in range(m))), fk.append(TOP)
    if back:
        f.append(tuple(reversed(range(m)))), fk.append(TOP)
    return Part(v, f, col, mat, fk, orient=False)


def cyl(a, b, r, col, r1=None, n=12, bevel=.04, mat="paint", smooth=True):
    """Chamfered cylinder or cone from a to b"""
    a, b = V(a), V(b)
    l, r1 = (b - a).length, r if r1 is None else r1
    e = min(bevel, l * .3, max(r, r1) * .5)
    s = lathe(a, b - a, [(max(0, r - e), 0), (r, e), (r1, l - e), (max(0, r1 - e), l)], n)
    p = s.solid(col, mat, smooth)
    p.fk = [EDGE if c[0] in (0, 2) else TOP for c in s.cell]
    return p


def ring(o, axis, R, w, h, col=C.bronze, mat="metal", n=16, bevel=None):
    """Chamfered band around an axis: inner radius R, w thick outwards, h long, centred on o"""
    e = bevel if bevel is not None else min(w, h) * .3
    x, y, z = frame(axis)
    o, prof = V(o), [(R, -h / 2), (R + w - e, -h / 2), (R + w, -h / 2 + e), (R + w, h / 2 - e), (R + w - e, h / 2), (R, h / 2)]
    v = [o + (x * math.cos(a) + y * math.sin(a)) * r + z * k for r, k in prof for a in (2 * PI * j / n for j in range(n))]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) % 6 * n + (j + 1) % n, (i + 1) % 6 * n + j) for i in range(6) for j in range(n)]
    return Part(v, f, col, mat, [EDGE if i in (1, 3) else TOP for i in range(6) for _ in range(n)], smooth=n > 9, orient=False)


def bolt(o, axis, r=.1, col=C.gold, mat="metal"):
    """Round domed bolt sitting on a surface at o, looking along axis"""
    return lathe(V(o) - V(axis).normalized() * r * .3, axis, [(r, 0), (r, r * .6), (r * .72, r * .95), (0, r * 1.05)], 8, False).solid(col, mat, True)


def bolts(o, axis, R, k, r=.08, phase=0, **kw):
    """k bolts on a circle"""
    x, y, z = frame(axis)
    return [bolt(V(o) + x * math.cos(a) * R + y * math.sin(a) * R, axis, r, **kw) for a in (2 * PI * i / k + math.radians(phase) for i in range(k))]


def joint(o, axis, r, w, col=C.bronze, cap=True):
    """Dark knuckle, w long, centred on o, with a bronze ring and a bolt at each end"""
    o, z = V(o), V(axis).normalized()
    out = [cyl(o - z * w / 2, o + z * w / 2, r, C.joint, n=12, mat="joint")]
    if cap:
        for s in (-1, 1):
            out += [cyl(o + z * s * w * .42, o + z * s * (w / 2 + r * .18), r * .72, col, n=12, mat="metal", bevel=r * .1), bolt(o + z * s * (w / 2 + r * .18), z * s, r * .32)]
    return out


def ball(c, r, col, mat="joint", n=12, smooth=True):
    """Plain round ball or ellipsoid"""
    return dome(c, r, n, max(4, n // 2)).solid(col, mat, smooth)


def limb(a, b, r0, r1, col, plates=2, section=None, up=Y, core=None, mid=None, **kw):
    """Straight armoured segment from a to b: dark core plus `plates` tapered sleeves. r: half size or (half width, half height). mid: bulge factor."""
    a, b = V(a), V(b)
    sec, rr = section or OCT, [r0, r1]
    if mid:
        rr = [r0, tuple(mid * (p + q) / 2 for p, q in zip(*(k if hasattr(k, "__len__") else (k, k) for k in rr))), r1]
        rr = [k if hasattr(k, "__len__") else (k, k) for k in rr]
    s = sweep([a, b], rr, plates * (2 if mid else 1), sec, up, 0)
    per = 2 if mid else 1
    shell = s.plates(col, lambda r, c, p: r // per if 0 <= r < plates * per else (0 if r < 0 else plates - 1), **kw)
    small = lambda k: tuple(q * .72 for q in k) if hasattr(k, "__len__") else k * .72
    return [*shell, sweep([a - (b - a) * .06, b + (b - a) * .06], [small(r0), small(r1)], 1, sec, up, 0).solid(core or C.joint, "joint")]


def horn(path, radii, col, seg=6, section=None, up=Y, per=1, tip=None, **kw):
    """Curved horn, claw, spike or tooth in one piece of armour per `per` segments, ending in a blunt point. tip: colour of the last plate.
    Pass gap=0 for one continuous look, a longer radii list for a fuller belly."""
    s = sweep(path, radii, seg, section, up)
    last = max(c[0] for c in s.cell if c[0] < seg) // per
    grp = lambda r, c, p: min(max(r, 0), seg - 1) // per
    cc = (lambda k: tip if k == last else (col(k) if callable(col) else col)) if tip else col
    return [*s.plates(cc, grp, **{"gap": .04, "h": .03, "bevel": .03, "sink": .05, **kw}), s.grow(-.03).solid(C.joint, "joint")]


def tube(path, r, col=C.joint, mat="joint", n=7, seg=10):
    """Hose, cable, handle. r: number or list along the path"""
    return sweep(path, r if hasattr(r, "__len__") else [r, r], seg, poly(n)).solid(col, mat, True)


def coil(a, b, R, r, turns, col=C.steel, mat="metal", n=6, per=12):
    """Spring from a to b; R a number or a list along it"""
    a, b = V(a), V(b)
    x, y, z = frame(b - a)
    k = int(turns * per)
    pts = [a.lerp(b, i / k) + (x * math.cos(2 * PI * i / per) + y * math.sin(2 * PI * i / per)) * along(R if hasattr(R, "__len__") else [R, R], i / k) for i in range(k + 1)]
    return sweep(pts, [r, r], k, poly(n), smooth=0).solid(col, mat, True)


def strip(o, n, w, h, col=C.light, up=None, rim=.05, thick=.05, rimcol=C.joint):
    """Glowing slot in a dark frame, lying on a surface at o and facing n"""
    n = V(n).normalized()
    c = min(w, h) * .28
    return [plate(rect(w + 2 * rim, h + 2 * rim, c + rim * .5), V(o) - n * .04, n, thick + .04, rimcol, rim * .4, up, "joint"),
            plate(rect(w, h, c), o, n, thick + .015, col, .012, up, "glow")]


def arc(o, n, R, w, a0, a1, thick, col, up=None, mat="paint", seg=10, bevel=.02):
    """Curved bar, part of a flat ring (a smile is a0=200, a1=340; degrees, 0 = right, 90 = up)"""
    a = [math.radians(a0 + (a1 - a0) * i / seg) for i in range(seg + 1)]
    out = [(math.cos(q) * (R + w / 2), math.sin(q) * (R + w / 2)) for q in a] + [(math.cos(q) * (R - w / 2), math.sin(q) * (R - w / 2)) for q in reversed(a)]
    return plate(out, o, n, thick, col, bevel, up, mat)


def hexplate(o, n, R, col=C.gold, up=None, thick=.14, screws=True, mat="metal"):
    """Hexagonal ornament with bolts. NOT the golden plate that gets cut: that one is drawn by the game at EnemyRig.plate(i)."""
    n = V(n).normalized()
    out = [plate(poly(6, R, 30), o, n, thick * .7, shade(col, .55), R * .06, up, mat), plate(poly(6, R * .84, 30), o, n, thick, col, R * .07, up, mat)]
    x, y, _ = frame(n, up)
    if screws:
        out += [bolt(V(o) + n * thick + (x * math.cos(a) + y * math.sin(a)) * R * .62, n, R * .08) for a in (2 * PI * i / 6 for i in range(6))]
    return out


def eyeball(o, r, iris=C.light, look=Z, white=C.white, pupil=C.ink, size=1.0, mat="gloss", glint=True):
    """Round eye centred on o, looking along `look`; make it a node with the pivot at o and rotate that. size scales the iris.
    white=C.block with mat='glow' gives a glowing eye."""
    a = [0, 13 * size, 30 * size, 33 * size, 50, 75, 100, 135]
    s = lathe(o, look, [(r * math.sin(math.radians(q)), r * math.cos(math.radians(q))) for q in reversed(a)], 16)
    n = len(a) - 2
    out = [s.solid(lambda k, c, p: pupil if k == n else iris if k == n - 1 else shade(iris, .4) if k == n - 2 else white, mat, True)]
    if glint:
        x, y, z = frame(look)
        d = (z + x * -.27 * size + y * .33 * size).normalized()
        out.append(plate(poly(8, r * .13), V(o) + d * r * .985, d, r * .03, C.white, r * .01, mat="glow"))
    return out


def eyelid(o, r, col, mat="paint", gap=.06):
    """Half shell over an eye of radius r; same pivot as the eye. rotation.x: 0 = wide open, .4 = relaxed, .8 = sleepy, 1.2 = shut.
    With rotation.x about .5, rotation.z tilts it: angry when the inner end goes down (z > 0 on the right eye, < 0 on the left)."""
    R, k = r * (1 + gap), r * .09
    prof = [(R - k, 0)] + [((R + k) * math.cos(a), (R + k) * math.sin(a)) for a in (math.radians(q) for q in (0, 25, 50, 72, 90))]
    s = lathe(o, Y, prof, 14, False).turn(X, -52, o)
    p = s.solid(col, mat, True)
    p.fk = [EDGE if c[0] == 0 else TOP for c in s.cell]
    return p


# ---------------------------------------------------------------- rig and export
_B = lambda p: (p.x, -p.z, p.y)              # game -> Blender; the glTF exporter turns it back
_RAYS = [(math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a), math.sqrt(1 - u)) for u, a in (((i + .5) / 18, i * 2.39996) for i in range(18))]


class Rig:
    def __init__(s, name):
        s.name, s.nodes = name, {}

    def node(s, name, pivot, parts=(), parent=None):
        """Rigid piece: `parts` authored in place, turning about `pivot`. The parent must exist already. Adding to a node twice is fine."""
        assert parent is None or parent in s.nodes, f"node {name}: no parent {parent}"
        if name in s.nodes:
            s.nodes[name][2].extend(flat(parts))
        else:
            s.nodes[name] = (V(pivot), parent, flat(parts))
        return name

    def pair(s, name, pivot, parts=(), parent=None):
        """name_R as authored (x > 0) and its mirror image name_L; a parent that is itself a pair is matched side by side"""
        par = lambda q: parent + q if parent and parent + q in s.nodes else parent
        p = V(pivot)
        s.node(name + "_R", p, parts, par("_R"))
        s.node(name + "_L", (-p.x, p.y, p.z), mirror(parts), par("_L"))

    def socket(s, name, pos, parent=None):
        """Empty node whose world position the code reads (muzzles, plate places, hands)"""
        return s.node(name, pos, (), parent)

    def export(s, ao=1.2, floor=True, cull=True, path=None):
        """ao: reach of the ambient occlusion in units (0 = none). floor: darken towards the ground at y = 0."""
        bpy.ops.wm.read_factory_settings(use_empty=True)
        link, objs, tris, calls = bpy.context.scene.collection.objects.link, {}, 0, 0
        v, f = [], []
        for _, _, parts in s.nodes.values():
            _collect(parts, v, f)
        assert v, "nothing to export"
        lo, hi = [min(p[i] for p in v) for i in range(3)], [max(p[i] for p in v) for i in range(3)]
        if floor:
            b = len(v)
            v += [V((-60, 0, -60)), V((60, 0, -60)), V((60, 0, 60)), V((-60, 0, 60))]
            f.append((b, b + 1, b + 2, b + 3))
        tree = BVHTree.FromPolygons(v, f)
        for name, (pivot, parent, parts) in s.nodes.items():
            me = None
            if parts:
                own = None
                if cull:
                    a, b = [], []
                    _collect(parts, a, b)
                    own = BVHTree.FromPolygons(a, b)
                me, t, c = _mesh(name, parts, pivot, tree, own, ao)
                tris, calls = tris + t, calls + c
            ob = objs[name] = bpy.data.objects.new(name, me)
            link(ob)
            ob.parent = objs.get(parent)
            ob.location = _B(pivot - (s.nodes[parent][0] if parent else V((0, 0, 0))))
        path = path or os.path.join(OUT, s.name + ".glb")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_animations=False, export_skins=False, export_morph=False,
                                  export_texcoords=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_cameras=False, export_lights=False)
        size = [b - a for a, b in zip(lo, hi)]
        over = [k for k, a, b in zip("whd", size, ENEMY_BOX) if a > b]
        print(f"\n== {s.name}: {tris} triangles, {len(s.nodes)} nodes, {calls} draw calls, {os.path.getsize(path) / 1e6:.2f} MB, {time.time() - T0:.1f} s"
              f"\n   size {size[0]:.2f} x {size[1]:.2f} x {size[2]:.2f}  x {lo[0]:.2f}..{hi[0]:.2f}  y {lo[1]:.2f}..{hi[1]:.2f}  z {lo[2]:.2f}..{hi[2]:.2f}"
              f"\n   ENEMY_BOX {ENEMY_BOX[0]} x {ENEMY_BOX[1]} x {ENEMY_BOX[2]}: {'TOO BIG in ' + ', '.join(over) if over else 'fits'} (rest pose)\n   {path}", flush=True)


def _collect(parts, v, f):
    for p in parts:
        b = len(v)
        v += p.v
        f += [tuple(i + b for i in q) for q in p.f]


def _mesh(name, parts, pivot, tree, own, ao):
    """One mesh per node, one primitive per material, colour and normal per face corner"""
    v, f, fm, col, nor, tris = [], [], [], [], [], 0
    mats = [m for m in MATS if any(p.mat == m for p in parts)]
    for p in parts:
        base = len(v)
        v += [_B(q - pivot) for q in p.v]
        raw = [_nrm(p.v, q) for q in p.f]
        at = [[] for _ in p.v]
        for i, q in enumerate(p.f):
            for k in q:
                at[k].append(i)
        for i, q in enumerate(p.f):
            if raw[i].length < 1e-9:
                continue
            n = raw[i].normalized()
            mid = sum((p.v[k] for k in q), V((0, 0, 0))) / len(q)
            if own and p.mat != "glow" and all(_shut(own, o, n) for o in [mid] + [mid.lerp(p.v[k], .92) for k in q]):
                continue                     # buried inside its own node: never visible
            f.append([k + base for k in q]), fm.append(mats.index(p.mat))
            tris += len(q) - 2
            c = p.fc[i]
            if p.mat != "glow":
                if p.fk[i] == EDGE:          # worn edge: lighter, unevenly
                    w = .35 + .3 * noise.noise(mid * 2.3)
                    c = tuple(a + (min(1, a * 1.6 + .06) - a) * w * 1.4 for a in c)
                elif p.fk[i] == SIDE:
                    c = tuple(a * .5 for a in c)
            for k in q:
                m = n
                if p.smooth:
                    m = sum((raw[j] for j in at[k] if raw[j].length > 1e-9 and raw[j].normalized().dot(n) > .64), V((0, 0, 0))).normalized()
                nor.append(_B(m))
                a = _ao(tree, p.v[k].lerp(mid, .04), m, ao) if ao and p.mat not in ("glow", "gloss") else 1
                col += [max(0, min(1, c[0] * (.40 + .60 * a))), max(0, min(1, c[1] * (.36 + .64 * a))), max(0, min(1, c[2] * (.42 + .58 * a))), 1]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    for m in mats:
        me.materials.append(_material(m))
    me.polygons.foreach_set("material_index", fm)
    me.polygons.foreach_set("use_smooth", [True] * len(f))
    c = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    c.data.foreach_set("color", col)
    me.color_attributes.active_color = c
    me.color_attributes.render_color_index = 0
    me.update()
    me.normals_split_custom_set(nor)
    return me, tris, len(set(fm))


def _shut(tree, o, n):
    a, b, c = frame(n)
    o = o + c * .004
    return all(tree.ray_cast(o, a * r[0] + b * r[1] + c * r[2], 30)[0] is not None for r in _RAYS[::2])


def _ao(tree, o, n, reach):
    a, b, c = frame(n)
    o, hit = o + c * .012, 0
    for r in _RAYS:
        h = tree.ray_cast(o, a * r[0] + b * r[1] + c * r[2], reach)
        if h[0] is not None:
            hit += 1 - .7 * h[3] / reach
    return max(0, 1 - 1.1 * hit / len(_RAYS))


def _material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    metal, rough, emit, alpha = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = alpha == 1
    b = next(q for q in m.node_tree.nodes if q.type == "BSDF_PRINCIPLED")
    for k, q in (("Base Color", (1, 1, 1, 1)), ("Metallic", metal), ("Roughness", rough), ("Alpha", alpha), ("Emission Color", (1, 1, 1, 1)), ("Emission Strength", emit)):
        b.inputs[k].default_value = q
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    return m
