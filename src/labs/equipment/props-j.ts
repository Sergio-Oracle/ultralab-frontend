import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, glassProfile, lathe, roundedBox } from "../parts";
import { CCM_PIGMENTS, type Tache } from "../sim/chimie";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
const beaker = (ctx: BuildCtx, r: number, h: number) => lathe(ctx, glassProfile([[r, 0], [r + 0.03, 0.02], [r + 0.03, h]], 0.035), ctx.glass(0.28, 0xdcebf2), 40);

/* ------------------------------------------------------------------ dosage : burette, bécher, agitateur magnétique, électrodes */
interface TitrS { V: number; agit: number; E: number }
export function titrationProp(ctx: BuildCtx, g: THREE.Group): Prop<TitrS> {
  base(ctx, g);
  const iron = ctx.metal(0x262b30, 0.55), alu = ctx.metal(0xc4ccd1, 0.28), dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(block(ctx, 0.9, 0.08, 0.9, iron), -1.45, 0.14, 0), at(cyl(ctx, 0.04, 0.04, 3.6, alu, 12), -1.45, 2.0, 0));
  g.add(at(block(ctx, 1.3, 0.05, 0.05, alu), -0.8, 3.4, 0), at(block(ctx, 2.0, 0.05, 0.05, alu), -0.45, 2.95, 0.3));
  // agitateur magnétique
  g.add(at(roundedBox(ctx, 1.9, 0.3, 1.5, 0.05, ctx.plastic(0xe4e8ea, 0.5)), 0.1, 0.25, 0), at(cyl(ctx, 0.12, 0.12, 0.05, dark, 16), 0.55, 0.42, 0.55));
  // bécher et liquide
  const bx = 0.1;
  g.add(at(beaker(ctx, 0.7, 1.35), bx, 0.42, 0));
  const liqMat = ctx.liquid(0xe9d98a, 0.75);
  const liq = at(cyl(ctx, 0.66, 0.66, 0.9, liqMat, 32), bx, 0.45 + 0.45, 0);
  g.add(liq);
  const bar = at(block(ctx, 0.4, 0.07, 0.07, ctx.plastic(0xf4f4ee, 0.5)), bx, 0.5, 0);
  g.add(bar);
  // burette : tube, liquide, robinet, pointe
  const bxB = bx - 0.1;
  g.add(at(cyl(ctx, 0.075, 0.075, 2.0, ctx.glass(0.3, 0xdcebf2), 16), bxB, 2.6, 0));
  const col = at(cyl(ctx, 0.055, 0.055, 1, ctx.liquid(0xf0c040, 0.85), 12), bxB, 2.6, 0);
  g.add(col, at(block(ctx, 0.18, 0.08, 0.08, ctx.plastic(0x1f8f5a, 0.4)), bxB, 1.58, 0), at(cyl(ctx, 0.012, 0.03, 0.2, ctx.glass(0.4), 8), bxB, 1.45, 0));
  // électrodes de platine et de référence
  g.add(at(cyl(ctx, 0.035, 0.035, 2.6, ctx.glass(0.45, 0xdcebf2), 10), bx + 0.4, 2.0, 0.2), at(cyl(ctx, 0.05, 0.05, 2.4, ctx.glass(0.45, 0xdcebf2), 10), bx + 0.28, 1.95, 0.32), at(block(ctx, 0.12, 0.12, 0.12, dark), bx + 0.4, 3.35, 0.2));
  const set = (s: TitrS) => {
    const h = 0.12 + 1.9 * Math.max(0, 1 - s.V / 50);
    col.scale.y = h;
    col.position.y = 1.58 + h / 2;
    liqMat.color.set(s.E > 1.05 ? 0xf2b43a : 0xe9e08f);
  };
  let tt = 0;
  return {
    update: (s) => set(s),
    tick(dt, s) {
      if (s.agit) { tt += dt * 14; bar.rotation.y = tt; }
    },
  };
}

/* ------------------------------------------------------------------ polarimètre : lampe au sodium, polariseur, tube, analyseur */
interface PolS { tube: number; rot: number }
export function polarimetreProp(ctx: BuildCtx, g: THREE.Group): Prop<PolS> {
  base(ctx, g);
  const dark = ctx.plastic(0x2a3138, 0.5), body = ctx.plastic(0xe4e8ea, 0.5);
  g.add(at(roundedBox(ctx, 0.7, 0.8, 0.7, 0.06, dark), -1.55, 0.55, 0));
  const lamp = at(cyl(ctx, 0.16, 0.16, 0.1, ctx.mat(0xffd23a, { emissive: 0xffd23a }), 20), -1.18, 0.8, 0);
  lamp.rotation.z = Math.PI / 2;
  g.add(lamp);
  const pol = at(cyl(ctx, 0.3, 0.3, 0.06, ctx.plastic(0x4a5a66, 0.4), 28), -1.0, 0.8, 0);
  pol.rotation.z = Math.PI / 2;
  g.add(pol);
  // tube de verre
  const tube = at(cyl(ctx, 0.14, 0.14, 1, ctx.glass(0.35, 0xdcebf2), 20), 0, 0.8, 0);
  tube.rotation.z = Math.PI / 2;
  g.add(tube);
  const liq = at(cyl(ctx, 0.1, 0.1, 1, ctx.liquid(0xf4f7fa, 0.4), 16), 0, 0.8, 0);
  liq.rotation.z = Math.PI / 2;
  g.add(liq);
  const beam = at(cyl(ctx, 0.02, 0.02, 1, ctx.mat(0xffd23a, { emissive: 0xffd23a, opacity: 0.75 }), 6), 0, 0.8, 0);
  beam.rotation.z = Math.PI / 2;
  g.add(beam, at(block(ctx, 0.12, 0.4, 0.5, dark), -0.45, 0.35, 0), at(block(ctx, 0.12, 0.4, 0.5, dark), 0.45, 0.35, 0));
  // analyseur gradué et oculaire
  const ana = new THREE.Group();
  const disc = cyl(ctx, 0.4, 0.4, 0.1, body, 36);
  disc.rotation.z = Math.PI / 2;
  const mark = at(block(ctx, 0.14, 0.08, 0.05, ctx.mat(0xd0342c)), 0.0, 0.34, 0);
  ana.add(disc, mark);
  ana.position.set(1.35, 0.8, 0);
  g.add(ana, at(cyl(ctx, 0.12, 0.2, 0.5, dark, 18), 1.75, 0.8, 0), at(block(ctx, 0.2, 0.5, 0.4, dark), 1.35, 0.4, 0));
  g.children[g.children.length - 2].rotation.z = Math.PI / 2;
  const set = (s: PolS) => {
    const L = s.tube === 0 ? 1.1 : 2.2;
    for (const m of [tube, liq]) { m.scale.y = L * (m === liq ? 0.96 : 1); m.position.x = -0.1 + L / 2 - 0.55; }
    beam.scale.y = 2.6;
    beam.position.x = 0.1;
    ana.rotation.x = (-s.rot * Math.PI) / 180;
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}

/* ------------------------------------------------------------------ CCM : cuve de développement, plaque, taches */
interface CcmS { front: number; taches: Tache[]; ligne: boolean }
export function ccmProp(ctx: BuildCtx, g: THREE.Group): Prop<CcmS> {
  base(ctx, g);
  g.add(at(beaker(ctx, 0.95, 3.0), 0, 0.1, 0));
  g.add(at(cyl(ctx, 0.92, 0.92, 0.25, ctx.liquid(0xe6eaec, 0.55), 36), 0, 0.26, 0));
  const plate = new THREE.Group();
  plate.position.set(0, 0.1, -0.1);
  plate.rotation.x = -0.12;
  g.add(plate);
  const PH = 2.4;
  plate.add(at(block(ctx, 0.95, PH, 0.03, ctx.plastic(0xf6f6f0, 0.9)), 0, PH / 2 + 0.05, 0));
  const wet = at(block(ctx, 0.95, 1, 0.034, ctx.mat(0x9aa3a8, { opacity: 0.35 })), 0, 0.5, 0);
  (wet.material as THREE.MeshStandardMaterial).transparent = true;
  plate.add(wet);
  plate.add(at(block(ctx, 0.95, 0.012, 0.036, ctx.mat(0x555555)), 0, 0.25, 0)); // ligne de dépôt à 1 cm du bas
  const spots = CCM_PIGMENTS.map((p) => {
    const m = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 20)), ctx.mat(Number.parseInt(p.color.slice(1), 16)));
    m.rotation.x = Math.PI / 2;
    m.visible = false;
    plate.add(m);
    return m;
  });
  const cm = PH / 12; // la plaque de 12 cm
  const set = (s: CcmS) => {
    const h = 0.2 + s.front * cm;
    wet.scale.y = h + 0.05;
    wet.position.y = (h + 0.05) / 2;
    spots.forEach((m) => (m.visible = false));
    for (const t of s.taches) {
      const m = spots[t.pig];
      m.visible = s.front > 0.05;
      m.position.set((t.pig - 2) * 0.05, 0.25 + t.d * cm, 0.02);
      const d = Math.max(0.05, t.diam * 0.025);
      m.scale.set(d, 1, d * 0.8);
    }
    wet.visible = s.front > 0;
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}
