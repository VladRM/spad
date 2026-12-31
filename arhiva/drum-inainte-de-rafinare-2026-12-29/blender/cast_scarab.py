"""The scarab who rolls the ball of stolen things, the two little beetles with the long ladder -> public/models/joc/drum/cast-scarab.glb
    /opt/homebrew/bin/blender -b -P blender/cast_scarab.py
Game axes (x right, y up), see kit.py; a face looks to -z (at the hero). Every node is authored round its own origin and put aside; src/drum/art/cast/scarab.ts melts each into one
geometry. body/head = the teal scarab, body2/head2 = the coral beetles; limb (length 1 down -y, radius 1) and paw are tinted in code; ball and ladder. LAMPS and EYE are repeated there."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

CREAM, INK, BRASS, BRONZE, WHITE = "#F6E7C2", "#1E1730", "#E8A23C", "#A8662C", "#FFFFFF"
for n, m, r in (("hot", 0, .4), ("live", 0, .3), ("wood", 0, .85)):
    material(n, m, r)
rig, G = Rig("drum/cast-scarab"), {}


def node(name, parts):
    i = len(G)
    G[name] = o = V((i % 4 * 30.0, 12 + i // 4 * 30.0, 0))
    rig.node(name, o, move(flat(parts), o))


def mat(name, parts):
    parts = flat(parts)
    for p in parts:
        p.mat = name
    return parts


def lantern(k=1.0):
    """a stolen street lamp, standing on the origin along +y: brass foot and roof, captive violet light between four bars"""
    four = lambda r, h, col, m="metal": lathe((0, 0, 0), Y, [(r[0], h[0]), (r[1], h[1])], 6, True).solid(col, m)
    return scale([
        four((.09, .15), (0, .07), BRASS),
        mat("live", lathe((0, 0, 0), Y, [(.13, .07), (.17, .30)], 6, True).solid("#C9B4FF", "live")),
        [box((math.cos(a) * .17, .185, math.sin(a) * .17), (.04, .25, .04), BRONZE, .01, mat="metal") for a in (PI / 4 + i * PI / 2 for i in range(4))],
        four((.23, .19), (.30, .35), BRONZE), four((.17, .04), (.35, .47), BRASS), ball((0, .50, 0), .055, BRASS, "metal", 6)], k)


def aim(parts, d, r):
    """turn what stands along +y so that it stands along d, its foot r from the origin"""
    d = V(d).normalized()
    m = V((0, 1, 0)).rotation_difference(d).to_matrix()
    return deform(parts, lambda q: m @ q + d * r)


def flush(parts, d, mid, r):
    """a lamp stuck on its side into the ball: its middle (at height mid) lies r from the origin along d, its axis along the surface, so that it is seen whole and hardly sticks out"""
    d = V(d).normalized()
    t = V((0, 1, 0)) - d * d.y if abs(d.y) < .9 else V((0, 0, 1)) - d * d.z
    m = V((0, 1, 0)).rotation_difference(t.normalized()).to_matrix()
    return deform(parts, lambda q: m @ (q - V((0, mid, 0))) + d * r)


# ================================================================ the ball: rolls about x, so things stick out in y/z and hardly at all in x
LAMPS = ((.30, .62, -.72), (-.52, -.18, -.83), (.50, -.72, -.46), (-.42, .72, .52), (.12, -.50, .86), (-.20, .99, -.12))
R = V((.72, .80, .80))
core = geode((0, 0, 0), R, 2)
TONES = ("#A8552F", "#6E3050", "#C58236", "#216A68", "#93402F", "#B98A5E", "#7C4230", "#46365F")
pot = lambda col: [lathe((0, 0, 0), Y, [(.10, 0), (.20, .05), (.22, .17), (.17, .26), (.20, .30)], 10, True).solid(col, "metal", True),
                   lathe((0, 0, 0), Y, [(.17, .27), (.0, .31)], 10, False).solid(INK), tube([(-.19, .22, 0), (-.33, .24, 0), (-.34, .10, 0), (-.20, .08, 0)], .028, BRASS, "metal", 4, 6)]
gear = [( math.cos(a) * r, math.sin(a) * r) for i in range(9) for a, r in ((2 * PI * i / 9, .20), (2 * PI * (i + .2) / 9, .29), (2 * PI * (i + .45) / 9, .29), (2 * PI * (i + .65) / 9, .20))]
loop = lambda o, axis, rad_, col, a0=0, a1=360, r=.04: tube([V(o) + (frame(axis)[0] * math.cos(q) + frame(axis)[1] * math.sin(q)) * rad_ for q in (math.radians(a0 + (a1 - a0) * i / 14) for i in range(15))], r, col, "paint", 5, 14)
node("ball", [
    core.plates(lambda k: TONES[(k[0] * 5 + k[0] // 7) % len(TONES)], h=.06, gap=.05, bevel=.035, vary=.1), core.grow(-.05).solid("#3A2440"),
    [flush(lantern(1.25), d, .31, .87) for d in LAMPS],
    aim(pot("#E58A45"), (-.55, .45, -.70), .70), aim(pot("#C8673A"), (.45, -.15, -.88), .68), aim(pot("#E0A050"), (.15, -.95, .10), .70), aim(pot("#C8673A"), (-.30, .20, .93), .70),
    loop((0, 0, 0), (1, .25, .1), .90, "#35B7A6", 10, 250), loop((.05, .02, 0), (.3, .2, 1), .80, "#F0C23C", 150, 420), loop((0, 0, 0), (.2, 1, .5), .84, INK, 0, 300),
    plate(gear, V((.60, .28, -.52)), (.7, .3, -.6), .09, "#9DA6B8", .02, mat="metal"), plate(gear, V((-.58, -.55, .30)), (-.7, -.55, .4), .09, BRASS, .02, mat="metal"),
    mat("wood", box((-.05, .80, .30), (.14, .50, .12), "#B9824E", .02, rot=(X, 35))), mat("wood", box((.20, -.30, -.78), (.62, .12, .1), "#C9935A", .02, rot=(Z, 28))),
    tube([(.15, .62, .45), (.22, .92, .50), (.24, 1.02, .34), (.24, .96, .22)], .055, "#8FA0B5", "metal", 6, 8), tube([(-.30, -.66, -.45), (-.36, -.92, -.55), (-.20, -.99, -.62)], .055, BRASS, "metal", 6, 6),
])

# ================================================================ the beetles: a fat little body, a big head with big eyes
EYE, ER = V((.21, .07, -.27)), .2


def beetle(tail, shell, light, belly):
    skin = dome((0, 0, 0), (.56, .62, .46), 14, 8)
    back = lambda r, c, p: p.z > -.12
    node("body" + tail, [
        skin.plates(lambda k: shell if k[1] % 2 else light, lambda r, c, p: (r // 2, int(p.x > 0) + 2 * (p.z > .25)) if back(r, c, p) else None, h=.075, gap=.03, bevel=.035),
        skin.plates(belly, lambda r, c, p: None if back(r, c, p) else r, h=.05, gap=.018, bevel=.025),
        skin.grow(-.03).solid(INK, "joint"),
        ring((0, .53, -.02), Y, .24, .085, .1, BRASS, "metal", 14),
        both([bolt((.42, .24, -.34), (.7, .3, -.65), .065, BRASS), ball((.5, .22, -.05), .14, INK, n=8), ball((.3, -.5, -.02), .15, INK, n=8)]),
    ])
    hd = dome((0, 0, 0), (.45, .37, .38), 14, 8)
    node("head" + tail, [
        hd.plates(lambda k: shell, lambda r, c, p: (r // 2, int(p.x > 0)), h=.035, gap=.018, bevel=.022), hd.grow(-.02).solid(INK, "joint"),
        # the light face round the eyes, so that they are seen from far
        both([ring(EYE + V((0, 0, .02)), (0, 0, -1), ER - .015, .055, .07, CREAM, "paint", 14), eyeball(EYE, ER, "#FFFFFF", look=-Z, pupil=WHITE, mat="paint", glint=False)]),
        # the toothed shovel of a scarab
        plate([(-.27, -.02), (-.22, -.12), (-.15, -.07), (-.08, -.16), (0, -.09), (.08, -.16), (.15, -.07), (.22, -.12), (.27, -.02), (.14, .05), (-.14, .05)], (0, -.19, -.34), (0, -.25, -1), .09, BRASS, .022, mat="metal"),
        # feelers with a gold bead each
        both([tube([(.12, .32, -.12), (.2, .58, -.16), (.36, .70, -.20), (.46, .66, -.22)], [.04, .028], shell, "paint", 5, 8), mat("hot", ball((.47, .655, -.22), .075, BRASS, n=8))]),
    ])


beetle("", "#1F9C8E", "#35C2AC", CREAM)
beetle("2", "#E2682F", "#F59240", CREAM)
node("pupil", [ball((0, 0, 0), (.1, .11, .04), INK, "paint", 10), ball((-.032, .038, -.035), (.028, .03, .014), WHITE, "paint", 6)])
node("limb", [sweep([(0, 0, 0), (0, -.3, 0), (0, -1, 0)], [.85, 1.0, .72], 3, poly(7), Z, 0).solid("#E6E0D4", "paint", True)])
node("paw", [ball((0, 0, 0), (.13, .12, .13), "#F2E8D2", "paint", 10), [ball((x, -.02, -.12), (.048, .06, .06), "#F2E8D2", "paint", 6) for x in (-.075, 0, .075)], ring((0, .09, 0), Y, .07, .035, .045, BRASS, "metal", 8)])

# ================================================================ the ladder: on its side, so that it is a ladder from the front; half length 3.6, rails at +-.25
WOOD, WOOD2 = "#F2B457", "#D98F3E"
hang = lambda x: [move(lantern(1.0), (x, .39, -.02)), tube([(x, .28, .09), (x, .43, .06), (x, .41, -.02)], .025, INK, "metal", 4, 5)]
node("ladder", [
    [mat("wood", box((0, y, 0), (7.2, .14, .12), WOOD, .03)) for y in (-.25, .25)],
    [mat("wood", cyl((x, -.24, 0), (x, .24, 0), .055, WOOD2, n=8)) for x in (-3.3 + .55 * i for i in range(13))],
    both([[box((3.58, y, 0), (.14, .18, .16), BRASS, .03, mat="metal") for y in (-.25, .25)], [bolt((x, y, -.06), -Z, .035, BRONZE) for x in (.55, 1.65, 2.75) for y in (-.25, .25)]]),
    hang(-2.2), hang(.05), hang(2.2),
])
rig.export(floor=False)
