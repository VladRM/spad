"""The heavy things of the new road (src/drum-nou/art/cast/{barrel,cart,log,beam}.ts): two boulders, a handcart and a wagon with their rocks, a wheel, the low log, the hanging trunk
-> public/models/joc/drum/cast-obiecte.glb
    /opt/homebrew/bin/blender -b -P blender/cast_obiecte.py
Game axes everywhere (x right, y up, z to the camera); the file is written here, without the exporter. No colours: every point carries what the shader (cast/heavy-mat.ts) paints from:
    COLOR_0 = occlusion, wear of the edge / height of the bark, chance of the piece, kind / 10;  TEXCOORD_0 = along and across the grain."""
import bmesh, json, math, os, random, struct, sys
import numpy as np
from mathutils import Matrix, Vector as V, noise
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/models/joc/drum/cast-obiecte.glb")
STONE, BARK, CUT, TIMBER, IRON, ROPE, ROCK, PEELED = range(8)


class Piece:
    """verts, triangles, what a face is made of, wear of a point, chance, uv(point, normal)"""
    def __init__(s, v, f, kind, uv=None, wear=None, rnd=0.5, angle=38, shade=None):
        s.v, s.f, s.uv, s.angle = [V(p) for p in v], f, uv or (lambda p, n: (p.x, p.y)), angle
        s.kind = kind if isinstance(kind, list) else [kind] * len(f); s.rnd = rnd if isinstance(rnd, list) else [rnd] * len(f)
        s.wear, s.shade = wear or [0.0] * len(s.v), shade or [1.0] * len(s.v)

    def move(s, m):
        v = s.v; s.v = [m @ p for p in v]; inv, uv = m.inverted(), s.uv; r = inv.to_3x3()
        s.uv = lambda p, n: uv(inv @ p, r @ n)
        return s


def take(bm, long, rounds=4):
    """triangles no longer than `long`"""
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for _ in range(rounds):
        e = [e for e in bm.edges if e.calc_length() > long]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])


def bevelled(bm, width, seg=2):
    before = bm.verts.layers.float.new("w")
    r = bmesh.ops.bevel(bm, geom=bm.edges[:], offset=width, offset_type="OFFSET", segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    lay = bm.verts.layers.float["w"]
    for f in r["faces"]:
        for v in f.verts: v[lay] = 1.0
    return r["faces"]


def solid(planes, width, long, seg=2, rnd=None, blend=False):
    """what is left of space inside the planes (normal, distance): chipped faces, soft worn edges"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=20)
    for n, d in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        # the open side is closed again by the hull: what is left is always convex
        bmesh.ops.delete(bm, geom=bm.faces[:], context="FACES_ONLY"); r = bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.delete(bm, geom=list({v for v in r["geom_interior"] + r["geom_unused"] if isinstance(v, bmesh.types.BMVert)}), context="VERTS")
        bmesh.ops.dissolve_limit(bm, angle_limit=.012, verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=width * 1.1); bmesh.ops.delete(bm, geom=bm.faces[:], context="FACES_ONLY"); bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.dissolve_limit(bm, angle_limit=.035, verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for i, f in enumerate(bm.faces): f.material_index = i
    edge = bevelled(bm, width, seg)
    if blend:
        # a worn edge takes the grey of the lighter plane beside it: with a grey of its own it was a thin dark line, a crack
        tone = random.Random(rnd); grey = [tone.random() for _ in range(len(bm.faces))]; todo = set(edge)
        for _ in range(4):
            for q in [q for q in todo if q.is_valid]:
                near = [n.material_index for e in q.edges for n in e.link_faces if n not in todo]
                if near: q.material_index = max(near, key=lambda i: grey[i]); q.tag = True
            todo = {q for q in todo if not q.tag}
    take(bm, long); bm.verts.index_update(); lay = bm.verts.layers.float["w"]
    dice = random.Random(rnd); look = dict(enumerate(grey)) if blend else {}
    p = Piece([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], STONE, lambda p, n: (p.x, p.y), [v[lay] for v in bm.verts], [look.setdefault(f.material_index, dice.random()) for f in bm.faces], 34)
    bm.free(); return p


def rough(p, coarse, fine, scale=1.0, seed=0.0):
    o = V((seed * 7.3, seed * 3.1, seed * 5.7))
    for i, v in enumerate(p.v):
        p.v[i] = v + coarse * noise.noise_vector(v * 1.7 / scale + o) + fine * noise.noise_vector(v * 6.5 / scale + o)
    return p


def around(n, seed, jitter):
    d = random.Random(seed); out = []
    for i in range(n):
        y = 1 - 2 * (i + .5) / n; a = i * 2.399963 + seed; r = math.sqrt(1 - y * y)
        out.append((V((math.cos(a) * r, y, math.sin(a) * r)) + jitter * V((d.uniform(-1, 1), d.uniform(-1, 1), d.uniform(-1, 1)))).normalized())
    return out


def boulder(r, half, seed, sides):
    """one round massive rock: many irregular planes, large beside small, hard edges, each of its own grey; a few shallow chips broken from its corners; no cracks: in a game they would say "break me" """
    d = random.Random(seed); E = lambda n: math.sqrt((half * n.x) ** 2 + (r * n.y) ** 2 + (r * n.z) ** 2)
    skin = [(n, E(n) * d.uniform(.845, .945)) for n in around(sides, seed, .75)] + [(n, E(n) * d.uniform(.945, .975)) for n in around(26, seed + 3, .6)]
    p = solid(skin, .026 * r, .24 * r, 2, seed, True); p.angle = 14; p.convex = True; o = V((seed * 3.3, 1.7, 5.1))
    for i, v in enumerate(p.v): p.v[i] = v - v.normalized() * r * max(0, noise.noise(v * 3.4 / r + o)) * p.wear[i] * .09
    rough(p, .050 * r, .008 * r, r * 1.2, seed)
    most = lambda a: sorted(a)[int(len(a) * .93)]; top = most([math.hypot(v.y, v.z) for v in p.v if abs(v.x) < half * .35]); wide = most([abs(v.x) for v in p.v if abs(v.x) > half * .6])
    p.v = [V((v.x * half * .99 / wide, v.y * r * .985 / top, v.z * r * .985 / top)) for v in p.v]; return [p]


def whole(grey, rnd):
    """the chance of its planes, all within one fifth: the shader lets the stones jump by fifths, a stone in two of them came apart in black lines"""
    return [(min(4, int(grey * 5)) + .1 + .8 * q) / 5 for q in rnd]


def rock(x, y, z, r, seed, flat=.85):
    d = random.Random(seed * 17 + 3); p = solid([(n, r * d.uniform(.74, .98) * (flat if abs(n.y) > .5 else 1)) for n in around(13, seed, .45)], r * .05, r * .5, 1, seed)
    p = rough(p, r * .07, 0, r, seed); p.kind = [ROCK] * len(p.f); p.rnd = whole((seed * .37) % 1, p.rnd); return p.move(Matrix.Translation((x, y, z)))


def block(x, y, z, r, seed, wide=1.0, high=1.0, grey=.5):
    """a broken block: few big faces, thick chipped edges"""
    d = random.Random(seed * 13 + 5); n = [V(q) for q in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (1, 1, .6), (-1, .8, -1), (.7, 1, -1), (-.6, 1, 1), (1, -.7, 1))]
    p = solid([((q.normalized() + .22 * V((d.uniform(-1, 1), d.uniform(-1, 1), d.uniform(-1, 1)))).normalized(), r * d.uniform(.74, .86) * (.90 if i > 5 else 1)) for i, q in enumerate(n)], r * .050, r * .5, 1, seed); p.angle = 14; p.convex = True
    p = rough(p, r * .04, 0, r, seed); p.v = [V((v.x * wide, v.y * high, v.z)) for v in p.v]; p.kind = [ROCK] * len(p.f); p.rnd = whole(grey, p.rnd); return p.move(Matrix.Translation((x, y, z)) @ Matrix.Rotation(d.uniform(-.4, .4), 4, "Y") @ Matrix.Rotation(d.uniform(-.25, .25), 4, "Z"))


def beam(x, y, z, w, h, l, kind=TIMBER, rx=0, ry=0, rz=0, axis=0, bev=.018, seed=None, long=.35):
    """a hewn timber (or an iron strap); w, h, l = size along x, y, z; axis = the way of its grain"""
    seed = seed if seed is not None else abs(math.sin(x * 12.9 + y * 78.2 + z * 37.7)) * 43.7 % 1
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, h, l), verts=bm.verts[:]); bevelled(bm, min(bev, .4 * min(w, h, l)), 1); take(bm, long, 3); bm.verts.index_update(); bm.faces.ensure_lookup_table()
    lay = bm.verts.layers.float["w"]; a, b, c = [(0, 1, 2), (1, 0, 2), (2, 0, 1)][axis]; off = seed * 9
    f = [[v.index for v in t.verts] for t in bm.faces]; k = [CUT if kind == TIMBER and abs(t.normal[axis]) > .8 else kind for t in bm.faces]
    uv = lambda p, n: (p[b] * 1.0 + .1, p[c] + .07) if kind == TIMBER and abs(n[a]) > .8 else (p[a] + off, (p[b] if abs(n[c]) > abs(n[b]) else p[c]) + off * 1.7)
    p = Piece([v.co.copy() for v in bm.verts], f, k, uv, [v[lay] for v in bm.verts], seed, 30); bm.free()
    if kind == TIMBER: p.v = [q + .010 * noise.noise_vector(q * 4 + V((off, 0, 0))) for q in p.v]
    return p.move(Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Rotation(rz, 4, "Z"))


def turned(line, n, kind, uv=None, seed=.5, angle=38, y=0, z=0):
    """round the x axis: [x, radius] ..."""
    v, f, k = [], [], []
    for x, r in line: v += [(x, y + math.cos(i / n * math.tau) * r, z + math.sin(i / n * math.tau) * r) for i in range(n)]
    for l in range(len(line) - 1):
        for i in range(n):
            a, b, c, d = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, b, c], [a, c, d]]
    p = Piece(v, f, kind, uv or (lambda p, n: (p.x, math.atan2(p.z - z, p.y - y) * .3)), None, seed, angle); return outward(p, y, z)


def outward(p, y=0, z=0):
    """a turned thing: whole triangles look away from its axis"""
    x = [q.x for q in p.v]; mid = (min(x) + max(x)) / 2
    for t in p.f:
        a, b, c = (p.v[i] for i in t); n = (b - a).cross(c - a); m = (a + b + c) / 3
        if n.length > 1e-9 and n.normalized().dot(V(((m.x - mid) * (1 if abs(n.normalized().x) > .7 else 0), m.y - y, m.z - z))) < 0: t[1], t[2] = t[2], t[1]
    return p


def dome(at, out, r):
    """the head of a rivet"""
    q = V((1, 0, 0)).rotation_difference(V(out)).to_matrix().to_4x4(); n = 7; v = [(0, math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r) for i in range(n)] + [(r * .5, math.cos(i / n * math.tau) * r * .65, math.sin(i / n * math.tau) * r * .65) for i in range(n)] + [(r * .66, 0, 0)]; f = []
    for i in range(n): j = (i + 1) % n; f += [[i, j, n + j], [i, n + j, n + i], [n + i, n + j, 2 * n]]
    p = Piece(v, f, IRON, None, [1.] * len(v), .8, 60)
    for t in p.f:
        a, b, c = (p.v[i] for i in t)
        if (b - a).cross(c - a).dot((a + b + c) / 3 + V((r * .3, 0, 0))) < 0: t[1], t[2] = t[2], t[1]
    return p.move(Matrix.Translation(at) @ q)


def trunk(r, half, knots, y=0, seed=0, peeled=False, rows=66):
    """dark bark: long plates with carved grooves between them, that wander and end here and there; or `peeled`: pale wood hewn with the adze, long soft planes. A few big knots, clean pale ends"""
    kind, end, ridges = PEELED if peeled else BARK, .13, 9 if peeled else 11; n = ridges * 4; v, f, wear, shade, tone = [], [], [], [], []; inner = half - end; dice = random.Random(seed + 5)
    look = [dice.random() for _ in range(ridges)]; ends = [sorted(dice.uniform(-inner, inner) for _ in range(4)) for _ in range(ridges)]
    turn = lambda x, i: i / n * math.tau + (.10 if peeled else .20) * math.sin(x * 1.3 + seed + .9 * math.sin(i / n * math.tau)) + .06 * math.sin(x * 3.1 + i * .7)
    def skin(x, i):
        a = turn(x, i); j, q = (i % n) // 4, i % 4; h = 0. if q == 0 else (1. if q == 2 else .82); near = min(abs(x - e) for e in ends[j])
        if not peeled: h *= min(1, .15 + near / .10)
        swell = 1 + .035 * math.sin(x * 1.7 + seed) + .02 * math.sin(x * 3.9 + seed * 2); g = r * swell * ((.975 + .03 * h) if peeled else (.945 + .07 * h * (.55 + .45 * math.sin(j * 2.4 + x * 1.1)))); lift = 0
        for kx, ka, ks, _ in knots: da = (a - ka + math.pi) % math.tau - math.pi; d = math.hypot((x - kx) * .7, da * r) / ks; lift += ks * .30 * math.exp(-d * d)
        return a, g + lift, h
    for l in range(rows + 1):
        x = -inner + 2 * inner * l / rows
        for i in range(n): a, g, h = skin(x, i); v.append((x, y + math.cos(a) * g, math.sin(a) * g)); wear.append(h); shade.append((.80 + .20 * h) if peeled else (.62 + .38 * h))
    for l in range(rows):
        for i in range(n): a, b, c, d = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, b, c], [a, c, d]]; tone += [look[i // 4]] * 2
    out = [outward(Piece(v, f, kind, lambda p, q: (p.x, math.atan2(p.z, p.y - y) * r), wear, tone, 42, shade), y)]
    disc = lambda p, q: (p.y - y, p.z)
    for e in (-1, 1):
        # the bark stops at a ragged edge, the pale wood of the end is hewn round
        rim = [skin(e * inner, i) for i in range(n)]; edge = [g for _, g, _ in rim]; way = [a for a, _, _ in rim]; rings = [[(e * (inner + dx), k * g) for g in edge] for dx, k in ((0, 1), (.012, .955), (end * .62, .90), (end, .74), (end, .45), (end, .2))]; q, t = [], []
        for ring in rings: q += [(x, y + math.cos(way[i]) * g, math.sin(way[i]) * g) for i, (x, g) in enumerate(ring)]
        q.append((e * end + e * inner, y, 0))
        for l in range(len(rings) - 1):
            for i in range(n): a, b, c, d = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; t += [[a, b, c], [a, c, d]]
        l = (len(rings) - 1) * n
        for i in range(n): t.append([l + i, l + (i + 1) % n, len(q) - 1])
        p = Piece(q, t, CUT, disc, None, .5, 30)
        for w in p.f:
            a, b, c = (p.v[i] for i in w); m = (a + b + c) / 3
            if (b - a).cross(c - a).dot(V((e, (m.y - y) * 2, m.z * 2))) < 0: w[1], w[2] = w[2], w[1]
        out.append(p)
    # the stump of a branch: a collar of bark, a pale face
    for kx, ka, ks, high in knots:
        base = r + ks * .26; m = Matrix.Translation((kx, y, 0)) @ Matrix.Rotation(ka, 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Z")
        out.append(turned([(base - .06, ks * .86), (base + high * .8, ks * .70), (base + high, ks * .62)], 14, kind, None, .3, 50).move(m))
        out.append(turned([(base + high, ks * .62), (base + high + .008, ks * .55), (base + high + .010, ks * .25), (base + high + .010, .0005)], 12, CUT, lambda p, q: (p.y * 1.1, p.z * 1.1), .5, 60).move(m))
    return out


def rope(path, t, pitch=8.0, step=.09, taut=1):
    """three strands laid round each other along a line of points"""
    pts = [V(p) for p in path]; fine = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        k = max(1, math.ceil((b - a).length / step)); fine += [a.lerp(b, (i + 1) / k) for i in range(k)]
    n, v, f, wear, shade, at = 15, [], [], [], [], []; side = None; run = 0
    for i, p in enumerate(fine):
        d = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized(); side = (side - d * side.dot(d)).normalized() if side else d.orthogonal().normalized(); up = d.cross(side); run += (p - fine[i - 1]).length if i else 0
        for j in range(n):
            a = j / n * math.tau; h = abs(math.sin(1.5 * a)); g = t * (.74 + .27 * h ** .8); w = a + run / (t * pitch) * math.tau
            v.append(p + side * math.cos(w) * g + up * math.sin(w) * g); wear.append(h); shade.append(.52 + .48 * h); at.append((run / t, j / n * 3))
    for l in range(len(fine) - 1):
        for i in range(n): a, b, c, d = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, b, c], [a, c, d]]
    p = Piece(v, f, ROPE, None, wear, .5, 180, shade); p.at = at; return p


def hitch(e, x, r, t, to):
    """three turns round the trunk, a double knot on top, then up and out"""
    y, turns = r, 3; R = r * 1.02 + t * .62; path = [(e * x + (k / 144 - .5) * turns * t * 1.95, y + math.cos(k / 144 * turns * math.tau) * R, math.sin(k / 144 * turns * math.tau) * R) for k in range(145)]
    top = V((e * x, 2 * r + t * .8, 0)); go = (V(to) - top).normalized(); s = go.orthogonal().normalized(); u = go.cross(s); c = top + go * t * 1.1
    knot = [c + go * (k / 36 - .5) * t * 3.4 + (s * math.cos(k / 36 * 2.2 * math.tau) + u * math.sin(k / 36 * 2.2 * math.tau)) * t * 1.35 for k in range(37)]
    tail = [knot[-1], knot[-1] + V((e * .10, -.03, -.10)), knot[-1] + V((e * .16, -.13, -.17))]
    return [rope(path, t, step=.055), rope(knot, t * .9, step=.045), rope(tail, t * .8, step=.05), rope([top - go * .05, V(to)], t)]


def tub(w, d, y0, straps):
    """planks with gaps, a little open to the top, iron straps with rivets, a frame below"""
    out, h, rows, lean = [], .155, 3, .16; dice = random.Random(int(w * 100))
    for i in range(int(round(2 * d / .22))): z = -d + .11 + i * .22; out.append(beam(0, y0, z, 2 * w, .07, .205))
    for l in range(rows):
        y, o = y0 + .10 + l * (h + .012), math.sin(lean) * (l * (h + .012) + .06)
        for e in (-1, 1):
            out.append(beam(dice.uniform(-.015, .015), y, e * (d + o), 2 * (w + o) + .06 + dice.uniform(0, .05), h, .075, rx=e * lean, rz=dice.uniform(-.008, .008), seed=dice.random()))
            out.append(beam(e * (w + o), y, 0, .07, h, 2 * (d + o) - .06, rz=-e * lean, axis=2, seed=dice.random()))
    top, m, o = y0 + .10 + rows * h, y0 + .03 + rows * h / 2, math.sin(lean) * rows * h / 2
    for e in (-1, 1):
        for x in straps:
            out.append(beam(x, m, e * (d + o + .045), .12, rows * h + .13, .022, IRON, rx=e * lean, axis=1, bev=.007)); a = V((0, math.cos(lean), e * math.sin(lean)))
            for k in (-.19, 0, .19): out.append(dome(V((x, m, e * (d + o + .055))) + a * k, (0, -math.sin(lean) * .5, e), .027))
        out.append(beam(e * (w + o + .04), m, 0, .022, rows * h + .1, .09, IRON, rz=-e * lean, axis=1, bev=.007))
    return out


def cart():
    """a deep box of planks with iron straps between two wheels, broken stones heaped in it: the front board is what tells that it is a cart, so nothing hangs over it. Nothing may stand on top in the middle: that made a figure of it (head, arms, legs)"""
    out = tub(.60, .58, .50, (-.45, .45)); out.append(beam(0, .70, 0, 1.46, .13, .14, seed=.3))
    for e in (-1, 1): out.append(beam(0, 1.035, e * .665, 1.44, .085, .10, seed=.62 + e * .1)); out.append(beam(e * .70, 1.035, 0, .085, .085, 1.26, axis=2, seed=.7)); out.append(beam(e * .34, .47, 0, .11, .10, 1.36, axis=2, seed=.45))
    # its shafts are long gone: hanging before it they were its legs
    return out + [block(*a) for a in (
        (.25, 1.40, .10, .50, 3, 1.15, .92, .55), (-.35, 1.36, .14, .46, 1, 1.15, .90, .85), (.55, 1.20, -.16, .33, 4, 1.10, .85, .25), (-.56, 1.18, -.14, .32, 6, 1.10, .85, .40),
        (-.22, 1.17, -.38, .36, 2, 1.25, .85, .30), (.28, 1.14, -.42, .34, 5, 1.20, .85, .95))]


def wagon():
    out = tub(1.42, .50, .80, (-1.38, -.47, .47, 1.38))
    for e in (-1, 1):
        out.append(beam(e * .95, .70, 0, .13, .12, 1.5, axis=2, seed=.4)); out.append(beam(e * 1.72, .80, -.1, .46, .12, .12, rz=e * .13, seed=.7))
        for z in (-.3, .3): out.append(beam(e * .55, .70, z, 1.0, .11, .10, seed=.5 + z))
    return out + [rock(*a) for a in ((-1.03, 1.28, -.16, .36, 1), (-.34, 1.30, -.18, .40, 2), (.42, 1.28, -.16, .38, 3), (1.06, 1.27, -.12, .34, 4), (-.68, 1.62, 0, .41, 5), (.10, 1.70, .02, .47, 6), (.83, 1.58, .02, .38, 7), (-.7, 1.26, .28, .36, 8), (.6, 1.26, .28, .36, 9))]


def wheel():
    r, n = .7, 40; out = []; ring = lambda a, b, w: [(-w, a), (-w, b), (-w + .012, b + .012), (w - .012, b + .012), (w, b), (w, a), (-w, a)]
    grain = lambda p, q: (math.atan2(p.z, p.y) * .6, math.hypot(p.y, p.z) + p.x * .5)
    for lo, hi, w, kind in ((.535, .640, .068, TIMBER), (.645, .688, .088, IRON)):
        p = turned(ring(lo, hi, w), n, kind, grain, .35, 30); mid = (lo + hi) / 2
        for t in p.f:
            a, b, c = (p.v[i] for i in t); m = (a + b + c) / 3; g = math.hypot(m.y, m.z); o = V((m.x / w, (g - mid) / (hi - lo) * 2 * m.y / g, (g - mid) / (hi - lo) * 2 * m.z / g))
            if (b - a).cross(c - a).dot(o) < 0: t[1], t[2] = t[2], t[1]
        out.append(p)
    for i in range(8):
        a = i / 8 * math.tau; out.append(beam(0, 0, 0, .075, .44, .095, axis=1, seed=i / 8, bev=.02).move(Matrix.Rotation(a, 4, "X") @ Matrix.Translation((0, .335, 0))))
        for e in (-1, 1): out.append(dome((e * .068, math.cos(a + .39) * .59, math.sin(a + .39) * .59), (e, 0, 0), .020))
    out.append(turned([(-.13, .0005), (-.13, .115), (-.10, .135), (.10, .135), (.13, .115), (.13, .0005)], 16, TIMBER, None, .8, 30))
    for e in (-1, 1): out.append(turned([(e * .085, .10), (e * .085, .150), (e * .12, .150), (e * .12, .085), (e * .17, .070), (e * .19, .045), (e * .19, .0005)], 14, IRON, None, .5, 30))
    return out


exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lemn.py")).read(), "lemn.py", "exec"))


def low_log():
    """bark in thick plates, two places where it is torn off, branches broken short, two wide hammered hoops towards its ends"""
    r = .275; torn = [(-1.05, 1.0, .55, .7), (1.35, 3.9, .60, .8), (.45, 5.6, .5, .6), (-2.5, 3.2, .45, .7)]
    out = bole(r, 3.3, 0, 1, eyes=[(-.42, .2, .125), (.55, 2.7, .12), (-1.75, 4.6, .13), (2.62, 5.2, .11)], stubs=[(1.05, .55, .085, .17, .45), (-1.30, 2.4, .08, .13, -.5), (.20, 4.2, .09, .14, .5), (-2.75, 5.6, .07, .11, -.3)],
               bare=lambda x, a, d: any(math.hypot((x - q) / w, wrap(a - b) / k) < 1 for q, b, w, k in torn), cracks=[(-1.6, -.5, 1.0, .030), (.9, 1.9, 3.9, .034), (-.1, .7, 5.5, .026)])
    for x in (-2.08, 2.08): out += hoop(x, .115, r, seed=x)
    return out


def hanging():
    """half peeled: warm wood with long splits and the marks of an axe, bark left on its back and at its ends, both ends broken off in splinters"""
    r = .33; out = bole(r, 3.47, r, 4, eyes=[(-.75, 4.6, .125), (1.15, 4.9, .11), (.35, 1.5, .12)], stubs=[(-1.45, .35, .085, .13, -.5), (.95, 5.95, .075, .10, .5)],
                        bare=lambda x, a, d: abs(x) < 2.75 and not (abs(wrap(a - .15)) < .85 + .35 * math.sin(x * 2.1 + 1) and -2.0 < x < .9) and d.random() < .97, cracks=[(-1.9, -.2, 4.35, .040), (.3, 1.9, 4.65, .034), (-.6, .6, 5.15, .026), (-.9, 1.2, 1.7, .03)], broken=True, crook=.014)
    low = min(q.y for p in out for q in p.v)
    for p in out: p.v = [q - V((0, low, 0)) for q in p.v]
    for i, (x, a) in enumerate(((1.42, 4.95), (1.58, 4.9), (1.75, 5.0))):   # the marks of an axe: bright notches
        q = beam(0, 0, 0, .055, .26, .05, CUT, axis=1, bev=.02, seed=.5); out.append(q.move(Matrix.Translation((x, r, 0)) @ Matrix.Rotation(a, 4, "X") @ Matrix.Translation((0, r * .885, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Rotation(-.5, 4, "Z")))
    for e in (-1, 1): out += lashing(e, 2.35, r, .092, (e * 5.6, 11, 0), seed=e + 2)
    return out


# ───────────────────────── normals, occlusion, file
def bake(pieces, rays=40, reach=.7, floor=None):
    v, f, owner = [], [], []
    for q, p in enumerate(pieces): b = len(v); v += p.v; owner += [q] * len(p.f); f += [[b + i for i in t] for t in p.f]
    tree = BVHTree.FromPolygons(v, f); P, N, U, C, I, seen = [], [], [], [], [], {}
    dirs = [V((math.cos(i * 2.399963) * math.sqrt((i + .5) / rays), math.sin(i * 2.399963) * math.sqrt((i + .5) / rays), math.sqrt(1 - (i + .5) / rays))) for i in range(rays)]
    for pi, p in enumerate(pieces):
        fn = []; by = [[] for _ in p.v]
        for k, t in enumerate(p.f):
            a, b, c = (p.v[i] for i in t); n = (b - a).cross(c - a); fn.append(n)
            for i in t: by[i].append(k)
        unit = [n.normalized() for n in fn]; limit = math.cos(math.radians(p.angle))
        for k, t in enumerate(p.f):
            if fn[k].length < 1e-10: continue
            for i in t:
                n = V((0, 0, 0))
                for q in by[i]:
                    if p.kind[q] == p.kind[k] and unit[q].dot(unit[k]) > limit: n += fn[q]
                n = n.normalized() if n.length > 1e-12 else unit[k]; key = (pi, i, p.kind[k], round(p.rnd[k], 3), round(n.x, 2), round(n.y, 2), round(n.z, 2))
                if key not in seen:
                    seen[key] = len(P); m = n.to_track_quat("Z", "Y").to_matrix(); o = p.v[i] + n * .012; dark = 0
                    for d in dirs:
                        h = tree.ray_cast(o, m @ d, reach)
                        # a convex stone cannot shade itself: such hits are only its own thin edges, they looked like cracks
                        if h[0] is not None and not (hasattr(p, "convex") and owner[h[2]] == pi): dark += 1 - (h[3] / reach) ** 1.5
                    ao = max(.04, 1 - dark / rays) * p.shade[i]; P.append(p.v[i][:]); N.append(n[:]); U.append(p.at[i] if hasattr(p, "at") else p.uv(p.v[i], n)); C.append((ao, p.wear[i], p.rnd[k], p.kind[k] / 10))
                I.append(seen[key])
    return [np.array(a, np.float32) for a in (P, N, U)] + [(np.clip(np.array(C), 0, 1) * 255 + .5).astype(np.uint8), np.array(I, np.uint16 if len(P) < 65536 else np.uint32)]


def write(nodes):
    blob, views, acc, meshes = b"", [], [], []
    def put(a, kind, comp, target):
        nonlocal blob
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target}); blob += a.tobytes(); blob += b"\0" * (-len(blob) % 4)
        e = {"bufferView": len(views) - 1, "componentType": comp, "count": len(a), "type": kind}
        if comp == 5121: e["normalized"] = True
        if kind == "VEC3": e.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(e); return len(acc) - 1
    for name, (p, n, u, c, i) in nodes.items():
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": put(p, "VEC3", 5126, 34962), "NORMAL": put(n, "VEC3", 5126, 34962), "TEXCOORD_0": put(u, "VEC2", 5126, 34962), "COLOR_0": put(c, "VEC4", 5121, 34962)}, "indices": put(i, "SCALAR", 5123 if i.dtype == np.uint16 else 5125, 34963)}]}); print(name, len(p), "points", len(i) // 3, "triangles", p.min(0).round(2), p.max(0).round(2))
    j = json.dumps({"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(meshes)))}], "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(meshes)], "meshes": meshes, "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}).encode(); j += b" " * (-len(j) % 4)
    with open(OUT, "wb") as f: f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(blob), 0x004E4942) + blob)


def kept(name):
    """a shape as it is in the file now"""
    b = open(OUT, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); d = b[28 + n:]; q = next(m for m in j["meshes"] if m["name"] == name)["primitives"][0]; out = []
    for k in [q["attributes"][a] for a in ("POSITION", "NORMAL", "TEXCOORD_0", "COLOR_0")] + [q["indices"]]:
        a = j["accessors"][k]; w = {"VEC3": 3, "VEC2": 2, "VEC4": 4, "SCALAR": 1}[a["type"]]; x = np.frombuffer(d, {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32}[a["componentType"]], a["count"] * w, j["bufferViews"][a["bufferView"]]["byteOffset"]); out.append(x.reshape(-1, w) if w > 1 else x)
    return out


# all of them, or only those named after "--" (the hull of a stone comes out a hair different every time): ... -P blender/cast_obiecte.py -- boulder giant
only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
make = {
    "boulder": lambda: bake(boulder(1.05, .98, 8, 34), reach=.35), "giant": lambda: bake(boulder(1.5, 1.55, 12, 40), reach=.5),
    "cart": lambda: bake(cart()), "wagon": lambda: bake(wagon()), "wheel": lambda: bake(wheel(), reach=.4), "log": lambda: bake(low_log(), reach=.35), "trunk": lambda: bake(hanging(), reach=.4),
    "pebble": lambda: bake([rock(0, 0, 0, 1, 7)], rays=8),
}
write({n: m() if not only or n in only else kept(n) for n, m in make.items()})
