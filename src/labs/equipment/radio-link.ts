import * as THREE from "three";
import { clearGroup, COLORS, type Spec } from "../kit";
import { link } from "../sim/telecom";

const GAP = 6; // distance entre les deux antennes dans le dessin
const SENS = -90; // dBm

function dish(r: number, track: <T extends { dispose(): void }>(x: T) => T, m: THREE.Material): THREE.Group {
  const f = r * 0.9; // distance focale
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const x = (i / 20) * r;
    pts.push(new THREE.Vector2(x, (x * x) / (4 * f)));
  }
  const bowl = new THREE.Mesh(track(new THREE.LatheGeometry(pts, 40)), m);
  bowl.rotation.z = -Math.PI / 2; // l'ouverture regarde vers +x
  const g = new THREE.Group();
  g.add(bowl);
  return g;
}

export const radioLink: Spec = {
  key: "liaison-radio",
  name: "Liaison radio point à point",
  lab: "telecoms",
  blurb: "Deux paraboles identiques : affaiblissement en espace libre, gain d'antenne, puissance reçue et marge par rapport à la sensibilité du récepteur (−90 dBm).",
  experiment: "Trouve la distance maximale d'une liaison à 2,4 GHz avec une parabole de 0,6 m et 20 dBm. Puis double la fréquence : de combien de dB l'affaiblissement augmente-t-il, et de combien le gain des antennes ? Observe l'ouverture du faisceau.",
  size: [8.4, 3.6, 3.4],
  center: [0.5, 0.6, 0],
  fit: 3.2,
  params: [
    { id: "f", label: "Fréquence", min: 0.7, max: 30, step: 0.1, value: 5, unit: "GHz" },
    { id: "d", label: "Distance", min: 0.5, max: 50, step: 0.5, value: 10, unit: "km" },
    { id: "p", label: "Puissance d'émission", min: 0, max: 50, step: 1, value: 30, unit: "dBm" },
    { id: "D", label: "Diamètre des paraboles", min: 0.3, max: 3, step: 0.1, value: 1, unit: "m" },
  ],
  build({ group, mat, track, label }) {
    const metal = mat(COLORS.slate, { metal: 0.6, double: true });
    const mast = mat(COLORS.dark);
    const holder = new THREE.Group();
    holder.rotation.y = -0.55; // vue de trois quarts : on voit l'ouverture des paraboles, pas leur tranche
    group.add(holder);
    const tx = label("Émetteur", 0.4);
    tx.position.set(-GAP / 2 - 0.6, 2.4, 0);
    const rx = label("Récepteur", 0.4);
    rx.position.set(GAP / 2 + 0.6, 2.4, 0);
    group.add(tx, rx);
    let last = link(10, 5000, 30, 1);
    return {
      apply(v) {
        clearGroup(holder);
        last = link(v.d, v.f * 1000, v.p, v.D, SENS);
        const r = 0.25 + v.D * 0.4; // rayon visuel de la parabole
        const color = last.margin >= 10 ? COLORS.teal : last.ok ? COLORS.amber : COLORS.red;
        const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
        const barMat = new THREE.MeshBasicMaterial({ color });
        for (const [x, dir] of [[-GAP / 2, 1], [GAP / 2, -1]] as const) {
          const d = dish(r, track, metal);
          d.position.set(x, 1, 0);
          d.scale.x = dir;
          holder.add(d);
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), mast);
          m.position.set(x, 0.5, 0);
          holder.add(m);
        }
        // faisceau : demi-angle exagéré ×3 pour rester lisible (la valeur réelle est dans les mesures)
        const half = Math.min(60, (last.beam / 2) * 3) * (Math.PI / 180);
        const far = r + GAP * Math.tan(half);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(far, r, GAP, 32, 1, true), beamMat);
        cone.rotation.z = Math.PI / 2;
        cone.position.set(0, 1, 0);
        holder.add(cone);
        // barre de niveau reçu
        const h = Math.min(1.5, Math.max(0.06, (last.margin + 20) / 80));
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), barMat);
        bar.position.set(GAP / 2 + 1.0, h / 2, 0);
        holder.add(bar);
        void cone;
      },
      readout(v) {
        return [
          { label: "Gain de chaque antenne", value: `${last.gain.toFixed(1)} dBi` },
          { label: "Ouverture du faisceau", value: `${last.beam.toFixed(1)}° à −3 dB` },
          { label: "Affaiblissement (espace libre)", value: `${last.loss.toFixed(1)} dB sur ${v.d} km` },
          { label: "Puissance reçue", value: `${last.rx.toFixed(1)} dBm` },
          { label: "Marge / sensibilité (−90 dBm)", value: `${last.margin >= 0 ? "+" : ""}${last.margin.toFixed(1)} dB`, warn: !last.ok },
          { label: "Liaison", value: last.ok ? (last.margin < 10 ? "établie, marge faible" : "établie ✓") : "coupée", warn: !last.ok || last.margin < 10 },
        ];
      },
    };
  },
};
