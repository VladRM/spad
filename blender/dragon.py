"""Level 5: the solar dragon -> public/models/joc/dragon.glb
    /opt/homebrew/bin/blender -b -P blender/dragon.py
Game axes, see kit.py. Body, chest, legs and the detachable armour are authored in place. The head (HO) and the hands (HA) are authored
around their own origins, far away, and put where they belong by src/joc/art/dragon.ts. The nodes i_* are building blocks: code
instances them along curves (neck, tail, arms, wing bones), so all of those cost one draw call per block and material.
Blocks look along +z, are 1 long and about 1 in radius, back = +y, belly = -y."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

RED, DEEP, GOLD, PALE, BONE = "#A91D36", "#78182F", C.dragonGold, "#F2C46A", "#EAD3A8"
SUN, HOT, AMBER = "#FFC02C", "#FFF0B0", "#FF8A1E"
rig = Rig("dragon")
P = lambda x, y, z: V((x, y, z))


def rhomb(w, h, top=.42):
    """diamond outline, the wide point a little above the middle"""
    return [(0, -h), (w, h * (top - .3)), (0, h), (-w, h * (top - .3))]


def gem(o, n, w, h, t=.12, rim="metal"):
    """gold frame around a faceted light"""
    o, n = V(o), V(n).normalized()
    k = lambda q: [(a * q, b * q) for a, b in rhomb(w, h)]
    x, y, _ = frame(n)
    out = [plate(k(1), o, n, t * .7, shade(GOLD, .6), .05, mat=rim), plate(k(.86), o, n, t * 1.25, GOLD, .06, mat=rim)]
    q, c = k(.62), o + n * (t * 1.25 + .1)
    rimp = [o + n * (t * 1.25 + .012) + x * a + y * b for a, b in q]
    for i, col in enumerate((AMBER, SUN, HOT, SUN)):              # four facets, light from the upper left
        out.append(Part([rimp[i], rimp[(i + 1) % 4], c], [(0, 1, 2)], col, "glow", orient=False))
    s = [(0, -.42 * h), (.1 * w, -.02 * h), (.4 * w, .06 * h), (.1 * w, .14 * h), (0, .5 * h), (-.1 * w, .14 * h), (-.4 * w, .06 * h), (-.1 * w, -.02 * h)]
    out.append(plate(s, c - n * .03, n, .04, "#FFFFFF", .005, mat="glow"))
    return out


# ------------------------------------------------------------ hips and chest
hips = dome((0, 1.6, -.3), (1.0, .95, .9), 12, 5)
front = lambda c, n, k: c <= k or c >= n - k
rig.node("body", (0, 1.6, -.3), armour(hips, lambda k: BONE if k[0] == "f" else RED,
         lambda r, c, p: ("f", r) if front(c, 12, 1) else (r, (c + r % 2) // 2 % 6), h=.08))


def torso(p):                                                    # broad shoulders, keel in front
    k = 1 + .16 * max(0, (p.y - 2.6) / 1.4)
    return P(p.x * k, p.y, p.z + (.16 * max(0, 1 - abs(p.x) / .7) if p.z > 0 else 0))


chest = dome((0, 3.0, -.25), (1.62, 1.3, 1.25), 14, 6).deform(torso)
rig.node("chest", (0, 2.1, -.3), [
    armour(chest, lambda k: BONE if k[0] == "f" else (shade(RED, .7) if k[0] == "g" else RED if k[0] % 2 else DEEP),
           lambda r, c, p: ("f", r) if front(c, 14, 1) else ("g", r, c > 7) if c in (2, 12) and r in (2, 3, 4) else (r, (c + r % 2) // 2 % 7), h=.1),
    ring((0, 4.05, -.25), Y, .62, .2, .2, GOLD), cyl((0, 3.7, -.25), (0, 4.25, -.25), .6, C.joint, mat="joint"),
    both([ball((1.5, 3.5, -.05), .46, C.joint), ball((1.05, 3.85, -.85), .4, C.joint)]),
    [horn([(0, y, -1.35), (0, y + .35, -1.75), (0, y + .55, -2.0)], [(.1, .3), (.08, .2), 0], DEEP, 3, up=Z) for y in (2.7, 3.4)],
], parent="body")
rig.node("diamond", (0, 3.0, 1.2), gem((0, 3.0, 1.2), (0, .02, 1), .74, 1.0, .16), parent="chest")

# ------------------------------------------------------------ legs: big haunches, feet with three gold claws
haunch = dome((1.2, 1.35, .05), (.6, .82, .86), 10, 5).turn(X, -22, (1.2, 1.35, .05))
rig.pair("thigh", (1.0, 1.65, -.1), armour(haunch, lambda k: RED if k[0] else DEEP, lambda r, c, p: (r // 2, (c + 1) // 2 % 5), h=.08), parent="body")
F = P(1.32, .42, .85)
rig.pair("foot", (1.3, .75, .45), [
    armour(dome(F + P(0, .05, -.1), (.46, .36, .62), 10, 4), RED, lambda r, c, p: (r // 2, (c + 1) // 2 % 5), h=.06), limb((1.25, 1.1, .1), F + P(0, 0, -.2), .3, .32, DEEP, 1),
    [horn([F + P(x, .08, .35), F + P(x * 1.3, .1, .7), F + P(x * 1.4, -.26, .98)], [(.17, .18), (.15, .16), .01], GOLD, 4, per=4, gap=0, mat="metal") for x in (-.3, 0, .3)]], parent="thigh")

# ------------------------------------------------------------ armour that comes off (paint only: one draw call each)
sheet = lambda o, n, out, col, trim=GOLD, t=.1: [plate([(a * 1.1, b * 1.1) for a, b in out], o, n, t * .7, trim, .04), plate([(a * .9, b * .9) for a, b in out], o, n, t * 1.5, col, .05)]
rig.node("piece_0", (0, 1.75, .85), [sheet((0, 1.72, .88), (0, -.18, 1), [(0, -.66), (.42, -.2), (.6, .34), (-.6, .34), (-.42, -.2)], RED), bolt((0, 1.72, 1.04), Z, .13, HOT, "paint")], parent="body")
paul = dome((1.72, 3.62, .02), (.72, .6, .74), 10, 5, lat0=-20).turn(Z, -24, (1.72, 3.62, .02))
rig.pair("piece_1", (1.4, 3.6, 0), [paul.plates(lambda k: GOLD if k[0] == 0 else RED, lambda r, c, p: None if r < 0 else (0, c // 2) if r == 0 else (1 + (r - 1) // 2, (c + 1) // 2 % 5), h=.09),
         paul.grow(-.03).solid(DEEP, only=lambda r, c, p: r >= 0),
         horn([(2.0, 4.0, 0), (2.35, 4.35, -.05), (2.42, 4.75, -.12)], [(.2, .24), (.14, .17), 0], GOLD, 3, per=3)], parent="chest")
rig.pair("piece_5", (1.4, 1.6, .5), [plate([(-.42, -.4), (0, -.62), (.42, -.4), (.46, .3), (0, .56), (-.46, .3)], (1.36, 1.55, .72), (.32, .16, 1), .1, GOLD, .04),
         plate([(-.32, -.32), (0, -.5), (.32, -.32), (.36, .24), (0, .44), (-.36, .24)], (1.36, 1.55, .72), (.32, .16, 1), .2, RED, .06)], parent="thigh")

# ------------------------------------------------------------ hands, around HA; the arm comes from behind (-z)
HA = P(12, 10, 0)
h = lambda x, y, z: HA + P(x, y, z)
cuff = lathe(h(0, 0, -.95), Z, [(.5, 0), (.6, .1), (.66, .5), (.56, .62)], 10, False)
rig.pair("piece_3", h(0, 0, -.6), [cuff.plates(lambda k: GOLD if k[0] != 1 else RED, lambda r, c, p: (r, (c + 1) // 2 % 5), h=.08), cuff.grow(-.04).solid(DEEP)])
palm = dome(h(0, 0, .05), (.62, .46, .58), 10, 5)
rig.pair("hand", HA, [armour(palm, lambda k: RED, lambda r, c, p: (r // 2, (c + 1) // 2 % 5), h=.08), cyl(h(0, 0, -.7), h(0, 0, 0), .34, C.joint, mat="joint")])


def finger(x, z, s, spread):
    k, d = h(x, .04, z), P(spread, 0, 0)
    return [dome(k, (.33 * s, .36 * s, .44 * s), 8, 4).plates(RED, lambda r, c, p: (r // 2, 0) if r >= 2 else (0, 0), h=.05, gap=.04), dome(k, (.33 * s, .35 * s, .43 * s), 8, 4).solid(DEEP),
            horn([k + P(0, .02, .22), k + d * .6 + P(0, .06, .66 * s), k + d + P(0, -.28 * s, .98 * s), k + d * 1.1 + P(0, -.8 * s, .92 * s)], [(.27 * s, .27 * s), (.25 * s, .25 * s), (.17 * s, .17 * s), .012], GOLD, 6, per=6, gap=0, mat="metal")]


rig.pair("fingers", h(0, 0, .35), [finger(-.55, .4, .95, -.24), finger(0, .6, 1.12, 0), finger(.55, .4, .95, .24),
         turn(finger(-.62, -.05, .8, -.1), Z, -38, h(-.5, 0, 0))], parent="hand")

# ------------------------------------------------------------ head, around HO; looks along +z, the neck comes from behind
HO = P(0, 12, 0)
g = lambda x, y, z: HO + P(x, y, z)


def ringpts(z, w, T, B, flatten=.5):
    q = T - B
    half = [(w * .55, B), (w * .95, B + .3 * q), (w, B + .62 * q), (w * flatten, T - .07 * q)]
    pts = [(0, B)] + half + [(0, T)] + [(-a, b) for a, b in reversed(half)]
    return [g(a, b, z) for a, b in pts]


skull = loft([ringpts(-1.05, .45, .5, -.25), ringpts(-.6, .8, .86, -.42), ringpts(0, .96, 1.0, -.5), ringpts(.48, .86, .86, -.5), ringpts(.8, .5, .4, -.48),
              ringpts(1.25, .4, .1, -.48, .6), ringpts(1.68, .32, -.08, -.5, .62), ringpts(1.92, .2, -.24, -.6, .5), ringpts(2.1, .06, -.42, -.78, .5)])
rig.node("head", HO, [
    armour(skull, lambda k: DEEP if k[0] == "u" else RED,
           lambda r, c, p: ("u", r // 3) if c in (0, 9) and 0 <= r < 6 else ("nose", 0) if r >= 5 else ("back", 0) if r < 0 else (r if r < 3 else 3 if r < 4 else 4, "t" if c in (4, 5) else "tl" if c in (3,) else "tr" if c in (6,) else c < 5), h=.07, gap=.05),
    gem(g(0, .74, .84), (0, .62, 1), .34, .52, .1),
    # crest plates climbing behind the gem
    horn([g(0, .92, .42), g(0, 1.32, .3), g(0, 1.72, -.05), g(0, 1.8, -.4)], [(.36, .2), (.32, .2), (.18, .12), 0], RED, 4, per=2, up=Z),
    both([
        horn([g(.36, .78, .3), g(.58, 1.12, .3), g(.5, 1.55, .15), g(.72, 2.05, -.1)], [(.2, .2), (.18, .18), (.12, .12), .01], GOLD, 7, per=3, mat="metal"),
        horn([g(.8, .52, 0), g(1.25, .5, .05), g(1.62, .82, .05), g(1.62, 1.35, -.05), g(1.36, 1.72, -.15)], [(.27, .25), (.25, .24), (.2, .2), (.12, .12), .01], GOLD, 8, per=3, mat="metal"),
        horn([g(.55, .95, -.3), g(1.0, 1.35, -.5), g(1.18, 1.85, -.8)], [(.24, .16), (.18, .12), 0], DEEP, 3, per=3),
        # cheek frill: three flat golden blades
        horn([g(.82, .12, .15), g(1.3, .22, .05), g(1.78, .42, -.2)], [(.2, .1), (.17, .08), .005], GOLD, 3, per=3, up=Y, mat="metal"),
        horn([g(.8, -.14, .25), g(1.25, -.14, .15), g(1.72, -.08, -.1)], [(.19, .1), (.15, .08), .005], GOLD, 3, per=3, up=Y, mat="metal"),
        horn([g(.68, -.38, .35), g(1.05, -.5, .3), g(1.4, -.62, .1)], [(.15, .1), (.12, .07), .005], GOLD, 3, per=3, up=Y, mat="metal"),
        plate([(0, -.2), (.42, -.05), (.44, .1), (.06, .1)], g(.42, -.3, 1.0), (.45, .25, 1), .1, RED, .04),       # cheek bone under the eye
        ball(g(.17, -.13, 1.84), (.075, .055, .08), C.ink, "joint", 8),
        horn([g(.3, -.48, 1.62), g(.3, -.6, 1.66), g(.29, -.74, 1.66)], [.075, .065, .03], BONE, 2, per=2, gap=0)]),      # one small round tooth on each side
    dome(g(0, -.42, .75), (.42, .3, .9), 10, 4).solid(AMBER, "glow", True)])
jaw = loft([[g(a * w, b, z) for a, b in ((0, -.86 + d), (.7, -.8 + d), (1, -.6 + d * .4), (.8, -.5), (0, -.5), (-.8, -.5), (-1, -.6 + d * .4), (-.7, -.8 + d))]
            for z, w, d in ((0, .62, .1), (.6, .56, 0), (1.2, .4, .04), (1.6, .28, .08), (1.84, .1, .14))])
rig.node("jaw", g(0, -.42, .05), [jaw.plates(lambda k: RED if k == 1 else DEEP, lambda r, c, p: None if c in (3, 4) and 0 <= r < 4 else 0 if r < 2 else 1, h=.05, gap=.05),
    jaw.grow(-.02).solid(DEEP, only=lambda r, c, p: c not in (3, 4)), jaw.grow(-.01).solid(lambda r, c, p: SUN if r > 1 else AMBER, "glow", only=lambda r, c, p: c in (3, 4) and 0 <= r < 4),
    both(horn([g(.8, -.62, .1), g(.95, -.85, .15), g(1.02, -1.12, .05)], [(.16, .1), (.11, .07), .005], GOLD, 3, per=3, up=Z)),
    horn([g(0, -.78, 1.5), g(0, -1.0, 1.62), g(0, -1.18, 1.55)], [.12, .09, .01], GOLD, 3, per=3, up=Z)], parent="head")
fc = g(0, -.74, 1.3)                                            # a burst seen from the front: tongues around three nested lights
rig.node("flame", fc, [[sweep([fc, fc + P(.36 * math.cos(a), .3 * math.sin(a), .3), fc + P(q * math.cos(a + .25), q * .85 * math.sin(a + .25), .55)], [.2, .17, 0], 3, poly(6)).solid(AMBER, "glow")
                        for a, q in ((math.radians(q), (.78, .6, .7)[i % 3]) for i, q in enumerate((-205, -165, -125, -90, -55, -15, 25)))],
                       dome(fc + Z * .2, (.4, .3, .42), 10, 6).solid(AMBER, "glow"), dome(fc + Z * .42, (.3, .22, .3), 10, 6).solid(SUN, "glow"), dome(fc + Z * .6, (.19, .16, .18), 8, 5).solid(HOT, "glow")], parent="head")
E, ER = g(.55, .19, .8), .42
rig.pair("eye", E, [eyeball(E, ER, "#5A3A2C", size=1.12, glint=False), plate(poly(8, .07), E + P(-.115, .15, .385), (-.27, .36, 1), .02, C.white, .005, mat="gloss")], parent="head")
rig.pair("lid", E, eyelid(E, ER, DEEP), parent="head")
rig.pair("low", E, turn(eyelid(E, ER, RED), Z, 180, E), parent="head")
rig.pair("brow", g(.5, .55, .9), [horn([g(.1, .4, 1.2), g(.45, .56, 1.26), g(.9, .74, 1.0), g(1.2, .98, .45)], [(.08, .1), (.12, .2), (.11, .2), .01], RED, 5, per=5, gap=0, bevel=.05)], parent="head")

# ------------------------------------------------------------ building blocks
Q = lambda i: P(-14, 10, i * 5)
s = lathe(Q(0), Z, [(.86, -.55), (.98, -.3), (1.06, .42), (.94, .55)], 12, False)
rig.node("i_seg", Q(0), [s.plates(lambda k: BONE if k == "b" else RED if k == "t" else shade(RED, .82), lambda r, c, p: "b" if c in (8, 9, 10) else "t" if c in (2, 3, 4) else c in (0, 1, 11), h=.1, gap=.09, bevel=.06),
                         cyl(Q(0) - Z * .62, Q(0) + Z * .62, .84, C.joint, n=10, mat="joint"), horn([Q(0) + P(0, 1.0, .1), Q(0) + P(0, 1.42, -.2), Q(0) + P(0, 1.78, -.75)], [(.16, .5), (.12, .34), 0], DEEP, 3, per=3, up=Z)])
s = sweep([Q(1) - Z * .5, Q(1) + Z * .5], [.92, 1.04], 1, OCT, Y, 0)
rig.node("i_sleeve", Q(1), [s.plates(RED, lambda r, c, p: c // 2 if r == 0 else None, h=.1, gap=.08, bevel=.07), cyl(Q(1) - Z * .72, Q(1) + Z * .72, .74, C.joint, n=10, mat="joint")])
s = sweep([Q(2) - Z * .5, Q(2) + Z * .5], [1.0, .94], 1, OCT, Y, 0)
rig.node("i_bar", Q(2), s.plates(C.white, lambda r, c, p: 0, h=.06, gap=.05, bevel=.12, mat="metal", vary=0))
rig.node("i_tip", Q(3), horn([Q(3) - Z * .5, Q(3), Q(3) + P(0, -.5, .5)], [1.15, .85, .02], C.white, 4, per=4, gap=0, mat="metal", vary=0))
rig.node("i_hub", Q(4), [cyl(Q(4) - Z * .5, Q(4) + Z * .42, 1.0, GOLD, n=12, bevel=.14, mat="metal", smooth=False), ring(Q(4) + Z * .46, Z, .56, .3, .22, PALE, n=12),
                         cyl(Q(4) - Z * .62, Q(4) + Z * .44, .7, C.joint, n=12, mat="joint"), dome(Q(4) + Z * .42, (.54, .54, .2), 10, 4).solid(SUN, "glow", True), dome(Q(4) + Z * .56, (.3, .3, .12), 8, 4).solid(HOT, "glow", True)])
fin = [plate([(0, .9), (-.5, .15), (-.28, -.9), (.28, -.9), (.5, .15)], Q(5) - Y * .1, Y, .2, GOLD, .06, up=Z, back=True)]
rig.node("i_fan", Q(5), [fin, [turn(fin, Y, a, Q(5) - Z * .9) for a in (-48, 48)]])
rig.export()
