"""The star of the new road (src/drum-nou): the thief of blender/drum_thief.py in hot red enamel with panel gaps, brass, a checked scarf and a finely made lantern, with a propeller on his cap,
a dark visor for a face and a stolen brass street lantern in his arms -> public/models/joc/drum/hot2.glb
    /opt/homebrew/bin/blender -b -P blender/drum_hot2.py
Game axes (x right, y up, he looks along +z), see kit.py. Every node is authored around its own pivot, far from the others; src/drum-nou/art/thief-body.ts melts them
into ONE skinned mesh with a bone per node. Pairs are authored once, for the side x > 0, and mirrored in code. Limbs hang from their pivot along -y.
Materials tell the shader what a face is: paint joint metal glow, cloth (shirt, scarf), enamel (red plates), roof (cap of the lantern), glass (panes; drawn apart).
The visor itself (his face) is made in thief-face.ts on the ellipsoid HEAD; VISOR here and there must agree."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

PLUM, LILAC, DEEP, CREAM, SAND, INK, COAL = "#DE1F34", "#FF4B46", "#3A0714", "#FFEBD2", "#D3BC98", "#231B30", "#3A3045"
GLOVE = "#63307A"                             # dark gloves: his hands stand out from the light he holds
BRONZE, BRASS, ORCHID, SHIRT, LEAF, LEAFD = "#C57A28", "#F0A838", "#FFB08A", "#A3142E", "#0C7C74", "#07423F"
material("cloth", 0, .95), material("enamel", 0, .25), material("roof", 0, .3), material("glass", 0, .1, 0, .3)
rig = Rig("drum/hot2")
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


def lacquer(parts):
    for p in flat(parts):
        if p.mat == "paint":
            p.mat = "enamel"
    return parts


node("belly", [lacquer(patch(-29, 29, -58, 36, CREAM, 1.0, m=6)), [bolt(on(0, rad(a), 1.055, B), on(0, rad(a), 1, B), .036, BRASS) for a in (12, -14)], [bolt(on(rad(s * 22), rad(-46), 1.05, B), on(rad(s * 22), rad(-46), 1, B), .024, BRASS) for s in (-1, 1)]])
node("vest", [lacquer([patch(33, 76, -55, 52, PLUM, 1.0, m=6), patch(79, 118, -1, 52, PLUM, 1.0, n=4), patch(79, 118, -52, -5, PLUM, 1.0, n=4), patch(42, 68, -36, -10, LILAC, 1.05, .022, 3, 2)]), [bolt(on(rad(a), rad(38), 1.05, B), on(rad(a), rad(38), 1, B), .028, BRASS) for a in (42, 108)]])
node("back", [lacquer([patch(121, 178, -52, 50, PLUM, 1.0, n=5), patch(182, 239, -52, 50, PLUM, 1.0, n=5), patch(158, 202, -20, 22, CREAM, 1.05, .025, 4, 3)]), [bolt(on(rad(a), rad(36), 1.05, B), on(rad(a), rad(36), 1, B), .03, BRASS) for a in (134, 226)]])

# ================================================================ head
hood = dome((0, 0, 0), HEAD, 28, 14)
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


def smooth_(parts):
    for q in flat(parts):
        q.smooth = True
    return parts


def panel(r, c, p):
    """plates of the helmet: chin, two cheeks at the back, crown; none behind the visor"""
    if p.z > .3 and abs(p.x) < .33 and -.26 < p.y < .16:
        return None
    a = math.degrees(math.atan2(p.x, p.z))
    return ("crown", 0) if r > 9 else ("chin", 0) if abs(a) < 62 else ("ear", a > 0) if abs(a) < 118 else ("nape", r < 5)


node("head", [
    hood.grow(-.018).solid(DEEP, smooth=True, only=lambda r, c, p: not (p.z > .3 and abs(p.x) < .33 and -.26 < p.y < .16)),
    lacquer(smooth_(hood.plates(PLUM, panel, gap=.022, h=.006, bevel=.012, sink=.03, vary=.02, facet=0))),
    loop(rim(1.012, .09), .06, .055, LILAC, "enamel"), loop(rim(1.035, .0), .034, .040, BRASS),
    cyl((0, -.42, 0), (0, -.54, 0), .20, INK, .17, n=12, mat="joint"),
    both([cyl((.55, -.02, -.02), (.655, -.02, -.02), .155, BRONZE, .14, n=18, mat="metal", bevel=.03), cyl((.64, -.02, -.02), (.70, -.02, -.02), .10, BRASS, .07, n=16, mat="metal", bevel=.02), ball((.70, -.02, -.02), .05, LILAC, "enamel", 10)]),
    [bolt(on(rad(a), rad(-48), 1.0), on(rad(a), rad(-48)), .03, BRASS) for a in (150, 210)],
    # what the cap hides: a bald head with one curl
    coil((0, .49, 0), (.02, .66, .0), [.045, .02], .011, 2.2, BRONZE, n=4, per=8), ball((.025, .685, 0), .032, ORCHID, "paint", 8)])
# cap: a bowl that sits on the head, pushed back; pivot in the middle of the head, its brim runs over the visor
cap = dome((0, 0, 0), V((HEAD.x * 1.05, HEAD.y * 1.12, HEAD.z * 1.05)), 24, 7, lat0=28, lat1=90)
tilt = lambda parts: turn(parts, X, -13)
node("cap", [
    tilt([lacquer(smooth_(cap.plates(PLUM, lambda r, c, p: int((math.degrees(math.atan2(p.x, p.z)) + 390) % 360 // 60), gap=.02, h=.014, bevel=.014, sink=.03, vary=.03, facet=0))), cap.grow(-.004).solid(DEEP, smooth=True), cap.grow(-.03).solid(DEEP).map(lambda q: q, False)]),
    tilt(lacquer([lathe((0, 0, 0), Y, [(.52, .215), (.60, .205), (.645, .225), (.65, .26), (.61, .292), (.54, .30)], 30).deform(lambda q: V((q.x, q.y, q.z * .92))).solid(LILAC, smooth=True)])),
    tilt([bolt(on(rad(a), rad(34), 1.075), on(rad(a), rad(34)), .026, BRASS) for a in range(0, 360, 60)]),
    # a patch
    tilt(lacquer([plate(rect(.17, .15, .03), on(rad(38), rad(54), 1.09), on(rad(38), rad(54)), .02, ORCHID, .006)]))])
TOP = turn([ball((0, .565, 0), .01, INK)], X, -13)[0].v[0]
node("stem", [cyl((0, 0, 0), (0, .05, 0), .13, BRONZE, .11, n=14, mat="metal", bevel=.015), cyl((0, .04, 0), (0, .19, 0), .035, INK, n=8, mat="joint"), band((0, .11, 0), Y, .032, .02, .03, BRASS, 10)])
node("hub", [lathe((0, 0, 0), Y, [(.04, -.07), (.09, -.045), (.118, .0), (.115, .045), (.085, .09), (.04, .112), (0, .118)], 14).solid(BRASS, "metal", True)])
# one blade along +x, a fat petal with a stripe
petal = [(.05, -.035), (.20, -.075), (.52, -.095), (.62, -.06), (.645, .0), (.60, .055), (.40, .085), (.15, .06), (.05, .035)]
node("blade", [turn(plate(petal, (0, 0, 0), Y, .024, CREAM, .008, up=-Z, back=True), X, 16), turn(plate([(.43, -.085), (.52, -.09), (.52, .068), (.43, .08)], (0, .024, 0), Y, .006, ORCHID, .002, up=-Z), X, 16)])
node("tongue", [plate([(-.075, 0), (-.085, -.10), (-.075, -.20), (-.04, -.25), (.04, -.25), (.075, -.20), (.085, -.10), (.075, 0)][::1], (0, 0, 0), Z, .035, "#F0719B", .016, back=True), box((0, -.09, .036), (.012, .16, .008), "#C94A78", .003)])

# the scarf round his neck and its knot behind the ear; the flying ends are made in code
roll = lathe((0, 0, 0), Y, [(.26, -.09), (.345, -.085), (.40, -.045), (.415, .005), (.39, .055), (.34, .085), (.26, .085)], 48, False).deform(lambda p: p + V((0, .022 * math.sin(math.atan2(p.x, p.z) * 4), 0)) + V((p.x, 0, p.z)).normalized() * .012 * math.sin(math.atan2(p.x, p.z) * 7 + p.y * 24))
CHECK = lambda a, b: "#C2101F" if a and b else "#FF6B4A" if not a and not b else "#E2322F"
node("wrap", mat("cloth", [roll.solid(lambda r, c, p: CHECK(c // 3 % 2, r // 2 % 2), smooth=True), ball((.32, .0, -.24), (.095, .085, .085), "#DE1A2E", "cloth", 12), ball((.27, .06, -.29), (.06, .05, .05), "#EE5552", "cloth", 9)]))

# ================================================================ limbs
seg = lambda y, r: lathe((0, y, 0), Y, [(r - .004, -.018), (r + .016, 0), (r - .004, .018)], 8, False).solid(COAL, "joint", True)
node("upper", [ball((0, 0, 0), .078, COAL, n=8), tube([(0, 0, 0), (0, -.27, 0)], .055, COAL, seg=1, n=9), seg(-.09, .052), seg(-.17, .052), lathe((0, -.02, 0), Y, [(.07, -.05), (.105, -.035), (.112, .02), (.085, .07), (.03, .095)], 12).solid(PLUM, "enamel", True)])
node("fore", [ball((0, 0, 0), .07, COAL, n=7), tube([(0, 0, 0), (0, -.25, 0)], .055, INK, seg=1, n=8), lathe((0, -.255, 0), Y, [(.07, -.01), (.118, 0), (.125, .055), (.105, .10), (.06, .105)], 14).solid(PLUM, "enamel", True), lathe((0, -.245, 0), Y, [(.11, -.02), (.135, -.012), (.135, .012), (.11, .02)], 12, False).solid(BRASS, "metal", True)])
# glove: the palm hangs along -y and faces +z; fingers begin at y = -.13, the thumb on the inner side (x < 0)
node("hand", [lathe((0, 0, 0), Y, [(.05, .01), (.088, -.015), (.108, -.07), (.098, -.13), (.05, -.155)], 10).deform(lambda q: V((q.x, q.y, q.z * .72))).solid(GLOVE, smooth=True)])
finger = lambda l, r: horn_([(0, 0, 0), (0, -l * .5, .004), (0, -l, .012)], r)
horn_ = lambda path, r: [sweep(path, [r, r * 1.08, r * .98], 2, poly(7), Z, 0, True).solid(GLOVE, smooth=True), ball(path[-1], r * .99, GLOVE, "paint", 7)]
node("finger", finger(.075, .039))
node("thumb", finger(.06, .042))
node("leg", [tube([(0, .02, 0), (0, -.17, 0)], .06, INK, seg=1, n=8), seg(-.05, .056), seg(-.11, .056)])
toe = lathe((0, 0, 0), Y, [(.105, -.115), (.135, -.10), (.14, -.045), (.115, .01), (.09, .04)], 12).deform(lambda p: V((p.x, p.y - max(0, p.z) * .12 * (p.y > -.05), p.z * (1.65 if p.z > 0 else 1) + .01)))
node("boot", [toe.solid(PLUM, "enamel", True), lathe((0, .035, 0), Y, [(.08, -.03), (.115, -.018), (.115, .018), (.07, .03)], 12, False).solid(LILAC, "enamel", True), lathe((0, 0, 0), Y, [(.13, -.15), (.148, -.142), (.148, -.112), (.12, -.10)], 12).deform(lambda p: V((p.x, p.y, p.z * (1.65 if p.z > 0 else 1.02) + .01))).solid(COAL),
              lathe((0, -.035, .165), Z, [(.09, -.02), (.085, .02), (.05, .055), (0, .068)], 8).solid(BRASS, "metal", True)])

# ================================================================ the stolen lantern of the street, pivot in its middle, .95 tall
R0, R1, Y0, Y1 = .160, .245, -.25, .20
corner = lambda i, t, k=1.0: V((math.sin(PI * (i + .5) / 3) * (R0 + (R1 - R0) * t) * k, Y0 + (Y1 - Y0) * t, math.cos(PI * (i + .5) / 3) * (R0 + (R1 - R0) * t) * k))
k6 = range(6)
out6 = lambda i: V((math.sin(PI * (i + .5) / 3), 0, math.cos(PI * (i + .5) / 3)))
BELL = [(.315, .232), (.285, .262), (.225, .295), (.165, .345), (.125, .400), (.095, .425)]
node("lamp", [
    lathe((0, 0, 0), Y, [(0, -.455), (.04, -.445), (.055, -.42), (.035, -.395), (.09, -.38), (.115, -.35), (.075, -.325), (.13, -.300), (.205, -.283), (.222, -.262), (.222, -.243), (.17, -.235)], 18).solid(lambda r, c, p: BRONZE if r in (5, 6, 7) else BRASS, "metal", True),
    [sweep([corner(i, -.02), corner(i, 1.02)], [.024, .028], 1, OCT, out6(i), 0).solid(BRASS, "metal") for i in k6],
    [sweep([corner(i, t), corner(i + 1, t)], [.012, .012], 1, OCT, Y, 0).solid(BRONZE, "metal") for i in k6 for t in (.06, .80)],
    Part([V((0, Y0 + .015, 0))] + [corner(i, .03) for i in k6], [(0, 1 + i, 1 + (i + 1) % 6) for i in k6], INK, "paint", orient=False),
    lathe((0, 0, 0), Y, [(.27, .180), (.315, .186), (.335, .208), (.325, .236), (.28, .245)], 24).solid(BRASS, "metal", True),
    mat("roof", [lathe((0, 0, 0), Y, BELL, 24).solid(LEAF, smooth=True)]),
    [sweep([V((out6(i).x * r, y + .004, out6(i).z * r)) for r, y in BELL], [.013, .010], 5, poly(5), smooth=1, caps=False).solid(BRASS, "metal", True) for i in k6],
    lathe((0, 0, 0), Y, [(.10, .412), (.118, .428), (.105, .455), (.045, .470), (.036, .49), (.06, .51), (.068, .535), (.05, .565), (0, .58)], 14).solid(BRASS, "metal", True),
    [bolt(out6(i) * .335 + V((0, .212, 0)), out6(i), .028, BRASS) for i in k6]])
node("lampglass", [mat("glass", [Part([corner(i, 0, .97), corner(i + 1, 0, .97), corner(i + 1, 1, .97), corner(i, 1, .97)], [(0, 1, 2, 3)], "#FFFFFF", orient=False) for i in k6])])

# ================================================================ what he throws, small, in his hand; pivot = the hand
# the small stolen street lamp he tosses as bait, .3 tall, pivot in its middle
ROW = [(math.sin(PI * (i + .5) / 3), math.cos(PI * (i + .5) / 3)) for i in range(6)]
node("pbait", [
    lathe((0, 0, 0), Y, [(.02, -.15), (.05, -.14), (.04, -.115), (.085, -.095), (.085, -.08)], 8).solid(BRASS, "metal", True),
    mat("glow", [lathe((0, 0, 0), Y, [(.06, -.085), (.082, .045)], 6, False).solid("#D9D0FF")]),
    [sweep([V((x * .068, -.085, z * .068)), V((x * .092, .048, z * .092))], [.011, .012], 1, OCT, V((x, 0, z)), 0).solid(BRASS, "metal") for x, z in ROW],
    lathe((0, 0, 0), Y, [(.11, .04), (.118, .055), (.07, .09), (.03, .11)], 6).solid(LEAF),
    lathe((0, 0, 0), Y, [(.03, .105), (.022, .122), (.028, .138), (0, .152)], 8).solid(BRASS, "metal", True)])
node("nut", [ring((0, 0, 0), Z, .026, .038, .045, BRASS, "metal", 6, .008)])
node("screw", [bolt((0, 0, 0), Z, .042, BRASS), cyl((0, 0, 0), (0, 0, -.09), .018, BRONZE, n=6, mat="metal", bevel=.004)])
rig.export(ao=.28, floor=False)
tri = {k: sum(len(q) - 2 for p in n[2] for q in p.f) for k, n in rig.nodes.items()}
print(tri)
print("top of the cap", TOP)
