import * as THREE from "three";
import { COLORS, type BuildCtx, type Reading, type Spec } from "../kit";
import { at, block, cyl } from "../parts";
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
  build(ctx: BuildCtx) {
    const { group, mat, track } = ctx;
    const orange = ctx.plastic(0xe8741a, 0.38);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const alu = ctx.metal(0xb4bcc2, 0.3);
    const ball = (r: number, m: THREE.Material) => new THREE.Mesh(track(new THREE.SphereGeometry(r, 18, 14)), m);

    // --- socle boulonné sur la paillasse, fût de la base, plateau tournant
    group.add(at(cyl(ctx, 0.5, 0.5, 0.05, ctx.metal(0x6b757b, 0.5), 32), 0, 0.025, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      group.add(at(cyl(ctx, 0.03, 0.03, 0.03, alu, 6), Math.cos(a) * 0.42, 0.065, Math.sin(a) * 0.42));
    }
    group.add(at(cyl(ctx, 0.3, 0.34, ARM.base - 0.21, dark, 32), 0, 0.05 + (ARM.base - 0.21) / 2, 0));
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(ARM.upper + ARM.fore, 0.006, 6, 96)), mat(COLORS.slate, { opacity: 0.45 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);

    // --- tourelle (rotation), épaule, bras, coude, avant-bras, poignet, pince
    const yawG = new THREE.Group();
    yawG.position.y = ARM.base - 0.16; // l'axe de l'épaule reste à ARM.base : le dessin colle au modèle de calcul
    const turret = cyl(ctx, 0.26, 0.28, 0.16, orange, 32);
    turret.position.y = 0.08;
    const shoulderG = new THREE.Group();
    shoulderG.position.y = 0.16;
    const motorS = cyl(ctx, 0.14, 0.14, 0.34, dark, 24);
    motorS.rotation.x = Math.PI / 2;
    const upper = block(ctx, ARM.upper, 0.17, 0.2, orange);
    upper.position.x = ARM.upper / 2;
    const elbowG = new THREE.Group();
    elbowG.position.x = ARM.upper;
    const motorE = cyl(ctx, 0.11, 0.11, 0.3, dark, 24);
    motorE.rotation.x = Math.PI / 2;
    const fore = block(ctx, ARM.fore, 0.13, 0.15, orange);
    fore.position.x = ARM.fore / 2;
    const wrist = cyl(ctx, 0.07, 0.07, 0.12, alu, 20);
    wrist.rotation.z = Math.PI / 2;
    wrist.position.x = ARM.fore - 0.05;
    const tip = new THREE.Group();
    tip.name = "tip";
    tip.position.x = ARM.fore;
    const f1 = block(ctx, 0.17, 0.03, 0.04, alu);
    f1.position.set(0.09, 0.055, 0);
    const f2 = f1.clone();
    f2.position.y = -0.055;
    const palm = block(ctx, 0.05, 0.16, 0.08, dark);
    const mark = ball(0.035, mat(COLORS.amber, { emissive: COLORS.amber }));
    mark.position.x = 0.19;
    tip.add(palm, f1, f2, mark);
    elbowG.add(motorE, fore, wrist, tip);
    shoulderG.add(motorS, upper, elbowG);
    yawG.add(turret, shoulderG);
    group.add(yawG);
    // câble le long du bras (décor)
    const cable = new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 0.18, 0.12), new THREE.Vector3(0.7, 0.28, 0.14), new THREE.Vector3(ARM.upper, 0.2, 0.13)]), 24, 0.012, 6)), dark);
    shoulderG.add(cable);

    const target = ball(HIT * 0.9, mat(COLORS.green, { emissive: COLORS.green, opacity: 0.55 }));
    target.position.set(TARGET.x, TARGET.y, TARGET.z);
    const stand = cyl(ctx, 0.015, 0.015, TARGET.y, alu, 8);
    stand.position.set(TARGET.x, TARGET.y / 2, TARGET.z);
    group.add(target, stand, at(cyl(ctx, 0.12, 0.12, 0.02, ctx.metal(0x6b757b, 0.5), 20), TARGET.x, 0.01, TARGET.z));

    let last = { yaw: 0, shoulder: 0, elbow: 0 };
    const drag = (dx: number, dy: number) => (): [THREE.Vector3, THREE.Vector3] => [new THREE.Vector3(), new THREE.Vector3(dx, dy, 0)];
    return {
      handles: [
        { id: "base", label: "Base : tourne la tourelle en glissant", parts: [turret], param: "yaw", track: drag(1, 0), reach: 1.6 },
        { id: "epaule", label: "Bras : relève-le ou abaisse-le", parts: [upper, motorS], param: "shoulder", track: drag(0, 1), reach: 1.0 },
        { id: "coude", label: "Avant-bras : plie ou déplie le coude", parts: [fore, motorE], param: "elbow", track: drag(0, 1), reach: 1.5 },
      ],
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
