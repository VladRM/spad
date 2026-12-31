/**
 * The 'girder': the arm of an orrery, a machine that shows the way of the planets: a thick beam of light bronze across the whole road at the height of his head, three ringed planets on it, its lower edge one bright warm line, empty below: duck. It hangs between two posts on the balustrades in which cogs run.
 * When it is first seen the arm still stands up at its post; the cogs let go, it swings down and locks level with a clang, 1.8 s before the touch at the latest: from then on its height (underside 1.27) is clear and does not change. The planets go on turning.
 * What the great dragon sets off (thrown) stands there too from the beginning; it is only his blow that lets it fall. Right before the lens it melts away. No face, no light (docs/POD.md).
 */
import { Quaternion } from 'three';
import { clamp, mix, smooth, WHITE, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, clang, flying, GONE, knock, leaving, memory, press, SCRAP, shudder, sparks } from './heavy.ts';

/** Height and distance from the middle of the hinge (underside of the arm: 0.12 below it); how far up the arm stands; it falls from .. to these seconds before the touch. */
const HINGE = 1.39, SIDE = 3.55, POST = 3.82, RAISED = 1.0, FROM = 2.65, DOWN = 2.02;
/** The planets: place along the arm, radius, colour, how fast they turn. The big ones at the posts, the small one between two lanes: none may hide who comes next. blender/pod_cast.py has their sockets. */
const PLANETS: readonly (readonly [number, number, Tone, number])[] = [[0.85, 0.46, [1, 0.42, 0.06], -1.5], [4.40, 0.23, [0.90, 0.10, 0.12], 3.4], [6.20, 0.35, [0.36, 0.16, 0.86], 2.6]];
/** The cogs of a post: across, up from the hinge, radius, how fast (they mesh). */
const COGS: readonly (readonly [number, number, number, number])[] = [[0, 0.06, 0.45, 1], [0.05, 0.78, 0.28, -1.6], [-0.05, -0.41, 0.22, -2.05]];
const P = V(), A = V(), H = V(), B = V(), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion(), QP = new Quaternion();
/** How far up the arm stands `left` seconds before the touch: it falls faster and faster, jumps once in its lock. */
const raised = (left: number) => { if (left > DOWN) return RAISED * (1 - clamp((FROM - left) / (FROM - DOWN)) ** 2); const u = (DOWN - left) / 0.24; return u < 1 ? 0.07 * Math.sin(u * Math.PI) : 0; };

const make: MakeActor = async (kit) => {
  const arm = await heavyShape(kit, 'arm', 3, true, true), planet = await heavyShape(kit, 'planet', 9, false, true), post = await heavyShape(kit, 'post', 6, true), cog = await heavyShape(kit, 'cog', 18), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // thrown: the rules bring it from the dragon; it stands where it will be
    const seen = f.hero.z + Math.max(0, o.left) * f.speed; if (air > 0 && m.puff === 0) { m.puff = 1; m.z0 = seen; } const base = air > 0 ? mix(o.z, m.z0, smooth(air, 0, 0.3)) : o.z, near = air > 0 ? base : press(o, m, f, 2.6, 0.55, o.left < 1.2 && f.v.hero.act !== 'duck' ? 1 : 0);
    const side = o.id % 2 ? 1 : -1, far = Math.abs(f.hero.x - side * SIDE), ring = shudder(m, f), here = appear(o), haze = 1 - smooth(here, 0, 0.6); let up = over ? 0 : raised(o.left), swing = 0;
    // the posts stand; what gives way is the arm: it is pushed open like a gate
    const push = over && o.state !== 'hit' ? 0 : near - base; if (o.state !== 'hit') { swing = Math.min(0.6, push / Math.max(1.6, far)); m.vyaw = swing; }
    // he is through: it lifts so far over his place that the lens passes below it; who squatted early may stand again already
    if (o.state === 'passed') up = Math.asin(clamp(Math.max(m.hz, m.hz = f.v.hero.act === 'duck' ? 0.3 : 0.6) / far)) * smooth(s, -0.02, 0.09);
    if (o.state === 'hit') { knock(kit, o, m, f, 1.3, SCRAP); if (s < 0.05 && f.g > 0) sparks(kit, f.hero.x, 1.4, m.hz, 6, 0, 1.2); up = 0.95 * (1 - Math.exp(-s * 10)) + 0.04 * Math.sin(s * 24) * Math.exp(-s * 5); swing = m.vyaw * Math.exp(-s * 6); }
    if (!over && o.left <= DOWN && !m.falling) { m.falling = true; if (o.left > DOWN - 0.3 && f.g > 0) for (let e = -1; e <= 1; e += 2) sparks(kit, e * SIDE, HINGE, base - 0.25, 14, -e, 1.2); }
    if (!over && up > 0.02 && f.g > 0 && (m.foot += f.g) > 0.07) { m.foot = 0; sparks(kit, side * SIDE, HINGE, base - 0.2, 3, -side, 0.8); }
    // its hinge at `side`; it reaches to the other one
    const slide = push - Math.sin(swing) * far; H.set(side * SIDE, HINGE + ring * 0.015, base + (o.state === 'hit' ? 0 : slide)); Q.setFromAxisAngle(Y, side * swing); if (side > 0) Q.multiply(QB.setFromAxisAngle(Y, Math.PI)); Q.multiply(QB.setFromAxisAngle(Z, up + ring * 0.01));
    let i = arm.put(H, Q, 1); arm.color(i, WHITE, 1); dress(arm, i, H, f, Math.abs(ring), haze);
    for (const [at, r, tone, fast] of PLANETS) { P.set(at, 0.56 + r, 0).applyQuaternion(Q).add(H); QP.copy(Q).multiply(QB.setFromAxisAngle(Z, 0.10 * Math.sin(f.t * 2 + at))).multiply(QB.setFromAxisAngle(Y, f.t * fast + m.seed)); i = planet.put(P, QP, r); planet.color(i, tone, 1); dress(planet, i, P, f, Math.abs(ring), haze); }
    m.turn += f.g * (up > 0.02 ? 5 : 1.1);
    for (let e = -1; e <= 1; e += 2) {
      A.set(e * POST, 0, base); i = post.put(A, Q.identity(), 1); post.color(i, WHITE, 1); dress(post, i, A, f, 0, haze); kit.shade(e * POST, base + 0.3, 1.1, 1, 0, here * leaving(o, f, base));
      for (const [x, y, r, fast] of COGS) { B.set(e * (POST - 0.08) + x, HINGE + y, base - 0.04); i = cog.put(B, QB.setFromAxisAngle(Z, e * m.turn * fast + (fast < 0 ? 0.26 : 0)), r); cog.color(i, WHITE, 1); dress(cog, i, B, f, 0, haze); }
    }
    // the shadow of the arm on the paving: soft, dark, apart from it; it closes over the road as the arm comes down
    const c = Math.cos(up); for (let e = 0; e <= 8; e++) { const along = 0.75 + e * 0.7; kit.shade(side * (SIDE - along * c), base + push, 1.2, 0.85, 0, 0.55 * (1 - 0.6 * smooth(up, 0.1, 0.9)) * (over ? 1 - smooth(s, 0, 0.4) : here) * leaving(o, f, base)); }
  };
  return { kinds: ['girder'], draw, onEvent(e, o, f) { if (e.type === 'clank' && o?.kind === 'girder') clang(kit, o, minds.of(o, f), f, 1.4, 2.8); }, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
