"""The things to dodge on the way to the gate (src/punte/art/things.ts): the axle of a mill, two boulders of broken bridge masonry, the torn sail of a windmill on its ropes, a handcart and a wagon with sacks of flour, their wheel, a torch, splinters
-> public/models/joc/punte/lucruri.glb
    /opt/homebrew/bin/blender -b -P blender/punte_lucruri.py [-- log sail]      only those named, the others stay as they are in the file
The tools (Piece, solid, trunk, rope, wheel, bake, write) are in punte_unelte.py. Game axes; what looks at the hero is at -z.
COLOR_0 = occlusion, wear of the edge, chance of the piece, kind / 10; the paint is in src/punte/art/things-mat.ts."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE, "punte_unelte.py")).read(), "punte_unelte.py", "exec"))
exec(compile(open(os.path.join(HERE, "lemn.py")).read(), "lemn.py", "exec"))
OUT = os.path.join(HERE, "../public/models/joc/punte/lucruri.glb")
MORTAR, SACK, BRONZE, CLOTH = 6, 7, 8, 9   # 0..5 as in cast_obiecte: STONE BARK CUT TIMBER IRON ROPE
tau = math.tau


def of(p, kind, rnd=None):
    p.kind = [kind] * len(p.f)
    if rnd is not None: p.rnd = [rnd] * len(p.f)
    return p


def stud(at, out, r, kind=BRONZE): return of(dome(at, out, r), kind)


# ───────────────────────── the axle of a mill: an eight-sided timber, two cog wheels still on it, wide hoops at its ends, a pin each
def cog(x, r, w, high, teeth, turn=0):
    """a rim of bronze with fat worn teeth of wood wedged into it"""
    out = hoop(x, w, r, BRONZE, rivets=teeth, big=.040, thick=.060, seed=turn, lock=False); d = random.Random(teeth + x)
    for i in range(teeth): a = (i + .5) / teeth * tau + x + turn; h = high * d.uniform(.88, 1.0); out.append(beam(0, 0, 0, w * 1.45, h + .10, .125, axis=1, rz=d.uniform(-.05, .05), bev=.030, seed=.75 + .2 * d.random()).move(Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(a, 4, "X") @ Matrix.Translation((0, r + h / 2, 0))))
    return out


def axle():
    r = .285; out = hewn(r, 3.10, 8, 0, 3, cracks=[(-1.1, .5, .25, .034), (-2.3, -1.6, 2.1, .03), (.1, 1.2, 1.9, .03), (1.7, 2.45, 4.0, .034), (-.7, .9, 3.6, .034), (-1.0, .2, 5.3, .03)])
    for x in (-1.42, 1.42): out += cog(x, r, .125, .165, 9, x)
    for x, w in ((-2.72, .15), (2.72, .15)): out += hoop(x, w, r, BRONZE, rivets=7, big=.046, thick=.062, seed=x)
    for e in (-1, 1):   # the pin it turned on, in an iron collar with a cross
        out.append(turned([(e * 3.06, .15), (e * 3.17, .15), (e * 3.19, .125), (e * 3.19, .075), (e * 3.30, .068), (e * 3.30, .115), (e * 3.37, .115), (e * 3.38, .09), (e * 3.38, .0005)], 16, IRON, None, .6, 30))
        for q in range(2): out.append(beam(e * 3.12, 0, 0, .05, .46, .085, IRON, axis=1, bev=.012, seed=.4).move(Matrix.Rotation(q * math.pi / 2 + .3, 4, "X")))
    for a0, x in ((.39, -.35), (3.53, .55), (5.1, -2.1), (1.96, 2.15)):   # iron staples that hold its splits together
        m = Matrix.Rotation(a0, 4, "X"); out.append(beam(x, r + .012, 0, .09, .05, .24, IRON, bev=.016, seed=.7).move(m))
        for e in (-1, 1): out.append(stud(m @ V((x, r + .035, e * .085)), m.to_3x3() @ V((0, 1, 0)), .032, IRON))
    return out


# ───────────────────────── masonry of the bridge, broken out in one lump and rounded by its way
def lump(r, half, seed, stones):
    """big stones, each with a few flat faces and thick worn edges, held by pale mortar; some stand out, some are half gone"""
    d = random.Random(seed); E = lambda n: math.sqrt((half * n.x) ** 2 + (r * n.y) ** 2 + (r * n.z) ** 2); mid = around(stones, seed, .30)
    core = solid([(n, E(n) * .925) for n in around(70, seed + 2, .4)], .02, .22, 1, seed); core = of(rough(core, .03, .022, r, seed), MORTAR); core.angle = 60; out = [core]
    for i, c in enumerate(mid):
        push = d.uniform(.965, 1.0); own = (i * .618 + d.uniform(-.1, .1)) % 1; side = c.orthogonal().normalized(); up = c.cross(side); turn = d.uniform(0, tau); planes = [(c, E(c) * push)]
        for k in range(5): q = turn + k / 5 * tau + d.uniform(-.25, .25); n = (c + (side * math.cos(q) + up * math.sin(q)) * d.uniform(.34, .52)).normalized(); planes.append((n, E(n) * push * d.uniform(.955, .985)))
        for k in range(5): q = turn + .6 + k / 5 * tau; n = (c + (side * math.cos(q) + up * math.sin(q)) * d.uniform(.85, 1.1)).normalized(); planes.append((n, E(n) * push * .97))
        for j, o in enumerate(mid):
            if j != i and (o - c).length < 1.35: planes.append(((o - c).normalized(), -.046 * r))
        planes.append((-c, -.45 * r)); p = solid(planes, .030 * r, .40, 2, seed + i); p = rough(p, .016 * r, .007, 1, seed + i); p.rnd = [max(0, min(1, own))] * len(p.f); p.angle = 24; out.append(p)
    # crumbs of brick and mortar in the seams
    for i in range(stones): n = around(stones, seed + 9, .5)[i]; q = rock(0, 0, 0, .07 * r * d.uniform(.7, 1.3), seed + i); q.kind = [STONE] * len(q.f); q.rnd = [d.random()] * len(q.f); out.append(q.move(Matrix.Translation(n * E(n) * .93)))
    return out


# ───────────────────────── the sail: a thick spar below, a thin rail above, slats, torn cloth between them. y = 0 is its underside
def cloth(x0, x1, y0, y1, seed, tear, nx=16, ny=12):
    """thin and torn; it bellies away from the hero"""
    o = V((seed * 3.7, seed * 1.9, 0)); v, val, uv = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            a, b = i / nx, j / ny; x, y = x0 + (x1 - x0) * a, y0 + (y1 - y0) * b; belly = math.sin(a * math.pi) * math.sin(b * math.pi)
            v.append(V((x, y - .02 * math.sin(a * math.pi) * b, .10 * belly + .035 * noise.noise(V((x * 4, y * 5, seed)))))); uv.append((x, y))
            val.append(noise.noise(V((x * 1.9, y * 2.6, 0)) + o) + .45 * noise.noise(V((x * 7, y * 7, 3)) + o) + tear - .15 * belly)
    P, F, at = [], [], []
    def add(q, w): P.append(q); at.append(w); return len(P) - 1
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            for t in ((a, a + 1, a + nx + 2), (a, a + nx + 2, a + nx + 1)):
                poly = []
                for s in range(3):
                    p, q = t[s], t[(s + 1) % 3]
                    if val[p] > 0: poly.append((v[p], uv[p]))
                    if (val[p] > 0) != (val[q] > 0): k = val[p] / (val[p] - val[q]); poly.append((v[p].lerp(v[q], k), (uv[p][0] + (uv[q][0] - uv[p][0]) * k, uv[p][1] + (uv[q][1] - uv[p][1]) * k)))
                if len(poly) < 3: continue
                for side in (0, .022):
                    ids = [add(q + V((0, 0, side)), w) for q, w in poly]
                    for s in range(1, len(ids) - 1): F.append([ids[0], ids[s + 1], ids[s]] if side == 0 else [ids[0], ids[s], ids[s + 1]])
    # one point for every place, so that the light runs smoothly over it
    key, new, V2, A2 = {}, [], [], []
    for q, w in zip(P, at):
        k = (round(q.x, 4), round(q.y, 4), round(q.z, 4))
        if k not in key: key[k] = len(V2); V2.append(q); A2.append(w)
        new.append(key[k])
    F = [[new[i] for i in t] for t in F]; F = [t for t in F if len(set(t)) == 3]
    p = Piece(V2, F, CLOTH, None, None, (seed * .37) % 1, 70); p.at = A2; return p


def clamp_on(x, y, w, h, dp):
    out = [beam(x, y, 0, w, h, dp, BRONZE, bev=.022, seed=.5)]
    for e in (-1, 1):
        for q in (-1, 1): out.append(stud((x + e * w * .27, y + q * h * .24, -dp / 2 - .002), (0, 0, -1), .034))
    return out


def sail():
    out = []; H = .84; y = .16
    out += [p.move(Matrix.Translation((-.05, y, 0))) for p in hewn(.172, 3.35, 6, 0, 5, cracks=[(-1.6, -.1, 4.5, .026), (.8, 2.1, 4.9, .026), (-2.9, -2.1, 4.7, .022)], rows=72, crook=.012, flat=.94)]; out.append(beam(.12, H, .0, 6.2, .14, .13, bev=.028, seed=.31, long=.5))
    slats = (-2.95, -1.8, -.62, .58, 1.78, 2.95)
    for i, x in enumerate(slats): out.append(beam(x, (H + y) / 2 + .03, -.015, .125, H - y + .27, .11, axis=1, rz=(-.05, .02, -.02, .03, -.015, .06)[i], bev=.02, seed=i * .17 + .1))
    tears = (.10, .42, .16, .40, .05)
    for i, t in enumerate(tears): out.append(cloth(slats[i] + .02, slats[i + 1] - .02, y + .14, H - .02, i * 2 + 3, t))
    for x in (-2.95, -.62, 1.78): out += clamp_on(x, y, .25, .37, .33)
    for x in (-1.8, .58, 2.95): out += clamp_on(x, H, .19, .19, .17)
    d = random.Random(4)   # the end that broke off the hub: long pale splinters
    for i in range(9): h = d.uniform(-.10, .10); q = d.uniform(-.09, .09); L = d.uniform(.18, .46); out.append(of(beam(3.27 + L / 2, y + h, q, L, .055, .055, rz=d.uniform(-.12, .12), ry=d.uniform(-.12, .12), bev=.02, seed=d.random()), CUT))
    for e in (-1, 1):
        out += lashing(e, 2.35, .185, .078, (e * 5.6, 11, 0), y=y + .005, seed=e + 5)
    return out


# ───────────────────────── sacks of flour
def sack(x, y, z, long, thick, high, seed, ry=0, rz=0, rx=0, flour=False):
    """lies along x, tied at its +x end; heavy: flat below, creased towards the knot"""
    d = random.Random(seed); n, rows = 26, 18; v, f, wear, shade, at = [], [], [], [], []; o = V((seed * 2.1, seed * 5.3, 1))
    prof = [(-1, .0), (-.99, .30), (-.95, .56), (-.86, .78), (-.72, .92), (-.5, 1), (-.25, 1.03), (0, 1.03), (.25, 1.0), (.45, .94), (.62, .82), (.74, .64), (.82, .44), (.87, .27), (.90, .22), (.94, .25), (1.02, .38), (1.09, .46), (1.07, .30)]
    for l, (u, g) in enumerate(prof):
        for i in range(n):
            a = i / n * tau; c, s = math.cos(a), math.sin(a); q = abs(c) ** 2.6 + abs(s) ** 2.6; k = g / q ** (1 / 2.6) if .3 < g and u < .7 else g; pleat = clamp((u - .35) / .5); fold = math.sin(a * 9 + seed) * .07 * pleat * (1 if u < .95 else 2)
            p = V((u * long, c * k * high * (1 + fold), s * k * thick * (1 + fold))); p.y = max(p.y, -high * .82) if u < .8 else p.y
            w = noise.noise(V((u * 1.6, c * 1.2, s * 1.2)) + o); p += p.normalized() * .055 * w * (1 if u < .8 else .2); p.y -= .10 * high * max(0, u - .6)
            v.append(p); wear.append(clamp(.5 + .5 * math.sin(a * 9 + seed)) * pleat); shade.append(1 - .35 * pleat * (.5 - .5 * math.sin(a * 9 + seed))); at.append((u, i / n))
    for l in range(len(prof) - 1):
        for i in range(n): a, b, c, e = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, b, c], [a, c, e]]
    p = Piece(v, f, SACK, None, wear, .99 if flour else d.random() * .9, 75, shade); p.at = at; out = [p]
    ring = [V((.90 * long + .012 * (k % 2), math.cos(k / 40 * 2 * tau) * high * .27, math.sin(k / 40 * 2 * tau) * thick * .27)) - V((0, .03 * high, 0)) for k in range(41)]; out.append(rope(ring, .022, step=.05))
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(rx, 4, "X"); return [q.move(m) for q in out]


def clamp(x): return max(0, min(1, x))


def spill(x, y, z, r, h, seed):
    """flour that has run out: a soft white heap"""
    n = 18; rows = [(1, 0), (.86, .10), (.62, .42), (.36, .78), (.14, .97), (0.001, 1)]; v = []; f = []
    for g, q in rows: v += [V((x + math.cos(i / n * tau) * r * g * (1 + .12 * math.sin(i * 1.9 + seed)), y + h * q, z + math.sin(i / n * tau) * r * g * (1 + .1 * math.cos(i * 1.3 + seed)))) for i in range(n)]
    for l in range(len(rows) - 1):
        for i in range(n): a, b, c, d = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, c, b], [a, d, c]]
    p = Piece(v, f, SACK, None, None, .99, 80); p.at = [(0, 0)] * len(v); return p


def cart_of_flour():
    out = []; d = random.Random(3)
    for i in range(6): out.append(beam(0, .60, -.62 + i * .22, 1.26, .085, .205, bev=.022))
    for l, h in enumerate((.735, .925)):
        out.append(beam(0, h, .62, 1.32, .175, .08, rx=.1, seed=.2 + l * .3, bev=.024)); out.append(beam(0, h, -.76, 1.40, .175, .085, rx=-.12, rz=d.uniform(-.012, .012), seed=.35 + l * .2, bev=.024))
        for e in (-1, 1): out.append(beam(e * .645, h, -.06, .07, .175, 1.34, axis=2, seed=.5 + e * .2 + l * .1, bev=.022))
    for e in (-1, 1):   # corner posts, bronze straps over the front board
        out.append(beam(e * .66, .84, -.80, .12, .52, .11, axis=1, seed=.7 + e * .1, bev=.026)); out.append(beam(e * .30, .83, -.822, .11, .42, .03, BRONZE, rx=-.12, axis=1, bev=.010))
        for q in (-.13, .13): out.append(stud((e * .30, .83 + q, -.838 - q * .12), (0, 0, -1), .032))
    out.append(beam(0, .68, 0, 1.46, .13, .14, seed=.3))
    # they lie across and along, never two alike side by side, none upright in the middle: that made a figure of it
    for a in ((.02, 1.10, -.42, .62, .33, .27, 1, .10, .02), (-.05, 1.10, .22, .60, .34, .27, 2, 3.25, -.03), (-.16, 1.50, -.24, .60, .36, .28, 3, 2.75, .06), (.34, 1.46, .16, .50, .32, .26, 4, .55, .10), (-.10, 1.86, .02, .50, .33, .25, 5, .35, -.08)): out += sack(*a)
    out.append(spill(.36, 1.02, -.62, .24, .20, 2)); return out


def wagon_of_flour():
    out = tub(1.42, .50, .80, (-1.38, -.47, .47, 1.38))
    for p in out:
        if p.kind[0] == IRON: of(p, BRONZE)
    for e in (-1, 1):
        out.append(beam(e * .95, .70, 0, .13, .12, 1.5, axis=2, seed=.4)); out.append(beam(e * 1.72, .80, -.1, .46, .12, .12, rz=e * .13, seed=.7))
        for z in (-.3, .3): out.append(beam(e * .55, .70, z, 1.0, .11, .10, seed=.5 + z))
    for a in ((-.98, 1.36, -.16, .58, .40, .30, 11, .08, .04), (.10, 1.36, -.20, .60, .40, .30, 12, 3.05, .02), (1.08, 1.36, -.14, .52, .40, .30, 13, .15, -.04), (-.52, 1.40, .25, .6, .36, .28, 14, 3.3, 0), (.66, 1.40, .25, .6, .36, .28, 15, .1, 0),
              (-.62, 1.86, -.02, .62, .40, .30, 16, 3.0, -.05), (.52, 1.86, .0, .60, .42, .30, 17, .22, .05), (-.02, 2.28, .02, .54, .36, .26, 18, 2.9, .07)): out += sack(*a)
    out.append(spill(1.02, 1.32, -.40, .30, .22, 5)); return out


def bronze_wheel():
    out = wheel()
    for p in out[-2:]: of(p, BRONZE)
    return out


# ───────────────────────── the torch: y up, held in the middle
def torch():
    out = [turned([(-.52, .0005), (-.52, .050), (-.49, .062), (-.1, .052), (.26, .062), (.30, .0005)], 12, TIMBER, None, .5, 40).move(Matrix.Rotation(math.pi / 2, 4, "Z"))]
    up = Matrix.Rotation(math.pi / 2, 4, "Z")
    out.append(rope([V((math.cos(k / 14 * tau) * .062, -.40 + k * .0021, math.sin(k / 14 * tau) * .062)) for k in range(120)], .021, step=.05))
    for h, r, w in ((.27, .105, .035), (.60, .20, .035)): out.append(turned([(h - w, r - .03), (h - w, r + .010), (h - w * .6, r + .028), (h + w * .6, r + .028), (h + w, r + .010), (h + w, r - .03)], 20, BRONZE, None, .5, 26).move(up))
    for i in range(6): a = i / 6 * tau; q = V((math.cos(a), 0, math.sin(a))); out.append(beam(0, 0, 0, .05, .40, .030, BRONZE, axis=1, bev=.010).move(Matrix.Translation(q * .165 + V((0, .435, 0))) @ Matrix.Rotation(-a + math.pi / 2, 4, "Y") @ Matrix.Rotation(.26, 4, "X"))); out.append(stud(q * .232 + V((0, .60, 0)), q, .026))
    ball = turned([(.26, .0005), (.27, .08), (.36, .125), (.50, .155), (.62, .14), (.70, .08), (.73, .0005)], 14, CLOTH, None, .02, 70).move(up); out.append(rough(ball, .02, .012, 1, 3)); return out


def sliver(): return [of(beam(0, 0, 0, 1, .30, .22, bev=.08, seed=.4).move(Matrix.Rotation(.2, 4, "Z")), CUT)]


only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
make = {
    "log": lambda: bake(axle(), reach=.35), "boulder": lambda: bake(lump(1.08, 1.0, 8, 17), 28, .3), "giant": lambda: bake(lump(1.56, 1.58, 5, 24), 24, .4), "sail": lambda: bake(sail(), 28, .4),
    "cart": lambda: bake(cart_of_flour(), 28), "wagon": lambda: bake(wagon_of_flour(), 24), "wheel": lambda: bake(bronze_wheel(), 28, .4), "torch": lambda: bake(torch(), 28, .2), "sliver": lambda: bake(sliver(), 8),
}
write({n: m() if not only or n in only else kept(n) for n, m in make.items()})
