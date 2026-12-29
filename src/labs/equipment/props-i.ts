import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { glow } from "../props-kit";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ pont de Wheatstone : platine, quatre résistances, galvanomètre à aiguille */
interface WS { frac: number }
export function wheatProp(ctx: BuildCtx, g: THREE.Group): Prop<WS> {
  base(ctx, g);
  g.add(at(roundedBox(ctx, 3.2, 0.12, 1.6, 0.04, ctx.plastic(0x3a5a46, 0.6)), 0, 0.16, 0));
  const res = ctx.plastic(0xe0c890, 0.7);
  for (const [x, z] of [[-0.9, -0.4], [0.2, -0.4], [-0.9, 0.5], [0.2, 0.5]] as const) {
    g.add(at(cyl(ctx, 0.09, 0.09, 0.6, res, 14), x, 0.34, z));
    g.children[g.children.length - 1].rotation.z = Math.PI / 2;
    g.add(at(block(ctx, 0.06, 0.04, 0.5, ctx.plastic(0x8a6a3a, 0.6)), x - 0.1, 0.34, z));
  }
  // galvanomètre : boîtier avec cadran et aiguille
  g.add(at(roundedBox(ctx, 1.0, 0.7, 0.8, 0.06, ctx.plastic(0x2a3138, 0.5)), 1.2, 0.55, 0));
  g.add(at(block(ctx, 0.02, 0.5, 0.7, ctx.plastic(0xf4f4ee, 0.9)), 0.69, 0.6, 0));
  const needle = new THREE.Group();
  needle.add(at(block(ctx, 0.015, 0.3, 0.012, ctx.mat(0xd33a2a, { emissive: 0x551108 })), 0, 0.15, 0));
  needle.position.set(0.66, 0.4, 0);
  g.add(needle);
  g.add(at(cyl(ctx, 0.06, 0.06, 0.1, glow(ctx, 0xffd54f), 12), 0.2, 0.7, -0.4));
  return { update: (s) => { needle.rotation.x = Math.max(-1, Math.min(1, s.frac)) * 0.9; }, tick: (_d, s) => { needle.rotation.x = Math.max(-1, Math.min(1, s.frac)) * 0.9; } };
}

/* ------------------------------------------------------------------ bobines de Helmholtz : deux bobines et une sonde */
interface HS { geo: number; x: number; I: number; mode: number }
export function helmProp(ctx: BuildCtx, g: THREE.Group): Prop<HS> {
  base(ctx, g);
  const cu = ctx.metal(0xb87333, 0.4);
  const coil = (x: number) => {
    const c = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.75, 0.09, 12, 40)), cu);
    c.rotation.y = Math.PI / 2;
    c.position.set(x, 0.95, 0);
    g.add(c);
    return c;
  };
  const c1 = coil(-0.375), c2 = coil(0.375);
  g.add(at(block(ctx, 3.2, 0.05, 0.1, ctx.metal(0xc4ccd1, 0.3)), 0, 0.24, 0));
  const probe = new THREE.Group();
  probe.add(at(cyl(ctx, 0.04, 0.04, 0.6, ctx.plastic(0x1d252b, 0.5), 10), 0, 0.45, 0), at(block(ctx, 0.1, 0.14, 0.03, ctx.metal(0xdfe4e8, 0.2)), 0, 0.8, 0));
  g.add(probe);
  const compass = new THREE.Group();
  compass.add(at(cyl(ctx, 0.2, 0.2, 0.04, ctx.plastic(0xf4f4ee, 0.8), 24), 0, 0, 0));
  const needle = at(block(ctx, 0.3, 0.02, 0.03, ctx.mat(0xd33a2a, { emissive: 0x330a05 })), 0, 0.03, 0);
  compass.add(needle);
  compass.position.set(0, 0.95, 0);
  g.add(compass);
  const set = (s: HS) => {
    const d = s.geo === 0 ? 0 : s.geo === 1 ? 0.75 : 1.5;
    c1.position.x = s.geo === 0 ? 0 : -d / 2;
    c2.position.x = d / 2;
    c2.visible = s.geo !== 0;
    probe.position.x = Math.max(-1.4, Math.min(1.4, s.x * 0.1));
    probe.visible = s.mode === 0;
    compass.visible = s.mode === 1;
    needle.rotation.y = -Math.atan(Math.min(s.I * 12, 40));
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}

/* ------------------------------------------------------------------ transformateur : noyau feuilleté, deux bobinages */
interface TS { u1: number; chaud: number }
export function transfoProp(ctx: BuildCtx, g: THREE.Group): Prop<TS> {
  base(ctx, g);
  const iron = ctx.metal(0x7b838a, 0.5);
  g.add(at(block(ctx, 2.4, 0.3, 0.7, iron), 0, 0.3, 0), at(block(ctx, 2.4, 0.3, 0.7, iron), 0, 1.9, 0), at(block(ctx, 0.3, 1.9, 0.7, iron), -1.05, 1.1, 0), at(block(ctx, 0.3, 1.9, 0.7, iron), 1.05, 1.1, 0));
  const primary = ctx.mat(0xb87333, { rough: 0.5 }), second = ctx.mat(0xc9a24a, { rough: 0.5 });
  const p = at(cyl(ctx, 0.55, 0.55, 1.2, primary, 28), -1.05, 1.1, 0);
  const s = at(cyl(ctx, 0.5, 0.5, 1.2, second, 28), 1.05, 1.1, 0);
  g.add(p, s);
  g.add(at(block(ctx, 0.3, 0.08, 0.3, glow(ctx, 0xff7a3a)), 0, 2.1, 0));
  const lamp = g.children[g.children.length - 1];
  return { update: (st) => { lamp.visible = st.chaud > 0; } };
}
