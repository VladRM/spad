/** Where everything stands. World units: the hero is about 1.65 tall; y up; the enemy stands at -z and faces +z. */
export const CAMERA = { fov: 45, pos: [0, 3.0, 6.2], look: [0, 2.45, -2] } as const;
export const HERO_POS = [0, 0, 0] as const;
export const ENEMY_POS = [0, 0, -7] as const;
/** The enemy must fit in here in every mood except 'intro' and for wings: width, height, depth, centred on ENEMY_POS, on the ground. */
export const ENEMY_BOX = { w: 10.5, h: 6.6, d: 6 } as const;
/** Plane parallel to the picture in which the sword moves, the attack line is drawn and the two meet. */
export const DUEL_Z = -0.9;
/** Middle of the duel plane: where attack lines pass and guards are held. */
export const DUEL_CENTRE = [0, 2.15, DUEL_Z] as const;
/** World units per shoulder width when a SwordSample is drawn on the hero. */
export const SW = 0.62;
/** Blade length drawn, whatever the real sword is. */
export const BLADE = 2.1;
/** Round floor of every arena: centre z and radius. Keep x in [-6,6], z in [-11,3] free of props and anything between camera and enemy free too. */
export const FLOOR = { z: -4, r: 11 } as const;
export const COLORS = {
  light: '#8FF4FF', block: '#FFC02C', heart: '#E2323A',
  heroCream: '#EFE3D0', heroOrange: '#F27530', cape: '#CA282E', joint: '#2A2B33',
  crab: '#0E8A78', crabCream: '#E6DCC8', beetle: '#6B3FA0', beetleGold: '#D9A23A',
  scorpion: '#4A55B0', scorpionYellow: '#FDC02C', dragon: '#A3243B', dragonGold: '#E0A040',
  stone: '#9789A2', bronze: '#A87B4F',
} as const;
