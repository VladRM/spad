/**
 * The fire of the road, one look for all of it: sculpted, not noisy. `flame(h)`, h = 0 at the skin of a tongue .. 1 in its heart: wine red, orange, gold, near-white, in four clear layers with soft seams.
 * h should be a smooth depth below the edge of a tongue (a distance), not a noise: noise bends the outline only. Needs `lin` of HEAT (src/solar/view/fx/fire.ts) before it.
 */
export const FLAME = `
  vec3 flame(float h) {
    vec3 c = mix(lin(.50, .04, .07), lin(.86, .14, .03), smoothstep(.02, .13, h)); c = mix(c, lin(1., .43, .04), smoothstep(.17, .26, h));
    c = mix(c, lin(1., .72, .14), smoothstep(.38, .49, h)); return mix(c, lin(1., .96, .74), smoothstep(.66, .80, h)); }`;
