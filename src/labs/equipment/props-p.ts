import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { BRAS } from "../sim/bras6";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.6, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ bras à six axes : chaîne d'articulations pilotée par les six angles */
interface BrasS { q: readonly number[]; cible?: [number, number, number] }
const K = 1.55; // mètres → unités de la maquette
export function bras6Prop(ctx: BuildCtx, g: THREE.Group): Prop<BrasS> {
  base(ctx, g);
  const orange = ctx.plastic(0xe8741a, 0.38), dark = ctx.plastic(0x2a3138, 0.5), alu = ctx.metal(0xb4bcc2, 0.3);
  const { d1, a2, a3, d6 } = BRAS;
  const racine = new THREE.Group();
  racine.position.set(0, 0.1, 0.1);
  g.add(racine);
  racine.add(at(cyl(ctx, 0.42, 0.46, 0.12, ctx.metal(0x6b757b, 0.5), 32), 0, 0.06, 0));
  racine.add(at(cyl(ctx, 0.26, 0.3, d1 * K - 0.1, dark, 28), 0, 0.12 + (d1 * K - 0.22) / 2, 0));
  const j1 = new THREE.Group(); // axe 1 : verticale
  j1.position.set(0, d1 * K, 0);
  racine.add(j1);
  j1.add(at(cyl(ctx, 0.2, 0.2, 0.22, orange, 24), 0, -0.05, 0));
  const j2 = new THREE.Group(); // axe 2 : épaule (axe horizontal, ici −Z)
  j2.rotation.order = "ZYX";
  j1.add(j2);
  const eps = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.17, 0.17, 0.36, 24)), alu);
  eps.rotation.x = Math.PI / 2;
  j2.add(eps);
  j2.add(at(block(ctx, 0.2, a2 * K, 0.16, orange), 0, (a2 * K) / 2, 0));
  const j3 = new THREE.Group(); // axe 3 : coude
  j3.position.set(0, a2 * K, 0);
  j2.add(j3);
  const cou = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 24)), alu);
  cou.rotation.x = Math.PI / 2;
  j3.add(cou);
  j3.add(at(block(ctx, 0.16, a3 * K, 0.13, orange), 0, (a3 * K) / 2, 0));
  const j4 = new THREE.Group(); // axe 4 : roulis de l'avant-bras
  j4.position.set(0, a3 * K, 0);
  j3.add(j4);
  j4.add(at(cyl(ctx, 0.1, 0.1, 0.16, dark, 20), 0, 0.02, 0));
  const j5 = new THREE.Group(); // axe 5 : tangage du poignet
  j5.position.set(0, 0.1, 0);
  j4.add(j5);
  const poi = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 18)), alu);
  poi.rotation.x = Math.PI / 2;
  j5.add(poi);
  const j6 = new THREE.Group(); // axe 6 : roulis de l'outil
  j5.add(j6);
  j6.add(at(cyl(ctx, 0.07, 0.07, 0.1, dark, 18), 0, 0.06, 0));
  const lg = d6 * K;
  j6.add(at(block(ctx, 0.22, 0.03, 0.05, dark), 0, 0.13, 0));
  j6.add(at(block(ctx, 0.03, lg * 0.7, 0.05, alu), 0.1, 0.13 + lg * 0.35, 0), at(block(ctx, 0.03, lg * 0.7, 0.05, alu), -0.1, 0.13 + lg * 0.35, 0));
  // repère de l'outil : axe d'approche
  const axe = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6)), ctx.mat(0xffd54f, { emissive: 0x6a5410 }));
  axe.position.set(0, 0.13 + lg * 0.7 + 0.35, 0);
  j6.add(axe);
  // cible éventuelle
  const cible = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.06, 14, 10)), ctx.mat(0x6fdc8c, { emissive: 0x1f6a3a }));
  cible.visible = false;
  racine.add(cible);
  const set = (s: BrasS) => {
    const q = s.q;
    j1.rotation.y = q[0];
    j2.rotation.z = -q[1];
    j3.rotation.z = -q[2];
    j4.rotation.y = q[3];
    j5.rotation.z = -q[4];
    j6.rotation.y = q[5];
    cible.visible = !!s.cible;
    if (s.cible) cible.position.set(s.cible[0] * K, s.cible[2] * K, -s.cible[1] * K);
  };
  return { update: (s) => set(s), tick: () => undefined };
}

/* ------------------------------------------------------------------ lidar : maquette de la carte, capteur tournant, nuage de points */
interface LidarS { murs: { a: [number, number]; b: [number, number] }[]; cercles: { x: number; y: number; r: number }[]; vue: [number, number, number, number]; pose: { x: number; y: number; th: number }; pts: [number, number][]; portee: number }
const clip = (a: [number, number], b: [number, number], v: [number, number, number, number]): [[number, number], [number, number]] | null => {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - v[0]], [dx, v[2] - a[0]], [-dy, a[1] - v[1]], [dy, v[3] - a[1]]] as const) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
};
export function lidarProp(ctx: BuildCtx, g: THREE.Group): Prop<LidarS> {
  base(ctx, g);
  const decor = new THREE.Group();
  decor.position.set(0, 0.1, 0);
  g.add(decor);
  const mur = ctx.plastic(0xe9eef1, 0.7), obst = ctx.plastic(0xe8741a, 0.5);
  const pointsMat = new THREE.PointsMaterial({ color: 0x4dd0e1, size: 0.05 });
  const puck = new THREE.Group();
  puck.add(at(cyl(ctx, 0.12, 0.14, 0.1, ctx.plastic(0x2a3138, 0.5), 24), 0, 0.05, 0));
  const tete = new THREE.Group();
  tete.add(at(cyl(ctx, 0.09, 0.09, 0.07, ctx.plastic(0x4a6b82, 0.4), 20), 0, 0.14, 0));
  tete.add(at(block(ctx, 0.05, 0.04, 0.05, ctx.mat(0xff5252, { emissive: 0x6a1010 })), 0.09, 0.14, 0));
  puck.add(tete);
  decor.add(puck);
  let fixes: THREE.Object3D[] = [], pts: THREE.Points | null = null;
  const set = (s: LidarS) => {
    for (const o of fixes) { decor.remove(o); }
    fixes = [];
    const [x0, y0, x1, y1] = s.vue;
    const k = Math.min(3.5 / (x1 - x0), 2.2 / (y1 - y0));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const X = (x: number) => (x - cx) * k, Z = (y: number) => -(y - cy) * k;
    for (const m of s.murs) {
      const c = clip(m.a, m.b, s.vue);
      if (!c) continue;
      const L = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) * k;
      if (L < 0.01) continue;
      const b = block(ctx, L, 0.07, 0.04, mur);
      b.position.set(X((c[0][0] + c[1][0]) / 2), 0.035, Z((c[0][1] + c[1][1]) / 2));
      b.rotation.y = Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]);
      decor.add(b); fixes.push(b);
    }
    for (const c of s.cercles) {
      if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) continue;
      const o = at(cyl(ctx, Math.max(0.02, c.r * k), Math.max(0.02, c.r * k), 0.12, obst, 18), X(c.x), 0.06, Z(c.y));
      decor.add(o); fixes.push(o);
    }
    puck.position.set(X(s.pose.x), 0, Z(s.pose.y));
    if (pts) { decor.remove(pts); pts.geometry.dispose(); }
    pts = new THREE.Points(ctx.track(new THREE.BufferGeometry().setFromPoints(s.pts.filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1).map(([x, y]) => new THREE.Vector3(X(x), 0.1, Z(y))))), pointsMat);
    decor.add(pts);
  };
  return { update: (s) => set(s), tick: (dt) => { tete.rotation.y += dt * 6; } };
}
