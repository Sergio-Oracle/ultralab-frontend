import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, cyl, lathe, roundedBox } from "../parts";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ capsule : la flamme suit le flux de chaleur de la trajectoire calculée */
interface CapS { trace: { t: number; h: number; q: number }[]; qMax: number; hautMax: number }
export function capsuleProp(ctx: BuildCtx, g: THREE.Group): Prop<CapS> {
  base(ctx, g);
  const corps = new THREE.Group();
  const bouclier = ctx.plastic(0x5a4a3a, 0.9), coque = ctx.plastic(0xe4e8ea, 0.5);
  corps.add(lathe(ctx, [[0, 0], [0.5, 0.02], [0.62, 0.1], [0.45, 0.65], [0.15, 0.85], [0, 0.85]], coque, 36));
  corps.add(at(lathe(ctx, [[0, -0.08], [0.45, -0.04], [0.62, 0.1], [0.5, 0.02], [0, 0]], bouclier, 36), 0, 0, 0));
  corps.position.set(0, 1.5, 0);
  g.add(corps);
  const flamme = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 20, 1, true), ctx.mat(0xff9d3a, { emissive: 0xff6a00, opacity: 0.55 }));
  flamme.rotation.x = Math.PI;
  flamme.position.set(0, 0.85, 0);
  g.add(flamme);
  const marque = at(cyl(ctx, 0.02, 0.02, 1.8, ctx.plastic(0x2a3138, 0.5), 8), 1.3, 0.95, 0);
  g.add(marque);
  const alt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), ctx.mat(0xffd54f, { emissive: 0x6a5410 }));
  g.add(alt);
  let clock = 0;
  const show = (s: CapS, t: number) => {
    let p = s.trace[0];
    for (const q of s.trace) { if (q.t > t) break; p = q; }
    const k = s.qMax > 0 ? Math.min(1, p.q / s.qMax) : 0;
    flamme.scale.set(0.3 + 0.9 * k, 0.2 + 1.2 * k, 0.3 + 0.9 * k);
    flamme.position.y = 1.5 - 0.05 - flamme.scale.y * 0.7;
    flamme.visible = k > 0.02;
    alt.position.set(1.3, 0.05 + (p.h / s.hautMax) * 1.8, 0);
  };
  return { update: (s) => { clock = 0; show(s, 0); }, tick: (dt, s) => { const T = s.trace[s.trace.length - 1].t; clock = (clock + dt * Math.max(1, T / 12)) % (T + 3); show(s, clock); } };
}

/* ------------------------------------------------------------------ globe fixe, trace dans le repère terrestre, satellite, anneau d'empreinte */
interface GlobeS { track: [number, number, number][]; pos: [number, number, number]; ring: [number, number, number][] }
const K = 0.27 / 6371;
export function globeProp(ctx: BuildCtx, g: THREE.Group): Prop<GlobeS> {
  base(ctx, g);
  const groupe = new THREE.Group();
  groupe.position.set(0, 1.1, 0);
  g.add(groupe);
  groupe.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), ctx.mat(0x2a6fb0, { rough: 0.8 })));
  const ligneMat = new THREE.LineBasicMaterial({ color: 0xffd54f }), ringMat = new THREE.LineBasicMaterial({ color: 0x6fdc8c });
  let trace: THREE.Line | null = null, ring: THREE.Line | null = null;
  const sat = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), ctx.mat(0xff9d3a, { emissive: 0x6a3a10 }));
  groupe.add(sat);
  const geo = (pts: [number, number, number][]) => ctx.track(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z]) => new THREE.Vector3(x * K, z * K, -y * K))));
  const set = (s: GlobeS) => {
    if (trace) { groupe.remove(trace); trace.geometry.dispose(); }
    if (ring) { groupe.remove(ring); ring.geometry.dispose(); }
    trace = new THREE.Line(geo(s.track), ligneMat); groupe.add(trace);
    ring = new THREE.Line(geo(s.ring), ringMat); groupe.add(ring);
    sat.position.set(s.pos[0] * K, s.pos[2] * K, -s.pos[1] * K);
  };
  return { update: (s) => set(s), tick: () => undefined };
}

/* ------------------------------------------------------------------ globe et nuage de satellites */
interface NuageS { sats: [number, number, number][]; rayon: number }
export function nuageProp(ctx: BuildCtx, g: THREE.Group): Prop<NuageS> {
  base(ctx, g);
  const groupe = new THREE.Group();
  groupe.position.set(0, 1.1, 0);
  g.add(groupe);
  groupe.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 22), ctx.mat(0x2a6fb0, { rough: 0.8 })));
  let pts: THREE.Points | null = null;
  const set = (s: NuageS) => {
    if (pts) { groupe.remove(pts); pts.geometry.dispose(); }
    const R = 0.6 * s.rayon;
    pts = new THREE.Points(ctx.track(new THREE.BufferGeometry().setFromPoints(s.sats.map(([x, y, z]) => new THREE.Vector3(x * R, z * R, -y * R)))), new THREE.PointsMaterial({ color: 0xffd54f, size: 0.045 }));
    groupe.add(pts);
  };
  return { update: (s) => set(s), tick: (dt) => { groupe.rotation.y += dt * 0.2; } };
}
