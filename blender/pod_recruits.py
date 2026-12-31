"""The guards of the mini-arenas on the road to the dragon (docs/POD.md): three young dragons on two legs, in parade armour that was made for somebody else
-> public/models/joc/pod/recruit-{lance,bow,hammer}.glb
    /opt/homebrew/bin/blender -b -P blender/pod_recruits.py            (all three; or ... -- bow)
Same method as blender/drum_recruits.py: game axes (x right, y up, he looks along +z), every node round its own pivot on a shelf of its own; src/drum-nou/art/recruit-kit.ts melts them into
ONE skinned mesh with a bone per node. Pairs are authored for the side x > 0 and mirrored in code. Limbs hang along -y, links of tail and neck stand along +y with the belly at +z.
Materials: paint joint metal glow gloss, and cloth, hot (gold in danger), face (the two eyes, drawn apart by src/pod/art/recruit-eyes.ts)."""
import builtins, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_open = builtins.open
builtins.open = lambda f, *a, **k: _open(str(f).replace("src/joc/view/frame.ts", "src/comun/frame.ts") if "frame.ts" in str(f) else f, *a, **k)
from kit import *
builtins.open = _open

for m in ("cloth", "hot", "face"):
    material(m, 0, .8)
CREAM, SAND, INK, COAL, WOOD = "#F6E4C0", "#E2C493", "#33222E", "#4A3440", "#7A4A30"
GOLD, BRASS, BRONZE, HORN = "#F0A934", "#E89A2E", "#BC7430", "#F4BE58"
ORANGE, AMBER, LINEN, PINK, MOUTH = "#F07A26", "#F9A53A", "#FFF6E4", "#FF8C9C", "#7A1A34"
WANT = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["lance", "bow", "hammer"]


class Shelf:
    def __init__(s, name):
        s.rig, s.n = Rig("pod/recruit-" + name), 0

    def __call__(s, name, parts):
        o = V((s.n % 8 * 5.0, 6 + s.n // 8 * 5.0, 0))
        s.n += 1
        s.rig.node(name, o, move(flat(parts), o))

    def done(s):
        s.rig.export(ao=.3, floor=False)
        print("   " + "  ".join(f"{k} {sum(len(q) - 2 for a in p for q in a.f)}" for k, (_, _, p) in s.rig.nodes.items()))


def mat(name, parts):
    for p in flat(parts):
        p.mat = name
    return parts


def soft(parts):
    for p in flat(parts):
        p.smooth = True
    return parts


cloth = lambda parts: mat("cloth", parts)
band = lambda o, axis, R, w, h, col=BRASS, n=14: ring(o, axis, R, w, h, col, "metal", n)
hoop = lambda y, prof, col, n=12, m="paint": lathe((0, y, 0), Y, prof, n).solid(col, m, True)
claw = lambda path, r, seg=3: sweep(path, [r, r * .85, r * .5, 0], seg, poly(6)).solid(HORN, "metal", True)


def sun(o, n, r, col=GOLD, mid=AMBER, k=8, thick=.02, m="metal"):
    """badge of the sun guard: a disc with short rays"""
    star = [(math.cos(a) * q, math.sin(a) * q) for i in range(2 * k) for a, q in [(PI * i / k + PI / 2, r if i % 2 == 0 else r * .68)]]
    return [plate(star, o, n, thick, col, thick * .3, mat=m), plate(poly(10, r * .5), V(o) + V(n).normalized() * thick, n, thick * .7, mid, thick * .3)]


# ================================================================ what all three have
def limbs(node, col, deep, k=1.0, up=.26, fo=.28, th=.20, sh=.20, stout=1.0, metal=GOLD, pad=True, thin=1.0, greave=True):
    """soft arms and legs in the colour of the skin, golden shoulder, bracer and greave, hands and feet with golden claws"""
    r = k * stout
    shell = dome((.02, -.02, 0), (.18 * r, .165 * r, .18 * r), 10, 4, lat0=-25, lat1=90).turn(Z, -20, (.02, 0, 0))
    lip = lathe((.02, -.02, 0), Y, [(.15 * r, -.10 * r), (.182 * r, -.105 * r), (.198 * r, -.065 * r), (.182 * r, -.03 * r)], 12, False).turn(Z, -20, (.02, 0, 0))
    node("pad", [shell.solid(metal, "metal", True), lip.solid(CREAM, "paint", True), claw([(.07 * r, .10 * r, 0), (.13 * r, .20 * r, -.01), (.14 * r, .29 * r, -.04)], .05 * r)] if pad else ball((0, 0, 0), .10 * r, col, "paint", 8))
    skin = lambda y0, y1, a, b: lathe((0, 0, 0), Y, [(a * .7, y0 + a * .7), (a, y0), ((a + b) / 2 * 1.06, (y0 + y1) / 2), (b, y1), (b * .6, y1 - b * .6)], 9).solid(col, smooth=True)
    node("upper", [skin(0, -up, .078 * k * thin, .066 * k * thin)])
    node("fore", [skin(0, -fo, .072 * k * thin, .062 * k * thin), hoop(-fo * .86, [(.07 * k, -.01), (.112 * r, 0), (.122 * r, fo * .16), (.108 * r, fo * .42), (.07 * k, fo * .44)], metal, 10, "metal"),
                  hoop(-fo * .88, [(.07 * r, -.02 * k), (.118 * r, -.018 * k), (.132 * r, .01), (.118 * r, .035 * k), (.07 * r, .035 * k)], CREAM, 10)])
    h = 1.05 * k
    node("fist", scale([soft(box((0, -.03, 0), (.16, .15, .19), col, .05)), [box((.055, .035, z), (.09, .12, .054), deep, .025) for z in (-.06, 0, .06)],
                        [claw([(.02, .10, z), (-.035, .085, z), (-.065, .04, z)], .026, 2) for z in (-.06, 0, .06)], box((-.062, .0, .05), (.055, .08, .07), deep, .024)], h))
    node("open", scale([soft(box((0, -.02, 0), (.09, .14, .18), col, .04)), [turn([soft(box((0, .09, z), (.06, .13, .056), col, .026)), claw([(0, .14, z), (0, .20, z), (.0, .25, z)], .03, 2)], X, a, (0, .03, z)) for z, a in ((-.062, -16), (0, 0), (.062, 16))],
                        turn([soft(box((0, .02, .10), (.055, .06, .12), col, .025)), claw([(0, .02, .15), (0, .02, .20), (0, .02, .24)], .026, 2)], X, -38, (0, 0, .06))], h))
    node("thigh", [lathe((0, 0, 0), Y, [(.05 * r, .09 * r), (.115 * r, .05 * r), (.128 * r, -.03), (.10 * k * thin, -th * .7), (.07 * k * thin, -th)], 10).solid(col, smooth=True)])
    node("shin", [skin(0, -sh, .074 * k * thin, .066 * k * thin), hoop(-sh, [(.07 * k, .0), (.118 * r, .01), (.128 * r, sh * .35), (.112 * r, sh * .80), (.07 * k, sh * .84)], metal, 10, "metal") if greave else []])
    # a big soft foot, pivot at the ankle, .12 above the ground; three golden claws in front
    a = .12
    shoe = lathe((0, 0, 0), Y, [(.120, -a), (.152, -a + .02), (.156, -.05), (.138, .0), (.10, .045), (0, .075)], 12)
    put = lambda p: V((p.x * r * (1.0 + .18 * max(0, p.z) / .15), p.y if p.y < 0 else p.y * r, (p.z * (1.65 if p.z > 0 else 1.0) + .01) * r)) - V((0, max(0, p.z) * .14 * (p.y > -.03), 0))
    node("foot", [shoe.deform(put).solid(lambda r_, c, p: shade(deep, .8) if r_ < 1 else col, smooth=True), [claw([(x * r, -.055, .20 * r), (x * 1.15 * r, -.05, .29 * r), (x * 1.2 * r, -.095, .36 * r)], .052 * r) for x in (-.095, 0, .095)]])


def tail(node, col, deep, k=1.0, n=4, l=.2, spade=GOLD):
    """links along +y, belly at +z, spikes at -z"""
    for i in range(n):
        a, b = [k * (.135 - .105 * q / n) for q in (i, i + 1)]
        s = lathe((0, 0, 0), Y, [(a * .75, -.03), (a, .02), ((a + b) / 2 * 1.02, l * .5), (b, l), (b * .6, l + .02)], 10)
        node(f"tl{i}", [s.solid(lambda r, c, p: CREAM if p.z > a * .45 else col, smooth=True), plate([(-.055 * k, 0), (.075 * k, .0), (.02 * k, .10 * k * (1 - .1 * i))], (0, l * .45, -(a + b) / 2 * .85), X, .02, deep, .006, up=-Z, back=True),
                        [plate([(0, -.02), (.075 * k, .05), (.06 * k, .12), (0, .24 * k), (-.06 * k, .12), (-.075 * k, .05)], (0, l, -.018), Z, .036, spade, .012, mat="metal", back=True)] if i == n - 1 else []])


def wing(node, L, H, arm=BRONZE, skin=ORANGE, light=AMBER):
    """small wing: a bent arm with a thumb claw, three fingers, a skin with bows between them; spread along +x"""
    top = [(0, .02), (L * .36, H * .52), (L * .98, H * .40)]
    tips = [(L, H * .38), (L * .86, -H * .28), (L * .50, -H * .55), (L * .10, -H * .36)]
    out = [(0, .0)]
    for a, b in zip(tips[::-1], tips[::-1][1:]):
        m = V((*a, 0)).lerp(V((*b, 0)), .5).lerp(V((L * .36, H * .52, 0)), .26)
        out += [a, (m.x, m.y)]
    out += [tips[0], top[1]]
    inner = lambda q: [(L * .42 + (x - L * .42) * q, H * .0 + (y - H * .0) * q) for x, y in out]
    node("wing", [cloth([plate(out, (0, 0, -.006), Z, .012, skin, .004, back=True), plate(inner(.84), (0, 0, .005), Z, .004, light, .001), plate([(x, y) for x, y in inner(.84)], (0, 0, -.0065), Z, .002, light, .0005, back=True)]),
                  sweep([(*p, 0) for p in top], [.034, .030, .014], 8, poly(6)).solid(arm, "metal", True), [sweep([(*top[1], 0), (*V((*top[1], 0)).lerp(V((*t, 0)), .5).xy, .012), (*t, 0)], [.02, .015, .007], 4, poly(5)).solid(arm, "metal", True) for t in tips[1:3]],
                  claw([(L * .36, H * .52, 0), (L * .36, H * .72, .01), (L * .44, H * .86, .03)], .034), ball((0, .0, 0), .05, arm, "metal", 8)])


class Head:
    """The face of the family: enormous eyes over a short snout, a jaw of its own, brows, frills beside the cheeks. Pivot = neck."""

    def __init__(s, node, col, deep, w=1.0, long=1.0, eye=1.0, belly=CREAM):
        s.C, s.R = V((0, .30, -.02)), V((.335 * w, .295, .31))
        s.col, s.deep, s.w = col, deep, w
        ex, er = .150 * w, V((.135, .165, .125)) * eye
        E = V((ex, .375, .175))
        lid = lambda q, dz: dome(E + V((0, 0, dz)), er * q, 14, 8)
        skull = dome(s.C, s.R, 16, 9)
        pts = lambda z, a, T, B: [V((x * a * w, B + (T - B) * y, z)) for x, y in ((-.5, 0), (.5, 0), (.95, .22), (1, .52), (.78, .86), (.34, 1), (-.34, 1), (-.78, .86), (-1, .52), (-.95, .22))]
        Zs = lambda z: .14 + (z - .14) * long
        snout = loft([pts(.10, .27, .30, .08), pts(Zs(.26), .262, .262, .085), pts(Zs(.40), .232, .225, .09), pts(Zs(.50), .20, .215, .095), pts(Zs(.56), .155, .195, .105), pts(Zs(.585), .08, .165, .125)])
        tip = Zs(.56)
        s.parts = [skull.solid(lambda r, c, p: belly if p.y < .12 and p.z > .02 else col, smooth=True), snout.solid(lambda r, c, p: MOUTH if c in (0, 9) and r < 4 else col, smooth=True),
                   both([lid(1.09, -.028).solid(INK, "paint", True),                                                     # a dark edge round the eye, seen from every side
                         lathe((.068 * w, .178, tip - .012), (.25, .35, 1), [(.034, 0), (.036, .014), (.018, .018)], 8, False).solid(deep, smooth=True), ball((.068 * w, .178, tip - .004), (.019, .021, .016), INK, "joint", 6),
                         claw([(.128 * w, .115, Zs(.445)), (.132 * w, .08, Zs(.452)), (.13 * w, .045, Zs(.45))], .026, 2)]),
                   ball((0, .09, .14), (.19 * w, .06, .11), MOUTH, "paint", 10)]
        s.node = node
        node("eyes", mat("face", both(lathe(E, Z, [(er.x * math.sin(q), er.x * math.cos(q)) for q in (math.radians(a) for a in (102, 84, 66, 50, 34, 18, 0))], 18, False).deform(lambda p: V((p.x, E.y + (p.y - E.y) * er.y / er.x, E.z + (p.z - E.z) * er.z / er.x))).solid("#FFFFFF", "face", True))))
        # lower jaw: pivot at its hinge (0, .10, .08), opens by turning round x
        jp = lambda z, a, B: [V((x * a * w, B + (.0 - B) * y, z)) for x, y in ((-.5, 0), (.5, 0), (.95, .45), (.95, 1), (.45, .78), (-.45, .78), (-.95, 1), (-.95, .45))]
        jz = lambda z: Zs(z) - .08
        node("jaw", [loft([jp(-.0, .23, -.07), jp(jz(.26), .238, -.10), jp(jz(.38), .212, -.092), jp(jz(.48), .17, -.075), jp(jz(.535), .09, -.05)]).solid(lambda r, c, p: MOUTH if c in (3, 4, 5) and 0 <= r < 4 else belly, smooth=True),
                     both([claw([(.085 * w, -.015, jz(.485)), (.086 * w, .012, jz(.492)), (.085 * w, .04, jz(.49))], .02, 2)])])
        # tongue: pivot in the jaw; pulled in = squeezed along z
        node("tongue", loft([[V((x * a, y * .014 + h, z)) for x, y in ((-.7, -1), (.7, -1), (1, 0), (.6, 1), (0, .5), (-.6, 1), (-1, 0))] for z, h, a in ((0, 0, .075), (.16, .012, .085), (.30, .015, .082), (.40, -.02, .08), (.455, -.09, .072), (.47, -.15, .045))]).solid(PINK, "gloss", True))
        node("brow", sweep([(-.135 * eye, -.012, .035), (-.05, .022, .06), (.06, .022, .045), (.15 * eye, -.02, -.03)], [(.03, .030), (.034, .042), (.032, .038), (.018, .02)], 8, OCT, Y, 1).solid(deep, "paint", True))

    def ear(s, k=1.0, col=ORANGE):
        """a frill of three golden rays with skin between: up when he is keen, down when he is tired"""
        rays = [(.30, .20), (.36, .02), (.27, -.13)]
        o = [(0, -.07)] + [(.27, -.13), (.27, -.04), (.36, .02), (.28, .09), (.30, .20), (0, .08)]
        s.node("ear", scale([cloth(plate(o, (0, 0, -.008), Z, .016, col, .005, back=True)), [claw([(0, y * .3, 0), (x * .55, y * .75, .012), (x * 1.08, y * 1.08, 0)], .034, 3) for x, y in rays]], k))

    def horns(s, path, r, seg=6):
        s.parts += both([sweep(path, [r, r * .92, r * .7, r * .42, 0], seg, poly(7)).solid(lambda a, c, p: shade(HORN, 1.0 if a % 2 else .82), "metal", True)])

    def crest(s, pts, col, h=.12):
        """fin over the back of the head"""
        for y, z, k, a in pts:
            s.parts.append(plate([(-.075 * k, 0), (.075 * k, 0), (.03 * k, h * k), (-.06 * k, h * 1.25 * k)], (0, y, z), X, .03, col, .008, up=(0, math.cos(math.radians(a)), -math.sin(math.radians(a))), back=True))
            for q in s.parts[-1:]:
                q.v = [p - V((.015, 0, 0)) for p in q.v]

    def done(s):
        s.node("head", s.parts)


def common(node, k=1.0):
    node("star", scale(plate([(math.cos(a) * r, math.sin(a) * r) for a, r in ((PI / 2 + PI * i / 5, .085 if i % 2 == 0 else .038) for i in range(10))], (0, 0, -.014), Z, .028, "#FFF2C4", .008, mat="glow", back=True), k))
    node("drop", lathe((0, 0, 0), Y, [(0, -.045), (.032, -.03), (.042, -.005), (.03, .025), (0, .07)], 8).solid("#DDF6FF", "glow", True))
    node("puff", [ball((0, 0, 0), .10, "#E9DDE0", "cloth", 8), ball((.07, .04, .02), .065, "#F6EEEE", "cloth", 6), ball((-.06, .05, -.02), .07, "#DCCFD6", "cloth", 6)])


def banner(w, l, col=CREAM, edge=ORANGE):
    o = [(-w * .55, -l), (0, -l - .07), (w * .55, -l), (w * .45, 0), (-w * .45, 0)]
    m = [(-w * .40, -l + .03), (0, -l - .03), (w * .40, -l + .03), (w * .32, -.03), (-w * .32, -.03)]
    return [cloth([plate(o, (0, 0, 0), Z, .022, edge, .006, back=True), plate(m, (0, 0, .021), Z, .006, col, .002)]), sun((0, -l * .56, .026), Z, w * .26, ORANGE, AMBER, 8, .006, "cloth")]


# ================================================================ Sulita
def lance():
    node = Shelf("lance")
    RED, DEEP = "#951B36", "#5E122B"
    limbs(node, RED, DEEP, 1.0, up=.25, fo=.27, th=.20, sh=.20, stout=1.08, thin=.92)
    tail(node, RED, DEEP, .92, 4, .2)
    wing(node, .56, .40)
    h = Head(node, RED, DEEP, 1.0, 1.0, 1.04)
    h.ear(.8)
    h.parts += both(claw([(.13, .56, -.02), (.15, .62, -.04), (.155, .66, -.07)], .045))       # his own horns: two buds, seen when the helmet jumps
    h.done()
    # ---- the helmet of a grown-up of the guard: pivot in the middle of its brim. Golden, with horns as he would like to have, a crest like the rays of the sun
    bell = dome((0, .0, -.02), (.42, .335, .42), 16, 5, lat0=0)
    ray = lambda a, l, w: plate([(-w, 0), (w, 0), (w * .35, l * .8), (0, l), (-w * .35, l * .8)], (-.017, .02 + math.cos(a) * .32, -.02 + math.sin(a) * .40), X, .034, ORANGE if round(a * 10) % 2 == 0 else "#F5903A", .01, up=(0, math.cos(a), math.sin(a)), back=True)
    node("hat", [soft(bell.plates(lambda q: GOLD if q == 1 else BRASS, lambda r, c, p: None if r < 0 else 1 if c in (0, 8) else (2 + (p.x > 0) * 2 + (c in (1, 2, 3, 13, 14, 15))), h=.018, gap=.014, bevel=.012, sink=.03, mat="metal", facet=.02, vary=.04)),
                 deform(bell.grow(-.012).solid(INK, "joint", only=lambda r, c, p: r >= 0), lambda p: p, True), bell.grow(-.004).solid(BRONZE, "metal", only=lambda r, c, p: r >= 0),
                 deform(lathe((0, 0, 0), Y, [(.415, -.035), (.475, -.03), (.485, .015), (.43, .045)], 20, False).solid(CREAM, "paint", True), lambda p: V((p.x, p.y, p.z - .02))),
                 deform(lathe((0, 0, 0), Y, [(.40, .04), (.41, -.035)], 20, False).solid(INK, "joint", True), lambda p: V((p.x, p.y, p.z - .02)), True),
                 sun((0, .115, .385), (0, .32, 1), .115, "#FFC65A", ORANGE, 8, .03), [ray(math.radians(a), l, .075) for a, l in ((24, .15), (0, .20), (-24, .22), (-48, .20), (-72, .16))],
                 both([sweep([(.36, .10, -.04), (.50, .15, -.05), (.60, .29, -.07), (.58, .46, -.12)], [.078, .072, .052, .03, 0], 8, poly(7)).solid(lambda a, c, p: LINEN if a > 4 else HORN, "metal", True), band((.385, .11, -.04), (1, .35, 0), .06, .032, .05, BRONZE, 10),
                       bolt((.30, .03, .335), (.7, 0, .75), .036, BRONZE), bolt((.44, .0, .1), (1, 0, .1), .036, BRONZE)])])
    # ---- trunk: a slim boy with a cream belly in a breastplate of gold
    bust = lathe((0, 0, 0), Y, [(.11, -.04), (.150, .03), (.185, .12), (.19, .21), (.14, .29), (.095, .35), (.09, .40)], 14)
    vest = lathe((0, 0, 0), Y, [(.185, .085), (.212, .13), (.216, .215), (.165, .30)], 14, False)
    node("chest", [bust.solid(lambda r, c, p: CREAM if p.z > .07 else RED, smooth=True), soft(vest.plates(lambda q: GOLD if q == 0 else BRASS, lambda r, c, p: 0 if p.z > .02 else 1, h=.016, gap=.02, bevel=.01, sink=.03, mat="metal", vary=.03, facet=.02)), sun((0, .185, .214), (0, .1, 1), .078, "#FFC65A", ORANGE, 8, .022),
                   band((0, .305, 0), Y, .125, .05, .05, CREAM, 14), both(ball((.20, .235, 0), .072, RED, "paint", 8))])
    skirt = lathe((0, .03, 0), Y, [(.245, -.19), (.21, -.08), (.165, .0)], 10, False)
    node("hips", [lathe((0, 0, 0), Y, [(.06, -.13), (.14, -.10), (.165, -.02), (.15, .07), (.10, .12)], 12).solid(lambda r, c, p: CREAM if p.z > .08 else RED, smooth=True), hoop(.02, [(.145, -.01), (.182, .0), (.18, .06), (.14, .07)], WOOD, 14), sun((0, .05, .172), Z, .066, "#FFC65A", ORANGE, 8, .022),
                  skirt.plates(lambda c: BRASS if c % 2 else GOLD, lambda r, c, p: c if (abs(p.x) > .07 or p.z < 0) and abs(p.x) + max(0, p.z + .2) > .12 else None, h=.016, gap=.016, bevel=.01, sink=.02, mat="metal")])
    node("flap", banner(.17, .20))
    # ---- the spear: hand at 0, point at 1.70, knob at -1.35. A sun from which one long ray grows
    blade = [(-.045, 0), (-.13, .10), (-.075, .22), (-.105, .36), (-.055, .50), (-.07, .62), (0, .88), (.07, .62), (.055, .50), (.105, .36), (.075, .22), (.13, .10), (.045, 0)][::-1]
    flat_ = lambda a: turn(move(turn([plate(blade, (0, 0, -.016), Z, .032, BRASS, .012, back=True)], X, 90), (0, 0, .82)), Z, a)
    rays = [turn(plate([(-.03, .13), (.03, .13), (0, .235)], (0, 0, .70), Z, .035, GOLD, .008, mat="metal", back=True), Z, 45 * i) for i in range(8)]
    node("lance", [cyl((0, 0, -1.28), (0, 0, .70), .037, "#8E3A34", n=8, bevel=.008), [band((0, 0, z), Z, .033, .022, .055, BRASS, 10) for z in (-.95, -.4, .36, .56)], ball((0, 0, -1.31), (.075, .075, .08), BRASS, "metal", 8),
                   cyl((0, 0, .685), (0, 0, .755), .15, GOLD, n=14, mat="metal", bevel=.018), rays, mat("hot", [cyl((0, 0, .75), (0, 0, .82), .085, BRASS, .05, n=10, bevel=.01), flat_(0), flat_(90)]),
                   cloth([turn(plate([(-.05, -.36), (0, -.30), (.05, -.38), (.03, 0), (-.03, 0)], (0, 0, .52), X, .012, ORANGE if q else CREAM, .004, up=(0, .55, .4), back=True), Z, q) for q in (0, 130)])])
    node("patch", [plate(rect(.17, .06, .02), (0, 0, .0), Z, .02, "#FFE0B8", .006, V((math.sin(q), math.cos(q), 0))) for q in (.7, -.7)])
    common(node)
    node.done()


# ================================================================ Scuipici
def bow():
    node = Shelf("bow")
    SKIN, DEEP, PALE = "#E8743A", "#A83A30", "#FFE2B0"
    limbs(node, SKIN, DEEP, .86, up=.19, fo=.2, th=.17, sh=.17, stout=1.05, metal=BRONZE)
    tail(node, SKIN, DEEP, 1.0, 4, .17, ORANGE)
    wing(node, .44, .36, BRONZE, "#A02A42", "#C24450")
    h = Head(node, SKIN, DEEP, .98, .80, 1.12, PALE)
    h.ear(.62, "#A02A42")
    h.horns([(.17, .53, -.08), (.21, .62, -.13), (.235, .70, -.21), (.23, .75, -.31)], .055)
    h.crest([(.565, -.06, .9, 10), (.51, -.20, 1.0, 45), (.38, -.30, .95, 80)], "#A02A42", .11)
    h.parts.append(mat("hot", ball((0, .10, .205), (.125, .045, .10), MOUTH, "hot", 10)))
    h.done()
    # cheeks: pivot in the corner of the mouth, blown up by code
    node("cheek", mat("hot", ball((.035, 0, .0), (.105, .095, .115), SKIN, "hot", 14)))
    # ---- a neck of six rings, the lower ones in polished collars
    for i in range(6):
        a = .098 - .004 * i
        node(f"nk{i}", [lathe((0, 0, 0), Y, [(a * .7, -.05), (a, -.02), (a * 1.05, .05), (a * .98, .11), (a * .7, .14)], 12).solid(lambda r, c, p: PALE if p.z > a * .42 else SKIN if i % 2 else shade(SKIN, .88), smooth=True),
                        [band((0, .045, 0), Y, a * 1.02, .034 - .004 * i, .05, (GOLD, BRASS, GOLD)[i], 14)] if i < 3 else plate([(-.05, 0), (.05, 0), (-.03, .085)], (-.012, .045, -a * .9), X, .024, "#A02A42", .006, up=-Z, back=True)])
    # ---- trunk: a pear with a belly
    bust = lathe((0, 0, 0), Y, [(.16, -.10), (.215, -.02), (.21, .08), (.17, .18), (.125, .25), (.09, .29)], 14)
    vest = lathe((0, 0, 0), Y, [(.222, .055), (.198, .15), (.150, .235)], 14, False)
    node("chest", [bust.solid(lambda r, c, p: PALE if p.z > .08 else SKIN, smooth=True), soft(vest.plates(BRONZE, lambda r, c, p: 0 if p.z > 0 else 1, h=.018, gap=.02, bevel=.01, sink=.03, mat="metal", vary=.03, facet=.02)), band((0, .235, 0), Y, .11, .06, .05, GOLD, 14),
                   sun((0, .15, .20), (0, .3, 1), .075, "#FFC65A", ORANGE, 8, .022), both(ball((.165, .175, 0), .065, SKIN, "paint", 8))])
    node("hips", [lathe((0, 0, 0), Y, [(.07, -.15), (.17, -.12), (.225, -.02), (.215, .06), (.15, .12)], 14).solid(lambda r, c, p: PALE if p.z > .1 else SKIN, smooth=True), hoop(-.03, [(.21, -.01), (.246, .0), (.244, .05), (.20, .06)], WOOD, 14), sun((0, -.005, .238), Z, .062, "#FFC65A", ORANGE, 8, .022)])
    node("flap", banner(.17, .15, PALE, "#A02A42"))
    # ---- a round parade cap, too small for once, held by nothing but hope; pivot under it
    node("hat", [lathe((0, 0, 0), Y, [(.15, .0), (.172, .01), (.165, .12), (.15, .14), (0, .15)], 14).solid(lambda r, c, p: CREAM if r > 2 else BRONZE if r == 0 else "#A02A42", smooth=True), band((0, .02, 0), Y, .162, .022, .04, GOLD, 14), sun((0, .075, .165), Z, .058, "#FFC65A", ORANGE, 8, .02),
                 [sweep([(0, .14, 0), (.0, .24, -.01), (.03, .33, -.05)], [.03, .055, .05, 0], 5, poly(7)).solid(ORANGE, "cloth", True)], ball((0, .15, 0), .04, GOLD, "metal", 8)])
    node("mouth", ball((0, 0, 0), .01, INK, "joint", 4))
    common(node)
    node.done()


# ================================================================ Burtosul
def hammer():
    node = Shelf("hammer")
    PLUM, DEEP, PALE = "#8E2846", "#551636", "#F6DDB8"
    limbs(node, PLUM, DEEP, 1.14, up=.36, fo=.37, th=.18, sh=.18, stout=1.12, pad=False, greave=False)
    tail(node, PLUM, DEEP, 1.25, 4, .2)
    wing(node, .46, .34, BRONZE)
    h = Head(node, PLUM, DEEP, 1.12, .92, 1.06, PALE)
    h.ear(.82)
    h.horns([(.27, .50, -.06), (.40, .55, -.08), (.50, .64, -.10), (.50, .76, -.10)], .066)
    h.parts += [ball((0, .02, .03), (.31, .13, .27), PALE, "paint", 12)]                                      # chins
    h.done()
    # ---- the bell: pivot = the hips, .62 above the ground; four quarters, a hoop at the lip, a collar
    P = [(.76, -.335), (.82, -.31), (.825, -.24), (.76, -.14), (.69, -.0), (.645, .15), (.615, .31), (.575, .45), (.50, .565), (.415, .64)]
    IN = [(r - .055, y + (.0 if i else 0)) for i, (r, y) in enumerate(P)]
    n = 24
    bell, inn = lathe((0, 0, 0), Y, P, n, False).turn(Y, 180 / n), lathe((0, 0, 0), Y, IN, n, False).turn(Y, 180 / n)
    MET, LITE, DARK = "#C07C34", "#E2A348", "#6E4230"
    tone = lambda r, c, p: shade(LITE if r in (1, 7) else MET, .93 + .05 * ((c * 5 + r * 3) % 4))
    for name, sz in (("bella", 1), ("bellb", -1)):
        side = lambda r, c, p: p.x > 0 and p.z * sz > 0
        edge = []
        for d in (Z * sz, X):
            a, b = [d * r + Y * y for r, y in P], [d * r + Y * y for r, y in IN]
            f = [(i, i + 1, i + 1 + len(P), i + len(P)) for i in range(len(P) - 1)]
            edge += [Part(a + b, f, LITE, "metal", orient=False), Part(a + b, [q[::-1] for q in f], LITE, "metal", orient=False)]
        # raised pattern: a row of sun rays round the middle, rivets above
        tri, riv = [], []
        for a in (math.radians(q) for q in (15, 45, 75)):
            q = math.atan2(math.cos(a) * sz, math.sin(a))
            d = V((math.cos(q), 0, math.sin(q)))
            tri.append(plate([(-.085, 0), (.085, 0), (0, .24)], d * .682 + Y * -.0, d + Y * .22, .03, "#F0B452", .01, mat="metal"))
            riv.append(bolt(d * .602 + Y * .375, d + Y * .2, .034, "#F6C063"))
        node(name, [bell.solid(tone, "metal", True, only=side), deform(inn.solid(DARK, "joint", only=side), lambda p: p, True), edge, tri, riv])
    node("hoop", [band((0, -.165, 0), Y, .775, .035, .07, "#EDB04C", 24), band((0, .235, 0), Y, .622, .03, .045, "#EDB04C", 24)])
    node("hoop2", [band((0, .655, 0), Y, .375, .075, .075, "#EDB04C", 20)])
    node("badge", sun((0, 0, 0), Z, .20, "#FFCB66", ORANGE, 12, .035))
    # sleeves: holes for the arms
    node("sleeve", [band((0, 0, 0), X, .125, .045, .10, "#EDB04C", 14), cyl((-.05, 0, 0), (.02, 0, 0), .13, INK, n=12, mat="joint", bevel=.01)])
    # ---- who is inside: a cream belly in striped underwear
    belly = dome((0, .12, .0), (.43, .45, .40), 16, 9)
    pants = lathe((0, 0, 0), Y, [(.30, -.29), (.42, -.20), (.452, -.09), (.452, .0), (.435, .065)], 24, True)
    stripe = lambda r, c, p: "#7B55C4" if c % 4 < 2 else "#FFFFFF"
    leg = lathe((.21, -.21, 0), Y, [(.13, -.10), (.165, -.10), (.18, .02), (.15, .10)], 12, False)
    heart = [(0, -.05), (.05, .0), (.045, .04), (.02, .045), (0, .025), (-.02, .045), (-.045, .04), (-.05, .0)]
    node("body", [belly.solid(lambda r, c, p: PALE if p.z > .10 else PLUM, "paint", True), cloth([pants.solid(stripe, smooth=True), both(leg.solid(lambda r, c, p: "#7B55C4" if c % 4 < 2 else "#FFFFFF", smooth=True)), band((0, .07, 0), Y, .42, .045, .06, "#FFD98C", 18)]),
                  plate(poly(8, .035), (0, .22, .388), (0, .2, 1), .012, SAND, .004), cyl((0, .45, 0), (0, .72, 0), .23, PLUM, n=12, bevel=.02), both(ball((.44, .46, 0), .15, PLUM, "paint", 10)),
                  # a plaster of cloth on the seat
                  cloth(plate(rect(.17, .15, .02), (.12, -.08, -.448), (.28, -.05, -1), .014, "#FFD98C", .004))])
    # ---- the crown of the bell is his hat: with the head pulled in the bell is whole again
    node("hat", [lathe((0, 0, 0), Y, [(.40, -.03), (.435, -.015), (.43, .03), (.36, .105), (.22, .16), (.10, .18), (0, .185)], 18).solid(lambda r, c, p: LITE if r in (1,) else INK if r < 0 else MET, "metal", True), band((0, .0, 0), Y, .405, .045, .055, "#EDB04C", 20),
                 band((0, .30, 0), Z, .085, .05, .075, "#EDB04C", 14), cyl((0, .16, 0), (0, .235, 0), .085, LITE, .06, n=10, mat="metal", bevel=.012)])
    # ---- a beater for gongs: held at 0, handle along +y, felt faces along z that turn gold
    HY, L, RR = .92, .37, .275
    drum = lathe((0, HY, -L), Z, [(.20, .02), (RR, .10), (RR * 1.10, L), (RR, 2 * L - .10), (.20, 2 * L - .02)], 14)
    node("hammer", [cyl((0, -.42, 0), (0, .72, 0), .05, WOOD, n=8, bevel=.01), ball((0, -.46, 0), .085, BRASS, "metal", 8), [band((0, y, 0), Y, .046, .022, .05, BRASS, 10) for y in (-.33, .2)], cyl((0, .56, 0), (0, .68, 0), .085, BRASS, .12, n=10, mat="metal", bevel=.014),
                    soft(drum.plates(lambda k: "#8E2F4A" if k % 2 else "#A63C52", lambda r, c, p: c // 2 if 0 <= r < 4 else None, h=.012, gap=.014, bevel=.01, sink=.02, vary=.04, facet=.02)), drum.grow(-.006).solid("#4C1C30"),
                    [band((0, HY, s * .20), Z, .272, .045, .07, BRASS, 16) for s in (1, -1)],
                    mat("hot", [lathe((0, HY, s * (L - .05)), Z * s, [(.262, .0), (.27, .05), (.225, .11), (.12, .145), (0, .15)], 14, False).solid(CREAM, "hot", True) for s in (1, -1)])])
    common(node, 1.15)
    node.done()


for w in WANT:
    globals()[w]()
