"""The gorge of the waterfall, its wheels and the city on top (src/cascada/art/world.ts, things.ts) -> public/models/joc/cascada/{gorge,things,top}.glb
    /opt/homebrew/bin/blender -b -P blender/cascada_kit.py [-- gorge|things|top]
Axes as in kit.py; the water stands at z = -1, its face looks along +z, the way is free for |x| < 5.
gorge   cliff0..3: a piece of the RIGHT cliff, 20 high, from y = 0; the left one is its mirror image. 0, 1 rock; 2 rock with a ledge, palm and a small house; 3 stones of the city: pillars, an arch, a spout
things  wheel, panels (radius 1 with its paddles, axle along z), log (along x, 2.5 long), pot, split0 (1.2 x 15) split1 (1.5 x 5.5): rocks that part the water, from y = 0
top     terrace (its floor at y = 0, its middle at the origin), frame (the walls beside the last fall, from y = 0), city (far)"""
import builtins, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_open = builtins.open          # kit.py reads a file that has moved
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if "frame.ts" in str(f) else f, *a, **k)
from kit import *
builtins.open = _open
WHAT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else ""
WALL, ROOF, ROCK, GRASS = "#D6D2D0", "#DD6A34", "#7C7484", "#5C9C3C"
STONE, DARK, GOLD, GLASS = "#8F8A98", "#46414F", "#D99A3C", "#7FE8F6"
H = 20


def rockface(seed, bulge=1.0, y0=-.6, y1=H + .6, near=5.0, notch=None):
    """Cliff out of big blocks: rows of faceted boulders, each its own turn and size, nearer ones lower and in front"""
    q, out = random.Random(seed), []
    y = y0
    while y < y1:
        h = q.uniform(2.6, 4.6)
        if notch and notch[0] < y + h / 2 < notch[1]:
            y += h * .8; continue
        for k in range(3):
            r = q.uniform(1.5, 2.3) * (1 + .15 * k); x = near + r * .92 + k * 1.9 + q.uniform(-.1, .3); z = (-.4 + 1.5 * k * .9 + q.uniform(-.5, .5)) * bulge
            out.append(block(x, y + q.uniform(-.5, .5), z, r, h * q.uniform(1.0, 1.35), q))
        y += h * .82
    return out


def block(x, y, z, r, h, q, col=ROCK, n=None):
    n = n or q.choice((5, 6, 6, 7)); tw = q.uniform(0, 6); k = [q.uniform(.84, 1.14) for _ in range(n)]; tilt = (q.uniform(-.16, .16), q.uniform(-.12, .12))
    rows = []
    for t, w in ((0, .72), (.12, .98), (.55, 1.04), (.86, .96), (1, .66)):
        rows.append([V((x + math.cos(a) * r * w * k[i] + tilt[0] * h * t, y + h * t + (q.uniform(-.12, .12) if 0 < t < 1 else 0), z + math.sin(a) * r * w * k[i] + tilt[1] * h * t)) for i, a in ((i, tw - 2 * PI * i / n) for i in range(n))])
    base = q.uniform(.82, 1.12); s = [q.uniform(.86, 1.12) for _ in range(n * 5)]
    warm = mix(col, "#8A7768", q.uniform(0, .5))
    return loft(rows).solid(lambda a, b, p: shade(warm, base * s[(a % 5) * n + b % n] * (1.12 if a == 3 or a >= 4 else .7 if a <= 0 else 1)))


def turf(x, y, z, r, seed, d=.8):
    q = random.Random(seed); n = 9; k = [q.uniform(.85, 1.15) for _ in range(n)]
    rows = [[V((x + math.cos(-2 * PI * i / n) * r * w * k[i], y + h - (q.uniform(0, .45) if j == 0 else 0), z + math.sin(-2 * PI * i / n) * r * d * w * k[i])) for i in range(n)] for j, (w, h) in enumerate(((1.0, -.42), (1.07, -.06), (.78, .2)))]
    out = [loft(rows).solid(lambda a, b, p: shade(GRASS, 1.12 if a > 0 else .78))]
    for _ in range(7):       # tufts at the rim
        a = q.uniform(0, 6.28); o = V((x + math.cos(a) * r * .8, y + .1, z + math.sin(a) * r * d * .8))
        out.append(horn([o, o + V((q.uniform(-.1, .1), .3, .05)), o + V((q.uniform(-.25, .25), .5, .15))], [.08, .06, 0], shade(GRASS, q.uniform(.8, 1.3)), seg=3))
    return out


def bush(x, y, z, r, seed):
    q = random.Random(seed)
    return [dome((x + q.uniform(-1, 1) * r, y + r * .3, z + q.uniform(-.5, .5) * r), r * q.uniform(.6, 1), 7, 4, -20).solid(lambda a, b, p, c=q.uniform(.75, 1.15): shade(GRASS, c * (.8 + .15 * a))) for _ in range(4)]


def vine(x, y, z, l, seed):
    return []  # thin things only flicker on the fall; the ledges are green enough
    q = random.Random(seed); out = []; l *= .5
    p = [(x + q.uniform(-.12, .12), y - l * t, z + .1 * math.sin(t * 5)) for t in (0, .35, .7, 1)]
    out.append(tube(p, .03, shade(GRASS, .6), "paint", 5, 6))
    for i in range(int(l * 6)):
        t = (i + .5) / (l * 6); o = V((x, y - l * t, z + .08)); s = 1 if i % 2 else -1
        out.append(plate([(0, 0), (.16, .1), (.3, 0), (.16, -.12)], o, (0, .2, 1), .03, shade(GRASS, q.uniform(.8, 1.25)), .01, up=(s * .8, -.5, 0)))
    return out


def tower(x, y, z, r, h, windows=3, dome_h=.55, n=12):
    body = lathe((x, y, z), Y, [(r * 1.12, -.6), (r * 1.12, h * .1), (r, h * .14), (r * .96, h * .78), (r * 1.2, h * .86), (r * 1.2, h * .96), (r * 1.02, h), (r * .98, h)], n, False)
    top = lathe((x, y + h, z), Y, [(r * 1.02, 0)] + [(r * math.cos(a), r * dome_h * math.sin(a)) for a in (.12, .5, .9, 1.25)] + [(r * .18, r * dome_h), (r * .18, r * dome_h + r * .16), (0, r * dome_h + r * .24)], n, False)
    out = [body.solid(lambda a, b, p: shade(WALL, (.8, .9, 1, .74, .97, .9, 1)[a] * (1 if b % 2 else .94))), top.solid(lambda a, b, p: shade(ROOF, .9 if b % 2 else 1.08) if a < 4 else GOLD), cyl((x, y + h + r * dome_h, z), (x, y + h + r * (dome_h + .8), z), r * .06, GOLD, r * .02, 6, .01), ring((x, y + h * .91, z), Y, r * 1.18, r * .06, h * .05, GOLD, n=n)]
    for i in range(windows):
        a = math.radians((i - (windows - 1) / 2) * 46); d = V((math.sin(a), 0, math.cos(a)))
        out.append(strip(V((x, y + h * .47, z)) + d * r * 1.0, d, r * .26, h * .36, GLASS, rim=r * .06, thick=.06, rimcol=GOLD))
    return out


def spire(x, y, z, r, h):
    prof = [(r * 1.3, -.5), (r * 1.3, h * .1), (r, h * .13), (r * .92, h * .48), (r * 1.25, h * .5), (r * 1.25, h * .55), (r * .7, h * .57), (r * .62, h * .8), (r * .85, h * .82), (r * .85, h * .85), (r * .4, h * .87), (0, h * 1.12)]
    return [lathe((x, y, z), Y, prof, 10, False).solid(lambda a, b, p: ROOF if a == 10 else shade(WALL, .8 if a in (3, 4, 7, 8) else 1)), strip((x, y + h * .3, z + r * .98), Z, r * .35, h * .2, GLASS, rim=.05, thick=.06, rimcol=GOLD)]


def palm(x, y, z, h, lean, r, seed):
    q = random.Random(seed); top = V((x + lean, y + h, z + q.uniform(-.2, .3)))
    out = [sweep([(x, y, z), (x + lean * .15, y + h * .5, z), top], [.24, .2, .17, .15], 9, poly(6)).solid(lambda a, b, p: shade("#9A7048", .74 if a % 2 else 1.1)), ball(top, .2, "#6A4A2C", "paint", 7, False)]
    for i in range(9):
        a = 2 * PI * i / 9 + q.uniform(-.15, .15); d, l, u = V((math.cos(a), 0, math.sin(a))), r * q.uniform(.85, 1.1), q.uniform(.28, .5)
        p = [top, top + d * l * .4 + Y * r * u, top + d * l * .85 + Y * r * (u - .28), top + d * l + Y * r * (u - .72)]
        out.append(sweep(p, [(.07, .03), (.34 * r / 1.6, .05), (.37 * r / 1.6, .05), (.22 * r / 1.6, .04), 0], 6, [(-1, -1.6), (0, .2), (1, -1.6), (0, 1.4)]).solid(lambda j, b, p, c=q.uniform(.8, 1.2): shade("#6FAE34", c * (.85 + .06 * j))))
    return out


def masonry(x0, x1, y0, y1, z0, z1, seed, col=STONE, course=1.25):
    """Wall of big dressed stones between two corners"""
    q, out, y, row = random.Random(seed), [], y0, 0
    out.append(box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2 - .08), (x1 - x0 - .1, y1 - y0 - .04, z1 - z0 - .16), DARK, .02))
    while y < y1 - .1:
        h = min(course, y1 - y); x = x0; first = True
        while x < x1 - .05:
            w = q.uniform(1.0, 1.7) * (.55 if first and row % 2 else 1); first = False
            if x1 - x - w < .5: w = x1 - x
            out.append(box((x + w / 2, y + h / 2, (z0 + z1) / 2), (w - .05, h - .05, z1 - z0 + q.uniform(-.02, .07)), shade(mix(col, "#A08E80", q.uniform(0, .35)), q.uniform(.86, 1.12)), .07)); x += w
        y += h; row += 1
    return out


def lampbar(x, y, z, w):
    return [box((x, y, z), (w, .42, .34), GOLD, .08, mat="metal"), box((x, y, z + .15), (w - .28, .2, .12), "#FFC04A", .03, mat="glow")]


if WHAT in ("", "gorge"):
    rig = Rig("gorge")
    rig.node("cliff0", (0, 0, 0), [rockface(3), turf(5.9, 9.2, 1.0, 1.0, 1), vine(5.35, 9, 1.55, 3.2, 1), vine(6.1, 9, 1.75, 2.1, 2), bush(6.6, 9.3, 1.6, .5, 3), turf(6.4, 17.2, 1.2, .9, 7), vine(6.1, 17, 1.9, 2.6, 8)])
    rig.node("cliff1", (0, 0, 0), [rockface(17, 1.1), turf(6.2, 4.6, 1.3, 1.1, 11), bush(6.1, 4.8, 1.6, .5, 12), vine(5.7, 4.5, 2.0, 2.4, 13), turf(5.7, 13.4, .9, .9, 14), vine(5.4, 13.2, 1.5, 3.6, 15), palm(6.7, 13.4, 1.2, 1.9, -.5, 1.35, 16)])
    rig.node("cliff2", (0, 0, 0), [rockface(29, 1, notch=(8.2, 12.6)), turf(7.4, 8.8, .4, 2.6, 21, .7), tower(7.5, 9, -.5, 1.05, 2.3, 3), palm(5.9, 8.9, .9, 2.2, -.45, 1.5, 22), bush(6.6, 9.0, 1.3, .45, 23), bush(8.6, 9.0, 1.2, .6, 24), vine(5.6, 8.7, 1.3, 3.1, 25), vine(6.5, 8.6, 1.9, 2.0, 26), lampbar(6.0, 8.3, 1.95, 1.2)])
    arch = [arc((7.9, 9.6, -.2), Z, 1.75, .55, 180 - 20 * i - 19.4, 180 - 20 * i - .6, 1.5, shade(STONE, .95 if i % 2 else 1.12), seg=3, bevel=.05) for i in range(9)]
    rig.node("cliff3", (0, 0, 0), [masonry(5.0, 6.35, -.3, 20.3, -2, 1.1, 31), masonry(9.4, 11.8, -.3, 20.3, -2, 1.3, 32), masonry(6.35, 9.4, -.3, 6.2, -2, .5, 33), masonry(6.35, 9.4, 12.6, 20.3, -2, .5, 34), arch,
                                   [box((x, y, .1), (2.0, .55, 3.0), "#B4A894", .12) for x, y in ((5.75, 6.4), (5.75, 13.0), (5.75, .4))], lampbar(5.7, 6.95, 1.35, 1.1), lampbar(5.7, 13.55, 1.35, 1.1), lampbar(7.9, 5.8, .66, 1.8), turf(7.6, 6.5, 0, 1.4, 35, .5), bush(7.2, 6.6, .4, .5, 36), vine(6.9, 6.3, .75, 2.6, 37), vine(8.6, 12.5, .7, 2.2, 38),
                                   strip((7.9, 16.6, .56), Z, .7, 1.7, GLASS, rim=.14, thick=.08, rimcol=GOLD), strip((7.9, 2.6, .56), Z, .7, 1.7, GLASS, rim=.14, thick=.08, rimcol=GOLD)])
    rig.export(ao=2.2, floor=False, cull=False, path=os.path.join(OUT, "cascada", "gorge.glb"))

if WHAT in ("", "things"):
    rig = Rig("things"); n = 12; WOOD, BR = "#B0703A", "#C98A3C"
    w = [ring((0, 0, 0), Z, .74, .13, .42, WOOD, "paint", n=24), ring((0, 0, .2), Z, .72, .19, .1, BR, n=24), ring((0, 0, -.2), Z, .72, .19, .1, BR, n=24), cyl((0, 0, -.32), (0, 0, .34), .2, BR, n=12, mat="metal"), cyl((0, 0, .3), (0, 0, .44), .11, C.gold, n=10, mat="metal")]
    for i in range(n):
        a = 360 / n * i; w.append(turn(box((0, .97, 0), (.2, .24, .52), shade(WOOD, 1.1 if i % 2 else .85), .03), Z, a))
        if i % 2 == 0: w.append(turn([box((0, .47, 0), (.13, .56, .3), WOOD, .03), box((0, .47, .15), (.07, .5, .05), BR, .015, mat="metal")], Z, a))
    rig.node("wheel", (0, 0, 0), w)
    rig.node("panels", (0, 0, 0), [arc((0, 0, .255), Z, .815, .1, 30 * i + 5, 30 * i + 25, .03, "#FFC24A", mat="glow", seg=4, bevel=.005) for i in range(12)] + [turn(plate([(-.09, .27), (.09, .27), (.17, .68), (-.17, .68)], (0, 0, .02), Z, .06, "#FFB638", .01, up=Y, mat="glow"), Z, 60 * i + 30) for i in range(6)])
    q = random.Random(5); bark = lathe((-1.25, 0, 0), X, [(.36, 0), (.42, .06), (.43, .5), (.4, 1.1), (.44, 1.7), (.41, 2.3), (.42, 2.44), (.36, 2.5)], 11)
    rig.node("log", (0, 0, 0), [bark.solid(lambda a, b, p: "#D9A868" if a < 0 or a > 6 else shade("#855A38", .72 + .16 * (b % 3) + .06 * (a % 2))), ring((-1.255, 0, 0), X, .16, .06, .02, "#A87440", "paint", n=10), ring((1.255, 0, 0), X, .16, .06, .02, "#A87440", "paint", n=10),
                               horn([(.4, .3, .1), (.55, .75, .15), (.75, .95, .15)], [.13, .1, .06], "#7A5030", seg=5), [dome((x, .36, z), (rr, .13, rr * .8), 7, 3, 0).solid(shade(GRASS, k)) for x, z, rr, k in ((-.6, .08, .42, 1), (-.1, -.1, .35, .85), (.85, .1, .32, 1.15))]])
    pot = lathe((0, -.55, 0), Y, [(.2, 0), (.24, .08), (.42, .3), (.52, .58), (.46, .84), (.26, 1.0), (.24, 1.08), (.34, 1.16), (.33, 1.22), (.2, 1.2)], 12, True)
    rig.node("pot", (0, 0, 0), [pot.solid(lambda a, b, p: "#4FB3B0" if a == 3 else "#F0E2C0" if a == 4 and b % 2 else shade("#C8683A", .85 + .1 * (b % 3))), [tube([(s * .25, .52, 0), (s * .56, .5, 0), (s * .5, .2, 0)], .06, "#A9522C", "paint", 6, 7) for s in (-1, 1)]])

    def split(w, h, seed):
        q, out, y = random.Random(seed), [], -.8
        while y < h - .8:
            k = q.uniform(2.0, 3.0); k = min(k, h - y); out.append(block(q.uniform(-.06, .06), y, -.35, w * .56, k * 1.12, q, "#6E6876", 6)); y += k * .86
        return out + [turf(0, h, -.3, w * .58, seed), bush(.1, h + .1, -.3, .32, seed + 1), vine(-.3 * w, h - .1, .4, 1.6, seed + 2)]
    rig.node("split0", (0, 0, 0), split(1.2, 15, 41)); rig.node("split1", (0, 0, 0), split(1.5, 5.5, 47))
    rig.export(ao=.5, floor=False, cull=False, path=os.path.join(OUT, "cascada", "things.glb"))

if WHAT in ("", "top"):
    rig = Rig("top"); N = 48
    disc = lathe((0, 0, 0), Y, [(6.2, -1.6), (6.2, -.35), (6.0, -.3)] + [(r, 0) for r in (5.7, 4.6, 3.1, 1.4)] + [(0, 0)], N)
    rig.node("terrace", (0, 0, 0), [disc.plates(lambda k: shade("#6A6472", 1.05 if k[0] % 2 else .9), lambda r, c, p: (r, ((c + r % 2 * 2) // (3 if r < 5 else 6))) if r >= 2 else None, gap=.05, h=.07, bevel=.03, vary=.12, facet=.01), disc.solid("#37323F"), ring((0, .02, 0), Y, 4.52, .14, .1, C.gold, n=N), ring((0, .02, 0), Y, 3.04, .08, .1, C.gold, n=N), ring((0, .02, 0), Y, 5.72, .5, .36, "#9A9098", "paint", n=N), ring((0, .16, 0), Y, 5.8, .16, .12, C.gold, n=N)])
    side = [masonry(5.0, 7.0, -3, 16.6, -2, 1.2, 51), masonry(9.8, 12.6, -3, 12.2, -2.5, .6, 52), masonry(7.0, 9.8, -3, 5.4, -2, .2, 53), masonry(7.0, 9.8, 10.2, 12.2, -2, .2, 54),
            [box((6.0, y, .1), (2.7, .6, 3.4), "#BDB09A", .14) for y in (16.8, 9.9, 3.2)], [lampbar(6.0, y, 1.5, 1.5) for y in (10.45, 3.75, 16.1)], lampbar(8.4, 5.6, .5, 2.2), tower(11.2, 12.4, -1, 1.35, 3, 3), tower(6.0, 17.2, -.6, 1.0, 2.2, 3), turf(8.5, 12.3, -.4, 1.3, 61, .7), palm(8.6, 12.4, -.2, 2.3, .5, 1.6, 62), bush(7.7, 12.4, .1, .5, 63), turf(8.2, 5.5, -.8, 1.3, 64, .6), bush(8.9, 5.6, -.3, .55, 65), vine(7.4, 12.1, .4, 2.6, 66), vine(9.2, 5.3, .4, 3.0, 67),
            strip((11.2, 6.5, .66), Z, .8, 2.2, GLASS, rim=.15, thick=.08, rimcol=GOLD), strip((6.0, 13.4, 1.26), Z, .6, 1.6, GLASS, rim=.13, thick=.08, rimcol=GOLD)]
    rig.node("frame", (0, 0, 0), [side, mirror(side), [masonry(-5.0, 5.0, 14.0, 14.6, -3.4, -2.2, 71)]])
    # the wheel hangs between two arms over the rim
    rig.node("frame", (0, 0, 0), both([box((3.6, 15.6, -1.9), (3.4, .55, .9), "#BDB09A", .1), box((2.55, 15.2, -1.9), (.5, 1.7, 1.0), GOLD, .1, mat="metal")]))
    q = random.Random(9); far = []
    isle = lambda x, y, z, r: [lathe((x, y, z), Y, [(0, -r * 1.1), (r * .5, -r * .7), (r * .9, -r * .22), (r * 1.05, 0), (r * .9, .3), (0, .5)], 9, False).solid(lambda a, b, p: shade(GRASS, .9 + .1 * (b % 2)) if a >= 3 else shade("#8A86A0", .8 + .1 * a + .06 * (b % 2)))]
    for x, y, z, r in ((-17, 7, -40, 5), (-30, 3, -48, 7), (16, 9, -46, 5), (30, 5, -44, 7), (-6, 16, -66, 6), (6, 5, -70, 9), (-44, 9, -62, 8), (44, 12, -62, 8)): far += isle(x, y, z, r)
    for x, y, z, r, h in ((-17, 7.3, -40, 2.4, 3.6), (-20, 7.2, -39, 1.2, 2.6), (-14, 7.2, -39, 1.1, 3.2), (-31, 3.4, -48, 3.3, 5), (-26.5, 3.2, -46, 1.6, 3.4), (16, 9.3, -46, 2.3, 3.4), (19, 9.2, -45, 1.2, 4.2), (13, 9.2, -45, 1.1, 2.4), (30, 5.3, -44, 3.0, 4.4), (34.5, 5.2, -43, 1.5, 3.4), (-6, 16.3, -66, 2.8, 4), (-2.5, 16.2, -65, 1.4, 3), (6, 5.4, -70, 4, 6), (-44, 9.4, -62, 3.6, 6), (44, 12.4, -62, 3.8, 6)): far += tower(x, y, z, r, h, 3, .5, 12)
    for x, y, z, r, h in ((-28, 3.4, -50, 1.0, 13), (-18.6, 7.2, -42, .7, 8), (18, 9.2, -48, .8, 9.5), (27, 5.2, -46, .9, 11), (-8.5, 16.2, -67, .9, 9), (10, 5.4, -72, 1.4, 16), (1, 5.4, -72, 1.2, 12), (-40, 9.4, -63, 1.1, 13)): far += spire(x, y, z, r, h)
    gate = [arc((0, 0, 0), Z, 9.5, 1.7, 18 * i + .5, 18 * i + 17.5, 1.5, shade(WALL, .92 if i % 2 else 1), seg=3, bevel=.12) for i in range(20)] + [arc((0, 0, 1.5), Z, 9.5, .3, 18 * i + 6, 18 * i + 12, .06, GLASS, mat="glow", seg=2) for i in range(20)]
    far += move(turn(gate, Y, -14), (-13, 20, -78))
    for x0, y, z, k in ((-46, 1, -54, 8), (18, 2, -54, 8)):     # viaducts
        for i in range(k): far += [box((x0 + i * 4, y - 5, z), (.9, 11, 1.4), shade(WALL, .82), .1), arc((x0 + i * 4 + 2, y - .4, z - .6), Z, 1.7, .5, 0, 180, 1.2, shade(WALL, .9), seg=6, bevel=.05)]
        far.append(box((x0 + k * 2 - 2, y + 1.7, z), (k * 4, .8, 1.8), WALL, .1))
    rig.node("city", (0, 0, 0), far)
    rig.export(ao=1.6, floor=False, cull=False, path=os.path.join(OUT, "cascada", "top.glb"))
