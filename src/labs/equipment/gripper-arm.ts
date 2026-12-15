import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Reading, type Spec } from "../kit";
import { at, block, cyl, knob, roundedBox, setKnob } from "../parts";
import { loadRapier, type Rapier } from "../sim/physics";
import { ARM, deg } from "../sim/robot";
import { BIN, CUBE_HALF, CUBES_AT, FINGER, Gripper, holdLimit, MIN_TIP, OPEN, PickPlace, polar } from "../sim/grasp";

export const gripperArm: Spec = {
  key: "bras-pince",
  name: "Bras robot à pince : saisir et ranger des cubes",
  lab: "robotique",
  blurb: "Un bras à trois axes équipé d'une pince à deux doigts. Les cubes, les doigts et le sol sont simulés par le moteur de physique Rapier : la pince doit serrer assez fort pour que le frottement retienne le cube. Un cycle automatique prend les cubes un à un et les range dans le bac.",
  experiment: "Pilote le bras à la main : place la pince au-dessus d'un cube, descends, ferme la pince, remonte. Réduis la force de serrage : à partir de quelle masse le cube glisse-t-il (limite = 2·μ·F / g) ? Lance le cycle automatique et regarde les étapes. Que se passe-t-il avec un cube trop lourd ?",
  size: [5.4, 2.2, 3.4],
  center: [-0.7, 0.8, 0.3],
  fit: 3.9,
  params: [
    { id: "yaw", label: "Base (rotation)", min: -180, max: 180, step: 1, value: -25, unit: "°" },
    { id: "shoulder", label: "Épaule", min: -60, max: 90, step: 1, value: 40, unit: "°" },
    { id: "elbow", label: "Coude", min: -150, max: 150, step: 1, value: -60, unit: "°" },
    { id: "gap", label: "Ouverture de la pince", min: 0, max: 20, step: 1, value: 20, unit: "cm" },
    { id: "force", label: "Force de serrage", min: 2, max: 60, step: 1, value: 30, unit: "N" },
    { id: "mass", label: "Masse des cubes", min: 0.1, max: 3, step: 0.1, value: 0.5, unit: "kg" },
    { id: "auto", label: "Cycle automatique", min: 0, max: 1, step: 1, value: 0, options: ["à l'arrêt", "en marche"] },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    const orange = ctx.plastic(0xe8741a, 0.38);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const alu = ctx.metal(0xb4bcc2, 0.3);
    const grey = ctx.plastic(0xd9dee2, 0.45);
    // sol d'atelier
    group.add(at(block(ctx, 5.4, 0.05, 3.4, ctx.plastic(0xc9d1d6, 0.8)), -0.7, -0.025, 0.3));
    // socle et colonne
    group.add(at(cyl(ctx, 0.5, 0.5, 0.05, ctx.metal(0x6b757b, 0.5), 32), 0, 0.025, 0));
    group.add(at(cyl(ctx, 0.3, 0.34, ARM.base - 0.21, dark, 32), 0, 0.05 + (ARM.base - 0.21) / 2, 0));
    const yawG = new THREE.Group();
    yawG.position.y = ARM.base - 0.16;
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
    elbowG.add(motorE, fore, wrist);
    shoulderG.add(motorS, upper, elbowG);
    yawG.add(turret, shoulderG);
    group.add(yawG);

    // main : poignet vertical (poignet motorisé) posé à la position du bout du bras, et deux doigts
    const hand = new THREE.Group();
    hand.add(at(block(ctx, 0.3, 0.07, 0.12, dark), 0, 0, 0), at(cyl(ctx, 0.04, 0.04, 0.16, alu, 16), 0, 0.1, 0));
    const fMat = ctx.metal(0xaeb6bb, 0.3);
    const fPad = ctx.plastic(0x2a3138, 0.9);
    const fingers = [0, 1].map(() => {
      const f = new THREE.Group();
      f.add(block(ctx, FINGER.hx * 2, FINGER.hy * 2, FINGER.hz * 2, fMat), at(block(ctx, 0.006, FINGER.hy * 1.4, FINGER.hz * 1.6, fPad), 0, -0.02, 0));
      group.add(f);
      return f;
    });
    group.add(hand);

    // cubes (bois peint), bac
    const cubeMats = [0x2f6fd1, 0xc4572e, 0x2f9a5c].map((c) => ctx.plastic(c, 0.5));
    const cubes = CUBES_AT.map((c, i) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(CUBE_HALF * 2, CUBE_HALF * 2, CUBE_HALF * 2)), cubeMats[i]);
      const p = polar(c.r, c.yaw);
      m.position.set(p.x, CUBE_HALF, p.z);
      m.rotation.y = c.yaw;
      group.add(m);
      return m;
    });
    const bc = polar(BIN.r, BIN.yaw);
    const bin = new THREE.Group();
    bin.position.set(bc.x, 0, bc.z);
    const tray = ctx.plastic(0x7b8b94, 0.7);
    bin.add(at(block(ctx, BIN.radius * 2 + 0.12, 0.012, BIN.radius * 2 + 0.12, tray), 0, 0.006, 0));
    for (const [x, z, w, d] of [[0, -1, 2, 0.04], [0, 1, 2, 0.04], [-1, 0, 0.04, 2], [1, 0, 0.04, 2]] as const) bin.add(at(block(ctx, w === 2 ? BIN.radius * 2 + 0.12 : w, 0.07, d === 2 ? BIN.radius * 2 + 0.12 : d, tray), x * (BIN.radius + 0.04), 0.035, z * (BIN.radius + 0.04)));
    group.add(bin, at(label("Bac", 0.16), bc.x, 0.2, bc.z + BIN.radius + 0.25));

    // pupitre : bouton de cycle, force, masse
    group.add(at(roundedBox(ctx, 2.0, 0.9, 0.5, 0.08, grey), -2.2, 0.45, 0.4));
    const kForce = at(knob(ctx, 0.2, 0.1), -2.7, 0.5, 0.68);
    const kMass = at(knob(ctx, 0.2, 0.1), -2.2, 0.5, 0.68);
    const btnAuto = at(block(ctx, 0.5, 0.3, 0.12, ctx.plastic(0x1f8f5a, 0.4)), -1.65, 0.5, 0.7);
    group.add(kForce, kMass, btnAuto, at(label("Force", 0.15), -2.7, 0.15, 0.72), at(label("Masse", 0.15), -2.2, 0.15, 0.72), at(label("Cycle auto", 0.15), -1.65, 0.15, 0.72));

    const ghostTip = new THREE.Vector3();
    const yawDir = (deg_: number) => new THREE.Vector3(Math.cos(deg(deg_)), 0, -Math.sin(deg(deg_)));
    const drag = (dx: number, dy: number) => (): [THREE.Vector3, THREE.Vector3] => [new THREE.Vector3(), new THREE.Vector3(dx, dy, 0)];
    const sp = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    void yawDir;
    const handles: HandleSpec[] = [
      { id: "base", label: "Base : tourne la tourelle en glissant", parts: [turret], param: "yaw", track: drag(1, 0), reach: 1.6 },
      { id: "epaule", label: "Bras : relève-le ou abaisse-le", parts: [upper, motorS], param: "shoulder", track: drag(0, 1), reach: 1.0 },
      { id: "coude", label: "Avant-bras : plie ou déplie le coude", parts: [fore, motorE], param: "elbow", track: drag(0, 1), reach: 1.5 },
      { id: "pince", label: "Pince : glisse pour ouvrir ou fermer", parts: [hand, ...fingers], param: "gap", track: drag(1, 0), reach: 0.8 },
      { id: "bouton-force", label: "Force de serrage : tourne le bouton", parts: [kForce], param: "force", track: sp(-2.7, 0.5, 0.68), reach: 1 },
      { id: "bouton-masse", label: "Masse des cubes : tourne le bouton", parts: [kMass], param: "mass", track: sp(-2.2, 0.5, 0.68), reach: 1 },
      { id: "poussoir-auto", label: "Appuie pour lancer ou arrêter le cycle automatique", parts: [btnAuto], param: "auto", track: sp(-1.65, 0.5, 0.7), press: (v) => 1 - v.auto },
    ];

    // état
    let sim: Gripper | null = null;
    let pp: PickPlace | null = null;
    let ready = false;
    let disposed = false;
    let v0: Record<string, number> = {};
    let lastAuto = 0;
    let lastCmd = "";
    track({
      dispose() {
        disposed = true;
        sim?.dispose();
        sim = null;
      },
    });
    const place = (yaw: number, shoulder: number, elbow: number) => {
      yawG.rotation.y = yaw;
      shoulderG.rotation.z = shoulder;
      elbowG.rotation.z = elbow;
    };
    if (typeof globalThis.window !== "undefined") {
      void loadRapier().then((R: Rapier) => {
        if (disposed) return;
        sim = new Gripper(R, { cubeMass: v0.mass ?? 0.5, force: v0.force ?? 30 });
        pp = new PickPlace(sim);
        ready = true;
        if ((v0.auto ?? 0) === 1) pp.start();
      });
    }
    return {
      handles,
      apply(v) {
        v0 = v;
        setKnob(kForce, (v.force - 2) / 58);
        setKnob(kMass, (v.mass - 0.1) / 2.9);
        btnAuto.scale.z = v.auto === 1 ? 0.5 : 1;
        if (sim && pp) {
          sim.setForce(v.force);
          sim.setMass(v.mass);
          if (v.auto !== lastAuto) {
            lastAuto = v.auto;
            if (v.auto === 1) pp.start();
            else pp.stop();
          }
        }
        if (!ready) place(deg(v.yaw), deg(v.shoulder), deg(v.elbow));
      },
      tick(dt) {
        if (!sim || !pp) return;
        const d = Math.min(dt, 0.05);
        if (pp.running) pp.update(d);
        else sim.target = { yaw: deg(v0.yaw), shoulder: deg(v0.shoulder), elbow: deg(v0.elbow), gap: v0.gap / 100 };
        sim.advance(d);
        place(sim.pose.yaw, sim.pose.shoulder, sim.pose.elbow);
        const h = sim.handPos();
        hand.position.set(h.x, h.y + 0.03, h.z);
        hand.rotation.y = sim.pose.yaw - Math.PI / 2;
        ghostTip.set(h.x, h.y, h.z);
        for (let i = 0; i < 2; i++) {
          const f = sim.fingerPos(i);
          fingers[i].position.set(f.p.x, f.p.y, f.p.z);
          fingers[i].quaternion.set(f.q.x, f.q.y, f.q.z, f.q.w);
        }
        for (let i = 0; i < cubes.length; i++) {
          const c = sim.cubes[i].body.translation();
          const q = sim.cubes[i].body.rotation();
          cubes[i].position.set(c.x, c.y, c.z);
          cubes[i].quaternion.set(q.x, q.y, q.z, q.w);
        }
        lastCmd = pp.current;
      },
      readout(): Reading[] {
        const out: Reading[] = [];
        if (!ready) return [{ label: "Moteur de physique", value: "chargement…" }];
        const s = sim!;
        const t = s.tip().tip;
        const lim = holdLimit(v0.force, 1);
        out.push(
          { label: "Pince (x, y, z)", value: `${t.x.toFixed(2)} ; ${t.y.toFixed(2)} ; ${t.z.toFixed(2)} m` },
          { label: "Cubes dans le bac", value: `${s.delivered()} sur 3` },
          { label: "Cube soulevé", value: s.held() > 0 ? "oui" : "non" },
          { label: "Masse maximale retenue (μ = 1)", value: `${lim.toFixed(2)} kg`, warn: v0.mass > lim },
          { label: "Mode", value: pp?.running ? `automatique : ${lastCmd}` : (pp?.current.startsWith("terminé") ? pp.current : "manuel") },
        );
        if (s.floorWarn) out.push({ label: "Attention", value: "butée basse : la pince ne descend pas plus bas", warn: true });
        void MIN_TIP;
        void OPEN;
        void mat;
        void COLORS;
        return out;
      },
    };
  },
};
