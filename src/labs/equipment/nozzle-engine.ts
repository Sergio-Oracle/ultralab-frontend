import * as THREE from "three";
import { clearGroup, COLORS, type Reading, type Spec } from "../kit";
import { nozzle } from "../sim/nozzle";

const RT = 0.12; // rayon du col dans le dessin
const BELL = 1.6;

function profile(eps: number): THREE.Vector2[] {
  const re = RT * Math.sqrt(eps);
  const pts = [new THREE.Vector2(0.0, 1.3), new THREE.Vector2(0.3, 1.25), new THREE.Vector2(0.42, 1.05), new THREE.Vector2(0.42, 0.55), new THREE.Vector2(0.3, 0.25), new THREE.Vector2(RT, 0)];
  const n = 24;
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    pts.push(new THREE.Vector2(RT + (re - RT) * (1 - (1 - s) * (1 - s)), -BELL * s));
  }
  return pts.reverse(); // du bas vers le haut
}

export const nozzleEngine: Spec = {
  key: "tuyere",
  name: "Moteur-fusée (tuyère de Laval)",
  lab: "spatial",
  blurb: "Plus le rapport de sections est grand, plus les gaz sont détendus et accélérés : poussée, vitesse et pression de sortie se déduisent du dessin.",
  experiment: "Dans le vide puis au niveau de la mer : trouve le rapport de sections ε qui rend la tuyère « adaptée » (pression de sortie = pression ambiante). Observe pourquoi un grand ε est une bonne idée dans le vide, une mauvaise au sol.",
  size: [2.9, 4.1, 2.9],
  center: [0, -0.8, 0],
  fit: 3.0,
  params: [
    { id: "dt", label: "Diamètre du col", min: 50, max: 400, step: 10, value: 200, unit: "mm" },
    { id: "eps", label: "Rapport de sections ε", min: 4, max: 60, step: 1, value: 20 },
    { id: "pc", label: "Pression chambre", min: 20, max: 250, step: 5, value: 100, unit: "bar" },
    { id: "amb", label: "Milieu", min: 0, max: 1, step: 1, value: 1, options: ["Vide (orbite)", "Niveau de la mer"] },
  ],
  build({ group, mat }) {
    const wall = mat(COLORS.slate, { metal: 0.6, rough: 0.35, double: true });
    const plumeMat = mat(COLORS.amber, { emissive: COLORS.amber, opacity: 0.3, double: true });
    const holder = new THREE.Group();
    group.add(holder);
    let res = nozzle(200, 20, 100, 1.013);
    return {
      apply(v) {
        clearGroup(holder);
        res = nozzle(v.dt, v.eps, v.pc, v.amb === 1 ? 1.013 : 0);
        const re = RT * Math.sqrt(v.eps);
        holder.add(new THREE.Mesh(new THREE.LatheGeometry(profile(v.eps), 48), wall));
        // jet : s'évase quand la tuyère est sous-détendue (pe > pa), se resserre quand elle est sur-détendue
        const pa = v.amb === 1 ? 1.013 : 0.01;
        const flare = Math.min(1.5, Math.max(0.6, 1 + 0.25 * Math.log(res.pe / pa)));
        const len = 1.2;
        const plume = new THREE.Mesh(new THREE.CylinderGeometry(re, re * flare, len, 32, 1, true), plumeMat);
        plume.position.y = -BELL - len / 2;
        holder.add(plume);
      },
      readout(v) {
        const out: Reading[] = [
          { label: "Mach de sortie", value: res.mach.toFixed(2) },
          { label: "Pression de sortie", value: `${res.pe.toFixed(2)} bar` },
          { label: "Diamètre de sortie", value: `${((v.dt * Math.sqrt(v.eps)) / 1000).toFixed(2)} m` },
          { label: "Coeff. de poussée Cf", value: res.cf.toFixed(3) },
          { label: "Poussée", value: `${res.thrust.toFixed(0)} kN (≈ ${(res.thrust / 9.81).toFixed(0)} t)` },
          { label: "Régime", value: res.adapted, warn: res.adapted !== "adaptée" },
        ];
        if (res.adapted === "sur-détendue" && v.amb === 1) out.push({ label: "Risque", value: "décollement du jet dans la tuyère au sol", warn: true });
        return out;
      },
    };
  },
};
