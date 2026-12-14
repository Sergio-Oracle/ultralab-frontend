import * as THREE from "three";
import { type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { loadRapier, type Rapier } from "../sim/physics";
import { Ramp, RAMP_LENGTH, SHAPES, theoryAccel, type RampOpts } from "../sim/ramp";

const SIZE = 0.16;
const NAMES = ["Bloc", "Cylindre", "Bille"];

export const inclinedPlane: Spec = {
  key: "plan-incline",
  name: "Plan incliné : glissement et roulement",
  lab: "physique",
  blurb: "Un solide lâché sur une pente, simulé par le moteur de physique Rapier : pesanteur, frottement, contact et rotation. L'accélération mesurée se compare à la formule du manuel.",
  experiment: "Lâche le bloc à 30° sans frottement : mesure l'accélération et compare à g·sinθ. Double la masse : change-t-elle ? Passe à la bille, puis au cylindre : lequel arrive le premier, et pourquoi ? Augmente le frottement jusqu'à ce que le bloc ne glisse plus : à quel angle ?",
  size: [10.4, 4.6, 2],
  center: [1.2, 1.5, 0],
  fit: 6.2,
  params: [
    { id: "angle", label: "Angle de la pente", min: 0, max: 60, step: 1, value: 30, unit: "°" },
    { id: "mu", label: "Frottement (glace → caoutchouc)", min: 0, max: 1, step: 0.05, value: 0.15 },
    { id: "shape", label: "Solide", min: 0, max: 2, step: 1, value: 0, options: NAMES },
    { id: "mass", label: "Masse", min: 0.5, max: 10, step: 0.5, value: 2, unit: "kg" },
    { id: "go", label: "Lâcher (change à chaque lâcher)", min: 0, max: 1, step: 1, value: 0, options: ["prêt", "lâché"] },
  ],
  build(ctx: BuildCtx) {
    const { group, track, label } = ctx;
    const wood = ctx.plastic(0xcaa77a, 0.75);
    const grey = ctx.plastic(0xd9dee2, 0.45);
    // sol, butoir, pente articulée au pied
    group.add(at(block(ctx, 6.2, 0.1, 1.0, ctx.plastic(0xb9c4cb, 0.8)), 2.1, -0.05, 0), at(block(ctx, 0.1, 0.8, 1.0, ctx.plastic(0xc4572e, 0.6)), 4.5, 0.4, 0));
    const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(RAMP_LENGTH + 0.4, 0.1, 1.0)), wood);
    group.add(ramp);
    const pivot = at(block(ctx, 0.16, 0.16, 1.05, ctx.metal(0x8e9aa3, 0.4)), 0, 0, 0);
    group.add(pivot);
    // graduations le long de la pente
    const tickMat = ctx.plastic(0x2a3138, 0.5);
    const ticks: THREE.Mesh[] = [];
    for (let i = 1; i < 8; i++) {
      const t = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.012, 0.3)), tickMat);
      ramp.add(t);
      t.position.set(RAMP_LENGTH / 2 - i * 0.5 + 0.2, 0.056, 0.35);
      ticks.push(t);
    }
    // poignée de la pente (sommet)
    const grip = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 16, 12)), ctx.plastic(0xc4572e, 0.4));
    group.add(grip);
    // solides
    const objMat = ctx.plastic(0x2f6fd1, 0.4);
    const mark = ctx.plastic(0xf2c230, 0.4);
    const obj = new THREE.Group();
    group.add(obj);
    // pupitre
    group.add(at(roundedBox(ctx, 5.6, 0.8, 0.7, 0.08, grey), 2.1, -0.65, 1.0));
    const lcd = display(ctx, 2.4, 0.5, 384, "#b9c7a4");
    group.add(at(lcd.mesh, 0.7, -0.62, 1.37));
    const kMu = at(knob(ctx, 0.2, 0.1), 2.5, -0.62, 1.36);
    const kMass = at(knob(ctx, 0.2, 0.1), 3.3, -0.62, 1.36);
    const btnShape = at(block(ctx, 0.5, 0.3, 0.14, ctx.plastic(0x4a6b82, 0.4)), 4.0, -0.6, 1.4);
    const btnGo = at(block(ctx, 0.7, 0.34, 0.14, ctx.plastic(0x1f8f5a, 0.4)), 4.75, -0.6, 1.4);
    group.add(kMu, kMass, btnShape, btnGo, at(label("Frottement", 0.16), 2.5, -0.95, 1.4), at(label("Masse", 0.16), 3.3, -0.95, 1.4), at(label("Solide", 0.16), 4.0, -0.95, 1.4), at(label("Lâcher", 0.16), 4.75, -0.95, 1.4));
    const msg = label("Chargement du moteur de physique…", 0.3);
    msg.position.set(2, 2.5, 0.5);
    group.add(msg);
    const sp = (x: number, y: number, z: number, dx = 1, dy = 0) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + dx, y + dy, z)] as [THREE.Vector3, THREE.Vector3];
    let o: RampOpts = { angleDeg: 30, mu: 0.15, shape: "bloc", massKg: 2 };
    const handles: HandleSpec[] = [
      { id: "poignee-pente", label: "Poignée de la pente : tire vers le haut pour l'incliner", parts: [grip], param: "angle", track: () => [new THREE.Vector3(-RAMP_LENGTH, 0.1, 0.3), new THREE.Vector3(-RAMP_LENGTH * 0.5, RAMP_LENGTH * 0.87, 0.3)] as [THREE.Vector3, THREE.Vector3], reach: 1.3 },
      { id: "bouton-frottement", label: "Frottement : tourne le bouton", parts: [kMu], param: "mu", track: sp(2.5, -0.62, 1.36), reach: 1 },
      { id: "bouton-masse", label: "Masse : tourne le bouton", parts: [kMass], param: "mass", track: sp(3.3, -0.62, 1.36), reach: 1 },
      { id: "poussoir-solide", label: "Solide : appuie pour changer (bloc, cylindre, bille)", parts: [btnShape], param: "shape", track: sp(4.0, -0.6, 1.4), press: (v) => (v.shape + 1) % 3 },
      { id: "poussoir-lacher", label: "Appuie pour lâcher le solide", parts: [btnGo], param: "go", track: sp(4.75, -0.6, 1.4), press: (v) => 1 - v.go },
    ];
    let R: Rapier | null = null;
    let sim: Ramp | null = null;
    let disposed = false;
    track({ dispose: () => { disposed = true; sim?.world.free(); sim = null; } });
    let lastGo = 0;
    let maxAcc = 0;
    const rebuildObject = () => {
      for (const c of [...obj.children]) {
        (c as THREE.Mesh).geometry?.dispose();
        obj.remove(c);
      }
      if (o.shape === "bloc") obj.add(new THREE.Mesh(track(new THREE.BoxGeometry(SIZE * 2.2, SIZE * 2, SIZE * 2)), objMat), at(new THREE.Mesh(track(new THREE.BoxGeometry(SIZE * 2.3, 0.03, SIZE * 2.1)), mark), 0, 0.1, 0));
      else if (o.shape === "bille") obj.add(new THREE.Mesh(track(new THREE.SphereGeometry(SIZE, 24, 16)), objMat), at(new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.05, SIZE * 2.05)), mark), SIZE * 0.7, 0, 0));
      else {
        const c = new THREE.Mesh(track(new THREE.CylinderGeometry(SIZE, SIZE, SIZE * 2, 28)), objMat);
        c.rotation.x = Math.PI / 2;
        obj.add(c, at(new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.05, SIZE * 2.05)), mark), SIZE * 0.7, 0, 0));
      }
    };
    const reset = () => {
      sim?.world.free();
      sim = R ? new Ramp(R, o) : null;
      maxAcc = 0;
    };
    if (typeof globalThis.window !== "undefined") {
      void loadRapier().then((r) => {
        if (disposed) return;
        R = r;
        msg.visible = false;
        reset();
        sync();
      });
    }
    const sync = () => {
      if (!sim) return;
      const p = sim.body.translation();
      const q = sim.body.rotation();
      obj.position.set(p.x, p.y, 0);
      obj.quaternion.set(q.x, q.y, q.z, q.w);
      lcd.draw((g, W, H) => {
        const a = sim!.released ? sim!.measuredAccel : null;
        lcdText(g, W, H, a !== null ? a.toFixed(2) : sim!.released ? maxAcc.toFixed(2) : "—", "m/s²", `théorie ${theoryAccel(o).toFixed(2)}`);
      });
    };
    return {
      handles,
      apply(v) {
        const th = (v.angle * Math.PI) / 180;
        const prevShape = o.shape;
        o = { angleDeg: v.angle, mu: v.mu, shape: SHAPES[v.shape], massKg: v.mass };
        // la pente suit l'angle : plaque et poignée au sommet
        ramp.position.x = (-RAMP_LENGTH * Math.cos(th)) / 2 - Math.sin(th) * 0.05;
        ramp.position.y = (RAMP_LENGTH * Math.sin(th)) / 2 - Math.cos(th) * 0.05;
        ramp.rotation.z = -th;
        grip.position.set(-RAMP_LENGTH * Math.cos(th), RAMP_LENGTH * Math.sin(th) + 0.1, 0.3);
        setKnob(kMu, v.mu);
        setKnob(kMass, (v.mass - 0.5) / 9.5);
        if (o.shape !== prevShape || obj.children.length === 0) rebuildObject();
        const go = v.go;
        if (go !== lastGo) {
          lastGo = go;
          reset();
          sim?.release();
        } else reset();
        sync();
      },
      tick(dt) {
        if (!sim) return;
        sim.advance(dt);
        const a = sim.measuredAccel;
        if (a !== null) maxAcc = a;
        sync();
      },
      readout() {
        const th = theoryAccel(o);
        const m = sim?.released ? sim.measuredAccel : null;
        return [
          { label: "Accélération théorique", value: `${th.toFixed(2)} m/s²${th === 0 ? " (le solide ne démarre pas)" : ""}` },
          { label: "Accélération mesurée dans la simulation", value: !sim ? "moteur de physique en chargement" : !sim.released ? "lâche le solide" : m !== null ? `${m.toFixed(2)} m/s²` : `${maxAcc.toFixed(2)} m/s² (dernière valeur sur la pente)` },
          { label: "Temps depuis le lâcher", value: sim?.released ? `${sim.time.toFixed(2)} s` : "0,00 s" },
          { label: "Distance parcourue sur la pente", value: sim ? `${Math.max(0, sim.travelled).toFixed(2)} m` : "0 m" },
          { label: "Vitesse le long de la pente", value: sim ? `${sim.speed.toFixed(2)} m/s` : "0 m/s" },
          { label: "Solide", value: `${NAMES[SHAPES.indexOf(o.shape)]} de ${o.massKg} kg, frottement ${o.mu.toFixed(2)}` },
          { label: "Moteur de calcul", value: "Rapier (physique des solides, pas de 1/120 s)" },
        ];
      },
    };
  },
};
