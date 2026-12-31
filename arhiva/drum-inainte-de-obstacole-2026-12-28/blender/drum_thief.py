"""The little thief of the road to the guards (src/drum): a round flying robot, plum and cream, in a striped burglar's shirt, with a propeller on his cap,
a dark visor for a face and a stolen brass street lantern in his arms -> public/models/joc/drum/thief.glb
    /opt/homebrew/bin/blender -b -P blender/drum_thief.py
Game axes (x right, y up, he looks along +z), see kit.py. Every node is authored around its own pivot, far from the others; src/drum/art/thief-body.ts melts them
into ONE skinned mesh with a bone per node. Pairs are authored once, for the side x > 0, and mirrored in code. Limbs hang from their pivot along -y.
Materials tell the shader what a face is: paint joint metal glow, cloth (shirt), hot (gold of what he throws), glass (panes of the lantern; drawn apart).
The visor itself (his face) is made in thief-face.ts on the ellipsoid HEAD; VISOR here and there must agree."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

PLUM, LILAC, DEEP, CREAM, SAND, INK, COAL = "#96397F", "#C765AE", "#4A1D4C", "#F4E6CB", "#D3BC98", "#231B30", "#3A3045"
BRONZE, BRASS, ORCHID, SHIRT, LEAF, LEAFD = "#B9762F", "#E8A23C", "#EE86C4", "#5E2A68", "#1F8A66", "#0E4B3A"
material("cloth", 0, .95), material("hot", 0, .4), material("glass", 0, .1, 0, .3)
rig = Rig("drum/thief")
G = {}
HEAD = V((.60, .51, .55))                    # half sizes of the head, its middle is the origin of node `head`
VISOR = (1.10, -.07, .60)                    # half width (azimuth), middle and half height (latitude), radians
rad = math.radians


def node(name, parts):
    i = len(G)
    G[name] = o = V((i % 7 * 4.0, 6 + i // 7 * 4.0, 0))
    rig.node(name, o, move(flat(parts), o))


def mat(name, parts):
    for p in flat(parts):
        p.mat = name
    return parts


band = lambda o, axis, R, w, h, col=BRONZE, n=14: ring(o, axis, R, w, h, col, "metal", n)
on = lambda az, la, k=1.0, r=HEAD: V((math.cos(la) * math.sin(az) * r.x, math.sin(la) * r.y, math.cos(la) * math.cos(az) * r.z)) * k

# ================================================================ body: the shirt; plates lie on it and fly off one by one
B = V((.45, .42, .42))
shirt = dome((0, 0, 0), B * .955, 16, 9)
node("body", [mat("cloth", [shirt.solid(lambda r, c, p: SHIRT if r % 2 else CREAM, smooth=True)]), band((0, .36, 0), Y, .20, .07, .07, BRASS, 12), cyl((0, .34, 0), (0, .50, 0), .15, INK, n=8, mat="joint"),
              both([ball((.43, .12, 0), .07, INK, n=8)]), both([ball((.17, -.36, 0), .095, COAL, n=8)])])


def patch(az0, az1, la0, la1, col, k=1.03, h=.03, n=5, m=4, edge=BRONZE):
    """a curved plate on the body between two azimuths and latitudes (degrees), with a rim of another colour"""
    rows = [[on(rad(az0 + (az1 - az0) * i / n), rad(la0 + (la1 - la0) * j / m), k, B) for i in range(n + 1)] for j in range(m + 1)]
    v = [p for r in rows for p in r]
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
    s = Skin.__new__(Skin)
    s.v, s.f, s.cell = v, f, [(j, i) for j in range(m) for i in range(n)]
    p = s.plates(col, lambda r, c, q: 0, gap=0, h=h, bevel=.022, sink=.045, vary=0, facet=0)
    for q in p:
        q.smooth = True
        q.fc = [rgb(edge) if t == EDGE else c for c, t in zip(q.fc, q.fk)]
    back = Part([q * .985 for q in v], [q[::-1] for q in f], DEEP, "paint", smooth=True, orient=False)
    return [*p, back]


node("belly", [patch(-40, 40, -58, 34, CREAM, 1.0), [bolt(on(0, rad(a), 1.055, B), on(0, rad(a), 1, B), .036, BRASS) for a in (12, -14)], [bolt(on(rad(s * 31), rad(-44), 1.05, B), on(rad(s * 31), rad(-44), 1, B), .026, BRASS) for s in (-1, 1)]])
node("vest", [patch(43, 118, -50, 50, PLUM, 1.0), patch(52, 84, -34, -10, LILAC, 1.045, .022, 3, 2), [bolt(on(rad(a), rad(38), 1.05, B), on(rad(a), rad(38), 1, B), .028, BRASS) for a in (54, 106)]])
node("back", [patch(121, 239, -52, 50, CREAM, 1.0, n=7), patch(158, 202, -20, 22, PLUM, 1.045, .025, 3, 3), [bolt(on(rad(a), rad(36), 1.05, B), on(rad(a), rad(36), 1, B), .03, BRASS) for a in (134, 226)]])

# ================================================================ head
hood = dome((0, 0, 0), HEAD, 20, 12)
az, mid, tall = VISOR


def rim(k, grow=0):
    """outline of the visor: a rounded box of 1.5 x 1 in the flat, wrapped round the head"""
    out, w, h, c = [], 1.5 + grow, 1.0 + grow, .62 + grow
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for i in range(5):
            a = rad(a0 + 90 * i / 4)
            x, y = sx * (w - c) + math.cos(a) * c, sy * (h - c) + math.sin(a) * c
            out.append(on(x / 1.5 * az, mid + y * tall, k))
    return out


def loop(path, w, h, col, mat_="metal"):
    """a closed bead along a path on the head"""
    n, rows = len(path), []
    for i, p in enumerate(path):
        t = (path[(i + 1) % n] - path[i - 1]).normalized()
        u = V((p.x / HEAD.x ** 2, p.y / HEAD.y ** 2, p.z / HEAD.z ** 2)).normalized()
        s = t.cross(u).normalized()
        rows.append([p + s * (a * w) + u * (b * h) for a, b in ((-1, -.6), (-.8, .6), (0, 1), (.8, .6), (1, -.6))])
    v = [q for r in rows for q in r]
    f = [(i * 5 + j, i * 5 + j + 1, (i + 1) % n * 5 + j + 1, (i + 1) % n * 5 + j) for i in range(n) for j in range(4)]
    p = Part(v, f, col, mat_, smooth=True, orient=False)
    if _nrm_up(p):
        p.f = [q[::-1] for q in p.f]
    return p


def _nrm_up(p):
    q = p.f[1]
    c = sum((p.v[k] for k in q), V((0, 0, 0))) / 4
    return (p.v[q[1]] - p.v[q[0]]).cross(p.v[q[2]] - p.v[q[0]]).dot(c) < 0


node("head", [
    hood.solid(lambda r, c, p: CREAM if r > 8 else PLUM, smooth=True, only=lambda r, c, p: not (p.z > .3 and abs(p.x) < .33 and -.26 < p.y < .16)),
    loop(rim(1.012, .09), .055, .05, LILAC, "paint"), loop(rim(1.03, .0), .028, .034, BRASS),
    cyl((0, -.42, 0), (0, -.54, 0), .20, INK, .17, n=12, mat="joint"),
    both([cyl((.55, -.02, -.02), (.655, -.02, -.02), .155, BRONZE, .14, n=12, mat="metal", bevel=.03), cyl((.64, -.02, -.02), (.70, -.02, -.02), .095, ORCHID, .075, n=10, bevel=.02)]),
    [bolt(on(rad(a), rad(-48), 1.0), on(rad(a), rad(-48)), .03, BRASS) for a in (150, 210)],
    # what the cap hides: a bald head with one curl
    coil((0, .49, 0), (.02, .66, .0), [.045, .02], .011, 2.2, BRONZE, n=4, per=8), ball((.025, .685, 0), .032, ORCHID, "paint", 8)])
# cap: a bowl that sits on the head, pushed back; pivot in the middle of the head, its brim runs over the visor
cap = dome((0, 0, 0), HEAD * 1.045, 20, 5, lat0=31, lat1=90)
tilt = lambda parts: turn(parts, X, -13)
node("cap", [
    tilt([cap.solid(lambda r, c, p: PLUM, smooth=True), cap.grow(-.02).solid(DEEP).map(lambda q: q, False)]),
    tilt([lathe((0, 0, 0), Y, [(.505, .225), (.575, .22), (.60, .25), (.585, .295), (.52, .30)], 20).deform(lambda q: V((q.x, q.y, q.z * .92))).solid(LILAC, smooth=True)]),
    tilt([[sweep([on(a, rad(q), 1.05) for q in (34, 50, 66, 82)], [.017, .013], 4, poly(4), smooth=1, caps=False).solid(LILAC) for a in (2 * PI * i / 6 + PI / 6 for i in range(6))]]),
    # a patch and its stitches
    tilt([plate(rect(.17, .15, .03), on(rad(38), rad(52), 1.045), on(rad(38), rad(52)), .02, ORCHID, .006)])])
TOP = turn([ball((0, .53, 0), .01, INK)], X, -13)[0].v[0]
node("stem", [cyl((0, 0, 0), (0, .05, 0), .13, BRONZE, .11, n=14, mat="metal", bevel=.015), cyl((0, .04, 0), (0, .19, 0), .035, INK, n=8, mat="joint"), band((0, .11, 0), Y, .032, .02, .03, BRASS, 10)])
node("hub", [lathe((0, 0, 0), Y, [(.05, -.05), (.10, -.02), (.10, .03), (.055, .08), (0, .095)], 12).solid(BRASS, "metal", True)])
# one blade along +x, a fat petal with a stripe
petal = [(.05, -.035), (.20, -.075), (.52, -.095), (.62, -.06), (.645, .0), (.60, .055), (.40, .085), (.15, .06), (.05, .035)]
node("blade", [turn(plate(petal, (0, 0, 0), Y, .024, CREAM, .008, up=-Z, back=True), X, 16), turn(plate([(.43, -.085), (.52, -.09), (.52, .068), (.43, .08)], (0, .024, 0), Y, .006, ORCHID, .002, up=-Z), X, 16)])
node("tongue", [plate([(-.075, 0), (-.085, -.10), (-.075, -.20), (-.04, -.25), (.04, -.25), (.075, -.20), (.085, -.10), (.075, 0)][::1], (0, 0, 0), Z, .035, "#F0719B", .016, back=True), box((0, -.09, .036), (.012, .16, .008), "#C94A78", .003)])

# the scarf round his neck and its knot behind the ear; the flying ends are made in code
roll = lathe((0, 0, 0), Y, [(.27, -.085), (.36, -.07), (.395, .0), (.36, .065), (.27, .08)], 18, False).deform(lambda p: p + V((0, .022 * math.sin(math.atan2(p.x, p.z) * 5), 0)) + V((p.x, 0, p.z)).normalized() * .014 * math.sin(math.atan2(p.x, p.z) * 7 + p.y * 30))
node("wrap", [roll.solid(lambda r, c, p: "#C65AAE" if r != 1 else "#D877C0", smooth=True), ball((.31, .0, -.24), (.085, .075, .075), "#D877C0", "paint", 9)])

# ================================================================ limbs
seg = lambda y, r: lathe((0, y, 0), Y, [(r - .004, -.018), (r + .016, 0), (r - .004, .018)], 8, False).solid(COAL, "joint", True)
node("upper", [ball((0, 0, 0), .078, COAL, n=8), tube([(0, 0, 0), (0, -.27, 0)], .055, INK, seg=1, n=8), seg(-.09, .052), seg(-.17, .052)])
node("fore", [ball((0, 0, 0), .07, COAL, n=7), tube([(0, 0, 0), (0, -.25, 0)], .055, INK, seg=1, n=8), lathe((0, -.255, 0), Y, [(.07, -.01), (.118, 0), (.125, .055), (.105, .10), (.06, .105)], 12).solid(PLUM, smooth=True), lathe((0, -.245, 0), Y, [(.11, -.02), (.135, -.012), (.135, .012), (.11, .02)], 12, False).solid(BRASS, "metal", True)])
# glove: the palm hangs along -y and faces +z; fingers begin at y = -.13, the thumb on the inner side (x < 0)
node("hand", [lathe((0, 0, 0), Y, [(.05, .01), (.088, -.015), (.108, -.07), (.098, -.13), (.05, -.155)], 10).deform(lambda q: V((q.x, q.y, q.z * .72))).solid(CREAM, smooth=True)])
finger = lambda l, r: horn_([(0, 0, 0), (0, -l * .5, .004), (0, -l, .012)], r)
horn_ = lambda path, r: [sweep(path, [r, r * 1.08, r * .98], 2, poly(7), Z, 0, True).solid(CREAM, smooth=True), ball(path[-1], r * .99, CREAM, "paint", 7)]
node("finger", finger(.075, .039))
node("thumb", finger(.06, .042))
node("leg", [tube([(0, .02, 0), (0, -.17, 0)], .06, INK, seg=1, n=8), seg(-.05, .056), seg(-.11, .056)])
toe = lathe((0, 0, 0), Y, [(.105, -.115), (.135, -.10), (.14, -.045), (.115, .01), (.09, .04)], 12).deform(lambda p: V((p.x, p.y - max(0, p.z) * .12 * (p.y > -.05), p.z * (1.65 if p.z > 0 else 1) + .01)))
node("boot", [toe.solid(PLUM, smooth=True), lathe((0, .035, 0), Y, [(.08, -.03), (.115, -.018), (.115, .018), (.07, .03)], 12, False).solid(LILAC, smooth=True), lathe((0, 0, 0), Y, [(.13, -.15), (.148, -.142), (.148, -.112), (.12, -.10)], 12).deform(lambda p: V((p.x, p.y, p.z * (1.65 if p.z > 0 else 1.02) + .01))).solid(COAL),
              lathe((0, -.035, .165), Z, [(.09, -.02), (.085, .02), (.05, .055), (0, .068)], 8).solid(BRASS, "metal", True)])

# ================================================================ the stolen lantern of the street, pivot in its middle, .95 tall
R0, R1, Y0, Y1 = .165, .235, -.25, .20
corner = lambda i, t, k=1.0: V((math.sin(PI * (i + .5) / 3) * (R0 + (R1 - R0) * t) * k, Y0 + (Y1 - Y0) * t, math.cos(PI * (i + .5) / 3) * (R0 + (R1 - R0) * t) * k))
k6 = range(6)
node("lamp", [
    lathe((0, 0, 0), Y, [(.05, -.40), (.10, -.385), (.115, -.35), (.075, -.325), (.13, -.295), (.205, -.275), (.215, -.245), (.17, -.235)], 12).solid(lambda r, c, p: BRASS if r in (1, 5) else BRONZE, "metal", True),
    [sweep([corner(i, -.02), corner(i, 1.02)], [.022, .026], 1, OCT, V((math.sin(PI * (i + .5) / 3), 0, math.cos(PI * (i + .5) / 3))), 0).solid(BRASS, "metal") for i in k6],
    Part([V((0, Y0 + .015, 0))] + [corner(i, .03) for i in k6], [(0, 1 + i, 1 + (i + 1) % 6) for i in k6], INK, "paint", orient=False),
    lathe((0, 0, 0), Y, [(.27, .185), (.305, .19), (.31, .225), (.27, .24)], 6).turn(Y, 30).solid(BRASS, "metal"),
    lathe((0, 0, 0), Y, [(.285, .235), (.20, .285), (.125, .355), (.085, .42), (.06, .43)], 6).turn(Y, 30).solid(LEAF), 
    [sweep([V((math.sin(PI * (i + .5) / 3) * r, y + .006, math.cos(PI * (i + .5) / 3) * r)) for r, y in ((.285, .235), (.20, .285), (.125, .355), (.085, .42))], [.014, .010], 3, poly(4), smooth=0, caps=False).solid(shade(LEAF, 1.25)) for i in k6],
    lathe((0, 0, 0), Y, [(.075, .415), (.09, .43), (.08, .465), (.035, .475), (.05, .50), (.035, .54), (0, .56)], 10).solid(BRASS, "metal", True),
    [bolt(V((math.sin(PI * (i + .5) / 3) * .335, .212, math.cos(PI * (i + .5) / 3) * .335)), (math.sin(PI * (i + .5) / 3), 0, math.cos(PI * (i + .5) / 3)), .028, BRASS) for i in k6]])
node("lampglass", [mat("glass", [Part([corner(i, 0, .97), corner(i + 1, 0, .97), corner(i + 1, 1, .97), corner(i, 1, .97)], [(0, 1, 2, 3)], "#FFFFFF", orient=False) for i in k6])])

# ================================================================ what he throws, small, in his hand; pivot = the hand
node("pspark", [mat("hot", [geode((0, 0, 0), .165, 1).solid(BRASS)]), [ring((0, 0, 0), a, .185, .022, .03, BRONZE, "metal", 9, .001) for a in ((1, .3, 0), (0, .35, 1))]])
node("pbolt", [mat("hot", [plate([(-.03, -.36), (.17, .06), (.045, .055), (.15, .36), (-.12, .36), (-.17, -.03), (-.035, -.03)], (0, 0, -.035), Z, .07, BRASS, .022, back=True)])])
node("pcable", [cyl((0, 0, -.022), (0, 0, .022), r + .042, COAL, n=12, mat="joint", bevel=.014).map(lambda q, d=d, r=r: q + V((0, 0, d))) for r, d in ((.17, -.04), (.19, .01), (.165, .055))] + [
    band((0, 0, .01), Z, .10, .05, .17, BRONZE, 8), tube([(.18, -.08, 0), (.30, -.10, .02), (.35, -.24, .03)], .024, COAL, seg=3, n=5), mat("hot", [cyl((.35, -.22, .03), (.36, -.36, .03), .05, BRASS, .035, n=8, bevel=.01)]),
    tube([(-.18, .08, 0), (-.31, .10, -.02), (-.35, .22, -.02)], .024, COAL, seg=3, n=5), mat("hot", [cyl((-.35, .20, -.02), (-.36, .34, -.02), .05, BRASS, .035, n=8, bevel=.01)])])
node("pblade", [box((0, 0, 0), (1.10, .035, .05), "#7A5638", .008), [box((x, .11, 0), (.03, .22, .03), "#7A5638", .006) for x in (-.40, -.16, .08, .32, .52)], box((.06, .22, 0), (.98, .028, .035), "#7A5638", .006), mat("hot", [box((.06, .255, 0), (.98, .045, .045), BRASS, .012)]), box((.06, .11, -.02), (.92, .19, .008), SAND, .002)])
node("nut", [ring((0, 0, 0), Z, .026, .038, .045, BRASS, "metal", 6, .008)])
node("screw", [bolt((0, 0, 0), Z, .042, BRASS), cyl((0, 0, 0), (0, 0, -.09), .018, BRONZE, n=6, mat="metal", bevel=.004)])
rig.export(ao=.28, floor=False)
tri = {k: sum(len(q) - 2 for p in n[2] for q in p.f) for k, n in rig.nodes.items()}
print(tri)
print("top of the cap", TOP)
