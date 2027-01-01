/**
 * The great breath (Jet of src/solar/view/fx/breath.ts, a real volume) as the road and the fight of level 5 paint it: the same shape, flow and size, but with more depth of colour (deep red, vermilion, orange, gold, cream, each melting into the next), no grain in its edges, and no embers as thick as planks right before the lens.
 * Works on the shaders of one Jet only, so the pages of src/solar stay as they are.
 */
import type { ShaderMaterial } from 'three';
import type { Jet } from '../../solar/view/fx/breath.ts';

const EMBER = `vec3 ember(float h) {
  vec3 c = mix(lin(.46, .03, .05), lin(.80, .09, .03), smoothstep(.0, .13, h)); c = mix(c, lin(.98, .27, .02), smoothstep(.10, .27, h)); c = mix(c, lin(1., .47, .04), smoothstep(.25, .42, h));
  c = mix(c, lin(1., .70, .13), smoothstep(.40, .58, h)); c = mix(c, lin(1., .87, .36), smoothstep(.56, .74, h)); return mix(c, lin(1., .97, .78), smoothstep(.74, .94, h)); }`;
/** `calm` 0..1: how much its small lumps are smoothed away. `lift`: hotter or cooler as a whole. */
export function paintJet(jet: Jet, calm: number, lift: number) {
  const swap = (m: ShaderMaterial, k: 'vertexShader' | 'fragmentShader', from: string, to: string) => { if (!m[k].includes(from)) throw new Error(`jet-look: not found: ${from}`); m[k] = m[k].replace(from, () => to); };
  const j = jet.volume.mesh.material as ShaderMaterial, e = jet.embers.material as ShaderMaterial, less = (x: number) => (x * (1 - calm)).toFixed(3);
  swap(j, 'fragmentShader', 'void main()', `${EMBER} void main()`);
  swap(j, 'fragmentShader', 'vec3 c = fire(sum > 0. ? heat / sum : 0.);', `vec3 c = ember(clamp((sum > 0. ? heat / sum : 0.) * ${lift.toFixed(2)}, 0., 1.));`);
  swap(j, 'fragmentShader', 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))', '(.35 + .3 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))))');
  // small lumps bend its edge and its heat less than they did
  swap(j, 'fragmentShader', '1.6 * (m - .5) * smoothstep(.2, 1.4, s)', `${less(1.6)} * (m - .5) * smoothstep(.2, 1.4, s)`);
  swap(j, 'fragmentShader', '1.5 * (n.g - .5) + 1.1 * (m - .5) + .5 * smoothstep(2.6', `1.3 * (n.g - .5) + ${less(1.1)} * (m - .5) + .5 * smoothstep(2.6`);
  swap(j, 'fragmentShader', '1.1 * (texture(lumps, vec3(o * .55', `${less(1.1)} * (texture(lumps, vec3(o * .55`);
  // what pours over the floor ends softly
  swap(j, 'fragmentShader', '.42 * (m - .4)) * smoothstep(1.02, .5, k)', '.16 * (m - .4)) * smoothstep(1.02, .35, k)');
  swap(j, 'fragmentShader', '.2 * smoothstep(.14, .02, high)', '.3 * smoothstep(.36, .08, high)'); // thinner than a step of the walk it would only sparkle
  swap(e, 'vertexShader', 'm.z > -1.6', 'm.z > -3.4');
}
