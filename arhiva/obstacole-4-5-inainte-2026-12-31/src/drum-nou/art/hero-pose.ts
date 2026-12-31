/** The poses of the hero on the road (hero.ts): what a pose is made of, and all of them. For a right-handed hero looking along -z. */
/**
 * h: hips (offset, then pitch yaw roll; pitch < 0 leans forward, yaw > 0 turns left). c: chest on the hips. n: head, as seen by the world. r: sword hand, l: free hand, both from the foot of the chest, axes of the hero.
 * d: direction of the blade. p, q: where the right, left elbow points. two: the free hand holds the handle too. a, b: right, left foot when it follows the pose (x, height, z, pitch, yaw). live: share of the sword in the plane of the picture.
 * spin, tilt: the whole figure turns, rolls. up: it leaves the floor. glad: happy eyes. tall: stretch (1) or squash (-1).
 */
export const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'nr', 'rx', 'ry', 'rz', 'dx', 'dy', 'dz', 'px', 'py', 'pz', 'lx', 'ly', 'lz', 'qx', 'qy', 'qz', 'two',
  'ax', 'ay', 'az', 'ap', 'aw', 'bx', 'by', 'bz', 'bp', 'bw', 'live', 'spin', 'tilt', 'up', 'glad', 'tall'] as const;
export type Key = typeof KEYS[number];
export type Pose = Float64Array;
export type Part = Partial<Record<Key, number>>;
export const I = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>, N = KEYS.length;
export const def = (base: Pose | null, c: Part): Pose => { const p = base ? base.slice() : new Float64Array(N); for (const k in c) p[I[k as Key]] = c[k as Key]!; return p; };
/** Only some of the numbers: what an act changes; the run goes on underneath. */
export const some = (c: Part) => (Object.keys(c) as Key[]).map((k) => [I[k], c[k]!] as const);
export type Some = ReturnType<typeof some>;
export const add = (p: Pose, s: Some, w: number) => { if (w > 0.001) for (let i = 0; i < s.length; i++) p[s[i][0]] += (s[i][1] - p[s[i][0]]) * w; };
export const toward = (p: Pose, q: Pose, k: number) => { if (k > 0.001) for (let i = 0; i < N; i++) p[i] += (q[i] - p[i]) * k; };
export const MIRROR = (['hx', 'hw', 'hr', 'cw', 'cr', 'nw', 'nr'] as const).map((k) => I[k]);
/** Hands and blade fade by themselves, after the player's sword has had its say. */
export const ARMS = (['rx', 'ry', 'rz', 'lx', 'ly', 'lz', 'dx', 'dy', 'dz', 'live'] as const).map((k) => I[k]);

/** Standing, sword ready: as with the guards. */
export const READY = def(null, {
  hy: -0.1, hp: -0.1, hw: -0.34, cp: -0.1, cw: 0.2, np: 0.08, rx: 0.4, ry: 0.4, rz: -0.44, dx: 0.6, dy: 0.8, dz: -0.15, px: 0.8, py: -0.7, pz: 0.35,
  lx: -0.44, ly: 0, lz: -0.26, qx: -0.8, qy: -0.6, qz: 0.4, ax: 0.31, az: 0.16, aw: -0.7, bx: -0.28, bz: -0.17, bw: 0.18, live: 1,
});
/** A leap across, to the right (the left one is its mirror, but for the arms): leading leg far out, the other one trails, all of him lies in the air. */
export const LEAP = some({ hy: -0.06, hp: -0.42, hw: -0.42, hr: -0.12, cp: -0.12, cw: 0.3, ax: 0.44, ay: 0.16, az: -0.16, ap: 0.15, aw: -0.5, bx: -0.42, by: 0.24, bz: 0.32, bp: -1.2, bw: -0.4, tall: 0.5 });
export const LEAP_ARMS = [some({ lx: -0.62, ly: 0.34, lz: 0.02, qx: -1, qy: -0.2, qz: 0.4 }), some({ lx: -0.58, ly: 0.05, lz: -0.3, qx: -1, qy: -0.2, qz: 0.5 })];
/** The second half of the step aside: the trailing leg comes across in front, he sits down into it. */
export const CROSS = some({ hy: -0.14, hp: -0.3, hw: 0.3, hr: 0.08, cp: -0.16, cw: -0.3, ax: 0.02, ay: 0.06, az: 0.24, ap: -0.9, aw: -0.2, bx: 0.2, by: 0.05, bz: -0.24, bp: 0.12, bw: -0.3, tall: -0.3 });
/** The jump: off the foot, knees up to the chest with the arms wide, reaching for the ground. */
export const PUSH = some({ hy: -0.2, hp: -0.34, cp: -0.2, np: 0.1, lx: -0.5, ly: 0, lz: 0.3, qx: -1, qy: -0.2, qz: 0.5, ax: 0.13, az: -0.04, ap: 0, bx: -0.13, bz: 0.16, bp: -0.5, tall: -1.1 });
export const STRETCH_OUT = some({ hy: 0.03, hp: -0.14, hw: 0.1, cp: 0.12, cw: -0.1, np: 0.2, lx: -0.44, ly: 0.66, lz: -0.22, qx: -1, qy: -0.3, qz: 0.2, ax: 0.12, ay: 0.34, az: -0.26, ap: 0.15, aw: 0, bx: -0.12, by: 0.02, bz: 0.26, bp: -1.2, bw: 0, tall: 1.3 });
export const FLY = some({ hy: 0.02, hp: -0.5, hw: 0.12, hr: 0, cp: -0.3, cw: -0.14, np: 0.02, lx: -0.66, ly: 0.3, lz: -0.06, qx: -1, qy: -0.2, qz: 0.3, ax: 0.27, ay: 0.6, az: -0.3, ap: 0.25, aw: -0.15, bx: -0.29, by: 0.6, bz: 0.02, bp: -0.9, bw: 0.3, tall: -1.1 });
export const REACH = some({ hy: 0, hp: -0.06, hw: 0, cp: -0.02, cw: 0, np: -0.1, lx: -0.66, ly: 0.78, lz: 0.1, qx: -1, qy: -0.3, qz: 0.3, ax: 0.14, ay: 0, az: -0.26, ap: 0.18, aw: 0, bx: -0.13, by: 0.06, bz: 0.06, bp: -0.35, bw: 0, tall: 1.3 });
/** The moment both legs take the weight of the fall: deep in the knees, arms out, chin up. */
export const LANDING = some({ hy: -0.27, hz: 0.06, hp: -0.5, cp: -0.26, np: 0.14, lx: -0.68, ly: 0.12, lz: 0.14, qx: -1, qy: 0.1, qz: 0.5, tall: -1.7 });
/** Something is in his way and the rules have not decided yet. A rock, a cart: heels in the ground, both arms against it, head drawn in. The low log: caught at the shins, the rest of him tips over it. The timber: his head stops, his feet go on. */
export const BRACE = some({ hx: 0, hy: -0.2, hz: 0.2, hp: 0.3, hw: 0, hr: 0, cp: 0.1, cw: 0, cr: 0, np: 0.1, nw: 0, nr: 0.1, rx: 0.5, ry: 0.42, rz: -0.34, dx: 0.55, dy: 0.83, dz: 0.1, px: 1, py: -0.3, pz: 0.3, lx: -0.34, ly: 0.42, lz: -0.5, qx: -1, qy: -0.2, qz: 0.2, ax: 0.24, ay: 0.02, az: -0.36, ap: 0.4, aw: -0.3, bx: -0.24, by: 0.02, bz: -0.18, bp: 0.4, bw: 0.3, live: 0, tall: -1 });
export const SNAG = some({ hx: 0, hy: -0.04, hz: -0.12, hp: -0.72, hw: 0.1, hr: 0, cp: -0.4, cw: 0, cr: 0.1, np: 0.34, nr: -0.1, rx: 0.62, ry: 0.55, rz: -0.24, dx: 0.8, dy: 0.6, dz: -0.1, px: 1, py: -0.2, pz: 0.3, lx: -0.6, ly: 0.6, lz: -0.3, qx: -1, qy: -0.2, qz: 0.3, ax: 0.14, ay: 0.03, az: 0.2, ap: -0.7, aw: 0, bx: -0.15, by: 0.12, bz: 0.36, bp: -1.2, bw: 0.1, live: 0, tall: 0.4 });
export const BONK = some({ hx: 0, hy: -0.14, hz: -0.12, hp: 0.42, hw: 0, hr: 0, cp: 0.28, cw: 0, cr: 0.08, np: 0.5, nr: 0.16, rx: 0.6, ry: 0.3, rz: 0.05, dx: 0.9, dy: 0.4, dz: 0, px: 1, py: -0.3, pz: 0.3, lx: -0.62, ly: 0.36, lz: 0.05, qx: -1, qy: -0.2, qz: 0.3, ax: 0.18, ay: 0.02, az: -0.4, ap: 0.4, aw: -0.1, bx: -0.18, by: 0.02, bz: -0.24, bp: 0.35, bw: 0.1, live: 0, tall: -0.5 });
/** Over the log after all: both feet drawn up behind him. */
export const VAULT = some({ ax: 0.15, ay: 0.34, az: 0.02, ap: -0.7, aw: 0, bx: -0.15, by: 0.36, bz: 0.26, bp: -1.2, bw: 0 });
/** The slide: on one folded leg, the other stretched out far in front, leaning back low under the timber; the free hand drags on the ground, the sword trails flat beside him. */
export const KNEES = some({ hx: -0.02, hy: -0.43, hz: 0.1, hp: 0.52, hw: -0.3, hr: 0.14, cp: 0.12, cw: 0.3, cr: 0.12, np: 0.06, nw: 0, nr: 0.1, rx: 0.56, ry: 0.2, rz: 0.1, dx: 0.93, dy: -0.02, dz: 0.3, px: 0.5, py: -0.6, pz: 0.8, lx: -0.6, ly: -0.24, lz: 0.26, qx: -1, qy: 0.6, qz: 0.3,
  ax: 0.36, ay: 0.03, az: -0.5, ap: 0.5, aw: -0.5, bx: -0.24, by: 0.02, bz: 0.14, bp: -1.45, bw: 0.35, live: 0, tilt: 0.08, tall: -0.4 });
/** Behind the shield of light on the free arm; the sword out of the way. */
export const GUARD = some({ hp: -0.36, cp: -0.16, cw: -0.22, np: 0.06, lx: -0.12, ly: 0.44, lz: -0.5, qx: -1, qy: -0.6, qz: -0.1, rx: 0.56, ry: 0.06, rz: -0.12, dx: 0.8, dy: 0.42, dz: -0.42, px: 0.8, py: -0.4, pz: 0.6, live: 0 });
/** Sword held up with both hands, for the special. */
export const RAISE = some({ hy: -0.04, hp: 0.02, cp: 0.14, cw: 0, np: 0.26, rx: 0.09, ry: 0.84, rz: -0.17, dx: 0.04, dy: 1, dz: 0.1, px: 1, py: -0.1, pz: 0.1, qx: -1, qy: -0.1, qz: 0.1, two: 1, live: 0 });
/** The end of the road: feet apart, chest out, sword to the sky, the other fist on his hip. */
export const PROUD = def(READY, { hy: -0.05, hp: 0.03, hw: 0.16, hr: 0.05, cp: 0.12, cw: 0, np: 0.24, rx: 0.4, ry: 0.92, rz: -0.08, dx: 0.12, dy: 1, dz: -0.02, lx: -0.36, ly: 0.02, lz: -0.06, qx: -1, qy: 0.1, qz: 0.5, ax: 0.32, az: 0.1, aw: -0.6, bx: -0.3, bz: -0.16, bw: 0.3, live: 0, glad: 1 });
export const COIL = def(READY, { hy: -0.24, hp: -0.26, hw: -0.5, cp: -0.24, cw: -0.2, np: -0.1, rx: 0.5, ry: 0, rz: 0.1, dx: 0.75, dy: -0.25, dz: 0.5, lx: -0.4, ly: 0.3, lz: -0.3, live: 0, tall: -0.8, glad: 1 });
export const JOY = def(READY, { hy: 0, hp: 0.04, hw: 0, cp: 0.12, cw: 0, np: 0.2, rx: 0.56, ry: 0.5, rz: -0.2, dx: 0.4, dy: 0.9, dz: -0.1, lx: -0.56, ly: 0.6, lz: -0.05, qx: -1, qy: -0.2, qz: 0.2, ax: 0.26, az: 0.02, aw: -0.4, bx: -0.26, bz: 0, bw: 0.4, live: 0, glad: 1 });
/** Ready to run: low, like a sprinter. */
export const SET = def(READY, { hy: -0.17, hp: -0.42, cp: -0.16, np: -0.02, lx: -0.3, ly: 0.18, lz: -0.42, ax: 0.18, az: 0.24, ap: -0.5, ay: 0.03, aw: -0.1, bx: -0.16, bz: -0.16, bw: 0.05 });

// ───────────── the epic leap (docs/SALT.md): whole poses, one after the other
/** Down to the ground like a sprinter, everything drawn in, eyes on the far side; the free hand on the stones, the sword held out low. */
export const CHARGE = def(READY, { hx: 0, hy: -0.33, hz: 0.12, hp: -0.8, hw: 0, hr: 0, cp: -0.34, cw: 0.1, cr: 0, np: 0.34, nw: 0, nr: 0, rx: 0.6, ry: 0.14, rz: 0.12, dx: 0.88, dy: 0.34, dz: 0.24, px: 0.6, py: 0.3, pz: 0.9, lx: -0.34, ly: -0.3, lz: -0.3, qx: -1, qy: 0.3, qz: 0.4,
  ax: 0.25, ay: 0, az: -0.16, ap: 0, aw: -0.25, bx: -0.23, by: 0.02, bz: 0.34, bp: -0.95, bw: 0.12, live: 0, tall: -1.6 });
/** Off: one straight line from the toes to the tip of the sword. */
export const ROCKET = def(READY, { hx: 0, hy: 0.06, hz: 0, hp: -0.22, hw: 0.1, hr: 0, cp: 0.1, cw: 0.1, cr: 0.1, np: 0.42, nw: 0, nr: 0, rx: 0.3, ry: 0.98, rz: -0.2, dx: 0.16, dy: 0.97, dz: -0.14, px: 1, py: 0, pz: 0.3, lx: -0.5, ly: -0.12, lz: 0.26, qx: -0.8, qy: 0, qz: 0.8,
  ax: 0.1, ay: 0.04, az: 0.2, ap: -1.25, aw: 0, bx: -0.12, by: 0.32, bz: 0.02, bp: -1, bw: 0, live: 0, tall: 3 });
/** Stretched out on the air: chest forward, arms wide like wings, legs long behind him. */
export const SOAR = def(READY, { hx: 0, hy: 0.08, hz: -0.06, hp: -0.98, hw: 0, hr: 0, cp: 0.16, cw: 0, cr: 0, np: 0.18, nw: 0, nr: 0, rx: 0.72, ry: 0.44, rz: -0.12, dx: 0.86, dy: 0.42, dz: -0.28, px: 0.6, py: -0.3, pz: 0.8, lx: -0.76, ly: 0.42, lz: -0.02, qx: -0.6, qy: -0.3, qz: 0.8,
  ax: 0.15, ay: 0.36, az: 0.6, ap: -1.5, aw: 0, bx: -0.16, by: 0.5, bz: 0.5, bp: -1.6, bw: 0, live: 0, tall: 1.2 });
/** Down: legs reach for the ground, one before the other, the sword high behind him, the free arm up. */
export const DIVE = def(READY, { hx: 0, hy: 0, hz: 0.04, hp: -0.12, hw: -0.16, hr: 0, cp: -0.2, cw: -0.1, cr: 0, np: -0.34, nw: 0, nr: 0, rx: 0.5, ry: 0.84, rz: 0.06, dx: 0.5, dy: 0.84, dz: 0.2, px: 1, py: 0, pz: 0.4, lx: -0.7, ly: 0.7, lz: -0.02, qx: -1, qy: -0.1, qz: 0.3,
  ax: 0.17, ay: 0.3, az: -0.34, ap: 0.3, aw: -0.1, bx: -0.17, by: 0.12, bz: 0.26, bp: -0.8, bw: 0, live: 0, tall: 1.4 });
/** Landed: on one knee, fist on the stones, the sword swept out behind; then the head comes up. */
export const KNEEL = def(READY, { hx: 0, hy: -0.24, hz: 0.1, hp: -0.5, hw: 0.2, hr: 0, cp: -0.24, cw: 0.16, cr: -0.1, np: -0.3, nw: 0, nr: 0, rx: 0.68, ry: 0.4, rz: 0.12, dx: 0.84, dy: 0.5, dz: 0.2, px: 0.5, py: 0.3, pz: 0.9, lx: -0.2, ly: -0.4, lz: -0.34, qx: -1, qy: 0.2, qz: 0.2,
  ax: 0.27, ay: 0, az: -0.32, ap: 0, aw: -0.2, bx: -0.2, by: 0.03, bz: 0.36, bp: -1.25, bw: 0.1, live: 0, tall: -1 });
/** At the edge: hanging long by both hands (hero.ts puts them on it), toes against the wall; pulled up to the chest; one knee over it. */
export const DANGLE = def(READY, { hx: 0, hy: 0.02, hz: 0.06, hp: 0.05, hw: 0, hr: 0, cp: 0.02, cw: 0, cr: 0, np: 0.42, nw: 0, nr: 0, rx: 0.26, ry: 0.9, rz: -0.4, dx: 0.62, dy: 0.1, dz: -0.78, px: 0.7, py: -0.5, pz: 0.5, lx: -0.28, ly: 0.9, lz: -0.4, qx: -0.7, qy: -0.5, qz: 0.5,
  ax: 0.13, ay: 0.1, az: 0, ap: -0.5, aw: 0, bx: -0.14, by: -0.02, bz: 0.08, bp: -0.8, bw: 0, live: 0, tall: 2 });
export const HAUL = def(DANGLE, { hy: 0, hz: 0.08, hp: -0.34, cp: -0.2, np: 0.3, px: 0.9, py: 0.1, pz: 0.7, qx: -0.9, qy: 0.1, qz: 0.7, ax: 0.24, ay: 0.36, az: -0.16, ap: -0.3, bx: -0.14, by: 0.02, bz: 0.14, bp: -1, tall: 0 });
export const OVER = def(DANGLE, { hy: -0.12, hz: 0.02, hp: -0.8, cp: -0.3, np: 0.3, px: 0.8, py: 0.5, pz: 0.7, qx: -0.8, qy: 0.5, qz: 0.7, ax: 0.26, ay: 0.12, az: -0.3, ap: -0.1, bx: -0.14, by: 0.2, bz: 0.34, bp: -1.3, tall: -0.6 });
