import * as THREE from "three";
import { COLORS, type Reading, type Spec } from "../kit";
import { ARM, deg, forwardKinematics } from "../sim/robot";

/** Position de la cible dans le repère du bras (m). */
export const TARGET = { x: 1.1, y: 1.0, z: -0.8 };
const HIT = 0.1; // m

export const robotArm: Spec = {
  key: "bras-robot",
  name: "Bras robotique 3 axes",
  lab: "robotique",
  blurb: "Base tournante, épaule et coude : la position de la pince se déduit des trois angles.",
  experiment: "Amène la pince (point ambre) sur la cible verte : règle les trois articulations jusqu'à ce que la distance passe sous 10 cm. Puis trouve la pose qui atteint le sol sans le traverser.",
  size: [3.8, 2.4, 3.8],
  center: [0, 1.15, 0],
  fit: 3.4,
  params: [
    { id: "yaw", label: "Base (rotation)", min: -180, max: 180, step: 1, value: 0, unit: "°" },
    { id: "shoulder", label: "Épaule", min: -60, max: 90, step: 1, value: 20, unit: "°" },
    { id: "elbow", label: "Coude", min: -150, max: 150, step: 1, value: -40, unit: "°" },
  ],
  build({ group, mat, track }) {
    const body = mat(COLORS.slate, { metal: 0.5 });
    const joint = mat(COLORS.teal);
    const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), m);
    const cyl = (r: number, h: number, m: THREE.Material) => new THREE.Mesh(track(new THREE.CylinderGeometry(r, r, h, 24)), m);
    const ball = (r: number, m: THREE.Material) => new THREE.Mesh(track(new THREE.SphereGeometry(r, 16, 12)), m);

    const pedestal = cyl(0.32, ARM.base, mat(COLORS.dark, { metal: 0.6 }));
    pedestal.position.y = ARM.base / 2;
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(ARM.upper + ARM.fore, 0.008, 6, 96)), mat(COLORS.slate, { opacity: 0.5 }));
    ring.rotation.x = Math.PI / 2;
    group.add(pedestal, ring);

    const yawG = new THREE.Group();
    const shoulderG = new THREE.Group();
    shoulderG.position.y = ARM.base;
    const upper = box(ARM.upper, 0.16, 0.16, body);
    upper.position.x = ARM.upper / 2;
    const elbowG = new THREE.Group();
    elbowG.position.x = ARM.upper;
    const fore = box(ARM.fore, 0.13, 0.13, body);
    fore.position.x = ARM.fore / 2;
    const tip = new THREE.Group();
    tip.name = "tip";
    tip.position.x = ARM.fore;
    const f1 = box(0.16, 0.03, 0.03, joint);
    f1.position.set(0.08, 0.05, 0);
    const f2 = f1.clone();
    f2.position.y = -0.05;
    const mark = ball(0.05, mat(COLORS.amber, { emissive: COLORS.amber }));
    tip.add(f1, f2, mark);
    const sj = ball(0.13, joint);
    const ej = ball(0.1, joint);
    elbowG.add(ej, fore, tip);
    shoulderG.add(sj, upper, elbowG);
    const turntable = cyl(0.26, 0.06, joint);
    turntable.position.y = ARM.base + 0.03;
    yawG.add(shoulderG);
    group.add(yawG, turntable);

    const target = ball(HIT * 0.9, mat(COLORS.green, { emissive: COLORS.green, opacity: 0.55 }));
    target.position.set(TARGET.x, TARGET.y, TARGET.z);
    group.add(target);

    let last = { yaw: 0, shoulder: 0, elbow: 0 };
    return {
      apply(v) {
        last = { yaw: deg(v.yaw), shoulder: deg(v.shoulder), elbow: deg(v.elbow) };
        yawG.rotation.y = last.yaw;
        shoulderG.rotation.z = last.shoulder;
        elbowG.rotation.z = last.elbow;
      },
      readout() {
        const s = forwardKinematics(last);
        const d = Math.hypot(s.tip.x - TARGET.x, s.tip.y - TARGET.y, s.tip.z - TARGET.z);
        const out: Reading[] = [
          { label: "Pince (x, y, z)", value: `${s.tip.x.toFixed(2)} ; ${s.tip.y.toFixed(2)} ; ${s.tip.z.toFixed(2)} m` },
          { label: "Portée horizontale", value: `${s.reach.toFixed(2)} m (max ${(ARM.upper + ARM.fore).toFixed(1)})` },
          { label: "Distance à la cible", value: `${(d * 100).toFixed(0)} cm`, warn: false },
        ];
        if (d <= HIT) out.push({ label: "Cible", value: "atteinte ✓" });
        if (s.belowFloor) out.push({ label: "Attention", value: "la pince passe sous le sol", warn: true });
        return out;
      },
    };
  },
};
