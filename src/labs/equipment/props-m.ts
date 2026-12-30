import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
const COULEURS = [0xe8e2d0, 0xb9b2a4, 0xf0d98a, 0xd9b27c, 0xc7cdd1, 0xd8c7a0];

/* ------------------------------------------------------------------ paroi : tranche de mur, couches à l'échelle (épaisseur ×3) */
interface ParoiS { couches: { nom: string; e: number }[]; Tsi: number; cond: boolean; Ti: number; Te: number }
export function paroiProp(ctx: BuildCtx, g: THREE.Group): Prop<ParoiS> {
  base(ctx, g);
  const slab = new THREE.Group();
  g.add(slab);
  const goutte = ctx.mat(0x4aa3e0, { emissive: 0x1a5a8a });
  const gouttes = Array.from({ length: 8 }, (_, i) => {
    const m = at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), goutte), -1.1 + (i % 4) * 0.14, 0.6 + Math.floor(i / 4) * 0.45, 0);
    m.visible = false;
    g.add(m);
    return m;
  });
  const build = (s: ParoiS) => {
    slab.clear();
    const tot = s.couches.reduce((a, c) => a + c.e, 0) * 3;
    let x = -tot / 2;
    s.couches.forEach((c, i) => {
      const w = Math.max(0.03, c.e * 3);
      const vif = /laine|polystyr|polyur|liège/i.test(c.nom);
      const m = at(block(ctx, w, 1.6, 1.2, ctx.plastic(vif ? 0xf0d98a : COULEURS[i % COULEURS.length], 0.8)), x + w / 2, 0.9, 0);
      slab.add(m);
      x += w;
    });
    gouttes.forEach((m) => { m.position.x = -tot / 2 - 0.06; m.visible = s.cond; });
    // face intérieure à gauche (x < 0), teintée selon la température de surface
    const t = Math.min(1, Math.max(0, (s.Tsi - s.Te) / Math.max(1, s.Ti - s.Te)));
    const face = at(block(ctx, 0.02, 1.6, 1.2, ctx.mat(new THREE.Color().setHSL(0.6 - 0.58 * t, 0.7, 0.55).getHex(), { emissive: new THREE.Color().setHSL(0.6 - 0.58 * t, 0.7, 0.2).getHex() })), -tot / 2 - 0.015, 0.9, 0);
    slab.add(face);
  };
  return { update: (s) => build(s), tick: () => undefined };
}

/* ------------------------------------------------------------------ poutre en béton armé : flèche exagérée, fissures, armatures */
interface PoutreS { b: number; h: number; nb: number; etat: string; taux: number; xi: number; d: number; x: number }
export function poutreProp(ctx: BuildCtx, g: THREE.Group): Prop<PoutreS> {
  base(ctx, g);
  const beton = ctx.plastic(0xb9bcbe, 0.9), rouge = ctx.plastic(0xc8504a, 0.8), acier = ctx.mat(0x6b7a86, { metal: 0.7, rough: 0.4 });
  const fiss = ctx.mat(0x1c1c1c);
  const appui = ctx.plastic(0x4a5560, 0.6);
  g.add(at(block(ctx, 0.3, 0.3, 1.0, appui), -1.5, 0.25, 0), at(block(ctx, 0.3, 0.3, 1.0, appui), 1.5, 0.25, 0));
  const N = 14, L = 3.2;
  const seg = Array.from({ length: N }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), beton); g.add(m); return m; });
  const barres = Array.from({ length: 8 }, () => { const m = at(cyl(ctx, 0.03, 0.03, L, acier, 10), 0, 0, 0); m.rotation.z = Math.PI / 2; g.add(m); return m; });
  const fissures = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1, 1.02), fiss); g.add(m); return m; });
  const set = (s: PoutreS) => {
    const hh = Math.min(1.1, Math.max(0.3, (s.h / 500) * 0.5)), ww = Math.min(1.0, Math.max(0.2, (s.b / 250) * 0.4));
    const f = Math.min(1, s.taux) * 0.28 * (s.etat === "rupture" ? 1.4 : 1);
    const mat = s.etat === "rupture" ? rouge : beton;
    seg.forEach((m, i) => {
      const x0 = -L / 2 + (L * (i + 0.5)) / N, u = x0 / (L / 2);
      const sag = f * (1 - u * u);
      m.material = mat;
      m.scale.set(L / N + 0.002, hh, ww);
      m.position.set(x0, 0.45 + hh / 2 - sag, 0);
      m.rotation.z = (4 * f * u) / L;
    });
    barres.forEach((m, i) => {
      m.visible = i < s.nb;
      const row = Math.floor(i / 4), k = i % 4, nrow = Math.min(4, s.nb - row * 4);
      const zz = nrow > 1 ? -ww / 2 + 0.08 + (k * (ww - 0.16)) / (nrow - 1) : 0;
      m.position.set(0, 0.45 + 0.07 + row * 0.07, zz);
      // les barres sont posées en bas de la poutre ; elles descendent un peu avec la flèche (approximation visuelle)
      m.position.y -= f * 0.98;
    });
    const nf = s.etat === "non fissurée" ? 0 : s.etat === "fissurée" ? 5 : 9;
    fissures.forEach((m, i) => {
      m.visible = i < nf;
      const x0 = ((i - (nf - 1) / 2) * 0.28) * (L / 3.2);
      const u = x0 / (L / 2), sag = f * (1 - u * u);
      const hf = Math.max(0.05, hh * (1 - Math.min(0.95, s.x / Math.max(1, s.d + 1))) * 0.9 * (s.etat === "rupture" ? 1.05 : 1));
      m.scale.y = hf;
      m.position.set(x0, 0.45 + hf / 2 - sag, 0);
    });
  };
  return { update: (s) => set(s), tick: () => undefined };
}

/* ------------------------------------------------------------------ petite maison : fenêtre, débord, soleil sur son arc */
interface SolS { hauteur: number; azRel: number; ombre: number; debord: number; jour: boolean }
export function maisonProp(ctx: BuildCtx, g: THREE.Group): Prop<SolS> {
  base(ctx, g);
  const mur = ctx.plastic(0xe9e1cf, 0.85), toit = ctx.plastic(0x9b4a3a, 0.8), vitre = ctx.mat(0x7fb7d8, { opacity: 0.75 }), beton = ctx.plastic(0xb4b8ba, 0.8);
  g.add(at(block(ctx, 1.5, 1.0, 1.3, mur), 0, 0.6, 0), at(block(ctx, 1.7, 0.1, 1.5, toit), 0, 1.15, 0));
  g.add(at(block(ctx, 0.7, 0.5, 0.02, vitre), 0, 0.72, 0.66));
  const porte = at(block(ctx, 0.7, 0.5, 0.025, ctx.mat(0x20262b, { opacity: 0.55 })), 0, 0.97, 0.665);
  g.add(porte);
  const deb = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 1), beton);
  g.add(deb);
  const soleil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), ctx.mat(0xffd54f, { emissive: 0xffb300 }));
  g.add(soleil);
  const set = (s: SolS) => {
    const R = 1.7, h = (s.hauteur * Math.PI) / 180, a = (s.azRel * Math.PI) / 180;
    soleil.visible = s.jour;
    soleil.position.set(-Math.sin(a) * Math.cos(h) * R, 0.3 + Math.sin(h) * R * 0.9, Math.cos(a) * Math.cos(h) * R);
    const D = Math.max(0.001, s.debord * 0.3);
    deb.visible = s.debord > 0;
    deb.scale.set(0.9, 1, D);
    deb.position.set(0, 1.0, 0.66 + D / 2);
    // ombre : part haute de la fenêtre
    const o = Math.min(1, Math.max(0, s.ombre)), hF = 0.5;
    porte.visible = o > 0.01;
    porte.scale.y = Math.max(0.01, o);
    porte.position.set(0, 0.72 + hF / 2 - (hF * o) / 2, 0.665);
  };
  return { update: (s) => set(s), tick: () => undefined };
}
