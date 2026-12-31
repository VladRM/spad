/** Numbers shared by the rules and the picture of the fight with the Sun Dragon. World units, seconds, radians. Made after src/act/frame.ts; the dragon is bigger than the scorpion, so everything stands a little farther out. */
export const ARENA = { /** walkable floor; the low rail stands outside of it; nothing taller than 1 between 14.5 and 21 (the camera flies there) */ floor: 14.5, /** the boss never leaves this circle on the ground; at its edge stand the bumpers that stop his dive */ boss: 7.4 } as const;
export const HERO = {
  /** Usual distance from the middle of the boss / while striking. */ ring: 7.2, close: 4.7,
  tall: 1.65, ducked: 0.95, jump: 1.35, airtime: 0.72, dashArc: 0.5, dashTime: 0.32, run: 0.68 /* rad/s round the boss while the step is held */,
} as const;
export const BOSS = { /** half width without claws and wings, height of his back */ radius: 2.8, height: 4, /** |rel| below = front (armour); above `back` = root of the tail; between: a wing collector */ front: 0.85, back: 2.45 } as const;
/** Height at which the sweeping tail passes. */
export const SWEEP_Y = 1.25;
/** Fire along the floor (ring, scythe) is so high: a jumping hero is above it. */
export const LOW_FIRE = 0.5;
/** Half width of the great breath on the floor; of the dive. */
export const JET = 1.1, DIVE = 2.2;
/** Height of a flight: during the dive before he comes down, during the rain. */
export const FLY = { dive: 6, rain: 7.5 } as const;
/** Camera: exactly behind the hero, looking at the boss. */
export const CAM = { fov: 53, back: 5.9, up: 3.7, lookUp: 2.5, lookAhead: 5.6 } as const;
