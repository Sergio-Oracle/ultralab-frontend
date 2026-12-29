import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { between, glow, mix, rod } from "../props-kit";
import { SPEC_SOLS } from "../sim/analyse";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/** Couleur d'un faisceau monochromatique (nm) : jamais de violet, le proche UV est rendu en bleu profond, le proche IR en rouge sombre. */
export function waveColor(nm: number): number {
  if (nm < 440) return 0x3d5cff;
  if (nm < 490) return 0x2f9bff;
  if (nm < 510) return 0x22d3c5;
  if (nm < 570) return 0x5be05a;
  if (nm < 590) return 0xffd23a;
  if (nm < 650) return 0xff6a3a;
  if (nm < 750) return 0xff3b30;
  return 0x8a2a20;
}

/* ------------------------------------------------------------------ spectrophotomètre : lampe, monochromateur, cuve, détecteur */
interface SpecS { setup: { sol: number; lambda: number; dil: number } }
export function spectroProp(ctx: BuildCtx, g: THREE.Group): Prop<SpecS> {
  base(ctx, g);
  const body = ctx.plastic(0xe4e8ea, 0.5);
  g.add(at(roundedBox(ctx, 3.0, 0.55, 1.2, 0.06, body), 0, 0.38, 0), at(block(ctx, 0.3, 0.5, 0.3, ctx.plastic(0x2a3138, 0.5)), -1.3, 0.8, 0), at(block(ctx, 0.3, 0.5, 0.3, ctx.plastic(0x2a3138, 0.5)), 1.3, 0.8, 0));
  g.add(at(roundedBox(ctx, 1.0, 0.12, 1.0, 0.04, ctx.plastic(0x2a3138, 0.5)), 0.2, 0.7, 0)); // plateau du compartiment
  const beam = ctx.mat(0x5be05a, { emissive: 0x5be05a });
  const b = rod(ctx, beam, 6);
  between(b, new THREE.Vector3(-1.3, 1.0, 0), new THREE.Vector3(1.3, 1.0, 0), 0.025);
  g.add(b);
  // cuve : deux faces polies, deux faces dépolies, avec le liquide
  const cuve = new THREE.Group();
  cuve.add(at(block(ctx, 0.28, 0.5, 0.28, ctx.glass(0.3, 0xcfe3ee)), 0, 0, 0));
  const mat = ctx.liquid(0xa3203f, 0.8);
  const liq = block(ctx, 0.22, 0.34, 0.22, mat);
  liq.position.y = -0.05;
  cuve.add(liq);
  cuve.position.set(0.2, 1.0, 0);
  g.add(cuve);
  g.add(at(cyl(ctx, 0.15, 0.15, 0.3, ctx.plastic(0x1d252b, 0.5), 20), -1.4, 1.0, 0), at(cyl(ctx, 0.2, 0.2, 0.3, ctx.plastic(0x1d252b, 0.5), 20), 1.4, 1.0, 0));
  g.children[g.children.length - 2].rotation.z = Math.PI / 2;
  g.children[g.children.length - 1].rotation.z = Math.PI / 2;
  return {
    update(s) {
      const c = waveColor(s.setup.lambda);
      (beam as THREE.MeshStandardMaterial).color.set(c);
      (beam as THREE.MeshStandardMaterial).emissive.set(c);
      mat.color.set(SPEC_SOLS[s.setup.sol].color);
      mat.opacity = 0.35 + 0.5 * Math.max(0.05, 1 / 2 ** s.setup.dil);
    },
  };
}

/* ------------------------------------------------------------------ viscosimètre : éprouvette haute, billes, deux repères */
interface ViscS { prog: number; fluid: number; bille: number }
const FLUID_COLOR = [0xdce6c8, 0xe3c34a, 0xcfe0e8];
export function viscProp(ctx: BuildCtx, g: THREE.Group): Prop<ViscS> {
  base(ctx, g);
  const H = 2.6;
  const tube = at(cyl(ctx, 0.3, 0.3, H, ctx.glass(0.2, 0xcfe3ee), 32), 0, 0.12 + H / 2, 0);
  const lmat = ctx.liquid(0xdce6c8, 0.6);
  const liquid = at(cyl(ctx, 0.27, 0.27, H * 0.9, lmat, 32), 0, 0.12 + (H * 0.9) / 2, 0);
  g.add(tube, liquid);
  // deux repères séparés de 20 cm (échelle : 20 cm = 1,6 unité)
  const mark = (y: number) => {
    const r = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.31, 0.012, 6, 36)), ctx.plastic(0xd33a2a, 0.5));
    r.rotation.x = Math.PI / 2;
    r.position.y = y;
    g.add(r);
  };
  const yTop = 0.12 + H * 0.9 - 0.3, yBot = yTop - 1.6;
  mark(yTop);
  mark(yBot);
  const ball = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(1, 20, 14)), ctx.metal(0xc4ccd1, 0.2));
  g.add(ball);
  const set = (s: ViscS) => {
    const r = [0.03, 0.06, 0.09, 0.06][s.bille];
    ball.scale.setScalar(r);
    const y0 = 0.12 + H * 0.9 - 0.05;
    ball.position.y = y0 + (yBot - 0.2 - y0) * Math.min(1, s.prog);
    ball.visible = s.prog > 0 || false;
    lmat.color.set(FLUID_COLOR[s.fluid]);
  };
  return { update: (s) => set(s), tick: (_dt, s) => set(s) };
}

/* ------------------------------------------------------------------ calorimètre : vase Dewar, couvercle, thermomètre, agitateur */
interface CaloS { T: number; ech: number; plunged: boolean }
export function caloProp(ctx: BuildCtx, g: THREE.Group): Prop<CaloS> {
  base(ctx, g);
  g.add(at(cyl(ctx, 0.8, 0.8, 1.2, ctx.plastic(0xd0d5d8, 0.4), 36), 0, 0.7, 0));
  const water = ctx.liquid(0x4fa8e0, 0.75);
  g.add(at(cyl(ctx, 0.66, 0.66, 0.9, water, 36), 0, 0.72, 0));
  g.add(at(cyl(ctx, 0.84, 0.84, 0.08, ctx.plastic(0x2a3138, 0.5), 36), 0, 1.34, 0));
  g.add(at(cyl(ctx, 0.04, 0.04, 1.2, ctx.glass(0.5, 0xffffff), 10), 0.3, 1.8, 0.1));
  const mercury = at(cyl(ctx, 0.018, 0.018, 0.5, ctx.mat(0xd33a2a, { emissive: 0x551108 }), 8), 0.3, 1.5, 0.1);
  g.add(mercury);
  g.add(at(cyl(ctx, 0.02, 0.02, 1.0, ctx.metal(0xc4ccd1, 0.3), 8), -0.25, 1.8, -0.1));
  g.add(at(cyl(ctx, 0.14, 0.14, 0.05, ctx.plastic(0x1d252b, 0.5), 16), -0.25, 2.35, -0.1));
  // échantillon : petit bloc à côté, il disparaît quand il est plongé
  const sample = at(block(ctx, 0.35, 0.3, 0.35, ctx.metal(0xb87333, 0.4)), 1.5, 0.25, 0.3);
  g.add(sample);
  const hot = at(block(ctx, 0.37, 0.02, 0.37, glow(ctx, 0xff8a3a)), 1.5, 0.42, 0.3);
  g.add(hot);
  const col = [0xb87333, 0xbfc7cc, 0xc9a24a, 0x6f777c, 0xdfeef5, 0x4fa8e0];
  return {
    update(s) {
      water.color.copy(mix(0x4fa8e0, 0xff9a3a, (s.T - 15) / 30));
      mercury.scale.y = 0.4 + Math.max(0, Math.min(1, (s.T - 5) / 60)) * 1.6;
      mercury.position.y = 1.35 + mercury.scale.y * 0.25;
      sample.visible = !s.plunged;
      hot.visible = !s.plunged && s.ech !== 5;
      (sample.material as THREE.MeshStandardMaterial).color.set(col[s.ech]);
    },
  };
}
