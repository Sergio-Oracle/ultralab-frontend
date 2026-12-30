import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.6, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ circuit de Kirchhoff : plaque, piles, résistances et trois barres de courant */
interface KirS { i1: number; i2: number; i3: number; surchauffe: [boolean, boolean, boolean] }
export function kirchhoffProp(ctx: BuildCtx, g: THREE.Group): Prop<KirS> {
  base(ctx, g);
  g.add(at(block(ctx, 3.5, 0.08, 2.3, ctx.plastic(0x2c7a4b, 0.55)), 0, 0.14, 0));
  const cuivre = ctx.metal(0xc98b4a, 0.4), noir = ctx.plastic(0x2a3138, 0.5), beige = ctx.plastic(0xd9c9a3, 0.6);
  // pistes
  g.add(at(block(ctx, 2.9, 0.02, 0.07, cuivre), 0, 0.2, -0.45));
  g.add(at(block(ctx, 2.9, 0.02, 0.07, cuivre), 0, 0.2, 0.45));
  g.add(at(block(ctx, 0.07, 0.02, 0.9, cuivre), 0, 0.2, 0));
  g.add(at(block(ctx, 0.07, 0.02, 0.9, cuivre), -1.45, 0.2, 0));
  g.add(at(block(ctx, 0.07, 0.02, 0.9, cuivre), 1.45, 0.2, 0));
  // piles
  for (const [x, nom] of [[-1.45, "E1"], [1.45, "E2"]] as const) {
    const pile = at(cyl(ctx, 0.2, 0.2, 0.55, ctx.plastic(0x4a6b82, 0.4), 24), x, 0.5, 0);
    pile.rotation.x = Math.PI / 2;
    g.add(pile, at(ctx.label(nom, 0.24), x, 0.95, 0));
  }
  // trois résistances posées à plat
  const res: THREE.Mesh[] = [];
  for (const [x, z, rot, nom] of [[-0.75, -0.45, 0, "R1"], [0.75, -0.45, 0, "R2"], [0, 0, Math.PI / 2, "R3"]] as const) {
    const r = at(cyl(ctx, 0.1, 0.1, 0.62, beige, 20), x, 0.3, z);
    r.rotation.z = Math.PI / 2;
    r.rotation.y = rot;
    res.push(r);
    g.add(r, at(ctx.label(nom, 0.2), x + (rot ? 0.28 : 0), 0.62, z + (rot ? 0 : -0.28)));
    for (const dx of [-0.16, -0.06, 0.1]) {
      const bande = at(cyl(ctx, 0.104, 0.104, 0.035, ctx.plastic(0x7a3b12, 0.5), 20), 0, dx, 0);
      r.add(bande);
    }
  }
  g.add(at(cyl(ctx, 0.07, 0.07, 0.04, noir, 14), 0, 0.22, -0.45)); // nœud A
  // barres de courant : hauteur proportionnelle à |I| (la plus grande vaut toujours 1,2)
  const barres: THREE.Mesh[] = [];
  const mat = [ctx.mat(0x4dd0e1, { emissive: 0x0b4a52 }), ctx.mat(0xff9d3a, { emissive: 0x5a3000 })];
  for (const [i, x] of [-0.7, 0, 0.7].entries()) {
    const b = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.34, 1, 0.34)), mat[0]);
    b.position.set(x, 0.2, 0.95);
    barres.push(b);
    g.add(b, at(ctx.label(`I${i + 1}`, 0.2), x, 0.12, 1.25));
  }
  const rouge = ctx.mat(0xff6b6b, { emissive: 0x6a1010 });
  return {
    update: (s) => {
      const m = Math.max(Math.abs(s.i1), Math.abs(s.i2), Math.abs(s.i3), 1e-12);
      [s.i1, s.i2, s.i3].forEach((i, k) => {
        const h = Math.max(0.01, (Math.abs(i) / m) * 1.2);
        barres[k].scale.y = h;
        barres[k].position.y = 0.2 + h / 2;
        barres[k].material = mat[i < 0 ? 1 : 0];
      });
      res.forEach((r, k) => { r.material = s.surchauffe[k] ? rouge : beige; });
    },
  };
}

/* ------------------------------------------------------------------ champ électrique : deux charges sur une plaque, une sonde et la flèche du champ */
interface ChampS { q1: number; q2: number; x1: number; x2: number; px: number; py: number; ex: number; ey: number }
export function champProp(ctx: BuildCtx, g: THREE.Group): Prop<ChampS> {
  base(ctx, g);
  const K = 3.4 / 40; // centimètres → unités de la maquette
  const grille = ctx.plastic(0xe9eef1, 0.7);
  g.add(at(block(ctx, 3.4, 0.01, 0.015, grille), 0, 0.11, 0), at(block(ctx, 0.015, 0.01, 2.1, grille), 0, 0.11, 0));
  const colors = (q: number) => (q > 0 ? 0xff9d3a : q < 0 ? 0x4dd0e1 : 0xaab4bb);
  const emis = (q: number) => (q > 0 ? 0x5a3000 : q < 0 ? 0x0b4a52 : 0x000000);
  const boules = [0, 1].map(() => {
    const m = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(1, 28, 18)), ctx.mat(0xaab4bb));
    g.add(m);
    return m;
  });
  const sonde = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.07, 16, 12)), ctx.mat(0xffd54f, { emissive: 0x6a5410 }));
  g.add(sonde);
  const fleche = new THREE.Group();
  fleche.add(at(cyl(ctx, 0.022, 0.022, 0.4, ctx.mat(0xffd54f, { emissive: 0x6a5410 }), 8), 0.2, 0, 0));
  fleche.children[0].rotation.z = Math.PI / 2;
  const tete = cyl(ctx, 0, 0.06, 0.14, ctx.mat(0xffd54f, { emissive: 0x6a5410 }), 10);
  tete.rotation.z = -Math.PI / 2;
  fleche.add(at(tete, 0.47, 0, 0));
  g.add(fleche);
  const place = (m: THREE.Mesh, x: number, q: number) => {
    const r = 0.1 + 0.035 * Math.sqrt(Math.abs(q));
    m.scale.setScalar(r);
    m.position.set(x * 100 * K, 0.11 + r, 0);
    const mt = m.material as THREE.MeshStandardMaterial;
    mt.color.setHex(colors(q)); mt.emissive.setHex(emis(q));
  };
  return {
    update: (s) => {
      place(boules[0], s.x1, s.q1);
      place(boules[1], s.x2, s.q2);
      sonde.position.set(s.px * K, 0.2, -s.py * K);
      fleche.position.copy(sonde.position);
      fleche.rotation.y = Math.atan2(s.ey, s.ex);
      fleche.visible = Math.hypot(s.ex, s.ey) > 1e-9;
    },
  };
}

/* ------------------------------------------------------------------ équilibre chimique : cylindre à piston chauffé, teinte selon la composition */
interface EqS { reaction: number; V: number; tC: number; teinte: number }
export function equilibreProp(ctx: BuildCtx, g: THREE.Group): Prop<EqS> {
  base(ctx, g);
  const plaque = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.85, 0.9, 0.16, 36)), ctx.mat(0x3a444c, { emissive: 0x000000 }));
  plaque.position.set(0, 0.18, 0);
  g.add(plaque);
  const verre = cyl(ctx, 0.62, 0.62, 2.2, ctx.glass(0.18), 36);
  verre.position.set(0, 0.26 + 1.1, 0);
  g.add(verre);
  const contenu = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.58, 0.58, 1, 36)), ctx.mat(0xe8d9a0, { opacity: 0.5 }));
  g.add(contenu);
  const piston = cyl(ctx, 0.6, 0.6, 0.1, ctx.metal(0x8b979e, 0.4), 36);
  const tige = cyl(ctx, 0.05, 0.05, 1.2, ctx.metal(0xb4bcc2, 0.3), 12);
  g.add(piston, tige);
  for (const y of [0.9, 1.5, 2.1]) g.add(at(block(ctx, 0.04, 0.012, 0.18, ctx.plastic(0x2a3138, 0.5)), 0.63, y, 0));
  return {
    update: (s) => {
      const gaz = s.reaction > 0;
      const h = 0.15 + (1.9 * s.V) / 20;
      contenu.scale.y = h;
      contenu.position.set(0, 0.26 + h / 2, 0);
      const m = contenu.material as THREE.MeshStandardMaterial;
      if (s.reaction === 0) { m.color.setHex(0xe8d9a0); m.opacity = 0.55; }
      else if (s.reaction === 1) { m.color.setHex(s.teinte > 0.5 ? 0x8a3b12 : 0xc89a6a); m.opacity = 0.12 + 0.7 * s.teinte; }
      else { m.color.setHex(0xcfe9f2); m.opacity = 0.2; }
      m.transparent = true;
      piston.visible = tige.visible = gaz;
      piston.position.set(0, 0.26 + h + 0.05, 0);
      tige.position.set(0, 0.26 + h + 0.7, 0);
      const t = Math.min(1, s.tC / 500);
      (plaque.material as THREE.MeshStandardMaterial).emissive.setRGB(0.8 * t, 0.22 * t, 0.02 * t);
    },
  };
}
