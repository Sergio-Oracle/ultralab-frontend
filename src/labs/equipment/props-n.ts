import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, lathe, roundedBox } from "../parts";
import { FORMES } from "../sim/poterie";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
const TERRES = [0x7a5a3a, 0xb59468, 0x8f7350, 0xc7a97a, 0x6b4f33, 0xa08560];

/* ------------------------------------------------------------------ coupe de fouille : couches empilées, fosse, repère de lecture */
interface StratiS { couches: { e: number }[]; fosses: { x0: number; x1: number; haut: number; fond: number }[]; largeur: number; x: number; z: number }
export function stratiProp(ctx: BuildCtx, g: THREE.Group): Prop<StratiS> {
  base(ctx, g);
  const coupe = new THREE.Group();
  g.add(coupe);
  const pion = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), ctx.mat(0xd0342c, { emissive: 0x7a1510 }));
  g.add(pion);
  const build = (s: StratiS) => {
    coupe.clear();
    const k = 3.0 / s.largeur, total = s.couches.reduce((a, c) => a + c.e, 0);
    let z = 0;
    s.couches.forEach((c, i) => {
      const h = c.e * k;
      coupe.add(at(block(ctx, 3.0, h - 0.004, 0.5, ctx.plastic(TERRES[i % TERRES.length], 0.95)), 0, 0.1 + (total * k) - z * k - h / 2, 0));
      z += c.e;
    });
    for (const f of s.fosses) {
      const w = (f.x1 - f.x0) * k, h = (f.fond - f.haut) * k;
      coupe.add(at(block(ctx, w, h, 0.02, ctx.plastic(0x2e2418, 1)), -1.5 + (f.x0 * k) + w / 2, 0.1 + total * k - f.haut * k - h / 2, 0.26));
    }
    pion.position.set(-1.5 + s.x * k, 0.1 + total * k - s.z * k, 0.3);
    pion.visible = s.z >= 0 && s.z < total;
  };
  return { update: (s) => build(s), tick: () => undefined };
}

/* ------------------------------------------------------------------ drone au-dessus d'un site : pyramide de visée, emprise au sol */
interface PhotoS { H: number; a: number; b: number; L: number; l: number }
export function droneProp(ctx: BuildCtx, g: THREE.Group): Prop<PhotoS> {
  base(ctx, g);
  const site = at(block(ctx, 1, 0.03, 1, ctx.plastic(0x9c8460, 0.95)), 0, 0.12, 0);
  g.add(site);
  const drone = new THREE.Group();
  const noir = ctx.plastic(0x2a3138, 0.5);
  drone.add(block(ctx, 0.3, 0.08, 0.3, ctx.plastic(0xe4e8ea, 0.5)));
  for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) { drone.add(at(block(ctx, 0.3, 0.015, 0.015, noir), x * 0.5, 0.02, z * 0.5)); drone.add(at(cyl(ctx, 0.11, 0.11, 0.012, noir, 16), x, 0.05, z)); }
  g.add(drone);
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), ctx.mat(0xffd54f, { opacity: 0.28 }));
  pyr.rotation.y = Math.PI / 4;
  const trace = at(block(ctx, 1, 0.012, 1, ctx.mat(0xffd54f, { opacity: 0.6 })), 0, 0.14, 0);
  g.add(pyr, trace);
  const set = (s: PhotoS) => {
    const k = 1.9 / Math.max(s.L, s.l * 1.5), sw = s.L * k, sd = s.l * k; // site : longueur en x, largeur en z
    site.scale.set(sw, 1, sd);
    const fa = Math.min(s.a * k, sw), fb = Math.min(s.b * k, sd * 1.4);
    const y = 0.35 + Math.min(1, s.H / 120) * 1.0;
    drone.position.set(-sw / 2 + fa / 2, y, -sd / 2 + fb / 2);
    pyr.position.set(drone.position.x, 0.14 + (y - 0.14) / 2, drone.position.z);
    pyr.scale.set(fa / 1.4142, y - 0.14, fb / 1.4142);
    pyr.rotation.set(Math.PI, Math.PI / 4, 0);
    trace.scale.set(fa, 1, fb);
    trace.position.set(drone.position.x, 0.14, drone.position.z);
  };
  return { update: (s) => set(s), tick: () => undefined };
}

/* ------------------------------------------------------------------ vase de profil donné et tesson de bord en couleur */
interface TessonS { forme: number; D: number; theta: number }
export function tessonProp(ctx: BuildCtx, g: THREE.Group): Prop<TessonS> {
  base(ctx, g);
  const vase = new THREE.Group(), tesson = new THREE.Group();
  g.add(vase, tesson);
  const argile = ctx.mat(0xc9854a, { rough: 0.85, metal: 0, double: true });
  const orange = ctx.mat(0xe2552a, { rough: 0.7, metal: 0, double: true });
  let cle = "";
  const set = (s: TessonS) => {
    const k0 = `${s.forme}-${Math.round(s.theta * 100)}`;
    if (k0 === cle) return;
    cle = k0;
    vase.clear(); tesson.clear();
    const p = FORMES[s.forme].prof;
    const haut = p[p.length - 1][1], large = Math.max(...p.map((q) => q[0])) * 2;
    const k = Math.min(1.6 / haut, 1.7 / large);
    const pts: [number, number][] = [[0, 0.1], ...p.map(([r, z]): [number, number] => [r * k, 0.1 + z * k])];
    vase.add(lathe(ctx, pts, argile, 48));
    // arc de bord conservé : un tore partiel au niveau du bord
    const R = 0.5 * k;
    const arc = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(R, 0.035, 8, 40, Math.max(0.05, s.theta))), orange);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.max(0.05, s.theta) / 2 + Math.PI / 2;
    arc.position.y = 0.1 + haut * k + 0.01;
    tesson.add(arc);
  };
  return { update: (s) => set(s), tick: () => undefined };
}
