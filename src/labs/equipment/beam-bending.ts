import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { analyse, deflectionAt, inertia, LOADS, MATERIALS, momentAt, SUPPORTS, type BeamIn } from "../sim/beam";
import { sci } from "../plot";

const N = 32;
const W = 6; // longueur affichée
const teal = new THREE.Color(COLORS.teal), amber = new THREE.Color(COLORS.amber), red = new THREE.Color(COLORS.red);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const beamBending: Spec = {
  key: "poutre",
  name: "Poutre en flexion",
  lab: "batiment",
  blurb: "Une poutre rectangulaire chargée. Flèche, moment, contrainte et coefficient de sécurité sont calculés par la résistance des matériaux (Euler-Bernoulli) ; la couleur montre où la poutre travaille le plus. Le poids propre n'est pas pris en compte.",
  experiment:
    "Double la hauteur de la section : la flèche est-elle divisée par 2, 4 ou 8 ? Remplace l'acier par du bois à section égale. Charge la console jusqu'à passer sous un coefficient de sécurité de 1 : la poutre dépasse sa limite élastique.",
  size: [7.4, 3.0, 1.6],
  center: [0, 0.2, 0],
  fit: 3.4,
  params: [
    { id: "L", label: "Portée", min: 1, max: 10, step: 0.5, value: 4, unit: "m" },
    { id: "b", label: "Largeur de la section", min: 50, max: 300, step: 10, value: 100, unit: "mm" },
    { id: "h", label: "Hauteur de la section", min: 50, max: 400, step: 10, value: 200, unit: "mm" },
    { id: "material", label: "Matériau", min: 0, max: MATERIALS.length - 1, step: 1, value: 0, options: MATERIALS.map((m) => m.name) },
    { id: "support", label: "Appuis", min: 0, max: 1, step: 1, value: 0, options: SUPPORTS },
    { id: "load", label: "Chargement", min: 0, max: 1, step: 1, value: 0, options: LOADS },
    { id: "q", label: "Charge (kN ou kN/m)", min: 0.5, max: 100, step: 0.5, value: 10, unit: "kN" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat } = ctx;
    const unit = ctx.track(new THREE.BoxGeometry(1, 1, 1));
    const segs = Array.from({ length: N }, () => {
      const m = mat(COLORS.teal, { metal: 0.45, rough: 0.5 });
      const s = new THREE.Mesh(unit, m);
      group.add(s);
      return s;
    });
    const wall = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.4, 1.8, 1.4)), mat(0x5b6872, { rough: 0.9 }));
    const pins = [0, 1].map(() => new THREE.Mesh(ctx.track(new THREE.ConeGeometry(0.22, 0.34, 4)), mat(COLORS.slate)));
    group.add(wall, ...pins);
    const arrows = Array.from({ length: 9 }, () => ctx.track(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 0.7, COLORS.amber, 0.2, 0.12)));
    for (const a of arrows) group.add(a);

    let p: BeamIn = { L: 4, b: 0.1, h: 0.2, material: 0, support: 0, load: 0, q: 10e3 };
    let k = 1;
    return {
      apply(v: Values) {
        p = { L: v.L, b: v.b / 1000, h: v.h / 1000, material: v.material, support: v.support, load: v.load, q: v.q * 1000 };
        const a = analyse(p);
        const fy = MATERIALS[p.material].fy;
        const I = inertia(p.b, p.h);
        const th = clamp((p.h / p.L) * W, 0.1, 0.9);
        const dp = clamp((p.b / p.L) * W, 0.1, 0.9);
        k = clamp(0.6 / Math.max((a.deflection / p.L) * W, 1e-12), 1, 500);
        const X = (x: number) => (x / p.L) * W - W / 2;
        const Y = (x: number) => -(deflectionAt(p, x) / p.L) * W * k;
        for (let i = 0; i < N; i++) {
          const x = ((i + 0.5) / N) * p.L;
          const xa = Math.max(0, x - p.L / N), xb = Math.min(p.L, x + p.L / N);
          const s = segs[i];
          s.position.set(X(x), Y(x), 0);
          s.scale.set((W / N) * 1.04, th, dp);
          s.rotation.z = Math.atan2(Y(xb) - Y(xa), X(xb) - X(xa));
          const r = (momentAt(p, x) * (p.h / 2)) / I / fy;
          const c = teal.clone().lerp(amber, clamp(r / 0.7, 0, 1)).lerp(red, clamp((r - 0.7) / 0.3, 0, 1));
          (s.material as THREE.MeshStandardMaterial).color.copy(c);
          (s.material as THREE.MeshStandardMaterial).emissive.copy(a.yields ? red : c).multiplyScalar(a.yields ? 0.35 : 0.08);
        }
        const cant = p.support === 1;
        wall.visible = cant;
        wall.position.set(-W / 2 - 0.2, 0, 0);
        pins.forEach((c, i) => {
          c.visible = !cant;
          c.position.set(i === 0 ? -W / 2 : W / 2, -th / 2 - 0.17, 0);
        });
        arrows.forEach((ar, i) => {
          const n = p.load === 1 ? 9 : 1;
          ar.visible = i < n;
          if (i >= n) return;
          const x = p.load === 1 ? (i / 8) * p.L : cant ? p.L : p.L / 2;
          ar.position.set(X(x), Y(x) + th / 2 + 0.7, 0);
        });
      },
      readout() {
        const a = analyse(p);
        const m = MATERIALS[p.material];
        const mm = a.deflection * 1000;
        return [
          { label: "Flèche maximale", value: `${sci(mm)} mm (L/${sci(p.L / a.deflection, 3)})`, warn: a.deflection > a.limit },
          { label: p.support === 1 ? "Limite de service L/125" : "Limite de service L/250", value: `${sci(a.limit * 1000)} mm — ${a.deflection > a.limit ? "dépassée" : "respectée"}` },
          { label: "Moment fléchissant maximal", value: `${sci(a.moment / 1000)} kN·m` },
          { label: "Contrainte maximale σ = M·(h/2)/I", value: `${sci(a.stress / 1e6)} MPa (limite ${sci(m.fy / 1e6)} MPa)`, warn: a.stress > m.fy * 0.67 },
          { label: "Coefficient de sécurité", value: a.yields ? `${a.safety.toFixed(2)} — limite élastique DÉPASSÉE` : a.safety.toFixed(2), warn: a.safety < 1.5 },
          { label: p.support === 1 ? "Réaction à l'encastrement" : "Réaction sur chaque appui", value: `${sci(a.reaction / 1000)} kN` },
          { label: "Masse de la poutre (non comptée)", value: `${sci(m.rho * p.b * p.h * p.L)} kg` },
          { label: "Déformée affichée", value: `amplifiée ${Math.round(k)} fois` },
        ];
      },
    };
  },
};
