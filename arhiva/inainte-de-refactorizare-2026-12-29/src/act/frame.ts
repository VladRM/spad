/** Numbers shared by the rules and the picture. World units, seconds, radians. */
export const ARENA = {
  /** Walkable floor; the low rail stands outside of it; nothing taller than 1 between 13 and 19 (the camera flies there). */
  floor: 13.5,
  /** The boss never leaves this circle; at its edge stand the bumpers that stop a charge (low, part of the floor design). */
  boss: 7,
} as const;
export const HERO = {
  /** Usual distance from the middle of the boss / while striking. */
  ring: 6.4, close: 4.3,
  tall: 1.65, ducked: 0.95, jump: 1.35, airtime: 0.72,
  dashArc: 0.5, dashTime: 0.34, run: 0.62 /* rad/s around the boss while the step is held */,
} as const;
export const BOSS = {
  /** Size of the body: half width without claws, height without tail. */
  radius: 2.6, height: 3.2,
  /** |rel| below = front (armour); above `back` = behind (root of the tail). Between: a battery. */
  front: 0.85, back: 2.45,
} as const;
/** Height at which the sweeping tail passes; ducked hero fits below, standing one does not. */
export const SWEEP_Y = 1.25;
/** Camera: behind the hero, looking at a point between him and the boss. The view agent may refine it. */
export const CAM = { fov: 50, back: 5.6, up: 3.5, lookUp: 1.9, lookAhead: 5 } as const;
