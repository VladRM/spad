/**
 * The round platform on the crown of the great collector (docs/SOLAR.md), beautiful from all sides because the camera flies round it. Contract: SolarArena in ../types.ts.
 *   arena-look.ts   colours of the three phases and of the morning, shared uniforms, colour of the sky     arena-world.ts  what stands where
 *   arena-floor.ts  slabs, mirror, burn marks      arena-stone.ts  solid things      arena-sky.ts  dome, clouds, falls, halos, embers, sparks
 * Everything here is painted by its own shaders and never tone mapped; the lights, the fog and the reflections are for hero, dragon and what the others bring.
 * It sets scene.background, scene.fog, scene.environment and environmentIntensity itself, and keeps them right in every update().
 */
import { BackSide, Color, DirectionalLight, DynamicDrawUsage, Fog, Group, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, PointLight, Scene, ShaderMaterial, SphereGeometry, Vector3, Vector4, type WebGLRenderTarget } from 'three';
import { clamp01, damp, lerp, springy, srgb } from '../../comun/load.ts';
import { DIVE, JET } from '../frame.ts';
import type { MakeArena, SolarView } from '../types.ts';
import { Burns, makeFloor, Mirror } from './arena-floor.ts';
import { copyLook, DAWN, GLOWS, LOOKS, SKY, towards, uniforms } from './arena-look.ts';
import { makeDome, makeEmbers, makeHalos, makeSparks } from './arena-sky.ts';
import { makeWorld } from './arena-world.ts';

const WARM = srgb('#FF9030'), WHITE = srgb('#FFFFFF'), COOL = srgb('#8EA0FF'), RAD = Math.PI / 180;
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

const makeArena: MakeArena = async (gl, scene) => {
  const s = uniforms(), { u, now } = s, mirror = new Mirror(), burns = new Burns(), root = new Group(), from = { value: new Vector4(0, 0, 8, 99) }, [world, dome] = await Promise.all([makeWorld(s), makeDome(s)]); root.name = 'solar_arena';
  const halos = makeHalos(s, world.halos), embers = makeEmbers(s), sparks = makeSparks(from), floor = makeFloor(s, mirror, burns); root.add(dome, world.root, floor, halos, embers, sparks); mirror.hide.push(dome, world.distant, embers);
  // everything is seen or drawn once before the first update, so that nothing is compiled in the middle of the fight; the small pictures go when the platform is taken away
  { const black = new Color(0, 0, 0); for (let i = 0; i < 12; i++) { world.pads.setColorAt(i, black); world.edges.setColorAt(i, black); } burns.stamp(0, 0, 1, 1, 1, 0, 0); burns.draw(gl, 0); burns.clear(); } root.addEventListener('removed', () => { mirror.dispose(); burns.target.dispose(); env.dispose(); });

  // ───────────── lights for hero, dragon and everything the others bring
  const key = new DirectionalLight(WHITE, 3), fill = new DirectionalLight(WHITE, 2), rim = new DirectionalLight(WHITE, 2), sky = new HemisphereLight(WHITE, WHITE, 0.9), fire = new PointLight('#FFA040', 0, 12, 1.5), MID = new Vector3(0, 1, 3); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.035; key.shadow.radius = 3.5;
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -10, near: 1, far: 48 }); root.add(key, key.target, fill, fill.target, rim, rim.target, sky, fire);
  const haze = new Color(), fog = { near: 45, far: 260 }, air = new Fog(haze, fog.near, fog.far); scene.background = haze; scene.fog = air;

  // ───────────── reflections, once
  let env: WebGLRenderTarget;
  { const box = new Scene(), v = new ShaderMaterial({ uniforms: u, side: BackSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${SKY} varying vec3 vD; void main() { gl_FragColor = vec4(skyCol(normalize(vD)) * .8, 1.); }` });
    const lamp = (x: number, y: number, z: number, w: number, h: number, c: string, k: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: srgb(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); return m; };
    box.add(new Mesh(new SphereGeometry(20, 24, 16), v), lamp(0, 3, 12, 8, 4, '#FFB050', 12), lamp(0, 14, 2, 9, 6, '#FFE8D0', 3.5), lamp(-10, 6, -8, 4, 8, '#A0B0FF', 3), lamp(10, 6, -8, 4, 8, '#C0A8FF', 3), lamp(0, -9, 0, 14, 14, '#5A3A44', 1));
    const p = new PMREMGenerator(gl); env = p.fromScene(box, 0.03); scene.environment = env.texture; p.dispose(); box.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as ShaderMaterial | undefined)?.dispose(); }); }

  // ───────────── state; nothing is made anew per picture
  const fires = u.uFire.value as Vector4[], fireC = u.uFireC.value as Color[], glows = Array.from({ length: GLOWS }, () => ({ at: new Vector3(), k: 0, r: 1, on: false })), pads = Array.from({ length: 12 }, (_, i) => ({ a: (i * 30 + 15) * RAD, y: springy(0, 170, 9), up: 0, hot: 0, still: 9 })), M = new Matrix4(), T = new Color(), F = new Vector3(0, 0, 1), V = new Vector3();
  const sunAt = u.uSunAt.value as Vector3, sunDir = u.uSunDir.value as Vector3, frontDir = u.uFrontDir.value as Vector3; world.pads.instanceMatrix.setUsage(DynamicDrawUsage); world.edges.instanceMatrix.setUsage(DynamicDrawUsage);
  let clock = 40, day = 0, won = -1, heat = 0, pulse = 99, pulseK = 0, flare = 0, fresh = true, moving = true, wasX = 0, wasZ = 0, wasIn = false, turned = 0, wasTurn = false, next = 0;
  const wall = (x: number, z: number) => { const a = Math.atan2(x, z); for (const p of pads) { const k = clamp01(1.25 - Math.abs(wrap(p.a - a)) / (30 * RAD)); if (k > 0) { p.up = 0.35 * k + 0.9; p.hot = Math.max(p.hot, k); p.y.kick(3.2 * k); p.still = 0; } } moving = true; from.value.set(Math.sin(a) * 7.9, 0.5, Math.cos(a) * 7.9, 0); };
  const beat = (x: number, z: number, k: number) => { pulse = Math.hypot(x, z); pulseK = Math.max(pulseK, k); };

  /** What burns now leaves its mark on the floor. */
  function mark(v: SolarView) {
    const a = v.boss.attack, b = v.boss, hit = a?.stage === 'hit'; let run = false, turn = false;
    if (a && hit) {
      const sx = Math.sin(a.dir), cz = Math.cos(a.dir);
      if (a.id === 'breath') { let len = Math.max(4, (a.x - b.x) * sx + (a.z - b.z) * cz); if (a.blocked) len = Math.min(len, Math.max(3.4, (v.hero.x - b.x) * sx + (v.hero.z - b.z) * cz - 0.5)); burns.stamp(b.x + sx * 3, b.z + cz * 3, b.x + sx * len, b.z + cz * len, JET * 0.92, 1, 1); }
      else if (a.id === 'scythe') { const n = wasTurn ? Math.min(5, Math.max(1, Math.ceil(Math.abs(wrap(a.dir - turned)) / 0.06))) : 1; for (let i = 0; i < n; i++) { const d = a.dir - (wasTurn ? wrap(a.dir - turned) * i / n : 0); burns.stamp(b.x + Math.sin(d) * 2.8, b.z + Math.cos(d) * 2.8, b.x + Math.sin(d) * 14.5, b.z + Math.cos(d) * 14.5, 0.5, 0.42, 0.45); } turned = a.dir; turn = true; }
      else if (a.id === 'charge' && b.y < 1.6) { if (wasIn) burns.stamp(wasX, wasZ, b.x, b.z, DIVE * 0.62, 0.85, 1); run = true; }
    }
    wasIn = run; wasTurn = turn; wasX = b.x; wasZ = b.z;
  }

  function light(v: SolarView, dt: number) {
    const h = v.hero, b = v.boss, first = fresh; fresh = false; day = won >= 0 ? clamp01((won - 0.6) / 4) : 0; towards(now, day > 0 ? DAWN : LOOKS[v.phase], first ? 1 : 1 - Math.exp(-dt * (day > 0 ? 1.1 : 1.5)));
    u.uHaze.value = now.haze; u.uDisc.value = now.disc; u.uLamp.value = now.lamp + 0.5 * flare; u.uStars.value = now.stars; u.uWet.value = now.wet; u.uSunK.value = now.gleam; u.uVeinK.value = now.veinK + 0.7 * flare; u.uEmbers.value = Math.min(1, now.embers + 0.25 * heat * (1 - day)); u.uDay.value = day;
    // the sun as the eye sees it; the light of it stands higher, so that shadows stay under their owners
    sunAt.set(0, now.high, 1).normalize(); sunDir.set(0.30, 0.78 + now.high, 0.86).normalize();
    // the camera stands behind the hero: the fill comes over his left shoulder, the edge of light from behind the dragon
    V.set(Math.sin(h.theta), 0, Math.cos(h.theta)); F.lerp(V, first ? 1 : 1 - Math.exp(-dt * 7)); if (F.lengthSq() < 0.05) F.copy(V); const l = Math.hypot(F.x, F.z), x = F.x / l, z = F.z / l, back = 0.5 - 0.5 * z; /* 1: we look into the sun */
    V.set((b.x + h.x) / 2, 1, (b.z + h.z) / 2); if (first || MID.distanceToSquared(V) > 90) MID.copy(V); else { const k = 1 - Math.exp(-dt * 6); MID.lerp(V, k); }
    frontDir.set(x * 0.72 - z * 0.42, 0.62, z * 0.72 + x * 0.42).normalize(); fill.target.position.copy(MID); fill.position.copy(MID).addScaledVector(frontDir, 20); fill.color.copy(now.front).lerp(WHITE, 0.6); fill.intensity = now.fillK * lerp(0.85, 1.9, back);
    rim.target.position.copy(MID); rim.position.set(MID.x - x * 15 + z * 6, 11, MID.z - z * 15 - x * 6); rim.color.lerpColors(COOL, now.sun, back); rim.intensity = now.rimK * lerp(1.15, 0.9, back);
    key.target.position.copy(MID); key.position.copy(MID).addScaledVector(sunDir, 24); key.color.copy(now.sun); key.intensity = now.sunK; sky.color.copy(now.up).lerp(WHITE, 0.25); sky.groundColor.copy(now.down); sky.intensity = now.skyK;
    haze.copy(now.midB).lerp(now.lowB, 0.5); const g = scene.fog as Fog | null; if (g?.isFog) { g.color.copy(haze); g.near = fog.near; g.far = fog.far; } scene.environmentIntensity = now.envK;
    (u.uFeet.value as Vector3).set(h.x, h.y, h.z); (u.uBody.value as Vector3).set(b.x, b.y, b.z);
  }

  const reset = () => { won = -1; day = 0; heat = 0; pulse = 99; pulseK = flare = 0; fresh = true; wasIn = wasTurn = false; from.value.w = 99; burns.clear(); for (const g of glows) { g.k = 0; g.on = false; } for (const p of pads) { p.up = p.hot = 0; p.still = 9; p.y.to(0, 1); } moving = true; };
  return {
    root, haze, fog, reset,
    update(v, _t, dt) {
      dt = v.state === 'paused' ? 0 : Math.min(0.1, Math.max(0, dt)); clock += dt; u.uT.value = clock; heat = damp(heat, v.heat, 2, dt);
      if (v.state === 'won' && won < 0) won = 0; else if (v.state !== 'won' && won >= 0) { won = -1; } if (won >= 0) won += dt;
      flare = damp(flare, 0, 1.8, dt); pulse += dt * 15; pulseK = damp(pulseK, 0, 1.9, dt); u.uPulse.value = pulse; u.uPulseK.value = pulseK; u.uEdge.value = won >= 0 ? Math.max(0, won - 0.5) * 42 : 0; u.uFlash.value = won > 0.5 ? 1.2 * clamp01(1 - (won - 0.5) / 3.4) : 0;
      light(v, dt); mark(v); burns.draw(gl, dt); from.value.w += dt; sparks.visible = from.value.w < 1.2;
      if (moving) { moving = false; for (let i = 0; i < 12; i++) { const p = pads[i]; p.up = Math.max(0, p.up - dt); if (dt > 0) p.y.to(p.up > 0 ? 0.42 : 0, dt); p.hot = damp(p.hot, 0, 1.1, dt); if (p.up > 0 || p.hot > 0.004 || Math.abs(p.y.x) > 0.002) p.still = 0; else p.still += dt + 1e-3; if (p.still < 0.4) moving = true; M.makeRotationY(p.a).setPosition(0, Math.max(-0.02, p.y.x), 0); world.pads.setMatrixAt(i, M); world.edges.setMatrixAt(i, M); T.setRGB(p.hot, p.hot, p.hot); world.pads.setColorAt(i, T); world.edges.setColorAt(i, T); } world.pads.instanceMatrix.needsUpdate = world.edges.instanceMatrix.needsUpdate = world.pads.instanceColor!.needsUpdate = world.edges.instanceColor!.needsUpdate = true; }
      // burning things: asked for between two pictures; what is not asked for again goes out quickly
      let best = 0, bx = glows[0]; for (let i = 0; i < GLOWS; i++) { const g = glows[i]; if (!g.on) g.k = damp(g.k, 0, 14, Math.max(dt, 0.008)); g.on = false; const k = g.k * (0.93 + 0.07 * Math.sin(clock * 23 + i * 2)); fires[i].set(g.at.x, g.at.y, g.at.z, Math.max(0.3, g.r)); fireC[i].copy(WARM).multiplyScalar(k > 0.003 ? k * 3 : 0); if (k > best) { best = k; bx = g; } } next = 0;
      fire.position.copy(bx.at); fire.intensity = best * 9; fire.distance = Math.max(4, bx.r * 2.2);
    },
    glow(at, power, reach = 5) {
      let i = -1; for (let j = 0; j < GLOWS && i < 0; j++) { const g = glows[j]; if (!g.on && g.k > 0.003 && g.at.distanceToSquared(at) < 2.5) i = j; } for (let j = 0; j < GLOWS && i < 0; j++) if (!glows[j].on) i = j;
      if (i < 0) { i = next++ % GLOWS; for (let j = 0; j < GLOWS; j++) if (glows[j].k < glows[i].k) i = j; if (glows[i].k > power) return; } const g = glows[i]; g.at.copy(at); g.k = power; g.r = reach; g.on = true;
    },
    onEvent(e) {
      switch (e.type) {
        case 'strike':
          if (e.attack === 'charge') wall(e.x, e.z);
          else if (e.attack === 'rain') { burns.stamp(e.x, e.z, e.x, e.z, 1.35, 1, 1); beat(e.x, e.z, 0.35); }
          else if (e.attack === 'stab') { burns.stamp(e.x, e.z, e.x, e.z, 1.0, 0.6, 0.9); beat(e.x, e.z, 0.5); }
          else if (e.attack === 'wave') { burns.stamp(e.x, e.z, e.x, e.z, 2.4, 0.7, 0.8); beat(e.x, e.z, 0.9); } break;
        case 'phase': if (e.index) { flare = 1; beat(0, 0, 1.2); } break;
        case 'break': flare = 1.3; beat(0, 0, 1.4); break;
        case 'epic': flare = Math.max(flare, 0.7); beat(0, 0, 1); break;
        case 'touchdown': beat(e.x, e.z, 0.7); break;
        case 'won': won = Math.max(won, 0); flare = 1; beat(0, 0, 1.5); break;
        case 'retry': reset(); break;
      }
    },
  };
};
export default makeArena;
