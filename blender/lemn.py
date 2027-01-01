"""Wood with a character for the things on the roads: read by cast_obiecte.py and punte_lucruri.py after their own tools (Piece, turned, outward, rope, dome, rough ...). Runs nothing by itself.
  bole      a trunk: thick plates of bark laid like shingles, plates torn off with pale wood under them, eyes of knots, cracks; its ends sawn (year rings, split rim) or broken off in long splinters
  hewn      a timber with flat sides cut with the adze: scooped faces, chipped corners, long splits
  stub      the rest of a branch, broken off slantwise;  hoop = a hammered band with rivets and a lock;  lashing = a rope round the trunk, a fat knot, frayed ends"""
WOOD = 7   # peeled wood where the paint has it (cast/heavy-mat.ts); punte passes its own
TAU = math.tau


def ease(x, a=0., b=1.): x = max(0., min(1., (x - a) / (b - a))); return x * x * (3 - 2 * x)
def wrap(a): return (a + math.pi) % TAU - math.pi
def hum(x, y=0., z=0.): return noise.noise(V((x, y, z)))


def crack(cracks, x, a, r):
    """0..1: how deep in one of the splits (from, to, angle, half width)"""
    k = 0.
    for i, (x0, x1, a0, w) in enumerate(cracks):
        if x0 < x < x1: u = (x - x0) / (x1 - x0); k = max(k, 1 - ease(abs(wrap(a - a0 - .20 * hum(x * 2.3, i * 7.1) - .05 * hum(x * 9, i * 3.3))) * r / (w * math.sin(u * math.pi) ** .6 + 1e-4), .25, 1.))
    return k


def skin_of(v, f, kinds, look, wear, shade, at, y, angle=44):
    p = Piece(v, f, kinds, None, wear, look, angle, shade); p.at = at; return outward(p, y)


def ends_of(rim, e, x0, y, seed, long, broken, cut):
    """rim = (angle, radius, x) of the last ring. Sawn: a pale face with a few deep splits. Broken: a crown of long splinters round a deep heart"""
    n, d = len(rim), random.Random(seed * 7 + (e > 0)); out = []; q, t, at = [], [], []
    if broken:
        jag = []; i = 0
        while i < n: w = d.choice((3, 4, 5, 6)); top = d.uniform(.30, 1.); jag += [top * (1 - abs((k + .5) / w * 2 - 1)) ** .75 for k in range(w)]; i += w
        jag = jag[:n]; inner = [jag[(i * 2 + 7) % n] for i in range(n)]
        rings = [[(x, g) for _, g, x in rim], [(x0 + e * (long * .55 * jag[i] + .01), g * .97) for i, (_, g, _) in enumerate(rim)], [(x0 + e * (long * jag[i] + .012), g * .86) for i, (_, g, _) in enumerate(rim)], [(x0 + e * long * .10, g * .66) for _, g, _ in rim], [(x0 + e * long * .75 * inner[i], g * .46) for i, (_, g, _) in enumerate(rim)], [(x0 + e * long * .1, g * .22) for _, g, _ in rim]]; heart = x0 + e * long * .3
    else:
        split = [d.uniform(0, TAU) for _ in range(4)]; dent = [max(ease(.16 - abs(wrap(a - s)), 0, .16) for s in split) for a, _, _ in rim]
        rings = [[(x, g) for _, g, x in rim]] + [[(x0 + e * dx, g * k * (1 - .13 * dent[i] * (k > .6))) for i, (_, g, _) in enumerate(rim)] for dx, k in ((.004, .93), (long * .8, .90), (long, .82))] + [[(x0 + e * (long - .05 * dent[i] * k), g * k) for i, (_, g, _) in enumerate(rim)] for k in (.55, .25)]; heart = x0 + e * long
    for ring in rings:
        for i, (x, g) in enumerate(ring): a = rim[i][0]; q.append((x, y + math.cos(a) * g, math.sin(a) * g)); at.append((math.cos(a) * g, math.sin(a) * g))
    q.append((heart, y, 0)); at.append((0, 0))
    for l in range(len(rings) - 1):
        for i in range(n): a, b, c, g = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; t += [[a, b, c], [a, c, g]]
    l = (len(rings) - 1) * n; t += [[l + i, l + (i + 1) % n, len(q) - 1] for i in range(n)]
    p = Piece(q, t, cut, None, None, .5, 34 if broken else 26); p.at = at
    a, b, c = (p.v[i] for i in t[n]); m = (a + b + c) / 3
    if (b - a).cross(c - a).dot(V((0, m.y - y, m.z)) + V((e * (.0 if broken else .02), 0, 0))) < 0: p.f = [[i, k, j] for i, j, k in p.f]
    return p


def stub(kx, ka, ks, high, r, y=0, lean=.35, bark=BARK, cut=CUT, seed=0):
    """a collar of bark, a neck that leans, a face broken off slantwise"""
    n, d = 16, random.Random(seed + kx); rows = [(-.10, 1.45), (.02, 1.25), (high * .35, .92), (high * .8, .80), (high, .84), (high + .004, .70), (high - .012, .30)]; v, wear, shade = [], [], []
    for h, k in rows:
        for i in range(n): a = i / n * TAU; w = ks * k * (1 + .10 * math.sin(i * 2.7 + seed) * (k > .75)); s = h + (math.cos(a) * .30 * ks * (h > high * .7)); v.append(V((math.cos(a) * w + lean * max(0, h), s, math.sin(a) * w))); wear.append(.35 + .6 * (i % 3 != 0)); shade.append(.75 + .25 * (i % 3 != 0))
    v.append(V((lean * high, high - .012, 0))); wear.append(1); shade.append(1); f, kinds = [], []
    for l in range(len(rows) - 1):
        for i in range(n): a, b, c, g = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, c, b], [a, g, c]]; kinds += [cut if l >= 4 else bark] * 2
    l = (len(rows) - 1) * n; f += [[l + i, len(v) - 1, l + (i + 1) % n] for i in range(n)]; kinds += [cut] * n
    p = Piece(v, f, kinds, None, wear, .4 + .3 * d.random(), 50, shade); p.at = [((q.x - lean * high) * .9, q.z * .9) if i >= 4 * n else (q.y, math.atan2(q.z, q.x) * ks) for i, q in enumerate(v)]
    return p.move(Matrix.Translation((kx, y, 0)) @ Matrix.Rotation(ka, 4, "X") @ Matrix.Translation((0, r * .93, 0)))


def bole(r, half, y=0, seed=0, eyes=(), stubs=(), bare=lambda x, a, dice: False, cracks=(), broken=False, long=.95, sides=7, rows=92, n=56, end=.12, crook=.02, wood=WOOD):
    """`bare(x, angle, dice)`: this plate of bark is gone; eyes = knots (x, angle, size); stubs = (x, angle, size, height, lean)"""
    dice = random.Random(seed * 13 + 1); inner = half - end; cells = []
    for j in range(sides):
        for k in range(-1, int(2 * half / long) + 2): x = -half + (k + .5 * (j % 2) + dice.uniform(-.24, .24)) * long; a = (j + .5 + dice.uniform(-.20, .20)) / sides * TAU; cells.append((x, a, bare(x, a, dice), dice.random(), dice.uniform(-1, 1)))
    def cell(x, a):
        X, A = x + .10 * hum(x * 3.1, a * 2.2, seed) + .03 * hum(x * 11, a * 7, seed), a + .16 * hum(x * 2.6, a * 1.7, seed + 9) + .05 * hum(x * 9, a * 8, seed + 3); one = two = 9e9; who = None
        for c in cells:
            dx = (X - c[0]) / long
            if abs(dx) > 1.6: continue
            d = math.hypot(dx, wrap(A - c[1]) * sides / TAU)
            if d < one: one, two, who = d, one, c
            elif d < two: two = d
        return who, two - one
    v, f, wear, shade, at, kinds, look, rim = [], [], [], [], [], [], [], {}
    for l in range(rows + 1):
        X = -inner + 2 * inner * l / rows
        for i in range(n):
            a = i / n * TAU; x = X + (.05 * hum(a * 3, l and 5, seed) * (1 if l else -1) if l in (0, rows) else 0); c, edge = cell(x, a); swell = 1 + .050 * hum(x * .9, seed * 3.3) + .035 * hum(x * 2.1, math.cos(a), math.sin(a) + seed)
            if c[2]: h = .72 + .28 * ease(edge, 0, .4); g = .905 + .010 * hum(x * 1.2, a * 5, seed); dark = 1.   # wood
            else: h = ease(edge, .01, .20); g = .885 + (.105 + .035 * c[3] + .055 * c[4] * (x - c[0]) / long) * h; dark = .50 + .50 * h
            k = crack(cracks, x, a, r); g -= .16 * k; h *= 1 - k; dark *= 1 - .75 * k; g *= r * swell
            for kx, ka, ks in eyes: d = math.hypot((x - kx) * .75, wrap(a - ka) * r) / ks; g += ks * (.34 * math.exp(-(d - 1.05) ** 2 * 9) - .10 * math.exp(-d * d * 4)); dark *= 1 - .35 * math.exp(-(d - .68) ** 2 * 40)
            for s in stubs: d = math.hypot((x - s[0]) * .7, wrap(a - s[1]) * r) / s[2]; g += s[2] * .28 * math.exp(-d * d * .8)
            v.append((x, y + math.cos(a) * g, math.sin(a) * g)); wear.append(h); shade.append(dark); at.append((x, (a if i or True else 0) * r))
            if l in (0, rows): rim.setdefault(l, []).append((a, g, x))
    for l in range(rows):
        for i in range(n):
            a, b, c, g = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, b, c], [a, c, g]]; x, w = -inner + 2 * inner * (l + .5) / rows, (i + .5) / n * TAU; q = cell(x, w)[0]; kinds += [wood if q[2] else BARK] * 2; look += [q[3]] * 2
    out = [skin_of(v, f, kinds, look, wear, shade, at, y)] + [ends_of(rim[l], e, e * (inner if not broken else inner - .02), y, seed, end if not broken else end + .16, broken, CUT) for l, e in ((0, -1), (rows, 1))]
    for i, (kx, ka, ks) in enumerate(eyes):   # the pale eye of a knot, sawn off flat
        q = turned([(r * .86, ks * .70), (r * .985, ks * .62), (r * .995, ks * .54), (r * .985, ks * .2), (r * .985, .0005)], 14, CUT, lambda p, q: (p.y * 1.15, p.z * 1.15), .5, 50); out.append(q.move(Matrix.Translation((kx, y, 0)) @ Matrix.Rotation(ka, 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Z")))
    out += [stub(*s[:4], r, y, s[4], seed=i) for i, s in enumerate(stubs)]
    return bent(out, crook, seed)


def bent(out, crook, seed):
    """nothing that grew is straight"""
    for p in out: p.v = [V((q.x, q.y + crook * math.sin(q.x * 1.15 + seed), q.z + crook * math.sin(q.x * .9 + seed * 2.1))) for q in p.v]
    return out


def hewn(r, half, sides=8, y=0, seed=0, cracks=(), rows=84, end=.05, crook=.012, kind=TIMBER, cut=CUT, flat=1.):
    """`flat` < 1: lower than it is deep"""
    per = 7; n = sides * per; v, f, wear, shade, at, look, rim = [], [], [], [], [], [], {}; inner = half - end; dice = random.Random(seed); own = [dice.random() for _ in range(sides)]; step = TAU / sides
    for l in range(rows + 1):
        x = -inner + 2 * inner * l / rows
        for i in range(n):
            j, q = i // per, i % per; a = (j + (0, .07, .25, .5, .75, .93, 1.)[q] * .999) * step; m = a - (j + .5) * step; corner = ease(abs(m) / (step / 2), .80, .98); g = r * math.cos(step / 2) / math.cos(m)
            scoop = abs(math.sin((x * 2.3 + own[j] * 7 + .3 * hum(x * 2, j)) * math.pi)) ** .5; chip = ease(hum(x * 4.2, j * 3 + (m > 0) * 3 + seed), .18, .42) * corner; g *= 1 - .040 * (1 - scoop) * (1 - corner) - .045 * corner - .11 * chip + .030 * hum(x * 1.1, j * 5.5, seed); k = crack(cracks, x, a, r); g -= .20 * r * k * 1.4
            v.append((x, y + math.cos(a) * g * flat, math.sin(a) * g)); wear.append((.15 + .85 * corner) * (1 - k)); shade.append((1 - .8 * k) * (.86 + .14 * scoop)); at.append((x + own[j] * 9, a * r + own[j] * 3))
            if l in (0, rows): rim.setdefault(l, []).append((a, g, x))
    for l in range(rows):
        for i in range(n): a, b, c, g = l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i; f += [[a, b, c], [a, c, g]]; look += [own[i // per]] * 2
    return bent([skin_of(v, f, kind, look, wear, shade, at, y, 30)] + [ends_of(rim[l], e, e * inner, y, seed, end, False, cut) for l, e in ((0, -1), (rows, 1))], crook, seed)


def hoop(x, w, r, kind=IRON, y=0, rivets=6, big=.036, thick=.045, seed=0, lock=True):
    """a hammered band: raised lips, dents, thick rivets, a lock where its ends meet"""
    p = turned([(x - w, r * .88), (x - w, r + thick * .75), (x - w * .84, r + thick), (x - w * .62, r + thick * .96), (x - w * .52, r + thick * .60), (x + w * .52, r + thick * .60), (x + w * .62, r + thick * .96), (x + w * .84, r + thick), (x + w, r + thick * .75), (x + w, r * .88)], 32, kind, None, .5, 32, y); o = seed * 3.1
    p.v = [V((q.x + .012 * hum(q.y * 7, q.z * 7, o), y + (q.y - y) * (1 + .035 * hum(q.x * 9, q.y * 6, q.z * 6 + o)), q.z * (1 + .035 * hum(q.x * 9, q.y * 6, q.z * 6 + o)))) for q in p.v]
    p.wear = [1. if abs(abs(q.x - x) / w - .76) < .2 and math.hypot(q.y - y, q.z) > r + thick * .7 else .25 for q in p.v]; out = [p]
    for i in range(rivets):
        a = i / rivets * TAU + x + seed; d = dome((x, y + math.cos(a) * (r + thick * .55), math.sin(a) * (r + thick * .55)), (0, math.cos(a), math.sin(a)), big); d.kind = [kind] * len(d.f); out.append(d)
    if lock:
        for s in (-1, 1): out.append(beam(x, r + thick * 1.1 + y, s * .055, w * 1.5, thick * 2.1, .045, kind, bev=.012, seed=.5).move(Matrix.Translation((0, y, 0)) @ Matrix.Rotation(seed * 2.3 + x, 4, "X") @ Matrix.Translation((0, -y, 0))))
    return out


def fray(at, go, n, long, t, seed=0):
    """loose fibres at the end of a rope: thin, bent, each its own way"""
    d = random.Random(seed); go = V(go).normalized(); out = []
    for i in range(n):
        side = V((d.uniform(-1, 1), d.uniform(-1, 1), d.uniform(-1, 1))); L = long * d.uniform(.6, 1.15); path = [V(at) + go * L * u + side * L * .42 * u * u + V((0, -.30 * L * u * u, 0)) for u in (0, .33, .66, 1)]; v, f, wear, uv = [], [], [], []
        for k, p in enumerate(path):
            w = (path[min(k + 1, 3)] - path[max(k - 1, 0)]).normalized(); s = w.orthogonal().normalized(); u = w.cross(s); g = t * (1, .85, .55, .08)[k]
            for q in range(4): v.append(p + (s * math.cos(q * TAU / 4) + u * math.sin(q * TAU / 4)) * g); wear.append(.75 + .25 * (k > 1)); uv.append((k * 2, q))
        for k in range(3):
            for q in range(4): a, b, c, e = k * 4 + q, k * 4 + (q + 1) % 4, k * 4 + 4 + (q + 1) % 4, k * 4 + 4 + q; f += [[a, b, c], [a, c, e]]
        p = Piece(v, f, ROPE, None, wear, .5, 180); p.at = uv; out.append(p)
    return out


def lashing(e, x, r, t, to, y=None, turns=4, seed=0):
    """turns that lie unevenly, one over the others, a fat round knot on top, two frayed ends, then up and out"""
    y = r if y is None else y; R = r * 1.02 + t * .60; k1 = 36 * turns; path = []
    for k in range(k1 + 1):
        u = k / k1; a = u * turns * TAU; path.append((e * x + (u - .5) * turns * t * 1.72 + .035 * math.sin(a * 1.0 + seed), y + math.cos(a) * (R + .012 * math.sin(a * 2 + seed)), math.sin(a) * R))
    over = [(e * x + (u - .5) * turns * t * 1.5, y + math.cos(a) * (R + t * 1.45), math.sin(a) * (R + t * 1.45)) for u, a in ((k / 22, .95 - k / 22 * 3.1) for k in range(23))]
    top = V((e * x, y + r + t * 1.7, 0)); go = (V(to) - top).normalized(); s = go.orthogonal().normalized(); u = go.cross(s); c = top + go * t * 1.3
    knot = [c + go * (k / 48 - .5) * t * 4.0 + (s * math.cos(k / 48 * 3 * TAU) + u * math.sin(k / 48 * 3 * TAU)) * t * (1.05 + .55 * math.sin(k / 48 * math.pi)) for k in range(49)]
    a = [knot[0], knot[0] + V((-e * .14, .02, -.12)), knot[0] + V((-e * .25, -.10, -.17)), knot[0] + V((-e * .29, -.24, -.16))]; b = [knot[-1], knot[-1] + V((e * .13, 0, -.10)), knot[-1] + V((e * .24, -.12, -.15)), knot[-1] + V((e * .27, -.27, -.15))]
    out = [rope(path, t, step=.085), rope(over, t * .95, step=.08), rope(knot, t * .98, step=.075), rope(a, t * .8, step=.06), rope(b, t * .8, step=.06), rope([top - go * .05, V(to)], t, step=.13)]
    for q in (a, b): out += fray(q[-1], q[-1] - q[-2], 9, .17, t * .22, seed + 3)
    for i in range(5): h = .5 + i * .55; out += fray(top + go * h + s * t * .8 * (-1) ** i, s * (-1) ** i + go * .8, 2, .11, t * .10, seed + i)   # fibres that have sprung out of it
    return out
