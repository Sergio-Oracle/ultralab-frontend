import * as THREE from "three";
import { type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, display, knob, roundedBox, setKnob } from "../parts";
import { Collision, HALF, START_X, theoryAfter, type CollisionOpts } from "../sim/collision";
import { loadRapier, type Rapier } from "../sim/physics";

export const airTrack: Spec = {
  key: "rail-chocs",
  name: "Rail à coussin d'air : chocs",
  lab: "physique",
  blurb: "Deux chariots sans frottement sur un rail à coussin d'air. Le moteur de physique Rapier simule leur choc, mou, élastique ou entre les deux. La quantité de mouvement et l'énergie sont mesurées avant et après.",
  experiment: "Envoie un chariot de 1 kg à 1,5 m/s sur un chariot de 1 kg immobile, choc élastique : que se passe-t-il ? Refais avec 1 kg contre 3 kg. Passe au choc mou : les chariots restent-ils collés, que devient l'énergie cinétique ? Quelle grandeur se conserve toujours ?",
  size: [8.6, 3.2, 2.4],
  center: [0, 0.8, 0.3],
  fit: 6.0,
  params: [
    { id: "m1", label: "Masse du chariot bleu", min: 0.2, max: 3, step: 0.1, value: 1, unit: "kg" },
    { id: "m2", label: "Masse du chariot orange", min: 0.2, max: 3, step: 0.1, value: 2, unit: "kg" },
    { id: "v1", label: "Vitesse du chariot bleu", min: 0, max: 3, step: 0.1, value: 1.5, unit: "m/s" },
    { id: "v2", label: "Vitesse du chariot orange", min: -2, max: 2, step: 0.1, value: 0, unit: "m/s" },
    { id: "e", label: "Choc (0 = mou, 1 = élastique)", min: 0, max: 1, step: 0.05, value: 1 },
    { id: "go", label: "Lancer (change à chaque lancer)", min: 0, max: 1, step: 1, value: 0, options: ["prêt", "lancé"] },
  ],
  build(ctx: BuildCtx) {
    const { group, track, label } = ctx;
    const grey = ctx.plastic(0xd9dee2, 0.45);
    // rail : profilé en aluminium, trous du coussin d'air, butoirs en caoutchouc
    group.add(at(block(ctx, 7.6, 0.2, 0.6, ctx.metal(0xb8c2c8, 0.35)), 0, -0.2, 0));
    const holes = ctx.plastic(0x2a3138, 0.6);
    for (let i = 0; i < 31; i++) group.add(at(new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.02, 0.05)), holes), -3.6 + i * 0.24, -0.095, 0));
    for (const x of [-3.65, 3.65]) group.add(at(block(ctx, 0.15, 0.6, 0.5, ctx.plastic(0xc4572e, 0.6)), x, 0.1, 0));
    for (const x of [-3.3, -1.8, 0, 1.8, 3.3]) group.add(at(block(ctx, 0.08, 0.04, 0.5, ctx.plastic(0x2a3138, 0.5)), x, -0.08, 0.35));
    // chariots : leur hauteur grandit avec la masse
    const cart = (color: number) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(HALF * 2, 0.3, 0.3)), ctx.plastic(color, 0.4));
      const load = new THREE.Mesh(track(new THREE.BoxGeometry(HALF * 1.6, 1, 0.26)), ctx.metal(0x8e9aa3, 0.4));
      g.add(body, load);
      group.add(g);
      return { g, load };
    };
    const c1 = cart(0x2f6fd1);
    const c2 = cart(0xe0902a);
    const tag1 = label("1", 0.28);
    const tag2 = label("2", 0.28);
    group.add(tag1, tag2);
    // pupitre
    group.add(at(roundedBox(ctx, 7.0, 0.9, 0.7, 0.08, grey), 0, -0.85, 1.1));
    const lcd = display(ctx, 2.6, 0.7, 520, "#0e1a24");
    group.add(at(lcd.mesh, -2.2, -0.82, 1.47));
    const knobs = [
      { id: "m1", label: "Masse 1", x: -0.5, lo: 0.2, hi: 3 },
      { id: "m2", label: "Masse 2", x: 0.2, lo: 0.2, hi: 3 },
      { id: "v1", label: "Vitesse 1", x: 0.9, lo: 0, hi: 3 },
      { id: "v2", label: "Vitesse 2", x: 1.6, lo: -2, hi: 2 },
      { id: "e", label: "Choc", x: 2.3, lo: 0, hi: 1 },
    ].map((k) => ({ ...k, m: at(knob(ctx, 0.19, 0.1), k.x, -0.78, 1.46) }));
    knobs.forEach((k) => group.add(k.m, at(label(k.label, 0.15), k.x, -1.1, 1.5)));
    const btn = at(block(ctx, 0.7, 0.34, 0.14, ctx.plastic(0x1f8f5a, 0.4)), 3.05, -0.78, 1.5);
    group.add(btn, at(label("Lancer", 0.15), 3.05, -1.1, 1.5));
    const msg = label("Chargement du moteur de physique…", 0.3);
    msg.position.set(0, 1.6, 0.5);
    group.add(msg);
    const sp = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      ...knobs.map((k) => ({ id: `bouton-${k.id}`, label: `${k.label} : tourne le bouton`, parts: [k.m], param: k.id, track: sp(k.x, -0.78, 1.46), reach: 1 })),
      { id: "poussoir-lancer", label: "Appuie pour lancer les chariots", parts: [btn], param: "go", track: sp(3.05, -0.78, 1.5), press: (v) => 1 - v.go },
    ];
    let o: CollisionOpts = { m1: 1, m2: 2, v1: 1.5, v2: 0, e: 1 };
    let R: Rapier | null = null;
    let sim: Collision | null = null;
    let lastGo = 0;
    let disposed = false;
    track({ dispose: () => { disposed = true; sim?.world.free(); sim = null; } });
    const energy = (m1: number, a: number, m2: number, b: number) => 0.5 * m1 * a * a + 0.5 * m2 * b * b;
    const paint = () => {
      const th = theoryAfter(o);
      const meas = sim?.after ?? null;
      lcd.draw((g, W, H) => {
        const bars = [
          { name: "Quantité de mouvement (kg·m/s)", a: o.m1 * o.v1 + o.m2 * o.v2, b: meas ? o.m1 * meas[0] + o.m2 * meas[1] : null, max: 8 },
          { name: "Énergie cinétique (J)", a: energy(o.m1, o.v1, o.m2, o.v2), b: meas ? energy(o.m1, meas[0], o.m2, meas[1]) : null, max: 14 },
        ];
        g.font = `600 ${H * 0.09}px system-ui, sans-serif`;
        bars.forEach((r, i) => {
          const y = 36 + i * (H / 2 - 4);
          g.fillStyle = "#8fb3c8";
          g.textAlign = "left";
          g.fillText(r.name, 14, y);
          for (const [k, v, color] of [[0, r.a, "#f0b24a"], [1, r.b, "#5fe0c4"]] as const) {
            if (v === null) continue;
            const w = Math.max(2, (Math.min(r.max, Math.abs(v)) / r.max) * (W - 140));
            g.fillStyle = color;
            g.fillRect(14, y + 10 + k * 34, w, 24);
            g.fillStyle = "#e8f1f7";
            g.fillText(v.toFixed(2), 20 + w, y + 29 + k * 34);
          }
        });
        g.fillStyle = "#f0b24a";
        g.fillText("avant", W - 100, 52);
        g.fillStyle = "#5fe0c4";
        g.fillText("après", W - 100, 78);
        void th;
      });
    };
    const reset = () => {
      sim?.world.free();
      sim = R ? new Collision(R, o) : null;
      paint();
    };
    const sync = () => {
      if (!sim) {
        c1.g.position.x = -START_X;
        c2.g.position.x = START_X;
      } else {
        c1.g.position.x = sim.b1.translation().x;
        c2.g.position.x = sim.b2.translation().x;
      }
      c1.g.position.y = 0.25;
      c2.g.position.y = 0.25;
      tag1.position.set(c1.g.position.x, 1.0 + o.m1 * 0.1, 0.4);
      tag2.position.set(c2.g.position.x, 1.0 + o.m2 * 0.1, 0.4);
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
    return {
      handles,
      apply(v) {
        o = { m1: v.m1, m2: v.m2, v1: v.v1, v2: v.v2, e: v.e };
        for (const [c, m] of [[c1, v.m1], [c2, v.m2]] as const) {
          c.load.scale.y = 0.15 + m * 0.25;
          c.load.position.y = 0.15 + (0.15 + m * 0.25) / 2;
        }
        knobs.forEach((k) => setKnob(k.m, (v[k.id] - k.lo) / (k.hi - k.lo)));
        if (v.go !== lastGo) {
          lastGo = v.go;
          reset();
          sim?.release();
        } else reset();
        sync();
      },
      tick(dt) {
        if (!sim) return;
        sim.advance(dt);
        sync();
        if (sim.after && sim.time - 0.1 < 0.2) paint();
      },
      readout() {
        const th = theoryAfter(o);
        const meas = sim?.after ?? null;
        const p0 = o.m1 * o.v1 + o.m2 * o.v2;
        const k0 = energy(o.m1, o.v1, o.m2, o.v2);
        const rows: { label: string; value: string; warn?: boolean }[] = [
          { label: "Avant le choc", value: `v₁ = ${o.v1.toFixed(2)} m/s, v₂ = ${o.v2.toFixed(2)} m/s · p = ${p0.toFixed(2)} kg·m/s · Ec = ${k0.toFixed(2)} J` },
          { label: "Après le choc (formule)", value: `v₁' = ${th[0].toFixed(2)} m/s, v₂' = ${th[1].toFixed(2)} m/s` },
        ];
        if (!sim) rows.push({ label: "Simulation", value: "moteur de physique en chargement" });
        else if (!sim.released) rows.push({ label: "Simulation", value: "appuie sur « Lancer »" });
        else if (!meas) rows.push({ label: "Simulation", value: sim.hit ? "choc en cours…" : "les chariots avancent, pas encore de choc" });
        else {
          const k1 = energy(o.m1, meas[0], o.m2, meas[1]);
          const p1 = o.m1 * meas[0] + o.m2 * meas[1];
          rows.push({ label: "Après le choc (mesuré)", value: `v₁' = ${meas[0].toFixed(2)} m/s, v₂' = ${meas[1].toFixed(2)} m/s · p = ${p1.toFixed(2)} kg·m/s · Ec = ${k1.toFixed(2)} J` });
          rows.push({ label: "Énergie dissipée par le choc", value: k0 > 0 ? `${Math.max(0, (100 * (k0 - k1)) / k0).toFixed(0)} %` : "0 %", warn: k0 - k1 > 0.05 * k0 });
        }
        rows.push({ label: "Moteur de calcul", value: "Rapier (physique des solides, pas de 1/120 s)" });
        return rows;
      },
    };
  },
};
