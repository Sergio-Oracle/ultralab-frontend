import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, sphere, sci } from "../plot";
import { solveKepler } from "../sim/orbit";
import { hohmann, massRatio, MU, orbitalPeriod, propellant, R_EARTH } from "../sim/transfer";

const S = 0.4 / R_EARTH; // unités de scène par km
const N = 128;

export const hohmannTransfer: Spec = {
  key: "hohmann",
  name: "Transfert orbital de Hohmann",
  lab: "spatial",
  blurb: "Un engin passe d'une orbite circulaire basse à une orbite plus haute par deux allumages. Les vitesses viennent de la mécanique orbitale, la masse d'ergols de l'équation de Tsiolkovsky.",
  experiment:
    "Monte de 300 km à l'orbite géostationnaire (35 786 km) : retrouve ≈ 3,9 km/s et 5,3 h de transfert. Quelle masse d'ergols pour 2 tonnes d'engin ? Compare une impulsion spécifique de 300 s (chimique) à 450 s. Essaie de descendre : les Δv changent-ils ?",
  size: [6.2, 1.2, 6.2],
  fit: 3.4,
  params: [
    { id: "h1", label: "Altitude de départ", min: 200, max: 2000, step: 50, value: 300, unit: "km" },
    { id: "h2", label: "Altitude d'arrivée", min: 500, max: 40000, step: 100, value: 35800, unit: "km" },
    { id: "isp", label: "Impulsion spécifique", min: 250, max: 460, step: 10, value: 450, unit: "s" },
    { id: "mf", label: "Masse de l'engin (sans ergols)", min: 500, max: 20000, step: 100, value: 2000, unit: "kg" },
    { id: "speed", label: "Vitesse du temps", min: 0.5, max: 8, step: 0.5, value: 3, unit: "h/s" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label } = ctx;
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.9;
    group.add(tilt);
    const earth = sphere(ctx, R_EARTH * S, mat(COLORS.blue, { emissive: 0x0a2a4a, rough: 0.7 }));
    const craft = sphere(ctx, 0.07, mat(COLORS.white, { emissive: COLORS.white }));
    const burn = [sphere(ctx, 0.06, mat(COLORS.amber, { emissive: COLORS.amber })), sphere(ctx, 0.06, mat(COLORS.amber, { emissive: COLORS.amber }))];
    const c1 = dynLine(ctx, N + 1, COLORS.slate, 0.9);
    const c2 = dynLine(ctx, N + 1, COLORS.green, 0.9);
    const tr = dynLine(ctx, N + 1, COLORS.amber, 0.95);
    tilt.add(earth, craft, ...burn, c1.line, c2.line, tr.line);
    const l1 = label("départ", 0.2), l2 = label("arrivée", 0.2);
    tilt.add(l1, l2);

    let r1 = R_EARTH + 300, r2 = R_EARTH + 35800, speed = 3, key = "", t = 0;
    let th1 = 0, th2 = Math.PI, ascending = true;
    let T1 = 0, TT = 0, T2 = 0, a = 0, e = 0;
    const ring = (r: number, th0: number): [number, number][] => Array.from({ length: N + 1 }, (_, i) => [r * S * Math.cos(th0 + (i / N) * 2 * Math.PI), r * S * Math.sin(th0 + (i / N) * 2 * Math.PI)]);
    const onEllipse = (M: number): { x: number; y: number; r: number } => {
      const E = solveKepler(M, e);
      return { x: a * (Math.cos(E) - e), y: a * Math.sqrt(1 - e * e) * Math.sin(E), r: a * (1 - e * Math.cos(E)) };
    };
    const state = () => {
      const tot = T1 + TT + T2 + 3;
      const tt = t % tot;
      if (tt < T1) {
        const th = th1 + (2 * Math.PI * tt) / T1;
        return { x: r1 * Math.cos(th), y: r1 * Math.sin(th), r: r1, v: Math.sqrt(MU / r1), phase: "orbite de départ" };
      }
      if (tt < T1 + TT) {
        const M0 = ascending ? 0 : Math.PI;
        const M = M0 + (Math.PI * (tt - T1)) / TT;
        const p = onEllipse(M);
        return { ...p, v: Math.sqrt(MU * (2 / p.r - 1 / a)), phase: "transfert (ellipse)" };
      }
      const th = th2 + (2 * Math.PI * Math.min(tt - T1 - TT, T2)) / T2;
      return { x: r2 * Math.cos(th), y: r2 * Math.sin(th), r: r2, v: Math.sqrt(MU / r2), phase: "orbite d'arrivée" };
    };
    const place = () => {
      const s = state();
      craft.position.set(s.x * S, 0, s.y * S);
    };
    return {
      apply(v: Values) {
        speed = v.speed;
        const k = `${v.h1}|${v.h2}`;
        r1 = R_EARTH + v.h1;
        r2 = R_EARTH + v.h2;
        if (k !== key) {
          key = k;
          t = 0;
          ascending = r2 >= r1;
          a = (r1 + r2) / 2;
          e = Math.abs(r2 - r1) / (r1 + r2);
          T1 = orbitalPeriod(r1) / 3600;
          T2 = orbitalPeriod(r2) / 3600;
          TT = hohmann(r1, r2).time / 3600;
          th1 = ascending ? 0 : Math.PI;
          th2 = ascending ? Math.PI : 0;
          const pl = (pts: [number, number][]) => pts.map(([x, y]) => [x, y] as [number, number]);
          c1.set(pl(ring(r1, 0)));
          c2.set(pl(ring(r2, 0)));
          const M0 = ascending ? 0 : Math.PI;
          tr.set(Array.from({ length: N + 1 }, (_, i) => {
            const p = onEllipse(M0 + (i / N) * Math.PI);
            return [p.x * S, p.y * S] as [number, number];
          }));
          // les lignes sont dans le plan (x, y) → on les couche dans le plan (x, z) du groupe
          for (const l of [c1, c2, tr]) l.line.rotation.x = Math.PI / 2;
          burn[0].position.set(r1 * S * Math.cos(th1), 0, r1 * S * Math.sin(th1));
          burn[1].position.set(r2 * S * Math.cos(th2), 0, r2 * S * Math.sin(th2));
          l1.position.set(r1 * S * Math.cos(th1) * 1.0 + 0.0, 0.25, r1 * S * Math.sin(th1) + 0.25);
          l2.position.set(r2 * S * Math.cos(th2), 0.25, r2 * S * Math.sin(th2) + 0.25);
        }
        place();
      },
      tick(dt) {
        t += dt * speed;
        place();
      },
      readout(v: Values) {
        const h = hohmann(r1, r2);
        const s = state();
        const mr = massRatio(h.total, v.isp);
        return [
          { label: "Δv au départ + à l'arrivée", value: `${h.dv1.toFixed(3)} + ${h.dv2.toFixed(3)} = ${h.total.toFixed(3)} km/s` },
          { label: "Durée du transfert", value: `${(h.time / 3600).toFixed(2)} h` },
          { label: "Masse d'ergols Δm = mf·(e^(Δv/Isp·g₀) − 1)", value: `${sci(propellant(h.total, v.isp, v.mf))} kg`, warn: mr > 4 },
          { label: "Rapport de masses m0/mf", value: `${mr.toFixed(2)}${mr > 4 ? " — l'engin est surtout du carburant" : ""}`, warn: mr > 4 },
          { label: "Vitesses circulaires départ / arrivée", value: `${h.v1.toFixed(2)} / ${h.v2.toFixed(2)} km/s` },
          { label: "Période de l'orbite d'arrivée", value: `${(orbitalPeriod(r2) / 3600).toFixed(2)} h` },
          { label: `Position : ${s.phase}`, value: `altitude ${sci(s.r - R_EARTH)} km · ${s.v.toFixed(2)} km/s` },
          { label: "Repère", value: "gris : départ · jaune : transfert · vert : arrivée" },
        ];
      },
    };
  },
};
