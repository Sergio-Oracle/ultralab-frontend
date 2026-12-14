import * as THREE from "three";
import { type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, knob, roundedBox, setKnob } from "../parts";
import { diodePart, electrolytic, resistor, scope } from "../electro";
import { DIODES, RECT_PERIODS, rectifierMetrics, rectifierNetlist, type RectOpts, type RectResult } from "../sim/electronics";
import { runSpice, type Trace } from "../sim/spice";

const F = 50;
const TOPO = ["Demi-onde (1 diode)", "Pont de Graetz (4 diodes)"];

export const rectifier: Spec = {
  key: "redresseur",
  name: "Alimentation : redresseur à diodes et filtre",
  lab: "physique",
  blurb: "Une tension alternative de 50 Hz redressée par une ou quatre diodes, lissée par un condensateur. Le calcul est fait par ngspice, le simulateur de circuits utilisé dans l'industrie : la chute de tension et l'ondulation sont celles du composant choisi.",
  experiment: "Sans condensateur, relève la tension moyenne en demi-onde puis en pont. Ajoute 470 µF : mesure l'ondulation, puis double la résistance de charge. Compare la chute dans une 1N4007 et dans une diode Schottky. Pourquoi le pont perd-il deux chutes de diode ?",
  size: [10.4, 3.9, 2.4],
  center: [0.1, 1.5, 0],
  fit: 5.8,
  params: [
    { id: "topo", label: "Montage", min: 0, max: 1, step: 1, value: 1, options: TOPO },
    { id: "diode", label: "Diode", min: 0, max: DIODES.length - 1, step: 1, value: 1, options: DIODES.map((d) => d.name) },
    { id: "vp", label: "Tension crête du générateur", min: 3, max: 24, step: 1, value: 12, unit: "V" },
    { id: "c", label: "Condensateur de filtrage", min: 0, max: 4700, step: 10, value: 470, unit: "µF" },
    { id: "r", label: "Résistance de charge", min: 50, max: 2000, step: 10, value: 500, unit: "Ω" },
  ],
  build(ctx: BuildCtx) {
    const { group, label } = ctx;
    const grey = ctx.plastic(0xd9dee2, 0.45);
    // générateur de fonctions
    group.add(at(roundedBox(ctx, 2.0, 1.2, 1.2, 0.1, grey), -4.0, 0.6, 0));
    const kVp = at(knob(ctx, 0.24, 0.1), -3.7, 0.7, 0.6);
    group.add(kVp, at(label("Tension", 0.18), -3.7, 0.28, 0.66), at(label("Générateur 50 Hz", 0.22), -4.0, 1.4, 0.3));
    // platine d'essai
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
    // oscilloscope
    group.add(at(roundedBox(ctx, 4.4, 3.3, 0.9, 0.12, ctx.plastic(0xe9eef1, 0.5)), 3.7, 1.7, -0.1));
    group.add(at(block(ctx, 4.5, 0.1, 0.5, ctx.plastic(0x2f6fd1, 0.5)), 3.7, 3.4, -0.05));
    const sc = scope(ctx, 3.9, 2.4);
    group.add(at(sc.mesh, 3.7, 1.95, 0.36), at(label("Oscilloscope", 0.26), 3.7, 3.7, 0.1));
    // boutons : condensateur et résistance de charge, bascule de montage, poussoir de diode
    const kC = at(knob(ctx, 0.2, 0.1), 2.55, 0.35, 0.55);
    const kR = at(knob(ctx, 0.2, 0.1), 3.45, 0.35, 0.55);
    group.add(at(roundedBox(ctx, 4.8, 0.5, 0.5, 0.05, grey), 3.3, 0.35, 0.3), kC, kR, at(label("Condensateur", 0.17), 2.55, 0.05, 0.68), at(label("Charge", 0.17), 3.45, 0.05, 0.68));
    const swTopo = at(block(ctx, 0.5, 0.3, 0.14, ctx.plastic(0x1f8f5a, 0.4)), 4.4, 0.4, 0.62);
    const swDiode = at(block(ctx, 0.5, 0.3, 0.14, ctx.plastic(0xc4572e, 0.4)), 5.0, 0.4, 0.62);
    group.add(swTopo, swDiode, at(label("Montage", 0.17), 4.4, 0.1, 0.7), at(label("Diode", 0.17), 5.0, 0.1, 0.7));
    const sp = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      { id: "bouton-tension", label: "Tension du générateur : tourne le bouton", parts: [kVp], param: "vp", track: sp(-3.7, 0.7, 0.6), reach: 1 },
      { id: "bouton-condensateur", label: "Condensateur : tourne le bouton", parts: [kC], param: "c", track: sp(2.55, 0.35, 0.55), reach: 1 },
      { id: "bouton-charge", label: "Résistance de charge : tourne le bouton", parts: [kR], param: "r", track: sp(3.45, 0.35, 0.55), reach: 1 },
      { id: "bascule-montage", label: "Montage : appuie pour passer de la demi-onde au pont", parts: [swTopo], param: "topo", track: sp(4.4, 0.4, 0.62), press: (v) => 1 - v.topo },
      { id: "poussoir-diode", label: "Diode : appuie pour changer de modèle", parts: [swDiode], param: "diode", track: sp(5.0, 0.4, 0.62), press: (v) => (v.diode + 1) % DIODES.length },
    ];
    let o: RectOpts = { bridge: true, diode: 1, vpeak: 12, f: F, cµF: 470, rLoad: 500 };
    let tr: Trace | null = null;
    let res: RectResult | null = null;
    let wait = 0;
    let busy = false;
    let dirty = false;
    const paint = () => {
      const T = 1 / F;
      const t0 = (RECT_PERIODS - 3) * T;
      const idx = tr ? tr.t.map((t, i) => (t >= t0 ? i : -1)).filter((i) => i >= 0) : [];
      const t = tr ? idx.map((i) => tr!.t[i]) : [];
      const sel = (k: string) => (tr ? idx.map((i) => tr!.v[k]?.[i] ?? 0) : []);
      const vin = sel("v(a)").map((a, i) => a - sel("v(b)")[i]);
      sc.draw(t, tr ? [{ y: vin, color: "#f0b24a", label: "Source" }, { y: sel("v(out)"), color: "#5fe0c4", label: "Sortie" }] : [], -o.vpeak * 1.1, o.vpeak * 1.1, "ms", 1000, tr ? (dirty || busy ? "calcul…" : undefined) : "ngspice démarre…");
    };
    const solve = async () => {
      busy = true;
      dirty = false;
      const mine = o;
      try {
        const r = await runSpice(rectifierNetlist(mine));
        if (o === mine) {
          tr = r;
          res = rectifierMetrics(r, mine);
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
        o = { bridge: v.topo === 1, diode: v.diode, vpeak: v.vp, f: F, cµF: v.c, rLoad: v.r };
        // composants sur la platine : une ou quatre diodes, condensateur, résistance
        const nD = o.bridge ? 4 : 1;
        for (let i = 0; i < nD; i++) dyn.add(at(diodePart(ctx), -1.8 + i * 0.7, 0.25, o.bridge ? -0.55 : -0.2));
        if (v.c > 0) dyn.add(at(electrolytic(ctx, 0.35 + Math.min(0.9, (v.c / 4700) * 0.9)), 0.6, 0.16, -0.2));
        dyn.add(at(resistor(ctx, v.r), 1.4, 0.25, 0.4));
        setKnob(kVp, (v.vp - 3) / 21);
        setKnob(kC, v.c / 4700);
        setKnob(kR, (v.r - 50) / 1950);
        swTopo.rotation.x = o.bridge ? -0.3 : 0.3;
        dirty = true;
        wait = 0.12;
        paint();
      },
      tick(dt) {
        if (!dirty || busy || typeof globalThis.window === "undefined") return;
        wait -= dt;
        if (wait <= 0) void solve();
      },
      readout(v) {
        if (!res) return [{ label: "Simulation", value: "ngspice démarre : quelques secondes au premier lancement", warn: false }];
        const fr = o.bridge ? 2 * F : F;
        const est = v.c > 0 ? res.max / (v.r * fr * v.c * 1e-6) : res.max;
        return [
          { label: "Tension continue moyenne", value: `${res.avg.toFixed(2)} V` },
          { label: "Tension maximale en sortie", value: `${res.max.toFixed(2)} V (générateur : ${v.vp} V)` },
          { label: "Chute dans les diodes", value: `${res.drop.toFixed(2)} V (${o.bridge ? "deux diodes en série" : "une diode"})` },
          { label: "Ondulation crête à crête", value: `${res.ripple.toFixed(2)} V`, warn: res.ripple > 0.1 * res.max },
          { label: "Ondulation estimée par la formule Vmax/(R·f·C)", value: v.c > 0 ? `${Math.min(est, res.max).toFixed(2)} V` : "sans objet : pas de condensateur" },
          { label: "Courant de pointe dans la source", value: `${(res.iPeak * 1000).toFixed(0)} mA`, warn: res.iPeak > 1 },
          { label: "Moteur de calcul", value: "ngspice 45 (SPICE), modèle de la diode choisie" },
        ];
      },
    };
  },
};
