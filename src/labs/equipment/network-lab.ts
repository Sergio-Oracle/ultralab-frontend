import * as THREE from "three";
import { clearGroup, COLORS, rod, type Spec } from "../kit";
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
  size: [8, 3.4, 1],
  center: [0.4, -0.7, 0],
  fit: 3.4,
  params: [
    { id: "cut", label: "Lien coupé", min: 0, max: LINKS.length, step: 1, value: 0, options: CUT_OPTIONS },
    { id: "lat", label: "Latence du lien R1 – R2", min: 1, max: 40, step: 1, value: 5, unit: "ms" },
  ],
  build({ group, mat, track, label }) {
    const geos = {
      Client: track(new THREE.BoxGeometry(0.5, 0.4, 0.3)),
      Switch: track(new THREE.BoxGeometry(0.6, 0.2, 0.3)),
      Router: track(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 24)),
      Serveur: track(new THREE.BoxGeometry(0.45, 0.8, 0.35)),
    };
    const nodeMat = mat(COLORS.slate, { metal: 0.5 });
    const deadMat = mat(COLORS.red, { emissive: 0x401810 });
    const nodes = new Map<string, THREE.Mesh>();
    for (const n of NODES) {
      const geo = n === "Client" ? geos.Client : n === "Switch" ? geos.Switch : n === "Serveur" ? geos.Serveur : geos.Router;
      const m = new THREE.Mesh(geo, nodeMat);
      m.position.set(POS[n][0], POS[n][1], 0);
      if (n.startsWith("R")) m.rotation.x = Math.PI / 2;
      group.add(m);
      nodes.set(n, m);
      const t = label(n, 0.42);
      t.position.set(POS[n][0], POS[n][1] + 0.7, 0.2);
      group.add(t);
    }
    const ok = mat(COLORS.teal, { emissive: 0x0b4a44 });
    const idle = mat(COLORS.slate, { opacity: 0.7 });
    const down = mat(COLORS.red, { emissive: 0x401810 });
    const lat = track(new THREE.SphereGeometry(0.1, 12, 8));
    const packetMat = mat(COLORS.amber, { emissive: COLORS.amber });
    const wires = new THREE.Group();
    group.add(wires);
    const packets = [new THREE.Mesh(lat, packetMat), new THREE.Mesh(lat, packetMat)];
    group.add(...packets);
    const tags = new THREE.Group();
    group.add(tags);

    let links: Link[] = [...LINKS];
    let cut = -1;
    let r = route("Client", "Serveur");
    let pts: THREE.Vector3[] = [];
    let cum: number[] = [];
    let u = 0;
    return {
      apply(v) {
        cut = v.cut - 1;
        links = LINKS.map((l, i) => (i === R1R2 ? { ...l, ms: v.lat } : l));
        r = route("Client", "Serveur", cut, links);
        clearGroup(wires);
        clearGroup(tags);
        const onPath = (l: Link) => r.path.some((_n, i) => i < r.path.length - 1 && ((r.path[i] === l.a && r.path[i + 1] === l.b) || (r.path[i] === l.b && r.path[i + 1] === l.a)));
        links.forEach((l, i) => {
          const a = new THREE.Vector3(...POS[l.a as keyof typeof POS], 0);
          const b = new THREE.Vector3(...POS[l.b as keyof typeof POS], 0);
          const dead = i === cut;
          const w = rod(a, b, dead ? 0.02 : onPath(l) ? 0.07 : 0.035, dead ? down : onPath(l) ? ok : idle);
          wires.add(w);
          const t = label(dead ? `✕ ${l.ms} ms` : `${l.ms} ms`, 0.3, dead ? "#e5604d" : "#9db3c4");
          const mid = a.clone().add(b).multiplyScalar(0.5);
          t.position.set(mid.x, mid.y + (l.a === "R1" && l.b === "R3" ? -0.3 : l.a === "R3" ? -0.3 : 0.32), 0.2);
          tags.add(t);
        });
        nodes.get("Serveur")!.material = r.reachable ? nodeMat : deadMat;
        pts = r.path.map((n) => new THREE.Vector3(...POS[n as keyof typeof POS], 0.12));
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
