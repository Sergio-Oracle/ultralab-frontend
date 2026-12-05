import * as THREE from "three";
import { clearGroup, COLORS, type Spec } from "../kit";
import { humanTime, strength } from "../sim/password";

const ALPHABETS = [10, 26, 62, 94] as const;
const NAMES = ["10 chiffres", "26 lettres minuscules", "62 lettres et chiffres", "94 caractères imprimables"] as const;
const DAY = 86400;
const CENTURY = 100 * 31557600;

export const passwordVault: Spec = {
  key: "coffre",
  name: "Coffre à code (force brute)",
  lab: "cybersecurite",
  blurb: "Chaque cadran est un caractère tiré au hasard. L'entropie mesure la difficulté ; le temps moyen est celui d'une attaque par force brute à la vitesse choisie.",
  experiment: "Un mot de passe de 8 caractères résiste-t-il à un attaquant qui teste un milliard d'essais par seconde ? Compare : ajouter un caractère ou élargir l'alphabet, qu'est-ce qui rapporte le plus ? À partir de quelle longueur le coffre devient-il hors de portée ?",
  size: [8.4, 2.8, 0.8],
  center: [0, -0.5, 0],
  fit: 3.2,
  params: [
    { id: "len", label: "Longueur", min: 4, max: 24, step: 1, value: 8, unit: "caractères" },
    { id: "alpha", label: "Alphabet", min: 0, max: 3, step: 1, value: 3, options: NAMES },
    { id: "rate", label: "Vitesse de l'attaquant", min: 0, max: 14, step: 1, value: 9, unit: "(10^n essais/s)" },
  ],
  build({ group, mat, track }) {
    const holder = new THREE.Group();
    group.add(holder);
    const dialGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 24));
    const notchGeo = track(new THREE.BoxGeometry(0.06, 0.1, 0.34));
    const body = mat(COLORS.slate, { metal: 0.7, rough: 0.3 });
    const notch = mat(COLORS.white);
    const colors = { weak: mat(COLORS.red, { emissive: 0x401810 }), mid: mat(COLORS.amber, { emissive: 0x4a3410 }), strong: mat(COLORS.teal, { emissive: 0x0b4a44 }) };
    let dials: THREE.Group[] = [];
    let len = 8, alpha = 94, rate = 1e9;
    const verdict = () => {
      const s = strength(len, alpha, rate);
      return s.seconds < DAY ? ("weak" as const) : s.seconds < CENTURY ? ("mid" as const) : ("strong" as const);
    };
    return {
      apply(v) {
        clearGroup(holder);
        len = v.len;
        alpha = ALPHABETS[v.alpha];
        rate = Math.pow(10, v.rate);
        const gap = Math.min(0.5, 8 / len);
        const x0 = -((len - 1) * gap) / 2;
        dials = [];
        for (let i = 0; i < len; i++) {
          const g = new THREE.Group();
          const d = new THREE.Mesh(dialGeo, body);
          d.rotation.x = Math.PI / 2; // axe horizontal vers le spectateur
          g.add(d);
          const n = new THREE.Mesh(notchGeo, notch);
          n.position.set(0, 0.34, 0);
          g.add(n);
          g.position.set(x0 + i * gap, 0.2, 0);
          g.scale.setScalar(Math.min(1, gap / 0.72));
          holder.add(g);
          dials.push(g);
        }
        const s = strength(len, alpha, rate);
        const w = Math.max(0.1, Math.min(8, (s.bits / 128) * 8));
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, 0.25), colors[verdict()]);
        bar.position.set(-4 + w / 2, -0.9, 0);
        holder.add(bar);
      },
      tick(dt) {
        dials.forEach((d, i) => (d.rotation.z += dt * (1 + (i % 3)) * 2));
      },
      readout() {
        const s = strength(len, alpha, rate);
        const vd = verdict();
        return [
          { label: "Entropie", value: `${s.bits.toFixed(1)} bits` },
          { label: "Combinaisons", value: isFinite(s.combinations) ? s.combinations.toExponential(2).replace("e+", " × 10^") : "plus de 10^308" },
          { label: "Attaquant", value: `${rate.toExponential(0).replace("e+", "10^")} essais/s` },
          { label: "Temps moyen pour trouver", value: humanTime(s.seconds), warn: vd !== "strong" },
          { label: "Verdict (indicatif)", value: vd === "weak" ? "faible : cassé en moins d'un jour" : vd === "mid" ? "moyen : moins d'un siècle" : "fort : plus d'un siècle", warn: vd !== "strong" },
        ];
      },
    };
  },
};
