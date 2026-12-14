import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, sphere, sci } from "../plot";
import { at, block, display, knob, lcdText, roundedBox, setKnob } from "../parts";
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
  size: [6.6, 3.3, 5.4],
  center: [0, -1.05, 0.1],
  fit: 4.8,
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
    // planétaire de paillasse : socle en bois, console de commande à cinq boutons
    const BASE_Y = -2.55;
    group.add(at(roundedBox(ctx, 6.4, 0.22, 4.7, 0.1, ctx.plastic(0x8a6a45, 0.6)), 0, BASE_Y, 0.1));
    group.add(at(roundedBox(ctx, 5.6, 0.8, 0.9, 0.08, ctx.plastic(0xdfe4e7, 0.5)), 0, BASE_Y + 0.5, 1.9));
    const lcd = display(ctx, 1.9, 0.42, 384, "#b9c7a4");
    group.add(at(lcd.mesh, 0, BASE_Y + 0.78, 2.356), at(block(ctx, 2.05, 0.52, 0.02, ctx.plastic(0x1f262b, 0.5)), 0, BASE_Y + 0.78, 2.335));
    const CONS = [
      { id: "h1", label: "Départ", x: -2.1 }, { id: "h2", label: "Arrivée", x: -1.05 }, { id: "isp", label: "Isp", x: 0, },
      { id: "mf", label: "Masse", x: 1.05 }, { id: "speed", label: "Temps", x: 2.1 },
    ];
    const knobs = CONS.map((q) => at(knob(ctx, 0.17, 0.1), q.x, BASE_Y + 0.35, 2.36));
    group.add(...knobs);
    CONS.forEach((q) => group.add(at(label(q.label, 0.17), q.x, BASE_Y + 0.05, 2.45)));
    const globe = ctx.canvas(512, 256, (g) => {
      g.fillStyle = "#1f5fa8";
      g.fillRect(0, 0, 512, 256);
      g.fillStyle = "#3f9e5a";
      for (const [x, y, rx, ry] of [[110, 100, 60, 45], [150, 175, 25, 45], [270, 90, 50, 35], [290, 160, 30, 50], [400, 100, 70, 40], [440, 190, 35, 20], [60, 60, 25, 15]] as const) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
      g.fillStyle = "rgba(255,255,255,.55)";
      for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse((i * 97) % 512, (i * 53) % 256, 30, 7, 0.3, 0, 7); g.fill(); }
    });
    const earth = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(R_EARTH * S, 40, 28)), ctx.track(new THREE.MeshStandardMaterial({ map: globe, roughness: 0.7 })));
    group.add(at(new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 10)), ctx.metal(0xc9d1d6, 0.2)), 0, BASE_Y + 1.15, 0));
    // engin spatial : caisson doré et deux panneaux solaires
    const craft = new THREE.Group();
    craft.add(block(ctx, 0.12, 0.12, 0.12, ctx.metal(0xd9b04a, 0.3)), at(block(ctx, 0.34, 0.01, 0.1, ctx.plastic(0x1f3f7a, 0.3)), 0.24, 0, 0), at(block(ctx, 0.34, 0.01, 0.1, ctx.plastic(0x1f3f7a, 0.3)), -0.24, 0, 0));
    const burn = [sphere(ctx, 0.06, mat(COLORS.amber, { emissive: COLORS.amber })), sphere(ctx, 0.06, mat(COLORS.amber, { emissive: COLORS.amber }))];
    const c1 = dynLine(ctx, N + 1, COLORS.slate, 0.9);
    const c2 = dynLine(ctx, N + 1, COLORS.green, 0.9);
    const tr = dynLine(ctx, N + 1, COLORS.amber, 0.95);
    tilt.updateMatrix();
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
    const radial = (f: () => number, which: 0 | 1) => () => {
      const th = which === 0 ? th1 : th2;
      const p = new THREE.Vector3(f() * S * Math.cos(th), 0, f() * S * Math.sin(th)).applyMatrix4(tilt.matrix);
      const d = new THREE.Vector3(Math.cos(th), 0, Math.sin(th)).transformDirection(tilt.matrix);
      return [p, p.clone().add(d)] as [THREE.Vector3, THREE.Vector3];
    };
    const spot = (x: number) => () => [new THREE.Vector3(x, BASE_Y + 0.35, 2.36), new THREE.Vector3(x + 1, BASE_Y + 0.35, 2.36)] as [THREE.Vector3, THREE.Vector3];
    const RANGE: Record<string, [number, number]> = { isp: [250, 460], mf: [500, 20000], speed: [0.5, 8] };
    return {
      handles: [
        { id: "depart", label: "Point de départ : éloigne-le de la Terre pour monter l'orbite basse", parts: [burn[0]], param: "h1", track: radial(() => r1, 0), reach: 0.9 },
        { id: "arrivee", label: "Point d'arrivée : éloigne-le pour viser une orbite plus haute", parts: [burn[1]], param: "h2", track: radial(() => r2, 1), reach: 1.2 },
        ...(["h1", "h2", "isp", "mf", "speed"] as const).map((id) => {
          const q = CONS.find((c) => c.id === id)!;
          return { id: `bouton-${id}`, label: `Bouton « ${q.label} » : tourne pour régler`, parts: [knobs[CONS.indexOf(q)]], param: id, track: spot(q.x), reach: 0.8 };
        }),
      ],
      apply(v: Values) {
        speed = v.speed;
        for (const q of CONS) {
          const i = CONS.indexOf(q);
          const [lo, hi] = q.id === "h1" ? [200, 2000] : q.id === "h2" ? [500, 40000] : RANGE[q.id];
          setKnob(knobs[i], (v[q.id] - lo) / (hi - lo));
        }
        lcd.draw((g, W, H) => {
          const h = hohmann(R_EARTH + v.h1, R_EARTH + v.h2);
          lcdText(g, W, H, h.total.toFixed(2), "km/s", `Δv ${v.h1}→${v.h2} km`);
        });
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
