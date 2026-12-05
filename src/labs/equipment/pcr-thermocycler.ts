import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, plotFrame, sci } from "../plot";
import { copies, cycleSeconds, ctFraction, effectiveEfficiency, PLATEAU, PRIMER, primerTm, type PcrIn } from "../sim/pcr";

const TUBES = 6;
const MAXC = 40;
const PX0 = 0.3, PX1 = 3.7, PY0 = -1.2, PY1 = 1.4;
const px = (c: number) => PX0 + (c / MAXC) * (PX1 - PX0);
const py = (n: number) => PY0 + (Math.min(13, Math.max(0, Math.log10(Math.max(1, n)))) / 13) * (PY1 - PY0);
const cold = new THREE.Color(COLORS.blue), warm = new THREE.Color(COLORS.amber), hot = new THREE.Color(COLORS.red);
const dark = new THREE.Color(0x16222c), glow = new THREE.Color(COLORS.green);
const smooth = (x: number) => x * x * (3 - 2 * x);

export const pcrThermocycler: Spec = {
  key: "pcr",
  name: "Thermocycleur PCR (série de dilutions)",
  lab: "biologie",
  blurb: "Six tubes dilués d'un facteur 10 amplifient un même fragment d'ADN, cycle après cycle (95 °C, hybridation, 72 °C). La fluorescence monte avec le nombre de copies ; la courbe donne le cycle seuil Ct de chaque tube.",
  experiment:
    "Avec une efficacité de 100 %, chaque tube dix fois plus dilué franchit le seuil 3,32 cycles plus tard (log₂ 10) : vérifie-le avec les Ct. Baisse l'efficacité : l'écart grandit. Monte la température d'hybridation au-delà de la température de fusion de l'amorce : plus rien ne s'amplifie.",
  size: [7.6, 3.2, 1.6],
  center: [0.1, 0.1, 0],
  fit: 3.6,
  params: [
    { id: "logN0", label: "Copies initiales du tube 1", min: 5, max: 9, step: 1, value: 7, unit: "10^x" },
    { id: "cycles", label: "Nombre de cycles", min: 10, max: MAXC, step: 1, value: 30 },
    { id: "eff", label: "Efficacité par cycle", min: 50, max: 100, step: 5, value: 90, unit: "%" },
    { id: "len", label: "Longueur du fragment", min: 100, max: 3000, step: 100, value: 500, unit: "pb" },
    { id: "ta", label: "Température d'hybridation", min: 40, max: 70, step: 1, value: 55, unit: "°C" },
    { id: "speed", label: "Vitesse", min: 1, max: 10, step: 1, value: 3, unit: "cycles/s" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label } = ctx;
    const blockMat = mat(COLORS.blue, { metal: 0.6, rough: 0.35 });
    const block = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(3.3, 0.5, 1.3)), blockMat);
    block.position.set(-1.9, -0.65, 0);
    group.add(block);
    const glass = mat(0xbfe3f2, { opacity: 0.2, rough: 0.1, double: true });
    glass.depthWrite = false; // le verre transparent ne doit pas cacher le liquide
    const tubeGeo = ctx.track(new THREE.CylinderGeometry(0.17, 0.12, 1.0, 16, 1, true));
    const liqGeo = ctx.track(new THREE.CylinderGeometry(0.13, 0.1, 1, 16));
    const liqMats = Array.from({ length: TUBES }, () => mat(0x16222c, { rough: 0.25 }));
    const liqs = liqMats.map((m, i) => {
      const x = -3.2 + i * 0.58;
      const t = new THREE.Mesh(tubeGeo, glass);
      t.position.set(x, -0.4 + 0.5, 0);
      const l = new THREE.Mesh(liqGeo, m);
      l.scale.y = 0.55;
      l.position.set(x, -0.4 + 0.02 + 0.275, 0);
      group.add(t, l);
      const n = label(`${i + 1}`, 0.2);
      n.position.set(x, -1.05, 0.7);
      group.add(n);
      return l;
    });
    group.add(plotFrame(ctx, PX0, PY0, PX1, PY1, 4, 13 / 3 | 0));
    const lines = Array.from({ length: TUBES }, (_, i) => {
      const l = dynLine(ctx, MAXC + 1, new THREE.Color().setHSL(0.48 - i * 0.045, 0.7, 0.55).getHex());
      group.add(l.line);
      return l;
    });
    const thr = dynLine(ctx, 2, COLORS.amber, 0.8);
    const cursor = dynLine(ctx, 2, COLORS.white, 0.6);
    group.add(thr.line, cursor.line);
    const tag = (t: string, x: number, y: number, h = 0.2) => {
      const s = label(t, h);
      s.position.set(x, y, 0.1);
      group.add(s);
    };
    tag("0", PX0, PY0 - 0.18);
    tag("cycle 40", PX1 - 0.3, PY0 - 0.18);
    tag("copies (échelle log)", 1.2, PY1 + 0.2);
    tag("seuil 10⁹", PX1 - 0.45, py(1e9) + 0.15, 0.17);

    let p: PcrIn = { logN0: 7, cycles: 30, efficiency: 0.9, length: 500, anneal: 55 };
    let curves: number[][] = [];
    let speed = 3;
    let clock = 0;
    let c = 0;
    let temp = 95;
    const pos = (n: number): number => {
      const i = Math.floor(n);
      return i >= p.cycles ? p.cycles : i;
    };
    const show = () => {
      const i = pos(c);
      const fr = c - i;
      liqs.forEach((_, k) => {
        const a = curves[k][i];
        const b = curves[k][Math.min(i + 1, p.cycles)];
        const logN = Math.log10(a) + (Math.log10(b) - Math.log10(a)) * (i >= p.cycles ? 0 : fr);
        const s = Math.min(1, Math.max(0, logN / 13));
        liqMats[k].color.copy(dark).lerp(glow, s);
        liqMats[k].emissive.copy(glow).multiplyScalar(0.7 * s);
      });
      const ph = c - Math.floor(c);
      temp = ph < 0.33 ? 95 : ph < 0.66 ? p.anneal : 72;
      const target = new THREE.Color().copy(temp <= 60 ? cold : temp < 80 ? warm : hot);
      blockMat.color.lerp(target, 0.25);
      cursor.set([[px(c), PY0], [px(c), PY1]], 0.02);
    };
    void smooth;
    return {
      apply(v: Values) {
        p = { logN0: v.logN0, cycles: v.cycles, efficiency: v.eff / 100, length: v.len, anneal: v.ta };
        speed = v.speed;
        curves = Array.from({ length: TUBES }, (_, i) => copies({ ...p, logN0: Math.max(0, p.logN0 - i) }));
        lines.forEach((l, i) => l.set(curves[i].map((n, cc) => [px(cc), py(n)] as [number, number])));
        thr.set([[PX0, py(1e9)], [PX1, py(1e9)]], 0.01);
        c = Math.min(c, p.cycles);
        show();
      },
      tick(dt) {
        clock += dt * speed;
        c = Math.min(clock, p.cycles);
        if (clock > p.cycles + 4) clock = 0; // pause en fin de réaction, puis recommence
        show();
      },
      readout() {
        const tm = primerTm(PRIMER);
        const e = effectiveEfficiency(p);
        const cts = curves.map((cv) => ctFraction(cv));
        const theo = e > 0 ? Math.log2(10) / Math.log2(1 + e) : null;
        const diffs: number[] = [];
        for (let i = 0; i < TUBES - 1; i++) if (cts[i] !== null && cts[i + 1] !== null && p.logN0 - i - 1 >= 0) diffs.push(cts[i + 1]! - cts[i]!);
        const meas = diffs.length ? diffs.reduce((s, x) => s + x, 0) / diffs.length : null;
        const final = curves[0][p.cycles];
        const whole = (p.cycles * cycleSeconds(p)) / 60;
        const spec = p.anneal < tm - 10;
        return [
          { label: "Cycle en cours", value: `${Math.floor(c)} / ${p.cycles} · bloc à ${temp} °C` },
          { label: "Tm de l'amorce (règle de Wallace) / hybridation", value: `${tm} °C / ${p.anneal} °C${p.anneal > tm ? " — trop chaud, les amorces ne se fixent pas" : spec ? " — trop froid, amplification non spécifique possible" : ""}`, warn: p.anneal > tm || spec },
          { label: "Copies finales (tube 1)", value: `${sci(final)}${final >= PLATEAU * 0.5 ? " — plateau atteint" : ""}`, warn: final >= PLATEAU * 0.5 },
          { label: "Multiplication (tube 1)", value: `× ${sci(final / Math.pow(10, p.logN0))}` },
          { label: "Ct (cycle où 10⁹ copies sont dépassées)", value: cts.map((x) => (x === null ? "—" : x.toFixed(1))).join(" · ") },
          { label: "Écart de Ct entre tubes (÷10) mesuré / théorique", value: `${meas === null ? "—" : meas.toFixed(2)} / ${theo === null ? "—" : theo.toFixed(2)} cycles` },
          { label: "Durée de la réaction", value: `${whole.toFixed(0)} min` },
        ];
      },
    };
  },
};
