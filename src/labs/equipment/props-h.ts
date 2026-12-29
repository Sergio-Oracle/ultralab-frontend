import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { TORS_R } from "../sim/meca";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ ressort : potence, ressort à spires, masses, règle */
interface ResS { x: number; osc: number; m: number }
export function ressortProp(ctx: BuildCtx, g: THREE.Group): Prop<ResS> {
  base(ctx, g);
  const alu = ctx.metal(0xc4ccd1, 0.28), dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(cyl(ctx, 0.04, 0.04, 3.2, alu, 12), -0.9, 1.7, 0), at(block(ctx, 0.9, 0.06, 0.06, alu), -0.45, 3.2, 0), at(block(ctx, 0.5, 0.06, 0.5, dark), -0.9, 0.13, 0));
  // règle graduée verticale derrière le ressort
  g.add(at(block(ctx, 0.12, 2.8, 0.02, ctx.plastic(0xf4f4ee, 0.8)), 0.45, 1.7, -0.25));
  for (let i = 0; i <= 28; i++) g.add(at(block(ctx, i % 5 === 0 ? 0.1 : 0.06, 0.012, 0.01, dark), 0.45 - (i % 5 === 0 ? 0 : 0.02), 3.1 - i * 0.1, -0.235));
  const rings: THREE.Mesh[] = [];
  const spring = new THREE.Group();
  const steel = ctx.plastic(0xe0e5e8, 0.35);
  for (let i = 0; i < 20; i++) {
    const r = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.14, 0.03, 8, 24)), steel);
    r.rotation.x = Math.PI / 2;
    rings.push(r);
    spring.add(r);
  }
  g.add(spring);
  const mass = new THREE.Group();
  const body = cyl(ctx, 0.18, 0.18, 0.25, ctx.metal(0x8a949a, 0.4), 24);
  const hook = at(cyl(ctx, 0.015, 0.015, 0.2, steel, 6), 0, 0.2, 0);
  mass.add(body, hook);
  g.add(mass);
  const top = 3.17, X0 = 0;
  const place = (ext: number) => {
    const L = 0.6 + ext; // longueur du ressort (allongements exagérés : 1 m = 6 unités)
    const yEnd = top - L;
    for (let i = 0; i < rings.length; i++) {
      rings[i].position.set(X0, top - (L * i) / (rings.length - 1), 0);
      rings[i].scale.set(1, 1, 1);
    }
    mass.position.set(X0, yEnd - 0.2, 0);
  };
  return {
    update(s) { place(Math.min(2.0, s.x * 6 + s.osc * 6)); const k = 0.4 + Math.min(0.5, s.m / 1000); mass.scale.set(1, k + 0.3, 1); },
    tick(_dt, s) { place(Math.min(2.0, s.x * 6 + s.osc * 6)); },
  };
}

/* ------------------------------------------------------------------ chute libre : rail vertical, électro-aimant, barrière optique */
interface ChuteS { prog: number; h: number; bille: number; falling: boolean }
export function chuteProp(ctx: BuildCtx, g: THREE.Group): Prop<ChuteS> {
  base(ctx, g);
  const alu = ctx.metal(0xc4ccd1, 0.28), dark = ctx.plastic(0x2a3138, 0.5);
  const top = 3.3, bottomY = 0.3;
  g.add(at(block(ctx, 0.12, top - 0.1, 0.12, alu), 0, (top + 0.1) / 2, -0.35), at(block(ctx, 0.5, 0.35, 0.4, dark), 0, top, -0.1), at(cyl(ctx, 0.1, 0.1, 0.05, ctx.metal(0x888888, 0.4), 16), 0, top - 0.2, -0.1));
  const gate = new THREE.Group();
  gate.add(at(block(ctx, 0.6, 0.08, 0.3, dark), 0, 0, -0.1), at(block(ctx, 0.05, 0.12, 0.05, ctx.mat(0xff3b30, { emissive: 0xff3b30 })), 0, 0.1, 0.0));
  g.add(gate);
  const balls = [0.07, 0.17, 0.25].map((r, i) => {
    const m = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(r, 20, 14)), [ctx.metal(0xc4ccd1, 0.2), ctx.plastic(0xf4f4ee, 0.7), ctx.plastic(0xe8c34a, 0.9)][i]);
    g.add(m);
    return { m, r };
  });
  const H = top - 0.3 - bottomY; // hauteur utile de la maquette (1,5 m)
  const set = (s: ChuteS) => {
    gate.position.y = top - 0.25 - (s.h / 150) * H;
    balls.forEach((b, i) => {
      b.m.visible = i === s.bille;
      b.m.position.set(0, top - 0.25 - b.r - (s.falling || s.prog > 0 ? (s.h / 150) * H * Math.min(1, s.prog) : 0), -0.1);
    });
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}

/* ------------------------------------------------------------------ pendule de torsion : potence, fil, disque, masselottes */
interface TorsS { angle: number; L: number; fil: number; charge: number }
export function torsionProp(ctx: BuildCtx, g: THREE.Group): Prop<TorsS> {
  base(ctx, g);
  const alu = ctx.metal(0xc4ccd1, 0.28), dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(cyl(ctx, 0.04, 0.04, 3.3, alu, 12), -0.9, 1.75, 0), at(block(ctx, 1.1, 0.06, 0.06, alu), -0.35, 3.4, 0), at(block(ctx, 0.5, 0.06, 0.5, dark), -0.9, 0.13, 0));
  const wire = at(cyl(ctx, 0.01, 0.01, 1, ctx.metal(0xd8dde0, 0.2), 6), 0, 2, 0);
  g.add(wire);
  const hang = new THREE.Group();
  hang.add(at(cyl(ctx, 0.75, 0.75, 0.08, ctx.metal(0xa7b0b5, 0.35), 40), 0, 0, 0));
  hang.add(at(block(ctx, 0.9, 0.02, 0.03, dark), 0, 0.06, 0)); // aiguille
  const w1 = at(cyl(ctx, 0.1, 0.1, 0.16, ctx.metal(0x6f777c, 0.4), 16), 0, 0.12, 0), w2 = at(cyl(ctx, 0.1, 0.1, 0.16, ctx.metal(0x6f777c, 0.4), 16), 0, 0.12, 0);
  hang.add(w1, w2);
  g.add(hang);
  const set = (s: TorsS) => {
    const Lm = 0.6 + (s.L / 80) * 1.6; // longueur du fil, exagérée
    const yTop = 3.4;
    wire.scale.set(s.fil === 0 ? 0.8 : 1.3, Lm, s.fil === 0 ? 0.8 : 1.3);
    wire.position.y = yTop - Lm / 2;
    hang.position.y = yTop - Lm - 0.04;
    hang.rotation.y = s.angle;
    const r = TORS_R[s.charge] * 12; // 5 cm → 0,6 unité
    w1.visible = w2.visible = s.charge > 0;
    w1.position.x = r;
    w2.position.x = -r;
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}
