import * as THREE from "three";
import { type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, knob, roundedBox, setKnob } from "../parts";
import { resistor, scope, transistorPart } from "../electro";
import { BJT_F, BJT_PERIODS, bjtMetrics, bjtNetlist, type BjtOpts, type BjtResult } from "../sim/electronics";
import { runSpice, type Trace } from "../sim/spice";

export const bjtAmplifier: Spec = {
  key: "transistor",
  name: "Amplificateur à transistor bipolaire",
  lab: "physique",
  blurb: "Un transistor NPN 2N2222 monté en émetteur commun, polarisé par une résistance de base. ngspice calcule le point de fonctionnement et le signal amplifié : on voit la phase s'inverser, le gain, puis l'écrêtage ou la saturation.",
  experiment: "Règle la résistance de base pour que la tension collecteur-émetteur soit à mi-alimentation : le signal est amplifié sans déformation. Diminue Rb : le transistor sature. Augmente le signal d'entrée : que devient la sinusoïde de sortie ? Le gain change-t-il avec Rc ?",
  size: [10.4, 3.9, 2.4],
  center: [0.1, 1.5, 0],
  fit: 5.8,
  params: [
    { id: "vcc", label: "Alimentation", min: 5, max: 24, step: 1, value: 12, unit: "V" },
    { id: "rb", label: "Résistance de base Rb", min: 50, max: 2000, step: 50, value: 1000, unit: "kΩ" },
    { id: "rc", label: "Résistance de collecteur Rc", min: 0.5, max: 10, step: 0.5, value: 2, unit: "kΩ" },
    { id: "vin", label: "Signal d'entrée (1 kHz)", min: 1, max: 300, step: 1, value: 10, unit: "mV" },
  ],
  build(ctx: BuildCtx) {
    const { group, label } = ctx;
    const grey = ctx.plastic(0xd9dee2, 0.45);
    group.add(at(roundedBox(ctx, 2.0, 1.2, 1.2, 0.1, grey), -4.0, 0.6, 0));
    const kIn = at(knob(ctx, 0.24, 0.1), -3.7, 0.7, 0.6);
    group.add(kIn, at(label("Signal", 0.18), -3.7, 0.28, 0.66), at(label("Générateur 1 kHz", 0.22), -4.0, 1.4, 0.3));
    group.add(at(block(ctx, 4.8, 0.16, 1.8, grey), -0.2, 0.08, 0));
    const bbTex = ctx.canvas(512, 192, (g) => {
      g.fillStyle = "#eceff1";
      g.fillRect(0, 0, 512, 192);
      g.fillStyle = "#9aa5ab";
      for (let i = 0; i < 60; i++) for (const y of [20, 38, 56, 74, 118, 136, 154, 172]) g.fillRect(14 + i * 8, y, 4, 4);
    });
    const top = new THREE.Mesh(ctx.track(new THREE.PlaneGeometry(4.8, 1.8)), ctx.track(new THREE.MeshBasicMaterial({ map: bbTex, toneMapped: false })));
    top.rotation.x = -Math.PI / 2;
    group.add(at(top, -0.2, 0.165, 0));
    const dyn = new THREE.Group();
    group.add(dyn);
    group.add(at(transistorPart(ctx), 0.4, 0.16, -0.1));
    group.add(at(roundedBox(ctx, 4.4, 3.3, 0.9, 0.12, ctx.plastic(0xe9eef1, 0.5)), 3.7, 1.7, -0.1));
    group.add(at(block(ctx, 4.5, 0.1, 0.5, ctx.plastic(0x2f6fd1, 0.5)), 3.7, 3.4, -0.05));
    const sc = scope(ctx, 3.9, 2.4);
    group.add(at(sc.mesh, 3.7, 1.95, 0.36), at(label("Oscilloscope", 0.26), 3.7, 3.7, 0.1));
    group.add(at(roundedBox(ctx, 4.8, 0.5, 0.5, 0.05, grey), 3.3, 0.35, 0.3));
    const knobs = [
      { id: "vcc", label: "Alimentation", x: 1.7, lo: 5, hi: 24 },
      { id: "rb", label: "Rb", x: 2.55, lo: 50, hi: 2000 },
      { id: "rc", label: "Rc", x: 3.4, lo: 0.5, hi: 10 },
    ].map((k) => ({ ...k, m: at(knob(ctx, 0.2, 0.1), k.x, 0.35, 0.55) }));
    knobs.forEach((k) => group.add(k.m, at(label(k.label, 0.17), k.x, 0.05, 0.68)));
    const sp = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      { id: "bouton-signal", label: "Signal d'entrée : tourne le bouton", parts: [kIn], param: "vin", track: sp(-3.7, 0.7, 0.6), reach: 1 },
      ...knobs.map((k) => ({ id: `bouton-${k.id}`, label: `${k.label} : tourne le bouton`, parts: [k.m], param: k.id, track: sp(k.x, 0.35, 0.55), reach: 1 })),
    ];
    let o: BjtOpts = { vcc: 12, rbK: 1000, rcK: 2, vinMv: 10 };
    let tr: Trace | null = null;
    let res: BjtResult | null = null;
    let wait = 0;
    let busy = false;
    let dirty = false;
    const paint = () => {
      const T = 1 / BJT_F;
      const t0 = (BJT_PERIODS - 3) * T;
      const idx = tr ? tr.t.map((t, i) => (t >= t0 ? i : -1)).filter((i) => i >= 0) : [];
      const t = tr ? idx.map((i) => tr!.t[i]) : [];
      const sel = (k: string) => (tr ? idx.map((i) => tr!.v[k]?.[i] ?? 0) : []);
      const c = sel("v(c)");
      const mid = c.length ? (Math.max(...c) + Math.min(...c)) / 2 : 0;
      const scale = (a: number[]) => a;
      void scale;
      sc.draw(t, tr ? [{ y: sel("v(in)").map((x) => x * (res ? Math.max(1, Math.min(200, 3 / Math.max(res.vinPP, 1e-6))) : 1) + mid), color: "#f0b24a", label: "Entrée (agrandie)" }, { y: c, color: "#5fe0c4", label: "Collecteur" }] : [], 0, o.vcc, "ms", 1000, tr ? (dirty || busy ? "calcul…" : undefined) : "ngspice démarre…");
    };
    const solve = async () => {
      busy = true;
      dirty = false;
      const mine = o;
      try {
        const r = await runSpice(bjtNetlist(mine));
        if (o === mine) {
          tr = r;
          res = bjtMetrics(r, mine);
        }
      } catch {
        tr = null;
        res = null;
      }
      busy = false;
      paint();
    };
    return {
      handles,
      apply(v) {
        for (const c of [...dyn.children]) {
          (c as THREE.Mesh).geometry?.dispose();
          dyn.remove(c);
        }
        o = { vcc: v.vcc, rbK: v.rb, rcK: v.rc, vinMv: v.vin };
        dyn.add(at(resistor(ctx, v.rb * 1000), -1.4, 0.25, -0.5), at(resistor(ctx, v.rc * 1000), -0.4, 0.25, 0.45));
        setKnob(kIn, (v.vin - 1) / 299);
        knobs.forEach((k) => setKnob(k.m, (v[k.id] - k.lo) / (k.hi - k.lo)));
        dirty = true;
        wait = 0.12;
        paint();
      },
      tick(dt) {
        if (!dirty || busy || typeof globalThis.window === "undefined") return;
        wait -= dt;
        if (wait <= 0) void solve();
      },
      readout() {
        if (!res) return [{ label: "Simulation", value: "ngspice démarre : quelques secondes au premier lancement" }];
        return [
          { label: "Tension collecteur-émetteur (repos)", value: `${res.vce.toFixed(2)} V sur ${o.vcc} V` },
          { label: "Courant de collecteur", value: `${res.ic.toFixed(2)} mA` },
          { label: "Gain en tension (crête à crête)", value: `${res.gain.toFixed(0)} (sortie en opposition de phase)` },
          { label: "Signal de sortie", value: `${(res.voutPP * 1000).toFixed(0)} mV crête à crête pour ${(res.vinPP * 1000).toFixed(0)} mV en entrée` },
          { label: "Fonctionnement", value: res.region === "linéaire" ? "linéaire ✓" : res.region, warn: res.region !== "linéaire" },
          { label: "Moteur de calcul", value: "ngspice 45 (SPICE), transistor 2N2222" },
        ];
      },
    };
  },
};
