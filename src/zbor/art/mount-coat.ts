/**
 * The skin of the young dragon: the coat of the great one (src/pod/art/flyer-coat.ts: all hard pieces in one skinned call, all shining ones in a second) in his own colours. Violet plates, pale mint belly, spikes and horns of teal, wings of teal glass with bright veins; gold only on hubs and tips.
 */
import { BufferAttribute, BufferGeometry, Matrix4, MeshBasicMaterial, Object3D, Skeleton, SkinnedMesh, Vector3, type Bone, type IUniform, type Material, type Mesh, type MeshStandardMaterial } from 'three';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** Unseen, but still there for rays (Wounds). */
export const HIDDEN = 1;
const HARD = ['dragon_paint', 'dragon_joint', 'dragon_metal', 'dragon_gloss', 'dragon_claw_R', 'dragon_claw_L'], BRIGHT = ['dragon_glow', 'dragon_sun', 'dragon_mouth'];
const LIN = 'vec3 lin(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)); }';
const nameOf = (m: Mesh) => (m.material as Material).name;

export class Coat {
  readonly u = { cSun: v(new Vector3(-0.1, 0.16, 1).normalize()), cHeart: v(new Vector3()), cMouth: v(new Vector3()), cHeartK: v(1), cClaw: v([0, 0]), cLamp: v([1, 1, 1]), cTime: v(0), cPane: v(1) };
  private readonly claws: (MeshStandardMaterial | null)[] = [null, null]; private readonly lamps: (MeshBasicMaterial | null)[] = [null, null, null]; private readonly own: { m: Material; key: string }[] = [];

  constructor(root: Object3D) {
    const hard: Mesh[] = [], bright: Mesh[] = [], rest: Mesh[] = [];
    root.traverse((o) => { const m = o as Mesh; if (!m.isMesh || Array.isArray(m.material)) return; const n = nameOf(m), alone = !(m as { isInstancedMesh?: boolean }).isInstancedMesh; if (alone && HARD.includes(n)) hard.push(m); else if (alone && BRIGHT.includes(n)) bright.push(m); else rest.push(m); });
    for (const m of hard) { if (nameOf(m) === 'dragon_claw_R') this.claws[0] = m.material as MeshStandardMaterial; if (nameOf(m) === 'dragon_claw_L') this.claws[1] = m.material as MeshStandardMaterial; } for (const m of bright) this.lamps[BRIGHT.indexOf(nameOf(m))] = m.material as MeshBasicMaterial;
    const paint = hard.find((m) => nameOf(m) === 'dragon_paint')!.material as MeshStandardMaterial, skin = paint.clone(); skin.onBeforeCompile = paint.onBeforeCompile; skin.name = 'dragon_body'; this.coat(skin, 'body');
    const light = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); light.name = 'dragon_lamps'; this.lamp(light);
    const at = root.children[0]; at.add(this.join(hard, HARD, skin, true), this.join(bright, BRIGHT, light, false));
    for (const m of rest) { const n = nameOf(m), x = m.material as Material; if (n === 'dragon_web') this.panes(m); else if ((x as MeshStandardMaterial).isMeshStandardMaterial && !this.own.some((o) => o.m === x)) this.coat(x as MeshStandardMaterial, /i_sleeve/.test(n) ? 'sleeve' : /metal|gold/.test(n) ? 'metal' : 'plate'); }
  }
  /** After Wounds has written into the shaders as well: they are not those of the fight, so they must not share its programs. */
  seal() { for (const { m, key } of this.own) { const old = m.customProgramCacheKey(); m.customProgramCacheKey = () => `zbor-young-${key}-${old}`; m.needsUpdate = true; } }

  private join(from: Mesh[], kinds: string[], material: Material, solid: boolean) {
    let nv = 0, ni = 0; for (const m of from) { nv += m.geometry.attributes.position.count; ni += m.geometry.index?.count ?? m.geometry.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), kind = new Float32Array(nv), bone = new Uint16Array(nv * 4), much = new Float32Array(nv * 4), idx = new Uint32Array(ni); let a = 0, b = 0;
    from.forEach((m, j) => {
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, k = kinds.indexOf(nameOf(m)); for (let i = 0; i < P.count; i++) { const x = a + i; pos[x * 3] = P.getX(i); pos[x * 3 + 1] = P.getY(i); pos[x * 3 + 2] = P.getZ(i); if (N) { nor[x * 3] = N.getX(i); nor[x * 3 + 1] = N.getY(i); nor[x * 3 + 2] = N.getZ(i); } col[x * 3] = C ? C.getX(i) : 1; col[x * 3 + 1] = C ? C.getY(i) : 1; col[x * 3 + 2] = C ? C.getZ(i) : 1; kind[x] = k; bone[x * 4] = j; much[x * 4] = 1; }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[b++] = a + g.index.getX(i); else for (let i = 0; i < P.count; i++) idx[b++] = a + i; a += P.count; m.layers.set(HIDDEN);
    });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('kind', new BufferAttribute(kind, 1)); g.setAttribute('skinIndex', new BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new BufferAttribute(much, 4)); g.setIndex(new BufferAttribute(idx, 1));
    const s = new SkinnedMesh(g, material); s.name = material.name; s.bindMode = 'detached'; s.bind(new Skeleton(from as unknown as Bone[], from.map(() => new Matrix4())), new Matrix4()); s.frustumCulled = false; s.castShadow = s.receiveShadow = solid; s.raycast = () => {}; return s;
  }

  private coat(m: MeshStandardMaterial, what: 'body' | 'sleeve' | 'metal' | 'plate') {
    const first = m.onBeforeCompile, body = what === 'body', bones = /i_bar/.test(m.name), key = `coat-${what}-${m.name}`; this.own.push({ m, key });
    m.onBeforeCompile = (s, gl) => {
      first.call(m, s, gl); Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vCoat; varying float vKind; ${body ? 'attribute float kind;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vCoat = (modelMatrix * q).xyz; vKind = ${body ? 'kind' : what === 'sleeve' ? '(gl_InstanceID % 6 == 3 || gl_InstanceID % 6 == 4) ? 2. : 0.' : what === 'metal' ? '2.' : '0.'}; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIN} varying vec3 vCoat; varying float vKind; uniform vec3 cSun, cHeart; uniform float cHeartK, cClaw[2], cTime;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float gold = step(1.5, vKind) * (1. - step(2.5, vKind)) + step(3.5, vKind), dull = step(.5, vKind) * (1. - step(1.5, vKind)), gloss = step(2.5, vKind) * (1. - step(3.5, vKind));
          ${what === 'sleeve' ? 'if (gold > .5) { float l = dot(diffuseColor.rgb, vec3(.5, .3, .2)); diffuseColor.rgb = lin(.70, .41, .15) * clamp(l * 7., .10, 1.05); }' : ''}
          float red = smoothstep(.25, .7, (diffuseColor.r - max(diffuseColor.g, diffuseColor.b)) / max(diffuseColor.r, .02)) * (1. - gold); float value = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, value * lin(.74, .36, 1.) * 1.1, red);
          float ivory = (1. - red) * (1. - gold) * (1. - gloss) * smoothstep(.25, .5, value); diffuseColor.rgb = mix(diffuseColor.rgb, value * lin(.62, .97, .86), ivory * .8);
          ${what === 'body' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, value * lin(.26, .92, .84) * 1.1, gold);' : ''}
          ${what === 'metal' && bones ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(max(.25, value)) * lin(.70, .34, .98) * .95, gold); gold = 0.; red = 1.;' : ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gold > .5 ? .30 : dull > .5 ? .6 : gloss > .5 ? .08 : mix(.46, .33, red);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gold > .5 ? .5 : dull > .5 ? .2 : red * .22;')
        .replace('#include <opaque_fragment>', `{ vec3 toEye = normalize(vViewPosition), wn = inverseTransformDirection(normal, viewMatrix), base = diffuseColor.rgb; float face = saturate(dot(normal, toEye)), rim = pow(1. - face, 3.2), sunny = smoothstep(-.35, .65, dot(wn, cSun));
            // bevels: where the skin turns quickly the low sun runs along it
            float turn = length(fwidth(normal)) / max(length(fwidth(vViewPosition)), 1e-4), bevel = smoothstep(2.5, 14., turn) * smoothstep(-.5, .5, wn.y + .6 * dot(wn, cSun)) * (1. - gloss);
            outgoingLight += mix(lin(.35, .75, 1.) * .35 * rim, lin(1., .72, .55) * 1.3 * rim, sunny) * (1. - .8 * gloss) * mix(1., .45, dull);
            outgoingLight += (gold > .5 ? lin(1., .80, .36) * .45 : lin(1., .60, .38) * .30) * bevel;
            outgoingLight *= 1. - .30 * gold; outgoingLight += gold * base * (.10 + .55 * pow(saturate(reflect(-toEye, normal).y * .5 + .5), 5.));
            vec3 L = cHeart - vCoat; float d2 = dot(L, L); outgoingLight += (base + .03) * lin(.45, .95, 1.) * cHeartK * saturate(dot(wn, L * inversesqrt(d2 + 1e-3)) * .65 + .35) * min(1.5, 2.6 / (.5 + d2 * 1.1));
            ${body ? 'if (vKind > 3.5) outgoingLight += lin(1., .42, .06) * cClaw[vKind > 4.5 ? 1 : 0];' : ''} }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `young-${key}`; m.needsUpdate = true;
  }
  private lamp(m: MeshBasicMaterial) {
    this.own.push({ m, key: 'lamp' });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vKind; varying vec3 vCoat;').replace('#include <project_vertex>', '#include <project_vertex>\nvKind = kind; vCoat = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIN} varying float vKind; varying vec3 vCoat; uniform float cLamp[3]; uniform vec3 cMouth;`).replace('#include <opaque_fragment>', `if (vKind > 1.5) { float d = distance(vCoat, cMouth); outgoingLight = mix(mix(lin(1., .95, .66), lin(1., .72, .12), smoothstep(.25, .75, d)), lin(.92, .30, .03), smoothstep(.70, 1.45, d)); } outgoingLight = lin(.50, .95, 1.) * (vKind > 1.5 ? .5 : .95);\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'young-lamp';
  }

  private panes(web: Mesh) {
    const m = web.material as MeshBasicMaterial, n = web.geometry.attributes.position.count, U = 6, W = 5, order = [0, 1, 2, 0, 2, 3], pane = new Float32Array(n * 4); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // the same order in which the rig writes the corners: wing, finger, along, across
    for (let i = 0; i < n; i += 6) { const c = i / 6, w = c % W, u = Math.floor(c / W) % U, f = Math.floor(c / (U * W)), r = rnd(); for (let k = 0; k < 6; k++) { const q = order[k], uu = u + (q === 1 || q === 2 ? 1 : 0), x = w + (q === 2 || q === 3 ? 1 : 0); pane.set([uu === U ? 1 : uu / (U - 1) * 0.955, x / W, f, r], (i + k) * 4); } }
    web.geometry.setAttribute('pane', new BufferAttribute(pane, 4)); m.transparent = true; m.forceSinglePass = true; m.depthWrite = true; web.renderOrder = -1; this.own.push({ m, key: 'pane' });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pane; varying vec4 vPane; varying vec3 vCoat;').replace('#include <project_vertex>', '#include <project_vertex>\nvPane = pane; vCoat = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIN} varying vec4 vPane; varying vec3 vCoat; uniform vec3 cSun; uniform float cTime, cPane;
        float soft(vec2 p) { return sin(p.x * 1.7 + 1.3 * sin(p.y * 1.1 + p.x * .6)) * sin(p.y * 1.9 + 1.1 * sin(p.x * 1.3)); }`)
        .replace('#include <opaque_fragment>', `
          float u = vPane.x, f = floor(vPane.z + .5), wide = .35 + 3.1 * u, k = vPane.y + .035 * sin(u * 8. + f * 2.1), a = abs(k - .5) * 2.; vec2 q = vec2((k - .5) * wide, u * 5.2);
          // one vein down the middle, others branch off it towards the bones; thinner outwards
          float mid = abs(k - .5) * wide, s = u * 4.6 + a * (.55 + .25 * sin(f * 3. + 1.)) + .10 * sin(k * 9. + f * 5.) + f * .37, branch = abs(fract(s) - .5) * 1.0, d = min(mid, branch + .02), px = length(fwidth(vCoat)) * .7;
          float vein = (1. - smoothstep(.022, .022 + max(.03, px), d)) * smoothstep(.10, .25, u) * smoothstep(1., .9, u), aura = exp(-d * 7.) * smoothstep(.05, .3, u), hem = smoothstep(.925, .975, u), bone = smoothstep(.16 * wide, 0., (1. - abs(vPane.y - .5) * 2.) * .5 * wide);
          float cloud = .5 + .5 * soft(q * 1.15 + f * 3.7), glass = vPane.w - .5; vec3 V = normalize(vCoat - cameraPosition); float s0 = max(0., dot(V, cSun)), through = .16 * pow(s0, 4.) + .55 * pow(s0, 40.) + .5 * pow(s0, 260.);
          float heat = .02 + .46 * smoothstep(.05, .95, u) + .34 * (cloud - .5) + .16 * glass + .16 * aura + through + .05 * sin(cTime * 2.1 + u * 5. + f); heat -= .20 * bone * (1. - hem);
          vec3 c = mix(lin(.05, .38, .48), lin(.08, .56, .60), smoothstep(.0, .28, heat)); c = mix(c, lin(.16, .72, .68), smoothstep(.24, .50, heat)); c = mix(c, lin(.42, .88, .78), smoothstep(.48, .85, heat)); c = mix(c, lin(1., .92, .74), smoothstep(.95, 1.5, heat));
          // a soft gleam on each pane, as on glass that is not quite flat
          vec3 n1 = normalize(cross(dFdx(vCoat), dFdy(vCoat))); if (dot(n1, V) > 0.) n1 = -n1; float gleam = pow(max(0., dot(reflect(V, n1), normalize(vec3(.2, .75, -.35)))), 10.); c += lin(.80, 1., .95) * gleam * .16;
          c = mix(c, lin(.62, .98, .88), max(vein * .62, hem * .8)); outgoingLight = c * cPane; diffuseColor.a = mix(.80, .97, max(max(vein, hem), smoothstep(.3, .9, heat) * .8));
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'young-pane'; m.needsUpdate = true;
  }
  /** After the rig has moved. sun: how strongly the jewel in his chest burns; dim it below 0.4 when it is stolen back. */
  update(heart: Vector3, mouth: Vector3, sun: number, t: number) {
    const u = this.u, beat = 0.9 + 0.1 * Math.sin(t * 6.5); u.cTime.value = t % 600; u.cHeart.value.copy(heart); u.cMouth.value.copy(mouth); u.cHeartK.value = sun * beat; for (let i = 0; i < 2; i++) u.cClaw.value[i] = this.claws[i]?.emissiveIntensity ?? 0; const L = u.cLamp.value; L[0] = 1.15; L[1] = Math.min(1.35, (this.lamps[1]?.color.r ?? 1) * 1.5); L[2] = Math.min(1.25, Math.max(0.7, (this.lamps[2]?.color.r ?? 1)));
  }
}
