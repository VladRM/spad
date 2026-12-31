"""The round platform of the fight with the Sun Dragon (docs/SOLAR.md) -> public/models/joc/solar_arena.glb       /opt/homebrew/bin/blender -b -P blender/solar_arena.py
The crown of the giant collector, seen from all sides: middle of the floor = origin, y up, angle a = (sin a, 0, cos a); the sun stands at 0, the bridge leaves at 135. The floor itself is a shader: src/solar/art/arena-floor.ts.
Nodes: rail (low: nothing above 1 before radius 21), petals (the golden bowl and the points of the crown around it), bumper (one, at angle 0; the code lays 12), bumper_light."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duel_lib import *
rig, R, GATE = Rig("solar_arena"), 15.15, 135
at = lambda a, r=R, y=0.: V((math.sin(math.radians(a)) * r, y, math.cos(math.radians(a)) * r))
band = lambda prof, a0, a1, n, col, mat="paint": loft([[at(a0 + (a1 - a0) * i / n, r, y) for r, y in prof] for i in range(n + 1)], a1 - a0 < 359).solid(col, mat)

# ── kerb, posts with lamps that look inwards, curved hand rail; at GATE the bridge leaves
STEP, H, OPEN = 15, .78, 13
parts = [band(((14.45, -.4), (14.45, .05), (14.62, .16), (15.6, .16), (15.8, .02), (15.8, -.7)), 0, 360, 96, lambda a, b, p: TRIM if b == 1 else shade(PALE if b == 2 else STONE, 1 if a % 4 < 2 else .92)),
         band(((15.55, -.5), (16.5, -.75), (16.6, -1.1), (15.9, -2.6), (13, -3.4)), 0, 360, 48, lambda a, b, p: TRIM if b == 1 else shade(DEEPST, 1 if a % 2 else .88))]
posts = [GATE + OPEN + (360 - 2 * OPEN) * i / 22 for i in range(23)]
for i, a in enumerate(posts):
    big = i in (0, 22); w = 1.12 if big else .86
    parts.append(post(at(a), a + 180, H - .28 if not big else H - .2, w, 1))
    if i:
        a0 = posts[i - 1]; q = 6
        parts += [band(((R - .2, H - .28), (R - .23, H - .1), (R - .1, H), (R + .1, H), (R + .23, H - .1), (R + .2, H - .28)), a0, a, q, lambda k, b, p: shade(PALE, 1.08 if b == 2 else .95)),
                  band(((R - .05, H - .01), (R - .05, H + .04), (R + .05, H + .04), (R + .05, H - .01)), a0, a, q, TRIM, "metal"),
                  band(((R - .09, .3), (R - .09, .42), (R + .09, .42), (R + .09, .3)), a0, a, q, DEEPST)]
        m = (a0 + a) / 2; parts.append(turn(box((0, .42, R), (.34, .5, .24), DEEPST, .05), Y, m))
# the gate: a low bronze bar with a light on it
parts += [band(((R - .07, .4), (R - .07, .54), (R + .07, .54), (R + .07, .4)), GATE - OPEN, GATE + OPEN, 6, TRIM, "metal"), band(((R - .13, .52), (R - .13, .6), (R + .13, .6), (R + .13, .52)), GATE - OPEN * .72, GATE + OPEN * .72, 6, CYAN, "glow")]
rig.node("rail", (0, 0, 0), parts)

# ── the bowl: twelve golden petals, between them ribs that end in the points of the crown
bow = lambda r: -2.7 + 3.0 * max(0, (r - 16.2) / 11.5) ** 1.9
ROWS = [(16.2, 12.2), (19.4, 12.6), (22.4, 12.8), (25., 12.9), (26.6, 12.7), (27.3, 11.9)]      # radius, half angle
out = []
for k in range(12):
    mid = 30 * k + 15
    if abs(mid - GATE) < 1: rows = ROWS[:3]          # low before the bridge
    else: rows = ROWS
    n = 6
    s = loft([[at(mid - h + 2 * h * j / n, r, bow(r) + .35 * abs(2 * j / n - 1) ** 2) for j in range(n + 1)] for r, h in rows], False)
    s.f, s.cell = zip(*[(q, c) for q, c in zip(s.f, s.cell) if c[1] < n]); s.f, s.cell = [tuple(q) for q in s.f], list(s.cell)
    if sum((s.v[q[1]] - s.v[q[0]]).cross(s.v[q[2]] - s.v[q[0]]).y for q in s.f) < 0: s.f = [q[::-1] for q in s.f]
    out += [s.plates(lambda c: PANEL if c[1] % 2 else shade(PANEL2, 1.08), lambda a, b, p: (0 if a < 1 else 1 if a < 3 else 2, b if a < 3 else b // 2), gap=.09, h=.1, bevel=.06, sink=.1, mat="gloss", vary=.12, facet=.015), s.solid("#5A3A2C", "joint")]
    e = [[at(mid + g * h, r, bow(r) + .42) for r, h in rows] for g in (-1, 1)] + ([] if len(rows) < 4 else [[at(mid - 11.9 + 23.8 * j / 6, 27.35, bow(27.3) + .1 + .35 * abs(j / 3 - 1) ** 2) for j in range(7)]])
    out += [sweep(p, [(.13, .16)] * len(p), 8, rect(2, 2, .4), smooth=0).solid(GOLD, "metal") for p in e]
for k in range(12):
    a = 30 * k; big = k % 2 == 0
    low = abs((a - GATE + 180) % 360 - 180) < 16
    top = 5.0 if big else 3.5
    path = [(0, bow(17) + .1, 17), (0, bow(21.5) + .25, 21.5), (0, bow(25) + .5, 25), (0, 1.9, 27.4), (0, top * .72, 28.2), (0, top, 27.5)]
    size = [(.42, .5), (.44, .5), (.55, .55), (.6, .55), (.36, .36), .04]
    if low: path, size = path[:3] + [(0, .9, 26.2)], size[:3] + [.06]
    p = [horn(path, size, GOLD, 9, per=3, section=OCT, mat="metal", up=X)]
    if not low: p += [box((0, bow(25.4) + .5, 25.4), (1.7, .9, 1.5), DEEPST, .16, (.8, .8)), plate(rect(.62, .5, .14), (0, bow(25.4) + .55, 24.62), -Z, .12, AMBER, .03, mat="glow")]
    out.append(turn(p, Y, a))
rig.node("petals", (0, 0, 0), out)

# ── bumper: a flat piece of the floor's ring, it jumps up when he runs into it
W = 12.2
rig.node("bumper", (0, 0, 0), [band(((7.62, -.5), (7.62, .0), (7.72, .05), (8.3, .05), (8.4, .0), (8.4, -.5)), -W, W, 6, lambda a, b, p: "#5E5264" if b == 2 else "#8A5E3C" if b in (1, 3) else "#4A4666")] + [turn(box((0, .055, 8.01), (.4, .05, .5), "#8A5E3C", .02, mat="metal"), Y, k * (W - 2.6)) for k in (-1, 1)])
rig.node("bumper_light", (0, 0, 0), [band(((7.93, .03), (7.93, .068), (8.08, .068), (8.08, .03)), -W * .6, W * .6, 5, AMBER, "glow"), band(((7.60, -.42), (7.60, -.12), (7.64, -.12), (7.64, -.42)), -W * .92, W * .92, 6, AMBER, "glow")])
rig.export(floor=False, cull=False)
