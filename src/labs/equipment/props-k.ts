import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, glassProfile, lathe, roundedBox } from "../parts";
import { GEL_LEN, MILIEUX, OBJ, type Bande } from "../sim/bio";
import { rng } from "../sim/metrology";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ cuve d'électrophorèse : gel, puits, bandes éclairées aux UV */
interface GelS { bandes: Bande[]; t: number; U: number }
export function gelProp(ctx: BuildCtx, g: THREE.Group): Prop<GelS> {
  base(ctx, g);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(roundedBox(ctx, 3.0, 0.35, 2.3, 0.05, ctx.glass(0.3, 0xdcebf2)), 0, 0.28, 0));
  g.add(at(block(ctx, 2.7, 0.2, 2.0, ctx.liquid(0xcfe8f2, 0.35)), 0, 0.3, 0));
  const gel = at(block(ctx, 1.5, 0.1, 2.0, ctx.mat(0xe8eef0, { opacity: 0.8 })), 0, 0.37, 0);
  (gel.material as THREE.MeshStandardMaterial).transparent = true;
  g.add(gel);
  for (const x of [-0.4, 0.4]) g.add(at(block(ctx, 0.3, 0.12, 0.08, dark), x, 0.4, -0.9)); // puits
  g.add(at(block(ctx, 0.12, 0.2, 0.12, ctx.mat(0xd0342c)), -1.35, 0.5, 0.9), at(block(ctx, 0.12, 0.2, 0.12, dark), 1.35, 0.5, 0.9));
  g.add(at(block(ctx, 0.12, 0.2, 0.12, ctx.mat(0xd0342c)), -1.35, 0.5, -0.9));
  const bar = ctx.mat(0xff8a1f, { emissive: 0xff8a1f });
  const meshes = Array.from({ length: 15 }, () => { const m = at(block(ctx, 0.28, 0.02, 0.04, bar), 0, 0.43, 0); m.visible = false; g.add(m); return m; });
  const set = (s: GelS) => {
    meshes.forEach((m) => (m.visible = false));
    s.bandes.forEach((b, i) => {
      const m = meshes[i];
      m.visible = !b.sorti && s.t > 0;
      m.position.set(b.lane === 0 ? -0.4 : 0.4, 0.43, -0.9 + (b.d / GEL_LEN) * 1.8);
      m.scale.z = Math.max(0.5, b.w / 1.5);
    });
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}

/* ------------------------------------------------------------------ croissance : erlenmeyer sur agitateur, boîte de Petri */
interface BactS { od: number; milieu: number; n: number }
export function croissanceProp(ctx: BuildCtx, g: THREE.Group): Prop<BactS> {
  base(ctx, g);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(roundedBox(ctx, 1.8, 0.22, 1.5, 0.05, ctx.plastic(0xe4e8ea, 0.5)), -0.9, 0.2, 0), at(cyl(ctx, 0.5, 0.5, 0.05, dark, 28), -0.9, 0.33, 0));
  g.add(at(lathe(ctx, glassProfile([[0.6, 0], [0.62, 0.02], [0.2, 1.3], [0.2, 1.7], [0.24, 1.75]], 0.035), ctx.glass(0.28, 0xdcebf2), 36), -0.9, 0.36, 0));
  const liqMat = ctx.liquid(0xd9b86a, 0.4);
  const liq = lathe(ctx, [[0, 0], [0.56, 0], [0.4, 0.6], [0, 0.6]], liqMat, 32);
  g.add(at(liq, -0.9, 0.4, 0));
  g.add(at(cyl(ctx, 0.18, 0.18, 0.18, ctx.plastic(0xf4f4ee, 0.8), 16), -0.9, 2.15, 0));
  // boîte de Petri
  g.add(at(cyl(ctx, 0.7, 0.7, 0.12, ctx.glass(0.3, 0xdcebf2), 36), 1.0, 0.17, 0.1));
  const gelose = at(cyl(ctx, 0.64, 0.64, 0.05, ctx.liquid(0xe8c870, 0.9), 36), 1.0, 0.16, 0.1);
  g.add(gelose);
  const rand = rng(5);
  const cols = Array.from({ length: 60 }, () => {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.55;
    const m = at(cyl(ctx, 0.035, 0.035, 0.02, ctx.plastic(0xf4efe0, 0.7), 8), 1.0 + Math.cos(a) * r, 0.2, 0.1 + Math.sin(a) * r);
    m.visible = false;
    g.add(m);
    return m;
  });
  const set = (s: BactS) => {
    liqMat.color.set(MILIEUX[s.milieu].name.startsWith("Bouillon") ? 0xd9b86a : 0xd8e4dc);
    liqMat.opacity = Math.min(0.95, 0.25 + 0.18 * Math.min(4, s.od * 2));
    cols.forEach((m, i) => (m.visible = i < Math.min(60, s.n)));
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}

/* ------------------------------------------------------------------ microscope : statif, tourelle, platine, oculaire */
interface MicS { obj: number; mp: number }
export function microscopeProp(ctx: BuildCtx, g: THREE.Group): Prop<MicS> {
  base(ctx, g);
  const body = ctx.plastic(0xe4e8ea, 0.45), dark = ctx.plastic(0x2a3138, 0.5), steel = ctx.metal(0xc4ccd1, 0.25);
  g.add(at(roundedBox(ctx, 1.5, 0.2, 1.4, 0.06, body), -0.2, 0.2, 0));
  g.add(at(block(ctx, 0.3, 2.3, 0.4, body), 0.45, 1.3, 0));
  g.add(at(block(ctx, 0.9, 0.25, 0.4, body), 0.1, 2.35, 0));
  const tube = at(cyl(ctx, 0.14, 0.14, 1.1, dark, 18), -0.15, 2.95, 0);
  tube.rotation.z = 0;
  g.add(tube, at(cyl(ctx, 0.1, 0.1, 0.4, steel, 16), -0.15, 3.7, 0), at(cyl(ctx, 0.16, 0.16, 0.22, body, 20), -0.15, 2.32, 0));
  g.add(at(block(ctx, 0.9, 0.08, 0.7, dark), -0.2, 1.1, 0), at(block(ctx, 0.5, 0.02, 0.22, ctx.glass(0.4, 0xdcebf2)), -0.15, 1.16, 0)); // platine + lame
  g.add(at(cyl(ctx, 0.12, 0.12, 0.3, ctx.mat(0xfff2b0, { emissive: 0xfff2b0 }), 16), -0.15, 0.45, 0), at(cyl(ctx, 0.08, 0.08, 0.7, steel, 12), -0.15, 0.8, 0));
  const objs = OBJ.map((_o, i) => {
    const m = at(cyl(ctx, 0.045 + i * 0.008, 0.05 + i * 0.012, 0.3 + i * 0.05, steel, 14), -0.15 + Math.cos(i * 1.2 - 1.8) * 0.1, 1.9, Math.sin(i * 1.2 - 1.8) * 0.1);
    g.add(m);
    return m;
  });
  const knob = at(cyl(ctx, 0.22, 0.22, 0.12, ctx.plastic(0x4a5a66, 0.5), 28), 0.62, 1.1, 0);
  knob.rotation.x = Math.PI / 2;
  g.add(knob);
  const set = (s: MicS) => {
    objs.forEach((m, i) => (m.position.y = i === s.obj ? 1.78 : 1.95));
    knob.rotation.y = s.mp * 0.2;
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}
