import * as THREE from "three";
import { clearGroup, COLORS, rod, type BuildCtx, type HandleSpec, type Spec, type Values } from "../kit";
import { at, block, cyl, knob, roundedBox, setKnob } from "../parts";
import { LINKS, NODES, route, type Link } from "../sim/network";

const POS: Record<(typeof NODES)[number], [number, number]> = {
  Client: [-3, 0],
  Switch: [-1.5, 0],
  R1: [0, 0],
  R2: [2, 0],
  R3: [1, -1.5],
  Serveur: [3.8, 0],
};
const CUT_OPTIONS = ["Aucun", ...LINKS.map((l) => `${l.a} – ${l.b}`)] as const;
const R1R2 = LINKS.findIndex((l) => l.a === "R1" && l.b === "R2");

export const networkLab: Spec = {
  key: "reseau",
  name: "Réseau routé (client → serveur)",
  lab: "reseaux",
  blurb: "Six équipements, deux chemins possibles entre R1 et R2. Le routage choisit le chemin de latence minimale ; une panne le fait changer ou isole le serveur.",
  experiment: "Coupe le lien R1 – R2 : le trafic passe par R3, plus lent. Sans panne, augmente la latence de R1 – R2 : à partir de quelle valeur le routage préfère-t-il R3 ? Quelles pannes isolent le serveur, et pourquoi ?",
  size: [8, 4.4, 1],
  center: [0.4, -0.1, 0],
  fit: 4.0,
  params: [
    { id: "cut", label: "Lien coupé", min: 0, max: LINKS.length, step: 1, value: 0, options: CUT_OPTIONS },
    { id: "lat", label: "Latence du lien R1 – R2", min: 1, max: 40, step: 1, value: 5, unit: "ms" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    // paillasse réseau : un portable, un commutateur, trois routeurs, un serveur tour, câbles RJ45 saisissables
    const body = ctx.plastic(0xdfe5e9, 0.5);
    const navy = ctx.plastic(0x1f4c73, 0.5);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const ledOn = mat(COLORS.green, { emissive: COLORS.green });
    const ledOff = mat(0x56636d, { rough: 0.9 });
    const ledBad = mat(COLORS.red, { emissive: COLORS.red });
    const dev = (n: (typeof NODES)[number]) => {
      const g = new THREE.Group();
      g.position.set(POS[n][0], POS[n][1], 0);
      group.add(g);
      return g;
    };
    const cl = dev("Client");
    cl.add(at(block(ctx, 0.6, 0.05, 0.42, body), 0, -0.2, 0.05));
    const scr = at(block(ctx, 0.6, 0.4, 0.03, dark), 0, 0.02, -0.14);
    scr.rotation.x = -0.25;
    cl.add(scr, at(block(ctx, 0.52, 0.32, 0.01, ctx.plastic(0x5fa8e0, 0.4)), 0, 0.02, -0.12));
    ((cl.children[2]) as THREE.Mesh).rotation.x = -0.25;
    const sw = dev("Switch");
    sw.add(at(roundedBox(ctx, 0.85, 0.2, 0.42, 0.04, body), 0, 0, 0));
    for (let i = 0; i < 6; i++) sw.add(at(block(ctx, 0.07, 0.07, 0.03, ctx.plastic(0x2a3138, 0.5)), -0.34 + i * 0.136, 0.02, 0.22));
    const lamps = new Map<string, THREE.Mesh>();
    const lamp = (g: THREE.Group, name: string, x: number, y: number, z: number) => {
      const l = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 12, 8)), ledOn);
      l.position.set(x, y, z);
      g.add(l);
      lamps.set(name, l);
    };
    lamp(sw, "Switch", 0.36, 0.0, 0.22);
    for (const n of ["R1", "R2", "R3"] as const) {
      const r = dev(n);
      r.add(at(roundedBox(ctx, 0.75, 0.24, 0.46, 0.06, navy), 0, 0, 0));
      r.add(at(cyl(ctx, 0.015, 0.02, 0.4, ctx.metal(0xb8c2c8, 0.3), 8), -0.28, 0.3, -0.12), at(cyl(ctx, 0.015, 0.02, 0.4, ctx.metal(0xb8c2c8, 0.3), 8), 0.28, 0.3, -0.12));
      for (let i = 0; i < 3; i++) r.add(at(block(ctx, 0.08, 0.07, 0.03, dark), -0.2 + i * 0.16, -0.02, 0.24));
      lamp(r, n, 0.3, 0.05, 0.24);
    }
    const sv = dev("Serveur");
    sv.add(at(roundedBox(ctx, 0.55, 1.0, 0.5, 0.05, body), 0, 0.1, 0));
    for (let i = 0; i < 4; i++) sv.add(at(block(ctx, 0.42, 0.1, 0.02, dark), 0, 0.38 - i * 0.16, 0.26));
    lamp(sv, "Serveur", 0.18, -0.28, 0.27);
    for (const n of NODES) {
      const t = label(n, 0.42);
      t.position.set(POS[n][0], POS[n][1] + (n === "Serveur" ? 0.95 : 0.8), 0.2);
      group.add(t);
    }
    // générateur de retard : un boîtier à bouton posé au-dessus du lien R1 – R2
    const gen = new THREE.Group();
    gen.position.set(1.0, 1.55, 0);
    gen.add(at(roundedBox(ctx, 1.15, 0.5, 0.4, 0.06, body), 0, 0, 0));
    const latKnob = at(knob(ctx, 0.17, 0.1), 0, 0, 0.2);
    gen.add(latKnob, at(label("Latence R1 – R2", 0.2), 0, 0.42, 0.1));
    group.add(gen);
    const ok = mat(COLORS.teal, { emissive: 0x0b4a44 });
    const idle = mat(0x7b8a96);
    const down = mat(COLORS.red, { emissive: 0x401810 });
    const lat = track(new THREE.SphereGeometry(0.1, 12, 8));
    const packetMat = mat(COLORS.amber, { emissive: COLORS.amber });
    const cables = LINKS.map((l) => {
      const m = rod(new THREE.Vector3(...POS[l.a as keyof typeof POS], 0.06), new THREE.Vector3(...POS[l.b as keyof typeof POS], 0.06), 0.05, idle);
      track(m.geometry);
      group.add(m);
      return m;
    });
    const packets = [new THREE.Mesh(lat, packetMat), new THREE.Mesh(lat, packetMat)];
    group.add(...packets);
    const tags = new THREE.Group();
    group.add(tags);
    const P = (x: number, y: number) => new THREE.Vector3(x, y, 0.1);
    const handles: HandleSpec[] = [
      ...LINKS.map((l, i) => ({
        id: `cable-${l.a}-${l.b}`,
        label: `Câble ${l.a} – ${l.b} : touche-le pour le débrancher ou le rebrancher`,
        parts: [cables[i]],
        param: "cut",
        track: () => [P(POS[l.a as keyof typeof POS][0], POS[l.a as keyof typeof POS][1]), P(POS[l.b as keyof typeof POS][0], POS[l.b as keyof typeof POS][1])] as [THREE.Vector3, THREE.Vector3],
        press: (v: Values) => (v.cut === i + 1 ? 0 : i + 1),
      })),
      { id: "latence", label: "Générateur de retard : tourne pour allonger le lien R1 – R2", parts: [latKnob], param: "lat", track: () => [P(1.0, 1.55), P(2.0, 1.55)], reach: 0.8 },
    ];

    let links: Link[] = [...LINKS];
    let cut = -1;
    let r = route("Client", "Serveur");
    let pts: THREE.Vector3[] = [];
    let cum: number[] = [];
    let u = 0;
    return {
      handles,
      apply(v) {
        cut = v.cut - 1;
        links = LINKS.map((l, i) => (i === R1R2 ? { ...l, ms: v.lat } : l));
        r = route("Client", "Serveur", cut, links);
        setKnob(latKnob, (v.lat - 1) / 39);
        clearGroup(tags);
        const onPath = (l: Link) => r.path.some((_n, i) => i < r.path.length - 1 && ((r.path[i] === l.a && r.path[i + 1] === l.b) || (r.path[i] === l.b && r.path[i + 1] === l.a)));
        links.forEach((l, i) => {
          const a = new THREE.Vector3(...POS[l.a as keyof typeof POS], 0.06);
          const b = new THREE.Vector3(...POS[l.b as keyof typeof POS], 0.06);
          const dead = i === cut;
          rod(a, b, 0.05, idle, cables[i]);
          cables[i].scale.x = cables[i].scale.z = dead ? 0.5 : onPath(l) ? 1.7 : 1;
          cables[i].material = dead ? down : onPath(l) ? ok : idle;
          const t = label(dead ? `✕ ${l.ms} ms` : `${l.ms} ms`, 0.3, dead ? "#c83a28" : "#3d5566");
          const mid = a.clone().add(b).multiplyScalar(0.5);
          t.position.set(mid.x, mid.y + (l.a === "R1" && l.b === "R3" ? -0.3 : l.a === "R3" ? -0.3 : 0.32), 0.2);
          tags.add(t);
        });
        // lampes de liaison : éteintes pour un appareil dont tous les câbles sont débranchés
        for (const [n, lm] of lamps) {
          const ls = links.map((l, i) => ({ l, i })).filter(({ l }) => l.a === n || l.b === n);
          const up = ls.some(({ i }) => i !== cut);
          lm.material = n === "Serveur" && !r.reachable ? ledBad : up ? ledOn : ledOff;
        }
        pts = r.path.map((n) => new THREE.Vector3(...POS[n as keyof typeof POS], 0.2));
        cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
        packets.forEach((p) => (p.visible = r.reachable));
      },
      tick(dt) {
        if (!r.reachable || pts.length < 2) return;
        u = (u + dt * 0.18) % 1;
        const total = cum[cum.length - 1];
        packets.forEach((p, k) => {
          const d = ((u + k * 0.5) % 1) * total;
          let i = 1;
          while (i < cum.length - 1 && cum[i] < d) i++;
          const f = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
          p.position.lerpVectors(pts[i - 1], pts[i], Math.min(1, Math.max(0, f)));
        });
      },
      readout() {
        if (!r.reachable) return [{ label: "Serveur", value: "injoignable : aucun chemin", warn: true }, { label: "Lien coupé", value: CUT_OPTIONS[cut + 1] }];
        return [
          { label: "Chemin choisi", value: r.path.join(" → ") },
          { label: "Sauts", value: String(r.path.length - 1) },
          { label: "Latence aller / aller-retour", value: `${r.oneWayMs} ms / ${2 * r.oneWayMs} ms` },
          { label: "Réseau", value: cut >= 0 ? `lien ${CUT_OPTIONS[cut + 1]} coupé${r.path.includes("R3") ? " : détour par R3" : ""}` : r.path.includes("R3") ? "aucune panne, mais R3 est plus rapide" : "aucune panne" },
        ];
      },
    };
  },
};
